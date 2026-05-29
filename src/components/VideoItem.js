import i18n from '../i18n';
import React, { useRef, useState, useEffect, useMemo, useCallback } from 'react';
import { View, StyleSheet, Dimensions, Text, TouchableOpacity, Animated, Easing, ScrollView, ActivityIndicator, Platform, Alert, Share } from 'react-native';
import { Image } from 'expo-image';
import ReAnimated, { useSharedValue, withTiming, interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { VideoView } from 'expo-video';
import { useAudioPlayer } from 'expo-audio';
import { useStableVideoPlayer } from '../hooks/useStableVideoPlayer';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { resolveFeedVideoUri, prefetchFeedVideoItem } from '../utils/resolveFeedVideoUri';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import { formatNumber } from '../data/mockData';
import { useVideoStore, DEFAULT_AVATAR, DEFAULT_VIDEO_THUMB } from '../store/useVideoStore';
import { useAuthStore } from '../store/useAuthStore';
import { useNeuralStore } from '../store/useNeuralStore';
import { useIsFocused } from '@react-navigation/native';
import EngagementSheet from './EngagementSheet';
import GiftSheet from './GiftSheet';
import { notificationService } from '../services/notificationService';
import {
  FEED_MIN_QUALIFIED_VIEW_MS,
  FEED_VIEW_RECORD_DELAY_MS,
  qualifiedWatchMs,
} from '../config/feedMiningConfig';
import { getUltraSpeedFeedPlan } from '../config/ultraSpeedConfig';
import { useWalletStore } from '../store/useWalletStore';
import { economicService } from '../services/economicService';
import { useTheme } from '../hooks/useTheme';
import VaultAnimation from './VaultAnimation';
import QuickGiftStrip from './QuickGiftStrip';
import GiftParticleBloom from './GiftParticleBloom';
import { useHapticStore } from '../services/hapticService';
import SafeAvatar from './SafeAvatar';
import { NeuralBlur } from './NeuralBlur';
import LikeParticleBurst from './LikeParticleBurst';
import FloatingHeart from './FloatingHeart';
import { supabase } from '../utils/supabase';
import { useObserveLiveViewers } from '../hooks/useLivePresence';
import { canJoinLiveFeatures } from '../utils/liveAccess';
import { useStripe } from '@stripe/stripe-react-native';
import { suggestCoinPack } from '../config/coinPacks';
import { isProfileGlowActive } from '../utils/glowProfile';
import { useGlowPhosphor } from '../hooks/useGlowInTheDark';
import { HUB_60_COLORS } from './commandCenter/hub60Theme';
import GlowPhosphorBadge from './glow/GlowPhosphorBadge';
import ShortsCreatorBadge from './shorts/ShortsCreatorBadge';
import VerifiedUsernameRow from './verified/VerifiedUsernameRow';

import { PanGestureHandler, State } from 'react-native-gesture-handler';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getFeedVideoOverlayLayout } from '../utils/feedOverlayLayout';
import { isFeedVideoLiteMode } from '../config/neuralConfig';

function createParticleId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

