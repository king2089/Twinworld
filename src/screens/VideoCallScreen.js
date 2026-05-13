import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Dimensions, 
  Image,
  Animated,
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
import { Audio } from 'expo-av';
import { useTheme } from '../hooks/useTheme';
import { useAgoraLive } from '../hooks/useAgoraLive';
import { CameraView } from 'expo-camera';
import { notificationService } from '../services/notificationService';
import { supabase } from '../utils/supabase';

// Neural Dimension Protocol Active: v2.8.9-PROD

const CHANNEL_NAME = 'clover_vibe_call';

const FloatingReaction = ({ type, onComplete }) => {
  const anim = useRef(new Animated.Value(0)).current;
  const { width, height } = useWindowDimensions();
  const startX = Math.random() * (width - 100) + 50;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(anim, {
        toValue: 1,
        duration: 2500,
        useNativeDriver: true,
      }),
      Animated.timing(anim, {
        toValue: 1,
        duration: 2500,
        useNativeDriver: true,
      })
    ]).start(() => onComplete());
  }, []);

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [height - 200, -100]
  });

  const opacity = anim.interpolate({
    inputRange: [0, 0.2, 0.8, 1],
    outputRange: [0, 1, 1, 0]
  });

  const scale = anim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.5, 1.5, 0.5]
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
    <Animated.View style={[
      styles.floatingReaction, 
      { 
        left: startX, 
        transform: [{ translateY }, { scale }], 
        opacity 
      }
    ]}>
      <Ionicons name={icon.name} size={40} color={icon.color} />
    </Animated.View>
  );
};

