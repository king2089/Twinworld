import i18n from '../i18n';
import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  StatusBar, 
  Alert,
  Platform,
  AppState,
  ActivityIndicator,
  FlatList,
  ScrollView
} from 'react-native';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';
import { NeuralBlur } from '../components/NeuralBlur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../store/useAuthStore';
import { useVideoStore } from '../store/useVideoStore';
import { useNeuralStore } from '../store/useNeuralStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWindowDimensions } from 'react-native';
import { useHapticStore } from '../services/hapticService';
import { useTheme } from '../hooks/useTheme';
import { BlurView } from 'expo-blur';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withSpring, 
  withRepeat,
  withSequence,
  interpolate,
  Easing,
  runOnJS
} from 'react-native-reanimated';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import { useObserveLiveViewers } from '../hooks/useLivePresence';
import { useGoLive } from '../hooks/useGoLive';
import { useLiveComments } from '../hooks/useLiveComments';
import { agoraService, RtcSurfaceView } from '../services/agoraService';
import { LiveHUD } from '../components/LiveHUD';
import { canAccessLiveFeatures } from '../utils/liveAccess';
import { isCreatorEconomyProfile } from '../components/commandCenter/commandCenterConfig';
import { isShortsProgramOwner } from '../config/shortsCreatorsProgramConfig';
import { TWIN_SHORT_MAX_SECONDS, TWIN_SHORT_QUICK_SECONDS } from '../config/twinShortConfig';
import * as ExpoAudio from 'expo-audio';
const { useAudioPlayer, setAudioModeAsync, InterruptionModeIOS } = ExpoAudio;
import { supabase } from '../utils/supabase';

/**
 * Camera Hub 2.0: Next-Gen Neural Capture [v2.9.5]
 * Redesigned with a blueish-pinkish aesthetic and TikTok-inspired UX.
 * Features: AI Cast, Dimensional Gating, and Multi-Mode Switching.
 */
// ─── BROADCASTER NODE ───
// Encapsulates heavy live hooks to prevent capture-thread freezing
const BroadcasterNode = ({ liveStreamId, user, profile, recordingDuration, isLive, onClose, onFlipCamera }) => {
  const { viewerCount, connected: presenceConnected } = useObserveLiveViewers(liveStreamId);
  const { comments, reactions, sendReaction, sendComment } = useLiveComments(liveStreamId, {
    id: user?.id,
    username: profile?.username ?? 'user',
  });

  if (!isLive) return null;

  return (
    <LiveHUD
      viewerCount={viewerCount}
      connected={presenceConnected}
      elapsedSeconds={recordingDuration}
      comments={comments}
      reactions={reactions}
      onReaction={sendReaction}
      onComment={sendComment}
      onClose={onClose}
      onFlipCamera={onFlipCamera}
    />
  );
};

