import { create } from 'zustand';
import { Platform, NativeModules } from 'react-native';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { mediaCache } from '../utils/MediaCache';
import * as Haptics from 'expo-haptics';
import * as FileSystem from 'expo-file-system/legacy';
import * as Notifications from 'expo-notifications';
import { supabase } from '../utils/supabase';
import { notificationService } from '../services/notificationService';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});
import { MOCK_DISCOVER, SEED_VIDEOS } from '../data/mockData';
import { DEFAULT_AVATAR, DEFAULT_VIDEO_THUMB } from '../constants/media';
import { videoMatchesDiscoverCategory } from '../utils/discoverCategories';
import { prefetchFeedVideoItem } from '../utils/resolveFeedVideoUri';
import { uploadVideoToStorage } from '../utils/videoFeedUpload';
import { enrichDiscoverVideosWithPosters } from '../utils/discoverPoster';
import { filterRealLiveStreams, hasRecentLiveHeartbeat } from '../utils/liveStreamSort';
import { enrichVideosWithProfileBadges } from '../utils/twinWorldVerification';

export { DEFAULT_AVATAR, DEFAULT_VIDEO_THUMB };

let lastEndStaleLiveWarnAt = 0;

/** Like state from video_likes (matches blogger earnings trigger). */
async function attachUserVideoInteractions(videos, userId) {
  if (!userId || !videos?.length) return videos;
  const videoIds = videos.map((v) => v.id);
  const [{ data: userLikes }, { data: userSaves }] = await Promise.all([
    supabase.from('video_likes').select('video_id').eq('user_id', userId).in('video_id', videoIds),
    supabase.from('bookmarks').select('video_id').eq('user_id', userId).in('video_id', videoIds),
  ]);
  const likedSet = new Set(userLikes?.map((l) => l.video_id) || []);
  const savedSet = new Set(userSaves?.map((s) => s.video_id) || []);
  return videos.map((v) => ({
    ...v,
    liked: likedSet.has(v.id),
    saved: savedSet.has(v.id),
  }));
}