const VideoCallScreen = ({ route, navigation }) => {
  const { width, height } = useWindowDimensions();
  const { otherUser, channelName: routeChannelName } = route.params;
  const { user, profile } = useAuthStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  
  // Feature 2: Call Handshake Signaling
  const { activeCall, clearCall } = useCallStore();
  const [callStatus, setCallStatus] = useState('initiating'); // initiating, ringing, active, declined, timeout

  const channelToUse = routeChannelName || `call_${user.id}_${otherUser.id}`;

  const { 
    isJoined, 
    remoteUsers, 
    isSimulation, 
    init, 
    leave, 
    toggleAudio: agoraToggleAudio,
    toggleVideo: agoraToggleVideo,
    toggleSpeaker: agoraToggleSpeaker,
    switchCamera: agoraSwitchCamera,
    isMuted: agoraIsMuted,
    isVideoOff: agoraIsVideoOff,
    isSpeakerPhone: agoraIsSpeakerPhone,
    networkQuality,
    rtcStats,
    RtcSurfaceView 
  } = useAgoraLive(channelToUse, user?.id);

  const [callDuration, setCallDuration] = useState(0);
  const [isFocusSwapped, setIsFocusSwapped] = useState(false); // Feature 3
  const [reactions, setReactions] = useState([]); // Feature 2
  const syncLevel = useRef(new Animated.Value(0.95)).current; // Feature 4
  const [syncPercent, setSyncPercent] = useState('95%'); // Feature 4
  const soundRef = useRef(null);
  const ringingSoundRef = useRef(null);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const controlsAnim = useRef(new Animated.Value(0)).current;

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
    
    Animated.spring(syncLevel, {
      toValue: targetValue,
      useNativeDriver: false,
      friction: 8,
      tension: 40
    }).start();
    
    setSyncPercent(`${Math.round(targetValue * 100)}%`);
  }, [networkQuality]);

  // Feature 1: Dual-Channel Signaling (Push + Realtime Fallback)
  const hasInitiated = useRef(false);

  useEffect(() => {
    if (!user?.id || !otherUser?.id || hasInitiated.current) return;
    hasInitiated.current = true;

    const startCallSignaling = async () => {
      init(); // Initialize Agora
      playStartupSound();
      
      // Feature 3: Caller Ringing feedback
      if (!remoteUsers[0]) {
        playRingingSound();
        setCallStatus('ringing');
        
        try {
          // A: Realtime Signaling (High-Speed)
          await supabase.from('messages').insert({
            sender_id: user.id,
            receiver_id: otherUser.id,
            content: 'CALL_SIGNAL:video:INIT',
            metadata: {
              type: 'call_init',
              caller_name: user.username || profile?.username || 'Twin Node',
              caller_avatar: profile?.avatar_url,
              channel_name: channelToUse
            }
          });

          // B: Off-Screen Push Signaling (Reliability)
          await notificationService.sendPushNotification(
            otherUser.id,
            'Incoming Neural Frequency 🌌',
            `${user.username || profile?.username || 'Someone'} is inviting you to a high-fidelity sync.`,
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
        setTimeout(() => navigation.goBack(), 3000);
      }
    }, 30000); // 30s timeout

    const timer = setInterval(() => {
      if (isJoined && (remoteUsers[0] || isSimulation)) {
        setCallDuration(prev => prev + 1);
        if (callStatus !== 'active') setCallStatus('active');
      }
    }, 1000);

    Animated.timing(controlsAnim, {
      toValue: 1,
      duration: 800,
      delay: 500,
      useNativeDriver: true
    }).start();

    // Mock animation removed in favor of real telemetry

    return () => {
      clearInterval(timer);
      clearTimeout(timeoutTimer);
      if (soundRef.current) soundRef.current.unloadAsync();
      stopRingingSound();
    };
  }, []);

  async function playRingingSound() {
    try {
      const { sound } = await Audio.Sound.createAsync(
        require('../assets/dragon-studio-phone-ringing-382734.mp3'),
        { shouldPlay: true, isLooping: true, volume: 0.4 }
      );
      ringingSoundRef.current = sound;
    } catch (e) {
      console.log('--- Outgoing Ringtone Simulation ---');
    }
  }

  async function stopRingingSound() {
    if (ringingSoundRef.current) {
      await ringingSoundRef.current.stopAsync();
      await ringingSoundRef.current.unloadAsync();
      ringingSoundRef.current = null;
    }
  }

  async function playStartupSound() {
    try {
      const { sound: soundObj } = await Audio.Sound.createAsync(
        require('../assets/soundreality-telephone-ring-129620.mp3'),
        { shouldPlay: true, volume: 0.3 }
      );
      soundRef.current = soundObj;
    } catch (e) {
      console.log('--- Atmospheric Soundscape Simulation ---');
    }
  }

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleEndCall = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    leave();
    navigation.goBack();
  };

  const triggerVibe = (type) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const id = Date.now();
    setReactions(prev => [...prev, { id, type }]);
  };

  const remoteUid = remoteUsers[0] || 0;

  const renderRemoteView = () => {
    if (!isJoined || remoteUid === 0 || isSimulation) {
      return (
        <View style={styles.blackoutContainer}>
          <Image 
            source={{ uri: otherUser.avatar || otherUser.avatar_url }} 
            style={StyleSheet.absoluteFill} 
            blurRadius={40} 
            onError={(e) => console.log('VideoCall Bg Avatar Load Error:', e.nativeEvent.error)}
          />
          <LinearGradient
            colors={['rgba(0,0,0,0.4)', 'rgba(0,0,0,0.8)']}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.remotePlaceholder}>
            <Image 
              source={{ uri: otherUser.avatar || otherUser.avatar_url }} 
              style={styles.connectingAvatar} 
              resizeMode="cover"
              onError={(e) => console.log('VideoCall Connect Avatar Load Error:', e.nativeEvent.error)}
            />
            <Text style={styles.waitingText}>
              {callStatus === 'ringing' ? 'RINGING' : 
               callStatus === 'declined' ? 'CALL DECLINED' : 
               callStatus === 'timeout' ? 'NODE UNAVAILABLE' : 
               'CONNECTING'} {otherUser.username?.toUpperCase()}...
            </Text>
            <ActivityIndicator size="small" color="#00CCFF" style={{ marginTop: 20 }} />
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
    if (isVideoOff) {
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
      </View>

      <LinearGradient
        colors={['rgba(0,0,0,0.4)', 'transparent', 'rgba(0,0,0,0.6)']}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* Feature 4: Neural Sync Integrity Bar */}
      <View style={[styles.syncBarContainer, { top: insets.top + 10 }]}>
        <View style={styles.syncBarHeader}>
          <Text style={styles.syncLabel}>NEURAL SYNC</Text>
          <Animated.Text style={[styles.syncPercent, { 
            color: syncLevel.interpolate({
              inputRange: [0.9, 1],
              outputRange: ['#FF3399', '#00CCFF']
            })
          }]}>
            {syncPercent}
          </Animated.Text>
        </View>
        <View style={styles.syncTrack}>
          <Animated.View style={[styles.syncFill, { 
            width: syncLevel.interpolate({
              inputRange: [0, 1],
              outputRange: ['0%', '100%']
            }),
            backgroundColor: syncLevel.interpolate({
              inputRange: [0.9, 1],
              outputRange: ['#FF3399', '#00CCFF']
            })
          }]} />
        </View>
      </View>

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

      {/* Feature 3: PIP Focus Swapping */}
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

      {/* Header Info */}
      <View style={[styles.header, { top: insets.top + 60 }]}>
        <BlurView intensity={20} tint="dark" style={styles.headerBlur}>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{otherUser.username || 'Twin Node'}</Text>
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

      {/* Vibe Reactions Row (Feature 2) */}
      <View style={[styles.vibeRow, { bottom: insets.bottom + 120 }]}>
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
      </View>

      {/* Controls Hub */}
      <Animated.View style={[
        styles.controlsContainer, 
        { 
          bottom: insets.bottom + 20,
          opacity: controlsAnim,
          transform: [{ translateY: controlsAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [100, 0]
          }) }]
        }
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
              style={styles.controlBtn} 
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                agoraSwitchCamera();
              }}
            >
              <Ionicons name="camera-reverse" size={26} color="rgba(255,255,255,0.8)" />
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.endCallBtn} 
              onPress={handleEndCall}
            >
              <Ionicons name="call" size={28} color="#fff" />
            </TouchableOpacity>
          </View>
        </BlurView>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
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
  },
});

export default VideoCallScreen;