const NeuralPulse = ({ visible }) => {
  const scale = useRef(new Animated.Value(0.8)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!visible) {
      scale.stopAnimation();
      opacity.stopAnimation();
      return;
    }

    const animation = Animated.loop(
      Animated.parallel([
        Animated.timing(scale, {
          toValue: 2,
          duration: 1000,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 1000,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    
    animation.start();
    return () => animation.stop();
  }, [visible]);

  return (
    <View style={styles.pulseContainer}>
      <Animated.View style={[styles.pulseCircle, { transform: [{ scale }], opacity }]} />
      <View style={[styles.pulseDot, { backgroundColor: Colors.primary }]} />
    </View>
  );
};

const AudioVisualizer = ({ isActive, isMusic }) => {
  const anim1 = useRef(new Animated.Value(0.4)).current;
  const anim2 = useRef(new Animated.Value(0.7)).current;
  const anim3 = useRef(new Animated.Value(0.5)).current;
  const anim4 = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    if (isActive) {
      const createAnim = (val, duration) => {
        return Animated.loop(
          Animated.sequence([
            Animated.timing(val, { toValue: 1, duration, easing: Easing.bezier(0.4, 0, 0.2, 1), useNativeDriver: true }),
            Animated.timing(val, { toValue: 0.3, duration, easing: Easing.bezier(0.4, 0, 0.2, 1), useNativeDriver: true }),
          ])
        );
      };
      const animations = [
        createAnim(anim1, 600),
        createAnim(anim2, 800),
        createAnim(anim3, 700),
        createAnim(anim4, 900),
      ];
      animations.forEach(a => a.start());
      return () => animations.forEach(a => a.stop());
    }
  }, [isActive]);

  const Bar = ({ scaleY }) => (
    <Animated.View
      style={[
        styles.visualizerBar,
        {
          transform: [{ scaleY }],
          backgroundColor: isMusic ? '#FF3399' : '#00CCFF',
          shadowColor: isMusic ? '#FF3399' : '#00CCFF',
          shadowOpacity: isMusic ? 0.8 : 0.4,
          shadowRadius: isMusic ? 6 : 4,
        },
      ]}
    />
  );

  return (
    <View style={styles.visualizerContainer}>
      <Bar scaleY={anim1} />
      <Bar scaleY={anim2} />
      <Bar scaleY={anim3} />
      <Bar scaleY={anim4} />
    </View>
  );
};

const SynergyHUD = ({ viewCount, isActive }) => {
  const bloom = useRef(new Animated.Value(0)).current;
  const [ghostCount, setGhostCount] = useState(Math.floor(Math.random() * 5) + 1);

  useEffect(() => {
    if (isActive) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(bloom, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(bloom, { toValue: 0, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      ).start();
    }
  }, [isActive]);

  const bloomStyle = {
    opacity: bloom.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
    transform: [{ scale: bloom.interpolate({ inputRange: [0, 1], outputRange: [1, 1.2] }) }]
  };

  return (
    <View style={styles.synergyContainer}>
      <Animated.View style={[styles.synergyGhost, bloomStyle]}>
        <Ionicons name="people" size={12} color="#00CCFF" />
        <Text style={styles.synergyGhostText}>{ghostCount}</Text>
      </Animated.View>
      <View style={styles.viewBloom}>
        <Text style={styles.viewBloomText}>{formatNumber(viewCount)} views</Text>
      </View>
    </View>
  );
};

const VideoItem = React.memo(({ 
  video, 
  isActive, 
  isPreloading,
  isPaused: initialIsPaused, 
  navigation, 
  containerHeight, 
  source = 'feed_for_you', 
  onAutoScroll, 
  autoOpenComments,
  ultraSpeed: ultraSpeedProp,
  speedPlan: speedPlanProp,
  extraBottomPadding = 0,
}) => {
  const { vibe, colors, isDark } = useTheme();
  
  if (!video || !video.user) {
    return (
      <View style={[styles.container, { backgroundColor: '#111', width: Dimensions.get('window').width, height: containerHeight || Dimensions.get('window').height }]}>
        <View style={styles.skeletonContainer}>
          <LinearGradient
            colors={['#111', '#1a1a1a', '#111']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.skeletonRightPillar}>
            <View style={styles.skeletonCircle} />
            <View style={styles.skeletonIcon} />
            <View style={styles.skeletonIcon} />
            <View style={styles.skeletonIcon} />
          </View>
          <View style={styles.skeletonMetadata}>
            <View style={styles.skeletonLineShort} />
            <View style={styles.skeletonLineLong} />
          </View>
        </View>
      </View>
    );
  }

  // -------------------------
  // INITIALIZATION
  // -------------------------
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const { purchaseCoins } = useWalletStore();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const safeInsets = useSafeAreaInsets();
  const overlayLayout = useMemo(
    () =>
      getFeedVideoOverlayLayout({
        windowWidth,
        windowHeight,
        safeInsets,
        source,
        extraBottomPadding,
      }),
    [
      windowWidth,
      windowHeight,
      safeInsets.bottom,
      safeInsets.left,
      safeInsets.right,
      source,
      extraBottomPadding,
    ],
  );
  const { user, profile } = useAuthStore();
  const neuralConfig = useNeuralStore((s) => s.config);
  const speedPlan = useMemo(
    () => speedPlanProp ?? getUltraSpeedFeedPlan(profile, neuralConfig),
    [speedPlanProp, profile?.ultra_speed_enabled, neuralConfig?.SYSTEM?.ultra_speed_enabled],
  );
  const ultraSpeed = ultraSpeedProp ?? speedPlan.enabled;
  const feedLite = isFeedVideoLiteMode(neuralConfig);
  const phosphor = useGlowPhosphor();
  const authorGlow = !feedLite && isProfileGlowActive(video.user);
  const phosphorFrame = !feedLite && (authorGlow || (video.is_boosted && phosphor.active));
  const isLive = video.is_live;
  const canJoinLive = canJoinLiveFeatures(user);
  const showLiveExperience = isLive && canJoinLive;
  const globalPause = useVideoStore((s) => s.globalPause);
  const recordView = useVideoStore((s) => s.recordView);
  const likeVideo = useVideoStore((s) => s.likeVideo);
  const saveVideo = useVideoStore((s) => s.saveVideo);
  const unsaveVideo = useVideoStore((s) => s.unsaveVideo);
  const shareVideo = useVideoStore((s) => s.shareVideo);
  const followUser = useVideoStore((s) => s.followUser);
  const checkFollowStatus = useVideoStore((s) => s.checkFollowStatus);
  const synergizeVideo = useVideoStore((s) => s.synergizeVideo);

  const renderCaption = (captionText) => {
    if (!captionText) return null;
    const regex = /(#[a-zA-Z0-9_\u0400-\u04FF]+|@[a-zA-Z0-9_]+)/g;
    const parts = captionText.split(regex);
    
    return parts.map((part, index) => {
      if (part.startsWith('#')) {
        const query = part.substring(1);
        return (
          <Text 
            key={index} 
            style={{ color: '#00CCFF', fontWeight: '800' }}
            onPress={() => {
              navigation?.navigate('MainTabs', {
                screen: 'Discover',
                params: { hashtagSearch: query }
              });
            }}
          >
            {part}
          </Text>
        );
      } else if (part.startsWith('@')) {
        const username = part.substring(1);
        return (
          <Text 
            key={index} 
            style={{ color: '#FF3399', fontWeight: '800' }}
            onPress={async () => {
              try {
                const { data, error } = await supabase
                  .from('profiles')
                  .select('id')
                  .eq('username', username.toLowerCase())
                  .single();
                if (!error && data) {
                  navigation?.navigate('UserProfile', { userId: data.id });
                }
              } catch (e) {
                if (__DEV__) console.warn('Mention navigation failed', e?.message);
              }
            }}
          >
            {part}
          </Text>
        );
      }
      return <Text key={index} style={{ color: '#fff' }}>{part}</Text>;
    });
  };

  // Neural Dimension Detection: Optimized for Z Fold, Tablets, and Large Screens
  const isLargeScreen = windowWidth > 600; 
  const isLandscape = windowWidth > windowHeight;
  
  // Force full-screen video overlay layout on all platforms (including iPads)
  const useSidePanel = false; 
  const finalContentFit = 'cover'; 
  
  // Calculate optimal video dimensions
  const videoWidth = useSidePanel ? (containerHeight || windowHeight) * (9/16) : windowWidth;
  const videoAreaWidth = useSidePanel ? windowWidth * 0.7 : windowWidth;
  
  const { config } = useNeuralStore();
  const neuralMusicOn =
    config.AUDIO?.music_enabled !== false && profile?.music_enabled !== false;

  const isFocused = useIsFocused();

  // Active cell resolves URI for playback; adjacent cells warm posters/URLs only.
  const rawVideoUri = (isFocused && isActive) ? (video.video_url || video.uri || null) : null;
  const [videoUri, setVideoUri] = useState(null);
  const [uriLoadKey, setUriLoadKey] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [playbackStatus, setPlaybackStatus] = useState(null);

  const posterUri = video.thumbnail_url || video.cover || DEFAULT_VIDEO_THUMB;

  useEffect(() => {
    if (!isFocused || isActive || !isPreloading) return undefined;
    prefetchFeedVideoItem(video, { postersOnly: true, priority: 'low' });
    return undefined;
  }, [isFocused, isActive, isPreloading, video]);

  useEffect(() => {
    let mounted = true;
    if (!rawVideoUri) {
      setVideoUri(null);
      setLoadError(false);
      return undefined;
    }

    setLoadError(false);
    (async () => {
      try {
        const resolved = await resolveFeedVideoUri(rawVideoUri, {
          useCache: true,
          aggressive: ultraSpeed && !speedPlan.postersOnlyPrefetch,
          priority: isActive ? 'high' : 'low',
        });
        if (mounted) {
          setVideoUri(resolved || null);
          if (!resolved) setLoadError(true);
        }
      } catch (e) {
        if (mounted) {
          setLoadError(true);
          setVideoUri(null);
        }
        if (__DEV__) console.warn('[VideoItem] URI resolve failed:', e?.message);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [rawVideoUri, uriLoadKey, ultraSpeed, speedPlan.postersOnlyPrefetch, isActive]);

  const handleRetryLoad = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setLoadError(false);
    setPlaybackStatus(null);
    setVideoUri(null);
    setUriLoadKey((k) => k + 1);
  }, []);
  
  const shouldBindPlayer =
    !isLive && !!videoUri && isFocused && isActive;

  const { player, showPlayer } = useStableVideoPlayer(videoUri, {
    enabled: shouldBindPlayer,
    loop: !onAutoScroll,
    muted: true,
    autoPlay: false,
  });

  useEffect(() => {
    if (!player || !shouldBindPlayer || feedLite) return undefined;
    if (config.AUDIO.spatial_audio_enabled && player.setSpatialAudioEnabled) {
      player.setSpatialAudioEnabled(true);
    }
    return undefined;
  }, [player, shouldBindPlayer, config.AUDIO.spatial_audio_enabled, feedLite]);

  useEffect(() => {
    if (!player) return undefined;
    const syncStatus = () => {
      const status = player.status;
      setPlaybackStatus(status);
      if (status === 'error') setLoadError(true);
      if (status === 'readyToPlay') setLoadError(false);
    };
    syncStatus();
    const sub = player.addListener('statusChange', (payload) => {
      const status = payload?.status ?? player.status;
      if (__DEV__ && (status === 'error' || status === 'readyToPlay')) {
        console.log(`[VideoItem] ${video.id} status:`, status);
      }
      setPlaybackStatus(status);
      if (status === 'error') setLoadError(true);
      if (status === 'readyToPlay') setLoadError(false);
    });
    return () => sub.remove();
  }, [player, video.id, uriLoadKey]);

  const musicUrl = isActive && neuralMusicOn && video.music?.url ? video.music.url : null;
  const musicPlayer = useAudioPlayer(musicUrl);
  
  useEffect(() => {
    if (musicPlayer) {
      musicPlayer.loop = true;
    }
  }, [musicPlayer]);

  // Neural Auto-Scroll Sentinel: Exclusively for the active dimension
  useEffect(() => {
    if (!player || !onAutoScroll || !isActive) return;
    
    const subscription = player.addListener('playToEnd', () => {
      const globalAutoScroll = config.SYSTEM?.auto_scroll_enabled ?? false;
      const isAutoScrollEnabled = (profile?.auto_scroll_enabled !== undefined ? profile.auto_scroll_enabled : globalAutoScroll) && !video.is_twin_short;
      
      if (isAutoScrollEnabled) {
        if (__DEV__) console.log('[Neural Link] Auto-Scroll: next vibe');
        setTimeout(() => {
          onAutoScroll();
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }, 500);
      } else {
        if (__DEV__) console.log('[Neural Link] Auto-Scroll: loop');
        // If auto-scroll is off, we manually loop if the player isn't already looping
        if (!player.loop) {
          try {
            player.currentTime = 0;
            player.play();
          } catch (e) {
            console.warn('[Neural Link] Loop drift:', e);
          }
        }
      }
    });
    
    return () => subscription.remove();
  }, [player, onAutoScroll, isActive, profile?.auto_scroll_enabled, config.SYSTEM?.auto_scroll_enabled]);

  const [isPaused, setIsPaused] = useState(false);
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [synergized, setSynergized] = useState(false);
  const [likesCount, setLikesCount] = useState(video.likes || 0);
  const [bookmarksCount, setBookmarksCount] = useState(video.bookmarks || 0);
  const [sharesCount, setSharesCount] = useState(video.shares || 0);
  const [commentsCount, setCommentsCount] = useState(video.comments || 0);

  useEffect(() => {
    // Only hydrate from props when the server actually provided fields.
    // Some feed surfaces omit interaction fields and would otherwise reset local state.
    if (typeof video.likes === 'number') setLikesCount(video.likes);
    if (typeof video.like_count === 'number') setLikesCount(video.like_count);
    if (typeof video.liked === 'boolean') setLiked(video.liked);
    if (typeof video.bookmarks === 'number') setBookmarksCount(video.bookmarks);
    if (typeof video.saved === 'boolean') setSaved(video.saved);
    if (typeof video.shares === 'number') setSharesCount(video.shares);
    if (typeof video.comments === 'number') setCommentsCount(video.comments);
    if (typeof video.synergized === 'boolean') setSynergized(video.synergized);
  }, [video.likes, video.liked, video.bookmarks, video.saved, video.shares, video.comments, video.synergized]);

  const [isUiVisible, setIsUiVisible] = useState(true);
  const [showComments, setShowComments] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showGiftSheet, setShowGiftSheet] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showStatusIcon, setShowStatusIcon] = useState(false);
  const [isWarmingUp, setIsWarmingUp] = useState(true); // Neural Warmup State
  const statusIconScale = useRef(new Animated.Value(0)).current;

  // Optimized Progress Sentinel
  const progressAnim = useRef(new Animated.Value(0)).current;

  const playStartTime = useRef(null);
  const { fetchWallet } = useWalletStore();
  const [showVaultAnim, setShowVaultAnim] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);

  useEffect(() => {
    if (user) {
      fetchWallet(user.id);
      // Check if user is in inner circle of video creator
      const checkSub = async () => {
        const { data } = await supabase.from('wallet_transactions')
          .select('id')
          .eq('sender_id', user.id)
          .eq('receiver_id', video.user.id)
          .eq('type', 'Subscription')
          .gt('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
          .maybeSingle();
        setIsSubscribed(!!data);
      };
      checkSub();
    }
  }, [user, video.user.id]);
  
  const discRotation = useRef(new Animated.Value(0)).current;
  const [isSyncing, setIsSyncing] = useState(false);
  const resonancePlayer = useAudioPlayer('https://assets.mixkit.co/sfx/preview/mixkit-shimmering-stars-alert-notification-2365.mp3');

  const heartScale = useRef(new Animated.Value(0)).current;
  const uiOpacity = useRef(new Animated.Value(1)).current;
  const followScale = useRef(new Animated.Value(1)).current;
  const followOpacity = useRef(new Animated.Value(1)).current;
  const sidebarLikeScale = useRef(new Animated.Value(1)).current;
  const likeAuraOpacity = useRef(new Animated.Value(0)).current;
  const lastTap = useRef(0);
  const viewRecorded = useRef(false);
  const giftChannelRef = useRef(null);
  
  const [isFollowing, setIsFollowing] = useState(false);
  const [bursts, setBursts] = useState([]);
  const [floatHearts, setFloatHearts] = useState([]);
  const [giftBlooms, setGiftBlooms] = useState([]);
  const [showQuickGifts, setShowQuickGifts] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const livePulseAnim = useRef(new Animated.Value(1)).current;
  const scanAnim = useRef(new Animated.Value(-1)).current;
  const vibeGiftPulseAnim = useRef(new Animated.Value(1)).current;
  
  const portalActive = useVideoStore(state => state.portalActive);
  const setPortalActive = useVideoStore(state => state.setPortalActive);
  const removeLiveStream = useVideoStore(state => state.removeLiveStream);

  // Observer-only viewer count — feed cards watch the count but don't track themselves as viewers.
  // Actual presence tracking (joining) happens only in VideoCallScreen.
  const {
    viewerCount: liveViewerCount,
    connected: livePresenceReady,
    hostOnline,
  } = useObserveLiveViewers(showLiveExperience && isActive ? video.id : null);

  const liveJoinable = hostOnline;

  // Ghost Stream Elimination
  useEffect(() => {
    if (showLiveExperience && isActive) {
      const ghostTimer = setTimeout(() => {
        if (!hostOnline) {
          removeLiveStream(video.id);
        }
      }, 15000); // grace for host presence + Agora sync
      return () => clearTimeout(ghostTimer);
    }
  }, [showLiveExperience, isActive, hostOnline, video.id, removeLiveStream]);

  const handleJoinDimension = useCallback(async () => {
    if (isJoining || !canJoinLive) return;

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setIsJoining(true);
    setPortalActive(true);
    
    // Portal Handshake Delay for visual fidelity
    setTimeout(() => {
      if (video.user_id === user?.id) {
        navigation.navigate('Camera', { initialMode: 'LIVE' });
      } else {
        navigation.navigate('JoinLive', { 
          liveRoomId: video.id,
          userId: user?.id
        });
      }
      setIsJoining(false);
      setPortalActive(false);
    }, 1200); 
  }, [isJoining, canJoinLive, video, navigation, setPortalActive, user]);

  const gazeIntensity = useSharedValue(0);
  const uiDepthEnabled = !feedLite && config.GRAPHICS?.ui_depth_enabled === true;
  const isLowEndDevice =
    feedLite ||
    config.GRAPHICS?.rendering_quality === 'low' ||
    config.GRAPHICS?.fidelity_mode === 'performance';

  // Simulated Peak Data (High engagement nodes)
  const peaks = useMemo(() => [20, 45, 75], []);

  const handlePeakSnap = (percent) => {
    if (!player) return;
    const time = (percent / 100) * player.duration;
    player.currentTime = time;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  useEffect(() => {
    if (isActive && !isPaused) {
      gazeIntensity.value = withTiming(1, { duration: 5000 });
    } else {
      gazeIntensity.value = withTiming(0, { duration: 300 });
    }
  }, [isActive, isPaused, gazeIntensity]);

  const depthStyle = useAnimatedStyle(() => {
    'worklet';
    if (!uiDepthEnabled) return {};
    return {
      transform: [
        { perspective: 1000 },
        { rotateY: `${interpolate(gazeIntensity.value, [0, 1], [0, -5])}deg` },
        { rotateX: `${interpolate(gazeIntensity.value, [0, 1], [0, 2])}deg` },
      ],
    };
  }, [uiDepthEnabled]);

  const triggerBurst = (x, y) => {
    if (isLowEndDevice) return;
    const id = createParticleId();
    const isMonetized = video.is_monetized || video.user?.is_monetized;
    setBursts((prev) => [...prev.slice(-5), { id, x, y, mode: isMonetized ? 'gold' : 'standard' }]);
  };

  const spawnFloatingHearts = useCallback(
    (count = 1, origin) => {
      // Default origin: mid-screen (TikTok/IG parity)
      const x = origin?.x ?? windowWidth * 0.5;
      const y = origin?.y ?? windowHeight * 0.55;
      const baseLeft = x - 14;
      // Convert Y-from-top into bottom offset
      const baseBottom = Math.max(80, windowHeight - y);
      const now = Date.now();
      setFloatHearts((prev) => {
        const next = [...prev];
        for (let i = 0; i < count; i++) {
          next.push({
            id: `fh-${now}-${i}-${Math.random().toString(36).slice(2)}`,
            left: baseLeft + (Math.random() - 0.5) * 22,
            bottom: baseBottom + Math.random() * 18,
            size: 24 + Math.floor(Math.random() * 12),
          });
        }
        return next.slice(-18);
      });
    },
    [windowWidth, windowHeight],
  );

  useEffect(() => {
    if (!isActive || !user?.id || !video.user?.id) return undefined;
    let cancelled = false;
    (async () => {
      const following = await checkFollowStatus(user.id, video.user.id);
      if (!cancelled) setIsFollowing(following);
    })();
    return () => {
      cancelled = true;
    };
  }, [isActive, user?.id, video.user?.id, checkFollowStatus]);

  useEffect(() => {
    viewRecorded.current = false;
    playStartTime.current = null;
  }, [video.id]);

  const recordQualifiedViewOnce = useCallback(async () => {
    if (viewRecorded.current || profile?.incognito_mode || !video?.id) return;
    const watchMs = qualifiedWatchMs(playStartTime.current);
    if (watchMs < FEED_MIN_QUALIFIED_VIEW_MS) return;

    viewRecorded.current = true;
    const result = await recordView(video.id, watchMs, source);
    if (__DEV__ && result) {
      console.log('[VideoItem] qualified view', video.id, result);
    }
    if (result?.counted && (video.views % 100 === 0 || video.views === 1)) {
      useHapticStore.getState().trigger('milestone');
    }
  }, [video.id, video.views, profile?.incognito_mode, recordView, source]);

  useEffect(() => {
    if (isLive) return; // Neural Isolation for Live Dimension
    const shouldAutoPlay = (profile?.autoplay_enabled !== false);
    if (isActive && !isPaused && !globalPause && isFocused && player && (shouldAutoPlay || !viewRecorded.current)) {
      // Intelligent Muting Handshake
      if (video.music?.url && musicPlayer && neuralMusicOn) {
        player.muted = true;
        try { musicPlayer.play(); } catch (e) {}
      } else {
        player.muted = false;
        try { musicPlayer?.pause(); } catch (e) {}
      }
      
      try { 
        if (player) player.play(); 
      } catch (e) {
        console.warn('[VideoItem] Playback sync failed:', e.message);
      }
      startDiscAnimation();
      playStartTime.current = Date.now();

      if (!viewRecorded.current) {
        const timer = setTimeout(() => {
          recordQualifiedViewOnce();
        }, FEED_VIEW_RECORD_DELAY_MS);
        return () => clearTimeout(timer);
      }
    } else {
      try { 
        if (player) player.pause(); 
      } catch (e) {
        console.warn('[VideoItem] Pause sync failed:', e.message);
      }
      if (musicPlayer) {
        try { musicPlayer.pause(); } catch (e) {}
      }
      if (player) player.muted = true;
      discRotation.stopAnimation();
      
      if (playStartTime.current) {
        playStartTime.current = null;
      }
    }
  }, [
    isActive,
    isPaused,
    globalPause,
    isFocused,
    player,
    musicPlayer,
    profile?.incognito_mode,
    profile?.autoplay_enabled,
    recordQualifiedViewOnce,
  ]);

  const togglePlayPause = () => {
    const nextPaused = !isPaused;
    setIsPaused(nextPaused);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    // Pulse Status Icon
    setShowStatusIcon(true);
    statusIconScale.setValue(0);
    Animated.sequence([
      Animated.spring(statusIconScale, { 
        toValue: 1.5, 
        friction: 3, 
        useNativeDriver: true 
      }),
      Animated.timing(statusIconScale, { 
        toValue: 0, 
        duration: 200, 
        delay: 400, 
        useNativeDriver: true 
      })
    ]).start(() => setShowStatusIcon(false));
  };

  // Neural Progress Sync: Drives the progress bar natively
  useEffect(() => {
    // Optimization: Only run interval for the ACTIVE item to save CPU cycles
    if (!isActive || isPaused || !player || !player.currentTime) return;

    const interval = setInterval(() => {
      const current = player.currentTime || 0;
      const total = player.duration || 1;
      // Throttled update to reduce bridge traffic
      progressAnim.setValue((current / total) * 100);
    }, 200); // Increased to 200ms for better performance

    return () => clearInterval(interval);
  }, [isActive, isPaused, player]);

  // Warmup Sentinel: Delays heavy rendering during fast scrolls
  useEffect(() => {
    if (isActive && isLive) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(livePulseAnim, { toValue: 1.2, duration: 800, useNativeDriver: true }),
          Animated.timing(livePulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        ])
      ).start();
    } else {
      livePulseAnim.setValue(1);
    }
  }, [isActive, isLive]);

  useEffect(() => {
    if (autoOpenComments && isActive) {
      if (__DEV__) console.log('[Neural Link] Auto-Manifesting Comments...');
      setTimeout(() => {
        setShowComments(true);
      }, 500);
    }
  }, [autoOpenComments, isActive]);

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(vibeGiftPulseAnim, {
          toValue: 1.18,
          duration: 1000,
          useNativeDriver: true
        }),
        Animated.timing(vibeGiftPulseAnim, {
          toValue: 1.0,
          duration: 1000,
          useNativeDriver: true
        })
      ])
    ).start();
  }, []);

  const startDiscAnimation = () => {
    Animated.loop(
      Animated.timing(discRotation, {
        toValue: 1,
        duration: 3000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  };

  const handleFollow = () => {
    if (isFollowing) return;
    
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setIsFollowing(true);

    // Kinetic Pop Animation
    Animated.parallel([
      Animated.spring(followScale, {
        toValue: 1.5,
        friction: 4,
        useNativeDriver: true
      }),
      Animated.timing(followOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true
      })
    ]).start();

    if (user) {
      followUser(user.id, video.user.id);
    }
  };

  const handleTap = (e) => {
    if (showLiveExperience) {
      handleJoinDimension();
      return;
    }
    const now = Date.now();
    const DOUBLE_TAP_DELAY = 300;
    const { locationX, locationY } = e.nativeEvent;
    
    if (lastTap.current && (now - lastTap.current) < DOUBLE_TAP_DELAY) {
      handleDoubleTap(locationX, locationY);
    } else {
      togglePlayPause();
    }
    lastTap.current = now;
  };

  const handleLongPress = () => {
    // Gaze-Pause Protocol
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsPaused(true);
    player.pause();
  };

  const handleQuickGift = async (gift) => {
    if (!user || !video?.user?.id) return;
    const { sendGift, coins } = useWalletStore.getState();

    const attemptRechargeAndSend = async () => {
      const suggestedPack = suggestCoinPack(gift.price);
      try {
        const rechargeResult = await economicService.recharge({
          userId: user.id,
          pack: suggestedPack,
          purchaseCoins,
          stripe: { initPaymentSheet, presentPaymentSheet },
        });

        if (rechargeResult.canceled) return;

        if (rechargeResult.success) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          // Retry sending the gift now that wallet is funded
          executeGiftSend(gift, true);
        }
      } catch (e) {
        Alert.alert('Recharge Failed', e.message || 'Could not process payment inline.');
      }
    };

    const executeGiftSend = async (giftObj, isRetry = false) => {
      try {
        const result = await economicService.sendGift({
          senderId: user.id,
          receiverId: video.user.id,
          coinAmount: giftObj.price,
          giftName: giftObj.name,
          sendGiftFn: sendGift,
          currentCoins: useWalletStore.getState().coins,
        });

        if (result.needsRecharge) {
          const suggestedPack = suggestCoinPack(giftObj.price);
          Alert.alert(
            'Neural Balance Low', 
            `You need Twin Coins to send this vibration. Quick recharge ${suggestedPack.coins} Coins for $${suggestedPack.price}?`, 
            [
              { text: 'Cancel', style: 'cancel' },
              { text: `Buy for $${suggestedPack.price}`, onPress: attemptRechargeAndSend },
            ]
          );
          return;
        }

        if (!result.success) {
          throw new Error(result.error || 'Gift failed');
        }

        try {
          const channelInstance = giftChannelRef.current || supabase.channel(`vibe-gifts:${video.id}`, {
            config: { broadcast: { self: true, ack: false } },
          });
          giftChannelRef.current = channelInstance;

          await channelInstance.send({
            type: 'broadcast',
            event: 'gift_sent',
            payload: {
              name: giftObj.name,
              color: giftObj.color,
              sender: user.username || 'Twin Node',
            },
          });
        } catch (wsErr) {
          if (__DEV__) console.warn('[WebSocket Link] Broadcast skipped:', wsErr.message);
        }

        const id = createParticleId();
        setGiftBlooms((prev) => [...prev, { id, x: windowWidth / 2, y: windowHeight / 2, color: giftObj.color }]);
        setShowQuickGifts(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (e) {
        Alert.alert('Neural Balance Low', e.message || 'Manifest more Twin Coins to authorize this gift.');
      }
    };

    executeGiftSend(gift);
  };

  useEffect(() => {
    if (!isActive) return;

    const channel = supabase.channel(`vibe-gifts:${video.id}`, {
      config: {
        broadcast: { self: true, ack: false }
      }
    });
    giftChannelRef.current = channel;

    channel
      .on('broadcast', { event: 'gift_sent' }, ({ payload }) => {
        if (__DEV__) console.log('[WebSocket Link] Vibe Gift Received:', payload?.name);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        
        // Trigger visual tip animation (Gift Particle Bloom)
        const id = createParticleId();
        setGiftBlooms(prev => [...prev, { 
          id, 
          x: Math.random() * (windowWidth - 100) + 50, 
          y: Math.random() * (windowHeight - 200) + 100, 
          color: payload.color || '#FF3399' 
        }]);
      })
      .subscribe((status) => {
        if (__DEV__) console.log(`[WebSocket Link] vibe-gifts:${video.id} status:`, status);
      });

    return () => {
      supabase.removeChannel(channel);
      giftChannelRef.current = null;
    };
  }, [isActive, video.id]);

  const toggleUi = () => {
    const nextValue = isUiVisible ? 0 : 1;
    setIsUiVisible(!isUiVisible);
    Animated.timing(uiOpacity, {
      toValue: nextValue,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const handleDoubleTap = (x, y) => {
    if (!liked) handleLike();
    
    // Spawn floating hearts (TikTok/IG parity)
    spawnFloatingHearts(3, x != null && y != null ? { x, y } : undefined);
    if (x !== undefined && y !== undefined) {
      // Keep particle only on capable devices
      triggerBurst(x, y);
    }
    
    // 💖 TikTok-Style Kinetic Heart: High-tension elastic manifestation
    heartScale.setValue(0);
    scanAnim.setValue(-1);
    
    Animated.parallel([
      Animated.sequence([
        Animated.spring(heartScale, {
          toValue: 1.5,
          friction: 3,
          tension: 120,
          useNativeDriver: true,
        }),
        Animated.timing(heartScale, {
          toValue: 0,
          duration: 150,
          delay: 400,
          useNativeDriver: true,
        })
      ]),
      Animated.timing(scanAnim, {
        toValue: 1,
        duration: 800,
        easing: Easing.linear,
        useNativeDriver: true
      })
    ]).start();
  };

  const handleLike = () => {
    const triggerHaptic = useHapticStore.getState().trigger;
    triggerHaptic('heartbeat');
    
    // TikTok/IG floating hearts near the action rail
    spawnFloatingHearts(liked ? 1 : 2);
    
    const newLikedState = !liked;
    setLiked(newLikedState);
    setLikesCount(prev => newLikedState ? prev + 1 : Math.max(0, prev - 1));

    if (newLikedState) {
      // Audio Resonance SFX
      if (resonancePlayer) resonancePlayer.play();
      
      // Handshake Transparency Simulation
      setIsSyncing(true);
      setTimeout(() => setIsSyncing(false), 800);
    }
    
    // 🏹 Sidebar Elastic Pop: TikTok Parity Spring
    sidebarLikeScale.setValue(0.8);
    Animated.spring(sidebarLikeScale, {
      toValue: 1,
      friction: 2,
      tension: 140,
      useNativeDriver: true
    }).start();

    // Luminous Aura Glow
    if (newLikedState) {
      likeAuraOpacity.setValue(1);
      Animated.timing(likeAuraOpacity, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true
      }).start();
    }
    
    if (user) {
      // Always call likeVideo for both like AND unlike so the backend stays in sync
      likeVideo(video.id, user.id).then((result) => {
        // Sync with authoritative count returned from the RPC
        if (result?.like_count !== undefined) {
          setLikesCount(result.like_count);
          setLiked(result.liked);
        }
      });
      
      // Push notification handled by database trigger: trg_on_video_like_notify
    }
  };

  const handleSave = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newSavedState = !saved;
    setSaved(newSavedState);
    setBookmarksCount(prev => newSavedState ? prev + 1 : Math.max(0, prev - 1));
    
    if (user) {
      if (newSavedState) {
        setShowVaultAnim(true);
        saveVideo(video.id, user.id);
        if (notificationService && notificationService.scheduleNeuralNotification) {
          notificationService.scheduleNeuralNotification(
            "NODE SAVED 🌌",
            "This vibration has been securely added to your personal vault."
          );
        }
      } else {
        unsaveVideo(video.id, user.id);
      }
    }
  };



  const handleShare = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const shareMessage = `Check out this vibe on Twin World! 🌌\n\n"${video.caption || 'AI Manifest'}"\n\nWatch here: https://twinmobile.tech/video/${video.id}`;
    try {
      const result = await Share.share({
        message: shareMessage,
        url: `https://twinmobile.tech/video/${video.id}`,
        title: 'Twin World Vibe',
      });
      if (result.action === Share.sharedAction) {
        setSharesCount((prev) => prev + 1);
        shareVideo(video.id, user?.id);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (error) {
      console.warn('[Neural Link] Share manifestation failed:', error.message);
    }
  };

  const spin = discRotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const playerStatus = playbackStatus ?? player?.status;
  const showPoster =
    !videoUri || loadError || playerStatus === 'error' || playerStatus !== 'readyToPlay';
  const totalDur = player?.duration || 1;

  const videoTransformStyle = useMemo(() => {
    if (video.video_transform) {
      return {
        transform: [
          { translateX: video.video_transform.translateX || 0 },
          { translateY: video.video_transform.translateY || 0 },
          { scale: video.video_transform.scale || 1 }
        ]
      };
    }
    return {};
  }, [video.video_transform]);

  const handleGesture = ({ nativeEvent }) => {
    if (nativeEvent.state === State.END || nativeEvent.state === State.CANCELLED) {
      if (nativeEvent.translationX < -80) {
        // Swipe Left -> Profile
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        navigation?.navigate('UserProfile', { userId: video.user.id });
      }
    }
  };


  return (
    <PanGestureHandler
      onHandlerStateChange={handleGesture}
      activeOffsetX={[-20, 20]}
      failOffsetY={[-20, 20]}
    >
      <TouchableOpacity 
        activeOpacity={1} 
        onPress={handleTap} 
        onLongPress={handleLongPress}
        style={[styles.container, { width: windowWidth, height: containerHeight || windowHeight, flexDirection: useSidePanel ? 'row' : 'column' }]}
      >
      {/* Neural Full Screen Bridge (Android Foldable) */}
      <View style={[useSidePanel ? styles.videoContainerLargeAndroid : styles.videoContainerPortrait]}>
        {/* Cinematic Backdrop for Large Screens (Backdrop only if using side panel, otherwise pure full screen) */}
        {useSidePanel && (
          <Image 
            source={{ uri: video.thumbnail_url || video.cover || DEFAULT_VIDEO_THUMB }} 
            style={StyleSheet.absoluteFill} 
            blurRadius={50}
          />
        )}
        
        <View
          style={[
            styles.videoWrapper,
            useSidePanel ? { width: videoWidth, alignSelf: 'center' } : { width: '100%' },
            phosphorFrame && {
              borderWidth: video.is_boosted ? 2.5 : 1.5,
              borderColor: video.is_boosted
                ? `rgba(255, 214, 0, ${0.45 + phosphor.boostedBloom})`
                : phosphor.feedBorderColor,
            },
            authorGlow && phosphor.glowShadow(HUB_60_COLORS.phosphorGreen, video.is_boosted ? 14 : 8),
          ]}
        >
          {showLiveExperience ? (
            <View style={styles.livePlaceholder}>
              <Image 
                source={{ uri: video.user?.avatar_url || DEFAULT_AVATAR }} 
                style={styles.liveBackground} 
                blurRadius={20}
              />
              <View style={styles.liveOverlay}>
                <SafeAvatar uri={video.user?.avatar_url} size={120} ringColor={liveJoinable ? vibe.primary : 'rgba(255,255,255,0.2)'} />
                <Text style={styles.liveText}>
                  {liveJoinable ? 'BROADCASTING LIVE' : livePresenceReady ? 'SYNCING LIVE…' : 'NO LIVE BROADCASTING'}
                </Text>
                {liveJoinable ? (
                  <>
                    <View style={[styles.liveBadgeRow, { backgroundColor: 'rgba(255, 0, 51, 0.15)', borderColor: 'rgba(255, 0, 51, 0.4)' }]}>
                       <Animated.View style={[styles.liveIndicator, { transform: [{ scale: livePulseAnim }], backgroundColor: '#FF0033' }]} />
                       <Text style={[styles.liveViewerCount, { color: '#FF0033' }]}>{formatNumber(liveViewerCount)} VIEWERS</Text>
                    </View>
                    <TouchableOpacity 
                      onPress={handleJoinDimension}
                      disabled={isJoining}
                      style={[styles.joinLiveBtn, { backgroundColor: isJoining ? 'rgba(255,255,255,0.1)' : '#FF0033', shadowColor: '#FF0033' }]}
                    >
                      {isJoining ? (
                        <ActivityIndicator color="#fff" size="small" />
                      ) : (
                        <Text style={styles.joinBtnText}>
                          {video.user_id === user?.id ? "RESUME LIVE" : i18n.t('join_dimension')}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <View style={[styles.liveBadgeRow, { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)' }]}>
                       <View style={[styles.liveIndicator, { backgroundColor: 'rgba(255,255,255,0.3)', shadowOpacity: 0 }]} />
                       <Text style={[styles.liveViewerCount, { color: 'rgba(255,255,255,0.4)' }]}>{i18n.t('offline')}</Text>
                    </View>
                    <View style={[styles.joinLiveBtn, { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1, shadowOpacity: 0, elevation: 0 }]}>
                      <Text style={[styles.joinBtnText, { color: 'rgba(255,255,255,0.3)', letterSpacing: 1 }]}>{i18n.t('transmission_offline')}</Text>
                    </View>
                  </>
                )}
              </View>
            </View>
          ) : (
            <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
              <Image
                source={{ uri: posterUri }}
                style={StyleSheet.absoluteFill}
                contentFit={finalContentFit}
              />
              {showPlayer && videoUri && !loadError && playerStatus !== 'error' ? (
                <Animated.View style={[StyleSheet.absoluteFill, videoTransformStyle]}>
                  <VideoView
                    key={`${video.id}-${uriLoadKey}`}
                    player={player}
                    style={styles.video}
                    contentFit={finalContentFit}
                    nativeControls={false}
                    fullscreenOptions={{ enabled: false }}
                    allowsPictureInPicture={false}
                  />
                </Animated.View>
              ) : null}
              {showPoster && !loadError && playerStatus !== 'error' ? (
                <Image
                  source={{ uri: posterUri }}
                  style={[StyleSheet.absoluteFill, styles.posterFade]}
                  contentFit={finalContentFit}
                />
              ) : null}
              {loadError || playerStatus === 'error' ? (
                <TouchableOpacity
                  style={styles.playerErrorOverlay}
                  onPress={handleRetryLoad}
                  activeOpacity={0.85}
                >
                  <Ionicons name="refresh-circle" size={48} color="#fff" />
                  <Text style={styles.playerErrorText}>Tap to retry</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          )}

          {/* Inner Circle Exclusive Gate */}
          {video.is_inner_circle && !isSubscribed && !isOwnProfile && (
            <BlurView intensity={95} tint="dark" style={styles.exclusiveGate}>
              <LinearGradient colors={[vibe.primary + '33', 'transparent']} style={StyleSheet.absoluteFill} />
              <MaterialCommunityIcons name="star-circle" size={80} color="#FFD700" style={{ marginBottom: 20 }} />
              <Text style={styles.exclusiveTitle}>{i18n.t('inner_circle_exclusive')}</Text>
              <Text style={styles.exclusiveDesc}>
                This vibration is reserved for {video.user.display_name}'s Inner Circle. 
                Join to unlock high-fidelity access and exclusive synergy.
              </Text>
              <TouchableOpacity 
                style={styles.joinInnerCircleBtn}
                onPress={() => navigation.navigate('UserProfile', { userId: video.user.id, autoSubscribe: true })}
              >
                <LinearGradient colors={['#FFD700', '#FFA500']} style={styles.joinGradient}>
                  <Text style={styles.joinText}>{i18n.t('join_inner_circle')}</Text>
                </LinearGradient>
              </TouchableOpacity>
            </BlurView>
          )}
          
          {/* Cinematic Gating: 21:9 Letterboxing */}
          {config.AUDIO?.cinematic_mode && (
            <>
              <View style={[styles.cinematicBar, styles.cinematicTop]} />
              <View style={[styles.cinematicBar, styles.cinematicBottom]} />
            </>
          )}
          
          {/* Buffered Loading State */}
          {playerStatus === 'loading' && (
            <View style={styles.loadingOverlay}>
              <NeuralPulse visible={true} />
            </View>
          )}
          
          {/* Play/Pause Pulse Icon */}
          {showStatusIcon && (
            <View style={styles.statusIconOverlay}>
              <Animated.View style={{ transform: [{ scale: statusIconScale }] }}>
                <Ionicons name={isPaused ? "pause" : "play"} size={80} color="rgba(255,255,255,0.6)" />
              </Animated.View>
            </View>
          )}

          {/* Double Tap Heart - v3.0.0 Glassmorphic Manifest */}
          <View style={styles.heartContainer}>
            <Animated.View style={{ transform: [{ scale: heartScale }] }}>
              <NeuralBlur intensity={40} tint="light" style={styles.glassHeart}>
                <LinearGradient 
                  colors={[vibe.primary || Colors.like, 'transparent']} 
                  style={styles.heartGradient} 
                  start={{x: 0, y: 0}} 
                  end={{x: 1, y: 1}} 
                />
                <Ionicons name="heart" size={isLargeScreen ? 80 : 100} color="#fff" />
                
                {/* Kinetic Scan Line */}
                <Animated.View style={[styles.scanLine, { 
                  transform: [{ translateY: scanAnim.interpolate({
                    inputRange: [-1, 1],
                    outputRange: [-60, 60]
                  })}] 
                }]}>
                  <LinearGradient 
                    colors={['transparent', 'rgba(255,255,255,0.8)', 'transparent']} 
                    style={StyleSheet.absoluteFill} 
                  />
                </Animated.View>
              </NeuralBlur>
            </Animated.View>
          </View>

          {/* Particle Manifestations */}
          {bursts.map(burst => (
            <LikeParticleBurst 
              key={burst.id} 
              x={burst.x} 
              y={burst.y} 
              color={vibe.primary}
              mode={burst.mode}
              onComplete={() => setBursts(prev => prev.filter(b => b.id !== burst.id))}
            />
          ))}

          {/* Floating like hearts (TikTok/IG style) */}
          {floatHearts.map((h) => (
            <FloatingHeart
              key={h.id}
              left={h.left}
              bottom={h.bottom}
              size={h.size}
              color={liked ? '#FF2D55' : '#FF2D55'}
              onDone={() => setFloatHearts((p) => p.filter((x) => x.id !== h.id))}
            />
          ))}
        </View>

        {!useSidePanel && (
          <View style={styles.progressBarContainer}>
             <Animated.View style={[styles.progressBar, { width: progressAnim.interpolate({
               inputRange: [0, 100],
               outputRange: ['0%', '100%']
             }), backgroundColor: vibe.primary || '#00CCFF' }]} />
             
             {/* Peak Snap Indicators */}
             {peaks.map(p => (
               <TouchableOpacity 
                 key={p} 
                 style={[styles.peakIndicator, { left: `${p}%` }]} 
                 onPress={() => handlePeakSnap(p)}
               >
                 <View style={[styles.peakDot, { backgroundColor: vibe.primary }]} />
               </TouchableOpacity>
             ))}
          </View>
        )}
      </View>

      {useSidePanel ? (
        <View style={[styles.rightPanelLandscape, { backgroundColor: isDark ? '#0a0a0a' : colors.surfaceElevated }]}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.landscapeScrollContent}>
            <View style={styles.landscapeUserHeader}>
              <TouchableOpacity 
                style={styles.landscapeAvatarContainer}
                onPress={() => navigation?.navigate('UserProfile', { userId: video.user.id })}
              >
                <SafeAvatar 
                  uri={video.user.avatar || video.profile_picture} 
                  style={styles.landscapeAvatar} 
                />
                {!!(!isFollowing) && (
                  <TouchableOpacity style={styles.landscapeFollowButton} onPress={handleFollow}>
                    <Ionicons name="add" size={12} color="#fff" />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
              <View>
                <Text style={styles.landscapeUsername}>{video.user.username}</Text>
                <TouchableOpacity style={styles.landscapeFollowBtn}>
                  <Text style={styles.landscapeFollowText}>{i18n.t('follow')}</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.landscapeDescription}>{renderCaption(video.caption)}</Text>
            
            <View style={styles.landscapeMusicRow}>
              <AudioVisualizer 
                isActive={isActive && !isPaused} 
                isMusic={!!video.music?.url}
              />
              <Text style={styles.landscapeMusicText} numberOfLines={1}>{video.music.title} - {video.music.artist}</Text>
            </View>

            <View style={styles.landscapeStatsRow}>
              <View style={styles.landscapeStatItem}>
                <Ionicons name="eye-outline" size={26} color="rgba(255,255,255,0.6)" />
                <Text style={styles.landscapeStatText}>{formatNumber(video.views)}</Text>
              </View>

              <TouchableOpacity style={styles.landscapeStatItem} onPress={handleLike}>
                <Ionicons name={liked ? "heart" : "heart-outline"} size={28} color={liked ? Colors.like : "#fff"} />
                <Text style={styles.landscapeStatText}>{formatNumber(likesCount)}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.landscapeStatItem} onPress={() => setShowComments(true)}>
                <Ionicons name="chatbubble-ellipses-outline" size={26} color="#fff" />
                <Text style={styles.landscapeStatText}>{formatNumber(video.comments)}</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.landscapeStatItem} onPress={handleSave}>
                <Ionicons name={saved ? "bookmark" : "bookmark-outline"} size={26} color={saved ? Colors.primary : "#fff"} />
                <Text style={styles.landscapeStatText}>{formatNumber(bookmarksCount)}</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.landscapeStatItem} onPress={handleShare}>
                <Ionicons name="share-social-outline" size={26} color="#fff" />
                <Text style={styles.landscapeStatText}>{formatNumber(sharesCount)}</Text>
              </TouchableOpacity>

            </View>

            <View style={styles.landscapeDivider} />
            <Text style={styles.landscapeSectionTitle}>{i18n.t('comments_1')}</Text>
            <View style={styles.landscapeMockComments}>
               <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12 }}>{i18n.t('tap_the_chat_icon_to_view_and_post_comme')}</Text>
            </View>
          </ScrollView>
          
          <View style={[styles.progressBarContainer, { position: 'relative' }]}>
            <Animated.View style={[styles.progressBar, { width: progressAnim.interpolate({
              inputRange: [0, 100],
              outputRange: ['0%', '100%']
            }) }]}>
              <View style={styles.progressLeadPoint} />
            </Animated.View>
          </View>
        </View>
      ) : (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: uiOpacity }]}>
          {/* Subtle Ambient Glow - Hardware Accelerated */}
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.3)', 'rgba(0,0,0,0.85)']}
            style={[styles.bottomOverlay, { height: overlayLayout.overlayHeight }]}
          />

          <View
            style={[
              styles.contentContainer,
              { bottom: overlayLayout.contentBottom },
            ]}
          >
            {/* Left Column: Metadata Node */}
            <ReAnimated.View style={[styles.leftColumn, depthStyle]}>
                {video.is_promoted && (
                  <TouchableOpacity style={styles.promotedBadge} onPress={() => {/* Handle ad click */}}>
                    <Text style={styles.promotedText}>Promoted</Text>
                    <Ionicons name="open-outline" size={12} color="#fff" style={{ marginLeft: 4 }} />
                  </TouchableOpacity>
                )}
                <TouchableOpacity 
                  style={styles.usernameRow}
                  onPress={() => navigation?.navigate('UserProfile', { userId: video.user.id })}
                >
                  <VerifiedUsernameRow
                    profile={video.user}
                    username={video.user.username}
                    textStyle={styles.username}
                    size={14}
                  />
                  {(video.user.artist_verified || video.user.is_artist) && (
                    <View style={styles.neuralBadge}>
                      <Ionicons name="shield-checkmark" size={12} color="#00CCFF" />
                    </View>
                  )}
                  <GlowPhosphorBadge profile={video.user} compact />
                  <ShortsCreatorBadge profile={video.user} compact />
                  {video.is_boosted && (
                    <View
                      style={[
                        styles.boostedBadge,
                        phosphor.active && {
                          borderColor: 'rgba(255, 214, 0, 0.7)',
                          backgroundColor: `rgba(255, 214, 0, ${phosphor.boostedBloom})`,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons name="rocket-launch" size={10} color="#FFD700" />
                      <Text style={styles.boostedBadgeText}>
                        {video.trending_reason || 'BOOSTED'}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
                <SynergyHUD viewCount={video.views} isActive={isActive} />
                <Text style={styles.description} numberOfLines={2}>
                  {renderCaption(video.caption)}
                </Text>
                
                {/* Location Manifest if present */}
                {video.location && (
                  <View style={styles.locationPill}>
                    <Ionicons name="location" size={12} color="#00FF99" />
                    <Text style={styles.locationText}>{video.location}</Text>
                  </View>
                )}
              
              <View style={styles.audioNode}>
                  <View style={styles.audioPillInner}>
                    <Ionicons name="musical-notes" size={14} color="#00CCFF" style={{ marginRight: 6 }} />
                    <View style={styles.musicMarquee}>
                      <Text style={styles.musicText} numberOfLines={1}>
                        {video.music?.is_original
                          ? `Original Sound - @${video.user?.username ?? ''}`
                          : `${video.music?.title ?? 'Original Sound'} - ${video.music?.artist ?? ''}`}
                      </Text>
                    </View>
                  </View>
              </View>
            </ReAnimated.View>

            {/* Right Column: Interaction Pillar */}
            <ReAnimated.View
              style={[
                styles.rightColumn,
                { paddingBottom: overlayLayout.rightColumnPaddingBottom },
                depthStyle,
              ]}
            >
                <View style={styles.avatarWrapper}>
                  <TouchableOpacity onPress={() => navigation?.navigate('UserProfile', { userId: video.user.id })}>
                    <SafeAvatar 
                      uri={video.user.avatar || video.profile_picture} 
                      style={styles.avatar} 
                    />
                  </TouchableOpacity>
                  {!!(!isFollowing && user?.id !== video.user.id) && (
                    <TouchableOpacity style={styles.miniFollowBtn} onPress={handleFollow}>
                      <Ionicons name="add" size={12} color="#fff" />
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity 
                  style={styles.pillarAction} 
                  onPress={handleLike}
                  onLongPress={() => navigation.navigate('NodeList', { type: 'likers', videoId: video.id })}
                >
                  <View style={styles.iconContainer}>
                    <Ionicons 
                      name={liked ? "heart" : "heart-outline"} 
                      size={34} 
                      color={liked ? "#FF3366" : "#fff"} 
                    />
                  </View>
                  <TouchableOpacity onPress={() => navigation.navigate('NodeList', { type: 'likers', videoId: video.id })}>
                    <Text style={styles.pillarText}>{formatNumber(likesCount)}</Text>
                  </TouchableOpacity>
                </TouchableOpacity>

                <TouchableOpacity style={styles.pillarAction} onPress={() => setShowComments(true)}>
                  <View style={styles.iconContainer}>
                    <Ionicons name="chatbubble-ellipses" size={30} color="#fff" />
                  </View>
                  <Text style={styles.pillarText}>{formatNumber(commentsCount)}</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.pillarAction} onPress={handleSave}>
                  <View style={styles.iconContainer}>
                    <Ionicons name="bookmark" size={30} color={saved ? "#FFCC00" : "#fff"} />
                  </View>
                  <Text style={styles.pillarText}>{formatNumber(bookmarksCount)}</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.pillarAction} onPress={handleShare}>
                  <View style={styles.iconContainer}>
                    <Ionicons name="share-social" size={30} color="#fff" />
                  </View>
                  <Text style={styles.pillarText}>{formatNumber(sharesCount)}</Text>
                </TouchableOpacity>


                <TouchableOpacity 
                  style={styles.pillarAction} 
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    setShowMoreMenu(true);
                  }}
                >
                  <View style={styles.iconContainer}>
                    <Ionicons name="ellipsis-horizontal" size={30} color="#fff" />
                  </View>
                </TouchableOpacity>



              <Animated.View style={[styles.discNode, { transform: [{ rotate: spin }] }]}>
                <SafeAvatar 
                  uri={video.music?.cover || video.user?.avatar || video.profile_picture} 
                  style={styles.discImage} 
                />
                <LinearGradient 
                  colors={['transparent', 'rgba(0, 204, 255, 0.4)']} 
                  style={StyleSheet.absoluteFill} 
                />
              </Animated.View>
            </ReAnimated.View>
          </View>
        </Animated.View>
      )}

      {/* Progress Bar */}
      {!useSidePanel && (
        <View style={[styles.progressBarContainer, { bottom: overlayLayout.progressBottom }]}>
          <Animated.View style={[styles.progressBar, { 
            width: progressAnim.interpolate({
              inputRange: [0, 100],
              outputRange: ['0%', '100%']
            }), 
            backgroundColor: '#00CCFF' 
          }]}>
             <View style={[styles.progressLeadPoint, { backgroundColor: '#fff', shadowColor: '#00CCFF', shadowRadius: 10, shadowOpacity: 1 }]} />
          </Animated.View>
        </View>
      )}

      {/* Gift Particle Blooms */}
      {giftBlooms.map(bloom => (
        <GiftParticleBloom 
          key={bloom.id}
          x={bloom.x}
          y={bloom.y}
          color={bloom.color}
          onComplete={() => setGiftBlooms(prev => prev.filter(b => b.id !== bloom.id))}
        />
      ))}

      <QuickGiftStrip 
        visible={showQuickGifts} 
        onSend={handleQuickGift} 
        onClose={() => setShowQuickGifts(false)} 
      />

      {/* Engagement Sheets - still available for deeper views */}
      <EngagementSheet 
        visible={showComments} 
        onClose={() => setShowComments(false)} 
        title={`${formatNumber(commentsCount)} Comments`}
        type="comments"
        videoId={video.id}
        onCommentAdded={() => setCommentsCount(prev => prev + 1)}
      />
      <EngagementSheet 
        visible={showShare} 
        onClose={() => setShowShare(false)} 
        title="Share to"
        type="share"
        videoId={video.id}
        videoOwnerId={video.user_id}
      />
      <EngagementSheet 
        visible={showGiftSheet} 
        onClose={() => setShowGiftSheet(false)} 
        title="Neural Gifting"
        type="gifts"
        videoId={video.id}
        videoOwnerId={video.user_id}
      />
      <EngagementSheet 
        visible={showMoreMenu} 
        onClose={() => setShowMoreMenu(false)} 
        title="More Options"
        type="more_menu"
        videoId={video.id}
        videoOwnerId={video.user_id}
      />
      {showVaultAnim && (
        <VaultAnimation 
          x={windowWidth / 2} 
          y={windowHeight / 2} 
          onComplete={() => setShowVaultAnim(false)} 
        />
      )}
    </TouchableOpacity>
    </PanGestureHandler>
  );
}, (prev, next) => {
  return prev.isActive === next.isActive && 
         prev.video?.id === next.video?.id && 
         prev.isPaused === next.isPaused &&
         prev.containerHeight === next.containerHeight;
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#000',
    overflow: 'hidden',
  },
  videoContainerPortrait: {
    flex: 1,
  },
  videoContainerLargeAndroid: {
    flex: Platform.OS === 'android' ? 1 : 0.7,
    backgroundColor: '#000',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  videoWrapper: {
    height: '100%',
    backgroundColor: '#000',
  },
  video: {
    flex: 1,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  posterFade: {
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  playerErrorOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    zIndex: 12,
  },
  playerErrorText: {
    color: '#fff',
    marginTop: 10,
    fontSize: 14,
    fontWeight: '600',
  },
  statusIconOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    pointerEvents: 'none',
  },
  heartContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    pointerEvents: 'none'
  },
  glassHeart: {
    padding: 20,
    borderRadius: 60,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.4)',
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heartGradient: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.7
  },
  scanLine: {
    position: 'absolute',
    width: '200%',
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.5)',
    zIndex: 5,
  },
  auraTrail: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    pointerEvents: 'none',
    zIndex: 99,
  },
  syncPulse: {
    opacity: 0.6,
  },
  synergyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 4,
  },
  synergyGhost: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 204, 255, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.3)',
    gap: 4,
  },
  synergyGhostText: {
    color: '#00CCFF',
    fontSize: 10,
    fontWeight: '900',
  },
  viewBloom: {
    opacity: 0.8,
  },
  viewBloomText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  cinematicBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: '12%',
    backgroundColor: '#000',
    zIndex: 5,
  },
  cinematicTop: {
    top: 0,
  },
  cinematicBottom: {
    bottom: 0,
  },
  peakIndicator: {
    position: 'absolute',
    top: -10,
    width: 20,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  peakDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    opacity: 0.6,
  },
  realisticGlow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 100,
    zIndex: 2,
  },
  bottomOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 400,
  },
  contentContainer: {
    position: 'absolute',
    bottom: 110,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 15,
  },
  leftColumn: {
    flex: 1,
    paddingBottom: 10,
  },
  metadataPill: {
    padding: 15,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: 15,
    overflow: 'hidden',
    maxWidth: '90%',
  },
  likeAura: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    zIndex: -1,
  },
  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  username: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.5,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  neuralBadge: {
    marginLeft: 6,
    backgroundColor: 'rgba(0, 204, 255, 0.15)',
    padding: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.3)',
  },
  boostedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 215, 0, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.35)',
    gap: 4,
    maxWidth: 140,
  },
  boostedBadgeText: {
    color: '#FFD700',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  description: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  audioNode: {
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  audioPillInner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.3)',
  },
  audioPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    overflow: 'hidden',
  },
  visualizerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 12,
    marginRight: 12,
    gap: 2,
  },
  visualizerBar: {
    width: 2,
    height: 12,
    backgroundColor: '#00CCFF',
    borderRadius: 1,
  },
  musicMarquee: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  musicText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    maxWidth: 200,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  rightColumn: {
    width: 60,
    alignItems: 'center',
    paddingBottom: 20,
    gap: 15,
  },
  pillarAction: {
    alignItems: 'center',
    marginBottom: 8,
  },
  iconContainer: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  pillarText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
    marginTop: -2,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  locationText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 4,
  },
  avatarWrapper: {
    width: 54,
    height: 54,
    position: 'relative',
    marginBottom: 10,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  miniFollowBtn: {
    position: 'absolute',
    bottom: -4,
    alignSelf: 'center',
    backgroundColor: '#FF3366',
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#000',
  },
  giftIconBg: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FFD700',
    shadowRadius: 10,
    shadowOpacity: 0.6,
    elevation: 5,
    marginTop: 5,
  },
  discNode: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 9,
    borderColor: '#1a1a1a',
    overflow: 'hidden',
    marginTop: 15,
    shadowColor: '#000',
    shadowRadius: 5,
    shadowOpacity: 0.8,
  },
  discImage: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
  },
  syncPulse: {
    opacity: 0.6,
  },
  progressBarContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  progressBar: {
    height: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  progressLeadPoint: {
    width: 6,
    height: 6,
    borderRadius: 3,
    position: 'absolute',
    right: -3,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 5,
  },
  pulseContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 60,
    height: 60,
  },
  pulseCircle: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  pulseDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 10,
  },
  statusIconOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
    zIndex: 1,
  },
  skeletonContainer: {
    flex: 1,
    padding: 20,
    justifyContent: 'flex-end',
  },
  skeletonRightPillar: {
    position: 'absolute',
    right: 15,
    bottom: 120,
    alignItems: 'center',
  },
  skeletonCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#222',
    marginBottom: 20,
  },
  skeletonIcon: {
    width: 30,
    height: 30,
    borderRadius: 6,
    backgroundColor: '#222',
    marginBottom: 25,
  },
  skeletonMetadata: {
    marginBottom: 40,
    paddingLeft: 10,
  },
  skeletonLineShort: {
    width: 120,
    height: 16,
    borderRadius: 4,
    backgroundColor: '#222',
    marginBottom: 10,
  },
  skeletonLineLong: {
    width: 200,
    height: 12,
    borderRadius: 4,
    backgroundColor: '#1a1a1a',
  },
  exclusiveGate: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    zIndex: 1000,
  },
  exclusiveTitle: {
    color: '#FFD700',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
    marginBottom: 10,
  },
  exclusiveDesc: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 30,
  },
  joinInnerCircleBtn: {
    width: '100%',
    height: 56,
    borderRadius: 16,
    overflow: 'hidden',
  },
  joinGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  joinText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
  },
  livePlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  liveBackground: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.4,
  },
  liveOverlay: {
    alignItems: 'center',
    gap: 20,
  },
  liveText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 3,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  liveBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  liveIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  liveViewerCount: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  joinLiveBtn: {
    paddingHorizontal: 30,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 10,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 5,
  },
  joinBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
  },
  floatingVibeGiftBtn: {
    position: 'absolute',
    left: -32,
    top: 6,
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  floatingGiftCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    shadowColor: '#FF3399',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
  },
  rightPanelLandscape: {
    flex: 0.3,
    height: '100%',
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255,255,255,0.08)',
    paddingTop: 50,
  },
  landscapeScrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 60,
  },
  landscapeUserHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    gap: 12,
  },
  landscapeAvatarContainer: {
    position: 'relative',
  },
  landscapeAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#00CCFF',
  },
  landscapeFollowButton: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    backgroundColor: '#FF3399',
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#000',
  },
  landscapeUsername: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  landscapeFollowBtn: {
    backgroundColor: 'rgba(255, 51, 153, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 153, 0.4)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  landscapeFollowText: {
    color: '#FF3399',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  landscapeDescription: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
  },
  landscapeMusicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 25,
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  landscapeMusicText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
    marginLeft: 8,
  },
  landscapeStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
    backgroundColor: 'rgba(255,255,255,0.03)',
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  landscapeStatItem: {
    alignItems: 'center',
    gap: 4,
  },
  landscapeStatText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11,
    fontWeight: '700',
  },
  landscapeDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginVertical: 20,
  },
  landscapeSectionTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    marginBottom: 15,
    letterSpacing: 0.5,
  },
  landscapeMockComments: {
    backgroundColor: 'rgba(255,255,255,0.02)',
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    height: 150,
  },
});

export default React.memo(VideoItem, (prevProps, nextProps) => {
  return (
    prevProps.isActive === nextProps.isActive &&
    prevProps.isPreloading === nextProps.isPreloading &&
    prevProps.isPaused === nextProps.isPaused &&
    prevProps.video?.id === nextProps.video?.id &&
    prevProps.containerHeight === nextProps.containerHeight &&
    prevProps.source === nextProps.source &&
    prevProps.autoOpenComments === nextProps.autoOpenComments &&
    prevProps.ultraSpeed === nextProps.ultraSpeed &&
    prevProps.speedPlan?.postersOnlyPrefetch === nextProps.speedPlan?.postersOnlyPrefetch
  );
});
