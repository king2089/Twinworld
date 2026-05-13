import React, { useRef, useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, useWindowDimensions, Text, Platform, InteractionManager } from 'react-native';
import { useVideoStore } from '../store/useVideoStore';
import { useShallow } from 'zustand/react/shallow';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { FlashList } from '@shopify/flash-list';
import VideoItem from './VideoItem';

export default function ForYouFeed({ 
  activeTab = 'foryou', 
  navigation, 
  source = 'feed_for_you', 
  emptyTitle = 'Feed is empty', 
  emptySubtitle = 'Be the first to post a vibe! 🍀',
  onRefresh: onRefreshProp,
  onEndReached: onEndReachedProp
}) {
  const { height: windowHeight } = useWindowDimensions();
  const { videos, loading, fetchVideos } = useVideoStore(useShallow(state => ({
    videos: state.videos,
    loading: state.loading,
    fetchVideos: state.fetchVideos
  })));
  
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
      await fetchVideos(activeTab);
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
    itemVisiblePercentThreshold: 50,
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

  const renderItem = useCallback(({ item, index }) => (
    <VideoItem 
      video={item} 
      isActive={index === activeVideoIndex && !isScrolling} 
      isPaused={false} 
      navigation={navigation}
      containerHeight={containerHeight}
      source={source}
      onAutoScroll={scrollToNext}
    />
  ), [activeVideoIndex, isScrolling, containerHeight, navigation, source, scrollToNext]);

  const ListEmpty = useCallback(() => {
    if (loading) return null;
    return (
      <View style={[styles.emptyContainer, { height: containerHeight - 100 }]}>
        <LinearGradient
          colors={['rgba(255, 51, 153, 0.05)', 'rgba(0, 204, 255, 0.05)']}
          style={StyleSheet.absoluteFill}
        />
        <BlurView intensity={Platform.OS === 'ios' ? 20 : 10} style={styles.emptyGlassCard}>
          <View style={styles.emptyIconWrapper}>
            <View style={styles.emptyIconPulse} />
            <Ionicons name="videocam-outline" size={80} color="rgba(255,255,255,0.2)" />
          </View>
          <Text style={styles.emptyTitle}>{emptyTitle}</Text>
          <Text style={styles.emptySubtitle}>{emptySubtitle}</Text>
        </BlurView>
      </View>
    );
  }, [loading, containerHeight, emptyTitle, emptySubtitle]);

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
        estimatedItemSize={windowHeight}
        showsVerticalScrollIndicator={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        removeClippedSubviews={Platform.OS === 'android'}
        onRefresh={onRefresh}
        refreshing={loading}
        onEndReached={onEndReached}
        onEndReachedThreshold={2}
        drawDistance={windowHeight * 2} // Prefetch only 2 screens ahead to save RAM
        onScrollBeginDrag={() => setIsScrolling(true)}
        onMomentumScrollEnd={() => setIsScrolling(false)}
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
  },
});


