import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { View, StyleSheet, Dimensions, StatusBar, Text, TouchableOpacity, Animated, useWindowDimensions, Platform } from 'react-native';
import i18n from '../i18n';
import FeedTabSwitcher from '../components/feed/FeedTabSwitcher';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import ForYouFeed from '../components/ForYouFeed';
import { useMainTabBarInset } from '../hooks/useMainTabBarInset';
import TwinShortScreen from '../screens/TwinShortScreen';
import { useVideoStore } from '../store/useVideoStore';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../hooks/useTheme';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import CommandCenter from '../components/CommandCenter';
import GlowNotchAura from '../components/GlowNotchAura';
import GlowNotchLightShield from '../components/GlowNotchLightShield';
import GlowNotchPill from '../components/GlowNotchPill';
import GlowPresetSheet from '../components/commandCenter/GlowPresetSheet';
import { useGlowPresetApply } from '../hooks/useGlowPresetApply';
import NeuralMenuIcon from '../components/NeuralMenuIcon';
import { useQuantumSync } from '../updates/useQuantumSync';
import { canJoinLiveFeatures } from '../utils/liveAccess';
import { LinearGradient } from 'expo-linear-gradient';
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import { OPEN_COMMAND_CENTER_PARAM } from '../utils/commandCenterNavigation';
import { LinkAppleMusicCard } from '../components/LinkAppleMusicCard';
import LiveTabHeader from '../components/liveTab/LiveTabHeader';
import LiveTabStrip from '../components/liveRoom/LiveTabStrip';
import { useLiveLayout } from '../hooks/useLiveLayout';
import { supabase } from '../utils/supabase';
import { useLiveRoomStore } from '../store/useLiveRoomStore';
import { sortLiveStreams, filterRealLiveStreams } from '../utils/liveStreamSort';
import { useLiveFeedChrome } from '../hooks/useLiveFeedChrome';
import { useLiveGoLiveNotifications } from '../hooks/useLiveGoLiveNotifications';
import { trackLiveEvent, LiveAnalyticsEvents } from '../utils/liveAnalytics';

const PortalManifestation = ({ active }) => {
  const scale = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const rotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (active) {
      Animated.parallel([
        Animated.spring(scale, { toValue: 1.5, friction: 8, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.loop(
          Animated.timing(rotate, { toValue: 1, duration: 1500, useNativeDriver: true })
        )
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(scale, { toValue: 0, duration: 300, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 300, useNativeDriver: true })
      ]).start();
    }
  }, [active]);

  if (!active) return null;

  const rotation = rotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { zIndex: 9999, opacity }]} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: 0.5 }]} />
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Animated.View style={[styles.portalRing, { transform: [{ scale }, { rotate: rotation }] }]}>
          <LinearGradient
            colors={['#00CCFF', '#FF3399', '#7B2FFF']}
            style={StyleSheet.absoluteFill}
          />
          <BlurView intensity={30} tint="dark" style={styles.portalInner} />
        </Animated.View>
        <Animated.View style={[styles.portalCore, { 
          transform: [
            { scale: scale.interpolate({ inputRange: [0, 1.5], outputRange: [0, 0.8] }) }, 
            { rotate: rotate.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-360deg'] }) }
          ] 
        }]}>
           <LinearGradient
            colors={['#FF3399', '#7B2FFF', '#00CCFF']}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>
    </Animated.View>
  );
};

