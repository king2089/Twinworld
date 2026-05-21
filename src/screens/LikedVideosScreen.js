import i18n from '../i18n';
import React, { useEffect, useState, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  TouchableOpacity, 
  Dimensions, 
  ActivityIndicator,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useVideoStore } from '../store/useVideoStore';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../hooks/useTheme';
import { NeuralBlur } from '../components/NeuralBlur';
import { LinearGradient } from 'expo-linear-gradient';
import ProfileVideoPreview from '../components/ProfileVideoPreview';

const { width } = Dimensions.get('window');
const COLUMN_COUNT = 3;
const ITEM_SIZE = width / COLUMN_COUNT;

/**
 * LikedVideosScreen - A high-fidelity manifestation of the user's liked content.
 * Synchronized with the high-performance 'user_liked_videos' database view.
 */
const LikedVideosScreen = ({ navigation, route }) => {
  const { vibe, isDark } = useTheme();
  const authUser = useAuthStore(state => state?.user);
  const targetUserId = route.params?.userId || authUser?.id;
  const fetchLikedVideos = useVideoStore(state => state?.fetchLikedVideos);
  
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    if (!targetUserId) return;
    setLoading(true);
    const data = await fetchLikedVideos(targetUserId);
    setVideos(data || []);
    setLoading(false);
  }, [targetUserId, fetchLikedVideos]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity 
      style={styles.gridItem}
      onPress={() => navigation.navigate('VideoDetail', { videoId: item.id, video: item })}
    >
      <ProfileVideoPreview 
        videoUrl={item.video_url} 
        thumbnailUrl={item.thumbnail_url} 
        style={styles.gridImage} 
      />
      <LinearGradient colors={['transparent', 'rgba(0,0,0,0.7)']} style={styles.gridOverlay}>
        <View style={styles.itemStats}>
          <Ionicons name="heart" size={10} color={vibe.primary} />
          <Text style={styles.statText}>{item.likes || 0}</Text>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#000', isDark ? '#1a001a' : '#0a0a0a']} style={StyleSheet.absoluteFill} />
      
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{i18n.t('liked_vibrations')}</Text>
          <View style={{ width: 40 }} />
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={vibe.primary} />
            <Text style={styles.loadingText}>{i18n.t('syncing_with_the_neural_record')}</Text>
          </View>
        ) : (
          <FlatList
            data={videos}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
            numColumns={COLUMN_COUNT}
            contentContainerStyle={styles.listContent}
            onRefresh={onRefresh}
            refreshing={refreshing}
            ListEmptyComponent={() => (
              <View style={styles.emptyContainer}>
                <Ionicons name="heart-dislike-outline" size={60} color="rgba(255,255,255,0.1)" />
                <Text style={styles.emptyText}>{i18n.t('no_likes_manifested_yet')}</Text>
                <TouchableOpacity 
                  style={[styles.discoveryButton, { borderColor: vibe.primary }]}
                  onPress={() => navigation.navigate('MainTabs', { screen: 'Discover' })}
                >
                  <Text style={[styles.discoveryText, { color: vibe.primary }]}>{i18n.t('explore_dimensions')}</Text>
                </TouchableOpacity>
              </View>
            )}
          />
        )}
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    height: 60,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 3,
  },
  listContent: {
    paddingBottom: 40,
  },
  gridItem: {
    width: ITEM_SIZE,
    height: ITEM_SIZE * 1.5,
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
    justifyContent: 'flex-end',
    padding: 8,
  },
  itemStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 4,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: 'rgba(255,255,255,0.4)',
    marginTop: 15,
    fontSize: 12,
    letterSpacing: 1,
  },
  emptyContainer: {
    flex: 1,
    height: 500,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 20,
    letterSpacing: 1,
  },
  discoveryButton: {
    marginTop: 30,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  discoveryText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
  },
});

export default LikedVideosScreen;
