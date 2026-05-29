import i18n from '../i18n';
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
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
  Modal,
  useWindowDimensions,
  ActivityIndicator,
  FlatList,
  TextInput,
  KeyboardAvoidingView
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallStore } from '../store/useCallStore';
import { useAuthStore } from '../store/useAuthStore';
import { canAccessCoinsHub } from '../utils/walletAccess';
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
import * as FileSystem from 'expo-file-system/legacy';
import QuickGiftStrip from '../components/QuickGiftStrip';
import LikeParticleBurst from '../components/LikeParticleBurst';
import { useWalletStore } from '../store/useWalletStore';
import { useLivePresence } from '../hooks/useLivePresence';
import { VideoView } from 'expo-video';
import { useStableVideoPlayer } from '../hooks/useStableVideoPlayer';
import { getMuxHlsUrl } from '../config/muxConfig';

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
import {
  buildPeerCallChannelName,
  parseCallSignal,
  peerUserForVideoCall,
} from '../utils/callChannel';
import { exitPeerCall } from '../utils/safeNavigationBack';
import PeerCallChromeV2 from '../components/communications/PeerCallChromeV2';
import { buildLiveChannelName, normalizeAgoraChannelName } from '../utils/agoraChannel';

// Neural Dimension Protocol Active: v2.9.4-PROD

const CHANNEL_NAME = 'clover_vibe_call';
const PEER_RINGTONE_URL =
  'https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3';

const GIFT_CATEGORIES = ['Classic', 'Luxury', 'Cyber', 'Anime'];

