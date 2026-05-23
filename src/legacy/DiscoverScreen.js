import React, { useEffect, useState, useMemo } from 'react';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, interpolate, Extrapolate } from 'react-native-reanimated';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TextInput, 
  Image, 
  TouchableOpacity, 
  Dimensions, 
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  useWindowDimensions
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import { useVideoStore } from '../store/useVideoStore';
import { DEFAULT_AVATAR } from '../constants/media';
import SafeAvatar from '../components/SafeAvatar';
import { formatNumber } from '../data/mockData';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../hooks/useTheme';
import { supabase } from '../utils/supabase';
import { canAccessLiveFeatures } from '../utils/liveAccess';
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import { useMainTabBarInset } from '../hooks/useMainTabBarInset';
import { useTabBarStore } from '../store/useTabBarStore';

import { useAuthStore } from '../store/useAuthStore';

const { width, height: windowHeight } = Dimensions.get('window');
const DISCOVERY_EMPTY_HEIGHT = windowHeight - 200;
const PREVIEW_HEIGHT = 450;
const CATEGORIES = [
  { name: 'All', icon: 'apps', color: '#00CCFF' },
  { name: 'Music', icon: 'music-note', color: '#FF3399' },
  { name: 'Dance', icon: 'fire', color: '#FFD700' },
  { name: 'Tech', icon: 'chip', color: '#00FFCC' },
  { name: 'Vibes', icon: 'palette', color: '#7B2FFF' },
  { name: 'Gaming', icon: 'controller-classic', color: '#FF453a' },
  { name: 'Art', icon: 'brush', color: '#FF9500' },
];

const TrendingPreviewCard = ({ video, navigation, isMini = false }) => {
  const { vibe } = useTheme();
  const source = video?.uri || video?.video_url || video?.url || null;
  const hoverValue = useSharedValue(0);
  const isFocused = useIsFocused();
  
  const player = useVideoPlayer(isFocused ? source : null, (p) => {
    p.loop = true;
    p.muted = true;
    if (isFocused && source) p.play();
  });

  useEffect(() => {
    if (isFocused && player && source) {
      player.play();
    } else if (!isFocused && player) {
      player.pause();
    }
  }, [isFocused, player, source]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { scale: withSpring(interpolate(hoverValue.value, [0, 1], [1, 1.05])) },
        { perspective: 1000 },
        { rotateX: withSpring(interpolate(hoverValue.value, [0, 1], [0, -2]) + 'deg') }
      ],
      shadowOpacity: withSpring(interpolate(hoverValue.value, [0, 1], [0.3, 0.6])),
    };
  });

  if (!source) {
    return (
      <View style={[styles.previewCard, isMini && styles.previewCardMini, { justifyContent: 'center', alignItems: 'center', backgroundColor: '#050510' }]}>
        <Ionicons name="videocam-off-outline" size={isMini ? 24 : 40} color="rgba(255,255,255,0.2)" />
      </View>
    );
  }

  const { width } = useWindowDimensions();
  return (
    <TouchableOpacity 
      activeOpacity={0.9}
      onPressIn={() => hoverValue.value = 1}
      onPressOut={() => hoverValue.value = 0}
      style={[
        styles.previewCard, 
        isMini && styles.previewCardMini, 
        { width: isMini ? '100%' : width }
      ]}
      onPress={() => navigation.navigate('MainTabs', { screen: 'Home', params: { initialVideoId: video.id } })}
    >
      <Animated.View style={[StyleSheet.absoluteFill, animatedStyle]}>
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          allowsPictureInPicture={false}
        />
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.8)']}
          style={styles.previewGradient}
        />
        <View style={[styles.previewContent, isMini && styles.previewContentMini]}>
          {!isMini && (
            <BlurView intensity={30} tint="dark" style={[styles.trendingBadge, { borderColor: vibe.secondary }]}>
              <LinearGradient colors={[vibe.secondary, vibe.primary]} start={{x: 0, y: 0}} end={{x: 1, y: 1}} style={StyleSheet.absoluteFill} />
              <MaterialCommunityIcons name="fire" size={14} color="#fff" />
              <Text style={styles.trendingBadgeText}>{video.trending_reason?.toUpperCase() || 'TRENDING'}</Text>
            </BlurView>
          )}
          <Text style={[styles.previewTitle, isMini && styles.previewTitleMini]} numberOfLines={isMini ? 1 : 2}>
            {video.caption}
          </Text>
          <View style={styles.previewFooter}>
            <View style={styles.previewUser}>
              <SafeAvatar uri={video?.user?.avatar_url} style={[styles.previewAvatar, isMini && styles.previewAvatarMini]} />
              <View>
                <Text style={[styles.previewUsername, isMini && styles.previewUsernameMini]}>{video?.user?.username}</Text>
              </View>
            </View>
            <View style={styles.previewStats}>
              <Ionicons name="eye" size={isMini ? 10 : 12} color="rgba(255,255,255,0.6)" />
              <Text style={[styles.previewStatText, isMini && styles.previewStatTextMini]}>{formatNumber(video.views || 0)}</Text>
            </View>
          </View>
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
};

