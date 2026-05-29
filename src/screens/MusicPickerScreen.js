import i18n from '../i18n';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  FlatList, 
  Image, 
  Dimensions,
  Animated,
  StatusBar,
  ActivityIndicator,
  ScrollView,
  Platform,
  useWindowDimensions
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { appleMusicService } from '../services/appleMusicService';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useAudioPlayer } from 'expo-audio';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import { useVideoStore } from '../store/useVideoStore';
import { useAuthStore } from '../store/useAuthStore';
import { supabase } from '../utils/supabase';
import { HapticEngine } from '../utils/HapticEngine';
import Reanimated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withRepeat, 
  withTiming, 
  withSequence,
  interpolateColor
} from 'react-native-reanimated';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const CATEGORIES = [
  { id: 'for-you', name: 'FOR YOU' },
  { id: 'trending', name: 'TRENDING' },
  { id: 'independent', name: 'INDEPENDENT' },
  { id: 'new-releases', name: 'NEW RELEASES' },
  { id: 'hip-hop', name: 'HIP HOP' },
  { id: 'r&b', name: 'R&B' },
  { id: 'pop', name: 'POP' },
];



const ResonanceAura = ({ active, color }) => {
  const scale = useSharedValue(0.9);
  const opacity = useSharedValue(0.2);

  useEffect(() => {
    if (active) {
      scale.value = withRepeat(withTiming(1.1, { duration: 1500 }), -1, true);
      opacity.value = withRepeat(withTiming(0.4, { duration: 1500 }), -1, true);
    } else {
      scale.value = 0.9;
      opacity.value = 0;
    }
  }, [active]);

  const auraStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
    borderColor: color,
  }));

  return <Reanimated.View style={[styles.resonanceAura, auraStyle]} />;
};

const WaveIndicator = ({ active }) => {
  const anims = useRef([...Array(3)].map(() => new Animated.Value(4))).current;

  useEffect(() => {
    if (active) {
      const animations = anims.map((anim, i) => 
        Animated.loop(
          Animated.sequence([
            Animated.timing(anim, { toValue: 12 + i * 4, duration: 400 + i * 100, useNativeDriver: false }),
            Animated.timing(anim, { toValue: 4, duration: 400 + i * 100, useNativeDriver: false }),
          ])
        )
      );
      animations.forEach(a => a.start());
      return () => animations.forEach(a => a.stop());
    }
  }, [active]);

  return (
    <View style={styles.playingIndicator}>
      {anims.map((anim, i) => (
        <Animated.View key={i} style={[styles.waveBar, { height: anim }]} />
      ))}
    </View>
  );
};

