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
    fetchSavedVideos,
    fetchLikedVideos
  } = useVideoStore();
  
  const [remoteProfile, setRemoteProfile] = useState(null);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [activeTab, setActiveTab] = useState('grid');
  const [showSettings, setShowSettings] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [savedVideos, setSavedVideos] = useState([]);
  const [likedVideos, setLikedVideos] = useState([]);
  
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
  const scrollY = useRef(new Animated.Value(0)).current;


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
          fetchLikedVideos(effectiveUserId).then(setLikedVideos);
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
  };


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
      promises.push(fetchLikedVideos(effectiveUserId).then(setLikedVideos));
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
          zIndex: 100,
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
        </View>
        {isOwnProfile && (
          <TouchableOpacity onPress={() => setShowSettings(true)} style={styles.headerIconButton}>
            <NeuralMenuIcon size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        )}
      </Animated.View>

      {/* Parallax Background */}
      <Animated.View style={[
        styles.parallaxBackgroundContainer,
        {
          height: height * 0.45,
          transform: [{
            translateY: scrollY.interpolate({
              inputRange: [-height, 0, height],
              outputRange: [height / 2, 0, -height / 3],
            })
          }, {
            scale: scrollY.interpolate({
              inputRange: [-height, 0],
              outputRange: [2, 1],
              extrapolate: 'clamp',
            })
          }]
        }
      ]}>
        <Image 
          source={{ uri: profileVideos[0]?.thumbnail_url || avatarUri }} 
          style={StyleSheet.absoluteFill}
          blurRadius={20}
        />
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.4)', colors.background]}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* Floating Header Actions (Visible when scrolled down) */}
      <View style={[styles.floatingHeader, { paddingTop: insets.top, zIndex: 110 }]}>
        {!isOwnProfile ? (
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.floatingIconButton}>
            <BlurView intensity={30} tint="dark" style={styles.iconBlur}>
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </BlurView>
          </TouchableOpacity>
        ) : (
          <View />
        )}
        
        {isOwnProfile && (
          <TouchableOpacity onPress={() => setShowSettings(true)} style={styles.floatingIconButton}>
            <BlurView intensity={30} tint="dark" style={styles.iconBlur}>
              <NeuralMenuIcon size={22} color="#fff" />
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
        {/* Redesigned Identity Card */}
        <View style={[styles.identityCardContainer, { marginTop: height * 0.15 }]}>
          <BlurView intensity={40} tint={isDark ? "dark" : "light"} style={styles.identityCardBlur}>
            <View style={styles.identityHeader}>
              <TouchableOpacity 
                style={styles.mainAvatarContainer}
                onPress={() => {
                  if (stories.length > 0) {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                    navigation.navigate('StoryViewer', { stories: stories, initialStoryId: stories[0].id });
                  }
                }}
              >
                <View style={[styles.avatarGlow, { backgroundColor: profile?.vibe_color || colors.primary }]} />
                {stories.length > 0 && (
                  <LinearGradient
                    colors={stories.every(s => s.is_seen) ? ['rgba(255,255,255,0.2)', 'rgba(255,255,255,0.1)'] : [profile?.vibe_color || colors.primary, colors.accent]}
                    style={styles.avatarRingV3}
                  />
                )}
                <Image source={{ uri: avatarUri }} style={styles.avatarV3} />
                {(profile?.verified || profile?.artist_verified) && (
                  <View style={[styles.verifiedBadgeV3, { backgroundColor: profile?.artist_verified ? '#00FF99' : colors.primary }]}>
                    <Ionicons name="checkmark" size={12} color={profile?.artist_verified ? '#000' : '#fff'} />
                  </View>
                )}
              </TouchableOpacity>

              <View style={styles.identityInfo}>
                <Text style={[styles.displayNameV3, { color: colors.textPrimary }]} numberOfLines={1}>
                  {profile?.full_name || profile?.username || 'Twin User'}
                </Text>
                <View style={styles.usernameRowV3}>
                  <Text style={[styles.usernameV3, { color: colors.textSecondary }]}>@{profile?.username || 'user'}</Text>
                  {profile?.incognito_mode && (
                    <View style={styles.stealthBadgeV3}>
                      <Ionicons name="eye-off" size={10} color="#FF3399" />
                    </View>
                  )}
                </View>
              </View>
            </View>

            {/* Premium Stats Row */}
            <View style={styles.statsRowV3}>
              <TouchableOpacity style={styles.statBoxV3}>
                <Text style={[styles.statValueV3, { color: colors.textPrimary }]}>{formatNumber(profileStats.followers)}</Text>
                <Text style={[styles.statLabelV3, { color: colors.textSecondary }]}>Followers</Text>
              </TouchableOpacity>
              <View style={styles.statDividerV3} />
              <TouchableOpacity style={styles.statBoxV3}>
                <Text style={[styles.statValueV3, { color: colors.textPrimary }]}>{formatNumber(profileStats.following)}</Text>
                <Text style={[styles.statLabelV3, { color: colors.textSecondary }]}>Following</Text>
              </TouchableOpacity>
              <View style={styles.statDividerV3} />
              <TouchableOpacity style={styles.statBoxV3}>
                <Text style={[styles.statValueV3, { color: colors.textPrimary }]}>{formatNumber(profileStats.likes)}</Text>
                <Text style={[styles.statLabelV3, { color: colors.textSecondary }]}>Likes</Text>
              </TouchableOpacity>
            </View>

            {/* Bio Section */}
            <View style={styles.bioContainerV3}>
              <Text style={[styles.bioV3, { color: colors.textPrimary }]} numberOfLines={3}>
                {profile?.bio || 'Syncing with the Twin World frequency... 🌌'}
              </Text>
              
              {(profile?.website || profile?.spotify_id) && (
                <View style={styles.linksRowV3}>
                  {profile?.website && (
                    <TouchableOpacity style={styles.linkPillV3}>
                      <Ionicons name="link" size={12} color={colors.primary} />
                      <Text style={[styles.linkTextV3, { color: colors.textPrimary }]} numberOfLines={1}>
                        {profile.website.replace(/^https?:\/\//, '')}
                      </Text>
                    </TouchableOpacity>
                  )}
                  {profile?.spotify_id && (
                    <TouchableOpacity style={[styles.linkPillV3, { borderColor: '#1DB95433' }]}>
                      <Ionicons name="logo-spotify" size={12} color="#1DB954" />
                      <Text style={[styles.linkTextV3, { color: colors.textPrimary }]}>Verified Artist</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>

            {/* Primary Actions */}
            <View style={styles.actionsRowV3}>
              {isOwnProfile ? (
                <TouchableOpacity 
                  style={styles.primaryActionV3}
                  onPress={() => navigation.navigate('EditProfile')}
                >
                  <LinearGradient
                    colors={[colors.primary, colors.accent]}
                    start={{x: 0, y: 0}}
                    end={{x: 1, y: 1}}
                    style={styles.actionGradientV3}
                  >
                    <Text style={styles.actionTextV3}>Edit Identity</Text>
                  </LinearGradient>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity 
                  style={styles.primaryActionV3}
                  onPress={handleFollowAction}
                >
                  <LinearGradient
                    colors={isFollowing ? ['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.05)'] : [colors.primary, colors.accent]}
                    start={{x: 0, y: 0}}
                    end={{x: 1, y: 1}}
                    style={styles.actionGradientV3}
                  >
                    <Text style={[styles.actionTextV3, { color: isFollowing ? colors.textPrimary : '#000' }]}>
                      {isFollowing ? 'Following' : 'Follow'}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              )}
              
              {!isOwnProfile && (
                <TouchableOpacity style={styles.secondaryActionV3} onPress={handleMessage}>
                  <BlurView intensity={20} tint="light" style={styles.actionBlurV3}>
                    <Ionicons name="chatbubble-ellipses" size={20} color={colors.textPrimary} />
                  </BlurView>
                </TouchableOpacity>
              )}
              
              <TouchableOpacity style={styles.secondaryActionV3}>
                <BlurView intensity={20} tint="light" style={styles.actionBlurV3}>
                  <Ionicons name="share-outline" size={20} color={colors.textPrimary} />
                </BlurView>
              </TouchableOpacity>
            </View>
          </BlurView>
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

          {activeTab === 'bookmark' && isOwnProfile && savedVideos.length > 0 && savedVideos.map((video) => (
            <TouchableOpacity 
              key={`save-${video.id}`} 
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
                  <Ionicons name="bookmark" size={10} color="#00CCFF" />
                  <Text style={styles.playCountTextV3}>SAVED</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))}

          {activeTab === 'bookmark' && isOwnProfile && savedVideos.length === 0 && (
            <View style={[styles.emptyContainer, { width: width, paddingVertical: 60 }]}>
              <Ionicons name="bookmark-outline" size={48} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary, marginTop: 10 }]}>No saved vibes</Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>Nodes you vault will manifest here.</Text>
            </View>
          )}

          {activeTab === 'liked' && isOwnProfile && likedVideos.length > 0 && likedVideos.map((video) => (
            <TouchableOpacity 
              key={`like-${video.id}`} 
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
                  <Ionicons name="heart" size={10} color="#FF3399" />
                  <Text style={styles.playCountTextV3}>LIKED</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))}

          {activeTab === 'liked' && isOwnProfile && likedVideos.length === 0 && (
            <View style={[styles.emptyContainer, { width: width, paddingVertical: 60 }]}>
              <Ionicons name="heart-outline" size={48} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary, marginTop: 10 }]}>No liked vibes</Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>Vibrations you resonate with will appear here.</Text>
            </View>
          )}

          {activeTab === 'private' && (
            <View style={styles.lockedContainer}>
              <BlurView intensity={10} tint="light" style={styles.lockedBlur}>
                <Ionicons name="lock-closed" size={32} color={colors.textMuted} />
                <Text style={[styles.lockedText, { color: colors.textSecondary }]}>
                  This archive is private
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
  },
  scrollContent: {
    paddingBottom: 100,
  },
  parallaxBackgroundContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    overflow: 'hidden',
    zIndex: 0,
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 100,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  headerIconButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerUsernameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerUsername: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  verifiedBadgeMini: {
    width: 14,
    height: 14,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
  },
  floatingHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    zIndex: 10,
  },
  floatingIconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
  },
  iconBlur: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  identityCardContainer: {
    paddingHorizontal: 15,
    marginBottom: 20,
  },
  identityCardBlur: {
    borderRadius: 32,
    padding: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  identityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  mainAvatarContainer: {
    position: 'relative',
    width: 90,
    height: 90,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarGlow: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    opacity: 0.15,
    transform: [{ scale: 1.2 }],
  },
  avatarRingV3: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    padding: 3,
  },
  avatarV3: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: '#000',
  },
  verifiedBadgeV3: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  identityInfo: {
    marginLeft: 20,
    flex: 1,
  },
  displayNameV3: {
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -1,
  },
  usernameRowV3: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  usernameV3: {
    fontSize: 14,
    fontWeight: '600',
    opacity: 0.6,
  },
  stealthBadgeV3: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 51, 153, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 153, 0.2)',
  },
  statsRowV3: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 20,
    paddingVertical: 15,
    paddingHorizontal: 10,
    marginBottom: 20,
  },
  statBoxV3: {
    flex: 1,
    alignItems: 'center',
  },
  statValueV3: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  statLabelV3: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    opacity: 0.5,
    marginTop: 2,
  },
  statDividerV3: {
    width: 1,
    height: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  bioContainerV3: {
    marginBottom: 20,
  },
  bioV3: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '500',
    opacity: 0.9,
  },
  linksRowV3: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  linkPillV3: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(255,255,255,0.03)',
    gap: 6,
  },
  linkTextV3: {
    fontSize: 11,
    fontWeight: '800',
    maxWidth: 150,
  },
  actionsRowV3: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  primaryActionV3: {
    flex: 1,
    height: 50,
    borderRadius: 16,
    overflow: 'hidden',
  },
  actionGradientV3: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionTextV3: {
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  secondaryActionV3: {
    width: 50,
    height: 50,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  actionBlurV3: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabContainerV3: {
    marginBottom: 15,
  },
  tabScrollContentV3: {
    paddingHorizontal: 15,
    gap: 10,
  },
  tabPillV3: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 8,
  },
  tabTextV3: {
    fontSize: 13,
    fontWeight: '800',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 1,
  },
  gridItem: {
    padding: 1,
  },
  gridImage: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
    backgroundColor: '#111',
  },
  gridGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '40%',
    borderRadius: 12,
  },
  gridEngagement: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  playCountV3: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 4,
  },
  playCountTextV3: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
  },
  vibeIndicator: {
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
  },
  emptyContainer: {
    paddingVertical: 60,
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
    width: 100,
    height: 100,
    borderRadius: 50,
    opacity: 0.2,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '900',
    marginBottom: 10,
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    opacity: 0.6,
  },
  createFirstButton: {
    marginTop: 25,
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioContainer: {
    padding: 20,
  },
  lockedRadioCard: {
    padding: 30,
    borderRadius: 30,
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 153, 0.1)',
  },
  lockIconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(0, 255, 153, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  lockedRadioTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '900',
    marginBottom: 8,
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
  },
  progressBarBg: {
    width: '100%',
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#00FF99',
  },
  progressText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  lockedContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  lockedBlur: {
    padding: 30,
    borderRadius: 20,
    alignItems: 'center',
    gap: 15,
  },
  lockedText: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default ProfileScreen;