const DiscoverThumbnail = ({ video, navigation }) => {
  const isFocused = useIsFocused();
  const player = useVideoPlayer(isFocused ? video?.uri : null, (p) => {
    p.muted = true;
    p.pause();
  });

  return (
    <TouchableOpacity 
      style={styles.videoThumb}
      onPress={() => navigation.navigate('MainTabs', { screen: 'Home', params: { initialVideoId: video.id } })}
    >
      {video?.thumbnail_url ? (
        <Image source={{ uri: video.thumbnail_url }} style={styles.thumbImage} />
      ) : (
        <VideoView
          player={player}
          style={styles.thumbImage}
          contentFit="cover"
          allowsPictureInPicture={false}
        />
      )}
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.6)']}
        style={styles.thumbGradient}
      />
      <View style={styles.thumbStats}>
        <Ionicons name="play" size={10} color="#fff" />
        <Text style={styles.thumbStatText}>{formatNumber(video?.views || 0)}</Text>
      </View>
      {video?.trending_reason && (
        <View style={styles.reasonBadge}>
          <Text style={styles.reasonText}>{video.trending_reason.toUpperCase()}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const DiscoverGridItem = ({ video, index = 0, navigation }) => {
  const source = video?.video_url || video?.uri || video?.url || null;
  const isFallbackThumb = video?.thumbnail_url?.includes('1618005182384') || video?.thumbnail?.includes('1618005182384');
  const thumb = isFallbackThumb ? null : (video?.thumbnail_url || video?.thumbnail || null);
  
  const isFocused = useIsFocused();
  // Cap the native video players strictly to the top 6 elements visible in the viewport.
  // Beyond index 6, fallback to a gorgeous static premium gradient to avoid ExoPlayer Out of Memory (OOM) crashes.
  const shouldLoad = index < 6;

  const player = useVideoPlayer(isFocused && shouldLoad ? source : null, (p) => {
    p.muted = true;
    p.pause();
  });

  if (!source && !thumb) {
    return (
      <View style={[styles.gridItem, { 
        justifyContent: 'center', 
        alignItems: 'center', 
        backgroundColor: '#1A1A2E' 
      }]}>
        <Ionicons name="image-outline" size={16} color="rgba(255,255,255,0.1)" />
      </View>
    );
  }

  const { width } = useWindowDimensions();
  const itemWidth = (width - 50) / 3;
  return (
    <TouchableOpacity 
      style={[styles.gridItem, { width: itemWidth, height: itemWidth * 1.6 }]}
      onPress={() => navigation.navigate('MainTabs', { screen: 'Home', params: { initialVideoId: video.id } })}
    >
      {!thumb && !shouldLoad ? (
        <>
          <LinearGradient 
            colors={['#111122', '#1A1A2E']} 
            style={StyleSheet.absoluteFill}
          />
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', opacity: 0.15 }}>
            <MaterialCommunityIcons name="play-circle-outline" size={32} color="#00CCFF" />
          </View>
        </>
      ) : thumb ? (
        <Image source={{ uri: thumb }} style={styles.gridImage} />
      ) : shouldLoad && player ? (
        <VideoView
          player={player}
          style={styles.gridImage}
          contentFit="cover"
          allowsPictureInPicture={false}
        />
      ) : (
        <>
          <LinearGradient 
            colors={['#111122', '#1A1A2E']} 
            style={StyleSheet.absoluteFill}
          />
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', opacity: 0.15 }}>
            <MaterialCommunityIcons name="play-circle-outline" size={32} color="#00CCFF" />
          </View>
        </>
      )}
      <View style={styles.gridStats}>
        <Ionicons name="eye" size={10} color="#fff" />
        <Text style={styles.gridStatText}>{formatNumber(video?.views || 0)}</Text>
      </View>
    </TouchableOpacity>
  );
};

const DiscoveryFeed = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const tabBarPad = useMainTabBarInset();
  const setHiddenByScroll = useTabBarStore((s) => s.setHiddenByScroll);
  const { colors, vibe } = useTheme();
  const user = useAuthStore(state => state?.user);
  const profile = useAuthStore(state => state?.profile);
  const canAccessLive = canAccessLiveFeatures(user, profile);
  const { discoverVideos, fetchDiscoverVideos, discoverLoading, risingCreators, fetchRisingCreators } = useVideoStore();
  const [liveCreators, setLiveCreators] = useState([]);
  const [loadingLive, setLoadingLive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userResults, setUserResults] = useState([]);
  const [videoResults, setVideoResults] = useState([]);
  const [liveResults, setLiveResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchTab, setSearchTab] = useState('TOP'); // TOP, USERS, VIBES, LIVE
  const [activeCategory, setActiveCategory] = useState(CATEGORIES[0]);
  const [refreshing, setRefreshing] = useState(false);

  const handleSearch = async (text) => {
    setSearchQuery(text);
    if (text.length > 1) {
      setSearching(true);
      try {
        const [users, videos] = await Promise.all([
          supabase.from('profiles').select('id, username, avatar_url, full_name, is_artist, artist_verified').ilike('username', `%${text}%`).limit(10),
          supabase.from('videos').select('*, user:profiles!videos_user_id_fkey(*)').ilike('caption', `%${text}%`).eq('is_published', true).limit(10)
        ]);
        
        setUserResults(users.data || []);
        setVideoResults(videos.data || []);
        
        // Mock live search for now or query live_sessions if exists
        setLiveResults(liveCreators.filter(c => c.username.toLowerCase().includes(text.toLowerCase()) || c.title.toLowerCase().includes(text.toLowerCase())));
      } catch (err) {
        console.error('Search drift detected:', err);
      } finally {
        setSearching(false);
      }
    } else {
      setUserResults([]);
      setVideoResults([]);
      setLiveResults([]);
    }
  };

  const fetchLiveCreators = async () => {
    setLoadingLive(true);
    try {
      const { data, error } = await supabase
        .from('live_sessions')
        .select('*, user:profiles(*)')
        .eq('is_active', true)
        .order('viewer_count', { ascending: false });
      
      if (!error) {
        // Transform for UI parity
        const formatted = (data || []).map(l => ({
          id: l.id,
          username: l.user?.username || 'Twin Broadcaster',
          avatar: l.user?.avatar_url || DEFAULT_AVATAR,
          viewers: l.viewer_count,
          title: l.title
        }));
        setLiveCreators(formatted);
      }
    } catch (e) {
      console.log('--- Discovery Sync Exception ---', e.message);
    } finally {
      setLoadingLive(false);
    }
  };

  useEffect(() => {
    fetchDiscoverVideos();
    fetchRisingCreators();
    if (canAccessLive) fetchLiveCreators();

    // Establish real-time background listener to stream new videos and update hashtags in real-time
    const channel = supabase
      .channel('realtime-discover-pipeline')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'videos' },
        async (payload) => {
          console.log('[Realtime Discover] New video insert received in background:', payload.new);
          if (payload.new.is_published && !payload.new.is_story && !payload.new.is_quarantined) {
            try {
              // Fetch the author's profile details to preserve layout structure
              const { data: profile } = await supabase
                .from('profiles')
                .select('id, username, avatar_url, full_name, is_artist, artist_verified')
                .eq('id', payload.new.user_id)
                .single();

              // Prepend new video to the discoverVideos store so it manifests in real-time in the background!
              useVideoStore.setState((state) => {
                const normalized = state.normalizeVideo({
                  ...payload.new,
                  user: profile
                });
                
                // Prevent duplication
                if (state.discoverVideos.some(v => v.id === normalized.id)) {
                  return state;
                }
                
                return {
                  discoverVideos: [normalized, ...state.discoverVideos]
                };
              });
            } catch (err) {
              console.error('[Realtime Discover] Error processing background insert:', err.message);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    const tasks = [
      fetchDiscoverVideos(activeCategory.name),
      fetchRisingCreators(activeCategory.name),
    ];
    if (canAccessLive) tasks.push(fetchLiveCreators());
    await Promise.all(tasks);
    setRefreshing(false);
  };

  const handleCategoryPress = (cat) => {
    setActiveCategory(cat);
    fetchDiscoverVideos(cat.name);
    fetchRisingCreators(cat.name);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  // Extract real hashtags from video captions
  const trendingTags = useMemo(() => {
    const tagsMap = {};
    discoverVideos.forEach(v => {
      if (v?.caption) {
        const hashtags = v.caption.match(/#[a-z0-9]+/gi) || [];
        hashtags.forEach(tag => {
          tagsMap[tag] = (tagsMap[tag] || 0) + 1;
        });
      }
    });
    
    return Object.entries(tagsMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([tag, count]) => ({
        tag,
        reason: 'Rising Momentum',
        videos: discoverVideos.filter(v => v?.caption && v.caption.includes(tag))
      }));
  }, [discoverVideos]);

  const featuredVideo = discoverVideos[0];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="light-content" />
      <LinearGradient 
        colors={['#0A0A1F', '#1F0A1F', '#0A001F']} 
        style={StyleSheet.absoluteFill} 
      />
      
      {/* Dynamic Header */}
      <BlurView intensity={40} tint="dark" style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={[styles.searchContainer, { borderColor: vibe.primary + '33' }]}>
          <LinearGradient
            colors={[vibe.primary + '22', 'transparent']}
            style={StyleSheet.absoluteFill}
            start={{x: 0, y: 0}}
            end={{x: 1, y: 1}}
          />
          <Ionicons name="search" size={20} color={vibe.primary} />
          <TextInput 
            placeholder="Search the Dimension..." 
            placeholderTextColor="rgba(255,255,255,0.3)"
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={handleSearch}
            autoCapitalize="none"
          />
          <TouchableOpacity 
            style={styles.sentientBtn} 
            onPress={() => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              setSearchQuery("Neural Vibe");
            }}
          >
            <BlurView intensity={20} tint="dark" style={[styles.sentientBtnInner, { borderColor: vibe.primary + '44' }]}>
               <MaterialCommunityIcons name="brain" size={18} color={vibe.primary} />
            </BlurView>
          </TouchableOpacity>
        </View>

        {/* Version Manifest */}
        <View style={styles.versionManifest}>
          <Text style={styles.versionText}>DISCOVERY NODE V{SOFTWARE_VERSION.version}</Text>
          <View style={[styles.versionDot, { backgroundColor: vibe.primary }]} />
        </View>

        {/* Conditional Search Interface */}
        <>
          {searchQuery.length > 1 && (
            <View style={styles.searchTabs}>
              {(canAccessLive ? ['TOP', 'USERS', 'VIBES', 'LIVE'] : ['TOP', 'USERS', 'VIBES']).map(tab => (
                <TouchableOpacity 
                  key={tab} 
                  style={[styles.searchTab, searchTab === tab && styles.searchTabActive]}
                  onPress={() => {
                    setSearchTab(tab);
                    Haptics.selectionAsync();
                  }}
                >
                  <Text style={[styles.searchTabText, searchTab === tab && { color: vibe.primary, fontWeight: '900' }]}>{tab}</Text>
                  {searchTab === tab && <View style={[styles.searchTabUnderline, { backgroundColor: vibe.primary }]} />}
                </TouchableOpacity>
              ))}
            </View>
          )}

          {searchQuery.length <= 1 && (
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false} 
              contentContainerStyle={styles.categoryList}
            >
              {CATEGORIES.map(cat => {
                const isActive = activeCategory.name === cat.name;
                const catColor = cat.color || vibe.primary;
                return (
                  <TouchableOpacity 
                    key={cat.name} 
                    onPress={() => handleCategoryPress(cat)}
                    style={[styles.categoryTab, isActive && { borderColor: catColor + '88' }]}
                  >
                    {isActive ? (
                      <LinearGradient
                        colors={[catColor, vibe.secondary]}
                        style={StyleSheet.absoluteFill}
                        start={{x: 0, y: 0}}
                        end={{x: 1, y: 1}}
                      />
                    ) : (
                      <View style={styles.categoryTabInactive} />
                    )}
                    <View style={styles.categoryContent}>
                      <MaterialCommunityIcons 
                        name={cat.icon} 
                        size={14} 
                        color={isActive ? '#fff' : 'rgba(255,255,255,0.4)'} 
                        style={{ marginRight: 6 }}
                      />
                      <Text style={[styles.categoryText, isActive && { color: '#fff', fontWeight: 'bold' }]}>
                        {cat.name}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </>
      </BlurView>

      <ScrollView 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: tabBarPad }}
        onScrollBeginDrag={() => setHiddenByScroll(true)}
        onMomentumScrollEnd={() => setHiddenByScroll(false)}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={vibe.primary} />
        }
      >
        {/* Sentient Discovery Prompt */}
        <TouchableOpacity style={styles.sentientPrompt}>
           <BlurView intensity={15} tint="dark" style={styles.sentientPromptInner}>
              <View style={styles.promptIcon}>
                 <MaterialCommunityIcons name="molecule" size={24} color="#00CCFF" />
              </View>
              <View style={styles.promptTextContainer}>
                 <Text style={styles.promptTitle}>SENTIENT DISCOVERY ACTIVE</Text>
                 <Text style={styles.promptSubtitle}>Synchronizing your neural frequency...</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.2)" />
           </BlurView>
        </TouchableOpacity>
        {/* Multi-Dimensional Search Results */}
        {searchQuery.length > 1 && (
          <View style={styles.searchResultsContainer}>
            {searching ? (
               <ActivityIndicator size="large" color={vibe.primary} style={{ marginTop: 40 }} />
            ) : (
              <>
                {(searchTab === 'TOP' || searchTab === 'USERS') && userResults.length > 0 && (
                  <View style={styles.resultSection}>
                    <Text style={styles.sectionTitle}>IDENTITIES</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.userResultsList}>
                      {userResults.map(user => (
                        <TouchableOpacity 
                          key={user.user_id || user.id} 
                          style={styles.userCard}
                          onPress={() => navigation.navigate('UserProfile', { userId: user.id })}
                        >
                          <View style={styles.userAvatarContainer}>
                            <SafeAvatar uri={user.avatar_url} style={styles.userAvatar} />
                            {(user.verified || user.artist_verified) && (
                              <View style={[styles.verifiedBadgeMini, { backgroundColor: user.artist_verified ? '#00FF99' : vibe.primary }]}>
                                <Ionicons name="checkmark" size={8} color="#000" />
                              </View>
                            )}
                          </View>
                          <Text style={styles.userUsername} numberOfLines={1}>@{user.username}</Text>
                          <Text style={styles.userName} numberOfLines={1}>{user.full_name || 'Twin User'}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {(searchTab === 'TOP' || searchTab === 'VIBES') && videoResults.length > 0 && (
                  <View style={styles.resultSection}>
                    <Text style={styles.sectionTitle}>VIBE NODES</Text>
                    <View style={styles.grid}>
                       {videoResults.map((v, i) => (
                         <DiscoverGridItem key={v.id || i} index={i} video={v} navigation={navigation} />
                       ))}
                    </View>
                  </View>
                )}

                {canAccessLive && (searchTab === 'TOP' || searchTab === 'LIVE') && liveResults.length > 0 && (
                  <View style={styles.resultSection}>
                    <Text style={styles.sectionTitle}>LIVE TRANSMISSIONS</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.liveList}>
                       {liveResults.map(creator => (
                         <TouchableOpacity 
                           key={creator.user_id || creator.id} 
                           style={styles.liveCard}
                           onPress={() => navigation.navigate('Camera', { simulateLive: true, creator })}
                         >
                           <View style={styles.livePreview}>
                             <SafeAvatar uri={creator.avatar} style={styles.liveAvatarLarge} />
                             <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} style={styles.liveGradient} />
                             <View style={styles.liveBadge}>
                               <Text style={styles.liveBadgeText}>LIVE</Text>
                             </View>
                           </View>
                           <Text style={styles.liveUsername} numberOfLines={1}>@{creator.username}</Text>
                         </TouchableOpacity>
                       ))}
                    </ScrollView>
                  </View>
                )}

                {userResults.length === 0 && videoResults.length === 0 && liveResults.length === 0 && (
                  <View style={styles.emptyContainer}>
                    <Text style={styles.noResultsText}>No results manifested for "{searchQuery}".</Text>
                  </View>
                )}
              </>
            )}
            <View style={styles.searchDivider} />
          </View>
        )}
        {discoverLoading && discoverVideos.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#00CCFF" />
            <Text style={styles.loadingText}>SYNCHRONIZING DIMENSIONS...</Text>
          </View>
        ) : (
          <>
            {/* Live Now Section */}
            {canAccessLive && liveCreators.length > 0 && (
              <View style={styles.liveSection}>
                <View style={styles.sectionHeader}>
                  <View style={styles.liveIndicator}>
                    <View style={styles.liveDot} />
                    <Text style={styles.liveTitle}>LIVE NOW</Text>
                  </View>
                  <TouchableOpacity>
                    <Text style={styles.seeAllText}>SEE ALL</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.liveList}>
                  {liveCreators.map(creator => (
                    <TouchableOpacity 
                      key={creator.user_id || creator.id} 
                      style={styles.liveCard}
                      onPress={() => navigation.navigate('Camera', { simulateLive: true, creator })}
                    >
                      <View style={styles.livePreview}>
                        <SafeAvatar uri={creator.avatar} style={styles.liveAvatarLarge} />
                        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} style={styles.liveGradient} />
                        <View style={styles.liveBadge}>
                          <Text style={styles.liveBadgeText}>LIVE</Text>
                        </View>
                        <View style={styles.viewerBadgeDiscover}>
                          <Ionicons name="eye" size={10} color="#fff" />
                          <Text style={styles.viewerCountDiscover}>{formatNumber(creator.viewers)}</Text>
                        </View>
                      </View>
                      <Text style={styles.liveUsername} numberOfLines={1}>@{creator.username}</Text>
                      <Text style={styles.liveDescription} numberOfLines={1}>{creator.title}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
            {discoverVideos.length === 0 ? (
              <View style={styles.emptyContainer}>
                <MaterialCommunityIcons name="broadcast-off" size={64} color="rgba(255,255,255,0.1)" />
                <Text style={styles.emptyTitle}>NO VIBRATIONS DETECTED</Text>
                <Text style={styles.emptySubtitle}>Be the first to post a trend in {activeCategory.name}! 🍀</Text>
              </View>
            ) : (
              <>
            {/* Trending Top Section (Prioritizing Apple Music Manifestations) */}
            <View key="trending-top-section" style={styles.trendingTopContainer}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>TRENDING TOP</Text>
                <View style={styles.musicBadge}>
                  <MaterialCommunityIcons name="apple" size={12} color="#fff" />
                  <Text style={styles.musicBadgeText}>MUSIC PULSE</Text>
                </View>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trendingTopList}>
                {discoverVideos
                  .filter(v => v.music_id || v.music_name !== 'Original Sound')
                  .slice(0, 8)
                  .map((v, i) => (
                    <TouchableOpacity 
                      key={`trending-top-${v.id || i}`}
                      style={[styles.trendingTopCard, { width: width * 0.85 }]}
                      onPress={() => navigation.navigate('MainTabs', { screen: 'Home', params: { initialVideoId: v.id } })}
                    >
                      <TrendingPreviewCard video={v} navigation={navigation} isMini={true} />
                    </TouchableOpacity>
                  ))}
              </ScrollView>
            </View>

          {/* Rising Creators Section */}
          <View key="rising-section">
            {risingCreators.length > 0 && (
              <View style={styles.risingSection}>
                <Text style={styles.sectionTitle}>RISING CREATORS</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.creatorList}>
                  {risingCreators.map(creator => (
                    <TouchableOpacity key={creator.user_id || creator.id} style={styles.creatorCard}>
                      <LinearGradient
                        colors={['#FF3399', '#00CCFF']}
                        style={styles.avatarGlow}
                        start={{x: 0, y: 0}}
                        end={{x: 1, y: 1}}
                      >
                        <SafeAvatar uri={creator.avatar_url || DEFAULT_AVATAR} style={styles.creatorAvatar} />
                      </LinearGradient>
                      <Text style={styles.creatorName} numberOfLines={1}>@{creator.username}</Text>
                      <View style={styles.risingBadge}>
                        <Ionicons name="trending-up" size={8} color="#00FFCC" />
                        <Text style={styles.risingBadgeText}>RISING</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>

            {/* Trending Tags Section */}
            {trendingTags.map((item, index) => (
              <View key={`tag-section-${index}`} style={styles.tagSection}>
                <View style={styles.tagHeader}>
                  <View style={styles.tagInfo}>
                    <LinearGradient colors={['#FF3399', '#00CCFF']} style={styles.tagIcon} start={{x: 0, y: 0}} end={{x: 1, y: 1}}>
                      <Text style={styles.tagIconText}>#</Text>
                    </LinearGradient>
                    <View>
                      <Text style={styles.tagName}>{item.tag.substring(1)}</Text>
                      <Text style={styles.tagSubtitle}>{item.reason}</Text>
                    </View>
                  </View>
                </View>

                <FlashList
                  horizontal
                  data={item.videos}
                  estimatedItemSize={120}
                  keyExtractor={(v, idx) => `tag-${index}-${v.id || idx}`}
                  renderItem={({ item: v }) => <DiscoverThumbnail video={v} navigation={navigation} />}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.thumbList}
                />
              </View>
            ))}

            <View key="explore-grid-section">
              <Text style={styles.sectionTitle}>EXPLORE DIMENSIONS</Text>
              <View style={styles.grid}>
                {discoverVideos
                  .filter(v => 
                    !searchQuery || 
                    (v.caption && v.caption.toLowerCase().includes(searchQuery.toLowerCase())) ||
                    (v.user?.username && v.user.username.toLowerCase().includes(searchQuery.toLowerCase()))
                  )
                  .map((v, i) => (
                    <DiscoverGridItem key={v.id || `grid-${i}`} index={i} video={v} navigation={navigation} />
                  ))}
              </View>
              {/* Floating Tab Bar Cleansing Spacer */}
              <View style={{ height: 120 }} />
            </View>
          </>
        )}
      </>
    )}
  </ScrollView>
</View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 51, 153, 0.1)',
    backgroundColor: 'rgba(10, 10, 31, 0.4)',
    zIndex: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 20,
    marginBottom: 5
  },
  musicBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 51, 153, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 153, 0.3)'
  },
  musicBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 204, 255, 0.08)',
    height: 50,
    borderRadius: 25,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.2)',
    marginBottom: 20,
    shadowColor: '#00CCFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5
  },
  sentientBtn: {
    marginLeft: 10,
    borderRadius: 12,
    overflow: 'hidden'
  },
  sentientBtnInner: {
    padding: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.3)'
  },
  sentientPrompt: {
    marginHorizontal: 20,
    marginTop: 10,
    marginBottom: 20,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  sentientPromptInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 16
  },
  promptIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 204, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  promptTextContainer: {
    flex: 1
  },
  promptTitle: {
    color: '#00CCFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5
  },
  promptSubtitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 12,
    marginTop: 2
  },
  userSearchContainer: {
    marginTop: 10,
    marginBottom: 20,
  },
  userResultsList: {
    paddingLeft: 20,
    paddingRight: 20,
    gap: 15,
    paddingVertical: 10,
  },
  userCard: {
    width: 100,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 20,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  userAvatarContainer: {
    position: 'relative',
    marginBottom: 8,
  },
  userAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  userUsername: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    marginBottom: 2,
  },
  userName: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    fontWeight: '600',
  },
  noResultsText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 13,
    textAlign: 'center',
    marginVertical: 20,
    fontStyle: 'italic',
  },
  searchDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginHorizontal: 20,
    marginTop: 20,
  },
  searchTabs: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 15
  },
  searchTab: {
    paddingVertical: 10,
    paddingHorizontal: 15,
    alignItems: 'center'
  },
  searchTabActive: {},
  searchTabText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1
  },
  searchTabTextActive: {
    color: '#fff'
  },
  searchTabUnderline: {
    position: 'absolute',
    bottom: 0,
    width: 20,
    height: 2,
    borderRadius: 1
  },
  searchResultsContainer: {
    marginTop: 10
  },
  resultSection: {
    marginBottom: 30
  },
  verifiedBadgeMini: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#000',
  },
  scanBtn: { padding: 5 },
  categoryList: { gap: 10, paddingBottom: 5 },
  versionManifest: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 15, opacity: 0.4 },
  versionText: { color: '#fff', fontSize: 7, fontWeight: '900', letterSpacing: 2 },
  versionDot: { width: 3, height: 3, borderRadius: 1.5 },
  categoryTab: {
    height: 42,
    paddingHorizontal: 24,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  categoryTabInactive: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  categoryContent: {
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 1,
  },
  categoryText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    fontWeight: '800',
  },
  loadingContainer: {
    height: DISCOVERY_EMPTY_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
  },
  emptyContainer: {
    height: DISCOVERY_EMPTY_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 20,
  },
  emptySubtitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  previewCard: {
    height: PREVIEW_HEIGHT,
    backgroundColor: '#111',
  },
  previewGradient: {
    ...StyleSheet.absoluteFillObject,
    height: '50%',
    top: '50%',
  },
  previewContent: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
  },
  trendingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 6,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  trendingBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  previewTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 15,
  },
  previewFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewUser: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  previewAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  previewUsername: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  systemTag: {
    color: '#00CCFF',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  previewStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  previewStatText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
    fontWeight: '800',
  },
  risingSection: { marginTop: 30 },
  creatorList: { paddingLeft: 20, gap: 15 },
  creatorCard: { alignItems: 'center', width: 80 },
  avatarGlow: {
    width: 64,
    height: 64,
    borderRadius: 32,
    padding: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  creatorAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: '#000',
  },
  creatorName: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
    width: '100%',
    textAlign: 'center',
  },
  risingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 4,
  },
  risingBadgeText: {
    color: '#00FFCC',
    fontSize: 8,
    fontWeight: '900',
  },
  tagSection: { marginTop: 35 },
  tagHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 15,
  },
  tagInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tagIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tagIconText: { color: '#fff', fontSize: 20, fontWeight: '900' },
  tagName: { color: '#fff', fontSize: 17, fontWeight: '800', letterSpacing: -0.5 },
  tagSubtitle: { color: 'rgba(255,255,255,0.4)', fontSize: 12, marginTop: 2 },
  thumbList: { paddingLeft: 20 },
  videoThumb: {
    width: 140,
    height: 200,
    marginRight: 15,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden',
    backgroundColor: '#111',
  },
  thumbImage: { width: '100%', height: '100%' },
  thumbGradient: { ...StyleSheet.absoluteFillObject },
  bgAura: { 
    position: 'absolute', 
    backgroundColor: '#FF3399', 
    opacity: 0.05 
  },
  thumbStats: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  thumbStatText: { color: '#fff', fontSize: 10, fontWeight: '900' },
  reasonBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255, 51, 153, 0.8)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  reasonText: { color: '#fff', fontSize: 7, fontWeight: '900', letterSpacing: 0.5 },
  sectionTitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
    marginLeft: 20,
    marginBottom: 15,
    textTransform: 'uppercase',
  },
  trendingTopContainer: {
    marginTop: 15,
    marginBottom: 25,
  },
  trendingTopList: {
    paddingLeft: 20,
    gap: 15,
  },
  trendingTopCard: {
    height: 140,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#111',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  previewCardMini: {
    height: 140,
    borderRadius: 18,
    marginHorizontal: 5,
  },
  previewContentMini: {
    bottom: 20,
    left: 20,
    right: 20,
  },
  previewTitleMini: {
    fontSize: 16,
    marginBottom: 10,
    fontWeight: '800',
  },
  previewAvatarMini: {
    width: 24,
    height: 24,
  },
  previewUsernameMini: {
    fontSize: 11,
  },
  previewStatTextMini: {
    fontSize: 9,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 15, gap: 10 },
  gridItem: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden',
    backgroundColor: '#111',
  },
  gridImage: { width: '100%', height: '100%' },
  gridStats: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gridStatText: { color: '#fff', fontSize: 9, fontWeight: '900' },
  liveSection: { marginTop: 10, marginBottom: 30 },
  sectionHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 20, 
    marginBottom: 15 
  },
  liveIndicator: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FF3333' },
  liveTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontWeight: '900', letterSpacing: 2 },
  seeAllText: { color: '#00CCFF', fontSize: 10, fontWeight: '800' },
  liveList: { paddingLeft: 20, gap: 15 },
  liveCard: { width: 140 },
  livePreview: { 
    width: 140, 
    height: 180, 
    borderRadius: 20, 
    overflow: 'hidden', 
    backgroundColor: '#111', 
    borderWidth: 1, 
    borderColor: 'rgba(255,255,255,0.05)' 
  },
  liveAvatarLarge: { width: '100%', height: '100%' },
  liveGradient: { ...StyleSheet.absoluteFillObject },
  liveBadge: { 
    position: 'absolute', 
    top: 10, 
    left: 10, 
    backgroundColor: '#FF3333', 
    paddingHorizontal: 8, 
    paddingVertical: 4, 
    borderRadius: 6 
  },
  liveBadgeText: { color: '#fff', fontSize: 8, fontWeight: '900' },
  viewerBadgeDiscover: { 
    position: 'absolute', 
    bottom: 10, 
    left: 10, 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.4)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  viewerCountDiscover: { color: '#fff', fontSize: 9, fontWeight: '800' },
  liveUsername: { color: '#fff', fontSize: 12, fontWeight: '900', marginTop: 10 },
  liveDescription: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '700', marginTop: 2 },
});

export default DiscoveryFeed;