const MusicPickerScreen = ({ navigation, route }) => {
  const bloggerArtistSound = route?.params?.bloggerArtistSound === true;
  const cameraInitialMode = route?.params?.cameraInitialMode || 'SHORTS';
  const { width, height } = useWindowDimensions();
  const IS_WIDE = width > 550;
  const COLUMN_COUNT = IS_WIDE ? 3 : 2;
  const CARD_WIDTH = (width - 32 - (COLUMN_COUNT - 1) * 12) / COLUMN_COUNT;

  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const isAuthorized = profile?.apple_music_connected;
  
  const [search, setSearch] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [tracks, setTracks] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('for-you');
  const [playingTrack, setPlayingTrack] = useState(null);
  const [categories, setCategories] = useState(CATEGORIES);
  const [explicitFilter, setExplicitFilter] = useState(true);
  const [startTime, setStartTime] = useState(0);
  const { setGlobalPause, lastRefresh } = useVideoStore();
  
  // Next-Gen Audio Player Manifest
  const audioPlayer = useAudioPlayer(playingTrack?.url || null);
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const playerAnim = useRef(new Animated.Value(200)).current;

  useEffect(() => {
    setGlobalPause(true);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 1200,
      useNativeDriver: true,
    }).start();

    fetchCategories();
    fetchData();

    return () => {
      setGlobalPause(false);
      // Feature 6: Hardened Audio Lifecycle (Guard against native shared object loss)
      try {
        if (audioPlayer && typeof audioPlayer.pause === 'function') {
          audioPlayer.pause();
        }
      } catch (e) {
        console.log('[MusicPicker] Safe cleanup: Audio player already released.');
      }
    };
  }, [audioPlayer]);

  useEffect(() => {
    fetchData();
  }, [selectedCategory]);

  useEffect(() => {
    if (bloggerArtistSound) {
      setSelectedCategory('independent');
    }
  }, [bloggerArtistSound]);

  useEffect(() => {
    setStartTime(0);
    try {
      if (playingTrack) {
        audioPlayer.play();
        Animated.spring(playerAnim, {
          toValue: 0,
          tension: 40,
          friction: 8,
          useNativeDriver: true,
        }).start();
      } else {
        audioPlayer.pause();
        Animated.timing(playerAnim, {
          toValue: 200,
          duration: 400,
          useNativeDriver: true,
        }).start();
      }
    } catch (e) {
      console.warn('[MusicPicker] Audio command failed (likely native object loss):', e.message);
    }
  }, [playingTrack]);

  const fetchCategories = async () => {
    // Neural Discovery: Using hardcoded primary categories for v2.8.7 stability
    setCategories(CATEGORIES);
  };

  const fetchData = useCallback(async () => {
    try {
      setIsSearching(true);
      let data = [];
      
      switch (selectedCategory) {
        case 'independent': {
          const { data: dbTracks, error } = await supabase
            .from('artist_tracks')
            .select(`*, profiles(username)`)
            .eq('status', 'APPROVED')
            .order('created_at', { ascending: false });

          if (error) throw error;
          data = (dbTracks || []).map(track => ({
            id: track.id,
            artistTrackId: track.id,
            title: track.title,
            artist: `@${track.profiles?.username || 'Twin Artist'}`,
            cover: track.cover_url || 'https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/public/system_assets/twin_placeholder.png',
            url: track.audio_url,
            popularity: 70,
            manifest_count: track.total_streams || 0,
            source: 'artist_catalog',
          }));
          break;
        }
        case 'trending':
          data = await appleMusicService.getTrendingTracks();
          break;
        case 'new-releases':
          data = await appleMusicService.getNewReleases();
          break;
        case 'hip-hop':
          data = await appleMusicService.getGenreTracks('18'); // Hip-Hop/Rap
          break;
        case 'r&b':
          data = await appleMusicService.getGenreTracks('15'); // R&B/Soul
          break;
        case 'pop':
          data = await appleMusicService.getGenreTracks('14'); // Pop
          break;
        case 'for-you':
        default:
          data = await appleMusicService.getTrendingTracks();
          break;
      }

      // Neural Sync: Fetching Real-Time Trending Stats
      let statsMap = {};
      if (selectedCategory !== 'independent' && data.length > 0) {
        const trackIds = data.map(t => t.id);
        const { data: stats } = await supabase
          .from('music_manifest')
          .select('apple_music_id, manifest_count')
          .in('apple_music_id', trackIds);

        statsMap = (stats || []).reduce((acc, curr) => {
          acc[curr.apple_music_id] = curr.manifest_count;
          return acc;
        }, {});
      }

      const enrichedData = data.map(track => {
        const baseResonance = track.popularity || 75;
        const randomness = Math.floor(Math.random() * 15);
        const compatibility = Math.min(99, baseResonance + randomness);

        return {
          ...track,
          manifest_count: selectedCategory === 'independent' ? (track.manifest_count || 0) : (statsMap[track.id] || 0),
          compatibility
        };
      });

      setTracks(enrichedData || []);
    } catch (e) {
      setTracks([]);
    } finally {
      setIsSearching(false);
    }
  }, [selectedCategory]);

  const searchTimeout = useRef(null);

  const handleSearch = (text) => {
    setSearch(text);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);

    // Tactile Feedback: Trigger light impact during neural search
    if (text.length % 3 === 0) {
      HapticEngine.impact('LIGHT');
    }

    if (text.length > 2) {
      searchTimeout.current = setTimeout(async () => {
        setIsSearching(true);
        try {
          const results = await appleMusicService.searchTracks(text);
          setTracks(results || []);
        } catch (e) {
          setTracks([]);
        } finally {
          setIsSearching(false);
        }
      }, 500);
    } else if (text.length === 0) {
      fetchData();
    }
  };

  const togglePlay = (item) => {
    if (playingTrack?.id === item.id) {
      setPlayingTrack(null);
      return;
    }

    HapticEngine.notification('SUCCESS');
    if (!item.url) return;
    setPlayingTrack(item);
  };

  const renderTrackItem = ({ item }) => {
    const isPlaying = playingTrack?.id === item.id;
    return (
      <TouchableOpacity 
        style={[styles.trackItem, isPlaying && styles.trackItemActive]} 
        onPress={() => togglePlay(item)}
        activeOpacity={0.7}
      >
        <View style={styles.trackThumbContainer}>
          <Image source={{ uri: item.cover }} style={styles.trackThumb} />
          {isPlaying && (
            <>
              <ResonanceAura active={isPlaying} color="#00CCFF" />
              <View style={styles.thumbOverlay}>
                <WaveIndicator active={isPlaying} />
              </View>
            </>
          )}
        </View>
        
        <View style={styles.trackInfo}>
          <View style={styles.titleRow}>
            <Text style={styles.trackTitle} numberOfLines={1}>{item.title}</Text>
            {item.popularity > 80 && (
              <View style={styles.explicitBadge}>
                <Text style={styles.explicitText}>E</Text>
              </View>
            )}
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.trackMeta} numberOfLines={1}>
              {item.artist} • {item.manifest_count > 1000 ? `${(item.manifest_count / 1000).toFixed(1)}k` : item.manifest_count} reels
            </Text>
            <View style={styles.resonanceMiniBadge}>
              <Ionicons name="pulse" size={10} color="#00CCFF" />
              <Text style={styles.resonanceMiniText}>{item.compatibility}%</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity style={styles.bookmarkBtn} onPress={() => HapticEngine.impact('LIGHT')}>
          <Ionicons name="bookmark-outline" size={22} color="#fff" />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  const PrismaticFeaturedCard = () => {
    if (tracks.length === 0) return null;
    const featured = tracks[0];
    
    const glowValue = useSharedValue(0);
    useEffect(() => {
      glowValue.value = withRepeat(
        withTiming(1, { duration: 3000 }),
        -1,
        true
      );
    }, []);

    const animatedGlow = useAnimatedStyle(() => ({
      opacity: glowValue.value * 0.5 + 0.3,
      transform: [{ scale: 1 + glowValue.value * 0.1 }]
    }));

    return (
      <TouchableOpacity 
        style={styles.featuredCard}
        onPress={() => togglePlay(featured)}
      >
        <Reanimated.View style={[styles.prismaticGlow, animatedGlow]} />
        <Image source={{ uri: featured.cover }} style={styles.featuredBg} blurRadius={10} />
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} style={styles.featuredOverlay} />
        <View style={styles.featuredContent}>
          <Image source={{ uri: featured.cover }} style={styles.featuredThumb} />
          <View style={styles.featuredText}>
            <Text style={styles.featuredTitle}>{featured.title}</Text>
            <View style={styles.featuredArtistRow}>
               <View style={styles.explicitBadge}>
                 <Text style={styles.explicitText}>E</Text>
               </View>
               <Text style={styles.featuredArtist}>{featured.artist}</Text>
            </View>
          </View>
          <View style={styles.featuredBadge}>
            <Ionicons name="sparkles" size={12} color="#fff" />
            <Text style={styles.featuredBadgeText}>{i18n.t('featured')}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={['#0f0f0f', '#1a0b2e', '#0b1a2e']}
        style={StyleSheet.absoluteFill}
        start={{x: 0, y: 0}}
        end={{x: 1, y: 1}}
      />
      
      <View style={[styles.atmosphere, { backgroundColor: '#FF3399', top: -150, right: -100, opacity: 0.15 }]} />
      <View style={[styles.atmosphere, { backgroundColor: '#00CCFF', bottom: -150, left: -100, opacity: 0.15 }]} />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <TouchableOpacity 
              style={styles.backButton} 
              onPress={() => navigation.goBack()}
            >
              <Ionicons name="chevron-back" size={28} color="#fff" />
            </TouchableOpacity>
            <View style={styles.searchBarWrapper}>
              <Ionicons name="search" size={18} color="rgba(255,255,255,0.4)" style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search frequencies..."
                placeholderTextColor="rgba(255,255,255,0.4)"
                value={search}
                onChangeText={handleSearch}
              />
              <TouchableOpacity onPress={() => {
                HapticEngine.impact('LIGHT');
                setExplicitFilter(!explicitFilter);
              }}>
                <Ionicons 
                  name={explicitFilter ? "shield-checkmark" : "shield-outline"} 
                  size={20} 
                  color={explicitFilter ? "#00CCFF" : "rgba(255,255,255,0.4)"} 
                />
              </TouchableOpacity>
              {search.length > 0 && (
                <TouchableOpacity onPress={() => handleSearch('')}>
                  <Ionicons name="close-circle" size={18} color="rgba(255,255,255,0.4)" />
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>

        <View style={styles.tabsContainer}>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false} 
            contentContainerStyle={styles.tabsScroll}
          >
            {categories.map(cat => (
              <TouchableOpacity 
                key={cat.id} 
                onPress={() => {
                  HapticEngine.impact('MEDIUM');
                  setSelectedCategory(cat.id);
                }}
                style={[styles.tabItem, selectedCategory === cat.id && styles.tabItemActive]}
              >
                <Text style={[styles.tabText, selectedCategory === cat.id && styles.tabTextActive]}>
                  {cat.name.charAt(0) + cat.name.slice(1).toLowerCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <Animated.FlatList
          data={tracks.filter(t => !explicitFilter || t.popularity <= 80)}
          renderItem={renderTrackItem}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          style={{ opacity: fadeAnim }}
          ListHeaderComponent={() => (
            <>
              <PrismaticFeaturedCard />
              
              {Platform.OS === 'ios' && !profile?.apple_music_connected && (
                <TouchableOpacity 
                  style={[styles.syncBanner, styles.syncBannerApple]}
                  onPress={() => navigation.navigate('AppleMusicLink')}
                >
                  <LinearGradient
                    colors={['#FF2D55', '#121212']}
                    style={styles.bannerGradient}
                    start={{x:0, y:0}} end={{x:1, y:1}}
                  >
                    <View style={styles.bannerInfo}>
                      <Text style={styles.bannerTitle}>{i18n.t('sync_apple_music')}</Text>
                      <Text style={styles.bannerSubtitle}>{i18n.t('connect_for_high_fidelity_catalog_access')}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#fff" />
                  </LinearGradient>
                </TouchableOpacity>
              )}
            </>
          )}
          ListEmptyComponent={() => (
            <View style={styles.loader}>
              <ActivityIndicator size="large" color="#00CCFF" />
              <Text style={styles.loaderText}>{i18n.t('calibrating_frequencies')}</Text>
            </View>
          )}
        />
      </SafeAreaView>

      <Animated.View style={[styles.consoleContainer, { transform: [{ translateY: playerAnim }] }]}>
        <BlurView intensity={120} tint="dark" style={styles.consoleBlur}>
          <LinearGradient 
            colors={['rgba(0,204,255,0.05)', 'transparent']} 
            style={StyleSheet.absoluteFill} 
            start={{x:0, y:0}} end={{x:0, y:1}}
          />
          {playingTrack && (
            <View style={styles.consoleContentWrapper}>
              {/* Row 1: Track Details & Primary Actions */}
              <View style={styles.consoleMainRow}>
                <View style={styles.consoleLeft}>
                  <Image source={{ uri: playingTrack.cover }} style={styles.consoleCover} />
                  <View style={styles.consoleInfo}>
                    <Text style={styles.consoleTitle} numberOfLines={1}>{playingTrack.title}</Text>
                    <Text style={styles.consoleArtist} numberOfLines={1}>{playingTrack.artist}</Text>
                  </View>
                </View>
                
                <View style={styles.consoleRight}>
                  <TouchableOpacity onPress={() => togglePlay(playingTrack)} style={styles.consolePlay}>
                    <Ionicons name="pause" size={24} color="#fff" />
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={styles.pickButton}
                    onPress={() => {
                      HapticEngine.notification('SUCCESS');
                      const selectedMusic = { ...playingTrack, startTime };
                      if (bloggerArtistSound) {
                        navigation.navigate('Camera', {
                          selectedMusic,
                          initialMode: cameraInitialMode,
                          isTwinShort: true,
                          bloggerArtistSound: true,
                        });
                      } else {
                        navigation.navigate('Camera', { selectedMusic });
                      }
                    }}
                  >
                    <LinearGradient colors={['#00CCFF', '#0066FF']} style={styles.pickGradient}>
                      <Text style={styles.pickText}>{i18n.t('select')}</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Row 2: Granular Timeline Scrubber */}
              <View style={styles.trimmerContainer}>
                <View style={styles.trimmerHeader}>
                  <Text style={styles.trimmerTitle}>{i18n.t('select_audio_starting_point')}</Text>
                  <Text style={styles.trimmerValue}>Starts at: 00:{startTime < 10 ? '0' : ''}{startTime}s</Text>
                </View>
                
                {/* Custom Interactive Tap Track */}
                <TouchableOpacity 
                  style={styles.scrubberTouchable} 
                  activeOpacity={1} 
                  onPress={(e) => {
                    const locationX = e.nativeEvent.locationX;
                    const trackWidth = SCREEN_WIDTH - 64; 
                    const percentage = Math.max(0, Math.min(1, locationX / trackWidth));
                    const selectedTime = Math.round(percentage * 25);
                    setStartTime(selectedTime);
                    HapticEngine.impact('LIGHT');
                    try {
                      audioPlayer.seekTo(selectedTime);
                    } catch (err) {
                      console.warn('Seek failed:', err.message);
                    }
                  }}
                >
                  <View style={styles.scrubberTrack}>
                    <View style={[styles.scrubberFill, { width: `${(startTime / 25) * 100}%` }]} />
                    <View style={[styles.scrubberKnob, { left: `${(startTime / 25) * 100}%` }]} />
                  </View>
                </TouchableOpacity>

                {/* Quick Start Selector Pills */}
                <View style={styles.quickStartRow}>
                  {[0, 5, 10, 15, 20, 25].map((time) => {
                    const isSelected = startTime === time;
                    return (
                      <TouchableOpacity
                        key={time}
                        style={[styles.quickStartPill, isSelected && styles.quickStartPillActive]}
                        onPress={() => {
                          setStartTime(time);
                          HapticEngine.impact('MEDIUM');
                          try {
                            audioPlayer.seekTo(time);
                          } catch (err) {
                            console.warn('Seek failed:', err.message);
                          }
                        }}
                      >
                        <Text style={[styles.quickStartText, isSelected && styles.quickStartTextActive]}>
                          {time}s
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>
          )}
        </BlurView>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  atmosphere: {
    position: 'absolute',
    width: 400,
    height: 400,
    borderRadius: 200,
  },
  safeArea: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  headerTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backButton: { padding: 4 },
  searchBarWrapper: { 
    flex: 1, 
    height: 44, 
    borderRadius: 22, 
    backgroundColor: 'rgba(255,255,255,0.06)', 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, color: '#fff', fontSize: 16, height: '100%' },
  tabTextActive: { color: '#000' },
  tabsContainer: { height: 48 },
  tabsScroll: { paddingHorizontal: 16, alignItems: 'center' },
  tabItem: { 
    paddingHorizontal: 20, 
    height: 36, 
    justifyContent: 'center', 
    borderRadius: 18, 
    marginRight: 10, 
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  tabItemActive: { 
    backgroundColor: '#fff',
    borderColor: '#fff',
  },
  tabText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  listContent: { paddingBottom: 180 },
  trackItem: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingVertical: 12, 
    paddingHorizontal: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  trackItemActive: { backgroundColor: 'rgba(255,51,153,0.1)' },
  trackThumbContainer: { width: 56, height: 56, borderRadius: 4, overflow: 'hidden', backgroundColor: '#333' },
  trackThumb: { width: 56, height: 56 },
  thumbOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center' },
  trackInfo: { flex: 1, marginLeft: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trackTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  explicitBadge: { backgroundColor: '#333', paddingHorizontal: 4, paddingVertical: 1, borderRadius: 2 },
  explicitText: { color: '#888', fontSize: 10, fontWeight: '800' },
  trackMeta: { color: '#8e8e8e', fontSize: 14, marginTop: 2 },
  bookmarkBtn: { padding: 8 },
  featuredCard: { 
    margin: 16, 
    height: 140, 
    borderRadius: 20, 
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  featuredBg: { ...StyleSheet.absoluteFillObject },
  featuredOverlay: { ...StyleSheet.absoluteFillObject },
  featuredContent: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 20 },
  featuredThumb: { 
    width: 100, 
    height: 100, 
    borderRadius: 12, 
    borderWidth: 2, 
    borderColor: 'rgba(255,255,255,0.3)' 
  },
  featuredText: { marginLeft: 20, flex: 1 },
  featuredTitle: { color: '#fff', fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  featuredArtistRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  featuredArtist: { color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: '600' },
  syncBanner: { marginHorizontal: 16, height: 60, borderRadius: 10, overflow: 'hidden', marginBottom: 16 },
  bannerGradient: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  bannerInfo: { flex: 1 },
  bannerTitle: { color: '#fff', fontSize: 14, fontWeight: '800' },
  bannerSubtitle: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  consoleContainer: { position: 'absolute', bottom: 40, left: 16, right: 16, height: 175, borderRadius: 20, overflow: 'hidden', backgroundColor: 'rgba(28,28,28,0.92)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  consoleBlur: { flex: 1, padding: 16 },
  consoleContentWrapper: { flex: 1, flexDirection: 'column', justifyContent: 'space-between' },
  consoleMainRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  consoleLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  consoleCover: { width: 44, height: 44, borderRadius: 6 },
  consoleInfo: { marginLeft: 12, flex: 1 },
  consoleTitle: { color: '#fff', fontSize: 14, fontWeight: '800' },
  consoleArtist: { color: '#8e8e8e', fontSize: 12, marginTop: 1 },
  consoleRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  consolePlay: { padding: 6 },
  pickButton: { height: 34, paddingHorizontal: 14, borderRadius: 8, overflow: 'hidden' },
  pickGradient: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  pickText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  
  trimmerContainer: { marginTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)', paddingTop: 10 },
  trimmerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  trimmerTitle: { color: '#8e8e8e', fontSize: 9, fontWeight: '900', letterSpacing: 1.5 },
  trimmerValue: { color: '#00CCFF', fontSize: 10, fontWeight: '900' },
  scrubberTouchable: { width: '100%', height: 20, justifyContent: 'center' },
  scrubberTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.08)', position: 'relative' },
  scrubberFill: { height: '100%', borderRadius: 2, backgroundColor: '#00CCFF' },
  scrubberKnob: { position: 'absolute', top: -4, width: 12, height: 12, borderRadius: 6, backgroundColor: '#fff', marginLeft: -6, shadowColor: '#00CCFF', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.8, shadowRadius: 4 },
  
  quickStartRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  quickStartPill: { paddingVertical: 4, paddingHorizontal: 12, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.03)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  quickStartPillActive: { backgroundColor: 'rgba(0,204,255,0.12)', borderColor: '#00CCFF' },
  quickStartText: { color: '#8e8e8e', fontSize: 10, fontWeight: '800' },
  quickStartTextActive: { color: '#00CCFF', fontWeight: '900' },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 60 },
  loaderText: { color: '#8e8e8e', fontSize: 12, marginTop: 12 },
  waveBar: { width: 2, backgroundColor: '#fff', borderRadius: 1 },
  prismaticGlow: {
    position: 'absolute',
    top: -50,
    left: -50,
    right: -50,
    bottom: -50,
    backgroundColor: '#00CCFF',
    borderRadius: 100,
    opacity: 0.3,
  },
  featuredBadge: {
    position: 'absolute',
    top: 15,
    right: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  featuredBadgeText: { color: '#fff', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  resonanceMiniBadge: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: 'rgba(0,204,255,0.1)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10 },
  resonanceMiniText: { color: '#00CCFF', fontSize: 10, fontWeight: '900' },
  featuredBadge: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, alignSelf: 'flex-start', marginBottom: 4 },
  featuredBadgeText: { color: '#fff', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  resonanceBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, backgroundColor: 'rgba(0,204,255,0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, alignSelf: 'flex-start' },
  resonanceText: { color: '#00CCFF', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  resonanceAura: {
    position: 'absolute',
    top: -4,
    left: -4,
    right: -4,
    bottom: -4,
    borderWidth: 2,
    borderRadius: 8,
    zIndex: -1,
  },
});

export default MusicPickerScreen;
