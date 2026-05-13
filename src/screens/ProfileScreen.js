import React, { useCallback, useRef, useState, useEffect, useMemo } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, StyleSheet, Image, TouchableOpacity, Pressable, ScrollView, Animated, StatusBar, RefreshControl, useWindowDimensions, Alert, Platform, Dimensions, InteractionManager } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import * as Haptics from 'expo-haptics';
import { useVideoStore } from '../store/useVideoStore';
import { useShallow } from 'zustand/react/shallow';
import { useAuthStore } from '../store/useAuthStore';
import { supabase } from '../utils/supabase';
import SettingsSheet from '../components/SettingsSheet';
import { useTheme } from '../hooks/useTheme';
import { LinearGradient } from 'expo-linear-gradient';
import ProfileVideoPreview from '../components/ProfileVideoPreview';
import ProfileSkeleton from '../components/ProfileSkeleton';
import SafeAvatar from '../components/SafeAvatar';
import { DEFAULT_AVATAR } from '../constants/media';
import { FlashList } from '@shopify/flash-list';

// Version 2.9.2 "NEURAL_PERFORMANCE"
const CURRENT_VERSION = '2.9.2';
const { width: SCREEN_WIDTH } = Dimensions.get('window');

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

  const targetUserId = route.params?.userId;
  const targetUsername = route.params?.username;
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
    fetchLikedVideos: state.fetchLikedVideos
  })));
  
  const [remoteProfile, setRemoteProfile] = useState(null);
  const [profileDataLoading, setProfileDataLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('grid');
  const [showSettings, setShowSettings] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [savedVideos, setSavedVideos] = useState([]);
  const [likedVideos, setLikedVideos] = useState([]);
  
  const isOwnProfile = !targetUserId || targetUserId === user?.id;
  const effectiveUserId = targetUserId || user?.id;
  const profile = isOwnProfile ? authProfile : remoteProfile;

  const avatarUri = useMemo(() => {
    return profile?.avatar_url || profile?.avatar || DEFAULT_AVATAR;
  }, [profile?.avatar_url, profile?.avatar]);

  const scrollY = useRef(new Animated.Value(0)).current;
  const tabIndicatorAnim = useRef(new Animated.Value(0)).current;

  const fetchProfileData = async (uid) => {
    const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
    if (data) setRemoteProfile(data);
  };

  const checkFollowStatus = async (uid) => {
    const { data } = await supabase.from('follows').select('*').eq('follower_id', user.id).eq('following_id', uid).maybeSingle();
    setIsFollowing(!!data);
  };

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      const initProfile = async () => {
        const task = InteractionManager.runAfterInteractions(async () => {
          let uid = targetUserId;
          if (targetUsername && !uid) {
            const { data } = await supabase.from('profiles').select('id').eq('username', targetUsername.replace('@', '')).maybeSingle();
            if (data) uid = data.id;
          }
          
          if (!uid) uid = user?.id;
          if (uid && isMounted) {
            setProfileDataLoading(true);
            try {
              await Promise.all([
                fetchProfileData(uid),
                fetchProfileVideos(uid),
                fetchProfileStats(uid),
                fetchUserStories(uid, user?.id)
              ]);
              if (uid === user?.id) {
                fetchSavedVideos(uid).then(v => isMounted && setSavedVideos(v));
                fetchLikedVideos(uid).then(v => isMounted && setLikedVideos(v));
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
    await Promise.all([
      fetchProfileData(effectiveUserId),
      fetchProfileVideos(effectiveUserId),
      fetchProfileStats(effectiveUserId)
    ]);
    setRefreshing(false);
  };

  const renderHeader = useCallback(() => (
    <View style={styles.profileHero}>
      <Animated.View style={[styles.avatarAura, { transform: [{ scale: avatarScale }] }]}>
        <LinearGradient colors={['#00CCFF', '#FF3399']} style={styles.auraRing}>
          <SafeAvatar uri={avatarUri} style={styles.avatar} />
        </LinearGradient>
        {profile?.verified && (
          <>
            <View style={styles.verifiedBadge}>
              <Ionicons name="checkmark" size={12} color="#fff" />
            </View>
            <View style={styles.particleAura} />
          </>
        )}
      </Animated.View>

      <View style={styles.identityRow}>
        <LinearGradient colors={['#00CCFF', '#FF3399']} start={{x:0, y:0}} end={{x:1, y:1}} style={styles.usernameGradient}>
           <Text style={styles.displayName}>{profile?.full_name || profile?.username || 'Twin User'}</Text>
        </LinearGradient>
        <Text style={styles.handle}>@{profile?.username}</Text>
      </View>

      <View style={styles.badgeRow}>
        <View style={styles.neuralBadge}>
          <MaterialCommunityIcons name="molecule" size={12} color="#00CCFF" />
          <Text style={styles.badgeText}>v{CURRENT_VERSION}</Text>
        </View>
        {profile?.is_artist && (
          <View style={styles.artistBadge}>
            <Ionicons name="musical-notes" size={12} color="#FF3399" />
            <Text style={[styles.badgeText, { color: '#FF3399' }]}>ARTIST</Text>
          </View>
        )}
      </View>

      <Text style={styles.bio}>{profile?.bio || 'Synchronizing with the Twin World... 🌌'}</Text>

      <View style={styles.statsContainer}>
        <BlurView intensity={20} tint="light" style={styles.statsCard}>
          <TouchableOpacity style={styles.statBox} onPress={() => navigation.navigate('NodeList', { type: 'followers', userId: effectiveUserId })}>
            <Text style={styles.statVal}>{formatNumber(profileStats.followers)}</Text>
            <Text style={styles.statLab}>Followers</Text>
          </TouchableOpacity>
          <View style={styles.statDivider} />
          <TouchableOpacity style={styles.statBox}>
            <Text style={styles.statVal}>{formatNumber(profileStats.likes)}</Text>
            <Text style={styles.statLab}>Likes</Text>
          </TouchableOpacity>
          <View style={styles.statDivider} />
          <TouchableOpacity style={styles.statBox} onPress={() => navigation.navigate('NodeList', { type: 'following', userId: effectiveUserId })}>
            <Text style={styles.statVal}>{formatNumber(profileStats.following || 0)}</Text>
            <Text style={styles.statLab}>Following</Text>
          </TouchableOpacity>
        </BlurView>
      </View>

      {/* Vibe Intensity Meter */}
      <View style={styles.intensityMeter}>
        <View style={styles.intensityHeader}>
          <Text style={styles.intensityLabel}>VIBE INTENSITY</Text>
          <Text style={styles.intensityPercent}>{Math.min(100, Math.round((profileStats.likes / 1000) * 100))}%</Text>
        </View>
        <View style={styles.intensityTrack}>
          <LinearGradient 
            colors={['#00CCFF', '#FF3399']} 
            start={{x:0, y:0}} 
            end={{x:1, y:0}} 
            style={[styles.intensityFill, { width: `${Math.min(100, (profileStats.likes / 1000) * 100)}%` }]} 
          />
        </View>
      </View>

      <View style={styles.actionRow}>
        {isOwnProfile ? (
          <TouchableOpacity style={styles.primaryAction} onPress={() => navigation.navigate('EditProfile')}>
            <LinearGradient colors={['#00CCFF', '#7B2FFF']} style={styles.actionGradient}>
              <Text style={styles.actionText}>Edit Identity</Text>
            </LinearGradient>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.primaryAction} onPress={handleFollowAction}>
            <LinearGradient colors={isFollowing ? ['#333', '#222'] : ['#00CCFF', '#FF3399']} style={styles.actionGradient}>
              <Text style={styles.actionText}>{isFollowing ? 'Following' : 'Follow Node'}</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.secondaryAction} onPress={() => setShowSettings(true)}>
          <BlurView intensity={30} tint="light" style={styles.iconAction}>
            <Ionicons name="settings-outline" size={24} color="#fff" />
          </BlurView>
        </TouchableOpacity>
      </View>

      <View style={styles.tabBar}>
        {['grid', 'bookmark', 'liked'].map((tab, i) => (
          <TouchableOpacity key={tab} style={styles.tabItem} onPress={() => handleTabChange(tab, i)}>
            <Ionicons 
              name={tab === 'grid' ? 'grid' : tab === 'bookmark' ? 'bookmark' : 'heart'} 
              size={22} 
              color={activeTab === tab ? '#00CCFF' : 'rgba(255,255,255,0.4)'} 
            />
            {activeTab === tab && <View style={styles.activeTabDot} />}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  ), [profile, avatarUri, profileStats, isFollowing, activeTab, isOwnProfile, avatarScale]);

  const renderItem = useCallback(({ item: video }) => (
    <TouchableOpacity 
      style={styles.gridItem}
      onPress={() => navigation.navigate('VideoDetail', { videoId: video.id, video })}
    >
      <ProfileVideoPreview videoUrl={video.video_url} thumbnailUrl={video.thumbnail_url} style={styles.gridImage} />
      <LinearGradient colors={['transparent', 'rgba(0,0,0,0.6)']} style={styles.gridOverlay}>
        <View style={styles.gridStat}>
          <Ionicons name="play" size={10} color="#fff" />
          <Text style={styles.gridStatText}>{formatNumber(video.views)}</Text>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  ), [navigation]);

  if ((profileLoading || profileDataLoading) && !refreshing && !profile) return <ProfileSkeleton />;

  const AnimatedFlashList = Animated.createAnimatedComponent(FlashList);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      {/* Dynamic Atmosphere: Vibe Synchronization */}
      <View style={StyleSheet.absoluteFill}>
        <LinearGradient colors={['#050505', '#1a001a', '#000814']} style={StyleSheet.absoluteFill} />
        <View style={[styles.ambientGlowBlue, { backgroundColor: profile?.vibe_color || '#00CCFF' }]} />
        <View style={[styles.ambientGlowPink, { backgroundColor: profile?.vibe_color ? `${profile.vibe_color}88` : '#FF3399' }]} />
      </View>

      {/* Glassmorphic Cover Node */}
      <Animated.View style={[styles.coverContainer, { 
        height: 200, 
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
        />
        <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} style={StyleSheet.absoluteFill} />
      </Animated.View>

      {/* Sticky Header */}
      <Animated.View style={[styles.header, { paddingTop: insets.top + 10, opacity: headerOpacity }]}>
        <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
        <Text style={styles.headerTitle}>{profile?.username || 'Twin Node'}</Text>
      </Animated.View>

      <AnimatedFlashList
        data={activeTab === 'grid' ? profileVideos : activeTab === 'bookmark' ? savedVideos : likedVideos}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        numColumns={COLUMN_COUNT}
        estimatedItemSize={RESPONSIVE_GRID_SIZE * 1.4}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#00CCFF" />}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={() => (
          <View style={styles.emptyContainer}>
            <Ionicons name="cloud-offline-outline" size={48} color="rgba(255,255,255,0.1)" />
            <Text style={styles.emptyText}>No vibrations manifested yet.</Text>
          </View>
        )}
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
        onTOS={() => navigation.navigate('HelpCenter', { tab: 'TOS' })}
        onPrivacy={() => navigation.navigate('HelpCenter', { tab: 'Privacy' })}
        onGuidelines={() => navigation.navigate('HelpCenter', { tab: 'Guidelines' })}
        onSystemsStatus={() => navigation.navigate('SystemsStatus')}
        onUpdateCommandCenter={() => navigation.navigate('SoftwareUpdate')}
        onTestSync={() => navigation.navigate('NeuralExchange')}
        navigation={navigation}
      />
    </View>
  );
};

const styles = StyleSheet.create({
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
    marginTop: 40,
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
    width: SCREEN_WIDTH / 3,
    height: (SCREEN_WIDTH / 3) * 1.4,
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
  coverContainer: {
    width: '100%',
    position: 'absolute',
    top: 0,
    zIndex: 0,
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
});

export default ProfileScreen;
