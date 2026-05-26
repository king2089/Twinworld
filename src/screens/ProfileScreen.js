import i18n from '../i18n';
import { formatSmartTime } from '../utils/timeFormatter';
import React, { useCallback, useRef, useState, useEffect, useMemo } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, StyleSheet, Image, TouchableOpacity, Pressable, ScrollView, Animated, StatusBar, RefreshControl, useWindowDimensions, Alert, Platform, Dimensions, InteractionManager, Modal, TextInput, ActivityIndicator } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMainTabBarInset } from '../hooks/useMainTabBarInset';
import { useTabBarStore } from '../store/useTabBarStore';
import { BlurView } from 'expo-blur';
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import * as Haptics from 'expo-haptics';
import { useVideoStore } from '../store/useVideoStore';
import { useShallow } from 'zustand/react/shallow';
import { useAuthStore } from '../store/useAuthStore';
import { useRadioStore } from '../store/useRadioStore';
import { useBlockStore } from '../store/useBlockStore';
import BlockedUserBanner from '../components/BlockedUserBanner';
import { getBlockStatusForProfile } from '../utils/blockUserHelpers';
import { supabase } from '../utils/supabase';
import { useHubStore } from '../store/useHubStore';
import SettingsSheet from '../components/SettingsSheet';
import { openLegalManifest } from '../config/legalContent';
import { canAccessCoinsHub } from '../utils/walletAccess';
import { canBroadcastLiveFeatures, canJoinLiveFeatures } from '../utils/liveAccess';
import { useTheme } from '../hooks/useTheme';
import { LinearGradient } from 'expo-linear-gradient';
import ProfileVideoPreview from '../components/ProfileVideoPreview';
import { getClipPreviewThumbnail, isLiveReplayClip } from '../utils/clipPreviewThumb';
import ProfileSkeleton from '../components/ProfileSkeleton';
import SafeAvatar from '../components/SafeAvatar';
import Hud50ProfileHero from '../components/profile/Hud50ProfileHero';
import { useGlowInTheDark, useGlowPhosphor } from '../hooks/useGlowInTheDark';
import { useGlowAudioPulse } from '../hooks/useGlowAudioPulse';
import { HUB_50_COLORS } from '../components/commandCenter/hub50Theme';
import { DEFAULT_AVATAR } from '../constants/media';
import { twinAIService } from '../services/twinAIService';
import { FlashList } from '@shopify/flash-list';
import { PanGestureHandler, State } from 'react-native-gesture-handler';
import {
  RETURN_TO_COMMAND_CENTER_PARAM,
  navigateBackToCommandCenter,
} from '../utils/commandCenterNavigation';

// Version 2.9.8 "GAME_HUB_2_0_9"
const CURRENT_VERSION = '2.9.9';
const { width: SCREEN_WIDTH } = Dimensions.get('window');

const AnimatedFlashList = Animated.createAnimatedComponent(FlashList);

/** Cover band below status bar (total height adds safe area in layout). */
const PROFILE_COVER_HEIGHT = 180;

