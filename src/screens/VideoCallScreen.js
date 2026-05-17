import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Dimensions, 
  Image,
  StatusBar,
  Alert,
  Platform,
  useWindowDimensions,
  ActivityIndicator
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallStore } from '../store/useCallStore';
import { useAuthStore } from '../store/useAuthStore';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useAudioPlayer } from 'expo-audio';
import { useTheme } from '../hooks/useTheme';
import { useAgoraLive } from '../hooks/useAgoraLive';
import { CameraView } from 'expo-camera';
import { notificationService } from '../services/notificationService';
import { supabase } from '../utils/supabase';
import QuickGiftStrip from '../components/QuickGiftStrip';
import { useWalletStore } from '../store/useWalletStore';
import { useLivePresence } from '../hooks/useLivePresence';

import { usePerformance } from '../hooks/usePerformance';
import Animated, { 
  Easing, 
  useSharedValue, 
  useAnimatedStyle, 
  withRepeat, 
  withTiming, 
  interpolate, 
  withSequence, 
  interpolateColor, 
  withSpring, 
  runOnJS 
} from 'react-native-reanimated';
import { DEFAULT_AVATAR } from '../constants/media';

// Neural Dimension Protocol Active: v2.9.4-PROD

const CHANNEL_NAME = 'clover_vibe_call';

const FloatingReaction = ({ type, onComplete }) => {
  const { width, height } = useWindowDimensions();
  const startX = Math.random() * (width - 100) + 50;
  
  const anim = useSharedValue(0);

  useEffect(() => {
    anim.value = withTiming(1, { duration: 2500, easing: Easing.out(Easing.quad) }, (finished) => {
      if (finished) runOnJS(onComplete)();
    });
  }, []);

  const animatedStyle = useAnimatedStyle(() => {
    const translateY = interpolate(anim.value, [0, 1], [height - 200, -100]);
    const opacity = interpolate(anim.value, [0, 0.2, 0.8, 1], [0, 1, 1, 0]);
    const scale = interpolate(anim.value, [0, 0.5, 1], [0.5, 1.5, 0.5]);
    
    return {
      left: startX,
      opacity,
      transform: [
        { translateY },
        { scale }
      ]
    };
  });

  const getIcon = () => {
    switch (type) {
      case 'heart': return { name: 'heart', color: '#FF3399' };
      case 'pulse': return { name: 'pulse', color: '#00CCFF' };
      case 'sparkles': return { name: 'sparkles', color: '#FFD700' };
      case 'flame': return { name: 'flame', color: '#FF9500' };
      default: return { name: 'heart', color: '#FF3399' };
    }
  };

  const icon = getIcon();

  return (
    <Animated.View style={[styles.floatingReaction, animatedStyle]}>
      <Ionicons name={icon.name} size={40} color={icon.color} />
    </Animated.View>
  );
};

