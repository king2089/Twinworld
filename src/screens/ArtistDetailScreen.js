import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  Image, 
  TouchableOpacity, 
  Dimensions, 
  Animated, 
  ActivityIndicator,
  StatusBar
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { appleMusicService } from '../services/appleMusicService';
import { useTheme } from '../hooks/useTheme';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';

const { width, height } = Dimensions.get('window');

const ArtistDetailScreen = ({ route, navigation }) => {
  const { artistId, initialData } = route.params;
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  
  const [loading, setLoading] = useState(true);
  const [artist, setArtist] = useState(initialData || null);
  const [topTracks, setTopTracks] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [activeTrack, setActiveTrack] = useState(null);
  
  const scrollY = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fetchArtistData();
  }, [artistId]);

  const fetchArtistData = async () => {
    setLoading(true);
    try {
      const [details, tracks, albumData] = await Promise.all([
        appleMusicService.getArtistDetails(artistId),
        appleMusicService.getArtistTopTracks(artistId),
        appleMusicService.getArtistAlbums(artistId)
      ]);
      
      if (details) setArtist(details);
      setTopTracks(tracks);
      setAlbums(albumData);
    } catch (error) {
      console.error('Fetch Artist Data Error:', error);
    } finally {
      setLoading(false);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true
      }).start();
    }
  };

  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 200],
    outputRange: [0, 1],
    extrapolate: 'clamp'
  });

  const imageScale = scrollY.interpolate({
    inputRange: [-100, 0, 200],
    outputRange: [1.2, 1, 1.1],
    extrapolate: 'clamp'
  });

  const handleTrackPress = (track) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveTrack(track.id === activeTrack ? null : track.id);
  };

  if (loading && !artist) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Synchronizing Artist Neural Profile...</Text>
      </View>
    );
  }

  const artistImage = artist?.images?.[0]?.url;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="light-content" />
      
      {/* Sticky Header */}
      <Animated.View style={[
        styles.stickyHeader, 
        { 
          paddingTop: insets.top,
          opacity: headerOpacity,
          backgroundColor: colors.background,
          borderBottomColor: colors.border,
        }
      ]}>
        <Text style={[styles.stickyTitle, { color: colors.textPrimary }]}>{artist?.name.toUpperCase()}</Text>
      </Animated.View>

      <TouchableOpacity 
        style={[styles.backButton, { top: insets.top + 10 }]} 
        onPress={() => navigation.goBack()}
      >
        <BlurView intensity={30} tint="dark" style={styles.backBlur}>
          <Ionicons name="chevron-back" size={24} color="#fff" />
        </BlurView>
      </TouchableOpacity>

      <Animated.ScrollView
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Section */}
        <View style={styles.heroSection}>
          <Animated.Image 
            source={{ uri: artistImage }} 
            style={[styles.heroImage, { transform: [{ scale: imageScale }] }]} 
          />
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.5)', colors.background]}
            style={styles.heroGradient}
          />
          
          <View style={styles.heroContent}>
            <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] }}>
              <Text style={styles.artistName}>{artist?.name}</Text>
              <View style={styles.genreRow}>
                {artist?.genres?.slice(0, 2).map((genre, i) => (
                  <View key={i} style={styles.genreBadge}>
                    <Text style={styles.genreText}>{genre.toUpperCase()}</Text>
                  </View>
                ))}
              </View>
            </Animated.View>
          </View>
        </View>

        <View style={styles.mainContent}>
          {/* Stats Hub */}
          <BlurView intensity={40} tint={isDark ? "dark" : "light"} style={styles.statsCard}>
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: colors.textPrimary }]}>
                APPLE
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>NEURAL SOURCE</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Ionicons name="stats-chart" size={18} color={colors.primary} />
              <Text style={[styles.statLabel, { color: colors.textSecondary, marginTop: 4 }]}>RESISTANCE ACTIVE</Text>
            </View>
          </BlurView>

          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>TOP RESONANCE</Text>
            <TouchableOpacity onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}>
              <Text style={[styles.seeAll, { color: colors.primary }]}>EXPLORE ALL</Text>
            </TouchableOpacity>
          </View>

          {/* Discography Section */}
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false} 
            contentContainerStyle={styles.albumsScroll}
            style={{ marginBottom: 30 }}
          >
            {albums.map((album) => (
              <TouchableOpacity 
                key={album.id} 
                style={styles.albumCard}
                onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
              >
                <Image source={{ uri: album.cover }} style={styles.albumCover} />
                <Text style={[styles.albumTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                  {album.title}
                </Text>
                <Text style={[styles.albumYear, { color: colors.textMuted }]}>
                  {new Date(album.release_date).getFullYear()} • {album.type.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>POPULAR TRACKS</Text>
          </View>

          {/* Top Tracks List */}
          {topTracks.map((track, index) => (
            <TouchableOpacity 
              key={track.id} 
              style={[styles.trackItem, activeTrack === track.id && { backgroundColor: colors.surfaceElevated }]}
              onPress={() => handleTrackPress(track)}
            >
              <Text style={[styles.trackIndex, { color: colors.textMuted }]}>{index + 1}</Text>
              <Image source={{ uri: track.cover }} style={styles.trackCover} />
              <View style={styles.trackInfo}>
                <Text style={[styles.trackTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                  {track.title}
                </Text>
                <Text style={[styles.trackArtist, { color: colors.textSecondary }]}>
                  {track.album}
                </Text>
              </View>
              {activeTrack === track.id ? (
                <View style={styles.playingWave}>
                  <View style={[styles.waveBar, { height: 10, backgroundColor: colors.primary }]} />
                  <View style={[styles.waveBar, { height: 16, backgroundColor: colors.primary }]} />
                  <View style={[styles.waveBar, { height: 12, backgroundColor: colors.primary }]} />
                </View>
              ) : (
                <TouchableOpacity style={styles.trackAction}>
                  <Ionicons name="play-circle" size={24} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          ))}

          <TouchableOpacity 
            style={styles.appleButton}
            onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}
          >
            <LinearGradient
              colors={['#FF2D55', '#000']}
              style={styles.appleGradient}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 1}}
            >
              <MaterialCommunityIcons name="apple" size={20} color="#fff" />
              <Text style={styles.appleButtonText}>OPEN IN APPLE MUSIC</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </Animated.ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 20,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  stickyHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    borderBottomWidth: 1,
  },
  stickyTitle: {
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 3,
    marginTop: 35,
  },
  backButton: {
    position: 'absolute',
    left: 20,
    zIndex: 20,
  },
  backBlur: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  heroSection: {
    height: height * 0.55,
    width: '100%',
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  heroGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '60%',
  },
  heroContent: {
    position: 'absolute',
    bottom: 40,
    left: 24,
    right: 24,
  },
  artistName: {
    color: '#fff',
    fontSize: 48,
    fontWeight: '900',
    letterSpacing: -1,
  },
  genreRow: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 8,
  },
  genreBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  genreText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  mainContent: {
    paddingHorizontal: 20,
    paddingBottom: 60,
  },
  statsCard: {
    flexDirection: 'row',
    padding: 24,
    borderRadius: 24,
    marginTop: -30,
    marginBottom: 30,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  statLabel: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  seeAll: {
    fontSize: 11,
    fontWeight: '800',
  },
  albumsScroll: {
    paddingRight: 20,
    gap: 16,
  },
  albumCard: {
    width: 140,
  },
  albumCover: {
    width: 140,
    height: 140,
    borderRadius: 16,
    marginBottom: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  albumTitle: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 2,
  },
  albumYear: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  trackItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginBottom: 8,
  },
  trackIndex: {
    width: 24,
    fontSize: 12,
    fontWeight: '700',
  },
  trackCover: {
    width: 48,
    height: 48,
    borderRadius: 8,
    marginRight: 16,
  },
  trackInfo: {
    flex: 1,
  },
  trackTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  trackArtist: {
    fontSize: 12,
    marginTop: 2,
    opacity: 0.6,
  },
  playingWave: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  waveBar: {
    width: 3,
    borderRadius: 1.5,
  },
  trackAction: {
    padding: 4,
  },
  appleButton: {
    marginTop: 40,
    borderRadius: 30,
    overflow: 'hidden',
  },
  appleGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 12,
  },
  appleButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
  },
});

export default ArtistDetailScreen;