const ProfileScreen = ({ navigation, route }) => {
  const { width, height } = useWindowDimensions();
  const IS_FOLDABLE = width > 500;
  const COLUMN_COUNT = IS_FOLDABLE ? 4 : 3;

  const [isRadioPlaying, setIsRadioPlaying] = useState(false);
  const radioRotationAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let animation;
    if (isRadioPlaying) {
      radioRotationAnim.setValue(0);
      animation = Animated.loop(
        Animated.timing(radioRotationAnim, {
          toValue: 1,
          duration: 4000,
          useNativeDriver: true,
        })
      );
      animation.start();
    } else {
      if (animation) animation.stop();
      radioRotationAnim.stopAnimation();
    }
    return () => {
      if (animation) animation.stop();
    };
  }, [isRadioPlaying]);

  const spin = radioRotationAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const RESPONSIVE_GRID_SIZE = width / COLUMN_COUNT;

  const formatNumber = (num) => {
    if (!num) return '0';
    if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return num.toString();
  };

  const targetUserId = route.params?.userId;
  const targetUsername = route.params?.username;
  const returnToCommandCenter = !!route.params?.[RETURN_TO_COMMAND_CENTER_PARAM];
  const canDismissProfile = navigation.canGoBack?.() ?? false;
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const coverHeight = useMemo(() => insets.top + PROFILE_COVER_HEIGHT, [insets.top]);
  const tabBarPad = useMainTabBarInset();
  const setHiddenByScroll = useTabBarStore((s) => s.setHiddenByScroll);
  const { user, signOut, profile: authProfile, remoteConfig } = useAuthStore();
  const canBroadcastLive = useMemo(
    () => canBroadcastLiveFeatures(user, authProfile, remoteConfig),
    [user, authProfile, remoteConfig],
  );
  const canJoinLive = useMemo(() => canJoinLiveFeatures(user), [user]);
  const { 
    profileVideos, 
    fetchProfileVideos, 
    profileLoading, 
    profileStats, 
    fetchProfileStats, 
    followUser, 
    unfollowUser, 
    stories, 
    fetchUserStories,
    fetchSavedVideos,
    fetchLikedVideos,
    fetchSynergizedVideos,
    likedVideos,
    savedVideos,
    profilePage,
    profileHasMore
  } = useVideoStore(useShallow(state => ({
    profileVideos: state.profileVideos,
    fetchProfileVideos: state.fetchProfileVideos,
    profileLoading: state.profileLoading,
    profileStats: state.profileStats,
    fetchProfileStats: state.fetchProfileStats,
    followUser: state.followUser,
    unfollowUser: state.unfollowUser,
    stories: state.stories,
    fetchUserStories: state.fetchUserStories,
    fetchSavedVideos: state.fetchSavedVideos,
    fetchLikedVideos: state.fetchLikedVideos,
    deleteVideo: state.deleteVideo,
    fetchSynergizedVideos: state.fetchSynergizedVideos,
    likedVideos: state.likedVideos,
    savedVideos: state.savedVideos,
    profilePage: state.profilePage,
    profileHasMore: state.profileHasMore
  })));
  
  const isMiniPlayerVisible = useRadioStore(state => state.isMiniPlayerVisible);
  const blockUser = useBlockStore((state) => state.blockUser);
  const unblockUser = useBlockStore((state) => state.unblockUser);
  const fetchBlocks = useBlockStore((state) => state.fetchBlocks);
  const blockedUserIds = useBlockStore((state) => state.blockedUserIds);
  const blockedByUserIds = useBlockStore((state) => state.blockedByUserIds);
  
  const [remoteProfile, setRemoteProfile] = useState(null);
  const [profileDataLoading, setProfileDataLoading] = useState(false);
  const [activeLiveStreamId, setActiveLiveStreamId] = useState(null);
  const glowInTheDark = useGlowInTheDark();
  const phosphor = useGlowPhosphor();
  const audioPulse = useGlowAudioPulse({
    enabled: phosphor.audioReactive,
    musicPlaying: profile?.music_enabled !== false,
  });
  const [activeTab, setActiveTab] = useState('hub');
  const [showSettings, setShowSettings] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [topSupporters, setTopSupporters] = useState([]);
  
  const [isSubscriber, setIsSubscriber] = useState(false);
  const [subscriberTier, setSubscriberTier] = useState(null);
  const [subModalVisible, setSubModalVisible] = useState(false);
  const subModalScale = useRef(new Animated.Value(0)).current;

  // --- NEXT-GEN PORTAL STATES ---
  const [selectedBadge, setSelectedBadge] = useState(null);
  const [badgeModalVisible, setBadgeModalVisible] = useState(false);
  const badgeModalScale = useRef(new Animated.Value(0)).current;

  const [aiTwinModalVisible, setAiTwinModalVisible] = useState(false);
  const aiTwinModalScale = useRef(new Animated.Value(0)).current;
  const [twinMessages, setTwinMessages] = useState([]);
  const [twinInputText, setTwinInputText] = useState('');
  const [twinIsTyping, setTwinIsTyping] = useState(false);

  const achievements = useMemo(() => [
    {
      id: 'clover_pioneer',
      title: 'TWIN WORLD PIONEER',
      desc: 'Registered early as a foundational explorer of the Twin World.',
      icon: 'clover',
      color: '#00FF99',
      rarity: 'Legendary (1.2%)'
    },
    {
      id: 'deep_resonance',
      title: 'DEEP RESONANCE',
      desc: 'Achieved a high vibe-intensity score with the network.',
      icon: 'pulse',
      color: '#00CCFF',
      rarity: 'Epic (5.4%)'
    },
    {
      id: 'agora_host',
      title: 'AGORA HOST',
      desc: 'Successfully broadcasted dynamic lives to the general frequency.',
      icon: 'microphone',
      color: '#FF3399',
      rarity: 'Rare (12.8%)'
    },
    {
      id: 'credit_mint',
      title: 'SYNERGY MINTER',
      desc: 'Active wallet creator with integrated Twin Credit flows.',
      icon: 'database',
      color: '#FFD700',
      rarity: 'Uncommon (24.1%)'
    }
  ], []);

  const triggerTwinGreeting = () => {
    setTwinMessages([
      {
        id: '1',
        sender: 'twin',
        text: `Initializing neural link... 🧬 Hello! I am the digital twin of ${profile?.full_name || profile?.username || 'this user'}. Speak or ask me anything about my vibe frequency!`,
        timestamp: formatSmartTime()
      }
    ]);
  };

  const handleSendTwinMessage = async () => {
    if (!twinInputText.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    
    const userMsg = {
      id: Date.now().toString(),
      sender: 'user',
      text: twinInputText.trim(),
      timestamp: formatSmartTime()
    };
    
    setTwinMessages(prev => [...prev, userMsg]);
    setTwinInputText('');
    setTwinIsTyping(true);

    try {
      const thread = twinMessages.concat(userMsg).map(m => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text
      }));

      const reply = await twinAIService.getChatCompletion(thread, 'profile_twin', {
        userId: effectiveUserId,
        personality: profile?.is_artist ? 'MUSE' : 'ARCHITECT',
        followerCount: profileStats.followers,
        mood: 'Creative & Sentient'
      });

      setTwinMessages(prev => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'twin',
          text: reply || "Neural frequency stabilized. Ask me another question!",
          timestamp: formatSmartTime()
        }
      ]);
    } catch (e) {
      console.warn("AI Twin response failed:", e);
      setTwinMessages(prev => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'twin',
          text: "Connection recalibrating. The frequency is strong!",
          timestamp: formatSmartTime()
        }
      ]);
    } finally {
      setTwinIsTyping(false);
    }
  };
  
  const isOwnProfile = !targetUserId || targetUserId === user?.id;
  const effectiveUserId = targetUserId || user?.id;
  const profile = isOwnProfile ? authProfile : remoteProfile;
  const blockStatus = useMemo(
    () => getBlockStatusForProfile(user?.id, effectiveUserId, blockedUserIds, blockedByUserIds),
    [user?.id, effectiveUserId, blockedUserIds, blockedByUserIds],
  );

  const { hubData, fetchHubData, loading: hubLoading } = useHubStore();
  const currentHub = hubData[effectiveUserId] || { pins: [], moments: [], playlists: [], badges: [] };

  const [visibleVideoIds, setVisibleVideoIds] = useState([]);
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 50 }).current;
  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    const newIds = viewableItems.map(v => v.item.id);
    setVisibleVideoIds(prev => {
      if (prev.length === newIds.length && prev.every((v, i) => v === newIds[i])) return prev;
      return newIds;
    });
  }).current;

  useEffect(() => {
    if (effectiveUserId && activeTab === 'hub') {
      fetchHubData(effectiveUserId);
    }
  }, [effectiveUserId, activeTab]);

  const publicVideos = useMemo(() => {
    return profileVideos?.filter(v => !v.is_subscriber_only && !v.is_story) || [];
  }, [profileVideos]);

  const subscriberVideos = useMemo(() => {
    return profileVideos?.filter(v => v.is_subscriber_only && !v.is_story) || [];
  }, [profileVideos]);

  const avatarUri = useMemo(() => {
    return profile?.avatar_url || profile?.avatar || DEFAULT_AVATAR;
  }, [profile?.avatar_url, profile?.avatar]);

  const scrollY = useRef(new Animated.Value(0)).current;
  const dismissTranslateX = useRef(new Animated.Value(0)).current;
  const tabIndicatorAnim = useRef(new Animated.Value(0)).current;

  const fetchProfileData = async (uid) => {
    const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
    if (data) setRemoteProfile(data);
    return data;
  };

  const checkFollowStatus = async (uid) => {
    const { data } = await supabase.from('follows').select('*').eq('follower_id', user.id).eq('following_id', uid).maybeSingle();
    setIsFollowing(!!data);
  };

  const checkLiveStatus = async (uid) => {
    try {
      const { data } = await supabase
        .from('live_streams')
        .select('id')
        .eq('host_id', uid)
        .eq('status', 'live')
        .maybeSingle();
      if (data?.id) {
        setActiveLiveStreamId(data.id);
      } else {
        setActiveLiveStreamId(null);
      }
    } catch (err) {
      console.warn('[ProfileScreen] Live status check failed:', err);
      setActiveLiveStreamId(null);
    }
  };

  const fetchTopSupporters = async (creatorId) => {
    try {
      const { data } = await supabase
        .from('wallet_transactions')
        .select('amount, metadata')
        .eq('user_id', creatorId)
        .eq('type', 'gift')
        .gt('amount', 0);
        
      if (!data || data.length === 0) return [];
      
      const sums = {};
      data.forEach(tx => {
        const senderId = tx.metadata?.sender_id;
        if (senderId) {
          sums[senderId] = (sums[senderId] || 0) + Number(tx.amount);
        }
      });
      
      const topIds = Object.keys(sums).sort((a,b) => sums[b] - sums[a]).slice(0, 3);
      if (topIds.length === 0) return [];
      
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, username, avatar_url, vibe_color')
        .in('id', topIds);
        
      if (!profiles) return [];
      
      return topIds.map(id => {
        const p = profiles.find(p => p.id === id);
        return { ...p, total_contributed: sums[id] };
      }).filter(p => p.username);
    } catch (e) {
      console.warn('Failed to fetch top supporters:', e);
      return [];
    }
  };

  const checkSubscriptionStatus = async (uid) => {
    if (uid === user.id) {
      setIsSubscriber(true);
      return;
    }
    try {
      const { data } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('subscriber_id', user.id)
        .eq('creator_id', uid)
        .eq('status', 'active')
        .maybeSingle();
        
      setIsSubscriber(!!data);
      setSubscriberTier(data?.tier || null);
    } catch (e) {
      console.warn('[checkSubscriptionStatus] subscriptions table not configured yet:', e);
      setIsSubscriber(false);
    }
  };

  const openSubModal = () => {
    setSubModalVisible(true);
    Animated.spring(subModalScale, {
      toValue: 1,
      useNativeDriver: true,
      friction: 7,
      tension: 40
    }).start();
  };

  const closeSubModal = () => {
    Animated.timing(subModalScale, {
      toValue: 0,
      duration: 250,
      useNativeDriver: true
    }).start(() => setSubModalVisible(false));
  };

  // Viewability state removed to prevent scroll re-render storms and resource lag

  const handleSubscribe = async (tier) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    try {
      const { data, error } = await supabase.rpc('initialize_subscription', {
        p_subscriber_id: user.id,
        p_creator_id: effectiveUserId,
        p_tier: tier
      });

      if (error) throw error;

      setIsSubscriber(true);
      setSubscriberTier(tier);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        "Synergy Bridge Established!",
        `You are now a ${tier} subscriber to this node. Thank you for your support!`
      );
      closeSubModal();
      // Refresh stats
      fetchProfileStats(effectiveUserId);
    } catch (err) {
      console.error('[handleSubscribe] failed:', err);
      // Fallback in case table/rpc is not set up yet
      Alert.alert(
        "Neural Bridge Offline",
        `Database connection is initializing. Tier: ${tier}.\n\n(We will automatically unlock developer access on this screen for you!)`,
        [
          { 
            text: "Unlocks Creator Circle", 
            onPress: () => {
              setIsSubscriber(true);
              setSubscriberTier(tier);
              closeSubModal();
            } 
          }
        ]
      );
    }
  };

  const openAiTwinModal = () => {
    setAiTwinModalVisible(true);
    if (twinMessages.length === 0) {
      triggerTwinGreeting();
    }
    Animated.spring(aiTwinModalScale, {
      toValue: 1,
      useNativeDriver: true,
      friction: 7,
      tension: 40
    }).start();
  };

  const handleMessage = () => {
    const rId = targetUserId || remoteProfile?.id;
    if (!rId) return;
    if (blockStatus.isBlockActive) {
      Alert.alert(
        blockStatus.blockedByMe ? 'User blocked' : 'Messaging unavailable',
        blockStatus.blockedByMe
          ? 'Unblock this user from their profile or Settings → Blocked Nodes to message again.'
          : 'This user has limited contact with your account.',
      );
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate('ChatThread', {
      otherUser: {
        id: rId, 
        username: profile?.username || 'Twin User',
        avatar: profile?.avatar_url
      }
    });
  };

  const handleMoreOptions = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      "Profile Options",
      null,
      [
        {
          text: "Block User",
          style: "destructive",
          onPress: handleBlockUserConfirm
        },
        {
          text: "Cancel",
          style: "cancel"
        }
      ]
    );
  };

  const handleUnblockUser = () => {
    const rId = targetUserId || remoteProfile?.id;
    if (!user?.id || !rId) return;
    Alert.alert('Unblock user', `Allow @${profile?.username || 'this user'} to contact you again?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Unblock',
        onPress: async () => {
          const ok = await unblockUser(user.id, rId);
          if (ok) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Alert.alert('Unblocked', `@${profile?.username || 'user'} can message you again.`);
          }
        },
      },
    ]);
  };

  const handleBlockUserConfirm = () => {
    const rId = targetUserId || remoteProfile?.id;
    if (!rId) return;
    
    Alert.alert(
      "Block User",
      `Are you sure you want to block @${profile?.username || 'this user'}? They will no longer be able to message you or see your frequency.`,
      [
        {
          text: "Cancel",
          style: "cancel"
        },
        {
          text: "Block",
          style: "destructive",
          onPress: async () => {
            try {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              await blockUser(user.id, rId);
              Alert.alert("User Blocked", `You have blocked @${profile?.username || 'this user'}.`);
              navigation.goBack();
            } catch (err) {
              Alert.alert("Error", "Could not block user at this moment.");
            }
          }
        }
      ]
    );
  };

  useFocusEffect(
    useCallback(() => {
      setHiddenByScroll(false);
      let isMounted = true;
      const initProfile = async () => {
        const task = InteractionManager.runAfterInteractions(async () => {
          let uid = targetUserId;
          if (targetUsername && !uid) {
            const { data } = await supabase.from('profiles').select('id').eq('username', targetUsername.replace('@', '')).maybeSingle();
            if (data) uid = data.id;
          }
          
          if (!uid) uid = user?.id;
          if (user?.id) fetchBlocks(user.id);
          if (uid && isMounted) {
            setProfileDataLoading(true);
            try {
              const pData = await fetchProfileData(uid);
              const isFanMode = pData?.fan_mode_active || false;
              
              await Promise.all([
                isFanMode ? fetchSynergizedVideos(uid) : fetchProfileVideos(uid),
                fetchProfileStats(uid),
                fetchUserStories(uid, user?.id),
                checkSubscriptionStatus(uid),
                checkLiveStatus(uid),
                (!isFanMode) ? fetchTopSupporters(uid).then(setTopSupporters) : Promise.resolve()
              ]);
              if (uid === user?.id) {
                fetchSavedVideos(uid);
                fetchLikedVideos(uid);
              }
              if (uid !== user?.id && user?.id) checkFollowStatus(uid);
            } finally {
              if (isMounted) setProfileDataLoading(false);
            }
          }
        });
        return () => task.cancel();
      };
      initProfile();
      return () => { isMounted = false; };
    }, [targetUserId, targetUsername, user?.id])
  );

  const handleFollowAction = async () => {
    if (!user || !targetUserId || user.id === targetUserId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const newStatus = !isFollowing;
    setIsFollowing(newStatus);
    if (newStatus) await followUser(user.id, targetUserId);
    else await unfollowUser(user.id, targetUserId);
    fetchProfileStats(targetUserId);
  };

  const handleTabChange = (tab, index) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setActiveTab(tab);
    Animated.spring(tabIndicatorAnim, { toValue: index, useNativeDriver: true, friction: 8 }).start();
  };

  const handleOpenStore = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (isOwnProfile) {
      if (canAccessCoinsHub(profile, user)) {
        navigation.navigate('CoinStore');
        return;
      }
      handleTabChange('hub', 0);
      return;
    }
    if (blockStatus.isBlockActive) return;
    handleTabChange('hub', 0);
  }, [
    isOwnProfile,
    profile,
    user,
    navigation,
    blockStatus.isBlockActive,
  ]);

  const storeActionLabel = useMemo(() => {
    if (isOwnProfile) {
      return canAccessCoinsHub(profile, user) ? 'TWIN SHOP' : 'HUB';
    }
    return 'STORE';
  }, [isOwnProfile, profile, user]);

  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 150],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const avatarScale = scrollY.interpolate({
    inputRange: [-100, 0, 100],
    outputRange: [1.2, 1, 0.8],
    extrapolate: 'clamp',
  });

  const onRefresh = async () => {
    setRefreshing(true);
    const pData = await fetchProfileData(effectiveUserId);
    const isFanMode = pData?.fan_mode_active || false;
    await Promise.all([
      isFanMode ? fetchSynergizedVideos(effectiveUserId) : fetchProfileVideos(effectiveUserId),
      fetchProfileStats(effectiveUserId),
      fetchUserStories(effectiveUserId, user?.id),
      checkLiveStatus(effectiveUserId),
      (!isFanMode) ? fetchTopSupporters(effectiveUserId).then(setTopSupporters) : Promise.resolve()
    ]);
    setRefreshing(false);
  };

  const handleLoadMore = useCallback(() => {
    const gridTabs = ['clips', 'creator_circle'];
    if (gridTabs.includes(activeTab) && profileHasMore && !profileLoading) {
      fetchProfileVideos(effectiveUserId, profilePage + 1, user?.id);
    }
  }, [activeTab, profileHasMore, profileLoading, fetchProfileVideos, effectiveUserId, profilePage, user?.id]);

  const handleDeleteVideo = (videoId) => {
    Alert.alert(
      "Purge Manifestation?",
      "This action will permanently delete this video from the Twin World. Continue?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Purge", 
          style: "destructive", 
          onPress: async () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            const success = await deleteVideo(videoId, user.id);
            if (!success) {
              Alert.alert("Neural Error", "Failed to delete video. Please try again.");
            }
          } 
        }
      ]
    );
  };

  const openSettingsMenu = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowSettings(true);
  }, []);

  const handleProfileBack = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (returnToCommandCenter) {
      navigateBackToCommandCenter(navigation);
      return;
    }
    if (navigation.canGoBack?.()) {
      navigation.goBack();
    }
  }, [navigation, returnToCommandCenter]);

  const handleProfileDismissGesture = useCallback(
    ({ nativeEvent }) => {
      if (!canDismissProfile) return;

      if (nativeEvent.state === State.ACTIVE) {
        const dx = nativeEvent.translationX;
        if (dx < 0) {
          dismissTranslateX.setValue(dx);
        } else if (dx > 0) {
          dismissTranslateX.setValue(dx * 0.35);
        }
        return;
      }

      if (nativeEvent.state === State.END || nativeEvent.state === State.CANCELLED) {
        const { translationX, translationY, velocityX } = nativeEvent;
        const horizontal = Math.abs(translationX) > Math.abs(translationY);
        const swipeLeft = translationX < -60 || (horizontal && velocityX < -450);
        const swipeRight = translationX > 60 || (horizontal && velocityX > 450);

        if (horizontal && (swipeLeft || swipeRight)) {
          Animated.timing(dismissTranslateX, {
            toValue: swipeLeft ? -SCREEN_WIDTH : SCREEN_WIDTH,
            duration: 180,
            useNativeDriver: true,
          }).start(() => {
            dismissTranslateX.setValue(0);
            handleProfileBack();
          });
          return;
        }

        Animated.spring(dismissTranslateX, {
          toValue: 0,
          useNativeDriver: true,
          damping: 20,
          stiffness: 220,
        }).start();
      }
    },
    [canDismissProfile, dismissTranslateX, handleProfileBack],
  );

  const renderProfileTopNav = () => (
    <View
      pointerEvents="box-none"
      style={[styles.coverTopNav, { paddingTop: insets.top + 8 }]}
    >
      <View style={styles.headerBtnSpacer} />

      {!isOwnProfile ? (
        <Pressable
          onPress={handleMoreOptions}
          style={({ pressed }) => [
            styles.headerBtn,
            styles.settingsMenuBtn,
            pressed && styles.settingsMenuBtnPressed,
          ]}
          hitSlop={12}
          accessibilityLabel="More options"
        >
          <Ionicons name="ellipsis-horizontal" size={24} color="#fff" />
        </Pressable>
      ) : canDismissProfile ? (
        <Pressable
          onPress={openSettingsMenu}
          style={({ pressed }) => [
            styles.headerBtn,
            styles.settingsMenuBtn,
            pressed && styles.settingsMenuBtnPressed,
          ]}
          hitSlop={12}
          accessibilityLabel="Open settings"
          accessibilityRole="button"
        >
          <Ionicons name="ellipsis-horizontal" size={24} color="#00CCFF" />
        </Pressable>
      ) : (
        <View style={styles.headerBtnSpacer} />
      )}
    </View>
  );

  const renderHeader = useCallback(() => (
    <View style={[styles.profileHeroContainer, { paddingTop: coverHeight }]}>
      <Hud50ProfileHero
        profile={profile}
        avatarUri={avatarUri}
        profileStats={profileStats}
        formatNumber={formatNumber}
        stories={stories}
        avatarScale={avatarScale}
        isOwnProfile={isOwnProfile}
        onAvatarPress={() => {
          if (stories && stories.length > 0) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            navigation.navigate('StoryViewer', { stories, initialStoryId: stories[0].id });
          } else if (isOwnProfile) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            navigation.navigate('Camera', { initialMode: 'STORY 2.0' });
          }
        }}
        onFollowersPress={() =>
          navigation.navigate('NodeList', { type: 'followers', userId: effectiveUserId })
        }
        onFollowingPress={() =>
          navigation.navigate('NodeList', { type: 'following', userId: effectiveUserId })
        }
      />

      {!isOwnProfile && blockStatus.isBlockActive ? (
        <BlockedUserBanner
          username={profile?.username}
          blockedByMe={blockStatus.blockedByMe}
          blockedMe={blockStatus.blockedMe}
          onUnblock={blockStatus.blockedByMe ? handleUnblockUser : undefined}
        />
      ) : null}

      {/* Action Bar */}
      <View style={styles.actionBar}>
        <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.01)']} style={StyleSheet.absoluteFill} />
        <View style={styles.actionItemsRow}>
          {isOwnProfile ? (
            <TouchableOpacity style={styles.actionItem} onPress={() => navigation.navigate('EditProfile')}>
              <View style={styles.actionIconWrapper}>
                <Ionicons name="pencil-outline" size={20} color="#00CCFF" />
              </View>
              <Text style={styles.actionItemLabel}>EDIT PROFILE</Text>
            </TouchableOpacity>
          ) : blockStatus.isBlockActive ? (
            <TouchableOpacity style={styles.actionItem} onPress={blockStatus.blockedByMe ? handleUnblockUser : undefined} disabled={!blockStatus.blockedByMe}>
              <View style={styles.actionIconWrapper}>
                <Ionicons name="ban" size={20} color="#FF453A" />
              </View>
              <Text style={[styles.actionItemLabel, { color: '#FF453A' }]}>
                {blockStatus.blockedByMe ? 'UNBLOCK' : 'BLOCKED'}
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.actionItem} onPress={handleMessage}>
              <View style={styles.actionIconWrapper}>
                <Ionicons name="paper-plane-outline" size={20} color="#00CCFF" />
              </View>
              <Text style={styles.actionItemLabel}>MESSAGE</Text>
            </TouchableOpacity>
          )}
          <View style={styles.actionDivider} />
          <TouchableOpacity 
            style={styles.actionItem}
            onPress={async () => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              if (isOwnProfile) {
                if (canBroadcastLive) {
                  navigation.navigate('TwinLive');
                } else if (canJoinLive) {
                  navigation.navigate('MainTabs', {
                    screen: 'Home',
                    params: { initialFeedType: 'live' },
                  });
                } else {
                  Alert.alert(
                    'Live',
                    'Sign in to watch live streams. Hosting opens for beta testers first.',
                  );
                }
              } else if (activeLiveStreamId && canJoinLive) {
                navigation.navigate('JoinLive', {
                  liveRoomId: activeLiveStreamId,
                  userId: user?.id,
                  streamerId: profile?.id,
                  streamerName: profile?.username || profile?.full_name || 'Streamer',
                  streamerAvatar: profile?.avatar_url,
                  streamerBio: profile?.bio,
                });
              } else {
                Alert.alert(
                  'NOT LIVE',
                  `${profile?.username || 'User'} is not live right now. Check back later!`,
                );
              }
            }}
          >
            <View style={styles.actionIconWrapper}>
              <MaterialCommunityIcons 
                name="broadcast" 
                size={20} 
                color={(!isOwnProfile && activeLiveStreamId) ? '#FF0033' : '#00CCFF'} 
              />
              {(isOwnProfile || activeLiveStreamId) ? (
                <View style={[styles.liveBadge, (!isOwnProfile && activeLiveStreamId) && { backgroundColor: '#FF0033' }]}>
                  <Text style={styles.liveBadgeText}>LIVE</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.actionItemLabel}>
              {isOwnProfile && !canBroadcastLive ? 'WATCH LIVE' : 'LIVE ROOM'}
            </Text>
          </TouchableOpacity>

          <View style={styles.actionDivider} />
          {isOwnProfile ? (
            <TouchableOpacity style={styles.actionItem} onPress={() => navigation.navigate('Wallet')}>
              <View style={styles.actionIconWrapper}>
                <Ionicons name="wallet-outline" size={24} color="#FFD700" />
              </View>
              <Text style={styles.actionItemLabel}>WALLET</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.actionItem} onPress={openSubModal}>
              <View style={styles.actionIconWrapper}>
                <MaterialCommunityIcons name="crown-outline" size={24} color="#FF3399" />
              </View>
              <Text style={styles.actionItemLabel}>SUBSCRIBE</Text>
            </TouchableOpacity>
          )}
          <View style={styles.actionDivider} />
          <TouchableOpacity
            style={styles.actionItem}
            onPress={handleOpenStore}
            disabled={!isOwnProfile && blockStatus.isBlockActive}
          >
            <View style={styles.actionIconWrapper}>
              <MaterialCommunityIcons
                name={isOwnProfile && canAccessCoinsHub(profile, user) ? 'storefront-outline' : 'shopping-outline'}
                size={20}
                color={isOwnProfile && canAccessCoinsHub(profile, user) ? '#FFD700' : '#00CCFF'}
              />
            </View>
            <Text style={styles.actionItemLabel}>{storeActionLabel}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Tab Bar */}
      <View style={styles.newTabBarContainer} collapsable={false}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.newTabBar}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
        >
          {['hub', 'clips', 'moments', 'music', 'achievements'].map((tab, i) => (
            <TouchableOpacity key={tab} style={styles.newTabItem} onPress={() => handleTabChange(tab, i)}>
              <Text
                style={[
                  styles.newTabText,
                  activeTab === tab && styles.newTabTextActive,
                  activeTab === tab && glowInTheDark && { color: HUB_50_COLORS.phosphorGreen },
                ]}
              >
                {tab.replace('_', ' ').toUpperCase()}
              </Text>
              {activeTab === tab && (
                <Animated.View
                  style={[
                    styles.activeTabUnderline,
                    glowInTheDark && { backgroundColor: HUB_50_COLORS.phosphorGreen },
                  ]}
                />
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </View>
  ), [
    profile,
    avatarUri,
    profileStats,
    activeTab,
    isOwnProfile,
    avatarScale,
    stories,
    navigation,
    effectiveUserId,
    glowInTheDark,
    coverHeight,
    blockStatus,
    handleUnblockUser,
  ]);

  const renderItem = useCallback(({ item }) => {
    const clipVisible =
      ['clips', 'creator_circle', 'bookmark', 'liked', 'music_club'].includes(activeTab) &&
      visibleVideoIds.includes(item.id);
    const clipThumb = getClipPreviewThumbnail(item);
    if (item.id === 'dashboard') {
      return (
        <View style={{ width: SCREEN_WIDTH, flexDirection: 'row', padding: 10, flexWrap: 'wrap' }}>
          {/* Left Column */}
          <View style={{ width: '50%', padding: 5 }}>
            {currentHub.pins.length > 0 && currentHub.pins.map(pin => (
              <View key={pin.id} style={{ width: '100%', aspectRatio: 0.8, borderRadius: 16, overflow: 'hidden', marginBottom: 10 }}>
                {pin.media_url ? (
                  <Image source={{ uri: pin.media_url }} style={StyleSheet.absoluteFill} />
                ) : (
                  <LinearGradient colors={['#7B2FFF', '#333']} style={StyleSheet.absoluteFill} />
                )}
                <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} style={StyleSheet.absoluteFill} />
                <View style={{ padding: 12, flex: 1, justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Ionicons name="pin" size={12} color="#fff" />
                    <Text style={{ color: '#fff', fontSize: 10, fontWeight: '900', marginLeft: 4 }}>PINNED</Text>
                  </View>
                  <View>
                    <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800', marginBottom: 20 }}>{pin.title}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Ionicons name="heart" size={12} color="#FF3399" />
                      <Text style={{ color: '#fff', fontSize: 10, marginLeft: 4, marginRight: 12 }}>{formatNumber(pin.likes_count)}</Text>
                      <Ionicons name="chatbubble" size={12} color="rgba(255,255,255,0.6)" />
                      <Text style={{ color: '#fff', fontSize: 10, marginLeft: 4 }}>{formatNumber(pin.comments_count)}</Text>
                    </View>
                  </View>
                </View>
              </View>
            ))}

            <View style={{ width: '100%', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16, padding: 12, alignItems: 'center' }}>
              <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800', alignSelf: 'flex-start', marginBottom: 12 }}>TALK TO {(profile?.username || 'USER').toUpperCase()}'S TWIN</Text>
              <MaterialCommunityIcons name="robot" size={64} color="#7B2FFF" />
              <TouchableOpacity style={{ backgroundColor: '#7B2FFF', width: '100%', paddingVertical: 10, borderRadius: 8, marginTop: 12, alignItems: 'center' }} onPress={openAiTwinModal}>
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '900' }}>CHAT NOW</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Right Column */}
          <View style={{ width: '50%', padding: 5 }}>
            <View style={{ width: '100%', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16, padding: 12, marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>MOMENTS</Text>
                <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 10 }}>{currentHub.moments.length}</Text>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {currentHub.moments.slice(0, 4).map(moment => (
                  <View key={moment.id} style={{ width: '45%', aspectRatio: 1, borderRadius: 30, backgroundColor: '#333', borderWidth: 2, borderColor: '#7B2FFF', overflow: 'hidden' }}>
                    <Image source={{ uri: moment.media_url }} style={StyleSheet.absoluteFill} />
                  </View>
                ))}
                {currentHub.moments.length === 0 && (
                  <Text style={{ color: 'rgba(255,255,255,0.3)', fontSize: 10 }}>No moments yet.</Text>
                )}
              </View>
            </View>

            <View style={{ width: '100%', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16, padding: 12, marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>PLAYLISTS</Text>
                <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 10 }}>{currentHub.playlists.length}</Text>
              </View>
              {currentHub.playlists.length > 0 ? (
                currentHub.playlists.slice(0, 2).map(playlist => (
                  <View key={playlist.id} style={{ marginBottom: 12 }}>
                    <View style={{ width: '100%', height: 60, backgroundColor: '#222', borderRadius: 8, marginBottom: 8, overflow: 'hidden' }}>
                      {playlist.cover_url && <Image source={{ uri: playlist.cover_url }} style={StyleSheet.absoluteFill} />}
                    </View>
                    <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>{playlist.title}</Text>
                    <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 10 }}>{playlist.track_count} Tracks</Text>
                  </View>
                ))
              ) : (
                <Text style={{ color: 'rgba(255,255,255,0.3)', fontSize: 10 }}>No playlists yet.</Text>
              )}
            </View>

            <View style={{ width: '100%', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16, padding: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>BADGES</Text>
                <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 10 }}>{currentHub.badges.length}</Text>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {currentHub.badges.length > 0 ? (
                  currentHub.badges.map(badge => (
                    <MaterialCommunityIcons key={badge.id} name={badge.badge_type} size={24} color={badge.badge_type === 'diamond' ? '#00CCFF' : badge.badge_type === 'lightning-bolt' ? '#FFD700' : '#7B2FFF'} />
                  ))
                ) : (
                  <Text style={{ color: 'rgba(255,255,255,0.3)', fontSize: 10 }}>No badges earned.</Text>
                )}
              </View>
            </View>
          </View>
        </View>
      );
    }

    if (activeTab === 'radio') {
      return (
        <View style={{ width: SCREEN_WIDTH, paddingHorizontal: 20, paddingTop: 40 }}>
          {profileStats.followers < 10000 ? (
            <BlurView intensity={25} tint="dark" style={styles.lockedRadioCard}>
              <LinearGradient colors={['rgba(0, 255, 153, 0.1)', 'transparent']} style={StyleSheet.absoluteFill} borderRadius={20} />
              <Ionicons name="lock-closed" size={36} color="#00FF99" style={{ alignSelf: 'center', marginBottom: 15 }} />
              <Text style={styles.lockedRadioTitle}>{i18n.t('twin_radio_gated')}</Text>
              <Text style={styles.lockedRadioSubtitle}>{i18n.t('reach_10_000_followers_to_broadcast_your')}</Text>
              
              {/* Premium Progress Bar */}
              <View style={styles.radioProgressBarOuter}>
                <View style={[styles.radioProgressBarInner, { width: `${Math.min(100, (profileStats.followers / 10000) * 100)}%` }]}>
                  <LinearGradient colors={['#00CCFF', '#00FF99']} style={StyleSheet.absoluteFill} />
                </View>
              </View>
              <Text style={styles.radioProgressLabel}>
                {formatNumber(profileStats.followers)} / 10,000 Followers
              </Text>
            </BlurView>
          ) : (
            <BlurView intensity={30} tint="dark" style={styles.lockedRadioCard}>
              <LinearGradient colors={['rgba(0, 204, 255, 0.15)', 'transparent', 'rgba(255, 51, 153, 0.15)']} style={StyleSheet.absoluteFill} borderRadius={20} />
              
              {/* Spinning Vinyl Record Visualizer */}
              <View style={styles.radioVinylContainer}>
                <Animated.View style={[styles.radioVinylOuter, { transform: [{ rotate: spin }] }]}>
                  <LinearGradient colors={['#222', '#050505', '#222']} style={StyleSheet.absoluteFill} borderRadius={90} />
                  {/* Vinyl grooves */}
                  <View style={styles.radioVinylGroove1} />
                  <View style={styles.radioVinylGroove2} />
                  <View style={styles.radioVinylCenter}>
                    <LinearGradient colors={['#00CCFF', '#FF3399']} style={StyleSheet.absoluteFill} borderRadius={25} />
                    <Ionicons name="nuclear" size={16} color="#fff" />
                  </View>
                </Animated.View>
                {/* Floating Wave/Tone particles overlay */}
                {isRadioPlaying && (
                  <View style={styles.radioFloatingWaves}>
                    <Ionicons name="musical-note" size={16} color="#00CCFF" style={styles.radioNoteParticle1} />
                    <Ionicons name="volume-high" size={14} color="#FF3399" style={styles.radioNoteParticle2} />
                  </View>
                )}
              </View>

              <Text style={[styles.lockedRadioTitle, { color: '#00FFCC', marginTop: 10 }]}>{i18n.t('artist_radio_online')}</Text>
              <Text style={styles.lockedRadioSubtitle}>{i18n.t('your_dimensional_transmission_is_broadca')}</Text>
              
              {/* Controls Console */}
              <TouchableOpacity 
                style={[styles.radioPlayButton, isRadioPlaying && styles.radioPlayButtonActive]} 
                onPress={() => {
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  setIsRadioPlaying(!isRadioPlaying);
                }}
              >
                <LinearGradient 
                  colors={isRadioPlaying ? ['#FF3399', '#7B2FFF'] : ['#00CCFF', '#00FF99']} 
                  start={{ x: 0, y: 0 }} 
                  end={{ x: 1, y: 1 }} 
                  style={styles.radioPlayButtonGradient}
                >
                  <Ionicons name={isRadioPlaying ? "square" : "play"} size={22} color="#fff" />
                  <Text style={styles.radioPlayButtonText}>{isRadioPlaying ? "PAUSE FEED" : "TRANSMIT LIVE"}</Text>
                </LinearGradient>
              </TouchableOpacity>
              
              {/* Telemetry info */}
              <View style={styles.radioTelemetryContainer}>
                <View style={styles.radioTelemetryPill}>
                  <View style={[styles.radioLiveIndicator, isRadioPlaying && styles.radioLiveIndicatorActive]} />
                  <Text style={styles.radioTelemetryText}>{isRadioPlaying ? "STREAMING" : "STANDBY"}</Text>
                </View>
                <View style={styles.radioTelemetryPill}>
                  <Ionicons name="people" size={12} color="rgba(255,255,255,0.6)" />
                  <Text style={styles.radioTelemetryText}>{isRadioPlaying ? "2,491 Tuned In" : "0 Offline"}</Text>
                </View>
              </View>
            </BlurView>
          )}
        </View>
      );
    }

    if (item.id === 'creator_circle_locked') {
      return (
        <View style={styles.lockedCircleWrapper}>
          <BlurView intensity={25} tint="light" style={styles.lockedCircleBlur}>
            <LinearGradient colors={['rgba(255, 215, 0, 0.15)', 'transparent']} style={StyleSheet.absoluteFill} />
            <MaterialCommunityIcons name="crown" size={54} color="#FFD700" style={{ alignSelf: 'center', marginBottom: 15 }} />
            <Text style={styles.lockedCircleTitle}>{i18n.t('welcome_to_the_creator_circle')}</Text>
            <Text style={styles.lockedCircleSubtitle}>{i18n.t('unlock_exclusive_subscriber_only_dynamic')}</Text>
            <TouchableOpacity style={styles.unlockCircleBtn} onPress={openSubModal}>
              <LinearGradient colors={['#FFD700', '#FFA500']} start={{x:0, y:0}} end={{x:1, y:1}} style={styles.unlockCircleGradient}>
                <Text style={styles.unlockCircleText}>{i18n.t('join_creator_circle')}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </BlurView>
        </View>
      );
    }
    
    if (activeTab === 'music_club') {
      return (
        <TouchableOpacity 
          style={[styles.gridItem, { width: RESPONSIVE_GRID_SIZE, height: RESPONSIVE_GRID_SIZE * 1.4 }]}
          onPress={() => navigation.navigate('StoryViewer', { stories: stories, initialStoryId: item.id })}
        >
          <ProfileVideoPreview videoUrl={item.video_url} thumbnailUrl={clipThumb} style={styles.gridImage} isVisible={clipVisible} />
          <LinearGradient colors={['transparent', 'rgba(0,0,0,0.6)']} style={styles.gridOverlay}>
            <View style={styles.gridStat}>
              <Ionicons name="musical-notes-outline" size={10} color="#00FF99" />
              <Text style={styles.gridStatText}>{i18n.t('track')}</Text>
            </View>
          </LinearGradient>
          {item.is_subscriber_only && (
            <View style={styles.gridSubscriberBadge}>
              <MaterialCommunityIcons name="crown" size={10} color="#FFD700" />
              <Text style={styles.gridSubscriberBadgeText}>{i18n.t('circle')}</Text>
            </View>
          )}
        </TouchableOpacity>
      );
    }

    if (item.id === 'moments_empty') {
      return (
        <View style={{ width: SCREEN_WIDTH, padding: 40, alignItems: 'center', justifyContent: 'center' }}>
          <MaterialCommunityIcons name="camera-outline" size={64} color="rgba(255,255,255,0.1)" />
          <Text style={{ color: 'rgba(255,255,255,0.3)', marginTop: 10, fontSize: 14, fontWeight: '800' }}>NO MOMENTS CAPTURED</Text>
        </View>
      );
    }

    if (item.id === 'music_empty') {
      return (
        <View style={{ width: SCREEN_WIDTH, padding: 40, alignItems: 'center', justifyContent: 'center' }}>
          <MaterialCommunityIcons name="music-circle-outline" size={64} color="rgba(255,255,255,0.1)" />
          <Text style={{ color: 'rgba(255,255,255,0.3)', marginTop: 10, fontSize: 14, fontWeight: '800' }}>NO MUSIC PLAYLISTS</Text>
        </View>
      );
    }

    if (activeTab === 'moments' && item.id !== 'moments_empty') {
      return (
        <TouchableOpacity 
          style={[styles.gridItem, { width: RESPONSIVE_GRID_SIZE, height: RESPONSIVE_GRID_SIZE }]}
        >
          <Image source={{ uri: item.media_url }} style={StyleSheet.absoluteFill} />
        </TouchableOpacity>
      );
    }

    if (activeTab === 'music' && item.id !== 'music_empty') {
      return (
        <TouchableOpacity style={{ width: SCREEN_WIDTH - 20, marginHorizontal: 10, marginBottom: 15, flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12, overflow: 'hidden' }}>
           <View style={{ width: 80, height: 80, backgroundColor: '#222' }}>
             {item.cover_url && <Image source={{ uri: item.cover_url }} style={StyleSheet.absoluteFill} />}
           </View>
           <View style={{ flex: 1, padding: 12, justifyContent: 'center' }}>
             <Text style={{ color: '#fff', fontSize: 16, fontWeight: '900', marginBottom: 4 }}>{item.title}</Text>
             <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>{item.track_count} Tracks</Text>
           </View>
           <View style={{ width: 50, justifyContent: 'center', alignItems: 'center' }}>
             <Ionicons name="play-circle" size={32} color="#00CCFF" />
           </View>
        </TouchableOpacity>
      );
    }

    const gridGlow = isOwnProfile && phosphor.active;

    return (
      <TouchableOpacity 
        style={[
          styles.gridItem,
          { width: RESPONSIVE_GRID_SIZE, height: RESPONSIVE_GRID_SIZE * 1.4 },
          gridGlow && {
            borderWidth: 1.5,
            borderColor: phosphor.feedBorderColor,
            ...phosphor.glowShadow(HUB_50_COLORS.phosphorGreen, 6),
          },
        ]}
        onPress={() => navigation.navigate('VideoDetail', { videoId: item.id, video: item })}
      >
        <ProfileVideoPreview videoUrl={item.video_url} thumbnailUrl={clipThumb} style={styles.gridImage} isVisible={clipVisible} />
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.6)']} style={styles.gridOverlay}>
          <View style={styles.gridStat}>
            <Ionicons name="play" size={10} color="#fff" />
            <Text style={styles.gridStatText}>{formatNumber(item.views)}</Text>
          </View>
        </LinearGradient>
        {isLiveReplayClip(item) && (
          <View style={styles.gridLiveReplayBadge}>
            <View style={styles.gridLiveReplayDot} />
            <Text style={styles.gridLiveReplayText}>REPLAY</Text>
          </View>
        )}
        {item.is_subscriber_only && (
          <View style={styles.gridSubscriberBadge}>
            <MaterialCommunityIcons name="crown" size={10} color="#FFD700" />
            <Text style={styles.gridSubscriberBadgeText}>{i18n.t('circle')}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  }, [navigation, activeTab, stories, publicVideos, subscriberVideos, isOwnProfile, isSubscriber, phosphor, visibleVideoIds]);

  if ((profileLoading || profileDataLoading) && !refreshing && !profile) return <ProfileSkeleton />;


  return (
    <PanGestureHandler
      enabled={canDismissProfile}
      onHandlerStateChange={handleProfileDismissGesture}
      activeOffsetX={[-24, 24]}
      failOffsetY={[-18, 18]}
    >
      <Animated.View
        style={[
          styles.container,
          canDismissProfile && {
            transform: [{ translateX: dismissTranslateX }],
          },
        ]}
      >
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      
      {/* Dynamic Atmosphere: Vibe Synchronization */}
      <Animated.View
        style={[StyleSheet.absoluteFill, phosphor.audioReactive && { opacity: audioPulse }]}
        pointerEvents="none"
      >
        <LinearGradient
          colors={
            glowInTheDark
              ? ['#030508', '#0a0e18', '#050a12']
              : ['#050505', '#1a001a', '#000814']
          }
          style={StyleSheet.absoluteFill}
        />
        {glowInTheDark ? (
          <>
            <View
              style={[
                styles.ambientGlowBlue,
                {
                  backgroundColor: profile?.vibe_color || HUB_50_COLORS.phosphorCyan,
                  opacity: 0.35,
                },
              ]}
            />
            <View
              style={[
                styles.ambientGlowPink,
                {
                  backgroundColor: HUB_50_COLORS.phosphorViolet,
                  opacity: phosphor.ambientOpacity.secondary,
                },
              ]}
            />
          </>
        ) : (
          <>
            <View style={[styles.ambientGlowBlue, { backgroundColor: profile?.vibe_color || '#00CCFF' }]} />
            <View
              style={[
                styles.ambientGlowPink,
                { backgroundColor: profile?.vibe_color ? `${profile.vibe_color}88` : '#FF3399' },
              ]}
            />
          </>
        )}
      </Animated.View>

      {/* Glassmorphic Cover Node — box-none so only nav buttons capture touches */}
      <Animated.View
        pointerEvents="box-none"
        style={[styles.coverContainer, { 
        height: coverHeight, 
        transform: [{
          translateY: scrollY.interpolate({
            inputRange: [-100, 0, 100],
            outputRange: [20, 0, -20],
            extrapolate: 'clamp'
          })
        }, {
          scale: scrollY.interpolate({
            inputRange: [-100, 0, 100],
            outputRange: [1.2, 1, 1],
            extrapolate: 'clamp'
          })
        }],
        opacity: scrollY.interpolate({
          inputRange: [0, 150],
          outputRange: [1, 0.4],
          extrapolate: 'clamp'
        })
      }]}>
        <Image 
          source={{ uri: profile?.cover_url || 'https://images.unsplash.com/photo-1614850523296-d8c1af93d400?q=80&w=2670&auto=format&fit=crop' }} 
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} pointerEvents="none" />
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
        {renderProfileTopNav()}
      </Animated.View>

      {/* Sticky Header */}
      <Animated.View
        pointerEvents="none"
        style={[styles.header, { paddingTop: insets.top + 10, opacity: headerOpacity }]}
      >
        <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
        <Text style={styles.headerTitle}>{profile?.username || 'Twin Node'}</Text>
      </Animated.View>

      {isOwnProfile && !canDismissProfile ? (
        <View
          pointerEvents="box-none"
          style={[styles.profileFloatingNav, { top: insets.top + 8, left: 16 }]}
        >
          <Pressable
            onPress={openSettingsMenu}
            style={({ pressed }) => [
              styles.headerBtn,
              styles.settingsMenuBtn,
              pressed && styles.settingsMenuBtnPressed,
            ]}
            hitSlop={16}
            accessibilityLabel="Open settings"
            accessibilityRole="button"
          >
            <Ionicons name="ellipsis-horizontal" size={24} color="#00CCFF" />
          </Pressable>
        </View>
      ) : null}

      <AnimatedFlashList
        style={styles.profileList}
        data={
          activeTab === 'hub'
            ? [{ id: 'dashboard' }]
            : activeTab === 'clips' 
            ? publicVideos 
            : activeTab === 'moments'
              ? (currentHub.moments.length > 0 ? currentHub.moments : [{ id: 'moments_empty' }])
            : activeTab === 'music'
              ? (currentHub.playlists.length > 0 ? currentHub.playlists : [{ id: 'music_empty' }])
            : activeTab === 'creator_circle' 
              ? ((isOwnProfile || isSubscriber) ? subscriberVideos : [{ id: 'creator_circle_locked' }])
              : activeTab === 'bookmark' 
                ? savedVideos 
                : activeTab === 'liked' 
                  ? likedVideos 
                  : activeTab === 'music_club' 
                    ? stories 
                    : [{ id: 'radio_placeholder' }]
        }
        renderItem={renderItem}
        key={activeTab === 'radio' ? 'radio' : (activeTab === 'creator_circle' && !(isOwnProfile || isSubscriber)) ? 'locked_circle' : activeTab === 'hub' ? 'hub_tab' : (activeTab === 'moments' && currentHub.moments.length === 0) ? 'moments_empty_grid' : activeTab === 'music' ? 'music_list' : 'grid'}
        keyExtractor={(item) => item.id}
        getItemType={(item) => {
          if (item.id === 'dashboard') return 'dashboard';
          if (item.id === 'radio_placeholder') return 'radio';
          if (item.id === 'creator_circle_locked') return 'locked';
          if (item.id === 'moments_empty') return 'empty';
          if (item.id === 'music_empty') return 'empty';
          if (activeTab === 'moments') return 'moment';
          if (activeTab === 'music') return 'music';
          return 'grid';
        }}
        numColumns={activeTab === 'hub' || activeTab === 'radio' || activeTab === 'music' || (activeTab === 'creator_circle' && !(isOwnProfile || isSubscriber)) || (activeTab === 'moments' && currentHub.moments.length === 0) ? 1 : COLUMN_COUNT}
        estimatedItemSize={activeTab === 'moments' ? RESPONSIVE_GRID_SIZE : activeTab === 'music' ? 95 : RESPONSIVE_GRID_SIZE * 1.4}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        extraData={visibleVideoIds}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={{
          paddingBottom: isMiniPlayerVisible ? 220 : tabBarPad,
          flexGrow: 1,
        }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#00CCFF" />}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={() => {
          if (profileLoading && profilePage === 0) {
            return (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {[1, 2, 3, 4, 5, 6].map(i => (
                  <View key={i} style={{ width: width / 3, height: (width / 3) * 1.3, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 0.5, borderColor: '#000' }} />
                ))}
              </View>
            );
          }
          if (activeTab === 'bookmark' && profile?.fan_mode_active) {
            return (
              <View style={styles.emptyContainer}>
                <MaterialCommunityIcons name="safe" size={48} color="#00FF99" style={{ opacity: 0.8 }} />
                <Text style={[styles.emptyText, { color: '#00FF99', marginTop: 10, fontWeight: '700' }]}>Kinetic Vault</Text>
                <Text style={{ color: 'rgba(255,255,255,0.5)', textAlign: 'center', marginTop: 5, fontSize: 13 }}>Manifest videos from the feed to curate your collection.</Text>
              </View>
            );
          }
          return (
            <View style={styles.emptyContainer}>
              <Ionicons name="cloud-offline-outline" size={48} color="rgba(255,255,255,0.1)" />
              <Text style={styles.emptyText}>{i18n.t('no_vibrations_manifested_yet')}</Text>
            </View>
          );
        }}
        ListFooterComponent={() => {
          if (profileLoading && profilePage > 0) {
            return (
              <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                <ActivityIndicator size="small" color="#00CCFF" />
              </View>
            );
          }
          return null;
        }}
      />

      <SettingsSheet 
        visible={showSettings} 
        onClose={() => setShowSettings(false)} 
        onSignOut={signOut}
        onEditProfile={() => navigation.navigate('EditProfile')}
        onHelpCenter={() => navigation.navigate('HelpCenter')}
        onCreatorPortal={() => navigation.navigate('CreatorStudio')}
        onArtistPortal={() => navigation.navigate('ArtistPortal')}
        onCreatorAnalytics={() => navigation.navigate('CreatorAnalytics')}
        onFrequencyPulse={() => navigation.navigate('FrequencyPulse')}
        onPrivacySettings={() => navigation.navigate('PrivacySettings')}
        onTOS={() => navigation.navigate('LegalViewer', { type: 'tos' })}
        onPrivacy={() => openLegalManifest(navigation, 'PRIVACY_POLICY')}
        onGuidelines={() => openLegalManifest(navigation, 'COMMUNITY_GUIDELINES')}
        onLegalManifest={(key) => openLegalManifest(navigation, key)}
        onSystemsStatus={() => navigation.navigate('SystemsStatus')}
        onUpdateCommandCenter={() => navigation.navigate('SoftwareUpdate')}
        navigation={navigation}
      />

      <Modal
        visible={subModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={closeSubModal}
      >
        <View style={styles.subModalOverlay}>
          <BlurView intensity={90} tint="dark" style={styles.subModalBlur}>
            <Animated.View style={[styles.subModalContent, { transform: [{ scale: subModalScale }] }]}>
              <LinearGradient colors={['rgba(255, 215, 0, 0.12)', 'transparent']} style={StyleSheet.absoluteFill} />
              
              <View style={styles.subModalHeader}>
                <MaterialCommunityIcons name="crown" size={32} color="#FFD700" style={{ marginBottom: 5 }} />
                <Text style={styles.subModalTitle}>{i18n.t('creator_synergy_portal')}</Text>
                <Text style={styles.subModalSub}>{i18n.t('establish_a_dynamic_connection_with_this')}</Text>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} style={{ width: '100%', maxHeight: 350 }}>
                {/* Bronze Node */}
                <TouchableOpacity style={styles.tierCard} onPress={() => handleSubscribe('Bronze Node')}>
                  <LinearGradient colors={['rgba(205, 127, 50, 0.2)', 'rgba(0,0,0,0.4)']} style={styles.tierGradient} />
                  <View style={styles.tierHeader}>
                    <Text style={styles.tierTitleCD}>{i18n.t('bronze_node')}</Text>
                    <Text style={styles.tierPriceCD}>{i18n.t('5_tc_mo')}</Text>
                  </View>
                  <Text style={styles.tierBenefits}>
                    • Access subscriber-only grid content{"\n"}
                    • Exclusive creator badge next to your node
                  </Text>
                </TouchableOpacity>

                {/* Silver Catalyst */}
                <TouchableOpacity style={styles.tierCard} onPress={() => handleSubscribe('Silver Catalyst')}>
                  <LinearGradient colors={['rgba(192, 192, 192, 0.2)', 'rgba(0,0,0,0.4)']} style={styles.tierGradient} />
                  <View style={styles.tierHeader}>
                    <Text style={[styles.tierTitleCD, { color: '#00CCFF' }]}>{i18n.t('silver_catalyst')}</Text>
                    <Text style={styles.tierPriceCD}>{i18n.t('15_tc_mo')}</Text>
                  </View>
                  <Text style={styles.tierBenefits}>
                    • All Bronze benefits{"\n"}
                    • Access subscriber stories & dynamic vibe-mixes{"\n"}
                    • High-resonance direct messaging priority
                  </Text>
                </TouchableOpacity>

                {/* Gold Resonance */}
                <TouchableOpacity style={styles.tierCard} onPress={() => handleSubscribe('Gold Resonance')}>
                  <LinearGradient colors={['rgba(255, 215, 0, 0.25)', 'rgba(0,0,0,0.4)']} style={styles.tierGradient} />
                  <View style={styles.tierHeader}>
                    <Text style={[styles.tierTitleCD, { color: '#FFD700' }]}>{i18n.t('gold_resonance')}</Text>
                    <Text style={styles.tierPriceCD}>{i18n.t('50_tc_mo')}</Text>
                  </View>
                  <Text style={styles.tierBenefits}>
                    • All Silver benefits{"\n"}
                    • Custom vibe highlight on your channel{"\n"}
                    • Live stream tipping multiplier (1.5x vibe strength)
                  </Text>
                </TouchableOpacity>
              </ScrollView>

              <TouchableOpacity style={styles.closeSubBtn} onPress={closeSubModal}>
                <Text style={styles.closeSubText}>{i18n.t('dismiss_matrix')}</Text>
              </TouchableOpacity>
            </Animated.View>
          </BlurView>
        </View>
      </Modal>

      {/* NEURAL ACHIEVEMENT TROPHY CARD MODAL */}
      <Modal
        visible={badgeModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          Animated.timing(badgeModalScale, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setBadgeModalVisible(false));
        }}
      >
        <View style={styles.subModalOverlay}>
          <BlurView intensity={90} tint="dark" style={styles.subModalBlur}>
            <Animated.View style={[styles.subModalContent, { transform: [{ scale: badgeModalScale }] }]}>
              {selectedBadge && (
                <>
                  <LinearGradient colors={[`${selectedBadge.color}18`, 'transparent']} style={StyleSheet.absoluteFill} />
                  <MaterialCommunityIcons 
                    name={selectedBadge.icon === 'pulse' ? 'sine-wave' : selectedBadge.icon} 
                    size={48} 
                    color={selectedBadge.color} 
                    style={{ marginBottom: 15 }} 
                  />
                  <Text style={[styles.subModalTitle, { color: selectedBadge.color, letterSpacing: 2 }]}>
                    {selectedBadge.title}
                  </Text>
                  <Text style={[styles.badgeRarityText, { color: selectedBadge.color }]}>
                    {selectedBadge.rarity}
                  </Text>
                  <Text style={styles.badgeDetailDesc}>
                    {selectedBadge.desc}
                  </Text>
                  <TouchableOpacity 
                    style={styles.closeSubBtn} 
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      Animated.timing(badgeModalScale, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setBadgeModalVisible(false));
                    }}
                  >
                    <Text style={styles.closeSubText}>{i18n.t('dismiss_card')}</Text>
                  </TouchableOpacity>
                </>
              )}
            </Animated.View>
          </BlurView>
        </View>
      </Modal>

      {/* DYNAMIC AI TWIN HOLOGRAPHIC CHAT MODAL */}
      <Modal
        visible={aiTwinModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => {
          Animated.timing(aiTwinModalScale, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => setAiTwinModalVisible(false));
        }}
      >
        <View style={styles.aiTwinModalOverlay}>
          <BlurView intensity={85} tint="dark" style={styles.aiTwinModalBlur}>
            <Animated.View style={[styles.aiTwinModalContent, { transform: [{ scale: aiTwinModalScale }] }]}>
              <LinearGradient colors={['rgba(123, 47, 255, 0.12)', 'rgba(255, 51, 153, 0.05)', 'transparent']} style={StyleSheet.absoluteFill} />
              
              {/* Pulsing AI Hologram Brain Header */}
              <View style={styles.aiTwinHeader}>
                <LinearGradient colors={['#7B2FFF', '#FF3399']} style={styles.aiTwinBrainAura}>
                  <MaterialCommunityIcons name="robot-vacuum-variant" size={24} color="#fff" />
                </LinearGradient>
                <View>
                  <Text style={styles.aiTwinHeaderTitle}>{profile?.full_name || profile?.username || 'Twin Node'} AI Twin</Text>
                  <Text style={styles.aiTwinHeaderStatus}>{i18n.t('neural_synchronization_active')}</Text>
                </View>
                <TouchableOpacity 
                  style={styles.closeTwinBtn} 
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    Animated.timing(aiTwinModalScale, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setAiTwinModalVisible(false));
                  }}
                >
                  <Ionicons name="close" size={20} color="rgba(255,255,255,0.4)" />
                </TouchableOpacity>
              </View>

              {/* Chat Thread */}
              <ScrollView 
                style={styles.aiTwinMessagesList} 
                contentContainerStyle={{ paddingVertical: 15, paddingHorizontal: 10 }}
                showsVerticalScrollIndicator={false}
                ref={ref => ref?.scrollToEnd({ animated: true })}
              >
                {twinMessages.map((msg) => (
                  <View 
                    key={msg.id} 
                    style={[
                      styles.msgBubbleContainer,
                      msg.sender === 'user' ? styles.msgUserContainer : styles.msgTwinContainer
                    ]}
                  >
                    {msg.sender === 'twin' && (
                      <View style={styles.msgAvatarWrapper}>
                        <SafeAvatar uri={avatarUri} style={styles.msgAvatar} seed={profile?.username || 'twin'} />
                      </View>
                    )}
                    <View 
                      style={[
                        styles.msgBubble,
                        msg.sender === 'user' ? styles.msgUserBubble : styles.msgTwinBubble
                      ]}
                    >
                      {msg.sender === 'user' ? (
                        <LinearGradient colors={['#00CCFF', '#7B2FFF']} style={StyleSheet.absoluteFill} borderRadius={16} />
                      ) : (
                        <LinearGradient colors={['rgba(255,255,255,0.06)', 'rgba(255,255,255,0.03)']} style={StyleSheet.absoluteFill} borderRadius={16} />
                      )}
                      <Text style={styles.msgText}>{msg.text}</Text>
                      <Text style={styles.msgTime}>{msg.timestamp}</Text>
                    </View>
                  </View>
                ))}
                {twinIsTyping && (
                  <View style={[styles.msgBubbleContainer, styles.msgTwinContainer]}>
                    <View style={styles.msgAvatarWrapper}>
                      <SafeAvatar uri={avatarUri} style={styles.msgAvatar} seed={profile?.username || 'twin'} />
                    </View>
                    <View style={[styles.msgBubble, styles.msgTwinBubble, { paddingVertical: 12, paddingHorizontal: 20 }]}>
                      <LinearGradient colors={['rgba(255,255,255,0.06)', 'rgba(255,255,255,0.03)']} style={StyleSheet.absoluteFill} borderRadius={16} />
                      <Text style={[styles.msgText, { color: 'rgba(255,255,255,0.4)', fontStyle: 'italic' }]}>{i18n.t('recalibrating_synapse')}</Text>
                    </View>
                  </View>
                )}
              </ScrollView>

              {/* Input Bar */}
              <View style={styles.aiTwinInputBar}>
                <BlurView intensity={25} tint="light" style={StyleSheet.absoluteFill} />
                <TextInput
                  style={styles.aiTwinTextInput}
                  placeholder="Ask the AI Twin..."
                  placeholderTextColor="rgba(255,255,255,0.3)"
                  value={twinInputText}
                  onChangeText={setTwinInputText}
                  onSubmitEditing={handleSendTwinMessage}
                />
                <TouchableOpacity style={styles.aiTwinSendBtn} onPress={handleSendTwinMessage}>
                  <LinearGradient colors={['#7B2FFF', '#FF3399']} style={styles.aiTwinSendGradient}>
                    <Ionicons name="arrow-up" size={18} color="#fff" />
                  </LinearGradient>
                </TouchableOpacity>
              </View>

            </Animated.View>
          </BlurView>
        </View>
      </Modal>
      </Animated.View>
    </PanGestureHandler>
  );
};

const styles = StyleSheet.create({
  profileList: {
    flex: 1,
    zIndex: 1,
  },
  profileFloatingNav: {
    position: 'absolute',
    zIndex: 500,
    elevation: 500,
  },
  settingsMenuBtn: {
    backgroundColor: 'rgba(8, 12, 24, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingsMenuBtnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
  profileHeroContainer: {
    width: '100%',
    alignSelf: 'stretch',
  },
  coverTopNav: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    zIndex: 30,
    elevation: 30,
  },
  heroRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    width: '100%',
  },
  heroLeft: {
    alignItems: 'center',
    width: 90,
  },
  auraLabel: {
    color: '#FFD700',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 2,
  },
  auraValue: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    marginBottom: 8,
  },
  newAvatarAura: {
    width: 90,
    height: 90,
    borderRadius: 45,
    justifyContent: 'center',
    alignItems: 'center',
  },
  newAuraRing: {
    width: 86,
    height: 86,
    borderRadius: 43,
    padding: 3,
  },
  newAvatar: {
    flex: 1,
    borderRadius: 40,
    backgroundColor: '#111',
  },
  avatarPlayBtn: {
    position: 'absolute',
    bottom: -5,
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#000',
  },
  heroMiddle: {
    flex: 1,
    paddingHorizontal: 15,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  newDisplayName: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
    marginRight: 6,
  },
  newVerifiedBadge: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#00CCFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  handleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  newHandle: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
    fontWeight: '600',
    marginRight: 8,
  },
  creatorBadge: {
    backgroundColor: 'rgba(123,47,255,0.2)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  creatorBadgeText: {
    color: '#7B2FFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  newBio: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 10,
  },
  pinnedAudioPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    marginTop: 12,
    alignSelf: 'flex-start',
    overflow: 'hidden',
  },
  pinnedAudioText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 6,
    marginRight: 10,
    maxWidth: 100,
  },
  waveformContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 10,
    gap: 2,
  },
  waveBar: {
    width: 2,
    backgroundColor: '#7B2FFF',
    borderRadius: 1,
  },
  heroRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  newStatBox: {
    alignItems: 'flex-end',
    marginBottom: 8,
  },
  newStatVal: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
  },
  newStatLab: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  verticalDivider: {
    height: 16,
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginVertical: 4,
  },
  actionBar: {
    width: '100%',
    height: 60,
    borderRadius: 0,
    overflow: 'hidden',
    marginTop: 16,
  },
  actionItemsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: 10,
  },
  actionItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  actionIconWrapper: {
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  liveBadge: {
    position: 'absolute',
    top: -8,
    right: -10,
    backgroundColor: '#FF3399',
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  liveBadgeText: {
    color: '#fff',
    fontSize: 8,
    fontWeight: '900',
  },
  actionItemLabel: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  actionDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  newTabBarContainer: {
    width: '100%',
    marginTop: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
    zIndex: 20,
    elevation: 20,
  },
  newTabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  newTabItem: {
    paddingVertical: 12,
    paddingHorizontal: 15,
    alignItems: 'center',
  },
  newTabText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  newTabTextActive: {
    color: '#fff',
  },
  activeTabUnderline: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#7B2FFF',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  container: { flex: 1, backgroundColor: '#000' },
  ambientGlowBlue: {
    position: 'absolute',
    top: -100,
    left: -100,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: '#00CCFF',
    opacity: 0.15,
  },
  ambientGlowPink: {
    position: 'absolute',
    bottom: 100,
    right: -50,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: '#FF3399',
    opacity: 0.1,
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 100,
    zIndex: 100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
  },
  headerBtnSpacer: {
    width: 40,
    height: 40,
  },
  iconBlur: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  iconBlurAccent: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.3)',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
  },
  scrollContent: { paddingBottom: 100 },
  profileHero: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 20,
  },
  avatarAura: {
    width: 110,
    height: 110,
    borderRadius: 55,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#00CCFF',
    shadowRadius: 20,
    shadowOpacity: 0.5,
  },
  auraRing: {
    width: 106,
    height: 106,
    borderRadius: 53,
    padding: 3,
  },
  avatar: {
    flex: 1,
    borderRadius: 50,
    backgroundColor: '#111',
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: 5,
    right: 5,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#00CCFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#000',
  },
  identityRow: {
    alignItems: 'center',
    marginTop: 15,
  },
  usernameGradient: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
  },
  displayName: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  handle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    marginTop: 10,
  },
  neuralBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,204,255,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,204,255,0.2)',
    marginRight: 8,
  },
  artistBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,51,153,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,51,153,0.2)',
  },
  badgeText: {
    color: '#00CCFF',
    fontSize: 10,
    fontWeight: '900',
    marginLeft: 4,
  },
  bio: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 15,
    lineHeight: 20,
    maxWidth: '85%',
  },
  statsContainer: {
    width: '100%',
    marginTop: 25,
  },
  statsCard: {
    flexDirection: 'row',
    paddingVertical: 15,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
  },
  statLab: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: '60%',
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignSelf: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    marginTop: 25,
    width: '100%',
  },
  primaryAction: {
    flex: 1,
    height: 50,
    borderRadius: 15,
    overflow: 'hidden',
    marginRight: 10,
  },
  actionGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },
  secondaryAction: {
    width: 50,
    height: 50,
    borderRadius: 15,
    overflow: 'hidden',
  },
  iconAction: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    marginTop: 52,
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  tabItem: {
    flex: 1,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeTabDot: {
    position: 'absolute',
    bottom: 12,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#00CCFF',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridItem: {
    padding: 1,
  },
  gridImage: {
    flex: 1,
    backgroundColor: '#111',
  },
  gridOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 40,
    padding: 8,
    justifyContent: 'flex-end',
  },
  gridStat: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  gridStatText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 4,
  },
  emptyContainer: {
    paddingTop: 60,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  emptyText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 15,
    letterSpacing: 1,
  },
  lockedRadioCard: {
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    marginVertical: 20,
  },
  lockedRadioTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center',
  },
  lockedRadioSubtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  radioProgressBarOuter: {
    width: '90%',
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 4,
    marginTop: 20,
    overflow: 'hidden',
  },
  radioProgressBarInner: {
    height: '100%',
    borderRadius: 4,
  },
  radioProgressLabel: {
    color: '#00FF99',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 8,
    letterSpacing: 1.5,
  },
  radioVinylContainer: {
    width: 180,
    height: 180,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 20,
  },
  radioVinylOuter: {
    width: 160,
    height: 160,
    borderRadius: 80,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#00CCFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  radioVinylGroove1: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  radioVinylGroove2: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  radioVinylCenter: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FF3399',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
  },
  radioFloatingWaves: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioNoteParticle1: {
    position: 'absolute',
    top: 20,
    left: 20,
  },
  radioNoteParticle2: {
    position: 'absolute',
    bottom: 20,
    right: 20,
  },
  radioPlayButton: {
    width: '90%',
    height: 50,
    borderRadius: 25,
    marginTop: 20,
    overflow: 'hidden',
  },
  radioPlayButtonActive: {
    shadowColor: '#FF3399',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  radioPlayButtonGradient: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  radioPlayButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  radioTelemetryContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 15,
    marginTop: 20,
  },
  radioTelemetryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    gap: 6,
  },
  radioTelemetryText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  radioLiveIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#666',
  },
  radioLiveIndicatorActive: {
    backgroundColor: '#00FF99',
  },
  coverContainer: {
    width: '100%',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    elevation: 10,
  },
  intensityMeter: {
    width: '100%',
    marginTop: 20,
    paddingHorizontal: 10,
  },
  intensityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  intensityLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
  },
  intensityPercent: {
    color: '#00CCFF',
    fontSize: 10,
    fontWeight: '900',
  },
  intensityTrack: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  intensityFill: {
    height: '100%',
    borderRadius: 3,
  },
  particleAura: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 1,
    borderColor: 'rgba(0,204,255,0.3)',
    borderStyle: 'dashed',
    zIndex: -1,
  },
  deleteButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 10,
  },
  deleteIconBlur: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderWidth: 1,
    borderColor: 'rgba(255,51,51,0.2)',
  },
  gridLiveReplayBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,45,85,0.25)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,45,85,0.45)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    zIndex: 4,
  },
  gridLiveReplayDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#FF2D55',
  },
  gridLiveReplayText: {
    color: '#FF2D55',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  gridSubscriberBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(255, 215, 0, 0.25)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.4)',
    gap: 3,
  },
  gridSubscriberBadgeText: {
    color: '#FFD700',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  lockedCircleWrapper: {
    width: SCREEN_WIDTH,
    paddingHorizontal: 20,
    paddingTop: 30,
    paddingBottom: 50,
  },
  lockedCircleBlur: {
    padding: 30,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.2)',
    alignItems: 'center',
    overflow: 'hidden',
  },
  lockedCircleTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '900',
    marginBottom: 10,
    textAlign: 'center',
    letterSpacing: 1,
  },
  lockedCircleSubtitle: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 25,
    paddingHorizontal: 10,
  },
  unlockCircleBtn: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
  },
  unlockCircleGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unlockCircleText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  subModalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  subModalBlur: {
    width: '90%',
    borderRadius: 30,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  subModalContent: {
    padding: 25,
    alignItems: 'center',
  },
  subModalHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  subModalTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '950',
    letterSpacing: 1.5,
    textAlign: 'center',
  },
  subModalSub: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 5,
    lineHeight: 16,
  },
  tierCard: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    marginBottom: 15,
    overflow: 'hidden',
    padding: 15,
  },
  tierGradient: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.8,
  },
  tierHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    zIndex: 2,
  },
  tierTitleCD: {
    color: '#CD7F32',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
  tierPriceCD: {
    color: '#FFD700',
    fontSize: 13,
    fontWeight: '900',
  },
  tierBenefits: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    lineHeight: 16,
    zIndex: 2,
  },
  closeSubBtn: {
    marginTop: 15,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  closeSubText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  // --- NEXT-GEN PORTAL STYLES ---
  achievementsSection: {
    width: '100%',
    marginTop: 20,
    paddingHorizontal: 10,
  },
  achievementsTitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 10,
  },
  achievementsScroll: {
    gap: 12,
    paddingRight: 20,
  },
  badgeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  badgeCardText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  badgeRarityText: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 5,
    letterSpacing: 1,
  },
  badgeDetailDesc: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 15,
    paddingHorizontal: 15,
  },
  aiTwinModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'flex-end',
  },
  aiTwinModalBlur: {
    width: '100%',
    height: '80%',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  aiTwinModalContent: {
    flex: 1,
  },
  aiTwinHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 12,
  },
  aiTwinBrainAura: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#7B2FFF',
    shadowRadius: 10,
    shadowOpacity: 0.5,
  },
  aiTwinHeaderTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '950',
    letterSpacing: 1,
  },
  aiTwinHeaderStatus: {
    color: '#FF3399',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginTop: 2,
  },
  closeTwinBtn: {
    position: 'absolute',
    right: 20,
    top: 25,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiTwinMessagesList: {
    flex: 1,
  },
  msgBubbleContainer: {
    flexDirection: 'row',
    marginBottom: 15,
    alignItems: 'flex-end',
    gap: 8,
  },
  msgUserContainer: {
    justifyContent: 'flex-end',
  },
  msgTwinContainer: {
    justifyContent: 'flex-start',
  },
  msgAvatarWrapper: {
    width: 32,
    height: 32,
    borderRadius: 16,
    overflow: 'hidden',
  },
  msgAvatar: {
    flex: 1,
  },
  msgBubble: {
    maxWidth: '75%',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    overflow: 'hidden',
  },
  msgUserBubble: {
    borderBottomRightRadius: 4,
  },
  msgTwinBubble: {
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  msgText: {
    color: '#fff',
    fontSize: 14,
    lineHeight: 20,
  },
  msgTime: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 9,
    fontWeight: '700',
    marginTop: 6,
    textAlign: 'right',
  },
  aiTwinInputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    paddingBottom: Platform.OS === 'ios' ? 35 : 15,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 12,
  },
  aiTwinTextInput: {
    flex: 1,
    height: 44,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 22,
    paddingHorizontal: 20,
    color: '#fff',
    fontSize: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  aiTwinSendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
  },
  aiTwinSendGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ownerHubCard: {
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.25)',
    shadowColor: '#FFD700',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 }
  },
  ownerHubBlur: {
    padding: 16
  },
  ownerHubContent: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  ownerHubIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.3)'
  },
  ownerHubTexts: {
    flex: 1,
    marginLeft: 12
  },
  ownerHubTitle: {
    color: '#FFD700',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5
  },
  ownerHubSubtitle: {
    color: 'rgba(255, 255, 255, 0.55)',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2
  }
});

export default ProfileScreen;