function parseRankedRpcRows(ranked) {
  if (!ranked) return [];
  if (Array.isArray(ranked)) return ranked;
  if (typeof ranked === 'string') {
    try {
      const parsed = JSON.parse(ranked);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function prefetchFeedWindow(items, { count = 6, aggressiveFirst = false } = {}) {
  if (!items?.length) return;
  items.slice(0, count).forEach((v, i) => {
    prefetchFeedVideoItem(v, {
      postersOnly: !(aggressiveFirst && i === 0),
      aggressive: aggressiveFirst && i === 0,
      priority: i < 2 ? 'high' : 'low',
    });
  });
}

export const useVideoStore = create(
  persist(
    (set, get) => ({
  videos: [],
  discoverVideos: [],
  profileVideos: [],
  likedVideos: [],
  savedVideos: [],
  stories: [],
  followingStories: [], // Stories from followed users, grouped
  drafts: [],
  loading: false,
  isUploading: false,
  uploadProgress: 0,
  uploadPhase: 'idle',
  uploadStatusLabel: '',
  discoverLoading: false,
  profileLoading: false,
  risingCreators: [],
  profileStats: { following: 0, followers: 0, likes: 0, views: 0 },
  lastRefresh: {}, // { category: timestamp }
  profilePage: 0,
  profileHasMore: true,
  feedPage: 0,
  feedHasMore: true,
  twinShortVideos: [],
  twinShortFeedPage: 0,
  twinShortFeedHasMore: true,
  twinShortLoading: false,
  vaultCollections: [], // { id, name, icon, count }
  liveStreams: [],
  liveLoading: false,
  /** Set while Camera LIVE is active — hides stale self rows from rail/feed */
  hostBroadcastingStreamId: null,
  setHostBroadcastingStreamId: (id) => set({ hostBroadcastingStreamId: id ?? null }),
  portalActive: false,

  // Selectors
  getGroupedStories: () => {
    const { stories } = get();
    const grouped = stories.reduce((acc, story) => {
      const uid = story.user_id;
      if (!acc[uid]) {
        acc[uid] = {
          user_id: uid,
          username: story.profiles?.username || 'user',
          avatar_url: story.profiles?.avatar_url,
          segments: []
        };
      }
      acc[uid].segments.push(story);
      return acc;
    }, {});
    
    // Sort segments by created_at for each user
    Object.values(grouped).forEach(group => {
      group.segments.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    });

    return Object.values(grouped);
  },

  normalizeVideo: (v) => {
    const rawUserId = v.user?.id || v.user_id || v.profiles?.id || v.profile_id;
    const userId = rawUserId?.toString();

    const username =
      v.user?.username ||
      v.profiles?.username ||
      v.username ||
      'user';

    const avatarUrl =
      v.user?.avatar_url ||
      v.profiles?.avatar_url ||
      v.avatar_url ||
      v.profile_avatar_url ||
      null;

    const isSystem =
      userId?.includes('system') ||
      username?.toLowerCase() === 'twinai' ||
      username?.toLowerCase() === 'twin_pulse';

    const resolvedAvatar = isSystem
      ? DEFAULT_AVATAR
      : (avatarUrl || DEFAULT_AVATAR);

    return {
      ...v,
      id: v.id?.toString(),
      uri: v.uri || v.video_url || v.url || null,
      video_url: v.video_url || v.uri || v.url || null,

      thumbnail: v.thumbnail || v.thumbnail_url || DEFAULT_VIDEO_THUMB,
      thumbnail_url: v.thumbnail_url || v.thumbnail || DEFAULT_VIDEO_THUMB,

      views: Number(v.views ?? v.view_count ?? 0),
      likes: Number(v.likes ?? v.like_count ?? 0),
      comments: Number(v.comments ?? v.comment_count ?? 0),
      shares: Number(v.shares ?? v.shares_count ?? 0),
      bookmarks: Number(v.bookmarks ?? v.bookmarks_count ?? 0),

      user: {
        id: userId,
        username,
        avatar_url: resolvedAvatar,
        avatar: resolvedAvatar, // compatibility for UI
        vibe_color: v.user?.vibe_color || v.profiles?.vibe_color || '#FF3399',
        glow_in_the_dark_enabled:
          v.user?.glow_in_the_dark_enabled ?? v.profiles?.glow_in_the_dark_enabled,
        twin_world_verified:
          v.user?.twin_world_verified ?? v.profiles?.twin_world_verified ?? false,
        verified: v.user?.verified ?? v.profiles?.verified ?? false,
        is_artist: v.user?.is_artist ?? v.profiles?.is_artist ?? false,
        artist_verified: v.user?.artist_verified ?? v.profiles?.artist_verified ?? false,
      },

      // extra compatibility for feed overlays that read top-level fields
      user_id: userId || v.user_id,
      username,
      avatar_url: resolvedAvatar,
      profile_picture: resolvedAvatar,

      description: v.caption || v.description || '',
      caption: v.caption || v.description || '',

      music: v.music || {
        title: v.music_name || 'Original Sound',
        artist: v.music_artist || username || 'Twin User',
        url: v.music_url || v.preview_url || null,
        cover: v.music_cover || null,
        is_original: !v.music_id,
      },

      trending_reason: v.trending_reason || v.reason_label || 'Trending',
      score: v.ranking_score || v.trending_score || v.score || 0,
      is_boosted: Boolean(v.is_boosted),
      boost_multiplier: Number(v.boost_multiplier) || 1,
      video_transform: v.video_transform || null,
    };
  },
  
  updateVideoLocalState: (videoId, updater) => {
    const { videos, discoverVideos, profileVideos, profileStats } = get();
    
    // Find the original video to calculate deltas ONCE
    const originalVideo = videos.find(v => v.id === videoId) 
                       || discoverVideos.find(v => v.id === videoId)
                       || profileVideos.find(v => v.id === videoId);
                       
    if (!originalVideo) return;

    const newVideo = updater(originalVideo);
    
    set({
      videos: videos.map(v => v.id === videoId ? newVideo : v),
      discoverVideos: discoverVideos.map(v => v.id === videoId ? newVideo : v),
      profileVideos: profileVideos.map(v => v.id === videoId ? newVideo : v),
    });

    // If this video belongs to the currently viewed profile, sync their total stats
    const isProfileVideo = profileVideos.some(pv => pv.id === videoId);
    if (isProfileVideo) {
       const viewsDelta = (newVideo.views || 0) - (originalVideo.views || 0);
       const likesDelta = (newVideo.likes || 0) - (originalVideo.likes || 0);
       
       if (viewsDelta !== 0 || likesDelta !== 0) {
         set({
           profileStats: {
             ...profileStats,
             views: Math.max((profileStats.views || 0) + viewsDelta, 0),
             likes: Math.max((profileStats.likes || 0) + likesDelta, 0)
           }
         });
       }
    }
  },

  setGlobalPause: (paused) => set({ globalPause: paused }),
  setPortalActive: (active) => set({ portalActive: active }),

  setupLiveListener: () => {
    const channel = supabase
      .channel('live-updates')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'live_streams' 
      }, () => {
        get().fetchLiveStreams();
      })
      .subscribe();
    
    return () => supabase.removeChannel(channel);
  },
  removeLiveStream: (streamId) => {
    set(state => ({
      liveStreams: state.liveStreams.filter(stream => stream.id !== streamId)
    }));
  },

  followingLiveStreams: [],

  mapLiveStreamRow: (stream) => {
    const profile = stream.profiles || {};
    const username = profile.username || 'Twin Broadcaster';
    const avatarUrl = profile.avatar_url || null;
    const featureConfig = stream.feature_config || {};
    const category = featureConfig.category || stream.category || null;

    const reallyLive =
      stream.status === 'live' &&
      !stream.ended_at &&
      hasRecentLiveHeartbeat(stream);

    return {
      id: stream.id,
      status: stream.status,
      ended_at: stream.ended_at || null,
      is_live: reallyLive,
      is_really_live: reallyLive,
      channel_name: stream.channel_name,
      mux_playback_id: stream.mux_playback_id || null,
      mux_hls_url: stream.mux_playback_id
        ? `https://stream.mux.com/${stream.mux_playback_id}.m3u8`
        : null,
      title: stream.title || featureConfig.title || null,
      caption: stream.title || featureConfig.title || '',
      description: stream.title || featureConfig.title || '',
      category,
      feature_config: featureConfig,
      is_featured: Boolean(featureConfig.featured),
      is_boosted: Boolean(stream.is_boosted),
      started_at: stream.created_at,
      host_last_seen_at: stream.host_last_seen_at || null,
      viewer_count: stream.viewer_count || 0,
      comment_count: stream.comment_count || 0,
      uri: null,
      video_url: null,
      thumbnail: stream.thumbnail_url || null,
      thumbnail_url: stream.thumbnail_url || null,
      user_id: stream.host_id,
      host_verified: Boolean(profile.artist_verified),
      username,
      avatar_url: avatarUrl,
      user: {
        id: profile.id || stream.host_id,
        username,
        avatar_url: avatarUrl,
        avatar: avatarUrl,
        vibe_color: profile.vibe_color || '#FF3399',
        artist_verified: profile.artist_verified,
      },
      views: stream.viewer_count || 0,
      likes: 0,
      comments: stream.comment_count || 0,
      shares: 0,
      bookmarks: 0,
    };
  },

  fetchLiveStreams: async (options = {}) => {
    const { followingOnly = false, userId = null, viewerId = null } = options;
    set({ liveLoading: true });
    try {
      // Best-effort cleanup. If network is flaky, don't spam logs or block listing.
      try {
        const { error: staleErr } = await supabase.rpc('end_stale_live_streams');
        if (staleErr) {
          const msg = String(staleErr.message || staleErr);
          const isNet = /network request failed|failed to fetch/i.test(msg);
          const now = Date.now();
          if (!isNet || now - lastEndStaleLiveWarnAt > 30_000) {
            console.warn('[VideoStore] end_stale_live_streams:', msg);
            lastEndStaleLiveWarnAt = now;
          }
        }
      } catch (e) {
        const msg = String(e?.message || e);
        const isNet = /network request failed|failed to fetch/i.test(msg);
        const now = Date.now();
        if (!isNet || now - lastEndStaleLiveWarnAt > 30_000) {
          console.warn('[VideoStore] end_stale_live_streams:', msg);
          lastEndStaleLiveWarnAt = now;
        }
      }

      let hostIds = null;
      if (followingOnly && userId) {
        const { data: follows } = await supabase
          .from('follows')
          .select('following_id')
          .eq('follower_id', userId);
        hostIds = (follows || []).map((f) => f.following_id).filter(Boolean);
        if (!hostIds.length) {
          set({ liveStreams: [], liveLoading: false });
          return;
        }
      }

      const { data: rows, error: rpcError } = await supabase.rpc('get_active_live_streams', {
        p_host_ids: hostIds?.length ? hostIds : null,
      });

      let streamRows = rows || [];
      if (rpcError) {
        const ninetySecAgo = new Date(Date.now() - 90 * 1000).toISOString();
        let query = supabase
          .from('live_streams')
          .select(`
            *,
            profiles:host_id (id, username, avatar_url, vibe_color, artist_verified)
          `)
          .eq('status', 'live')
          .is('ended_at', null)
          .gte('host_last_seen_at', ninetySecAgo);
        if (hostIds?.length) query = query.in('host_id', hostIds);
        const { data, error } = await query.order('created_at', { ascending: false });
        if (error) throw error;
        streamRows = data || [];
      }

      const broadcastId = get().hostBroadcastingStreamId;
      if (broadcastId && !streamRows.some((r) => String(r.id) === String(broadcastId))) {
        const { data: activeRow } = await supabase
          .from('live_streams')
          .select(`
            *,
            profiles:host_id (id, username, avatar_url, vibe_color, artist_verified)
          `)
          .eq('id', broadcastId)
          .eq('status', 'live')
          .is('ended_at', null)
          .maybeSingle();
        if (activeRow) streamRows = [activeRow, ...streamRows];
      }

      const hostIdList = [...new Set((streamRows || []).map((r) => r.host_id).filter(Boolean))];
      let profileMap = {};
      if (hostIdList.length) {
        const { data: profiles, error: profilesErr } = await supabase
          .from('profiles')
          .select('id, username, avatar_url, vibe_color, artist_verified')
          .in('id', hostIdList);
        if (profilesErr) {
          console.warn('[VideoStore] profiles join fallback:', profilesErr.message);
        }
        profileMap = Object.fromEntries((profiles || []).map((p) => [p.id, p]));
      }

      // If profiles are missing (RLS / transient), fall back to a single joined query for active rows.
      if (hostIdList.length && Object.keys(profileMap).length === 0 && streamRows.length) {
        const { data: joined, error: joinErr } = await supabase
          .from('live_streams')
          .select(`*, profiles:host_id (id, username, avatar_url, vibe_color, artist_verified)`)
          .in('id', streamRows.map((r) => r.id));
        if (!joinErr && joined?.length) {
          streamRows = joined;
          profileMap = Object.fromEntries((joined || []).map((r) => [r.host_id, r.profiles]).filter(([, p]) => p?.id));
        }
      }

      const mapped = filterRealLiveStreams(
        streamRows.map((stream) =>
          get().mapLiveStreamRow({
            ...stream,
            profiles: stream.profiles || profileMap[stream.host_id] || null,
          }),
        ),
        { viewerId: viewerId || userId, broadcastingStreamId: broadcastId },
      );
      set({ liveStreams: mapped, liveLoading: false });
    } catch (e) {
      console.error('[VideoStore] Live Stream Manifest Failure:', e);
      set({ liveLoading: false });
    }
  },

  fetchFollowingLiveStreams: async (userId) => {
    if (!userId) {
      set({ followingLiveStreams: [] });
      return;
    }
    try {
      await get().fetchLiveStreams({ followingOnly: true, userId, viewerId: userId });
      set({ followingLiveStreams: get().liveStreams });
    } catch (e) {
      console.warn('[VideoStore] Following live fetch:', e?.message);
      set({ followingLiveStreams: [] });
    }
  },

  fetchProfileStats: async (userId) => {
    try {
      // 1. Get exact followers and following counts
      const [{ count: followersCount }, { count: followingCount }] = await Promise.all([
        supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('following_id', userId),
        supabase.from('follows').select('following_id', { count: 'exact', head: true }).eq('follower_id', userId)
      ]);

      // 2. Get all videos to accurately sum views and likes
      const { data: videosData } = await supabase
        .from('videos')
        .select('views, likes, like_count')
        .eq('user_id', userId);

      const totalLikes = videosData?.reduce((sum, v) => sum + Number(v.likes ?? v.like_count ?? 0), 0) || 0;
      const totalViews = videosData?.reduce((sum, v) => sum + Number(v.views || 0), 0) || 0;

      set({ profileStats: { 
        following: followingCount || 0, 
        followers: (followersCount || 0) + (userId === '6c845bf5-cccf-4f3e-a155-8b8c60cab073' ? 500000 : 0), 
        likes: totalLikes,
        views: totalViews
      }});
    } catch (err) {
      console.error('Error fetching stats:', err.message);
    }
  },

  fetchStories: async (force = false) => {
    const { lastRefresh } = get();
    const now = Date.now();
    if (!force && lastRefresh['stories'] && now - lastRefresh['stories'] < 60000) return;

    set({ loading: true });
    try {
      const { data, error } = await supabase
        .from('videos')
        .select(`
          *,
          profiles:user_id (id, username, avatar_url, vibe_color)
        `)
        .eq('is_story', true)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Neural Normalization: Grouping stories by user
      const grouped = data.reduce((acc, story) => {
        const uid = story.user_id;
        if (!acc[uid]) {
          acc[uid] = {
            user_id: uid,
            profiles: story.profiles,
            segments: []
          };
        }
        acc[uid].segments.push(story);
        return acc;
      }, {});

      set({ 
        stories: data, 
        followingStories: Object.values(grouped),
        lastRefresh: { ...lastRefresh, stories: now }
      });
    } catch (e) {
      console.error('[VideoStore] Story Manifest Failure:', e);
    } finally {
      set({ loading: false });
    }
  },

  toggleLikeStory: async (storyId, userId) => {
    const { stories, followingStories } = get();
    // Optimistic Manifestation
    const originalStories = [...stories];
    const originalFollowing = [...followingStories];

    const updater = s => s.id === storyId ? { ...s, liked: !s.liked, likes: (s.likes || 0) + (s.liked ? -1 : 1) } : s;
    
    const newStories = stories.map(updater);
    const newFollowing = followingStories.map(group => ({
      ...group,
      segments: (group.segments || group.stories || []).map(updater)
    }));

    set({ stories: newStories, followingStories: newFollowing });

    try {
      const story = stories.find(s => s.id === storyId);
      if (story?.liked) {
        await supabase.from('story_likes').delete().eq('story_id', storyId).eq('user_id', userId);
      } else {
        await supabase.from('story_likes').insert({ story_id: storyId, user_id: userId });
      }
    } catch (e) {
      set({ stories: originalStories, followingStories: originalFollowing }); // Rollback
    }
  },

  markStoryAsSeen: async (storyId, userId) => {
    const { stories, followingStories } = get();
    // Optimistic tracking: Update local state immediately
    const updater = s => s.id === storyId ? { ...s, is_seen: true } : s;
    
    set({
      stories: stories.map(updater),
      followingStories: followingStories.map(group => ({
        ...group,
        segments: (group.segments || group.stories || []).map(updater)
      }))
    });

    try {
      await supabase.from('story_views').upsert({ story_id: storyId, viewer_id: userId }, { onConflict: 'story_id,viewer_id' });
    } catch (e) {
      console.warn('[VideoStore] Story view tracking failed silently');
    }
  },

  fetchTwinShortVideos: async (loadMore = false) => {
    if (loadMore && !get().twinShortFeedHasMore) return;
    const page = loadMore ? get().twinShortFeedPage + 1 : 0;
    if (!loadMore) {
      set({ twinShortFeedPage: 0, twinShortFeedHasMore: true });
    }

    const { twinShortVideos } = get();
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id;

    set({ twinShortLoading: true });
    try {
      const { data: ranked, error: rpcError } = await supabase.rpc('get_twin_short_videos', {
        limit: 20,
        offset: page * 20,
      });

      if (rpcError) {
        console.warn('[VideoStore] get_twin_short_videos RPC:', rpcError.message);
      }

      const rows = parseRankedRpcRows(ranked);

      const filtered = rows.filter((v) => {
        const vUrl = v.video_url || v.uri || '';
        return vUrl && !v.is_quarantined && v.is_twin_short !== false;
      });

      const { normalizeVideo } = get();
      const mapped = filtered.map(normalizeVideo);

      if (mapped.length === 0 && !rpcError) {
        const { data: fallback } = await supabase
          .from('videos')
          .select(`
            *,
            profiles:user_id (username, avatar_url)
          `)
          .eq('is_twin_short', true)
          .eq('is_story', false)
          .eq('is_quarantined', false)
          .not('video_url', 'is', null)
          .order('created_at', { ascending: false })
          .range(page * 20, (page + 1) * 20 - 1);

        if (fallback?.length) {
          mapped = fallback.map(normalizeVideo);
        }
      }

      let finalMapped = [...mapped];

      try {
        const { data: config } = await supabase
          .from('system_config')
          .select('twin_shorts_ads, ai_auto_smart_trigger')
          .eq('id', 1)
          .single();

        const adsEnabled = config?.twin_shorts_ads === true;
        const smartTrigger = config?.ai_auto_smart_trigger === true;

        if (adsEnabled && mapped.length > 0) {
          const { data: promos } = await supabase
            .from('video_visibility_boosts')
            .select(`
              video_id,
              videos (
                *,
                profiles:user_id (username, avatar_url)
              )
            `)
            .gt('expires_at', new Date().toISOString())
            .limit(10);

          if (promos && promos.length > 0) {
            const validPromos = promos.filter(p => p.videos && !p.videos.is_quarantined);
            const promoItems = validPromos.map(p => ({ ...normalizeVideo(p.videos), is_promoted: true }));
            
            if (promoItems.length > 0) {
              const interval = smartTrigger ? 4 : 10;
              let injected = [];
              let promoIdx = 0;
              for (let i = 0; i < finalMapped.length; i++) {
                injected.push(finalMapped[i]);
                if ((i + 1) % interval === 0 && promoIdx < promoItems.length) {
                  injected.push(promoItems[promoIdx]);
                  promoIdx++;
                }
              }
              finalMapped = injected;
            }
          }
        }
      } catch (err) {
        console.warn('[VideoStore] Ad Injection Error:', err.message);
      }

      set({
        twinShortVideos: loadMore ? [...twinShortVideos, ...finalMapped] : finalMapped,
        twinShortLoading: false,
        twinShortFeedPage: page,
        twinShortFeedHasMore: mapped.length >= 20,
      });

      if (finalMapped.length > 0) {
        prefetchFeedWindow(finalMapped, { count: 6 });
        if (userId) {
          attachUserVideoInteractions(finalMapped, userId)
            .then((enriched) => {
              const patch = Object.fromEntries(enriched.map((v) => [v.id, v]));
              const current = get().twinShortVideos;
              set({
                twinShortVideos: current.map((v) =>
                  patch[v.id] ? { ...v, liked: patch[v.id].liked, saved: patch[v.id].saved } : v,
                ),
              });
            })
            .catch(() => {});
        }
      }
    } catch (e) {
      console.error('[VideoStore] Twin Short fetch failed:', e?.message);
      set({
        twinShortVideos: loadMore ? twinShortVideos : [],
        twinShortLoading: false,
        twinShortFeedHasMore: false,
      });
    }
  },

  // Main Feed - Supports For You and Following
  fetchVideos: async (type = 'foryou', userId = null, loadMore = false) => {
    if (type === 'live' || type === 'twin_short') return;

    if (loadMore && !get().feedHasMore) return;
    const page = loadMore ? get().feedPage + 1 : 0;
    if (!loadMore) {
      set({ feedPage: 0, feedHasMore: true });
    }

    const FEED_TTL_MS = Platform.OS === 'android' ? 120_000 : 90_000;
    const { lastRefresh, videos } = get();
    if (
      !loadMore &&
      type === 'foryou' &&
      videos.length > 0 &&
      lastRefresh?.foryou &&
      Date.now() - lastRefresh.foryou < FEED_TTL_MS
    ) {
      return;
    }

    set({ loading: true });
    try {
      let query = supabase
        .from('videos')
        .select(`
          *,
          profiles:user_id (
            username,
            avatar_url,
            twin_world_verified,
            is_artist,
            artist_verified
          )
        `)
        .eq('is_story', false)
        .eq('is_quarantined', false);

      if (type === 'following' && userId) {
        const { data: follows } = await supabase
          .from('follows')
          .select('following_id')
          .eq('follower_id', userId);
        
        const followedIds = follows?.map(f => f.following_id) || [];
        
        if (followedIds.length > 0) {
          query = query
            .in('user_id', followedIds)
            .not('video_url', 'ilike', '%w3schools%')
            .not('video_url', 'ilike', '%mov_bbb%')
            .not('video_url', 'is', null)
            .order('created_at', { ascending: false });
        } else {
          set({ videos: loadMore ? videos : [], loading: false, feedHasMore: false });
          return;
        }
      }

      const patchVideoInteractions = (batch, uid) => {
        if (!uid || !batch?.length) return;
        attachUserVideoInteractions(batch, uid)
          .then((enriched) => {
            const patch = Object.fromEntries(enriched.map((v) => [v.id, v]));
            const current = get().videos;
            set({
              videos: current.map((v) =>
                patch[v.id] ? { ...v, liked: patch[v.id].liked, saved: patch[v.id].saved } : v,
              ),
            });
          })
          .catch(() => {});
      };

      if (type === 'foryou') {
        const [{ data: viralCasts }, { data: rankedRaw }] = await Promise.all([
          supabase
            .from('ai_casts')
            .select(`
              *,
              profiles:user_id (id, username, avatar_url, vibe_color, twin_world_verified, is_artist, artist_verified)
            `)
            .eq('is_viral', true)
            .eq('status', 'completed')
            .order('created_at', { ascending: false })
            .limit(5),
          supabase.rpc('get_ranked_videos', {
            limit: 20,
            offset: page * 20,
          }),
        ]);

        const ranked = parseRankedRpcRows(rankedRaw);
        let allVideos = ranked;

        if (viralCasts?.length) {
          const normalizedCasts = viralCasts.map((cast) => ({
            ...cast,
            id: `cast-${cast.id}`,
            video_url: cast.video_url,
            is_ai_cast: true,
            caption: `[AI MANIFEST] ${cast.prompt}`,
            profiles: cast.profiles,
          }));
          allVideos = [...normalizedCasts, ...allVideos];
        }

        if (allVideos.length > 0) {
          const filteredData = allVideos.filter((v) => {
            const vUrl = v.video_url || v.uri || '';
            const likes = Number(v.likes ?? v.like_count ?? 0);
            const comments = Number(v.comments ?? v.comment_count ?? 0);
            const hasEngagement = likes > 0 || comments > 0;
            return (
              vUrl &&
              !vUrl.includes('w3schools') &&
              !vUrl.includes('mov_bbb') &&
              !v.is_quarantined &&
              !v.is_story &&
              !v.is_twin_short &&
              (v.is_ai_cast || hasEngagement)
            );
          });

          if (filteredData.length > 0) {
            const { normalizeVideo } = get();
            const enriched = await enrichVideosWithProfileBadges(filteredData);
            const mapped = enriched.map(normalizeVideo);

            set({
              videos: loadMore ? [...videos, ...mapped] : mapped,
              loading: false,
              feedPage: page,
              feedHasMore: ranked.length === 20 || mapped.length >= 20,
              lastRefresh: { ...get().lastRefresh, foryou: Date.now() },
            });

            prefetchFeedWindow(mapped, { count: 6, aggressiveFirst: false });
            patchVideoInteractions(mapped, userId);
            return;
          }
        }

        const { data: fallbackData } = await supabase
          .from('videos')
          .select(`
            *,
            user:profiles!videos_user_id_fkey (username, avatar_url, id, twin_world_verified, is_artist, artist_verified)
          `)
          .eq('is_story', false)
          .eq('is_twin_short', false)
          .eq('is_quarantined', false)
          .not('video_url', 'is', null)
          .order('created_at', { ascending: false })
          .range(page * 15, (page + 1) * 15 - 1);

        if (fallbackData?.length) {
          const { normalizeVideo } = get();
          const mappedFallback = fallbackData.map(normalizeVideo);
          set({
            videos: loadMore ? [...videos, ...mappedFallback] : mappedFallback,
            loading: false,
            feedPage: page,
            feedHasMore: fallbackData.length === 15,
            lastRefresh: { ...get().lastRefresh, foryou: Date.now() },
          });
          prefetchFeedWindow(mappedFallback, { count: 6 });
          patchVideoInteractions(mappedFallback, userId);
        } else {
          set({ videos: loadMore ? videos : [], loading: false, feedHasMore: false });
        }
        return;
      }

      const { data, error } = await query.range(page * 20, (page + 1) * 20 - 1);
      if (error) throw error;

      const mappedVideos = data || [];

      if (mappedVideos.length > 0) {
        const { normalizeVideo, lastRefresh } = get();
        const mapped = mappedVideos.map(normalizeVideo);
        set({
          videos: loadMore ? [...videos, ...mapped] : mapped,
          loading: false,
          feedPage: page,
          feedHasMore: data.length === 20,
          lastRefresh: { ...lastRefresh, [type]: Date.now() },
        });
        prefetchFeedWindow(mapped, { count: 6 });
        patchVideoInteractions(mapped, userId);
      } else {
        set({ videos: loadMore ? videos : [], loading: false, feedHasMore: false });
      }
    } catch (err) {
      console.error('[VideoStore] Neural Fetch Failure:', err.message);
      set({ loading: false, videos: [] });
    }
  },

  recordView: async (videoId, watchMs = 3000, source = 'feed_for_you') => {
    if (!videoId) return null;
    try {
      const { data, error } = await supabase.rpc('record_qualified_feed_view', {
        p_video_id: videoId,
        p_watch_ms: Math.max(0, Math.floor(watchMs)),
        p_source: source || 'feed_for_you',
      });

      if (error) {
        const msg = String(error.message || '').toLowerCase();
        if (msg.includes('record_qualified_feed_view') || msg.includes('could not find')) {
          await supabase.rpc('increment_views', { video_id: videoId });
          get().updateVideoLocalState(videoId, (v) => ({ ...v, views: (v.views || 0) + 1 }));
          return { counted: true, reason: 'legacy_increment' };
        }
        throw error;
      }

      if (data?.counted) {
        get().updateVideoLocalState(videoId, (v) => ({ ...v, views: (v.views || 0) + 1 }));
      }
      return data;
    } catch (err) {
      console.error('Error recording view:', err.message);
      return null;
    }
  },

  /** Reserved for future watch-session analytics; qualified views use recordView from VideoItem timer only. */
  recordEngagement: async () => {},

  followUser: async (followerId, followingId) => {
    try {
      if (!followerId || !followingId) return false;
      if (followerId === followingId) {
        console.log('--- Neural Link Loop Detected: Self-Follow Blocked ---');
        return true; 
      }
      
      const { error } = await supabase
        .from('follows')
        .upsert(
          { follower_id: followerId, following_id: followingId },
          { onConflict: 'follower_id,following_id' }
        );
      
      if (error) throw error;

      // 🚀 Send Neural Notification for New Follower
      const { data: followerData } = await supabase.from('profiles').select('username').eq('id', followerId).single();
      if (followerData) {
        await notificationService.sendPushNotification(
          followingId,
          { key: 'push_follow_title' },
          { key: 'push_follow_body', params: { username: followerData.username } },
          { type: 'follow', actorId: followerId }
        );
      }

      return true;
    } catch (err) {
      if (err.code === '23505') return true; // Handle duplicate as success
      console.error('Error following user:', err.message);
      return false;
    }
  },

  checkFollowStatus: async (followerId, followingId) => {
    try {
      if (!followerId || !followingId) return false;
      const { data } = await supabase
        .from('follows')
        .select('*')
        .eq('follower_id', followerId)
        .eq('following_id', followingId)
        .maybeSingle();
      return !!data;
    } catch (err) {
      return false;
    }
  },

  unfollowUser: async (followerId, followingId) => {
    try {
      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('follower_id', followerId)
        .eq('following_id', followingId);
      
      if (error) throw error;
      return true;
    } catch (err) {
      console.error('Error unfollowing user:', err.message);
      return false;
    }
  },

  // Rising Creators - From discovery_rising_creators view
  fetchRisingCreators: async (category = 'All') => {
    try {
      const { data, error } = await supabase.rpc('get_rising_creators_by_category', { 
        p_category: category,
        p_limit: 10 
      });
      
      if (error) throw error;
      if (data) set({ risingCreators: data });
    } catch (err) {
      console.error('Error fetching rising creators:', err.message);
    }
  },

  // Discovery Feed:
  // - category === 'New' => chronological newest uploads only
  // - otherwise => ranked discovery feed (RPC)
  fetchDiscoverVideos: async (category = 'All', userId = null) => {
    set({ discoverLoading: true });
    try {
      const { normalizeVideo } = get();

      let finalVideos = [];

      // Discovery Feed: ONLY newly uploaded videos.
      // Fetch newest and filter out ones that have received attention (likes/comments),
      // as those will be picked up by the For You feed algorithm.
      const { data: newest, error: newestError } = await supabase
        .from('videos')
        .select(`
          *,
          user:profiles!videos_user_id_fkey (
            id,
            username,
            avatar_url,
            full_name,
            is_artist,
            artist_verified,
            twin_world_verified,
            glow_in_the_dark_enabled
          )
        `)
        .eq('is_story', false)
        .eq('is_quarantined', false)
        .order('created_at', { ascending: false })
        .limit(100);

      if (newestError) throw newestError;

      if (__DEV__) {
        console.log(`[fetchDiscoverVideos] Fetched ${newest?.length || 0} newest videos.`);
        if (newest?.length > 0) {
          console.log(`[fetchDiscoverVideos] Top video: id=${newest[0].id}`);
        }
      }

      // Ensure videos from For You (ones with attention) don't show in Discovery.
      finalVideos = (newest || []).filter(v => {
        const likes = Number(v.likes ?? v.like_count ?? 0);
        const comments = Number(v.comments ?? v.comment_count ?? 0);
        const include = likes === 0 && comments === 0;
        if (__DEV__ && !include && v.id === newest[0]?.id) {
          console.log(`[fetchDiscoverVideos] Filtered out newest: ${likes}/${comments}`);
        }
        return include;
      });

      const catStr = String(category || '').toLowerCase();
      if (category && catStr !== 'all' && catStr !== 'new') {
        finalVideos = finalVideos.filter((v) => videoMatchesDiscoverCategory(v, category));
      }

      let mappedDiscover = finalVideos
        .filter(v => {
          const vUrl = v.video_url || v.uri || '';
          const isSystem = v.user_id === 'system' || v.user_id === 'system-generated';
          
          return vUrl && 
                 !vUrl.includes('w3schools') && 
                 !vUrl.includes('mov_bbb') &&
                 !isSystem &&
                 !v.is_story;
        })
        .map(normalizeVideo);

      // 🚀 Neural Interaction Handshake
      if (mappedDiscover.length > 0 && userId) {
        mappedDiscover = await attachUserVideoInteractions(mappedDiscover, userId);
      }

      if (mappedDiscover.length > 0) {
        mappedDiscover = await enrichDiscoverVideosWithPosters(mappedDiscover);
      }

      set({ 
        discoverVideos: mappedDiscover, 
        discoverLoading: false,
        discoverFeedHasMore: false,
        lastRefresh: { ...get().lastRefresh, discovery: Date.now() }
      });

      mappedDiscover.slice(0, 12).forEach((v, i) => {
        prefetchFeedVideoItem(v, {
          postersOnly: true,
          priority: i < 3 ? 'high' : 'low',
        });
      });
    } catch (err) {
      console.error('Error fetching discover feed:', err.message);
      set({ discoverVideos: [], discoverLoading: false }); // Purge all placeholders
    }
  },

  synergizeVideo: async (videoId, userId) => {
    try {
      const { data: existing } = await supabase
        .from('synergy_posts')
        .select('id')
        .eq('user_id', userId)
        .eq('video_id', videoId)
        .maybeSingle();
        
      if (existing) {
        await supabase.from('synergy_posts').delete().eq('id', existing.id);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return false;
      } else {
        await supabase.from('synergy_posts').insert({ user_id: userId, video_id: videoId });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        return true;
      }
    } catch (e) {
      console.error('Synergy failed:', e);
      return false;
    }
  },

  fetchSynergizedVideos: async (userId) => {
    set({ profileLoading: true, profileVideos: [] });
    try {
      const { data: synergies } = await supabase
        .from('synergy_posts')
        .select('video_id')
        .eq('user_id', userId);
        
      if (!synergies || synergies.length === 0) {
        set({ profileLoading: false });
        return;
      }
      
      const videoIds = synergies.map(s => s.video_id);
      const { data: videosData } = await supabase
        .from('videos')
        .select('*, profiles(id, username, avatar_url, vibe_color)')
        .in('id', videoIds);
        
      if (videosData) {
        const { normalizeVideo } = get();
        set({ profileVideos: videosData.map(normalizeVideo), profileLoading: false });
      } else {
        set({ profileLoading: false });
      }
    } catch (e) {
      console.error(e);
      set({ profileLoading: false });
    }
  },

  // Profile Feed - From profile_grid_videos
  fetchProfileVideos: async (userId, page = 0, viewerId = null) => {
    // Ensure we are passing a valid UUID format
    const validUserId = userId === 'king' ? 'c0cc7d4f-b78a-4a0b-81c7-b5458ef6c46c' : userId;
    
    if (page === 0) set({ profileLoading: true, profileVideos: [], profilePage: 0, profileHasMore: true });
    
    try {
      const PAGE_SIZE = 18;
      const { data, error } = await supabase
        .from('profile_grid_videos')
        .select('*')
        .eq('user_id', validUserId)
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

      if (error) throw error;
      
      const { normalizeVideo, profileVideos } = get();
      if (data && data.length > 0) {
        let mapped = data.map(normalizeVideo);

        // 🚀 Neural Interaction Handshake
        if (viewerId) {
          mapped = await attachUserVideoInteractions(mapped, viewerId);
        }

        set({ 
          profileVideos: page === 0 ? mapped : [...profileVideos, ...mapped], 
          profileLoading: false,
          profilePage: page,
          profileHasMore: data.length === PAGE_SIZE
        });
      } else {
        set({ 
          profileVideos: page === 0 ? [] : profileVideos, 
          profileLoading: false,
          profileHasMore: false 
        });
      }
    } catch (err) {
      console.error('Error fetching profile videos:', err.message);
      set({ profileLoading: false });
    }
  },

  likeVideo: async (videoId, userId) => {
    try {
      // 1. Trigger RPC — it handles both insert and delete atomically
      //    and returns { liked: bool, like_count: int }
      const { data: rpcResult, error: rpcError } = await supabase.rpc('toggle_video_like', { p_video_id: videoId });
      
      if (!rpcError && rpcResult) {
        // 2. Sync local state with the authoritative server count
        get().updateVideoLocalState(videoId, v => ({
          ...v,
          liked: rpcResult.liked,
          likes: rpcResult.like_count,
        }));

        // 🚀 Send Neural Notification if user liked the video
        if (rpcResult.liked) {
          const { videos, discoverVideos, profileVideos } = get();
          const vid = videos.find(v => v.id === videoId) || discoverVideos.find(v => v.id === videoId) || profileVideos.find(v => v.id === videoId);
          if (vid && vid.user_id && vid.user_id !== userId) {
             const { data: userData } = await supabase.from('profiles').select('username').eq('id', userId).single();
             if (userData) {
               await notificationService.sendPushNotification(
                 vid.user_id,
                { key: 'push_like_title' },
                { key: 'push_like_body', params: { username: userData.username } },
                 { type: 'like', videoId, actorId: userId }
               );
             }
          }
        }

        return rpcResult; // { liked, like_count }
      }

      // 3. Fallback if RPC fails: manual insert/delete on video_likes
      if (rpcError) {
        console.warn('[Neural Link] toggle_video_like RPC drift, falling back:', rpcError.message);
        const { data: existing } = await supabase
          .from('video_likes')
          .select('id')
          .eq('video_id', videoId)
          .eq('user_id', userId)
          .maybeSingle();

        if (existing) {
          await supabase.from('video_likes').delete().eq('video_id', videoId).eq('user_id', userId);
          get().updateVideoLocalState(videoId, v => ({
            ...v,
            liked: false,
            likes: Math.max(0, (v.likes || 1) - 1),
          }));
          return { liked: false };
        } else {
          await supabase.from('video_likes').insert({ video_id: videoId, user_id: userId });
          get().updateVideoLocalState(videoId, v => ({
            ...v,
            liked: true,
            likes: (v.likes || 0) + 1,
          }));

          // 🚀 Send Neural Notification
          const { videos, discoverVideos, profileVideos } = get();
          const vid = videos.find(v => v.id === videoId) || discoverVideos.find(v => v.id === videoId) || profileVideos.find(v => v.id === videoId);
          if (vid && vid.user_id && vid.user_id !== userId) {
             const { data: userData } = await supabase.from('profiles').select('username').eq('id', userId).single();
             if (userData) {
               await notificationService.sendPushNotification(
                 vid.user_id,
                 { key: 'push_like_title' },
                 { key: 'push_like_body', params: { username: userData.username } },
                 { type: 'like', videoId, actorId: userId }
               );
             }
          }

          return { liked: true };
        }
      }
    } catch (err) {
      console.error('[Neural Link] likeVideo failure:', err.message);
    }
    return null;
  },

  saveVideo: async (videoId, userId) => {
    try {
      // 1. Optimistic Manifestation
      get().updateVideoLocalState(videoId, v => ({ ...v, saved: true, bookmarks: (v.bookmarks || 0) + 1 }));

      // 2. Identity Synchronization
      const { data: { user } } = await supabase.auth.getUser();
      const finalUserId = user?.id || userId;
      
      // 3. Registry Insertion (Bookmarks)
      const { error: saveError } = await supabase.from('bookmarks').insert({ 
        user_id: finalUserId, 
        video_id: videoId 
      });

      if (saveError && saveError.code !== '23505') {
        console.warn(`[Neural Link] Backend Sync Error (bookmarks):`, saveError.message);
      }
      
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      // 4. Owner Notification Protocol
      const { videos, discoverVideos, profileVideos } = get();
      const all = [...videos, ...discoverVideos, ...profileVideos];
      const vid = all.find(v => v.id === videoId);

      const videoOwner = vid?.user?.id || vid?.user_id || vid?.profiles?.id;
      
      if (videoOwner && videoOwner !== finalUserId) {
        const { error: notifyError } = await supabase.from('notifications').insert({
          user_id: videoOwner,
          sender_id: finalUserId,
          actor_id: finalUserId, 
          type: 'bookmark',
          message: 'saved your video to their vault',
          video_id: videoId,
          reference_id: videoId,
          metadata: { video_id: videoId, source: 'vault_save' }
        });
        
        if (notifyError) {
          console.warn('[Neural Link] Notification Drift:', notifyError.message);
        }
      }
    } catch (err) {
      console.error('[Neural Link] Save Protocol Failure:', err.message);
    }
  },

  unsaveVideo: async (videoId, userId) => {
    try {
      // 1. Optimistic Reset
      get().updateVideoLocalState(videoId, v => ({ ...v, saved: false, bookmarks: Math.max((v.bookmarks || 1) - 1, 0) }));

      // 2. Identity Synchronization
      const { data: { user } } = await supabase.auth.getUser();
      const finalUserId = user?.id || userId;
      
      // 3. Registry Removal
      const { error } = await supabase.from('bookmarks').delete().eq('user_id', finalUserId).eq('video_id', videoId);
      if (error) console.warn('[Neural Link] Backend Sync Error (unsave):', error.message);
    } catch (err) {
      console.error('[Neural Link] Unsave Protocol Failure:', err.message);
    }
  },

  postVideo: async (
    videoUri,
    caption,
    userId,
    username,
    musicData = null,
    collabProjectId = null,
    transformData = null,
    options = {},
  ) => {
    const isTwinShort = options?.isTwinShort === true;
    const activityId = `video_${Date.now()}`;
    const patchUpload = (patch) => set(patch);

    set({
      isUploading: true,
      loading: true,
      uploadProgress: 5,
      uploadPhase: 'preparing',
      uploadStatusLabel: 'Preparing…',
    });

    try {
      // Manifest a dynamic, highly inspiring default caption if empty or blank
      let finalCaption = caption;
      if (!finalCaption || finalCaption.trim() === '') {
        const fallbacks = [
          "New Vibe manifested 🍀",
          "Quantum frequencies aligned ✨",
          "Manifesting the twin paradigm 🪐",
          "Capturing the timeline stream 🌊",
          "Entering the Twin World network 🍀",
          "Neural synchronization complete 🛸",
          "Dimensional resonance active 🌀",
          "A new timeline has emerged 🌅",
          "Stepping into the twin world 🚪",
          "Tuning into the synergy frequency 📻",
          "Pure manifestation energy ⚡️"
        ];
        finalCaption = fallbacks[Math.floor(Math.random() * fallbacks.length)];
      }

      // 1. Session & Identity Manifestation
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('AUTH_MANIFESTATION_FAILED: No active session detected.');
      
      const authUid = session.user.id;
      if (userId !== authUid) {
        console.warn('[Neural Gate] Identity Mismatch (Video). Overriding with session UID.', { userId, authUid });
      }

      patchUpload({ uploadProgress: 12, uploadPhase: 'preparing', uploadStatusLabel: 'Preparing upload…' });

      const extension = videoUri.split('.').pop().toLowerCase();
      const isMov = extension === 'mov';
      const contentType = isMov ? 'video/quicktime' : 'video/mp4';
      const finalFileName = `${authUid}/${Date.now()}.${extension}`;

      console.log('--- Starting feed video upload ---', { uri: videoUri, type: contentType });

      Notifications.scheduleNotificationAsync({
        content: { title: 'Upload Started', body: 'Manifesting your vibe in the background...' },
        trigger: null,
      });

      const uploadResult = await uploadVideoToStorage({
        videoUri,
        uploadUrl: `https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/videos/${finalFileName}`,
        accessToken: session.access_token,
        contentType,
        fileName: 'New Vibe',
        uploadId: activityId,
        onProgress: (pct, status) => {
          patchUpload({
            uploadProgress: pct,
            uploadPhase: pct >= 85 ? 'finalizing' : 'uploading',
            uploadStatusLabel: status,
          });
        },
      });

      if (uploadResult.status !== 200) {
        console.error('--- Feed upload failed ---', uploadResult);
        throw new Error('Background upload failed');
      }

      patchUpload({ uploadProgress: 88, uploadPhase: 'finalizing', uploadStatusLabel: 'Saving to feed…' });
      const { data: { publicUrl } } = supabase.storage
        .from('videos')
        .getPublicUrl(finalFileName);

      patchUpload({ uploadProgress: 92, uploadPhase: 'finalizing', uploadStatusLabel: 'Publishing…' });
      const { data, error: tableError } = await supabase
        .from('videos')
        .insert([{
          user_id: userId,
          video_url: publicUrl,
          caption: finalCaption,
          music_id: musicData?.id,
          music_name: musicData?.title || 'Original Sound',
          music_artist: musicData?.artist || '',
          music_url: musicData?.url || '',
          music_cover: musicData?.cover || '',
          collab_project_id: collabProjectId,
          video_transform: transformData,
          is_twin_short: isTwinShort,
          feed_ranking_score: 0,
        }])
        .select();

      if (tableError) throw tableError;

      // Optimistic: push new upload to top immediately (all feeds).
      try {
        const { normalizeVideo } = get();
        const created = data?.[0] ? normalizeVideo(data[0]) : null;
        if (created?.id) {
          set((state) => ({
            // Bust the For You TTL so fetchVideos() isn't skipped after upload
            lastRefresh: { ...state.lastRefresh, foryou: 0 },
            // Prepend to every feed array so the video appears at position 0
            videos: [created, ...(state.videos || []).filter((v) => v?.id !== created.id)].slice(0, 200),
            discoverVideos: [created, ...(state.discoverVideos || []).filter((v) => v?.id !== created.id)].slice(0, 200),
            twinShortVideos: isTwinShort
              ? [created, ...(state.twinShortVideos || []).filter((v) => v?.id !== created.id)].slice(0, 200)
              : state.twinShortVideos,
          }));
        }
      } catch (_) {}

      if (musicData?.id && musicData?.source === 'apple-music') {
        await supabase.rpc('increment_music_manifest', {
          track_id: musicData.id,
          track_title: musicData.title,
          track_artist: musicData.artist,
          track_cover: musicData.cover,
          track_preview: musicData.url
        });
      }

      patchUpload({
        uploadProgress: 100,
        uploadPhase: 'complete',
        uploadStatusLabel: 'Live on feed!',
      });
      if (Platform.OS === 'ios' && NativeModules.TwinUpload) {
        NativeModules.TwinUpload.finalizeActivity('Manifested! 🍀');
      }
      const { fetchVideos, fetchDiscoverVideos, fetchTwinShortVideos } = get();
      const refreshes = [fetchVideos(), fetchDiscoverVideos()];
      if (isTwinShort) refreshes.push(fetchTwinShortVideos());
      await Promise.all(refreshes);

      Notifications.scheduleNotificationAsync({
        content: { title: 'Upload Complete', body: 'Your new Vibe is now live! 🍀' },
        trigger: null,
      });

      setTimeout(
        () =>
          set({
            uploadProgress: 0,
            uploadPhase: 'idle',
            uploadStatusLabel: '',
            loading: false,
            isUploading: false,
          }),
        1500,
      );
      return data[0];
    } catch (e) {
      console.log('UPLOAD ERROR RAW:', e);
      console.log('UPLOAD ERROR JSON:', JSON.stringify(e, null, 2));

      Notifications.scheduleNotificationAsync({
        content: { title: 'Upload Failed', body: 'The manifestation could not be completed.' },
        trigger: null,
      });

      if (Platform.OS === 'ios' && NativeModules.TwinUpload) {
        NativeModules.TwinUpload.finalizeActivity('Upload Failed');
      }
      set({
        loading: false,
        uploadProgress: 0,
        uploadPhase: 'error',
        uploadStatusLabel: 'Upload failed',
        isUploading: false,
      });
      throw e;
    }
  },

  saveDraft: (videoData) => {
    const draft = {
      id: `draft_${Date.now()}`,
      created_at: new Date().toISOString(),
      ...videoData
    };
    set(state => ({ drafts: [draft, ...(state.drafts || [])] }));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  },

  removeDraft: (draftId) => {
    set(state => ({ drafts: (state.drafts || []).filter(d => d.id !== draftId) }));
  },

  postStory: async (videoUri, caption, userId, musicData = null, collabProjectId = null, isStoryAI = false, transformData = null) => {
    const storyActivityId = `story_${Date.now()}`;
    const patchUpload = (patch) => set(patch);

    set({
      isUploading: true,
      loading: true,
      uploadProgress: 5,
      uploadPhase: 'preparing',
      uploadStatusLabel: 'Preparing…',
    });

    try {
      // Manifest a dynamic, highly inspiring default caption if empty or blank
      let finalCaption = caption;
      if (!finalCaption || finalCaption.trim() === '') {
        const fallbacks = [
          "New Vibe manifested 🍀",
          "Quantum frequencies aligned ✨",
          "Manifesting the twin paradigm 🪐",
          "Capturing the timeline stream 🌊",
          "Entering the Twin World network 🍀",
          "Neural synchronization complete 🛸",
          "Dimensional resonance active 🌀",
          "A new timeline has emerged 🌅",
          "Stepping into the twin world 🚪",
          "Tuning into the synergy frequency 📻",
          "Pure manifestation energy ⚡️"
        ];
        finalCaption = fallbacks[Math.floor(Math.random() * fallbacks.length)];
      }

      // 1. Session & Identity Manifestation
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('AUTH_MANIFESTATION_FAILED: No active session detected.');
      
      const authUid = session.user.id;
      if (userId !== authUid) {
        console.warn('[Neural Gate] Identity Mismatch. Overriding with session UID.', { userId, authUid });
      }

      patchUpload({ uploadProgress: 12, uploadPhase: 'preparing', uploadStatusLabel: 'Preparing upload…' });

      const extension = videoUri.split('.').pop().toLowerCase();
      const isMov = extension === 'mov';
      const contentType = isMov ? 'video/quicktime' : 'video/mp4';
      const finalFileName = `stories/${authUid}/${Date.now()}.${extension}`;

      console.log('--- Starting story upload ---', { uri: videoUri, type: contentType });

      Notifications.scheduleNotificationAsync({
        content: { title: 'Story Uploading', body: 'Manifesting your Story in the background...' },
        trigger: null,
      });

      const uploadResult = await uploadVideoToStorage({
        videoUri,
        uploadUrl: `https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/videos/${finalFileName}`,
        accessToken: session.access_token,
        contentType,
        fileName: 'New Story',
        uploadId: storyActivityId,
        onProgress: (pct, status) => {
          patchUpload({
            uploadProgress: pct,
            uploadPhase: pct >= 85 ? 'finalizing' : 'uploading',
            uploadStatusLabel: status,
          });
        },
      });

      if (uploadResult.status !== 200) {
        console.error('[Story upload failed]', uploadResult);
        throw new Error('Background upload failed');
      }

      patchUpload({ uploadProgress: 88, uploadPhase: 'finalizing', uploadStatusLabel: 'Saving story…' });
      const { data: { publicUrl } } = supabase.storage
        .from('videos')
        .getPublicUrl(finalFileName);

      patchUpload({ uploadProgress: 92, uploadPhase: 'finalizing', uploadStatusLabel: 'Publishing…' });
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      
      const { data, error: tableError } = await supabase
        .from('videos')
        .insert([{
          user_id: userId,
          video_url: publicUrl,
          caption: finalCaption,
          is_story: true,
          expires_at: expiresAt,
          music_id: musicData?.id,
          music_name: musicData?.title || 'Original Sound',
          music_artist: musicData?.artist || '',
          music_url: musicData?.url || '',
          music_cover: musicData?.cover || '',
          collab_project_id: collabProjectId,
          is_story_ai: isStoryAI,
          video_transform: transformData,
          feed_ranking_score: 0,
        }])
        .select();

      if (tableError) throw tableError;

      // 4. Update Music Manifest Trending Numbers for Stories
      if (musicData?.id && musicData?.source === 'apple-music') {
        await supabase.rpc('increment_music_manifest', {
          track_id: musicData.id,
          track_title: musicData.title,
          track_artist: musicData.artist,
          track_cover: musicData.cover,
          track_preview: musicData.url
        });
      }

      patchUpload({
        uploadProgress: 100,
        uploadPhase: 'complete',
        uploadStatusLabel: 'Story live!',
      });
      if (Platform.OS === 'ios' && NativeModules.TwinUpload) {
        NativeModules.TwinUpload.finalizeActivity('Story Live! 🍀');
      }
      const { fetchUserStories, fetchFollowingStories, fetchStories } = get();
      try {
        await Promise.all([
          fetchUserStories(userId, userId),
          fetchFollowingStories(userId),
          fetchStories(true)
        ]);
      } catch (err) {
        console.warn('[VideoStore] Story refresh warning:', err.message);
      }
      setTimeout(
        () =>
          set({
            uploadProgress: 0,
            uploadPhase: 'idle',
            uploadStatusLabel: '',
            loading: false,
            isUploading: false,
          }),
        1500,
      );
      return data[0];
    } catch (e) {
      console.log('UPLOAD ERROR RAW:', e);
      console.log('UPLOAD ERROR JSON:', JSON.stringify(e, null, 2));
      if (Platform.OS === 'ios' && NativeModules.TwinUpload) {
        NativeModules.TwinUpload.finalizeActivity('Story Failed');
      }
      set({
        loading: false,
        uploadProgress: 0,
        uploadPhase: 'error',
        uploadStatusLabel: 'Upload failed',
        isUploading: false,
      });
      throw e;
    }
  },

  fetchFollowingStories: async (userId) => {
    try {
      // 1. Get list of followed user IDs
      const { data: follows } = await supabase
        .from('follows')
        .select('following_id')
        .eq('follower_id', userId);
      
      const followedIds = follows?.map(f => f.following_id) || [];
      if (followedIds.length === 0) {
        set({ followingStories: [] });
        return [];
      }

      // 2. Fetch all active stories from those users
      const { data: allStories, error } = await supabase
        .from('videos')
        .select(`
          *,
          profiles:user_id (
            username,
            avatar_url
          )
        `)
        .in('user_id', followedIds)
        .eq('is_story', true)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });

      if (error) {
        console.log('Supabase Error (fetchFollowingStories):', error.code, error.message, error.details);
        throw error;
      }

      if (!allStories || allStories.length === 0) {
        set({ followingStories: [] });
        return [];
      }

      // 3. Check which are seen by current user
      const storyIds = allStories.map(s => s.id);
      const { data: seenData } = await supabase
        .from('story_views')
        .select('story_id')
        .eq('viewer_id', userId)
        .in('story_id', storyIds);
      
      const seenIds = new Set(seenData?.map(s => s.story_id) || []);

      // 4. Group by user
      const grouped = allStories.reduce((acc, story) => {
        const userId = story.user_id;
        if (!acc[userId]) {
          acc[userId] = {
            user_id: userId,
            username: story.profiles?.username || 'user',
            avatar_url: story.profiles?.avatar_url,
            stories: [],
            allSeen: true
          };
        }
        
        const enrichedStory = { ...story, is_seen: seenIds.has(story.id) };
        acc[userId].stories.push(enrichedStory);
        if (!enrichedStory.is_seen) acc[userId].allSeen = false;
        
        return acc;
      }, {});

      const result = Object.values(grouped);
      set({ followingStories: result });
      return result;
    } catch (err) {
      console.error('Error fetching following stories:', err.message);
      return [];
    }
  },

  fetchUserStories: async (userId, currentUserId = null) => {
    try {
      // Fetch stories with profile data
      let query = supabase
        .from('videos')
        .select(`
          *,
          profiles:user_id (
            username,
            avatar_url
          )
        `)
        .eq('user_id', userId)
        .eq('is_story', true)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });
      
      const { data, error } = await query;
      if (error) {
        console.log('Supabase Error (fetchUserStories):', error.code, error.message, error.details);
        throw error;
      }

      const { normalizeVideo } = get();
      if (currentUserId && (data?.length || 0) > 0) {
        const storyIds = data.map(s => s.id);
        const { data: seenData } = await supabase
          .from('story_views')
          .select('story_id')
          .eq('viewer_id', currentUserId)
          .in('story_id', storyIds);
        
        const seenIds = new Set(seenData?.map(s => s.story_id) || []);
        const enrichedStories = data.map(s => {
          const norm = normalizeVideo(s);
          return {
            ...norm,
            is_seen: seenIds.has(s.id)
          };
        });
        set({ stories: enrichedStories });
        return enrichedStories;
      }

      const normalized = (data || []).map(normalizeVideo);
      set({ stories: normalized });
      return normalized;
    } catch (err) {
      console.error('Error fetching stories:', err.message);
      return [];
    }
  },

  markStoryAsSeen: async (storyId, viewerId) => {
    try {
      const { error } = await supabase.rpc('mark_story_as_seen', { 
        p_story_id: storyId, 
        p_viewer_id: viewerId 
      });
      
      if (error) {
        console.log('Supabase RPC Error (markStoryAsSeen):', error.code, error.message, error.details);
      }
      
      // Optimistic update
      const { stories } = get();
      set({
        stories: stories.map(s => s.id === storyId ? { ...s, is_seen: true } : s)
      });
    } catch (err) {
      console.error('Error marking story as seen:', err.message);
    }
  },

  fetchStoryViewers: async (storyId) => {
    try {
      const { data, error } = await supabase
        .from('story_views')
        .select(`
          created_at,
          viewer_id,
          profiles (
            username,
            avatar_url
          )
        `)
        .eq('story_id', storyId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data || []).map(v => ({
        user_id: v.viewer_id,
        username: v.profiles?.username || 'user',
        avatar_url: v.profiles?.avatar_url,
        viewed_at: v.created_at
      }));
    } catch (err) {
      console.error('Error fetching story viewers:', err.message);
      return [];
    }
  },

  fetchComments: async (videoId) => {
    try {
      const { data, error } = await supabase
        .from('comments')
        .select(`
          *,
          profiles:user_id (
            username,
            avatar_url,
            twin_world_verified
          )
        `)
        .eq('video_id', videoId)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Error fetching comments:', err.message);
      return [];
    }
  },

  addComment: async (videoId, userId, content) => {
    try {
      const { data, error } = await supabase
        .from('comments')
        .insert([{ video_id: videoId, user_id: userId, content: content }])
        .select(`
          *,
          profiles:user_id (
            username,
            avatar_url
          )
        `)
        .maybeSingle();
      
      if (error) throw error;

      // Update comment count in local state globally
      get().updateVideoLocalState(videoId, v => ({ ...v, comments: (v.comments || 0) + 1 }));

      return data;
    } catch (err) {
      console.error('Error adding comment:', err.message);
      return null;
    }
  },

  deleteComment: async (commentId, videoId) => {
    try {
      const { error } = await supabase
        .from('comments')
        .delete()
        .eq('id', commentId);
      
      if (error) throw error;

      // Update comment count in local state globally
      if (videoId) {
        get().updateVideoLocalState(videoId, v => ({
          ...v,
          comments: Math.max(0, (v.comments || 0) - 1)
        }));
      }

      return true;
    } catch (err) {
      console.error('Error deleting comment:', err.message);
      return false;
    }
  },

  updateComment: async (commentId, content) => {
    try {
      const { data, error } = await supabase
        .from('comments')
        .update({ content: content })
        .eq('id', commentId)
        .select(`
          *,
          profiles:user_id (
            username,
            avatar_url
          )
        `)
        .maybeSingle();
      
      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Error updating comment:', err.message);
      return null;
    }
  },

  likeComment: async (commentId, userId) => {
    try {
      const { error } = await supabase
        .from('comment_likes')
        .insert([{ comment_id: commentId, user_id: userId }]);
      
      if (error && error.code !== '23505') throw error;
      return true;
    } catch (err) {
      console.error('Error liking comment:', err.message);
      return false;
    }
  },

  unlikeComment: async (commentId, userId) => {
    try {
      const { error } = await supabase
        .from('comment_likes')
        .delete()
        .eq('comment_id', commentId)
        .eq('user_id', userId);
      
      if (error) throw error;
      return true;
    } catch (err) {
      console.error('Error unliking comment:', err.message);
      return false;
    }
  },


  fetchSavedVideos: async (userId) => {
    try {
      const { data, error } = await supabase
        .from('bookmarks')
        .select(`
          video_id,
          videos (
            *,
            profiles:user_id ( username, avatar_url )
          )
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      const { normalizeVideo } = get();
      const normalized = data.map(b => normalizeVideo(b.videos)).filter(v => v && v.id);
      set({ savedVideos: normalized });
      return normalized;
    } catch (err) {
      console.error('Error fetching saved videos:', err.message);
      return [];
    }
  },

  searchVault: async (userId, query) => {
    try {
      const { data, error } = await supabase
        .from('bookmarks')
        .select(`
          video_id,
          videos (
            *,
            profiles:user_id ( username, avatar_url )
          )
        `)
        .eq('user_id', userId)
        .ilike('videos.caption', `%${query}%`);

      if (error) throw error;
      const { normalizeVideo } = get();
      return data.map(b => normalizeVideo(b.videos)).filter(v => v && v.id);
    } catch (err) {
      console.error('Error searching vault:', err.message);
      return [];
    }
  },

  fetchLikedVideos: async (userId) => {
    try {
      const { data, error } = await supabase
        .from('video_likes')
        .select(`
          created_at,
          videos:video_id (
            id,
            video_url,
            thumbnail_url,
            likes,
            like_count,
            caption,
            user_id,
            username,
            created_at
          )
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      const { normalizeVideo } = get();
      const normalized = (data || [])
        .map((row) => row.videos)
        .filter(Boolean)
        .map(normalizeVideo);
      set({ likedVideos: normalized });
      return normalized;
    } catch (err) {
      console.error('Error fetching liked videos:', err.message);
      return [];
    }
  },

  shareVideo: async (videoId, userId) => {
    try {
      get().updateVideoLocalState(videoId, v => ({ ...v, shares: (v.shares || 0) + 1 }));
      // Best effort backend sync
      const { error } = await supabase.rpc('increment_shares', { p_video_id: videoId });
      if (error) console.log('Backend sync error (shares):', error.message);

      // 🚀 Send Neural Notification for Share
      if (userId) {
        const { videos, discoverVideos, profileVideos } = get();
        const vid = videos.find(v => v.id === videoId) || discoverVideos.find(v => v.id === videoId) || profileVideos.find(v => v.id === videoId);
        if (vid && vid.user_id && vid.user_id !== userId) {
           const { data: userData } = await supabase.from('profiles').select('username').eq('id', userId).single();
           if (userData) {
             await notificationService.sendPushNotification(
               vid.user_id,
               'Frequency Shared',
               `@${userData.username} shared your vibe with the collective.`,
               { type: 'share', videoId, actorId: userId }
             );
           }
        }
      }
    } catch (err) {
      console.error('Error sharing video:', err.message);
    }
  },

  addReply: async (videoId, userId, parentId, content) => {
    try {
      const { data, error } = await supabase
        .from('comments')
        .insert([{ 
          video_id: videoId, 
          user_id: userId, 
          parent_id: parentId, 
          content: content 
        }])
        .select(`
          *,
          profiles:user_id (
            username,
            avatar_url
          )
        `)
        .maybeSingle();
      
      if (error) throw error;

      // Update comment count in local state globally
      get().updateVideoLocalState(videoId, v => ({
        ...v,
        comments: (v.comments || 0) + 1
      }));

      return data;
    } catch (err) {
      console.error('Error adding reply:', err.message);
      return null;
    }
  },
  fetchVaultCollections: async (userId) => {
    try {
      const { data, error } = await supabase.from('vault_collections').select('*').eq('user_id', userId);
      if (!error && data) set({ vaultCollections: data });
    } catch (e) {}
  },
  
  createVaultCollection: async (userId, name, icon = 'folder') => {
    try {
      const { data, error } = await supabase.from('vault_collections').insert({ user_id: userId, name, icon }).select().single();
      if (!error && data) {
        set(state => ({ vaultCollections: [...state.vaultCollections, data] }));
        return data;
      }
    } catch (e) {}
    return null;
  },

  deleteVideo: async (videoId, userId) => {
    try {
      // Optimistic Purge
      const { videos, discoverVideos, profileVideos, stories, followingStories, likedVideos, savedVideos } = get();
      set({
        videos: videos.filter(v => v.id !== videoId),
        discoverVideos: discoverVideos.filter(v => v.id !== videoId),
        profileVideos: profileVideos.filter(v => v.id !== videoId),
        likedVideos: (likedVideos || []).filter(v => v.id !== videoId),
        savedVideos: (savedVideos || []).filter(v => v.id !== videoId),
        stories: stories.filter(v => v.id !== videoId),
        followingStories: followingStories.map(group => ({
          ...group,
          segments: (group.segments || []).filter(v => v.id !== videoId)
        })).filter(group => group.segments.length > 0)
      });

      // Clear dependent child references to bypass Postgres foreign key constraints
      await Promise.all([
        supabase.from('video_likes').delete().eq('video_id', videoId),
        supabase.from('story_likes').delete().eq('story_id', videoId),
        supabase.from('likes').delete().eq('video_id', videoId),
        supabase.from('bookmarks').delete().eq('video_id', videoId),
        supabase.from('comments').delete().eq('video_id', videoId),
        supabase.from('story_views').delete().eq('story_id', videoId),
        supabase.from('notifications').delete().eq('video_id', videoId)
      ]);

      const { error } = await supabase
        .from('videos')
        .delete()
        .eq('id', videoId)
        .eq('user_id', userId);

      if (error) throw error;
      
      // Sync stats
      get().fetchProfileStats(userId);
      return true;
    } catch (err) {
      console.error('--- Neural Deletion Failure ---', err.message);
      return false;
    }
  },
}),
{
    name: 'twin-world-video-storage',
    storage: createJSONStorage(() => AsyncStorage),
    partialize: (state) => ({
      profileStats: state.profileStats,
      lastFetch: state.lastFetch,
      risingCreators: state.risingCreators,
      followingStories: state.followingStories,
    }),
  }
)
);
