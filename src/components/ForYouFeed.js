import i18n from '../i18n';
import React, { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  StyleSheet,
  useWindowDimensions,
  Text,
  Platform,
  InteractionManager,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useVideoStore } from '../store/useVideoStore';
import { useShallow } from 'zustand/react/shallow';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { FlashList } from '@shopify/flash-list';
import { useTabBarStore } from '../store/useTabBarStore';
import VideoItem from './VideoItem';
import LiveFeedCard from './liveTab/LiveFeedCard';
import { useAuthStore } from '../store/useAuthStore';
import { useNeuralStore } from '../store/useNeuralStore';
import { canJoinLiveFeatures } from '../utils/liveAccess';
import { prefetchFeedVideoItem } from '../utils/resolveFeedVideoUri';
import { getUltraSpeedFeedPlan } from '../config/ultraSpeedConfig';
import { probeNetworkSpeed } from '../utils/networkSpeedHint';
import LiveEyebrow from './liveTab/LiveEyebrow';
import { liveTab50Type } from './liveTab/liveTab50Theme';
import { useLiveLayout } from '../hooks/useLiveLayout';
import { getAppPerformanceProfile } from '../utils/appPerformance';

export default function ForYouFeed({ 
  videos: videosProp,
  activeTab = 'foryou', 
  navigation, 
  source = 'feed_for_you', 
  emptyTitle = 'Feed is empty', 
  emptySubtitle = 'Be the first to post a vibe! 🍀',
  onEmptyAction,
  emptyActionLabel,
  onRefresh: onRefreshProp,
  onEndReached: onEndReachedProp,
  loading: loadingProp,
  initialVideoId = null,
  onInitialVideoHandled,
  scrollToStreamId = null,
  scrollToStreamKey = null,
  onScrollToStreamHandled,
  onFeedScrollOffset,
  useLiveFeedCard = false,
  skipInternalFetch = false,
  contentWidth,
  fullScreen = false,
  extraBottomPadding = 0,
}) {
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const liveLayout = useLiveLayout();
  const liveCardTopInset = fullScreen ? liveLayout.feedTopInset : 0;
  const user = useAuthStore(state => state?.user);
  const profile = useAuthStore(state => state?.profile);
  const canJoinLive = canJoinLiveFeatures(user);
  const isTwinShortFeed = source === 'twin_short';
  const isDiscoveryTab = activeTab === 'discovery';
  const storeVideos = useVideoStore((state) =>
    isTwinShortFeed
      ? (state?.twinShortVideos ?? [])
      : isDiscoveryTab
        ? (state?.discoverVideos ?? [])
        : (state?.videos ?? []),
  );
  const storeLoading = useVideoStore((state) =>
    isTwinShortFeed
      ? (state?.twinShortLoading ?? false)
      : isDiscoveryTab
        ? (state?.discoverLoading ?? false)
        : (state?.loading ?? false),
  );
  const fetchMainVideos = useVideoStore((state) => state?.fetchVideos);
  const fetchDiscoverVideos = useVideoStore((state) => state?.fetchDiscoverVideos);
  const fetchTwinShortVideos = useVideoStore((state) => state?.fetchTwinShortVideos);
  const feedHasMore = useVideoStore((state) => {
    if (isTwinShortFeed) return state?.twinShortFeedHasMore ?? true;
    if (isDiscoveryTab) return state?.discoverFeedHasMore ?? false;
    return state?.feedHasMore ?? true;
  });

  const isParentControlled = videosProp !== undefined;
  const videos = isParentControlled ? videosProp : storeVideos;
  const displayVideos = useMemo(() => {
    if (!isTwinShortFeed) return videos || [];
    return (videos || []).filter((v) => v.is_twin_short === true);
  }, [videos, isTwinShortFeed]);
  const loading = loadingProp !== undefined ? loadingProp : storeLoading;
  const neuralConfig = useNeuralStore((s) => s.config);
  const perf = useMemo(() => getAppPerformanceProfile(neuralConfig), [neuralConfig]);
  const [networkTick, setNetworkTick] = useState(0);
  const speedPlan = useMemo(
    () => getUltraSpeedFeedPlan(profile, neuralConfig),
    [profile?.ultra_speed_enabled, neuralConfig?.SYSTEM?.ultra_speed_enabled, networkTick],
  );
  const ultraSpeed = speedPlan.enabled;

  useEffect(() => {
    if (!ultraSpeed) return undefined;
    const runProbe = async () => {
      await probeNetworkSpeed(true);
      setNetworkTick((t) => t + 1);
    };
    runProbe();
    const id = setInterval(runProbe, 45_000);
    return () => clearInterval(id);
  }, [ultraSpeed]);
  
  const [containerHeight, setContainerHeight] = useState(windowHeight);

  useEffect(() => {
    if (fullScreen && windowHeight > 0) {
      setContainerHeight(windowHeight);
    }
  }, [fullScreen, windowHeight]);
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [isScrolling, setIsScrolling] = useState(false);
  const flashListRef = useRef(null);
  const initialSeekDoneRef = useRef(null);

  useEffect(() => {
    if (!initialVideoId) {
      initialSeekDoneRef.current = null;
    }
  }, [initialVideoId]);

  useEffect(() => {
    if (activeTab === 'live' && scrollToStreamId) return;
    setActiveVideoIndex(0);
    setIsScrolling(false);
    const t = setTimeout(() => {
      try {
        flashListRef.current?.scrollToOffset({ offset: 0, animated: false });
      } catch (_) {}
    }, 0);
    return () => clearTimeout(t);
  }, [activeTab, scrollToStreamId]);

  useEffect(() => {
    if (!initialVideoId || !displayVideos?.length) return;
    if (initialSeekDoneRef.current === initialVideoId) return;

    const idx = displayVideos.findIndex(
      (v) => String(v?.id) === String(initialVideoId),
    );
    if (idx < 0) return;

    initialSeekDoneRef.current = initialVideoId;
    const timer = setTimeout(() => {
      try {
        flashListRef.current?.scrollToIndex({ index: idx, animated: false });
        setActiveVideoIndex(idx);
      } catch {
        flashListRef.current?.scrollToOffset?.({
          offset: idx * containerHeight,
          animated: false,
        });
        setActiveVideoIndex(idx);
      }
      onInitialVideoHandled?.();
    }, 120);

    return () => clearTimeout(timer);
  }, [
    initialVideoId,
    displayVideos,
    containerHeight,
    onInitialVideoHandled,
  ]);

  useEffect(() => {
    if (!scrollToStreamId || !displayVideos?.length || containerHeight <= 0) return;

    const idx = displayVideos.findIndex((v) => String(v?.id) === String(scrollToStreamId));
    if (idx < 0) return;

    let cancelled = false;
    let attempts = 0;

    const scrollToLive = () => {
      if (cancelled) return;
      attempts += 1;
      const offset = idx * containerHeight;

      try {
        flashListRef.current?.scrollToOffset({ offset, animated: attempts > 1 });
        setActiveVideoIndex(idx);
        setIsScrolling(false);
        onScrollToStreamHandled?.();
        return;
      } catch (_) {}

      try {
        flashListRef.current?.scrollToIndex({
          index: idx,
          animated: attempts > 1,
          viewPosition: 0,
        });
        setActiveVideoIndex(idx);
        setIsScrolling(false);
        onScrollToStreamHandled?.();
        return;
      } catch (_) {}

      if (attempts < 5) {
        setTimeout(scrollToLive, 120 * attempts);
      } else {
        onScrollToStreamHandled?.();
      }
    };

    const timer = setTimeout(scrollToLive, 50);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    scrollToStreamId,
    scrollToStreamKey,
    displayVideos,
    // scrollNonce (scrollToStreamKey) re-triggers scroll on repeated rail taps
    containerHeight,
    onScrollToStreamHandled,
  ]);

  useEffect(() => {
    if (skipInternalFetch || isParentControlled) return undefined;
    InteractionManager.runAfterInteractions(() => {
      if (isTwinShortFeed) {
        fetchTwinShortVideos?.();
      } else if (isDiscoveryTab) {
        fetchDiscoverVideos?.('All', user?.id);
      } else if (activeTab !== 'live') {
        fetchMainVideos?.(activeTab);
      }
    });
    return undefined;
  }, [skipInternalFetch, isParentControlled, isTwinShortFeed, isDiscoveryTab, fetchMainVideos, fetchDiscoverVideos, fetchTwinShortVideos, activeTab, user?.id]);

  const onRefresh = useCallback(async () => {
    if (onRefreshProp) {
      onRefreshProp();
    } else {
      InteractionManager.runAfterInteractions(async () => {
        if (isTwinShortFeed) {
          await fetchTwinShortVideos?.();
        } else if (isDiscoveryTab) {
          await fetchDiscoverVideos?.('All', user?.id);
        } else {
          await fetchMainVideos?.(activeTab);
        }
      });
    }
  }, [onRefreshProp, isTwinShortFeed, isDiscoveryTab, fetchMainVideos, fetchDiscoverVideos, fetchTwinShortVideos, activeTab, user?.id]);

  const onEndReached = useCallback(() => {
    if (onEndReachedProp) {
      onEndReachedProp();
    } else if (!loading && feedHasMore) {
      if (isTwinShortFeed) {
        fetchTwinShortVideos?.(true);
      } else if (isDiscoveryTab) {
        // Discovery feed is RPC ranked; refresh rather than paging for now.
        fetchDiscoverVideos?.('All', user?.id);
      } else {
        fetchMainVideos?.(activeTab, null, true);
      }
    }
  }, [
    onEndReachedProp,
    loading,
    feedHasMore,
    isTwinShortFeed,
    isDiscoveryTab,
    fetchMainVideos,
    fetchDiscoverVideos,
    fetchTwinShortVideos,
    activeTab,
    user?.id,
  ]);

  const onLayout = (event) => {
    const { height } = event.nativeEvent.layout;
    if (height <= 0) return;
    setContainerHeight(fullScreen ? Math.max(height, windowHeight) : height);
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

  useEffect(() => {
    if (!displayVideos?.length) return;

    const posterEnd = Math.min(displayVideos.length, activeVideoIndex + 3);
    for (let i = activeVideoIndex; i < posterEnd; i += 1) {
      prefetchFeedVideoItem(displayVideos[i], {
        postersOnly: true,
        priority: i === activeVideoIndex ? 'high' : 'low',
      });
    }

    if (!ultraSpeed || perf.feedLite) return;

    const start = activeVideoIndex + 1;
    const end = Math.min(displayVideos.length, start + speedPlan.prefetchAhead);
    for (let i = start; i < end; i += 1) {
      prefetchFeedVideoItem(displayVideos[i], {
        aggressive: speedPlan.aggressive,
        postersOnly: speedPlan.postersOnlyPrefetch,
        priority: i === start ? 'high' : 'low',
      });
    }
    const current = displayVideos[activeVideoIndex];
    if (current) {
      prefetchFeedVideoItem(current, {
        aggressive: speedPlan.aggressive,
        postersOnly: speedPlan.postersOnlyPrefetch,
        priority: 'high',
      });
    }
  }, [activeVideoIndex, displayVideos, ultraSpeed, speedPlan, perf.feedLite]);

  const scrollToNext = useCallback(() => {
    if (activeVideoIndex < displayVideos.length - 1) {
      flashListRef.current?.scrollToIndex({
        index: activeVideoIndex + 1,
        animated: true,
      });
    }
  }, [activeVideoIndex, displayVideos.length]);

  const renderItem = useCallback(({ item, index }) => {
    const isPreloading = Math.abs(index - activeVideoIndex) <= speedPlan.preloadRadius;
    const isActive = index === activeVideoIndex && !isScrolling;

    // Live tab uses `live_streams` rows (not standard videos). Render the live card even if
    // `is_live` is temporarily false due to heartbeat/provisioning jitter — the card itself
    // handles joinability + syncing states.
    if (useLiveFeedCard && item?.id && canJoinLive) {
      return (
        <View style={{ height: containerHeight, width: fullScreen ? windowWidth : undefined }}>
          <LiveFeedCard
            video={item}
            isActive={isActive}
            navigation={navigation}
            containerHeight={containerHeight}
            source={source}
            fullBleed={fullScreen}
            topInset={liveCardTopInset}
          />
        </View>
      );
    }

    return (
      <VideoItem
        video={item}
        isActive={isActive}
        isPreloading={isPreloading}
        isPaused={false}
        navigation={navigation}
        containerHeight={containerHeight}
        source={source}
        onAutoScroll={scrollToNext}
        ultraSpeed={ultraSpeed}
        speedPlan={speedPlan}
        extraBottomPadding={extraBottomPadding}
      />
    );
  }, [
    activeVideoIndex,
    isScrolling,
    containerHeight,
    navigation,
    source,
    scrollToNext,
    speedPlan,
    fullScreen,
    ultraSpeed,
    useLiveFeedCard,
    canJoinLive,
    liveCardTopInset,
    windowWidth,
    extraBottomPadding,
  ]);

  const ListEmpty = useCallback(() => {
    const isLiveTab = activeTab === 'live' && canJoinLive;

    if (loading && isLiveTab) {
      return (
        <View
          style={[
            styles.liveLoadingWrap,
            { height: containerHeight, marginTop: liveCardTopInset },
          ]}
        >
          <ActivityIndicator size="large" color="#FF2D55" />
          <Text style={liveTab50Type.empty}>{i18n.t('live_syncing').toUpperCase()}</Text>
        </View>
      );
    }

    // if (loading) return null; // Removed to prevent pure black screens when loading an empty feed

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
              <LiveEyebrow />
              <View style={styles.emptyIconWrapper}>
                <View style={styles.liveEmptyPulseOuter} />
                <View style={styles.liveEmptyPulseInner} />
                <MaterialCommunityIcons name="broadcast" size={72} color="#FF3399" />
              </View>

              {/* LIVE badge */}
              <View style={styles.liveBadgeRow}>
                <View style={styles.liveDot} />
                <Text style={liveTab50Type.liveTag}>{i18n.t('live').toUpperCase()}</Text>
              </View>

              <Text style={liveTab50Type.emptyTitle}>{i18n.t('no_one_is_live_right_now').toUpperCase()}</Text>
              <Text style={liveTab50Type.empty}>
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
                  <Text style={liveTab50Type.cta}>{i18n.t('go_live_now_1').toUpperCase()}</Text>
                </LinearGradient>
              </TouchableOpacity>

              {/* Refresh hint */}
              <Text style={[liveTab50Type.empty, { marginTop: 16 }]}>
                {i18n.t('pull_down_to_refresh').toUpperCase()}
              </Text>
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
              {onEmptyAction && emptyActionLabel ? (
                <TouchableOpacity onPress={onEmptyAction} style={styles.emptyActionBtn} activeOpacity={0.85}>
                  <LinearGradient
                    colors={['#00F5FF', '#7B2FFF']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.emptyActionGradient}
                  >
                    <MaterialCommunityIcons name="movie-open-play-outline" size={16} color="#fff" style={{ marginRight: 8 }} />
                    <Text style={styles.emptyActionText}>{emptyActionLabel}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              ) : null}
            </>
          )}
        </BlurView>
      </View>
    );
  }, [
    loading,
    containerHeight,
    emptyTitle,
    emptySubtitle,
    emptyActionLabel,
    onEmptyAction,
    activeTab,
    navigation,
    canJoinLive,
    liveCardTopInset,
  ]);

  const listWidth = fullScreen ? windowWidth : contentWidth || undefined;

  return (
    <View
      style={[
        styles.container,
        fullScreen && styles.containerFullScreen,
        listWidth && !fullScreen ? { width: listWidth, alignSelf: 'center' } : null,
        fullScreen ? { width: windowWidth } : null,
      ]}
      onLayout={onLayout}
    >
      <FlashList
        ref={flashListRef}
        data={displayVideos}
        extraData={`${activeTab}-${activeVideoIndex}-${isScrolling}`}
        renderItem={renderItem}
        keyExtractor={item => item?.id?.toString() || Math.random().toString()}
        pagingEnabled={true}
        decelerationRate="fast"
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
        drawDistance={
          ultraSpeed
            ? Math.round(windowHeight * speedPlan.drawScreens)
            : Math.round(windowHeight * perf.feedDrawScreens)
        }
        onScroll={(e) => onFeedScrollOffset?.(e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={perf.feedScrollThrottle}
        onScrollBeginDrag={() => {
          setIsScrolling(true);
          useTabBarStore.getState().setHiddenByScroll(true);
        }}
        onMomentumScrollEnd={() => {
          setIsScrolling(false);
          useTabBarStore.getState().setHiddenByScroll(false);
        }}
        ListEmptyComponent={ListEmpty}
        contentContainerStyle={{ flexGrow: 1 }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  containerFullScreen: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  liveLoadingWrap: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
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
  liveEmptyPulseOuter: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255, 45, 85, 0.08)',
  },
  liveEmptyPulseInner: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(0, 204, 255, 0.06)',
  },
  liveBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 45, 85, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 45, 85, 0.4)',
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF2D55',
  },
});