const CameraScreen = ({ navigation, route }) => {
  const user = useAuthStore(state => state?.user);
  const profile = useAuthStore(state => state?.profile);
  const postVideo = useVideoStore(state => state?.postVideo);
  const config = useNeuralStore(state => state?.config);
  const insets = useSafeAreaInsets();
  const { width: layoutWidth, height: layoutHeight } = useWindowDimensions();
  const isLowEndDevice = useNeuralStore(
    (s) =>
      s.config.GRAPHICS?.rendering_quality === 'low' ||
      s.config.GRAPHICS?.fidelity_mode === 'performance',
  );
  const { vibe } = useTheme();
  const triggerHaptic = useHapticStore.getState().trigger;
  
  const selectedMusic = route.params?.selectedMusic || null;
  
  const [permission, requestPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();
  const [cameraType, setCameraType] = useState('back');
  const [flash, setFlash] = useState('off');
  const [timer, setTimer] = useState(0); // 0, 3, 10
  const [countdown, setCountdown] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [zoom, setZoom] = useState(0);
  const canAccessLive = canAccessLiveFeatures(user, profile);
  const canCreateShorts = isCreatorEconomyProfile(profile) || isShortsProgramOwner(user?.id);
  const modes = canAccessLive
    ? ['STORY 2.0', 'CREATE', 'SHORTS', 'LIVE']
    : ['STORY 2.0', 'CREATE', 'SHORTS'];
  const requestedMode = route.params?.initialMode;
  const initialMode = (() => {
    if (canAccessLive && requestedMode === 'LIVE') return 'LIVE';
    if (requestedMode === 'STORY 2.0') return 'STORY 2.0';
    if (requestedMode === 'SHORTS') return 'SHORTS';
    return 'CREATE';
  })();
  const [cameraMode, setCameraMode] = useState(initialMode);
  const [videoDuration, setVideoDuration] = useState('60s'); // '10m', '60s', '15s'
  const [activeFilter, setActiveFilter] = useState('NONE');
  const [showFilters, setShowFilters] = useState(false);
  const [showFlashOverlay, setShowFlashOverlay] = useState(false);
  const [isEnhanced, setIsEnhanced] = useState(false);
  
  const [isTwinAICastEnabled, setIsTwinAICastEnabled] = useState(true);
  const [isRailExpanded, setIsRailExpanded] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  
  const { isLive, isPreparing: livePreparing, liveStreamId, startLive, stopLive } = useGoLive({ userId: user?.id });

  const cameraRef = useRef(null);
  const recordingTimer = useRef(null);
  const countdownTimer = useRef(null);
  const isComponentMounted = useRef(true);
  const appStateRef = useRef(AppState.currentState);

  useEffect(() => {
    return () => { isComponentMounted.current = false; };
  }, []);

  // Reset isCameraReady when app backgrounds so a stale `true` never lets
  // recordAsync fire on a paused camera session after foreground return.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (
        appStateRef.current === 'active' &&
        (nextState === 'background' || nextState === 'inactive')
      ) {
        if (isComponentMounted.current) setIsCameraReady(false);
      }
      appStateRef.current = nextState;
    });
    return () => sub.remove();
  }, []);

  const toggleFlash = () => {
    const modes = ['off', 'on', 'auto'];
    const nextIndex = (modes.indexOf(flash) + 1) % modes.length;
    setFlash(modes[nextIndex]);
    triggerHaptic('impactLight');
  };

  const toggleTimer = () => {
    const modes = [0, 3, 10];
    const nextIndex = (modes.indexOf(timer) + 1) % modes.length;
    setTimer(modes[nextIndex]);
    triggerHaptic('impactLight');
  };

  const startRecordingFlow = () => {
    if (isRecording || isPreparing) return;
    
    if (timer > 0) {
      setCountdown(timer);
      setIsPreparing(true);
      triggerHaptic('warning');
      
      countdownTimer.current = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            clearInterval(countdownTimer.current);
            setIsPreparing(false);
            setCountdown(0);
            startRecording();
            return 0;
          }
          triggerHaptic('impactLight');
          return prev - 1;
        });
      }, 1000);
    } else {
      startRecording();
    }
  };

  // Reanimated Shared Values
  const orbScale = useSharedValue(1);
  const interfaceOpacity = useSharedValue(0);
  const neuralPulse = useSharedValue(1);

  useEffect(() => {
    if (isRecording) {
      neuralPulse.value = withRepeat(
        withSequence(
          withTiming(1.15, { duration: 400 }),
          withTiming(1, { duration: 400 })
        ),
        -1,
        true
      );
    } else {
      neuralPulse.value = withTiming(1, { duration: 300 });
    }
  }, [isRecording]);

  useEffect(() => {
    if (!permission) requestPermission();
    if (!micPermission) requestMicPermission();
    interfaceOpacity.value = withTiming(1, { duration: 1000 });
  }, []);

  useEffect(() => {
    if (!canAccessLive && (cameraMode === 'LIVE' || isLive)) {
      setCameraMode('CREATE');
      if (isLive) stopLive().catch(() => {});
    }
  }, [canAccessLive, cameraMode, isLive, stopLive]);

  useEffect(() => {
    if (cameraMode === 'SHORTS' && videoDuration === '10m') {
      setVideoDuration('60s');
    }
  }, [cameraMode, videoDuration]);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: orbScale.value * (isRecording ? neuralPulse.value : 1) }],
  }));

  const uiStyle = useAnimatedStyle(() => ({
    opacity: interfaceOpacity.value,
  }));

  const initialModeIdx = modes.indexOf(initialMode);
  const modeIndicator = useSharedValue(initialModeIdx !== -1 ? initialModeIdx : 1); // Default to initialMode
  

  useEffect(() => {
    const idx = modes.indexOf(cameraMode);
    if (idx !== -1) {
      modeIndicator.value = withSpring(idx, { damping: 15, stiffness: 100 });
    }
  }, [cameraMode]);

  const modeIndicatorStyle = useAnimatedStyle(() => {
    const tabWidth = layoutWidth / modes.length;
    return {
      transform: [{ translateX: tabWidth * modeIndicator.value }],
    };
  }, [layoutWidth, modes.length]);

  useEffect(() => {
    if (isRecording) {
      recordingTimer.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
        triggerHaptic('light');
      }, 1000);
    } else {
      clearInterval(recordingTimer.current);
      setRecordingDuration(0);
    }
    return () => clearInterval(recordingTimer.current);
  }, [isRecording]);

  const toggleCameraType = () => {
    if (isLive && agoraService.engine) {
      try {
        agoraService.engine.switchCamera();
      } catch (e) {
        console.warn('[Camera] Agora camera switch failed:', e.message);
      }
    }
    setCameraType(prev => prev === 'back' ? 'front' : 'back');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  // Next-Gen Audio Player Manifest (Guard protected for recording synchronization)
  const audioPlayer = useAudioPlayer(selectedMusic?.url || null);

  useEffect(() => {
    if (audioPlayer) {
      audioPlayer.loop = true;
      try {
        audioPlayer.seekTo(selectedMusic?.startTime || 0);
      } catch (e) {
        console.warn('[Camera] Audio seek failed:', e.message);
      }
    }
    return () => {
      try {
        if (audioPlayer && typeof audioPlayer.pause === 'function') {
          audioPlayer.pause();
        }
      } catch (e) {
        console.log('[Camera] Safe cleanup: Audio player already released.');
      }
    };
  }, [audioPlayer, selectedMusic]);

  const startRecording = async () => {
    if (cameraMode === 'LIVE') {
      startLiveBroadcasting();
      return;
    }
    if (!cameraRef.current || !isCameraReady || isRecording || isPreparing) return;
    
    if (flash !== 'off') {
      setShowFlashOverlay(true);
      setTimeout(() => setShowFlashOverlay(false), 80);
    }

    setIsPreparing(true);
    triggerHaptic('success');
    
    // Safety Delay: Ensure hardware is locked and ready for capture
    await new Promise(resolve => setTimeout(resolve, 300));

    try {
      // Feature 7: Synchronized Audio Manifestation
      if (audioPlayer && selectedMusic) {
        try {
          audioPlayer.seekTo(selectedMusic.startTime || 0);
          audioPlayer.play();
        } catch (e) {
          console.warn('[Camera] Audio sync failed:', e.message);
        }
      }

      if (setAudioModeAsync) {
        try {
          await setAudioModeAsync({
            allowsRecording: true,
            playsInSilentMode: true,
            // InterruptionModeIOS.MixWithOthers = 0 (must be number, not string)
            interruptionModeIOS: InterruptionModeIOS?.MixWithOthers ?? 0,
            shouldDuckAndroid: true,
          });
        } catch (e) {
          console.warn('[Camera] Audio mode setup:', e?.message);
        }
      }

      const maxDuration =
        cameraMode === 'SHORTS'
          ? videoDuration === '15s'
            ? TWIN_SHORT_QUICK_SECONDS
            : TWIN_SHORT_MAX_SECONDS
          : videoDuration === '15s'
            ? 15
            : videoDuration === '60s'
              ? 60
              : 600;

      // Attempt with audio first; fall back to muted if AVAudioSession rejects
      const attemptRecord = async (mute) => {
        setIsRecording(true);
        setIsPreparing(false);
        try {
          const video = await cameraRef.current.recordAsync({ maxDuration, mute });
          if (video?.uri) handleVideoCaptured(video.uri);
        } catch (err) {
          setIsRecording(false);
          if (!mute) {
            // Audio session rejected — retry silently rather than hard-failing
            console.warn('[Camera] Audio recording failed, retrying muted:', err.message);
            setIsPreparing(true);
            await new Promise(r => setTimeout(r, 200));
            await attemptRecord(true);
          } else {
            throw err; // muted also failed — surface to outer catch
          }
        }
      };

      await attemptRecord(false);
    } catch (err) {
      console.error('[Camera] Recording Failed:', err.message);
      setIsRecording(false);
      setIsPreparing(false);
      try { audioPlayer?.pause(); } catch (e) {}
    }
  };

  const stopRecording = async () => {
    if (cameraMode === 'LIVE') {
      stopLiveBroadcasting();
      return;
    }
    if (!cameraRef.current || !isRecording) return;
    try {
      // Feature 7: Audio Cleanup
      try {
        if (audioPlayer) audioPlayer.pause();
      } catch (e) {}

      await cameraRef.current.stopRecording();
      setIsRecording(false);
      triggerHaptic('medium');
    } catch (err) {
      console.error('[Camera] Stop Failed:', err.message);
      setIsRecording(false);
    }
  };

  const startLiveBroadcasting = async () => {
    if (!canAccessLive) return;
    if (isLive) return;
    triggerHaptic('success');
    try {
      await startLive();
      setIsRecording(true);
    } catch (err) {
      Alert.alert('Neural Link Failure', 'Could not establish live frequency.');
    }
  };

  const stopLiveBroadcasting = async () => {
    if (!isLive) return;
    try {
      const summaryStats = await stopLive();
      setIsRecording(false);
      triggerHaptic('medium');
      if (summaryStats) {
        navigation.navigate('LiveSummary', summaryStats);
      }
    } catch (err) {}
  };

  const pickVideo = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Twin World needs access to your gallery to manifest your local vibes.');
        return;
      }

      triggerHaptic('impactLight');
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        allowsEditing: true,
        quality: 1,
        videoMaxDuration:
          cameraMode === 'SHORTS' ? TWIN_SHORT_MAX_SECONDS : 600,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        triggerHaptic('success');
        handleVideoCaptured(result.assets[0].uri);
      }
    } catch (err) {
      console.error('[Gallery] Manifestation failed:', err.message);
      Alert.alert('Gallery Error', 'Could not access local media.');
    }
  };

  const handleVideoCaptured = (uri) => {
    navigation.navigate('PostEdit', {
      videoUri: uri,
      selectedMusic: selectedMusic,
      isStory: cameraMode === 'STORY 2.0',
      isTwinShort: cameraMode === 'SHORTS',
      activeFilter: activeFilter,
    });
  };

  const selectCameraMode = (mode) => {
    if (mode === 'SHORTS' && !canCreateShorts) {
      Alert.alert(
        i18n.t('twin_short_creator_title'),
        i18n.t('twin_short_creator_body'),
      );
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCameraMode(mode);
  };

  if (!permission || !permission.granted || !micPermission || !micPermission.granted) return <View style={styles.container} />;

  const FILTERS = [
    { id: 'NONE', icon: 'circle-outline', color: '#666' },
    { id: 'NEO KYOTO', icon: 'gate', color: '#FF3399', isAI: true },
    { id: 'CYBER EYE', icon: 'eye-plus-outline', color: '#00CCFF', isAI: true },
    { id: 'AURA NEXUS', icon: 'orbit', color: '#00FFCC', isAI: true },
    { id: 'VIBE PULSE', icon: 'heart-pulse', color: vibe.primary, isAI: true },
    { id: 'SPECTRAL', icon: 'ghost', color: '#7B2FFF', isAI: true },
    { id: 'BIO OPTIC', icon: 'leaf', color: '#10B981' },
    { id: 'NOIR', icon: 'brightness-4', color: '#FFF' },
  ];

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      
      {isLive ? (
        <RtcSurfaceView 
          canvas={{ uid: 0 }} 
          style={StyleSheet.absoluteFill} 
          zOrderMediaOverlay={false} 
        />
      ) : (
        <View style={styles.cameraStage}>
          <CameraView
            ref={cameraRef}
            style={styles.cameraPreview}
            onCameraReady={() => setIsCameraReady(true)}
            facing={cameraType}
            flash={flash}
            enableTorch={flash === 'on' && isRecording}
            mode={videoDuration === 'PHOTO' ? 'picture' : 'video'}
            zoom={zoom}
          />
        </View>
      )}

      {/* Sentient Enhancement Overlay */}
      {isEnhanced && (
        <LinearGradient 
          colors={['rgba(255,255,255,0.1)', 'transparent']} 
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}

      {/* Dimensional Vibe Overlays */}
      {activeFilter === 'CYBER EYE' && (
        <LinearGradient colors={['rgba(0, 204, 255, 0.1)', 'rgba(255, 51, 153, 0.1)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
      )}
      {activeFilter === 'NEO KYOTO' && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.05)' }]} pointerEvents="none">
          <LinearGradient colors={['rgba(255, 255, 255, 0.2)', 'transparent']} style={StyleSheet.absoluteFill} />
        </View>
      )}
      {activeFilter === 'AURA NEXUS' && (
        <LinearGradient colors={['rgba(0, 255, 204, 0.15)', 'rgba(255, 51, 153, 0.15)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
      )}
      {activeFilter === 'VIBE PULSE' && (
        <LinearGradient colors={[vibe.primary + '22', 'transparent', vibe.secondary + '22']} style={StyleSheet.absoluteFill} pointerEvents="none" />
      )}
      {activeFilter === 'SPECTRAL' && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.08)' }]} pointerEvents="none">
          <LinearGradient colors={['rgba(123, 47, 255, 0.2)', 'transparent']} style={StyleSheet.absoluteFill} />
        </View>
      )}
      {activeFilter === 'BIO OPTIC' && (
        <LinearGradient colors={['rgba(255, 230, 0, 0.1)', 'transparent']} style={StyleSheet.absoluteFill} pointerEvents="none" />
      )}
      {activeFilter === 'NOIR' && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.2)' }]} pointerEvents="none" />
      )}

      {!isLowEndDevice ? (
        <LinearGradient
          colors={['rgba(0, 204, 255, 0.15)', 'transparent', 'rgba(255, 51, 153, 0.15)']}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}

      <Animated.View style={[StyleSheet.absoluteFill, uiStyle]} pointerEvents="box-none">
        
        {/* TOP HUD: Add Sound & Close */}
        {!isLive && (
          <View style={[styles.topActions, { paddingTop: insets.top + 10 }]}>
            {isRecording && cameraMode !== 'LIVE' ? (
              <View style={styles.recordingHUD}>
                <View style={styles.recordingProgressBarContainer}>
                  <Animated.View 
                    style={[
                      styles.recordingProgressBar, 
                      { 
                        width: `${Math.min(100, (recordingDuration / (videoDuration === '15s' ? 15 : (videoDuration === '60s' ? 60 : 600))) * 100)}%`,
                        backgroundColor: vibe.primary 
                      }
                    ]} 
                  />
                </View>
                <View style={styles.recordingTimeContainer}>
                  <View style={styles.recordingDot} />
                  <Text style={styles.recordingTimeText}>
                    {Math.floor(recordingDuration / 60).toString().padStart(2, '0')}:{(recordingDuration % 60).toString().padStart(2, '0')}
                  </Text>
                  <Text style={styles.recordingTotalTime}>
                    / {videoDuration === '10m' ? '10:00' : (videoDuration === '60s' ? '01:00' : '00:15')}
                  </Text>
                </View>
              </View>
            ) : (
              <>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.closeBtn}>
                  <Ionicons name="close" size={28} color="#fff" />
                </TouchableOpacity>

                <TouchableOpacity onPress={() => navigation.navigate('MusicPicker')} style={styles.musicPill}>
                  <NeuralBlur intensity={30} tint="dark" style={styles.musicPillBlur}>
                    <Ionicons name="musical-notes" size={16} color="#fff" />
                    <Text style={styles.musicText}>{selectedMusic?.title || 'Add sound'}</Text>
                  </NeuralBlur>
                </TouchableOpacity>

                <View style={styles.topRight}>
                  <View style={{ width: 26 }} />
                </View>
              </>
            )}
          </View>
        )}

        {/* ZOOM TELEMETRY HUD */}
        {!isRecording && (
          <View
            style={[styles.zoomHUD, { top: layoutHeight * 0.32 }]}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderMove={(evt) => {
              const { locationY } = evt.nativeEvent;
              // Normalize vertical movement (rail is approx 120px)
              const newZoom = Math.max(0, Math.min(1, (120 - locationY) / 120));
              setZoom(newZoom);
              if (Math.abs(newZoom - zoom) > 0.05) triggerHaptic('light');
            }}
          >
            <View style={styles.zoomTrack}>
              {[1, 2, 3, 4, 5].map(v => (
                <View key={v} style={styles.zoomTick} />
              ))}
              <View 
                style={[
                  styles.zoomThumb, 
                  { bottom: zoom * 100 }
                ]} 
              >
                <LinearGradient 
                  colors={['#00CCFF', '#FF3399']} 
                  style={StyleSheet.absoluteFill} 
                  borderRadius={10}
                />
              </View>
            </View>
            <Text style={styles.zoomText}>{(1 + zoom * 4).toFixed(1)}x</Text>
          </View>
        )}

        {/* TWIN AI CAST BADGE */}
        <View style={styles.aiCastContainer}>
          {/* STAGE ENTRY GATED FOR DEVELOPMENT 
          <TouchableOpacity 
            onPress={() => {
              triggerHaptic('resonance');
              navigation.navigate('Stage');
            }}
            activeOpacity={0.8}
          >
            <NeuralBlur intensity={40} tint="dark" style={[styles.aiCastBadge, !isTwinAICastEnabled && styles.aiCastBadgeDisabled]}>
              <View style={styles.aiTagPulse}>
                <LinearGradient 
                  colors={['#00CCFF', '#FF3399']} 
                  start={{ x: 0, y: 0 }} 
                  end={{ x: 1, y: 1 }} 
                  style={styles.aiTagGradient}
                >
                  <Text style={styles.aiTagText}>{i18n.t('ai_cast_2_0')}</Text>
                </LinearGradient>
              </View>
              <View style={styles.aiCastText}>
                <Text style={styles.aiCastTitle}>{i18n.t('twin_ai_cast')}</Text>
                <Text style={styles.aiCastSubtitle}>{i18n.t('enter_stage')}</Text>
              </View>
              <Ionicons 
                name="chevron-forward" 
                size={18} 
                color="#FF3399" 
              />
            </NeuralBlur>
          </TouchableOpacity>
          */}
        </View>

        {/* RIGHT RAIL */}
        {!isLive && (
          <View style={styles.rightRail}>
            {!isRecording && (
              <TouchableOpacity onPress={toggleCameraType} style={styles.sideAction}>
                 <MaterialCommunityIcons name="camera-flip" size={26} color="#00CCFF" style={styles.sideIconShadow} />
                 <Text style={styles.sideLabel}>{i18n.t('flip')}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={toggleFlash} style={styles.sideAction}>
               <MaterialCommunityIcons 
                 name={flash === 'on' ? "flash" : flash === 'auto' ? "flash-auto" : "flash-outline"} 
                 size={26} 
                 color={flash !== 'off' ? "#FFE600" : "#fff"} 
                 style={flash !== 'off' && styles.sideIconShadow}
               />
               <Text style={styles.sideLabel}>{i18n.t('flash')}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={toggleTimer} style={styles.sideAction}>
               <MaterialCommunityIcons 
                 name={timer > 0 ? "timer-sand" : "timer-outline"} 
                 size={24} 
                 color={timer > 0 ? "#FF3399" : "#fff"} 
               />
               <Text style={styles.sideLabel}>{timer > 0 ? `${timer}s` : 'Timer'}</Text>
            </TouchableOpacity>

            {isRailExpanded && (
              <>
                <TouchableOpacity onPress={() => setShowFilters(!showFilters)} style={styles.sideAction}>
                   <MaterialCommunityIcons 
                     name="view-grid-outline" 
                     size={24} 
                     color={showFilters ? "#00CCFF" : "#fff"} 
                     style={showFilters && styles.sideIconShadow}
                   />
                   <Text style={styles.sideLabel}>{i18n.t('lenses')}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => { setIsEnhanced(!isEnhanced); triggerHaptic('impactLight'); }} style={styles.sideAction}>
                   <MaterialCommunityIcons 
                     name="auto-fix" 
                     size={24} 
                     color={isEnhanced ? "#FF3399" : "#fff"} 
                     style={isEnhanced && styles.sideIconShadow}
                   />
                   <Text style={styles.sideLabel}>{i18n.t('enhance')}</Text>
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity onPress={() => { setIsRailExpanded(!isRailExpanded); triggerHaptic('impactLight'); }} style={styles.sideAction}>
               <Ionicons name={isRailExpanded ? "chevron-up" : "chevron-down"} size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        )}

        {/* Countdown Manifestation */}
        {countdown > 0 && (
          <View style={styles.countdownContainer}>
            <Text style={styles.countdownText}>{countdown}</Text>
          </View>
        )}

        {/* ─── EFFECTS HUB 2.0: NEURAL LENSES ─── */}
        {showFilters && !isRecording && (
          <View style={styles.effectsHub}>
            <NeuralBlur intensity={60} tint="dark" style={styles.hubContainer}>
              <View style={styles.hubHeader}>
                <View style={[styles.hubIndicator, { backgroundColor: vibe.primary }]} />
                <Text style={styles.hubTitle}>{i18n.t('neural_lenses_2_0')}</Text>
                <TouchableOpacity onPress={() => setShowFilters(false)} style={styles.hubClose}>
                   <Ionicons name="chevron-down" size={20} color="rgba(255,255,255,0.4)" />
                </TouchableOpacity>
              </View>

              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false} 
                contentContainerStyle={styles.effectsRail}
              >
                {FILTERS.map(f => (
                  <TouchableOpacity 
                    key={f.id} 
                    onPress={() => {
                      setActiveFilter(f.id);
                      triggerHaptic('resonance');
                    }} 
                    style={styles.effectNode}
                  >
                    <View style={[
                      styles.effectPreview, 
                      { backgroundColor: f.color + '15' },
                      activeFilter === f.id && { borderColor: f.color, borderWidth: 2 }
                    ]}>
                      <MaterialCommunityIcons 
                        name={f.icon} 
                        size={28} 
                        color={activeFilter === f.id ? f.color : 'rgba(255,255,255,0.3)'} 
                      />
                      {activeFilter === f.id && (
                        <LinearGradient
                          colors={[f.color + '33', 'transparent']}
                          style={StyleSheet.absoluteFill}
                        />
                      )}
                      {f.isAI && (
                        <View style={[styles.aiBadge, { backgroundColor: f.color }]}>
                          <Text style={styles.aiBadgeText}>{i18n.t('ai')}</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[
                      styles.effectLabel, 
                      activeFilter === f.id && { color: vibe.primary, fontWeight: '900' }
                    ]}>{f.id}</Text>
                    {activeFilter === f.id && <View style={[styles.activeDot, { backgroundColor: vibe.primary }]} />}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </NeuralBlur>
          </View>
        )}

        {/* BOTTOM HUD: Modes & Shutter */}
        {!isLive && (
          <View style={[styles.bottomHUD, { paddingBottom: insets.bottom + 10 }]}>
            
            {/* Duration Selector */}
            {!isRecording && (cameraMode === 'CREATE' || cameraMode === 'SHORTS') && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.durationSelector}>
                {(cameraMode === 'SHORTS' ? ['60s', '15s'] : ['10m', '60s', '15s']).map((d) => (
                  <TouchableOpacity key={d} onPress={() => setVideoDuration(d)}>
                    <Text style={[styles.durationText, videoDuration === d && styles.durationActive]}>{d}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            <View style={styles.shutterRow}>
              {/* Clips Icon Node */}
              <TouchableOpacity onPress={pickVideo} style={styles.uploadContainer}>
                <View style={styles.galleryPreview}>
                  <Ionicons name="images" size={18} color="#fff" />
                </View>
                <Text style={styles.uploadText}>{i18n.t('clips')}</Text>
              </TouchableOpacity>

              {/* MAIN SENTIENT SHUTTER */}
              <TouchableOpacity 
                onPressIn={() => { orbScale.value = withSpring(1.2); }}
                onPressOut={() => { orbScale.value = withSpring(1); }}
                onPress={isRecording ? stopRecording : startRecordingFlow}
                style={[styles.shutterContainer, { borderColor: cameraMode === 'LIVE' ? '#FF3399' : 'rgba(0, 204, 255, 0.4)' }]}
              >
                <Animated.View style={[styles.shutterOuter, orbStyle]}>
                   <LinearGradient
                     colors={
                       cameraMode === 'STORY 2.0'
                         ? ['#FF3399', '#7B2FFF']
                         : cameraMode === 'SHORTS'
                           ? ['#00F5FF', '#FF3399']
                           : ['#00CCFF', '#FF3399']
                     }
                     start={{ x: 0, y: 0 }}
                     end={{ x: 1, y: 1 }}
                     style={[styles.shutterInner, isRecording && styles.shutterInnerActive]}
                   />
                </Animated.View>
              </TouchableOpacity>

              {/* Effects Portal Node */}
              <TouchableOpacity onPress={() => setShowFilters(true)} style={styles.effectsContainer}>
                <View style={styles.effectsPreview}>
                  <LinearGradient 
                    colors={['#FF3399', '#7B2FFF', '#00CCFF']} 
                    style={StyleSheet.absoluteFill}
                  />
                  <Ionicons name="sparkles" size={18} color="#fff" style={styles.effectsIcon} />
                </View>
                <Text style={styles.effectsText}>{i18n.t('effects')}</Text>
              </TouchableOpacity>
            </View>

            {/* Main Mode Switcher */}
            <View style={styles.mainModes}>
              <Animated.View
                style={[
                  styles.modeIndicator,
                  modeIndicatorStyle,
                  {
                    width: layoutWidth / modes.length - 40,
                    left: (layoutWidth / modes.length - (layoutWidth / modes.length - 40)) / 2,
                  },
                ]}
              />
              {modes.map((m) => (
                <TouchableOpacity
                  key={m}
                  style={styles.modeTab}
                  onPress={() => selectCameraMode(m)}
                >
                  <Text style={[styles.modeLabel, cameraMode === m && styles.modeLabelActive]}>{m}</Text>
                </TouchableOpacity>
              ))}
            </View>

          </View>
        )}

        {cameraMode === 'STORY 2.0' && !isRecording && (
          <View style={{ position: 'absolute', top: insets.top + 72, width: '100%', alignItems: 'center', pointerEvents: 'none' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255, 51, 153, 0.2)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: '#FF3399' }}>
              <MaterialCommunityIcons name="lightning-bolt" size={16} color="#FF3399" />
              <Text style={{ color: '#FF3399', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginLeft: 6 }}>{i18n.t('energy_decay_active')}</Text>
            </View>
          </View>
        )}

        {cameraMode === 'SHORTS' && !isRecording && (
          <View style={{ position: 'absolute', top: insets.top + 72, width: '100%', alignItems: 'center', pointerEvents: 'none' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0, 245, 255, 0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: '#00F5FF' }}>
              <MaterialCommunityIcons name="movie-open-play-outline" size={16} color="#00F5FF" />
              <Text style={{ color: '#00F5FF', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginLeft: 6 }}>
                {i18n.t('twin_short_title')}
              </Text>
            </View>
          </View>
        )}

        {cameraMode === 'LIVE' && (
          <BroadcasterNode 
            liveStreamId={liveStreamId} 
            user={user} 
            profile={profile} 
            recordingDuration={recordingDuration} 
            isLive={isLive}
            onClose={stopRecording}
            onFlipCamera={toggleCameraType}
          />
        )}

        {showFlashOverlay && (
          <View style={styles.flashOverlay} pointerEvents="none" />
        )}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  cameraStage: { ...StyleSheet.absoluteFillObject, backgroundColor: '#000', overflow: 'hidden' },
  cameraPreview: { flex: 1, width: '100%' },
  topActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20 },
  recordingHUD: { flex: 1, alignItems: 'center', gap: 8 },
  recordingProgressBarContainer: { width: '100%', height: 4, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 2, overflow: 'hidden' },
  recordingProgressBar: { height: '100%', borderRadius: 2 },
  recordingTimeContainer: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.4)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  recordingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FF3399' },
  recordingTimeText: { color: '#fff', fontSize: 14, fontWeight: '900', fontVariant: ['tabular-nums'] },
  recordingTotalTime: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: '700' },
  closeBtn: { padding: 4 },
  musicPill: { overflow: 'hidden', borderRadius: 20 },
  musicPillBlur: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  musicText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  topRight: { flexDirection: 'row', gap: 15 },
  
  aiCastContainer: { position: 'absolute', top: 110, width: '100%', alignItems: 'center' },
  aiCastBadge: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, gap: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  aiCastBadgeDisabled: { opacity: 0.7 },
  aiTagPulse: { borderRadius: 8, overflow: 'hidden' },
  aiTagGradient: { paddingHorizontal: 6, paddingVertical: 2 },
  aiTagText: { color: '#fff', fontSize: 7, fontWeight: '900' },
  aiCastText: { alignItems: 'center' },
  aiCastTitle: { color: '#fff', fontSize: 13, fontWeight: '900' },
  aiCastSubtitle: { color: 'rgba(255,255,255,0.5)', fontSize: 9, fontWeight: '700', textTransform: 'uppercase' },
  
  zoomHUD: { position: 'absolute', left: 20, width: 40, alignItems: 'center', gap: 10, zIndex: 10 },
  zoomTrack: { width: 4, height: 120, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 2, alignItems: 'center', justifyContent: 'center' },
  zoomTick: { width: 8, height: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginVertical: 8 },
  zoomThumb: { position: 'absolute', width: 20, height: 20, borderRadius: 10, left: -8, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.5, shadowRadius: 4, zIndex: 2 },
  zoomText: { color: '#fff', fontSize: 11, fontWeight: '900', textShadowColor: '#000', textShadowRadius: 4 },

  rightRail: { position: 'absolute', right: 20, top: '28%', gap: 18, alignItems: 'center' },
  sideAction: { alignItems: 'center', gap: 2 },
  sideIconShadow: { textShadowColor: '#FF3399', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8 },
  sideLabel: { color: '#fff', fontSize: 10, fontWeight: '900', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.8, shadowRadius: 2 },

  bottomHUD: { position: 'absolute', bottom: 0, width: '100%', alignItems: 'center', gap: 20 },
  durationSelector: { gap: 25, paddingHorizontal: 40, height: 30 },
  durationText: { color: 'rgba(255,255,255,0.5)', fontSize: 14, fontWeight: '900' },
  durationActive: { color: '#fff' },

  shutterRow: { flexDirection: 'row', alignItems: 'center', width: '100%', justifyContent: 'space-around', paddingHorizontal: 20, marginVertical: 10 },
  uploadContainer: { alignItems: 'center', gap: 5, width: 60 },
  galleryPreview: {
    width: 34,
    height: 34,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  galleryThumb: { width: '100%', height: '100%' },
  uploadText: { color: '#fff', fontSize: 10, fontWeight: '900', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.8, shadowRadius: 2 },
  
  effectsContainer: { alignItems: 'center', gap: 5, width: 60 },
  effectsPreview: { width: 34, height: 34, borderRadius: 8, overflow: 'hidden', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.8)', justifyContent: 'center', alignItems: 'center' },
  effectsIcon: { shadowColor: '#000', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.5, shadowRadius: 4 },
  effectsText: { color: '#fff', fontSize: 10, fontWeight: '900', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.8, shadowRadius: 2 },
  
  shutterContainer: { width: 88, height: 88, borderRadius: 44, borderWidth: 4, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.2)' },
  shutterOuter: { width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(255,255,255,0.15)', padding: 4, justifyContent: 'center', alignItems: 'center' },
  shutterInner: { width: '100%', height: '100%', borderRadius: 32 },
  shutterInnerActive: { transform: [{ scale: 0.6 }], borderRadius: 12 },
  
  filterBubbles: { flexDirection: 'row', gap: 10, width: 60, justifyContent: 'center' },
  filterBubble: { width: 34, height: 34, borderRadius: 17, overflow: 'hidden', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)' },
  filterImg: { width: '100%', height: '100%' },

  mainModes: { flexDirection: 'row', paddingVertical: 15, alignItems: 'center', justifyContent: 'center', width: '100%', position: 'relative' },
  modeTab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  modeIndicator: {
    position: 'absolute',
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0, 204, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.4)',
  },
  modeLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 13, fontWeight: '900', letterSpacing: 1 },
  modeLabelActive: { color: '#00CCFF', textShadowColor: '#FF3399', textShadowRadius: 10, textShadowOffset: { width: 0, height: 0 } },
  
  countdownContainer: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', zIndex: 999 },
  countdownText: { color: '#fff', fontSize: 160, fontWeight: '900', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.6, shadowRadius: 15 },
  flashOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: '#fff', zIndex: 9999 },

  effectsHub: { 
    position: 'absolute', 
    bottom: 110, 
    width: '100%', 
    height: 180, 
    zIndex: 1000 
  },
  hubContainer: { 
    flex: 1, 
    borderTopLeftRadius: 30, 
    borderTopRightRadius: 30, 
    borderTopWidth: 1, 
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden'
  },
  hubHeader: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 15, 
    gap: 10 
  },
  hubIndicator: { width: 4, height: 16, borderRadius: 2 },
  hubTitle: { color: '#fff', fontSize: 11, fontWeight: '900', letterSpacing: 2 },
  hubClose: { marginLeft: 'auto' },
  effectsRail: { paddingHorizontal: 20, paddingBottom: 20, gap: 15, alignItems: 'center' },
  effectNode: { alignItems: 'center', gap: 8, width: 70 },
  effectPreview: { 
    width: 60, 
    height: 60, 
    borderRadius: 30, 
    overflow: 'hidden', 
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)'
  },
  effectImg: { width: '100%', height: '100%' },
  aiBadge: { 
    position: 'absolute', 
    top: 0, 
    right: 0, 
    paddingHorizontal: 4, 
    paddingVertical: 1, 
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#000'
  },
  aiBadgeText: { color: '#000', fontSize: 7, fontWeight: '900' },
  effectLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '800', textAlign: 'center', textTransform: 'uppercase' },
  activeDot: { width: 4, height: 4, borderRadius: 2, marginTop: -2 }
});

export default CameraScreen;