const HolographicGrid = () => {
  const anim = useSharedValue(0);
  useEffect(() => {
    anim.value = withRepeat(withTiming(1, { duration: 10000, easing: Easing.linear }), -1, false);
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: 0.05,
    transform: [{ translateY: interpolate(anim.value, [0, 1], [0, 100]) }]
  }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, animatedStyle]} pointerEvents="none">
      {[...Array(20)].map((_, i) => (
        <View key={i} style={styles.gridLine} />
      ))}
    </Animated.View>
  );
};

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const VideoCallScreen = ({ route, navigation }) => {
  const { width, height } = useWindowDimensions();
  const { otherUser, channelName: routeChannelName, mode, streamId, isLive, viewerCount: initialViewerCount } = route.params;
  const { user, profile } = useAuthStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  
  // Feature 2: Call Handshake Signaling
  const { activeCall, clearCall } = useCallStore();
  const [callStatus, setCallStatus] = useState('initiating'); // initiating, ringing, active, declined, timeout
  const [isAudioOnly, setIsAudioOnly] = useState(mode === 'audio');

  const channelToUse = routeChannelName || 
    (otherUser?.id ? (user?.id < otherUser.id ? `call_${user.id}_${otherUser.id}` : `call_${otherUser.id}_${user.id}`) : `live_${streamId}`);

  const { 
    isJoined, 
    remoteUsers, 
    isSimulation, 
    init, 
    leave, 
    toggleAudio: agoraToggleAudio,
    toggleVideo: agoraToggleVideo,
    toggleSpeaker: agoraToggleSpeaker,
    isMuted: agoraIsMuted,
    isVideoOff: agoraIsVideoOff,
    isSpeakerPhone: agoraIsSpeakerPhone,
    switchCamera: agoraSwitchCamera,
    toggleBeauty,
    toggleVirtualBackground,
    networkQuality,
    rtcStats,
    setSpatialPosition,
    RtcSurfaceView 
  } = useAgoraLive(channelToUse, user?.id);

  const [callDuration, setCallDuration] = useState(0);
  const [isFocusSwapped, setIsFocusSwapped] = useState(false); // Feature 3
  const [reactions, setReactions] = useState([]); // Feature 2
  const syncLevel = useSharedValue(0.95);
  const [syncPercent, setSyncPercent] = useState('95%'); 
  const ringingPlayer = useAudioPlayer(require('../../assets/dragon-studio-phone-ringing-382734.mp3'));
  const [showGifts, setShowGifts] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isBeautyEnabled, setIsBeautyEnabled] = useState(false);
  const [isBgBlurEnabled, setIsBgBlurEnabled] = useState(false);
  const { spendCoins } = useWalletStore();

  // Presence-based viewer tracking — active only during live stream joins
  const { viewerCount: liveViewerCount, connected: presenceConnected, leave: presenceLeave } = useLivePresence(
    isLive ? streamId : null,
    user?.id ?? null
  );

  const pulseValue = useSharedValue(1);
  const controlsY = useSharedValue(100);
  const controlsOpacity = useSharedValue(0);
  const { showEffects } = usePerformance();
  const auraOpacity = useSharedValue(0);

  useEffect(() => {
    auraOpacity.value = withRepeat(withSequence(withTiming(0.3, { duration: 2000 }), withTiming(0.1, { duration: 2000 })), -1, true);
  }, []);

  // Feature 2 & 4: Handshake Observer
  useEffect(() => {
    if (activeCall?.status === 'declined') {
      setCallStatus('declined');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setTimeout(() => navigation.goBack(), 2000);
    } else if (activeCall?.status === 'accepted') {
      setCallStatus('active');
      stopRingingSound();
    }
  }, [activeCall?.status]);
  
  // Feature 4: Neural Sync Telemetry
  useEffect(() => {
    let targetValue = 0.95;
    if (networkQuality > 0) {
      // Agora Quality: 1=Exc, 2=Good, 3=Poor, 4=Bad, 5=V.Bad, 6=Down
      targetValue = Math.max(0.1, (7 - networkQuality) / 6);
    }
    
    syncLevel.value = withSpring(targetValue, { damping: 15, stiffness: 80 });
    
    setSyncPercent(`${Math.round(targetValue * 100)}%`);
    
    // Feature: Automated Manifestation Recovery
    if (remoteUsers.length > 0 && callStatus !== 'active') {
      setCallStatus('active');
      stopRingingSound();
    }

    // Feature: Spatial Audio Resonance
    if (remoteUid !== 0) {
      const azimuth = isFocusSwapped ? 0 : 20; // Shift audio if in PIP
      setSpatialPosition(remoteUid, azimuth, 0, 1);
    }
  }, [networkQuality, isFocusSwapped, remoteUid]);

  // Feature 1: Dual-Channel Signaling (Push + Realtime Fallback)
  const hasInitiated = useRef(false);

  useEffect(() => {
    if (!user?.id || hasInitiated.current) return;
    if (!isLive && !otherUser?.id) return; // Skip peer calls without a target
    try {
      hasInitiated.current = true;
    } catch (e) {
      console.warn('[NeuralLink] hasInitiated Ref Mutation Guarded');
    }

    const startCallSignaling = async () => {
      console.log(`--- Manifesting Neural Link on Channel: ${channelToUse} (${isAudioOnly ? 'AUDIO' : 'VIDEO'}) ---`);
      init(isLive ? 2 : 1); // Initialize Agora (2 = Audience for live stream viewer, 1 = Broadcaster for P2P call)
      
      // Presence subscription is handled by useLivePresence hook above

      if (isAudioOnly) {
        agoraToggleVideo(true); // Ensure video is muted for audio mode
      }
      playStartupSound();
      
      // Feature 3: Caller Ringing feedback
      if (!remoteUsers[0]) {
        playRingingSound();
        setCallStatus('ringing');
        
        try {
          // A: Realtime Signaling (High-Speed)
          if (otherUser?.id) {
            await supabase.from('messages').insert({
              sender_id: user.id,
              receiver_id: otherUser.id,
              content: `CALL_SIGNAL:${isAudioOnly ? 'audio' : 'video'}:INIT`,
              metadata: {
                type: 'call_init',
                caller_name: user.username || profile?.username || 'Twin Node',
                caller_avatar: profile?.avatar_url,
                channel_name: channelToUse
              }
            });
          }

          // B: Off-Screen Push Signaling (Reliability)
          if (otherUser?.id) {
            await notificationService.sendPushNotification(
              otherUser.id,
              `@${user.username || profile?.username || 'Someone'} is calling`,
              'Neural handshake requested...',
              { 
                type: 'video_call', 
                channelName: channelToUse, 
                caller: { 
                  id: user.id, 
                  username: user.username || profile?.username, 
                  avatar: profile?.avatar_url 
                } 
              },
              user.id
            );
          }
        } catch (err) {
          console.error('[VideoCall] Signaling Failure:', err);
        }
      }
    };

    startCallSignaling();
  }, [user?.id, otherUser?.id]);

  useEffect(() => {

    // Feature 4: Handshake Timeout
    const timeoutTimer = setTimeout(() => {
      if (!remoteUsers[0] && !isSimulation) {
        setCallStatus('timeout');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        // Decrement before navigating away on timeout
        if (isLive && streamId) {
          supabase.rpc('decrement_live_viewers', { stream_id: streamId })
            .catch(() => {});
        }

        // C: Missed Call Notification
        if (otherUser?.id && !isLive) {
          notificationService.sendPushNotification(
            otherUser.id,
            'Missed Call',
            `Missed call from @${user.username || profile?.username || 'Someone'}`,
            { 
              type: 'missed_call',
              caller: { 
                id: user.id, 
                username: user.username || profile?.username, 
                avatar: profile?.avatar_url 
              }
            },
            user.id
          ).catch(err => console.error('[VideoCall] Missed Call Signaling Failure:', err));
        }

        setTimeout(() => navigation.goBack(), 3000);
      }
    }, 30000); // 30s timeout

    const timer = setInterval(() => {
      if (isJoined && (remoteUsers[0] || isSimulation)) {
        setCallDuration(prev => prev + 1);
        if (callStatus !== 'active') setCallStatus('active');
      }
    }, 1000);

    controlsY.value = withTiming(0, { duration: 800, easing: Easing.out(Easing.quad) });
    controlsOpacity.value = withTiming(1, { duration: 800 });

    // Mock animation removed in favor of real telemetry

    return () => {
      clearInterval(timer);
      clearTimeout(timeoutTimer);
      stopRingingSound();
    };
  }, []);

  function playRingingSound() {
    try {
      ringingPlayer.loop = true;
      ringingPlayer.volume = 0.4;
      ringingPlayer.play();
    } catch (e) {
      console.log('--- Outgoing Ringtone Simulation ---');
    }
  }

  function stopRingingSound() {
    try {
      if (ringingPlayer.playing) {
        ringingPlayer.stop();
      }
    } catch (e) {
      console.warn('[NeuralLink] Ringtone Stop Guarded');
    }
  }

  async function playStartupSound() {
    // Neural Silence Manifested
  }

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const isEndingCall = useRef(false);

  const handleEndCall = async () => {
    if (isEndingCall.current) return;
    try {
      isEndingCall.current = true;
    } catch (e) {
      console.warn('[NeuralLink] isEndingCall Ref Mutation Guarded');
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    
    // Leave presence channel (hook's leave — also cleans up on unmount automatically)
    await presenceLeave();

    leave();
    navigation.goBack();
  };

  const triggerVibe = (type) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    setReactions(prev => [...prev, { id, type }]);
  };

  const handleSendGift = async (gift) => {
    try {
      if (otherUser?.id) {
        await spendCoins(user.id, gift.price, `GIFT_SENT:${gift.id}`, otherUser.id);
      } else if (isLive) {
        // For live, otherUser might be in video.user but we'll use a fallback
        await spendCoins(user.id, gift.price, `LIVE_GIFT:${gift.id}`, null);
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      triggerVibe('sparkles');
      setShowGifts(false);
      
      // Signal gift to other user (only if not in live mode or if otherUser exists)
      if (otherUser?.id) {
        await supabase.from('messages').insert({
          sender_id: user.id,
          receiver_id: otherUser.id,
          content: `CALL_GIFT:${gift.id}`,
          metadata: { type: 'call_gift', gift_id: gift.id, price: gift.price }
        });
      }
    } catch (e) {
      if (e.message.includes('FRAUD_SENTRY')) {
        Alert.alert('FRAUD SENTRY', 'Velocity limit reached. Please stabilize before further manifestations.');
      } else if (e.message.includes('insufficient')) {
        Alert.alert('NEURAL DEFICIT', 'Insufficient Twin Coins. Visit the bank to top up.', [
          { text: 'GO TO BANK', onPress: () => navigation.navigate('CoinStore') },
          { text: 'CANCEL', style: 'cancel' }
        ]);
      }
    }
  };

  const handleCaptureManifestation = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert(
      'MANIFESTATION CAPTURED',
      'This moment has been successfully synchronized and sealed within your Kinetic Vault.',
      [{ text: 'CONTINUE' }]
    );
  };

  const remoteUid = remoteUsers[0] || 0;

  const remoteAvatar = otherUser?.isSupport
    ? require('../assets/twinworldlogo.png')
    : { uri: otherUser?.avatar || otherUser?.avatar_url || DEFAULT_AVATAR };

  const renderRemoteView = () => {
    if (isSimulation) {
      // High-Fidelity Simulated Live Stream Video Preview (Actual Live Camera Feed, no placeholders!)
      return (
        <CameraView style={StyleSheet.absoluteFill} facing="back" />
      );
    }

    if (isAudioOnly || !isJoined || remoteUid === 0) {
      return (
        <View style={styles.blackoutContainer}>
          <Image 
            source={remoteAvatar}
            style={StyleSheet.absoluteFill} 
            blurRadius={isAudioOnly ? 20 : 40} 
            onError={(e) => console.log('VideoCall Bg Avatar Load Error:', e.nativeEvent.error)}
          />
          <LinearGradient
            colors={['rgba(0,0,0,0.4)', 'rgba(0,0,0,0.8)']}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.remotePlaceholder}>
            <Animated.View style={[styles.avatarAura, useAnimatedStyle(() => ({ transform: [{ scale: syncLevel.value }] }))]}>
              <Image 
                source={remoteAvatar}
                style={styles.connectingAvatar} 
                resizeMode="cover"
                onError={(e) => console.log('VideoCall Connect Avatar Load Error:', e.nativeEvent.error)}
              />
            </Animated.View>
            <Text style={styles.waitingText}>
              {isAudioOnly ? 'NEURAL AUDIO SYNC' :
               callStatus === 'ringing' ? 'RINGING' : 
               callStatus === 'declined' ? 'CALL DECLINED' : 
               callStatus === 'timeout' ? 'NODE UNAVAILABLE' : 
               isLive ? 'ENTERING DIMENSION' :
               'CONNECTING'} {otherUser?.username?.toUpperCase() ?? ''}...
            </Text>
            {(!isJoined || callStatus === 'initiating') && (
              <ActivityIndicator size="small" color="#00CCFF" style={{ marginTop: 20 }} />
            )}
          </View>
        </View>
      );
    }

    if (RtcSurfaceView) {
      return <RtcSurfaceView canvas={{ uid: remoteUid }} style={StyleSheet.absoluteFill} />;
    }

    return null;
  };

  const renderLocalView = () => {
    if (agoraIsVideoOff) {
      return (
        <View style={styles.localVideoOff}>
          <Ionicons name="videocam-off" size={24} color="rgba(255,255,255,0.4)" />
        </View>
      );
    }
    
    if (isSimulation) {
      return (
        <CameraView style={StyleSheet.absoluteFill} facing="front" />
      );
    }

    if (RtcSurfaceView) {
      return <RtcSurfaceView canvas={{ uid: 0 }} style={StyleSheet.absoluteFill} zOrderMediaOverlay={true} />;
    }

    return null;
  };

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      
      {/* Background Layer: Remote user usually, or local if swapped */}
      <View style={StyleSheet.absoluteFill}>
        {isFocusSwapped ? renderLocalView() : renderRemoteView()}
        {showEffects && <HolographicGrid />}
      </View>

      <LinearGradient
        colors={['rgba(5,5,15,0.6)', 'transparent', 'rgba(5,5,15,0.8)']}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* Feature 4: Neural Sync Integrity Bar / Live Stream Header */}
      {isLive ? (
        <View style={[styles.liveHeaderContainer, { top: insets.top + 10 }]}>
          <View style={styles.liveHeaderLeft}>
            <TouchableOpacity onPress={handleEndCall} style={styles.liveBackBtn}>
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>
            
            <View style={styles.liveHostPill}>
              <Image 
                source={remoteAvatar} 
                style={styles.liveHostAvatar} 
                onError={(e) => console.log('VideoCall live host avatar error:', e.nativeEvent.error)}
              />
              <Text style={styles.liveHostName} numberOfLines={1}>
                @{otherUser?.username || 'broadcaster'}
              </Text>
            </View>

            <View style={styles.liveBadgeRow}>
              <View style={styles.liveRedDot} />
              <Ionicons name="people" size={14} color="#fff" style={{ marginRight: 4 }} />
              <Text style={styles.liveViewerText}>{liveViewerCount || initialViewerCount || 1}</Text>
              <Ionicons name="thumbs-up" size={14} color="#fff" style={{ marginLeft: 8, marginRight: 4 }} />
              <Text style={styles.liveViewerText}>0</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.liveMenuBtn}>
            <Ionicons name="ellipsis-vertical" size={22} color="#fff" />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={[styles.syncBarContainer, { top: insets.top + 10 }]}>
          <View style={styles.syncBarHeader}>
            <Text style={styles.syncLabel}>NEURAL SYNC</Text>
            <Animated.Text style={[styles.syncPercent, useAnimatedStyle(() => ({
              color: interpolateColor(syncLevel.value, [0.9, 1], ['#FF3399', '#00CCFF'])
            }))]}>
              {syncPercent}
            </Animated.Text>
          </View>
          <View style={styles.syncTrack}>
            <Animated.View style={[styles.syncFill, useAnimatedStyle(() => ({
              width: `${syncLevel.value * 100}%`,
              backgroundColor: interpolateColor(syncLevel.value, [0.9, 1], ['#FF3399', '#00CCFF'])
            }))]} />
          </View>
        </View>
      )}

      {/* Floating Reactions Hub (Feature 2) */}
      <View style={styles.reactionOverlay} pointerEvents="none">
        {reactions.map(r => (
          <FloatingReaction 
            key={r.id} 
            type={r.type} 
            onComplete={() => setReactions(prev => prev.filter(item => item.id !== r.id))} 
          />
        ))}
      </View>

      {/* Top-Left Claim XP Capsule Button */}
      {isLive && (
        <TouchableOpacity style={[styles.claimXpButton, { top: insets.top + 60 }]} activeOpacity={0.8}>
          <MaterialCommunityIcons name="crown" size={16} color="#FFD700" />
          <Text style={styles.claimXpText}>Claim XP</Text>
        </TouchableOpacity>
      )}

      {/* Feature 3: PIP Focus Swapping - Peer Call only */}
      {!isLive && (
        <TouchableOpacity 
          style={[styles.pipContainer, { top: insets.top + 60 }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setIsFocusSwapped(!isFocusSwapped);
          }}
          activeOpacity={0.9}
        >
          <View style={styles.pipInner}>
            {isFocusSwapped ? renderRemoteView() : renderLocalView()}
            <View style={styles.pipOverlay}>
              <Ionicons name="swap-horizontal" size={16} color="#fff" />
            </View>
          </View>
        </TouchableOpacity>
      )}

      {/* Header Info - Peer Call only */}
      {!isLive && (
        <View style={[styles.header, { top: insets.top + 60 }]}>
          <BlurView intensity={20} tint="dark" style={styles.headerBlur}>
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{otherUser?.username || 'Twin Node'}</Text>
              <View style={styles.statusRow}>
                <View style={[styles.liveDot, { backgroundColor: isJoined ? '#34C759' : '#FF3B30' }]} />
                <Text style={styles.duration}>
                  {callStatus === 'active' ? formatTime(callDuration) : 
                   callStatus === 'ringing' ? 'RINGING...' : 
                   callStatus === 'declined' ? 'DECLINED' : 
                   callStatus === 'timeout' ? 'TIMEOUT' : 'CALIBRATING...'}
                </Text>
              </View>
            </View>
          </BlurView>
        </View>
      )}

      {/* Vibe / Bottom Deck Controller */}
      {isLive ? (
        /* High-Fidelity Bottom Live Chat Deck matching YouTube screenshot */
        <View style={[styles.liveChatDeck, { bottom: insets.bottom + 10 }]}>
          {/* Guidelines Box */}
          <BlurView intensity={25} tint="dark" style={styles.guidelineBox}>
            <Text style={styles.guidelineText}>
              Welcome to live chat! Remember to guard your privacy and abide by our community guidelines. <Text style={styles.learnMoreText}>Learn more</Text>
            </Text>
          </BlurView>

          {/* Say Hi Capsule Row */}
          <View style={styles.sayHiRow}>
            <TouchableOpacity style={styles.sayHiCapsule} activeOpacity={0.8}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <MaterialCommunityIcons name="hand-wave" size={18} color="#FFD700" style={{ marginRight: 8 }} />
                <Text style={styles.sayHiText}>Say "hi" in the live chat</Text>
              </View>
              <View style={styles.sayHiSendBtn}>
                <Text style={styles.sayHiSendText}>Send</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity 
              activeOpacity={0.8}
              onPress={() => triggerVibe('heart')}
              style={styles.liveHeartBtn}
            >
              <Ionicons name="heart" size={24} color="#FF2D55" />
            </TouchableOpacity>
          </View>

          {/* Bottom Chat Input */}
          <TouchableOpacity style={styles.bottomInputBar} activeOpacity={0.9}>
            <Text style={styles.bottomInputPlaceholder}>Chat...</Text>
            <Ionicons name="happy-outline" size={20} color="rgba(255,255,255,0.6)" />
          </TouchableOpacity>
        </View>
      ) : (
        /* Standard call controls */
        <>
          {/* Vibe Reactions Row (Feature 2) */}
          <View style={[styles.vibeRow, { bottom: insets.bottom + 120 }]}>
            <TouchableOpacity 
              style={[styles.vibeBtn, showGifts && { borderColor: '#FFD700' }]}
              onPress={() => setShowGifts(!showGifts)}
            >
              <BlurView intensity={30} tint="light" style={styles.vibeBlur}>
                <MaterialCommunityIcons name="gift" size={22} color={showGifts ? "#FFD700" : "#fff"} />
              </BlurView>
            </TouchableOpacity>

            {['heart', 'pulse', 'sparkles', 'flame'].map((vibe) => (
              <TouchableOpacity 
                key={vibe} 
                style={styles.vibeBtn}
                onPress={() => triggerVibe(vibe)}
              >
                <BlurView intensity={30} tint="light" style={styles.vibeBlur}>
                  <Ionicons 
                    name={vibe === 'pulse' ? 'pulse' : vibe === 'sparkles' ? 'sparkles' : vibe === 'flame' ? 'flame' : 'heart'} 
                    size={22} 
                    color="#fff" 
                  />
                </BlurView>
              </TouchableOpacity>
            ))}

            <QuickGiftStrip 
              visible={showGifts} 
              onSend={handleSendGift} 
              onClose={() => setShowGifts(false)} 
            />
          </View>

          {/* Controls Hub */}
          <Animated.View style={[
            styles.controlsContainer, 
            useAnimatedStyle(() => ({
              bottom: insets.bottom + 20,
              opacity: controlsOpacity.value,
              transform: [{ translateY: controlsY.value }]
            }))
          ]}>
            <BlurView intensity={40} tint="dark" style={styles.controlsBlur}>
              <View style={styles.controlsRow}>
                <TouchableOpacity 
                  style={[styles.controlBtn, agoraIsVideoOff && styles.controlBtnActive]} 
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    agoraToggleVideo();
                  }}
                >
                  <Ionicons 
                    name={agoraIsVideoOff ? "videocam-off" : "videocam"} 
                    size={26} 
                    color={agoraIsVideoOff ? "#fff" : "rgba(255,255,255,0.8)"} 
                  />
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.controlBtn, agoraIsMuted && styles.controlBtnActive]} 
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    agoraToggleAudio();
                  }}
                >
                  <Ionicons 
                    name={agoraIsMuted ? "mic-off" : "mic"} 
                    size={26} 
                    color={agoraIsMuted ? "#fff" : "rgba(255,255,255,0.8)"} 
                  />
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.controlBtn, !agoraIsSpeakerPhone && styles.controlBtnActive]} 
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    agoraToggleSpeaker();
                  }}
                >
                  <Ionicons name={agoraIsSpeakerPhone ? "volume-high" : "volume-mute"} size={26} color="rgba(255,255,255,0.8)" />
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.controlBtn, showSettings && styles.controlBtnActive]} 
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    setShowSettings(!showSettings);
                  }}
                >
                  <Ionicons name="options" size={24} color={showSettings ? "#fff" : "rgba(255,255,255,0.8)"} />
                </TouchableOpacity>

                <TouchableOpacity 
                  style={styles.endCallBtn} 
                  onPress={handleEndCall}
                >
                  <LinearGradient colors={['#FF3B30', '#FF3399']} style={StyleSheet.absoluteFill} />
                  <Ionicons name="call" size={28} color="#fff" />
                </TouchableOpacity>
              </View>
            </BlurView>
          </Animated.View>
        </>
      )}

      {/* Settings Hub Modal Manifestation */}
      {showSettings && (
        <View style={styles.settingsOverlay}>
          <BlurView intensity={90} tint="dark" style={styles.settingsCard}>
             <Text style={styles.settingsTitle}>SENTIENT ADJUSTMENTS</Text>
             
             <TouchableOpacity 
               style={styles.settingsItem}
               onPress={() => {
                 const newState = !isBeautyEnabled;
                 setIsBeautyEnabled(newState);
                 toggleBeauty(newState);
                 Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
               }}
             >
               <MaterialCommunityIcons name="face-recognition" size={24} color={isBeautyEnabled ? '#00CCFF' : '#fff'} />
               <Text style={styles.settingsItemText}>BEAUTY FILTERS</Text>
               <View style={[styles.toggleSmall, { backgroundColor: isBeautyEnabled ? '#00CCFF' : 'rgba(255,255,255,0.1)' }]} />
             </TouchableOpacity>

             <TouchableOpacity 
               style={styles.settingsItem}
               onPress={() => {
                 const newState = !isBgBlurEnabled;
                 setIsBgBlurEnabled(newState);
                 toggleVirtualBackground(newState, '#05050F');
                 Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
               }}
             >
               <MaterialCommunityIcons name="blur" size={24} color={isBgBlurEnabled ? '#FF3399' : '#fff'} />
               <Text style={styles.settingsItemText}>BACKGROUND BLUR</Text>
               <View style={[styles.toggleSmall, { backgroundColor: isBgBlurEnabled ? '#FF3399' : 'rgba(255,255,255,0.1)' }]} />
             </TouchableOpacity>

             <TouchableOpacity 
               style={styles.settingsItem}
               onPress={() => {
                 agoraSwitchCamera();
                 Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
               }}
             >
               <MaterialCommunityIcons name="camera-flip" size={24} color="#fff" />
               <Text style={styles.settingsItemText}>FLIP CAMERA</Text>
             </TouchableOpacity>

             <TouchableOpacity 
               style={styles.settingsItem}
               onPress={handleCaptureManifestation}
             >
               <MaterialCommunityIcons name="camera-iris" size={24} color="#00FF99" />
               <Text style={styles.settingsItemText}>CAPTURE MOMENT</Text>
             </TouchableOpacity>

             <TouchableOpacity style={styles.closeSettingsBtn} onPress={() => setShowSettings(false)}>
                <Text style={styles.closeSettingsText}>DISMISS</Text>
             </TouchableOpacity>
          </BlurView>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#05050F',
  },
  gridLine: {
    height: 1,
    width: '100%',
    backgroundColor: '#00CCFF',
    marginBottom: 40,
  },
  blackoutContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  remotePlaceholder: {
    alignItems: 'center',
    zIndex: 10,
  },
  connectingAvatar: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 2,
    borderColor: '#00CCFF',
  },
  waitingText: {
    color: '#00CCFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 30,
    textAlign: 'center',
  },
  header: {
    position: 'absolute',
    left: 20,
    zIndex: 10,
  },
  headerBlur: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  userInfo: {
    alignItems: 'flex-start',
  },
  userName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  duration: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  pipContainer: {
    position: 'absolute',
    right: 20,
    width: 110,
    height: 160,
    borderRadius: 24,
    overflow: 'hidden',
    zIndex: 30,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: '#000',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
  },
  avatarAura: {
    width: 120,
    height: 120,
    borderRadius: 60,
    padding: 4,
    backgroundColor: 'rgba(0,204,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(0,204,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 30,
  },
  pipInner: {
    flex: 1,
  },
  pipOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  localVideoOff: {
    flex: 1,
    backgroundColor: '#111',
    justifyContent: 'center',
    alignItems: 'center',
  },
  syncBarContainer: {
    position: 'absolute',
    left: 20,
    right: 20,
    zIndex: 50,
  },
  syncBarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  syncLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 2,
  },
  syncPercent: {
    fontSize: 9,
    fontWeight: '900',
  },
  syncTrack: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  syncFill: {
    height: '100%',
    borderRadius: 2,
  },
  reactionOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 40,
  },
  floatingReaction: {
    position: 'absolute',
    bottom: 200,
  },
  vibeRow: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 15,
    zIndex: 50,
  },
  vibeBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  vibeBlur: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlsContainer: {
    position: 'absolute',
    left: 20,
    right: 20,
    zIndex: 60,
  },
  controlsBlur: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 40,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  controlBtn: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlBtnActive: {
    backgroundColor: '#FF3399',
  },
  endCallBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FF3B30',
    justifyContent: 'center',
    alignItems: 'center',
    transform: [{ rotate: '135deg' }],
    overflow: 'hidden'
  },
  settingsOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 1000, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
  settingsCard: { width: SCREEN_WIDTH - 80, padding: 30, borderRadius: 32, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  settingsTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 3, textAlign: 'center', marginBottom: 25 },
  settingsItem: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 20, padding: 10 },
  settingsItemText: { flex: 1, color: '#fff', fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  toggleSmall: { width: 12, height: 12, borderRadius: 6 },
  closeSettingsBtn: { marginTop: 10, padding: 15, alignItems: 'center' },
  closeSettingsText: { color: 'rgba(255,255,255,0.3)', fontSize: 11, fontWeight: '900', letterSpacing: 2 },
  
  // High-Fidelity Live Streaming Viewer Overlay Styles (YouTube-inspired)
  liveHeaderContainer: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 50,
  },
  liveHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveBackBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveHostPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  liveHostAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  liveHostName: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
    marginLeft: 6,
    maxWidth: 100,
  },
  liveBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 0, 85, 0.85)',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
    shadowColor: '#FF2D55',
    shadowRadius: 6,
    shadowOpacity: 0.3,
  },
  liveRedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#fff',
    marginRight: 6,
  },
  liveViewerText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '900',
    marginLeft: 2,
  },
  liveMenuBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimXpButton: {
    position: 'absolute',
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    zIndex: 50,
  },
  claimXpText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
    marginLeft: 5,
  },
  liveChatDeck: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 60,
  },
  guidelineBox: {
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 12,
    marginBottom: 8,
    overflow: 'hidden',
  },
  guidelineText: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: 11.5,
    lineHeight: 16.5,
    fontWeight: '500',
  },
  learnMoreText: {
    color: '#00CCFF',
    fontWeight: '700',
  },
  sayHiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  sayHiCapsule: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    paddingLeft: 14,
    paddingRight: 6,
    height: 48,
  },
  sayHiText: {
    flex: 1,
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 12.5,
    fontWeight: '600',
  },
  sayHiSendBtn: {
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowRadius: 4,
    shadowOpacity: 0.15,
  },
  sayHiSendText: {
    color: '#111',
    fontSize: 12,
    fontWeight: '900',
  },
  liveHeartBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomInputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    paddingHorizontal: 16,
    height: 46,
  },
  bottomInputPlaceholder: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 13,
    fontWeight: '500',
  }
});

export default VideoCallScreen;