const HomeScreen = ({ navigation, route }) => {
  const { colors } = useTheme();
  const videos = useVideoStore(state => state?.videos ?? []);
  const discoverVideos = useVideoStore(state => state?.discoverVideos ?? []);
  const discoverLoading = useVideoStore(state => state?.discoverLoading ?? false);
  const discoverFeedHasMore = useVideoStore(state => state?.discoverFeedHasMore ?? false);
  const fetchVideos = useVideoStore(state => state?.fetchVideos);
  const fetchDiscoverVideos = useVideoStore(state => state?.fetchDiscoverVideos);
  const loading = useVideoStore(state => state?.loading ?? false);
  const feedHasMore = useVideoStore(state => state?.feedHasMore ?? false);
  const liveStreams = useVideoStore(state => state?.liveStreams ?? []);
  const liveLoading = useVideoStore(state => state?.liveLoading ?? false);
  const fetchLiveStreams = useVideoStore(state => state?.fetchLiveStreams);
  const setGlobalPause = useVideoStore(state => state?.setGlobalPause);
  const portalActive = useVideoStore(state => state?.portalActive);
  
  const user = useAuthStore(state => state?.user);
  const signOut = useAuthStore(state => state?.signOut);
  const profile = useAuthStore(state => state?.profile);
  const remoteConfig = useAuthStore(state => state?.remoteConfig);
  const canJoinLive = canJoinLiveFeatures(user);
  const [feedType, setFeedType] = useState('foryou');
  const [seekVideoId, setSeekVideoId] = useState(null);
  const [scrollToStreamId, setScrollToStreamId] = useState(null);
  const [scrollNonce, setScrollNonce] = useState(0);
  const liveFeedFocusedRef = useRef(false);
  const prevLiveIdsRef = useRef(new Set());
  const [menuVisible, setMenuVisible] = useState(false);
  const [glowPresetSheet, setGlowPresetSheet] = useState({ visible: false, mode: 'day' });
  const isHomeFocused = useIsFocused();
  const { applyDayGlow, applyNightGlow } = useGlowPresetApply();
  const insets = useSafeAreaInsets();
  const feedOverlayBottomPad = useMainTabBarInset(8);
  const showFeedNotchGlow = isHomeFocused && !menuVisible;
  const liveSortMode = useLiveRoomStore((s) => s.liveSortMode);
  const liveRailFilter = useLiveRoomStore((s) => s.liveRailFilter);
  const setLiveRailFilter = useLiveRoomStore((s) => s.setLiveRailFilter);
  const followingLiveStreams = useVideoStore((s) => s.followingLiveStreams ?? []);
  const fetchFollowingLiveStreams = useVideoStore((s) => s.fetchFollowingLiveStreams);
  const hostBroadcastingStreamId = useVideoStore((s) => s.hostBroadcastingStreamId);
  const { chromeOpacity, chromeHeight, onFeedScroll } = useLiveFeedChrome();
  const liveLayout = useLiveLayout();
  const showAppleMusicLink = Platform.OS === 'ios' && !profile?.apple_music_connected;
  const homeTabs = useMemo(() => {
    const tabs = ['following', 'foryou', 'twin_short'];
    return [...new Set(tabs)];
  }, []);
  const { updateAvailable, latestUpdate } = useQuantumSync(profile);

  // Kinetic Audio Management: Kill audio when navigating away
  useFocusEffect(
    useCallback(() => {
      // Screen focused
      setGlobalPause(false);
      return () => {
        // Screen blurred
        setGlobalPause(true);
      };
    }, [setGlobalPause])
  );

  useFocusEffect(
    useCallback(() => {
      if (route.params?.[OPEN_COMMAND_CENTER_PARAM] || route.params?.openCommandCenterTab) {
        setMenuVisible(true);
        if (route.params?.[OPEN_COMMAND_CENTER_PARAM]) {
          navigation.setParams({ [OPEN_COMMAND_CENTER_PARAM]: undefined });
        }
      }
    }, [route.params?.[OPEN_COMMAND_CENTER_PARAM], route.params?.openCommandCenterTab, navigation])
  );

  useFocusEffect(
    useCallback(() => {
      const tab = route.params?.initialFeedType;
      if (tab && ['live', 'following', 'foryou', 'twin_short'].includes(tab)) {
        setFeedType(tab);
        navigation.setParams({ initialFeedType: undefined });
      }
    }, [route.params?.initialFeedType, navigation])
  );

  useFocusEffect(
    useCallback(() => {
      const videoId = route.params?.initialVideoId;
      if (!videoId) return;
      setSeekVideoId(String(videoId));
      setFeedType('foryou');
      navigation.setParams({ initialVideoId: undefined });
    }, [route.params?.initialVideoId, navigation])
  );

  const liveFilterOpts = useMemo(
    () => ({ viewerId: user?.id, broadcastingStreamId: hostBroadcastingStreamId }),
    [user?.id, hostBroadcastingStreamId],
  );

  const filteredLiveStreams = useMemo(() => {
    const real = filterRealLiveStreams(liveStreams, liveFilterOpts);
    return sortLiveStreams(real, liveSortMode);
  }, [liveStreams, liveSortMode, liveFilterOpts]);

  const liveFeedList = useMemo(() => {
    if (liveRailFilter === 'following') {
      return filterRealLiveStreams(followingLiveStreams, liveFilterOpts);
    }
    return filteredLiveStreams;
  }, [liveRailFilter, followingLiveStreams, filteredLiveStreams, liveFilterOpts]);

  const railStreams = liveFeedList;

  const feedVideos = useMemo(() => {
    if (feedType === 'live') return liveFeedList;
    if (feedType === 'discovery') return discoverVideos;
    if (feedType === 'following') return videos;

    const merged = videos;

    if (!seekVideoId) return merged;
    if (merged.some((v) => String(v?.id) === seekVideoId)) return merged;
    const fromDiscover = discoverVideos.find((v) => String(v?.id) === seekVideoId);
    if (fromDiscover) {
      return [fromDiscover, ...merged.filter((v) => String(v?.id) !== seekVideoId)];
    }
    return merged;
  }, [feedType, liveFeedList, discoverVideos, videos, seekVideoId]);

  const focusLiveInFeed = useCallback((streamId) => {
    if (!streamId) return;
    setScrollToStreamId(streamId);
    setScrollNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (feedType !== 'live') {
      liveFeedFocusedRef.current = false;
      prevLiveIdsRef.current = new Set();
      return;
    }
    if (liveLoading) return;
    if (!liveFeedList.length) {
      liveFeedFocusedRef.current = false;
      return;
    }

    const ids = new Set(liveFeedList.map((s) => s.id));
    let newStream = null;
    for (const s of liveFeedList) {
      if (!prevLiveIdsRef.current.has(s.id)) {
        newStream = s;
        break;
      }
    }
    prevLiveIdsRef.current = ids;

    if (newStream) {
      focusLiveInFeed(newStream.id);
      liveFeedFocusedRef.current = true;
      return;
    }

    if (!liveFeedFocusedRef.current) {
      liveFeedFocusedRef.current = true;
      focusLiveInFeed(liveFeedList[0].id);
    }
  }, [feedType, liveLoading, liveFeedList, focusLiveInFeed]);

  useLiveGoLiveNotifications(user?.id, { enabled: Boolean(user?.id) });

  useFocusEffect(
    useCallback(() => {
      if (feedType === 'live' && canJoinLive) {
        trackLiveEvent(LiveAnalyticsEvents.TAB_IMPRESSION);
      }
    }, [feedType, canJoinLive]),
  );

  const feedScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!homeTabs.includes(feedType)) {
      setFeedType(homeTabs[0]);
      return;
    }
    if (!canJoinLive && feedType === 'live') {
      setFeedType('foryou');
      return;
    }
    if (feedType === 'discovery') {
      // Discovery = NEW uploads only (chronological)
      fetchDiscoverVideos('New', user?.id);
    } else if (feedType === 'live') {
      fetchLiveStreams({ viewerId: user?.id });
      fetchFollowingLiveStreams?.(user?.id);
    } else if (feedType === 'following') {
      fetchVideos(feedType, user?.id);
      fetchFollowingLiveStreams?.(user?.id);
    } else {
      fetchVideos(feedType, user?.id);
    }
  }, [feedType, canJoinLive, user?.id]);

  useEffect(() => {
    if (!hostBroadcastingStreamId || feedType !== 'live' || !canJoinLive) return;
    fetchLiveStreams({ viewerId: user?.id });
  }, [hostBroadcastingStreamId, feedType, canJoinLive, user?.id, fetchLiveStreams]);

  const focusLiveInFeedRef = useRef(focusLiveInFeed);
  focusLiveInFeedRef.current = focusLiveInFeed;

  useFocusEffect(
    useCallback(() => {
      if (feedType !== 'live' || !canJoinLive) return;
      fetchLiveStreams({ viewerId: user?.id });
      const channel = supabase
        .channel('home-live-tab')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'live_streams' },
          (payload) => {
            fetchLiveStreams({ viewerId: user?.id });
            if (payload.eventType === 'INSERT' && payload.new?.id) {
              focusLiveInFeedRef.current(payload.new.id);
            }
          },
        )
        .subscribe();
      return () => {
        supabase.removeChannel(channel);
      };
    }, [feedType, canJoinLive, fetchLiveStreams, user?.id]),
  );

  const handleFeedTypeChange = (type) => {
    if (type === feedType) return;
    if (!homeTabs.includes(type)) return;

    setFeedType(type);

    Animated.sequence([
      Animated.timing(feedScale, { toValue: 0.98, duration: 120, useNativeDriver: true }),
      Animated.spring(feedScale, { toValue: 1, friction: 8, tension: 60, useNativeDriver: true }),
    ]).start();
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar hidden={true} />

      <View style={styles.topNavWrapper}>
        {canJoinLive ? (
          <LiveTabHeader
            tabs={homeTabs}
            activeTab={feedType}
            onTabChange={handleFeedTypeChange}
            paddingTop={insets.top + (showFeedNotchGlow ? 4 : Spacing.sm)}
            showGlowNotch={showFeedNotchGlow}
            chromeOpacity={feedType === 'live' ? chromeOpacity : undefined}
            chromeHeight={feedType === 'live' ? chromeHeight : undefined}
            activeFollowingColor={colors.textPrimary}
            onMenu={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setMenuVisible(true);
            }}
          />
        ) : (
          <BlurView
            intensity={20}
            tint="dark"
            style={[
              styles.topNav,
              showFeedNotchGlow && styles.topNavGlow,
              !showFeedNotchGlow && { paddingTop: insets.top + Spacing.md },
            ]}
          >
            {showFeedNotchGlow ? (
              <View style={[styles.topNavMenuRow, { paddingTop: insets.top + 4 }]}>
                <TouchableOpacity
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    setMenuVisible(true);
                  }}
                  style={styles.menuBtn}
                >
                  <NeuralMenuIcon size={24} color="#fff" />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  setMenuVisible(true);
                }}
                style={[styles.menuBtn, styles.menuBtnFloated]}
              >
                <NeuralMenuIcon size={24} color="#fff" />
              </TouchableOpacity>
            )}
            {showFeedNotchGlow ? (
              <View style={styles.notchRow}>
                <GlowNotchPill />
              </View>
            ) : null}
            <FeedTabSwitcher
              tabs={homeTabs}
              activeTab={feedType}
              onChange={handleFeedTypeChange}
              activeFollowingColor={colors.textPrimary}
            />
          </BlurView>
        )}

        {updateAvailable && (
          <TouchableOpacity 
            onPress={() => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              navigation.navigate('SoftwareUpdate');
            }}
            style={styles.updateBanner}
          >
            <BlurView intensity={30} tint="light" style={styles.bannerBlur}>
              <LinearGradient
                colors={['rgba(0, 204, 255, 0.4)', 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
              <MaterialCommunityIcons name="creation" size={16} color="#00CCFF" />
              <Text style={styles.updateText}>
                {SOFTWARE_VERSION.codename.toUpperCase()} AVAILABLE: <Text style={{ fontWeight: '900' }}>v{latestUpdate?.version}</Text>
              </Text>
              <Ionicons name="chevron-forward" size={14} color="#fff" />
            </BlurView>
          </TouchableOpacity>
        )}

        {showAppleMusicLink && (
          <LinkAppleMusicCard
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              navigation.navigate('AppleMusicLink');
            }}
          />
        )}
      </View>

      <Animated.View
        style={[
          feedType === 'live' && canJoinLive
            ? StyleSheet.absoluteFillObject
            : { flex: 1 },
          { transform: [{ scale: feedScale }] },
        ]}
      >
        {feedType === 'twin_short' ? (
          <TwinShortScreen navigation={navigation} route={{}} isNested={true} />
        ) : (
          <ForYouFeed
            extraBottomPadding={feedOverlayBottomPad}
            videos={feedVideos}
            loading={
              feedType === 'live'
                ? liveLoading && !liveFeedList.length
                : loading
            }
            fullScreen={feedType === 'live' && canJoinLive}
            activeTab={feedType}
            navigation={navigation}
            scrollToStreamId={scrollToStreamId}
            onScrollToStreamHandled={() => setScrollToStreamId(null)}
            scrollToStreamKey={scrollNonce}
            onFeedScrollOffset={feedType === 'live' ? onFeedScroll : undefined}
            useLiveFeedCard={feedType === 'live'}
            skipInternalFetch
            source={feedType === 'live' ? 'feed_live' : feedType === 'foryou' ? 'feed_for_you' : feedType === 'following' ? 'feed_following' : 'twin_short'}
            emptyTitle={feedType === 'live' ? "No Live Streams Right Now" : "Feed is empty"}
            emptySubtitle={feedType === 'live' ? "Check back later to watch creators live!" : "Be the first to post a vibe! 🍀"}
            initialVideoId={feedType === 'foryou' ? seekVideoId : null}
            onInitialVideoHandled={() => setSeekVideoId(null)}
            onRefresh={() => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              if (feedType === 'live') {
                fetchLiveStreams({ viewerId: user?.id });
              } else {
                fetchVideos(feedType, user?.id);
              }
            }}
            onEndReached={() => {
              if (feedType === 'live') {
                if (!liveLoading) fetchLiveStreams({ viewerId: user?.id });
              } else {
                if (!loading && feedHasMore) fetchVideos(feedType, user?.id, true);
              }
            }}
          />
        )}
      </Animated.View>

      {feedType === 'live' && canJoinLive ? (
        <View
          style={[styles.liveChromeOverlay, { top: liveLayout.headerBlockHeight }]}
          pointerEvents="box-none"
        >
          <Animated.View
            style={{
              opacity: chromeOpacity,
              transform: chromeHeight ? [{ scaleY: chromeHeight }] : undefined,
            }}
          >
            <LiveTabStrip
              liveRailFilter={liveRailFilter}
              onRailFilterChange={(f) => {
                setLiveRailFilter(f);
                if (f === 'following') fetchFollowingLiveStreams?.(user?.id);
              }}
              liveCount={railStreams.length}
              loading={liveLoading}
              onGoLive={() => navigation.navigate('Camera', { initialMode: 'LIVE' })}
              onRefresh={() => {
                fetchLiveStreams({ viewerId: user?.id });
                fetchFollowingLiveStreams?.(user?.id);
              }}
            />
          </Animated.View>
        </View>
      ) : null}

      <PortalManifestation active={portalActive} />

      {showFeedNotchGlow ? (
        <>
          <GlowNotchAura enabled />
          <GlowNotchLightShield
            enabled
            topOffset={4}
            onDoubleTap={() => {
              const mode = profile?.glow_preset === 'night_glow' ? 'night' : 'day';
              setGlowPresetSheet({ visible: true, mode });
            }}
          />
          <GlowPresetSheet
            visible={glowPresetSheet.visible}
            mode={glowPresetSheet.mode}
            profile={profile}
            onClose={() => setGlowPresetSheet((s) => ({ ...s, visible: false }))}
            onApplyDay={(opts) => applyDayGlow(opts, 'feed_notch_double_tap')}
            onApplyNight={(opts) => applyNightGlow(opts, 'feed_notch_double_tap')}
          />
        </>
      ) : null}

      <CommandCenter 
        visible={menuVisible} 
        onClose={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setMenuVisible(false);
        }}
        navigation={navigation}
        initialTab={route.params?.openCommandCenterTab}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  topNavWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  notchRow: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 32,
    paddingBottom: 6,
    width: '100%',
  },
  liveChromeOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 8,
  },
  topNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing?.md ?? 16,
    paddingBottom: Spacing?.md ?? 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  topNavGlow: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  topNavMenuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 36,
  },
  tabContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 10,
    paddingHorizontal: 5,
    flex: 1,
  },
  menuBtn: {
    padding: 10,
    zIndex: 20,
  },
  menuBtnFloated: {
    position: 'absolute',
    left: 10,
    top: Platform.OS === 'ios' ? 0 : 5,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: -2,
    width: 30,
    height: 3,
    backgroundColor: '#00CCFF',
    borderRadius: 1.5,
    shadowColor: '#00CCFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 8,
  },
  navText: {
    fontSize: 14,
    fontWeight: '900',
    marginHorizontal: 8,
    letterSpacing: 0.5,
  },
  navTextActive: {
    color: '#fff',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10,
  },
  navTextInactive: {
    color: 'rgba(255, 255, 255, 0.6)',
  },
  navSeparator: {
    width: 1,
    height: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    marginHorizontal: Spacing?.xs ?? 8,
  },
  updateBanner: {
    marginHorizontal: 15,
    marginTop: 10,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.2)',
  },
  bannerBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    gap: 10,
  },
  updateText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    flex: 1,
  },
  portalRing: {
    width: 240,
    height: 240,
    borderRadius: 120,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  portalInner: {
    ...StyleSheet.absoluteFillObject,
  },
  portalCore: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    overflow: 'hidden',
    opacity: 0.8,
  },
  railFilterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  railFilterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  railFilterChipOn: {
    backgroundColor: 'rgba(0,204,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(0,204,255,0.4)',
  },
  railFilterText: { color: 'rgba(255,255,255,0.5)', fontSize: 10, fontWeight: '700' },
  railFilterTextOn: { color: '#fff' },
  swipeHint: {
    color: 'rgba(255,255,255,0.35)',
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 6,
  },
});

export default HomeScreen;
