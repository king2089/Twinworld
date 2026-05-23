import i18n from '../i18n';
import React, { useRef, useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, useWindowDimensions, Text, Platform, InteractionManager, TouchableOpacity } from 'react-native';
import { useVideoStore } from '../store/useVideoStore';
import { useShallow } from 'zustand/react/shallow';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { FlashList } from '@shopify/flash-list';
import { useTabBarStore } from '../store/useTabBarStore';
import VideoItem from './VideoItem';
import { useAuthStore } from '../store/useAuthStore';
import { canAccessLiveFeatures } from '../utils/liveAccess';

export default function ForYouFeed({ 
  videos: videosProp,
  activeTab = 'foryou', 
  navigation, 
  source = 'feed_for_you', 
  emptyTitle = 'Feed is empty', 
  emptySubtitle = 'Be the first to post a vibe! 🍀',
  onRefresh: onRefreshProp,
  onEndReached: onEndReachedProp,
  loading: loadingProp
}) {
  const { height: windowHeight } = useWindowDimensions();
  const user = useAuthStore(state => state?.user);
  const profile = useAuthStore(state => state?.profile);
  const canAccessLive = canAccessLiveFeatures(user, profile);
  const storeVideos = useVideoStore(state => state?.videos ?? []);
  const storeLoading = useVideoStore(state => state?.loading ?? false);
  const fetchVideos = useVideoStore(state => state?.fetchVideos);
  
  const videos = videosProp !== undefined ? videosProp : storeVideos;
  const loading = loadingProp !== undefined ? loadingProp : storeLoading;
  
  const [containerHeight, setContainerHeight] = useState(windowHeight);
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [isScrolling, setIsScrolling] = useState(false);
  const flashListRef = useRef(null);

  useEffect(() => {
    InteractionManager.runAfterInteractions(() => {
      fetchVideos(activeTab);
    });
  }, [fetchVideos, activeTab]);

  const onRefresh = useCallback(async () => {
    if (onRefreshProp) {
      onRefreshProp();
    } else {
      InteractionManager.runAfterInteractions(async () => {
        await fetchVideos(activeTab);
      });
    }
  }, [onRefreshProp, fetchVideos, activeTab]);

  const onEndReached = useCallback(() => {
    if (onEndReachedProp) {
      onEndReachedProp();
    } else {
      // Neural Pagination Manifest: Implement when store supports offset
      console.log('[ForYouFeed] Pulse End Reached');
    }
  }, [onEndReachedProp]);

  const onLayout = (event) => {
    const { height } = event.nativeEvent.layout;
    if (height > 0) {
      setContainerHeight(height);
    }
  };

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 80,
  }).current;

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems && viewableItems.length > 0) {
      const firstVisible = viewableItems[0];
      if (firstVisible.index !== null) {
        setActiveVideoIndex(firstVisible.index);
      }
    }
  }).current;

  const scrollToNext = useCallback(() => {
    if (activeVideoIndex < videos.length - 1) {
      flashListRef.current?.scrollToIndex({
        index: activeVideoIndex + 1,
        animated: true,
      });
    }
  }, [activeVideoIndex, videos.length]);

  const renderItem = useCallback(({ item, index }) => {
    const isPreloading = Math.abs(index - activeVideoIndex) <= 1;
    
    return (
      <VideoItem 
        video={item} 
        isActive={index === activeVideoIndex && !isScrolling} 
        isPreloading={isPreloading}
        isPaused={false} 
        navigation={navigation}
        containerHeight={containerHeight}
        source={source}
        onAutoScroll={scrollToNext}
      />
    );
  }, [activeVideoIndex, isScrolling, containerHeight, navigation, source, scrollToNext]);

  const ListEmpty = useCallback(() => {
    if (loading) return null;
    const isLiveTab = activeTab === 'live' && canAccessLive;

    return (
      <View style={[styles.emptyContainer, { height: containerHeight - 100 }]}>
        <LinearGradient
          colors={isLiveTab ? ['rgba(255, 51, 153, 0.12)', 'transparent', 'rgba(0, 180, 255, 0.12)'] : ['rgba(255, 51, 153, 0.05)', 'rgba(0, 204, 255, 0.05)']}
          style={StyleSheet.absoluteFill}
        />
        
        <BlurView intensity={Platform.OS === 'ios' ? 40 : 20} tint="dark" style={styles.emptyGlassCard}>
          {isLiveTab ? (
            // ─── LIVE EMPTY STATE (TikTok-style) ───
            <>
              {/* Pulsing broadcast icon */}
              <View style={styles.emptyIconWrapper}>
                <View style={styles.liveEmptyPulseOuter} />
                <View style={styles.liveEmptyPulseInner} />
                <MaterialCommunityIcons name="broadcast" size={72} color="#FF3399" />
              </View>

              {/* LIVE badge */}
              <View style={styles.liveBadgeRow}>
                <View style={styles.liveDot} />
                <Text style={styles.liveBadgeText}>{i18n.t('live')}</Text>
              </View>

              <Text style={styles.liveEmptyTitle}>{i18n.t('no_one_is_live_right_now')}</Text>
              <Text style={styles.liveEmptySubtitle}>
                When someone goes live, they'll appear here.{`\n`}Check back soon or be the first!
              </Text>

              {/* Go Live CTA */}
              <TouchableOpacity 
                onPress={() => navigation.navigate('Camera', { initialMode: 'LIVE' })}
                style={styles.emptyActionBtn}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={['#FF3399', '#7B2FFF']}
                  start={{x: 0, y: 0}}
                  end={{x: 1, y: 1}}
                  style={styles.emptyActionGradient}
                >
                  <MaterialCommunityIcons name="broadcast" size={16} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.emptyActionText}>{i18n.t('go_live_now_1')}</Text>
                </LinearGradient>
              </TouchableOpacity>

              {/* Refresh hint */}
              <Text style={styles.liveRefreshHint}>{i18n.t('pull_down_to_refresh')}</Text>
            </>
          ) : (
            // ─── REGULAR FEED EMPTY STATE ───
            <>
              <View style={[styles.emptyIconWrapper]}>
                <View style={[styles.emptyIconPulse, { backgroundColor: 'rgba(0, 204, 255, 0.1)' }]} />
                <MaterialCommunityIcons name="video-outline" size={80} color="rgba(255,255,255,0.4)" />
              </View>
              <Text style={styles.emptyTitle}>{emptyTitle.toUpperCase()}</Text>
              <Text style={styles.emptySubtitle}>{emptySubtitle}</Text>
            </>
          )}
        </BlurView>
      </View>
    );
  }, [loading, containerHeight, emptyTitle, emptySubtitle, activeTab, navigation]);

  return (
    <View style={styles.container} onLayout={onLayout}>
      <FlashList
        ref={flashListRef}
        data={videos || []}
        renderItem={renderItem}
        keyExtractor={item => item?.id?.toString() || Math.random().toString()}
        pagingEnabled={true}
        snapToInterval={containerHeight}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum={true}
        scrollEventThrottle={16}
        estimatedItemSize={containerHeight}
        overrideItemLayout={(layout) => {
          layout.size = containerHeight;
        }}
        showsVerticalScrollIndicator={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        removeClippedSubviews={true} // Enabled for both platforms for better memory management
        onRefresh={onRefresh}
        refreshing={loading}
        onEndReached={onEndReached}
        onEndReachedThreshold={2}
        drawDistance={windowHeight} // Reduced drawDistance to 1 screen height to minimize background buffering
        onScrollBeginDrag={() => {
          setIsScrolling(true);
          useTabBarStore.getState().setHiddenByScroll(true);
        }}
        onMomentumScrollEnd={() => {
          setIsScrolling(false);
          useTabBarStore.getState().setHiddenByScroll(false);
        }}
        ListEmptyComponent={ListEmpty}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  emptyContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyIconWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  emptyIconPulse: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 51, 153, 0.05)',
  },
  emptyGlassCard: {
    padding: 32,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.02)',
    alignItems: 'center',
    width: '90%',
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    textShadowColor: 'rgba(255, 51, 153, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  emptySubtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 16,
    marginTop: 12,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: '80%',
  },
  emptyActionBtn: {
    marginTop: 30,
    width: '100%',
    height: 54,
    borderRadius: 27,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  emptyActionGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyActionText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
});


