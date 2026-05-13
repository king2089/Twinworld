import React, { useCallback, useRef, useState, useEffect } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, StyleSheet, Image, TouchableOpacity, ScrollView, Animated, StatusBar, RefreshControl, useWindowDimensions, Alert } from 'react-native';
import notificationService from '../services/notificationService';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import { useVideoStore } from '../store/useVideoStore';
import { useAuthStore } from '../store/useAuthStore';
import { supabase } from '../utils/supabase';
import SettingsSheet from '../components/SettingsSheet';
import { useTheme } from '../hooks/useTheme';
import { LinearGradient } from 'expo-linear-gradient';
import ProfileVideoPreview from '../components/ProfileVideoPreview';
import ProfileSkeleton from '../components/ProfileSkeleton';
import NeuralMenuIcon from '../components/NeuralMenuIcon';

const ProfileScreen = ({ navigation, route }) => {
  const { width, height } = useWindowDimensions();
  const IS_FOLDABLE = width > 500;
  const COLUMN_COUNT = IS_FOLDABLE ? 4 : 3;
  const RESPONSIVE_GRID_SIZE = width / COLUMN_COUNT;

  const formatNumber = (num) => {
    if (!num) return '0';
    if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return num.toString();
  };

  console.log('--- Neural Profile Initialization ---');
  const targetUserId = route.params?.userId;
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, signOut, profile: authProfile } = useAuthStore();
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
    fetchSavedVideos
  } = useVideoStore();
  
  const [remoteProfile, setRemoteProfile] = useState(null);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [activeTab, setActiveTab] = useState('grid');
  const [showSettings, setShowSettings] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [savedVideos, setSavedVideos] = useState([]);
  
  const isOwnProfile = !targetUserId || targetUserId === user?.id;
  const effectiveUserId = targetUserId || user?.id;
  const profile = isOwnProfile ? authProfile : remoteProfile;

  const isValidAvatar = profile?.avatar_url && typeof profile.avatar_url === 'string' && profile.avatar_url !== 'null' && profile.avatar_url.trim() !== '';
  const avatarUri = isValidAvatar 
    ? (profile.avatar_url.includes('?') 
        ? `${profile.avatar_url.split('?')[0]}?t=${profile.updated_at ? new Date(profile.updated_at).getTime() : Date.now()}` 
        : `${profile.avatar_url}?t=${profile.updated_at ? new Date(profile.updated_at).getTime() : Date.now()}`)
    : 'https://picsum.photos/200';

  console.log(`--- PROFILE HUB MANIFEST [${isOwnProfile ? 'OWN' : 'REMOTE'}] ---`);
  console.log(`- Manifest URI: ${avatarUri}`);

  console.log(`--- Identity State Audit [${isOwnProfile ? 'OWN' : 'REMOTE'}] ---`);
  console.log(`- Auth Profile Avatar: ${authProfile?.avatar_url}`);
  console.log(`- Remote Profile Avatar: ${remoteProfile?.avatar_url}`);
  console.log(`- Resolved Avatar URI: ${avatarUri}`);

  // High-Fidelity Animation Refs
  const tabIndicatorAnim = useRef(new Animated.Value(0)).current;
  const scrollY = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      if (effectiveUserId && isMounted) {
        fetchProfileData(effectiveUserId);
        fetchProfileVideos(effectiveUserId);
        fetchProfileStats(effectiveUserId);
        fetchUserStories(effectiveUserId, user?.id);
        if (isOwnProfile) {
          fetchSavedVideos(effectiveUserId).then(setSavedVideos);
        }
        if (!isOwnProfile && user?.id) checkFollowStatus();
      }
      return () => { isMounted = false; };
    }, [effectiveUserId, isOwnProfile, user?.id, authProfile])
  );

  useEffect(() => {
    if (route.params?.openSettings) {
      setShowSettings(true);
      // Clear the param so it doesn't reopen on every focus
      navigation.setParams({ openSettings: undefined });
    }
  }, [route.params?.openSettings]);

  const checkFollowStatus = async () => {
    if (!user?.id || !targetUserId) return;
    try {
      const { data } = await supabase
        .from('follows')
        .select('*')
        .eq('follower_id', user.id)
        .eq('following_id', targetUserId)
        .maybeSingle();
      
      setIsFollowing(!!data);
    } catch (err) {
      setIsFollowing(false);
    }
  };

  const fetchProfileData = async (uid) => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();
    
    if (data) setRemoteProfile(data);
  };

  const handleFollowAction = async () => {
    if (!user || !targetUserId || user.id === targetUserId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    if (isFollowing) {
      // Optimistic update
      setIsFollowing(false);
      useVideoStore.setState(prev => ({
         profileStats: { ...prev.profileStats, followers: Math.max((prev.profileStats.followers || 1) - 1, 0) }
      }));

      const success = await unfollowUser(user.id, targetUserId);
      if (!success) {
         // Revert on failure
         setIsFollowing(true);
         useVideoStore.setState(prev => ({
           profileStats: { ...prev.profileStats, followers: (prev.profileStats.followers || 0) + 1 }
         }));
      }
      // Silently fetch real data
      fetchProfileStats(targetUserId); 
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // Optimistic update
      setIsFollowing(true);
      useVideoStore.setState(prev => ({
         profileStats: { ...prev.profileStats, followers: (prev.profileStats.followers || 0) + 1 }
      }));

      const success = await followUser(user.id, targetUserId);
      if (!success) {
         // Revert on failure
         setIsFollowing(false);
         useVideoStore.setState(prev => ({
           profileStats: { ...prev.profileStats, followers: Math.max((prev.profileStats.followers || 1) - 1, 0) }
         }));
      }
      // Silently fetch real data
      fetchProfileStats(targetUserId);
    }
  };

  const handleMessage = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate('ChatThread', { 
      otherUser: {
        id: targetUserId, 
        username: profile?.username || 'Twin User',
        avatar: profile?.avatar_url
      }
    });
  };

  const handleSignOut = async () => {
    setShowSettings(false);
    await signOut();
  };

  const handleTabChange = (tab, index) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveTab(tab);
    Animated.spring(tabIndicatorAnim, {
      toValue: index,
      useNativeDriver: true,
      friction: 8,
      tension: 60
    }).start();
  };

  const tabWidth = width / 5;
  const indicatorPadding = 8;
  const translateX_v2 = tabIndicatorAnim.interpolate({
    inputRange: [0, 1, 2, 3, 4],
    outputRange: [indicatorPadding, tabWidth + indicatorPadding, tabWidth * 2 + indicatorPadding, tabWidth * 3 + indicatorPadding, tabWidth * 4 + indicatorPadding],
  });

  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 100],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const onRefresh = async () => {
    setRefreshing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const promises = [
      fetchProfileData(effectiveUserId),
      fetchProfileVideos(effectiveUserId),
      fetchProfileStats(effectiveUserId),
      fetchUserStories(effectiveUserId, user?.id)
    ];
    if (isOwnProfile) {
      promises.push(fetchSavedVideos(effectiveUserId).then(setSavedVideos));
    }
    await Promise.all(promises);
    setRefreshing(false);
  };

  if (profileLoading && !refreshing && !profile) {
    return <ProfileSkeleton />;
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar hidden={true} />
      
      {/* Sticky Header */}
      <Animated.View style={[
        styles.header, 
        { 
          paddingTop: insets.top,
          backgroundColor: colors.background,
          opacity: headerOpacity,
          zIndex: 10,
          borderBottomWidth: 0.5,
          borderBottomColor: colors.border,
        }
      ]}>
        {!isOwnProfile ? (
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerIconButton}>
            <Ionicons name="chevron-back" size={28} color={colors.textPrimary} />
          </TouchableOpacity>
        ) : (
          <View style={styles.headerIconButton} />
        )}
        <View style={styles.headerUsernameContainer}>
          <Text style={[styles.headerUsername, { color: colors.textPrimary }]}>
            {profile?.username || 'Twin User'}
          </Text>
          {(profile?.verified || profile?.artist_verified) && (
            <View style={[styles.verifiedBadgeMini, { backgroundColor: profile?.artist_verified ? '#00FF99' : colors.primary }]}>
              <Ionicons name="checkmark" size={8} color={profile?.artist_verified ? '#000' : '#fff'} />
            </View>
          )}
          {profile?.incognito_mode && (
            <View style={styles.stealthBadgeMiniProfile}>
              <Ionicons name="eye-off" size={8} color="#FF3399" />
              <Text style={styles.stealthBadgeTextProfile}>STEALTH</Text>
            </View>
          )}
        </View>
        {isOwnProfile && !showSettings ? (
          <TouchableOpacity onPress={() => setShowSettings(true)} style={styles.headerIconButton}>
            <BlurView intensity={20} tint="dark" style={styles.headerIconBlur}>
              <NeuralMenuIcon size={24} color={colors.textPrimary} />
            </BlurView>
          </TouchableOpacity>
        ) : (
          <View style={styles.headerIconButton} />
        )}


      </Animated.View>

      {/* Floating Header */}
      <View style={[styles.floatingHeader, { paddingTop: insets.top }]}>
        {!isOwnProfile ? (
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.floatingIconButton}>
            <BlurView intensity={20} tint="dark" style={styles.iconBlur}>
              <Ionicons name="chevron-back" size={28} color="#fff" />
            </BlurView>
          </TouchableOpacity>
        ) : (
          <View style={styles.floatingIconButton} />
        )}
        
        {isOwnProfile && !showSettings && (
          <TouchableOpacity onPress={() => setShowSettings(true)} style={styles.floatingIconButton}>
            <BlurView intensity={20} tint="dark" style={styles.iconBlur}>
              <NeuralMenuIcon size={24} color="#fff" />
            </BlurView>
          </TouchableOpacity>
        )}


      </View>

      <Animated.ScrollView 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false }
        )}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh} 
            tintColor={colors.primary}
          />
        }
      >
        {/* Profile Info */}
        <View style={styles.profileInfoV2}>
          <View style={[styles.spatialAuraContainer, { width: width }]}>
            <View style={[styles.auraBlue, { backgroundColor: '#00CCFF' }]} />
            <View style={[styles.auraPink, { backgroundColor: '#FF3399', opacity: 0.15 }]} />
            {!!profile?.incognito_mode && (
              <View style={styles.stealthAuraPulse} />
            )}
          </View>




          <TouchableOpacity 
            style={styles.avatarContainerV2}
            onPress={() => {
              if (stories.length > 0) {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                navigation.navigate('StoryViewer', { stories: stories, initialStoryId: stories[0].id });
              }
            }}
          >
            {stories.length > 0 && (
              <LinearGradient
                colors={stories.every(s => s.is_seen) ? ['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.05)'] : [profile?.vibe_color || colors.primary, (profile?.vibe_color || colors.accent) + 'CC']}
                style={styles.avatarStoryRing}
              />
            )}
            <Image 
              source={{ uri: avatarUri }} 
              style={[styles.avatarV2, { zIndex: 10 }]} 
              onError={(e) => console.error('Avatar Load Error:', e.nativeEvent.error)}
            />
            {(profile?.verified || profile?.artist_verified) && (
              <View style={[styles.verifiedBadgeV2, { backgroundColor: profile?.artist_verified ? '#00FF99' : colors.primary }]}>
                <Ionicons name="checkmark" size={10} color={profile?.artist_verified ? '#000' : '#fff'} />
              </View>
            )}
          </TouchableOpacity>

          <Text style={[styles.displayName, { color: colors.textPrimary }]}>
            {profile?.full_name || profile?.username || 'Twin User'}
          </Text>
          <View style={styles.usernameRow}>

            <Text style={[styles.username, { color: colors.textSecondary }]}>
              @{profile?.username || 'user'}
            </Text>
            {!!profile?.is_artist && (
              <View style={styles.artistBadge}>
                <Ionicons name="musical-notes" size={10} color="#00FF99" />
                <Text style={styles.artistBadgeText}>{(profile?.artist_account_type || profile?.artist_type || 'ARTIST').toUpperCase()}</Text>
              </View>
            )}
            {!!profile?.is_creator && (
              <View style={[styles.artistBadge, { backgroundColor: 'rgba(0, 204, 255, 0.1)', borderColor: '#00CCFF' }]}>
                <Ionicons name="videocam" size={10} color="#00CCFF" />
                <Text style={[styles.artistBadgeText, { color: '#00CCFF' }]}>{(profile?.creator_account_type || profile?.creator_type || 'CREATOR').toUpperCase()}</Text>
              </View>
            )}
          </View>
          
          <BlurView intensity={25} tint="dark" style={[styles.statsGlassCardV2, { width: width - 30 }]}>
          <View style={styles.statsRowV2}>
            
            <TouchableOpacity 
              style={styles.statItemV2}
              onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
            >
              <View style={styles.statIconContainer}>
                <Ionicons name="person-add-outline" size={14} color="#00FF99" />
              </View>
              <View style={styles.statTextContainer}>
                <Text style={[styles.statNumberV2, { color: colors.textPrimary }]}>{formatNumber(profileStats.following)}</Text>
                <Text style={[styles.statLabelV2, { color: colors.textSecondary }]}>Following</Text>
              </View>
            </TouchableOpacity>

            <View style={styles.statVerticalDivider} />

            <TouchableOpacity 
              style={styles.statItemV2}
              onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
            >
              <View style={styles.statIconContainer}>
                <Ionicons name="people-outline" size={14} color={colors.primary} />
              </View>
              <View style={styles.statTextContainer}>
                <Text style={[styles.statNumberV2, { color: colors.textPrimary }]}>{formatNumber(profileStats.followers)}</Text>
                <Text style={[styles.statLabelV2, { color: colors.textSecondary }]}>Followers</Text>
              </View>
            </TouchableOpacity>

            <View style={styles.statVerticalDivider} />

            <TouchableOpacity 
              style={styles.statItemV2}
              onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
            >
              <View style={styles.statIconContainer}>
                <Ionicons name="heart-outline" size={14} color={colors.accent} />
              </View>
              <View style={styles.statTextContainer}>
                <Text style={[styles.statNumberV2, { color: colors.textPrimary }]}>{formatNumber(profileStats.likes)}</Text>
                <Text style={[styles.statLabelV2, { color: colors.textSecondary }]}>Likes</Text>
              </View>
            </TouchableOpacity>

            <View style={styles.statVerticalDivider} />

            <TouchableOpacity 
              style={styles.statItemV2}
              onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
            >
              <View style={styles.statIconContainer}>
                <Ionicons name="eye-outline" size={14} color="#00CCFF" />
              </View>
              <View style={styles.statTextContainer}>
                <Text style={[styles.statNumberV2, { color: colors.textPrimary }]}>{formatNumber(profileStats.views)}</Text>
                <Text style={[styles.statLabelV2, { color: colors.textSecondary }]}>Views</Text>
              </View>
            </TouchableOpacity>
          </View>
        </BlurView>

        <View style={[styles.actionButtonsV2, { width: width - 20 }]}>
          {isOwnProfile ? (
            <TouchableOpacity 
              style={styles.editButtonV2}
              onPress={() => navigation.navigate('EditProfile')}
            >
              <LinearGradient 
                colors={[colors.primary + '33', colors.accent + '33']} 
                start={{x: 0, y: 0}} 
                end={{x: 1, y: 1}}
                style={styles.gradientButton}
              >
                <Text style={[styles.editButtonText, { color: colors.textPrimary }]}>Edit identity</Text>
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity 
              style={styles.editButtonV2}
              onPress={handleFollowAction}
            >
              <LinearGradient 
                colors={isFollowing ? (isDark ? ['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.05)'] : ['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.03)']) : [colors.primary, colors.accent]}
                start={{x: 0, y: 0}} 
                end={{x: 1, y: 1}}
                style={styles.gradientButton}
              >
                <Text style={[styles.editButtonText, { color: isFollowing ? colors.textPrimary : '#000', fontWeight: '800' }]}>
                  {isFollowing ? 'Following' : 'Follow'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
          
          {!isOwnProfile && (
            <TouchableOpacity 
              style={styles.shareBtnV2}
              onPress={handleMessage}
            >
              <BlurView intensity={20} tint={isDark ? "dark" : "light"} style={styles.iconBlurV2}>
                <Ionicons name="chatbubble-ellipses" size={22} color={isFollowing ? colors.primary : colors.textPrimary} />
              </BlurView>
            </TouchableOpacity>
          )}
        </View>

          <Text style={[styles.bio, { color: colors.textPrimary }]}>{profile?.bio || 'Living in the Twin World 🌌'}</Text>
          {profile?.is_artist && profile?.artist_bio ? (
            <Text style={[styles.bio, { color: colors.textSecondary, marginTop: 4, fontStyle: 'italic', fontSize: 13 }]}>
              "{profile.artist_bio}"
            </Text>
          ) : null}

          {/* Neural Bridge (Social Links) */}
          {(profile?.website || profile?.spotify_id) && (
            <View style={styles.neuralBridgeContainer}>
              {profile?.website && (
                <TouchableOpacity 
                  style={styles.bridgeLink}
                  onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
                >
                  <BlurView intensity={20} tint="light" style={styles.bridgeBlur}>
                    <Ionicons name="link-outline" size={14} color={colors.primary} />
                    <Text style={[styles.bridgeText, { color: colors.textPrimary }]} numberOfLines={1}>
                      {profile.website.replace(/^https?:\/\//, '')}
                    </Text>
                  </BlurView>
                </TouchableOpacity>
              )}
              {profile?.spotify_id && (
                <TouchableOpacity 
                  style={styles.bridgeLink}
                  onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
                >
                  <BlurView intensity={20} tint="light" style={[styles.bridgeBlur, { borderColor: 'rgba(29, 185, 84, 0.3)' }]}>
                    <Ionicons name="musical-notes-outline" size={14} color="#1DB954" />
                    <Text style={[styles.bridgeText, { color: colors.textPrimary }]}>SPOTIFY SYNCED</Text>
                  </BlurView>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>


        {/* Tabs V3: Glassmorphic Pills */}
        <View style={styles.tabContainerV3}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabScrollContentV3}>
            <TouchableOpacity 
              style={[styles.tabPillV3, activeTab === 'grid' && { backgroundColor: colors.primary + '22', borderColor: colors.primary + '55' }]} 
              onPress={() => handleTabChange('grid', 0)}
            >
              <Ionicons name="grid" size={18} color={activeTab === 'grid' ? colors.primary : colors.textMuted} />
              {activeTab === 'grid' && <Text style={[styles.tabTextV3, { color: colors.primary }]}>Grid</Text>}
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.tabPillV3, activeTab === 'stories' && { backgroundColor: colors.accent + '22', borderColor: colors.accent + '55' }]} 
              onPress={() => handleTabChange('stories', 1)}
            >
              <Ionicons name="aperture" size={18} color={activeTab === 'stories' ? colors.accent : colors.textMuted} />
              {activeTab === 'stories' && <Text style={[styles.tabTextV3, { color: colors.accent }]}>Stories</Text>}
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.tabPillV3, activeTab === 'private' && { backgroundColor: '#FFD70022', borderColor: '#FFD70055' }]} 
              onPress={() => handleTabChange('private', 2)}
            >
              <Ionicons name="lock-closed" size={18} color={activeTab === 'private' ? '#FFD700' : colors.textMuted} />
              {activeTab === 'private' && <Text style={[styles.tabTextV3, { color: '#FFD700' }]}>Private</Text>}
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.tabPillV3, activeTab === 'bookmark' && { backgroundColor: '#00CCFF22', borderColor: '#00CCFF55' }]} 
              onPress={() => handleTabChange('bookmark', 3)}
            >
              <Ionicons name="bookmark" size={18} color={activeTab === 'bookmark' ? '#00CCFF' : colors.textMuted} />
              {activeTab === 'bookmark' && <Text style={[styles.tabTextV3, { color: '#00CCFF' }]}>Saves</Text>}
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.tabPillV3, activeTab === 'liked' && { backgroundColor: '#FF339922', borderColor: '#FF339955' }]} 
              onPress={() => handleTabChange('liked', 4)}
            >
              <Ionicons name="heart" size={18} color={activeTab === 'liked' ? '#FF3399' : colors.textMuted} />
              {activeTab === 'liked' && <Text style={[styles.tabTextV3, { color: '#FF3399' }]}>Likes</Text>}
            </TouchableOpacity>

            {!!profile?.is_artist && (
              <TouchableOpacity 
                style={[styles.tabPillV3, activeTab === 'radio' && { backgroundColor: '#00FF9922', borderColor: '#00FF9955' }]} 
                onPress={() => handleTabChange('radio', 5)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="radio" size={18} color={activeTab === 'radio' ? "#00FF99" : colors.textMuted} />
                  {(profileStats.followers < 2000) && (
                    <View style={[styles.tabLockBadge, { top: -6, right: -10 }]}>
                      <Ionicons name="lock-closed" size={8} color="#fff" />
                    </View>
                  )}
                </View>
                {activeTab === 'radio' && <Text style={[styles.tabTextV3, { color: '#00FF99' }]}>Radio</Text>}
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>

        {/* Content Grid */}
        <View style={styles.grid}>
          {activeTab === 'stories' && stories.map((story) => (
            <TouchableOpacity 
              key={story.id} 
              style={[styles.gridItem, { width: RESPONSIVE_GRID_SIZE, height: RESPONSIVE_GRID_SIZE * 1.3 }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.navigate('StoryViewer', { stories: stories, initialStoryId: story.id });
              }}
            >
              <ProfileVideoPreview 
                videoUrl={story.video_url}
                thumbnailUrl={story.video_url}
                style={styles.gridImage} 
              />
              <View style={styles.gridEngagement}>
                <View style={styles.playCountV3}>
                  <Ionicons name="aperture" size={10} color="#FF3399" />
                  <Text style={styles.playCountTextV3}>STORY</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))}

          {activeTab === 'grid' && profileVideos.map((video) => {
            const renderGridItem = (video) => {
              const scaleAnim = new Animated.Value(1);

              const handlePressIn = () => {
                Animated.spring(scaleAnim, {
                  toValue: 0.95,
                  useNativeDriver: true,
                }).start();
              };

              const handlePressOut = () => {
                Animated.spring(scaleAnim, {
                  toValue: 1,
                  friction: 4,
                  tension: 40,
                  useNativeDriver: true,
                }).start();
              };

              return (
                <TouchableOpacity 
                  key={video.id} 
                  activeOpacity={1}
                  onPressIn={handlePressIn}
                  onPressOut={handlePressOut}
                  style={[styles.gridItem, { width: RESPONSIVE_GRID_SIZE, height: RESPONSIVE_GRID_SIZE * 1.3 }]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    navigation.navigate('MainTabs', { screen: 'Home', params: { initialVideoId: video.id } });
                  }}
                >
                  <Animated.View style={{ flex: 1, transform: [{ scale: scaleAnim }] }}>
                    <ProfileVideoPreview 
                      videoUrl={video.video_url}
                      thumbnailUrl={video.thumbnail_url || video.video_url}
                      style={styles.gridImage} 
                    />
                    
                    {/* Neural Overlay */}
                    <LinearGradient
                      colors={['transparent', 'rgba(0,0,0,0.5)', 'rgba(0,0,0,0.8)']}
                      style={styles.gridGradient}
                    />

                    {showAnalytics ? (
                      <BlurView intensity={40} tint="dark" style={styles.analyticsOverlay}>
                        <View style={styles.analyticsRow}>
                          <Ionicons name="people" size={12} color="#fff" />
                          <Text style={styles.analyticsData}>{video.reach_count || '2.4K'}</Text>
                        </View>
                        <View style={styles.analyticsRow}>
                          <Ionicons name="flash" size={12} color={colors.primary} />
                          <Text style={styles.analyticsData}>{Math.round((video.vibe_intensity || 0.8) * 100)}%</Text>
                        </View>
                        <View style={styles.analyticsRow}>
                          <Ionicons name="gift" size={12} color="#FFD700" />
                          <Text style={styles.analyticsData}>{video.shares_count || '120'}</Text>
                        </View>
                      </BlurView>
                    ) : (
                      <View style={styles.gridEngagement}>
                        <View style={styles.playCountV3}>
                          <Ionicons name="play" size={10} color="#fff" />
                          <Text style={styles.playCountTextV3}>{formatNumber(video.views)}</Text>
                        </View>
                        
                        {video.vibe_intensity > 0.7 && (
                          <View style={[styles.vibeIndicator, { backgroundColor: colors.primary }]}>
                            <Ionicons name="flash" size={8} color="#000" />
                          </View>
                        )}
                      </View>
                    )}
                  </Animated.View>
                </TouchableOpacity>
              );
            };
            return renderGridItem(video);
          })}
          {activeTab === 'grid' && profileVideos.length === 0 && !profileLoading && (
            <View style={[styles.emptyContainer, { width: width }]}>
              <View style={styles.emptyIconContainer}>
                <View style={styles.emptyGlow} />
                <Ionicons name="videocam" size={64} color={profile?.vibe_color || colors.primary} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No video yet</Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>Capture your first vibe to share your frequency with the world. 🌌</Text>
              <TouchableOpacity 
                style={[styles.createFirstButton, { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1 }]}
                onPress={() => navigation.navigate('Camera')}
              >
                <Ionicons name="add-circle" size={32} color={profile?.vibe_color || colors.primary} />
              </TouchableOpacity>
            </View>
          )}
          {activeTab === 'radio' && (
            <View style={styles.radioContainer}>
              {profileStats.followers < 2000 ? (
                <BlurView intensity={20} tint="dark" style={styles.lockedRadioCard}>
                  <LinearGradient
                    colors={['rgba(0, 255, 153, 0.1)', 'transparent']}
                    style={StyleSheet.absoluteFill}
                  />
                  <View style={styles.lockIconCircle}>
                    <Ionicons name="lock-closed" size={32} color="#00FF99" />
                  </View>
                  <Text style={styles.lockedRadioTitle}>Artist Radio Locked</Text>
                  <Text style={styles.lockedRadioSubtitle}>
                    Reach 2,000 followers to unlock your personal 24/7 neural radio station.
                  </Text>
                  <View style={styles.progressContainer}>
                    <View style={styles.progressBarBg}>
                      <View style={[styles.progressBarFill, { width: `${Math.min((profileStats.followers / 2000) * 100, 100)}%` }]} />
                    </View>
                    <Text style={styles.progressText}>{profileStats.followers} / 2,000 followers</Text>
                  </View>
                </BlurView>
              ) : (
                <View style={styles.unlockedRadio}>
                  <LinearGradient
                    colors={['#00FF99', '#00CCFF']}
                    style={styles.radioWaveform}
                  />
                  <Text style={styles.unlockedRadioText}>Artist Radio Online 📡</Text>
                  <Text style={styles.unlockedRadioSub}>Your dimensional transmission is live.</Text>
                </View>
              )}
            </View>
          )}

          {activeTab === 'bookmark' && isOwnProfile && savedVideos.map((video) => (
            <TouchableOpacity 
              key={video.id} 
              style={[styles.gridItem, { width: RESPONSIVE_GRID_SIZE, height: RESPONSIVE_GRID_SIZE * 1.3 }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.navigate('MainTabs', { screen: 'Home', params: { initialVideoId: video.id } });
              }}
            >
              <ProfileVideoPreview 
                videoUrl={video.video_url}
                thumbnailUrl={video.thumbnail_url || video.video_url}
                style={styles.gridImage} 
              />
              <LinearGradient colors={['transparent', 'rgba(0,0,0,0.5)', 'rgba(0,0,0,0.8)']} style={styles.gridGradient} />
              <View style={styles.gridEngagement}>
                <View style={styles.playCountV3}>
                  <Ionicons name="bookmark" size={10} color={colors.primary} />
                  <Text style={styles.playCountTextV3}>SAVED</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))}

          {['private', 'liked'].includes(activeTab) && (
            <View style={styles.lockedContainer}>
              <BlurView intensity={10} tint="light" style={styles.lockedBlur}>
                <Ionicons name="lock-closed" size={32} color={colors.textMuted} />
                <Text style={[styles.lockedText, { color: colors.textSecondary }]}>
                  {activeTab === 'private' ? 'This archive is private' : 'Vaulted nodes are hidden'}
                </Text>
              </BlurView>
            </View>
          )}

          {!isOwnProfile && activeTab === 'bookmark' && (
            <View style={styles.lockedContainer}>
              <BlurView intensity={10} tint="light" style={styles.lockedBlur}>
                <Ionicons name="lock-closed" size={32} color={colors.textMuted} />
                <Text style={[styles.lockedText, { color: colors.textSecondary }]}>
                  Vaulted nodes are private
                </Text>
              </BlurView>
            </View>
          )}
        </View>
      </Animated.ScrollView>

      <SettingsSheet 
        visible={showSettings} 
        onClose={() => setShowSettings(false)}
        onSignOut={handleSignOut}
        user={user}
        profile={profile}
        onEditProfile={() => {
          setShowSettings(false);
          const parent = navigation.getParent();
          if (parent) parent.navigate('EditProfile');
          else navigation.navigate('EditProfile');
        }}
        onPrivacySettings={() => {
          setShowSettings(false);
          const parent = navigation.getParent();
          if (parent) parent.navigate('PrivacySettings');
          else navigation.navigate('PrivacySettings');
        }}
        onHelpCenter={() => {
          setShowSettings(false);
          const parent = navigation.getParent();
          if (parent) parent.navigate('HelpCenter');
          else navigation.navigate('HelpCenter');
        }}
        onCreatorPortal={() => {
          setShowSettings(false);
          const parent = navigation.getParent();
          if (parent) parent.navigate('CreatorPortal');
          else navigation.navigate('CreatorPortal');
        }}
        onArtistPortal={() => {
          setShowSettings(false);
          const parent = navigation.getParent();
          if (parent) parent.navigate('ArtistPortal');
          else navigation.navigate('ArtistPortal');
        }}
        onCreatorAnalytics={() => {
          setShowSettings(false);
          const parent = navigation.getParent();
          if (parent) parent.navigate('CreatorAnalytics');
          else navigation.navigate('CreatorAnalytics');
        }}
        onFrequencyPulse={() => {
          setShowSettings(false);
          const parent = navigation.getParent();
          if (parent) parent.navigate('FrequencyPulse');
          else navigation.navigate('FrequencyPulse');
        }}
        onTOS={() => {
          setShowSettings(false);
          const parent = navigation.getParent();
          if (parent) parent.navigate('LegalViewer', { type: 'tos' });
          else navigation.navigate('LegalViewer', { type: 'tos' });
        }}
        onPrivacy={() => {
          setShowSettings(false);
          const parent = navigation.getParent();
          if (parent) parent.navigate('LegalViewer', { type: 'privacy' });
          else navigation.navigate('LegalViewer', { type: 'privacy' });
        }}
        onGuidelines={() => {
          setShowSettings(false);
          const parent = navigation.getParent();
          if (parent) parent.navigate('LegalViewer', { type: 'guidelines' });
          else navigation.navigate('LegalViewer', { type: 'guidelines' });
        }}
        onSystemsStatus={() => {
          setShowSettings(false);
          const parent = navigation.getParent();
          if (parent) parent.navigate('SystemsStatus');
          else navigation.navigate('SystemsStatus');
        }}
        onUpdateCommandCenter={() => {
          setShowSettings(false);
          // Resilient Compatibility Navigation
          const parent = navigation.getParent();
          if (parent && parent.navigate) {
            parent.navigate('SoftwareUpdate');
          } else {
            navigation.navigate('SoftwareUpdate');
          }
        }}
        onTestSync={() => {
          setShowSettings(false);
          if (notificationService && notificationService.scheduleNeuralNotification) {
            notificationService.scheduleNeuralNotification(
              "NEURAL SYNC TEST 🌌",
              "Dimensional link established. Your off-screen nodes are active."
            );
            Alert.alert(
              "Sync Initialized",
              "A test notification will arrive in 5 seconds. Please minimize the app to see the off-screen protocol in action. 🌌"
            );
          } else {
            Alert.alert("Neural Sync Error", "The notification service is still initializing. Please try again in a few moments. 🌌");
          }
        }}
      />

    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    height: 100, // Approximate height including safe area
  },
  floatingHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    zIndex: 5,
  },
  headerIconButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerIconBlur: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  floatingIconButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBlur: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  headerUsername: {
    color: Colors.textPrimary,
    fontSize: Typography.lg,
    fontWeight: 'bold',
  },
  headerUsernameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  verifiedBadgeMini: {
    width: 14,
    height: 14,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 120,
  },
  profileInfoV2: {
    alignItems: 'center',
    paddingTop: 80,
    paddingBottom: Spacing.xl,
  },
  spatialAuraContainer: {
    position: 'absolute',
    top: 0,
    height: 300,
    overflow: 'hidden',
    zIndex: -1,
  },
  storiesSection: {
    paddingVertical: 10,
    marginBottom: 10,
  },
  storiesScroll: {
    paddingHorizontal: 15,
    gap: 12,
  },
  storyCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    justifyContent: 'center',
    alignItems: 'center',
  },
  storyAura: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
    opacity: 0.8,
  },
  storyImageContainer: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#000',
    borderWidth: 2,
    borderColor: '#000',
    overflow: 'hidden',
  },
  storyThumb: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  auraBlue: {
    position: 'absolute',
    top: -50,
    left: -100,
    width: 300,
    height: 300,
    borderRadius: 150,
    opacity: 0.15,
    filter: 'blur(80px)', // Note: standard RN doesn't support filter, but we use shadows/opacity
  },
  auraPink: {
    position: 'absolute',
    top: 50,
    right: -100,
    width: 300,
    height: 300,
    borderRadius: 150,
    opacity: 0.15,
  },
  avatarContainerV2: {
    width: 110,
    height: 110,
    borderRadius: 55,
    marginBottom: Spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarStoryRing: {
    position: 'absolute',
    width: 114,
    height: 114,
    borderRadius: 57,
    opacity: 1,
    zIndex: 0,
  },
  avatarV2: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  verifiedBadgeV2: {
    position: 'absolute',
    bottom: 5,
    right: 5,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
  neuralBridgeContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 15,
    paddingHorizontal: 20,
  },
  bridgeLink: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  bridgeBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  bridgeText: {
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 6,
    letterSpacing: 0.5,
  },
  displayName: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  username: {
    fontSize: 14,
    fontWeight: '600',
    opacity: 0.6,
  },
  bio: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    paddingHorizontal: 40,
    marginTop: 15,
  },
  statsGlassCardV2: {
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 22,
    marginTop: Spacing.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  statsRowV2: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  statItemV2: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 0,
    flex: 1,
    justifyContent: 'center',
  },
  statIconContainer: {
    width: 24,
    height: 24,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 4,
  },
  statTextContainer: {
    justifyContent: 'center',
  },
  statNumberV2: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  statLabelV2: {
    fontSize: 9,
    fontWeight: '600',
    opacity: 0.6,
    textTransform: 'uppercase',
    marginTop: -2,
  },
  statVerticalDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  actionButtonsV2: {
    flexDirection: 'row',
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
    gap: 12,
  },
  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  artistBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 255, 153, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 0.5,
    borderColor: 'rgba(0, 255, 153, 0.3)',
  },
  artistBadgeText: {
    color: '#00FF99',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginLeft: 4,
  },
  tabIconStack: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabLockBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#FF3399',
    width: 14,
    height: 14,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#000',
  },
  radioContainer: {
    padding: 20,
    alignItems: 'center',
  },
  lockedRadioCard: {
    width: '100%',
    padding: 30,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 153, 0.2)',
    alignItems: 'center',
    overflow: 'hidden',
  },
  lockIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(0, 255, 153, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyContainer: {
    paddingVertical: 80,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyIconContainer: {
    marginBottom: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyGlow: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.05)',
    zIndex: -1,
  },
  lockedRadioTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '900',
    marginBottom: 10,
  },
  lockedRadioSubtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 25,
  },
  progressContainer: {
    width: '100%',
    alignItems: 'center',
  },
  progressBarBg: {
    width: '100%',
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#00FF99',
    borderRadius: 3,
  },
  progressText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  unlockedRadio: {
    width: '100%',
    padding: 40,
    alignItems: 'center',
    borderRadius: 32,
    backgroundColor: 'rgba(0, 255, 153, 0.05)',
  },
  radioWaveform: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginBottom: 20,
    opacity: 0.8,
  },
  unlockedRadioText: {
    color: '#00FF99',
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 8,
  },
  unlockedRadioSub: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    fontWeight: '600',
  },
  editButtonV2: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    marginRight: Spacing.sm,
    overflow: 'hidden',
    borderWidth: 1,
  },
  gradientButton: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  shareBtnV2: {
    width: 48,
    height: 48,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
  },
  iconBlurV2: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  analyticsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: BorderRadius?.md || 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  analyticsText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    marginLeft: 6,
  },
  analyticsOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 10,
  },
  analyticsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius?.lg ?? 16,
    width: '90%',
  },
  analyticsData: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
    marginLeft: 6,
  },
  tabSeparator: {
    width: 1,
    height: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginHorizontal: 10,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridItem: {
    padding: 0.5,
    position: 'relative',
  },
  gridImage: {
    width: '100%',
    height: '100%',
    backgroundColor: Colors.surface,
  },
  gridGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '40%',
  },
  gridEngagement: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  playCountV3: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  playCountTextV3: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 3,
  },
  vibeIndicator: {
    width: 14,
    height: 14,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
  },
  tabContainerV3: {
    marginVertical: Spacing.md,
    height: 44,
  },
  tabScrollContentV3: {
    paddingHorizontal: Spacing.md,
    gap: 10,
    alignItems: 'center',
  },
  tabPillV3: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  tabTextV3: {
    fontSize: 13,
    fontWeight: '800',
    marginLeft: 6,
    letterSpacing: 0.5,
  },
  stealthBadgeMiniProfile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255, 51, 153, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 153, 0.3)',
  },
  stealthBadgeTextProfile: {
    color: '#FF3399',
    fontSize: 7,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  stealthAuraPulse: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 51, 153, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 153, 0.1)',
  },
});

export default ProfileScreen;