const CLASSIFIED_GIFTS = {
  Classic: [
    { id: 'rose', name: 'Rose', price: 1, icon: '🌹' },
    { id: 'heart', name: 'Heart', price: 5, icon: '💖' },
    { id: 'fire', name: 'Fire', price: 10, icon: '🔥' },
    { id: 'diamond', name: 'Diamond', price: 50, icon: '💎' }
  ],
  Luxury: [
    { id: 'car', name: 'Sports Car', price: 500, icon: '🏎️' },
    { id: 'castle', name: 'Twin Castle', price: 1000, icon: '🏰' },
    { id: 'yacht', name: 'Yacht', price: 2000, icon: '🚢' },
    { id: 'rocket', name: 'Rocket', price: 5000, icon: '🚀' }
  ],
  Cyber: [
    { id: 'shades', name: 'Neon Shades', price: 20, icon: '🕶️' },
    { id: 'mech', name: 'Cyber Mech', price: 100, icon: '🤖' },
    { id: 'portal', name: 'Cyber Portal', price: 1500, icon: '🌀' }
  ],
  Anime: [
    { id: 'crown', name: 'Anime Crown', price: 80, icon: '👑' },
    { id: 'sword', name: 'Light Sword', price: 250, icon: '⚔️' },
    { id: 'halo', name: 'Angel Halo', price: 400, icon: '😇' }
  ]
};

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
  const sessionParams = route.params?.session || route.params;
  const {
    otherUser: routeOtherUser,
    channelName: routeChannelName,
    mode,
    streamId,
    isLive,
    isHost,
    viewerCount: initialViewerCount,
    rtcToken,
    role,
    signalingComplete,
    mux_hls_url: muxHlsUrlParam,
    mux_playback_id: muxPlaybackIdParam,
  } = sessionParams;
  const otherUser = peerUserForVideoCall(routeOtherUser) || routeOtherUser;
  const { user, profile } = useAuthStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  
  // Feature 2: Call Handshake Signaling
  const { activeCall, clearCall, endCall } = useCallStore();
  const [callStatus, setCallStatus] = useState('initiating'); // initiating, ringing, active, declined, timeout
  const [isAudioOnly, setIsAudioOnly] = useState(mode === 'audio');

  const channelToUse = isLive
    ? (normalizeAgoraChannelName(routeChannelName) || buildLiveChannelName(streamId))
    : (
      normalizeAgoraChannelName(routeChannelName) ||
      buildPeerCallChannelName(user?.id, otherUser?.id)
    );

  const muxHlsUrl = isLive
    ? (muxHlsUrlParam || getMuxHlsUrl(muxPlaybackIdParam) || null)
    : null;

  const [liveJoinTimedOut, setLiveJoinTimedOut] = useState(false);

  const { 
    isJoined, 
    remoteUsers, 
    isSimulation, 
    initWithSession,
    init, 
    leave, 
    toggleAudio: agoraToggleAudio,
    toggleVideo: agoraToggleVideo,
    toggleSpeaker: agoraToggleSpeaker,
    isMuted: agoraIsMuted,
    isVideoOff: agoraIsVideoOff,
    isSpeakerPhone: agoraIsSpeakerPhone,
    switchCamera: agoraSwitchCamera,
    enableLocalVideo: agoraEnableLocalVideo,
    toggleBeauty,
    toggleVirtualBackground,
    networkQuality,
    rtcStats,
    setSpatialPosition,
    RtcSurfaceView,
    VideoSourceType,
    localUid,
    joinError,
    connectionState,
  } = useAgoraLive(channelToUse, user?.id, {
    isPeerCall: !isLive,
    audioOnly: isAudioOnly,
  });

  const REMOTE_VIDEO_SOURCE = VideoSourceType?.VideoSourceRemote ?? 9;
  const LOCAL_VIDEO_SOURCE = VideoSourceType?.VideoSourceCamera ?? 0;

  const remoteUid = remoteUsers[0] || 0;
  const remoteConnected = remoteUid !== 0;
  const peerRemoteConnected =
    remoteConnected || (!isLive && isSimulation && isJoined);
  const useMuxFallback = isLive && Boolean(muxHlsUrl && !remoteConnected);
  const { player: muxPlayer, showPlayer: showMuxPlayer } = useStableVideoPlayer(muxHlsUrl, {
    enabled: useMuxFallback,
    loop: true,
    autoPlay: true,
  });
  const hasInitiated = useRef(false);
  const isEndingCall = useRef(false);
  const remoteMediaSyncedRef = useRef(false);
  const ringPlayer = useAudioPlayer(PEER_RINGTONE_URL);
  const setPeerCallActive = useCallStore((s) => s.setPeerCallActive);

  useEffect(() => {
    if (!isLive) setPeerCallActive(true);
    return () => {
      if (!isLive) setPeerCallActive(false);
      try {
        ringPlayer.pause();
      } catch (_) {}
    };
  }, [isLive, setPeerCallActive, ringPlayer]);

  const leavePeerCallScreen = useCallback(() => {
    if (isLive) return;
    exitPeerCall(navigation, { otherUser });
  }, [navigation, otherUser, isLive]);

  useEffect(() => {
    if (!isLive || remoteUid !== 0) {
      setLiveJoinTimedOut(false);
      return;
    }
    const timer = setTimeout(() => setLiveJoinTimedOut(true), 15000);
    return () => clearTimeout(timer);
  }, [isLive, remoteUid, isJoined]);

  const retryLiveJoin = useCallback(async () => {
    setLiveJoinTimedOut(false);
    hasInitiated.current = false;
    if (isLive && sessionParams.role) {
      await initWithSession({ rtcToken, role: sessionParams.role });
    } else if (isLive) {
      await init(2, rtcToken);
    }
  }, [isLive, sessionParams.role, rtcToken, initWithSession, init]);

  const [callDuration, setCallDuration] = useState(0);
  const [isFocusSwapped, setIsFocusSwapped] = useState(false); // Feature 3
  const [reactions, setReactions] = useState([]); // Feature 2
  const syncLevel = useSharedValue(0.95);
  const pulseValue = useSharedValue(1);
  const controlsY = useSharedValue(100);
  const controlsOpacity = useSharedValue(0);
  const auraOpacity = useSharedValue(0);
  const [syncPercent, setSyncPercent] = useState('95%'); 
  const [showGifts, setShowGifts] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isBeautyEnabled, setIsBeautyEnabled] = useState(false);
  const [isBgBlurEnabled, setIsBgBlurEnabled] = useState(false);
  const [likeBursts, setLikeBursts] = useState([]);
  const lastTap = useRef(0);
  const { spendCoins, coins, fetchWallet } = useWalletStore();
  const chatChannelRef = useRef(null);

  const [chatMessages, setChatMessages] = useState([]);
  const [chatInputText, setChatInputText] = useState('');
  const [showChatInput, setShowChatInput] = useState(false);

  const [cleanMode, setCleanMode] = useState(false);
  const [activeGiftTab, setActiveGiftTab] = useState('Classic');
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const chatListRef = useRef(null);

  useEffect(() => {
    if (user?.id) {
      fetchWallet(user.id);
    }
  }, [user?.id]);

  const handleTouchStart = (e) => {
    touchStartX.current = e.nativeEvent.pageX;
    touchStartY.current = e.nativeEvent.pageY;
  };

  const handleTouchEnd = (e) => {
    const deltaX = e.nativeEvent.pageX - touchStartX.current;
    const deltaY = e.nativeEvent.pageY - touchStartY.current;

    if (!isLive) return;

    // Detect horizontal swipe (swipe right to hide HUD, swipe left to restore)
    if (Math.abs(deltaX) > 60 && Math.abs(deltaY) < 50) {
      if (deltaX > 0) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setCleanMode(true);
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setCleanMode(false);
      }
    } else {
      // Normal tap
      handleBackgroundTap(e);
    }
  };

  const cleanModeTopStyle = useAnimatedStyle(() => ({
    opacity: withTiming(cleanMode ? 0 : 1, { duration: 250 }),
    transform: [{ translateY: withTiming(cleanMode ? -100 : 0, { duration: 250 }) }]
  }));

  const cleanModeBottomStyle = useAnimatedStyle(() => ({
    opacity: withTiming(cleanMode ? 0 : 1, { duration: 250 }),
    transform: [{ translateY: withTiming(cleanMode ? 180 : 0, { duration: 250 }) }]
  }));

  const giftSheetStyle = useAnimatedStyle(() => ({
    opacity: withTiming(showGifts ? 1 : 0, { duration: 200 }),
    transform: [{ translateY: withSpring(showGifts ? 0 : 450, { damping: 18 }) }]
  }));

  const syncPercentColorStyle = useAnimatedStyle(() => ({
    color: interpolateColor(syncLevel.value, [0.9, 1], ['#FF3399', '#00CCFF']),
  }));

  const syncFillStyle = useAnimatedStyle(() => ({
    width: `${syncLevel.value * 100}%`,
    backgroundColor: interpolateColor(syncLevel.value, [0.9, 1], ['#FF3399', '#00CCFF']),
  }));

  const avatarAuraStyle = useAnimatedStyle(() => ({
    transform: [{ scale: syncLevel.value }],
  }));

  const controlsContainerStyle = useAnimatedStyle(() => ({
    opacity: controlsOpacity.value,
    transform: [{ translateY: controlsY.value }],
  }));

  // Presence-based viewer tracking — active only during live stream joins
  const { viewerCount: liveViewerCount, connected: presenceConnected, leave: presenceLeave } = useLivePresence(
    isLive ? streamId : null,
    user?.id ?? null
  );

  const { showEffects } = usePerformance();

  useEffect(() => {
    auraOpacity.value = withRepeat(withSequence(withTiming(0.3, { duration: 2000 }), withTiming(0.1, { duration: 2000 })), -1, true);
  }, []);

  // Feature 2 & 4: Handshake Observer
  useEffect(() => {
    if (activeCall?.status === 'declined') {
      setCallStatus('declined');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setTimeout(() => leavePeerCallScreen(), 2000);
    } else if (activeCall?.status === 'accepted') {
      setCallStatus('active');
      stopRingingSound();
    } else if (activeCall?.status === 'ended') {
      if (isEndingCall.current) return;
      isEndingCall.current = true;
      stopRingingSound();
      leave();
      clearCall();
      leavePeerCallScreen();
    }
  }, [activeCall?.status, leavePeerCallScreen, clearCall, leave]);
  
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
    if ((remoteUsers.length > 0 || (!isLive && isSimulation && isJoined)) && callStatus !== 'active') {
      setCallStatus('active');
      stopRingingSound();
    }

    if (!isLive && remoteUsers.length > 0 && !remoteMediaSyncedRef.current) {
      remoteMediaSyncedRef.current = true;
      if (agoraIsMuted) agoraToggleAudio(false);
      if (!agoraIsSpeakerPhone) agoraToggleSpeaker(true);
    }

    // Spatial audio only for live streams (breaks 1:1 call routing on device speakers)
    if (isLive && remoteUid !== 0) {
      const azimuth = isFocusSwapped ? 0 : 20;
      setSpatialPosition(remoteUid, azimuth, 0, 1);
    }
  }, [networkQuality, isFocusSwapped, remoteUid, isLive]);

  // Feature 1: Dual-Channel Signaling (Push + Realtime Fallback)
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
      if (isLive && sessionParams.role) {
        await initWithSession({
          rtcToken: sessionParams.rtcToken,
          role: sessionParams.role,
        });
      } else {
        await init(isLive && !isHost ? 2 : 1, rtcToken);
      }

      playStartupSound();
      
      // Feature 3: Caller Ringing feedback (Only for peer calls)
      if (!isLive && !remoteUsers[0]) {
        playRingingSound();
        setCallStatus('ringing');
        
        if (!signalingComplete) {
          try {
            if (otherUser?.id) {
              await supabase.from('messages').insert({
                sender_id: user.id,
                receiver_id: otherUser.id,
                content: `CALL_SIGNAL:${isAudioOnly ? 'audio' : 'video'}:INIT`,
                metadata: {
                  type: 'call_init',
                  call_type: isAudioOnly ? 'audio' : 'video',
                  caller_name: user.username || profile?.username || 'Twin Node',
                  caller_avatar: profile?.avatar_url,
                  channel_name: channelToUse,
                },
              });
            }

            if (otherUser?.id) {
              await notificationService.sendPushNotification(
                otherUser.id,
                `@${user.username || profile?.username || 'Someone'} is calling`,
                'Tap to answer',
                {
                  type: 'video_call',
                  callType: isAudioOnly ? 'audio' : 'video',
                  channelName: channelToUse,
                  caller: {
                    id: user.id,
                    username: user.username || profile?.username,
                    avatar: profile?.avatar_url,
                  },
                },
                user.id
              );
            }
          } catch (err) {
            console.error('[VideoCall] Signaling Failure:', err);
          }
        }
      } else if (isLive) {
        setCallStatus('active'); // For live stream, we are active immediately
        // Feature: Arrival Announcements
        if (!isHost && streamId) {
          try {
            const channelInstance = chatChannelRef.current || supabase.channel(`vibe-gifts:${streamId}`, {
              config: { broadcast: { self: true, ack: false } }
            });
            chatChannelRef.current = channelInstance;

            await channelInstance.send({
              type: 'broadcast',
              event: 'chat_message',
              payload: {
                id: Date.now().toString(),
                sender_id: 'system',
                sender_name: 'NEURAL SYSTEM',
                text: `🚀 @${user?.username || 'A viewer'} just entered the dimension!`,
                isAnnouncement: true
              }
            });
          } catch(e) {}
        }
      }
    };

    startCallSignaling();
  }, [user?.id, otherUser?.id]);

  useEffect(() => {
    if (!isLive || !streamId) return;

    console.log(`[Supabase Chat Channel] Subscribing to live-chat:${streamId}...`);
    const chatChannel = supabase.channel(`live-chat:${streamId}`, {
      config: {
        broadcast: { self: true, ack: false }
      }
    });
    chatChannelRef.current = chatChannel;

    chatChannel
      .on('broadcast', { event: 'comment' }, ({ payload }) => {
        const msgId = payload.id ? String(payload.id) : `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        setChatMessages(prev => {
          if (prev.some(m => m.id === msgId)) return prev;
          return [...prev, {
            id: msgId,
            sender_id: payload.user_id,
            sender_name: payload.username,
            text: payload.text,
          }];
        });
      })
      .on('broadcast', { event: 'reaction' }, ({ payload }) => {
        if (payload.user_id === user?.id) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const randomX = Math.random() * (SCREEN_WIDTH - 100) + 50;
        const burstId = payload.id != null
          ? String(payload.id)
          : `burst-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        setLikeBursts(prev => {
          if (prev.some(b => String(b.id) === burstId)) return prev;
          return [...prev, { id: burstId, x: randomX, y: 350 }];
        });
      })
      .subscribe();

    return () => {
      console.log(`[Supabase Chat Channel] Unsubscribing from live-chat:${streamId}...`);
      supabase.removeChannel(chatChannel);
      chatChannelRef.current = null;
    };
  }, [isLive, streamId]);

  const remoteUsersRef = useRef(remoteUsers);
  const isSimulationRef = useRef(isSimulation);

  useEffect(() => {
    remoteUsersRef.current = remoteUsers;
    isSimulationRef.current = isSimulation;
  }, [remoteUsers, isSimulation]);

  // Feature 4: Handshake timeout (refs avoid stale closure when remote joins)
  useEffect(() => {
    if (isLive || !otherUser?.id) return undefined;

    const timeoutTimer = setTimeout(() => {
      if (remoteUsersRef.current[0] || isSimulationRef.current) return;
      setCallStatus('timeout');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

      if (otherUser?.id) {
        notificationService.sendPushNotification(
          otherUser.id,
          'Missed Call',
          `Missed call from @${user?.username || profile?.username || 'Someone'}`,
          {
            type: 'missed_call',
            caller: {
              id: user?.id,
              username: user?.username || profile?.username,
              avatar: profile?.avatar_url,
            },
          },
          user?.id
        ).catch((err) => console.error('[VideoCall] Missed Call Signaling Failure:', err));
      }

      setTimeout(() => leavePeerCallScreen(), 3000);
    }, 30000);

    return () => clearTimeout(timeoutTimer);
  }, [isLive, otherUser?.id, user?.id, profile?.username, leavePeerCallScreen]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (isJoined && (remoteUsersRef.current[0] || isSimulationRef.current)) {
        setCallDuration((prev) => prev + 1);
        setCallStatus((prev) => (prev !== 'active' ? 'active' : prev));
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [isJoined]);

  useEffect(() => {
    if (!isLive) {
      controlsY.value = 0;
      controlsOpacity.value = 1;
    } else {
      controlsY.value = withTiming(0, { duration: 800, easing: Easing.out(Easing.quad) });
      controlsOpacity.value = withTiming(1, { duration: 800 });
    }
    return () => stopRingingSound();
  }, [isLive]);

  function playRingingSound() {
    if (isLive) return;
    try {
      ringPlayer.loop = true;
      ringPlayer.seekTo(0);
      ringPlayer.play();
    } catch (e) {
      if (__DEV__) console.warn('[VideoCall] Ringtone play:', e?.message);
    }
  }

  function stopRingingSound() {
    try {
      ringPlayer.pause();
    } catch (_) {}
  }

  async function playStartupSound() {
    // Neural Silence Manifested
  }

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  useEffect(() => () => {
    isEndingCall.current = false;
  }, []);

  const handleEndCall = async () => {
    if (isEndingCall.current) return;
    isEndingCall.current = true;

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    stopRingingSound();

    const callType = isAudioOnly ? 'audio' : 'video';
    if (!isLive && user?.id && otherUser?.id) {
      await endCall(user, otherUser.id, callType);
    }
    clearCall();
    setPeerCallActive(false);

    leave();
    presenceLeave().catch(() => {});

    if (isLive && isHost) {
      navigation.replace('LiveSummary', {
        duration: callDuration,
        viewerCount: liveViewerCount,
        coinsEarned: 0,
        newFollowers: 0,
      });
      const cacheDir = FileSystem.cacheDirectory;
      if (cacheDir) {
        FileSystem.getInfoAsync(cacheDir)
          .then((dirInfo) => {
            if (!dirInfo.exists) return null;
            return FileSystem.readDirectoryAsync(cacheDir);
          })
          .then((files) => {
            if (!files?.length) return;
            const videoArtifacts = files.filter(
              (f) => f.endsWith('.mp4') || f.endsWith('.tmp') || f.includes('neural_')
            );
            return Promise.all(
              videoArtifacts.map((file) =>
                FileSystem.deleteAsync(`${cacheDir}${file}`, { idempotent: true })
              )
            );
          })
          .catch(() => {});
      }
    } else {
      leavePeerCallScreen();
    }
  };

  // Peer call: end on both devices when the other party hangs up
  useEffect(() => {
    if (isLive || !user?.id || !otherUser?.id) return undefined;

    const channel = supabase
      .channel(`peer_call_end_${user.id}_${otherUser.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${user.id}`,
        },
        (payload) => {
          const signal = parseCallSignal(payload.new?.content);
          if (signal?.action !== 'ENDED' && signal?.action !== 'DECLINED') return;
          if (payload.new?.sender_id !== otherUser.id) return;
          if (isEndingCall.current) return;
          isEndingCall.current = true;
          stopRingingSound();
          leave();
          clearCall();
          leavePeerCallScreen();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isLive, user?.id, otherUser?.id, leavePeerCallScreen, clearCall, leave]);

  const handleSendChatMessage = async (text) => {
    if (!text.trim()) return;
    
    const payload = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      user_id: user?.id || 'anonymous',
      username: user?.username || profile?.username || 'viewer',
      text: text.trim(),
      created_at: new Date().toISOString(),
    };
    
    setChatMessages(prev => {
      if (prev.some(m => m.id === payload.id)) return prev;
      return [...prev, {
        id: payload.id,
        sender_id: payload.user_id,
        sender_name: payload.username,
        text: payload.text,
      }];
    });
    setChatInputText('');
    setShowChatInput(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (streamId) {
      try {
        const channelInstance = chatChannelRef.current;
        if (channelInstance) {
          await channelInstance.send({
            type: 'broadcast',
            event: 'comment',
            payload
          });
        }
      } catch (err) {
        console.warn('[VideoCallScreen] Broadcast failed:', err.message);
      }
    }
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
        const bankTarget = canAccessCoinsHub(profile, user) ? 'CoinStore' : 'Wallet';
        Alert.alert('NEURAL DEFICIT', 'Insufficient Twin Coins. Recharge to send this gift.', [
          { text: bankTarget === 'CoinStore' ? 'TWIN BANK' : 'WALLET', onPress: () => navigation.navigate(bankTarget) },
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

  const handleBackgroundTap = (e) => {
    if (!isLive) return;
    const now = Date.now();
    const DOUBLE_TAP_DELAY = 300;
    if (now - lastTap.current < DOUBLE_TAP_DELAY) {
      // Double tap detected -> Trigger Like Burst
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const { locationX, locationY } = e.nativeEvent;
      const burstId = `burst-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      setLikeBursts(prev => {
        if (prev.some(b => b.id === burstId)) return prev;
        return [...prev, { id: burstId, x: locationX, y: locationY }];
      });

      if (streamId) {
        const channelInstance = chatChannelRef.current;
        if (channelInstance) {
          channelInstance.send({
            type: 'broadcast',
            event: 'reaction',
            payload: {
              id: burstId,
              emoji: 'heart',
              user_id: user?.id,
            },
          }).catch(() => {});
        }
      }
    }
    lastTap.current = now;
  };

  const remoteAvatar = otherUser?.isSupport
    ? require('../assets/twinworldlogo.png')
    : { uri: otherUser?.avatar || otherUser?.avatar_url || DEFAULT_AVATAR };

  const renderRemoteView = () => {
    const muxFallbackActive = useMuxFallback && showMuxPlayer;

    if (muxFallbackActive) {
      return (
        <View style={StyleSheet.absoluteFill}>
          <VideoView
            player={muxPlayer}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            nativeControls={false}
          />
          <LinearGradient
            colors={['rgba(0,0,0,0.15)', 'transparent', 'rgba(0,0,0,0.35)']}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        </View>
      );
    }

    const showPlaceholder = (() => {
      if (isSimulation || !isJoined) return true;
      if (isLive) return !remoteConnected && !useMuxFallback;
      if (!remoteConnected) return true;
      if (isAudioOnly) return true;
      return false;
    })();

    if (showPlaceholder) {
      if (isLive) {
        const statusLine = joinError
          ? 'CONNECTION FAILED'
          : liveJoinTimedOut
            ? 'HOST NOT ON CAMERA YET'
            : isJoined
              ? 'WAITING FOR HOST VIDEO…'
              : 'CONNECTING…';

        return (
          <View style={styles.livePlaceholderContainer}>
            <Image 
              source={remoteAvatar}
              style={StyleSheet.absoluteFill} 
              blurRadius={90} 
            />
            <LinearGradient
              colors={['rgba(0,0,0,0.5)', 'rgba(5,5,15,0.95)']}
              style={StyleSheet.absoluteFill}
            />
            
            <View style={styles.livePlaceholderContent}>
              <Animated.View style={[styles.livePulseRing, avatarAuraStyle]}>
                <Image 
                  source={remoteAvatar}
                  style={styles.livePlaceholderAvatar} 
                />
              </Animated.View>
              
              <Text style={styles.livePlaceholderText}>{statusLine}</Text>
              <Text style={styles.livePlaceholderSubtext}>
                @{otherUser?.username ?? 'host'} · {liveJoinTimedOut ? 'Ask them to open Camera → LIVE' : 'Hang tight'}
              </Text>
              
              {joinError ? (
                <View style={styles.liveErrorPill}>
                  <Text style={styles.liveErrorText}>{joinError}</Text>
                  <TouchableOpacity onPress={retryLiveJoin} style={styles.liveRetryBtn}>
                    <Text style={styles.liveRetryText}>RETRY</Text>
                  </TouchableOpacity>
                </View>
              ) : liveJoinTimedOut ? (
                <TouchableOpacity onPress={retryLiveJoin} style={styles.liveRetryBtn}>
                  <Text style={styles.liveRetryText}>RETRY CONNECTION</Text>
                </TouchableOpacity>
              ) : (
                <View style={{ marginTop: 30 }}>
                  <ActivityIndicator size="large" color="#FF2D55" />
                </View>
              )}
            </View>
          </View>
        );
      }

      return (
        <View style={styles.blackoutContainer}>
          <Image
            source={remoteAvatar}
            style={StyleSheet.absoluteFill}
            blurRadius={50}
            resizeMode="cover"
          />
          <LinearGradient
            colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0.35)', 'rgba(0,0,0,0.7)']}
            style={StyleSheet.absoluteFill}
          />
        </View>
      );
    }

    if (RtcSurfaceView && remoteConnected && !isAudioOnly) {
      return (
        <RtcSurfaceView
          canvas={{ uid: remoteUid, sourceType: REMOTE_VIDEO_SOURCE }}
          style={StyleSheet.absoluteFill}
        />
      );
    }

    if (!isLive && remoteConnected) {
      return (
        <View style={styles.blackoutContainer}>
          <Image
            source={remoteAvatar}
            style={StyleSheet.absoluteFill}
            blurRadius={isAudioOnly ? 40 : 20}
            resizeMode="cover"
          />
          <LinearGradient
            colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0.35)', 'rgba(0,0,0,0.7)']}
            style={StyleSheet.absoluteFill}
          />
        </View>
      );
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
      return (
        <RtcSurfaceView
          canvas={{ uid: localUid || 0, sourceType: LOCAL_VIDEO_SOURCE }}
          style={StyleSheet.absoluteFill}
          zOrderMediaOverlay={true}
        />
      );
    }

    return null;
  };

  const renderGiftSheet = () => {
    if (!showGifts) return null;

    return (
      <Animated.View style={[styles.giftSheetContainer, { bottom: insets.bottom + 10 }, giftSheetStyle]}>
        <BlurView intensity={90} tint="dark" style={styles.giftSheetBlur}>
          {/* Header & Wallet Coins */}
          <View style={styles.giftSheetHeader}>
            <Text style={styles.giftSheetTitle}>{i18n.t('send_live_gift')}</Text>
            <View style={styles.walletBalanceContainer}>
              <MaterialCommunityIcons name="coin" size={16} color="#FFD700" />
              <Text style={styles.walletBalanceText}>{coins ?? 0} Coins</Text>
            </View>
          </View>

          {/* Segmented Category Tab Bar */}
          <View style={styles.giftTabBar}>
            {GIFT_CATEGORIES.map((category) => (
              <TouchableOpacity
                key={category}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setActiveGiftTab(category);
                }}
                style={[styles.giftTabBtn, activeGiftTab === category && styles.giftTabBtnActive]}
              >
                <Text style={[styles.giftTabText, activeGiftTab === category && styles.giftTabTextActive]}>
                  {category}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Categorized Gift Grid */}
          <View style={styles.giftGridContainer}>
            {CLASSIFIED_GIFTS[activeGiftTab].map((gift) => (
              <TouchableOpacity
                key={gift.id}
                onPress={() => handleSendGift(gift)}
                style={styles.giftGridCard}
              >
                <Text style={styles.giftGridIcon}>{gift.icon}</Text>
                <Text style={styles.giftGridName}>{gift.name}</Text>
                <View style={styles.giftGridPriceRow}>
                  <MaterialCommunityIcons name="coin" size={10} color="#FFD700" style={{ marginRight: 2 }} />
                  <Text style={styles.giftGridPrice}>{gift.price}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          {/* Close Button */}
          <TouchableOpacity 
            style={styles.closeGiftBtn} 
            onPress={() => setShowGifts(false)}
          >
            <Text style={styles.closeGiftText}>{i18n.t('close')}</Text>
          </TouchableOpacity>
        </BlurView>
      </Animated.View>
    );
  };

  const peerDisplayName = useMemo(() => {
    const raw = (otherUser?.username || 'Twin Node').replace(/^@/, '').trim();
    if (raw.includes(' ')) return raw;
    return raw
      .split(/[._-]/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }, [otherUser?.username]);

  const peerStatusLabel = useMemo(() => {
    if (joinError) return joinError;
    if (callStatus === 'declined') return 'Call declined';
    if (callStatus === 'timeout') return 'No answer';
    if (peerRemoteConnected || callStatus === 'active') return formatTime(callDuration);
    if (callStatus === 'ringing' || callStatus === 'initiating') return 'Calling...';
    return 'Connecting...';
  }, [callStatus, peerRemoteConnected, callDuration, joinError]);

  const localVideoActive = !agoraIsVideoOff;
  const showPeerHero = !isLive && (!peerRemoteConnected || !localVideoActive);
  const showLocalPip = !isLive && localVideoActive && (RtcSurfaceView || isSimulation);

  const renderPeerCallChrome = () => (
    <PeerCallChromeV2
      insets={insets}
      isAudioOnly={isAudioOnly}
      peerDisplayName={peerDisplayName}
      peerStatusLabel={peerStatusLabel}
      remoteAvatar={remoteAvatar}
      showPeerHero={showPeerHero}
      showLocalPip={showLocalPip}
      peerRemoteConnected={peerRemoteConnected}
      callStatus={callStatus}
      showLocalPipNode={isFocusSwapped ? renderRemoteView() : renderLocalView()}
      agoraIsVideoOff={agoraIsVideoOff}
      agoraIsMuted={agoraIsMuted}
      agoraIsSpeakerPhone={agoraIsSpeakerPhone}
      onEndCall={handleEndCall}
      onToggleVideo={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        agoraToggleVideo();
      }}
      onToggleAudio={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        agoraToggleAudio();
      }}
      onFlipCamera={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        agoraSwitchCamera();
      }}
      onEnableCamera={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        agoraEnableLocalVideo();
      }}
      onToggleSpeaker={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        agoraToggleSpeaker();
      }}
      onSwapPip={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setIsFocusSwapped(!isFocusSwapped);
      }}
      onMinimize={() => navigation.goBack()}
    />
  );

  return (
    <View style={styles.container} pointerEvents="box-none">
      <StatusBar hidden />
      
      {/* Background Layer: Remote user usually, or local if swapped */}
      <View
        style={StyleSheet.absoluteFill}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {isFocusSwapped ? renderLocalView() : renderRemoteView()}
        {showEffects && isLive && <HolographicGrid />}
        
        {/* Like Particle Engine Render Layer */}
        {likeBursts.map(burst => (
          <LikeParticleBurst 
            key={String(burst.id)} 
            x={burst.x} 
            y={burst.y} 
            onComplete={() => setLikeBursts(prev => prev.filter(b => b.id !== burst.id))} 
          />
        ))}
      </View>

      <LinearGradient
        colors={['rgba(5,5,15,0.6)', 'transparent', 'rgba(5,5,15,0.8)']}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* Live stream header */}
      {isLive && (
      <Animated.View style={cleanModeTopStyle}>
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
      </Animated.View>
      )}

      {/* Peer call UI (FaceTime-style) */}
      {!isLive && renderPeerCallChrome()}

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
        <Animated.View style={[{ top: insets.top + 60, position: 'absolute', left: 16 }, cleanModeTopStyle]}>
          <TouchableOpacity style={styles.claimXpButton} activeOpacity={0.8}>
            <MaterialCommunityIcons name="crown" size={16} color="#FFD700" />
            <Text style={styles.claimXpText}>{i18n.t('claim_xp')}</Text>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Live bottom deck */}
      {isLive ? (
        /* High-Fidelity Bottom Live Chat Deck matching YouTube screenshot */
        <Animated.View style={[[styles.liveChatDeck, { bottom: insets.bottom + 10 }], cleanModeBottomStyle]}>
          {/* Live Chat Comments List */}
          <FlatList
            data={chatMessages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View style={styles.chatMessageRow}>
                <Text style={styles.chatMessageBubble}>
                  <Text style={styles.chatSenderName}>{item.sender_name}: </Text>
                  <Text style={styles.chatMessageText}>{item.text}</Text>
                </Text>
              </View>
            )}
            style={styles.chatMessageList}
            contentContainerStyle={{ paddingBottom: 6 }}
            showsVerticalScrollIndicator={false}
            ref={chatListRef}
            onContentSizeChange={() => chatListRef.current?.scrollToEnd({ animated: true })}
          />



          {/* Say Hi Capsule Row */}
          <View style={styles.sayHiRow}>
            <TouchableOpacity 
              style={styles.sayHiCapsule} 
              activeOpacity={0.8}
              onPress={() => handleSendChatMessage('hi! 👋')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <MaterialCommunityIcons name="hand-wave" size={18} color="#FFD700" style={{ marginRight: 8 }} />
                <Text style={styles.sayHiText}>{i18n.t('say_hi_in_the_live_chat')}</Text>
              </View>
              <View style={styles.sayHiSendBtn}>
                <Text style={styles.sayHiSendText}>{i18n.t('send')}</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity 
              activeOpacity={0.8}
              onPress={() => triggerVibe('heart')}
              style={styles.liveHeartBtn}
            >
              <Ionicons name="heart" size={24} color="#FF2D55" />
            </TouchableOpacity>

            <TouchableOpacity 
              activeOpacity={0.8}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setShowGifts(true);
              }}
              style={[styles.liveHeartBtn, { backgroundColor: 'rgba(255,215,0,0.18)', marginLeft: 8, borderColor: '#FFD700' }]}
            >
              <MaterialCommunityIcons name="gift" size={24} color="#FFD700" />
            </TouchableOpacity>
          </View>

          {/* Bottom Chat Input — Bluish-Pinkish Design */}
          <TouchableOpacity 
            style={styles.bottomInputBar} 
            activeOpacity={0.85}
            onPress={() => setShowChatInput(true)}
          >
            <LinearGradient
              colors={['rgba(0,180,255,0.15)', 'rgba(255,51,153,0.12)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.bottomInputBarGradient}
            >
              <Ionicons name="chatbubble-ellipses-outline" size={16} color="rgba(100,200,255,0.8)" style={{ marginRight: 8 }} />
              <Text style={styles.bottomInputPlaceholder}>{i18n.t('say_something')}</Text>
              <Ionicons name="happy-outline" size={18} color="rgba(255,120,200,0.8)" />
            </LinearGradient>
          </TouchableOpacity>

          {/* Real-time typing overlay */}
          {showChatInput && (
            <Modal transparent animationType="slide" visible={showChatInput} onRequestClose={() => setShowChatInput(false)}>
              <KeyboardAvoidingView 
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
                style={styles.chatInputModalContainer}
              >
                <TouchableOpacity 
                  style={StyleSheet.absoluteFill} 
                  onPress={() => setShowChatInput(false)} 
                />
                <BlurView intensity={95} tint="dark" style={styles.chatInputBarBlur}>
                  <LinearGradient
                    colors={['rgba(0,150,255,0.08)', 'rgba(255,51,153,0.08)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.chatInputGradientWrap}
                  >
                    <TextInput
                      style={styles.chatTextInput}
                      value={chatInputText}
                      onChangeText={setChatInputText}
                      placeholder="Say something..."
                      placeholderTextColor="rgba(160,220,255,0.45)"
                      autoFocus
                      maxLength={100}
                      returnKeyType="send"
                      onSubmitEditing={() => handleSendChatMessage(chatInputText)}
                    />
                  </LinearGradient>
                  <TouchableOpacity 
                    style={styles.chatInputSendBtn}
                    onPress={() => handleSendChatMessage(chatInputText)}
                  >
                    <LinearGradient
                      colors={['#00AAFF', '#FF3399']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.chatInputSendGradient}
                    >
                      <Ionicons name="send" size={15} color="#fff" />
                    </LinearGradient>
                  </TouchableOpacity>
                </BlurView>
              </KeyboardAvoidingView>
            </Modal>
          )}
        </Animated.View>
      ) : null}

      {/* Segmented Gifting Tabs Drawer (live only) */}
      {isLive && renderGiftSheet()}

      {/* Settings Hub Modal Manifestation */}
      {showSettings && (
        <View style={styles.settingsOverlay}>
          <BlurView intensity={90} tint="dark" style={styles.settingsCard}>
             <Text style={styles.settingsTitle}>{i18n.t('sentient_adjustments')}</Text>
             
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
               <Text style={styles.settingsItemText}>{i18n.t('beauty_filters')}</Text>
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
               <Text style={styles.settingsItemText}>{i18n.t('background_blur')}</Text>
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
               <Text style={styles.settingsItemText}>{i18n.t('flip_camera')}</Text>
             </TouchableOpacity>

             <TouchableOpacity 
               style={styles.settingsItem}
               onPress={handleCaptureManifestation}
             >
               <MaterialCommunityIcons name="camera-iris" size={24} color="#00FF99" />
               <Text style={styles.settingsItemText}>{i18n.t('capture_moment')}</Text>
             </TouchableOpacity>

             <TouchableOpacity style={styles.closeSettingsBtn} onPress={() => setShowSettings(false)}>
                <Text style={styles.closeSettingsText}>{i18n.t('dismiss')}</Text>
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
  waitingSubtext: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  
  // High-Fidelity Live Stream Placeholder Styles
  livePlaceholderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#05050F',
  },
  livePlaceholderContent: {
    alignItems: 'center',
    zIndex: 10,
    marginTop: -40,
  },
  livePlaceholderAvatar: {
    width: 140,
    height: 140,
    borderRadius: 70,
  },
  livePulseRing: {
    width: 160,
    height: 160,
    borderRadius: 80,
    padding: 10,
    backgroundColor: 'rgba(255,45,85,0.15)',
    borderWidth: 2,
    borderColor: 'rgba(255,45,85,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 40,
    shadowColor: '#FF2D55',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 30,
  },
  livePlaceholderText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 4,
    marginBottom: 10,
  },
  livePlaceholderSubtext: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 2,
  },
  liveErrorPill: {
    marginTop: 30,
    backgroundColor: 'rgba(255,59,48,0.2)',
    borderWidth: 1,
    borderColor: '#FF3B30',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  liveErrorText: {
    color: '#FF3B30',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  liveRetryBtn: {
    marginTop: 14,
    backgroundColor: '#FF2D55',
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 22,
    alignSelf: 'center',
  },
  liveRetryText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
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
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 45,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(15,15,25,0.65)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  controlBtn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(255,255,255,0.12)',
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
    overflow: 'hidden',
  },
  peerCallHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    zIndex: 100,
  },
  peerCallHeaderBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  peerCallHeaderCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  peerCallHeaderTitle: {
    textAlign: 'center',
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  peerCallHeaderSubtitle: {
    marginTop: 2,
    color: 'rgba(255,255,255,0.55)',
    fontSize: 13,
    fontWeight: '500',
  },
  peerCallHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  peerCallHero: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '28%',
    alignItems: 'center',
    zIndex: 50,
  },
  peerCallAvatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#1a1a1a',
  },
  peerCallHeroName: {
    marginTop: 20,
    color: '#fff',
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: 0.3,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  peerCallHeroStatus: {
    marginTop: 8,
    color: 'rgba(255,255,255,0.65)',
    fontSize: 16,
    fontWeight: '400',
    textAlign: 'center',
  },
  peerPip: {
    position: 'absolute',
    right: 16,
    width: 100,
    height: 140,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#111',
    zIndex: 90,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  peerCallControlsRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
    zIndex: 100,
  },
  peerCallControlBtn: {
    flex: 1,
    maxWidth: 62,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(60,60,67,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  peerCallControlBtnActive: {
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  peerCallControlBtnDisabled: {
    opacity: 0.85,
  },
  peerCallEndBtn: {
    backgroundColor: '#FF3B30',
    flex: 1,
    maxWidth: 62,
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
    backgroundColor: '#FF2D55',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    shadowColor: '#FF2D55',
    shadowRadius: 10,
    shadowOpacity: 0.5,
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
    borderWidth: 1,
    borderColor: 'rgba(0,180,255,0.25)',
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#00AAFF',
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
  bottomInputPlaceholder: {
    flex: 1,
    color: 'rgba(160,220,255,0.7)',
    fontSize: 13,
    fontWeight: '500',
  },
  giftSheetContainer: {
    position: 'absolute',
    left: 10,
    right: 10,
    borderRadius: 24,
    overflow: 'hidden',
    zIndex: 9999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  giftSheetBlur: {
    padding: 16,
    alignItems: 'center',
  },
  giftSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
  },
  giftSheetTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
  walletBalanceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,215,0,0.15)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  walletBalanceText: {
    color: '#FFD700',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 4,
  },
  giftTabBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
    marginBottom: 14,
  },
  giftTabBtn: {
    paddingVertical: 8,
    flex: 1,
    alignItems: 'center',
  },
  giftTabBtnActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#FFD700',
  },
  giftTabText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
    fontWeight: '600',
  },
  giftTabTextActive: {
    color: '#fff',
  },
  giftGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
    gap: 8,
  },
  giftGridCard: {
    width: '23%',
    aspectRatio: 0.9,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  giftGridIcon: {
    fontSize: 24,
    marginBottom: 4,
  },
  giftGridName: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  giftGridPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  giftGridPrice: {
    color: '#FFD700',
    fontSize: 9,
    fontWeight: '800',
  },
  closeGiftBtn: {
    marginTop: 16,
    width: '100%',
    height: 40,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGiftText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  chatMessageList: {
    maxHeight: 180,
    width: '100%',
    marginBottom: 8,
  },
  chatMessageRow: {
    marginBottom: 6,
    flexDirection: 'row',
  },
  chatMessageBubble: {
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  chatSenderName: {
    color: '#00CCFF',
    fontWeight: '800',
    fontSize: 12,
  },
  chatMessageText: {
    color: '#fff',
    fontSize: 12.5,
    fontWeight: '500',
  },
  chatInputModalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  chatInputBarBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,180,255,0.2)',
  },
  chatInputGradientWrap: {
    flex: 1,
    borderRadius: 24,
    marginRight: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,180,255,0.35)',
    shadowColor: '#00AAFF',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    overflow: 'hidden',
  },
  chatTextInput: {
    flex: 1,
    height: 44,
    paddingHorizontal: 16,
    color: '#fff',
    fontSize: 14,
  },
  chatInputSendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: '#FF3399',
    shadowOpacity: 0.5,
    shadowRadius: 8,
  },
  chatInputSendGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomInputBarGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 24,
  }
});

export default VideoCallScreen;
