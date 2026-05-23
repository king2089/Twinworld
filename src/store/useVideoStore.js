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

export { DEFAULT_AVATAR, DEFAULT_VIDEO_THUMB };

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
  loading: false,
  isUploading: false,
  uploadProgress: 0,
  discoverLoading: false,
  profileLoading: false,
  risingCreators: [],
  profileStats: { following: 0, followers: 0, likes: 0, views: 0 },
  lastRefresh: {}, // { category: timestamp }
  profilePage: 0,
  profileHasMore: true,
  vaultCollections: [], // { id, name, icon, count }
  liveStreams: [],
  liveLoading: false,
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
        vibe_color: v.user?.vibe_color || v.profiles?.vibe_color || '#FF3399'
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

      trending_reason: v.reason_label || v.trending_reason || 'Trending',
      score: v.trending_score || v.ranking_score || v.score || 0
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

  fetchLiveStreams: async () => {
    set({ liveLoading: true });
    try {
      const { data, error } = await supabase
        .from('live_streams')
        .select(`
          *,
          profiles:host_id (id, username, avatar_url, vibe_color)
        `)
        .eq('status', 'live')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Live streams get their own normalization — do NOT use normalizeVideo
      // which would inject DEFAULT_VIDEO_THUMB placeholders for missing thumbnails.
      const mapped = data.map(stream => {
        const profile = stream.profiles || {};
        const username = profile.username || 'Twin Broadcaster';
        const avatarUrl = profile.avatar_url || null;

        return {
          id: stream.id,
          is_live: true,
          channel_name: stream.channel_name,
          title: stream.title || null,
          caption: stream.title || '',
          description: stream.title || '',
          started_at: stream.created_at,
          viewer_count: stream.viewer_count || 0,
          // Explicitly null — VideoItem checks is_live and skips video playback
          uri: null,
          video_url: null,
          thumbnail: null,
          thumbnail_url: null,
          // User shape
          user_id: stream.host_id,
          username,
          avatar_url: avatarUrl,
          user: {
            id: profile.id || stream.host_id,
            username,
            avatar_url: avatarUrl,
            avatar: avatarUrl,
            vibe_color: profile.vibe_color || '#FF3399',
          },
          // Engagement defaults
          views: stream.viewer_count || 0,
          likes: 0,
          comments: 0,
          shares: 0,
          bookmarks: 0,
        };
      });

      set({ liveStreams: mapped, liveLoading: false });
    } catch (e) {
      console.error('[VideoStore] Live Stream Manifest Failure:', e);
      set({ liveLoading: false });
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

  // Main Feed - Supports For You and Following
  fetchVideos: async (type = 'foryou', userId = null) => {
    if (type === 'live') return;
    set({ loading: true });
    try {
      let query = supabase
        .from('videos')
        .select(`
          *,
          profiles:user_id (
            username,
            avatar_url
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
          set({ videos: [], loading: false });
          return;
        }
      }

      if (type === 'foryou') {
        // 1. Fetch Viral AI Manifests
        const { data: viralCasts } = await supabase
          .from('ai_casts')
          .select(`
            *,
            profiles:user_id (id, username, avatar_url, vibe_color)
          `)
          .eq('is_viral', true)
          .eq('status', 'completed')
          .order('created_at', { ascending: false })
          .limit(5);

        // 2. Fetch Ranked Organic Videos
        const { data: ranked, error: rpcError } = await supabase.rpc('get_ranked_videos', { 
          limit: 20, 
          offset: 0 
        });
        
        let allVideos = ranked || [];

        // 3. Neural Injection
        if (viralCasts && viralCasts.length > 0) {
          const normalizedCasts = viralCasts.map(cast => ({
            ...cast,
            id: `cast-${cast.id}`,
            video_url: cast.video_url,
            is_ai_cast: true,
            caption: `[AI MANIFEST] ${cast.prompt}`,
            profiles: cast.profiles
          }));
          allVideos = [...normalizedCasts, ...allVideos];
        }

        if (allVideos.length > 0) {
          const filteredData = allVideos.filter(v => {
            const vUrl = v.video_url || v.uri || '';
            return vUrl && !vUrl.includes('w3schools') && !vUrl.includes('mov_bbb') && !v.is_quarantined && !v.is_story;
          });

          if (filteredData.length > 0) {
            const { normalizeVideo } = get();
            let mapped = filteredData.map(normalizeVideo);

            // 🚀 Neural Interaction Handshake (For You)
            if (userId) {
              const videoIds = mapped.map(v => v.id);
              const [ { data: userLikes }, { data: userSaves } ] = await Promise.all([
                supabase.from('likes').select('video_id').eq('user_id', userId).in('video_id', videoIds),
                supabase.from('bookmarks').select('video_id').eq('user_id', userId).in('video_id', videoIds)
              ]);

              const likedSet = new Set(userLikes?.map(l => l.video_id) || []);
              const savedSet = new Set(userSaves?.map(s => s.video_id) || []);

              mapped = mapped.map(v => ({
                ...v,
                liked: likedSet.has(v.id),
                saved: savedSet.has(v.id)
              }));
            }

            set({ videos: mapped, loading: false });
            return;
          }
        }
        
        // Fallback
        const { data: fallbackData } = await supabase
          .from('videos')
          .select(`
            *,
            user:profiles!videos_user_id_fkey (username, avatar_url, id)
          `)
          .eq('is_story', false)
          .eq('is_quarantined', false)
          .not('video_url', 'is', null)
          .order('created_at', { ascending: false })
          .limit(15);
          
        if (fallbackData) {
          const { normalizeVideo } = get();
          set({ videos: fallbackData.map(normalizeVideo), loading: false });
        } else {
          set({ videos: [], loading: false });
        }
        return;
      }

      const { data, error } = await query.limit(20);
      if (error) throw error;
      
      let mappedVideos = data || [];

      // 🚀 Neural Interaction Handshake: Synchronize with User Registry
      if (mappedVideos.length > 0 && userId) {
        const videoIds = mappedVideos.map(v => v.id);
        
        // Parallel manifest retrieval
        const [ { data: userLikes }, { data: userSaves } ] = await Promise.all([
          supabase.from('likes').select('video_id').eq('user_id', userId).in('video_id', videoIds),
          supabase.from('bookmarks').select('video_id').eq('user_id', userId).in('video_id', videoIds)
        ]);

        const likedSet = new Set(userLikes?.map(l => l.video_id) || []);
        const savedSet = new Set(userSaves?.map(s => s.video_id) || []);

        const { normalizeVideo } = get();
        mappedVideos = mappedVideos.map(v => {
          const norm = normalizeVideo(v);
          return {
            ...norm,
            liked: likedSet.has(v.id),
            saved: savedSet.has(v.id)
          };
        });

        set({ 
          videos: mappedVideos, 
          loading: false,
          lastRefresh: { ...get().lastRefresh, [type]: Date.now() }
        });
      } else if (mappedVideos.length > 0) {
        const { normalizeVideo, lastRefresh } = get();
        set({ 
          videos: mappedVideos.map(normalizeVideo), 
          loading: false,
          lastRefresh: { ...lastRefresh, [type]: Date.now() }
        });
      } else {
        set({ videos: [], loading: false });
      }
    } catch (err) {
      console.error('[VideoStore] Neural Fetch Failure:', err.message);
      set({ loading: false, videos: [] });
    }
  },

  recordView: async (videoId) => {
    try {
      // Optimistic update globally
      get().updateVideoLocalState(videoId, v => ({ ...v, views: (v.views || 0) + 1 }));

      // RPC call for views
      await supabase.rpc('increment_views', { video_id: videoId });
    } catch (err) {
      console.error('Error recording view:', err.message);
    }
  },

  recordEngagement: async (userId, videoId, watchTime, totalDuration, source = 'feed_for_you') => {
    if (!userId || !videoId) return;
    try {
      const isCompleted = watchTime >= (totalDuration * 0.9);
      
      // 1. Log to legacy watch tracking for backwards compatibility
      await supabase.rpc('track_video_watch', {
        vid: videoId,
        uid: userId,
        watch_sec: watchTime,
        total_sec: totalDuration,
        is_completed: isCompleted
      });

      // 2. Log to high-resolution feed view tracker for AI ranking
      await supabase.rpc('track_video_watch', {
        p_video_id: videoId,
        p_watch_seconds: watchTime,
        p_completed: isCompleted,
        p_source: source
      });
    } catch (err) {
      console.error('Error recording engagement:', err.message);
    }
  },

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
          'New Dimensional Follower',
          `@${followerData.username} just synced with your aura.`,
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

  // Discover Feed - High-Performance Ranking Engine
  fetchDiscoverVideos: async (category = 'All', userId = null) => {
    set({ discoverLoading: true });
    try {
      const { normalizeVideo } = get();

      let finalVideos = [];
      const { data: ranked, error: rankedError } = await supabase.rpc('get_discovery_feed', {
        p_limit: 30,
        p_offset: 0,
      });

      if (!rankedError && ranked?.length) {
        const rankedIds = ranked.map(r => r.video_id).filter(Boolean);
        
        const { data: fullVideos, error: fullError } = await supabase
          .from('videos')
          .select(`
            *,
            user:profiles!videos_user_id_fkey (
              id,
              username,
              avatar_url,
              full_name,
              is_artist,
              artist_verified
            )
          `)
          .in('id', rankedIds)
          .eq('is_published', true)
          .eq('is_quarantined', false);

        if (!fullError && fullVideos?.length) {
          const rankedVideos = rankedIds
            .map(id => fullVideos.find(v => v.id === id))
            .filter(Boolean)
            .map(v => {
              const rankedRow = ranked.find(r => r.video_id === v.id);
              return {
                ...v,
                trending_reason: rankedRow?.reason || 'Trending Pulse',
                trending_score: rankedRow?.final_score || 0
              };
            });

          if (rankedVideos.length < 15) {
            let fallbackQuery = supabase
              .from('videos')
              .select(`
                *,
                user:profiles!videos_user_id_fkey (
                  id,
                  username,
                  avatar_url,
                  full_name,
                  is_artist,
                  artist_verified
                )
              `)
              .eq('is_story', false)
              .eq('is_published', true)
              .eq('is_quarantined', false);

            if (rankedIds.length > 0) {
              fallbackQuery = fallbackQuery.not('id', 'in', `(${rankedIds.join(',')})`);
            }

            const { data: fallbackData } = await fallbackQuery
              .order('created_at', { ascending: false })
              .limit(15 - rankedVideos.length);

            finalVideos = [...rankedVideos, ...(fallbackData || [])];
          } else {
            finalVideos = rankedVideos;
          }
        } else {
          const { data: fallbackData } = await supabase
            .from('videos')
            .select(`
              *,
              user:profiles!videos_user_id_fkey (
                id,
                username,
                avatar_url,
                full_name,
                is_artist,
                artist_verified
              )
            `)
            .eq('is_story', false)
            .eq('is_published', true)
            .eq('is_quarantined', false)
            .order('created_at', { ascending: false })
            .limit(30);
          finalVideos = fallbackData || [];
        }
      } else {
        const { data: fallbackData, error: fallbackError } = await supabase
          .from('videos')
          .select(`
            *,
            user:profiles!videos_user_id_fkey (
              id,
              username,
              avatar_url,
              full_name,
              is_artist,
              artist_verified
            )
          `)
          .eq('is_story', false)
          .eq('is_published', true)
          .eq('is_quarantined', false)
          .order('created_at', { ascending: false })
          .limit(30);

        if (fallbackError) throw fallbackError;
        finalVideos = fallbackData || [];
      }

      if (category && category !== 'All') {
        const c = category.toLowerCase();
        finalVideos = finalVideos.filter(v =>
          (v.caption || '').toLowerCase().includes(c)
        );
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
        const videoIds = mappedDiscover.map(v => v.id);
        const [ { data: userLikes }, { data: userSaves } ] = await Promise.all([
          supabase.from('likes').select('video_id').eq('user_id', userId).in('video_id', videoIds),
          supabase.from('bookmarks').select('video_id').eq('user_id', userId).in('video_id', videoIds)
        ]);

        const likedSet = new Set(userLikes?.map(l => l.video_id) || []);
        const savedSet = new Set(userSaves?.map(s => s.video_id) || []);

        mappedDiscover = mappedDiscover.map(v => ({
          ...v,
          liked: likedSet.has(v.id),
          saved: savedSet.has(v.id)
        }));
      }

      set({ 
        discoverVideos: mappedDiscover, 
        discoverLoading: false,
        lastRefresh: { ...get().lastRefresh, discovery: Date.now() }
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
          const videoIds = mapped.map(v => v.id);
          const [ { data: userLikes }, { data: userSaves } ] = await Promise.all([
            supabase.from('likes').select('video_id').eq('user_id', viewerId).in('video_id', videoIds),
            supabase.from('bookmarks').select('video_id').eq('user_id', viewerId).in('video_id', videoIds)
          ]);

          const likedSet = new Set(userLikes?.map(l => l.video_id) || []);
          const savedSet = new Set(userSaves?.map(s => s.video_id) || []);

          mapped = mapped.map(v => ({
            ...v,
            liked: likedSet.has(v.id),
            saved: savedSet.has(v.id)
          }));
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
                 'New Pulse Manifested',
                 `@${userData.username} resonated with your video.`,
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
                 'New Pulse Manifested',
                 `@${userData.username} resonated with your video.`,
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

  postVideo: async (videoUri, caption, userId, username, musicData = null, collabProjectId = null) => {
    const activityId = `video_${Date.now()}`;
    set({ isUploading: true, loading: true, uploadProgress: 5 });
    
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

      set({ uploadProgress: 15 });
      
      // Better extension detection
      const extension = videoUri.split('.').pop().toLowerCase();
      const isMov = extension === 'mov';
      const contentType = isMov ? 'video/quicktime' : 'video/mp4';
      const finalFileName = `${authUid}/${Date.now()}.${extension}`;

      const supabaseUrl = 'https://ucfzkreczbzfqvjnelwk.supabase.co';
      const uploadUrl = `${supabaseUrl}/storage/v1/object/videos/${finalFileName}`;
      
      console.log('--- Starting Native OS Background Upload ---', { uri: videoUri, type: contentType });
      
      Notifications.scheduleNotificationAsync({
        content: { title: 'Upload Started', body: 'Manifesting your vibe in the background...' },
        trigger: null,
      });

      set({ uploadProgress: 50 });
      
      let uploadResult;
      if (Platform.OS === 'ios' && NativeModules.TwinUpload) {
        uploadResult = await NativeModules.TwinUpload.startUpload(videoUri, uploadUrl, {
          token: session.access_token,
          contentType: contentType,
          fileName: 'New Vibe',
          uploadId: activityId
        });
      } else {
        uploadResult = await FileSystem.uploadAsync(uploadUrl, videoUri, {
          httpMethod: 'POST',
          sessionType: FileSystem.FileSystemSessionType.BACKGROUND,
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            'Content-Type': contentType,
          },
        });
      }

      if (uploadResult.status !== 200) {
        console.error('--- Background Upload Failed ---', uploadResult);
        throw new Error('Background upload failed');
      }

      set({ uploadProgress: 85 });
      const { data: { publicUrl } } = supabase.storage
        .from('videos')
        .getPublicUrl(finalFileName);

      // 3. Finalizing (Insert into database)
      set({ uploadProgress: 95 });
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
        }])
        .select();

      if (tableError) throw tableError;

      // 4. Update Music Manifest Trending Numbers
      if (musicData?.id && musicData?.source === 'apple-music') {
        await supabase.rpc('increment_music_manifest', {
          track_id: musicData.id,
          track_title: musicData.title,
          track_artist: musicData.artist,
          track_cover: musicData.cover,
          track_preview: musicData.url
        });
      }

      // 4. Refresh & Success
      set({ uploadProgress: 100 });
      if (Platform.OS === 'ios' && NativeModules.TwinUpload) {
        NativeModules.TwinUpload.finalizeActivity('Manifested! 🍀');
      }
      const { fetchVideos, fetchDiscoverVideos } = get();
      await Promise.all([fetchVideos(), fetchDiscoverVideos()]);

      Notifications.scheduleNotificationAsync({
        content: { title: 'Upload Complete', body: 'Your new Vibe is now live! 🍀' },
        trigger: null,
      });

      setTimeout(() => set({ uploadProgress: 0, loading: false, isUploading: false }), 1500);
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
      set({ loading: false, uploadProgress: 0, isUploading: false });
      throw e;
    }
  },

  postStory: async (videoUri, caption, userId, musicData = null, collabProjectId = null, isStoryAI = false) => {
    const storyActivityId = `story_${Date.now()}`;
    set({ isUploading: true, loading: true, uploadProgress: 5 });
    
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

      set({ uploadProgress: 15 });
      
      const extension = videoUri.split('.').pop().toLowerCase();
      const isMov = extension === 'mov';
      const contentType = isMov ? 'video/quicktime' : 'video/mp4';
      const finalFileName = `stories/${authUid}/${Date.now()}.${extension}`;

      const supabaseUrl = 'https://ucfzkreczbzfqvjnelwk.supabase.co';
      const uploadUrl = `${supabaseUrl}/storage/v1/object/videos/${finalFileName}`;

      console.log('--- Starting Native OS Background Story Upload ---', { uri: videoUri, type: contentType });
      
      Notifications.scheduleNotificationAsync({
        content: { title: 'Story Uploading', body: 'Manifesting your Story in the background...' },
        trigger: null,
      });

      set({ uploadProgress: 50 });
      
      let uploadResult;
      if (Platform.OS === 'ios' && NativeModules.TwinUpload) {
        uploadResult = await NativeModules.TwinUpload.startUpload(videoUri, uploadUrl, {
          token: session.access_token,
          contentType: contentType,
          fileName: 'New Story',
          uploadId: storyActivityId
        });
      } else {
        uploadResult = await FileSystem.uploadAsync(uploadUrl, videoUri, {
          httpMethod: 'POST',
          sessionType: FileSystem.FileSystemSessionType.BACKGROUND,
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            'Content-Type': contentType,
          },
        });
      }
      
      if (uploadResult.status !== 200) {
        console.error('[Background Story Storage Failure]', uploadResult);
        throw new Error('Background upload failed');
      }

      set({ uploadProgress: 85 });
      const { data: { publicUrl } } = supabase.storage
        .from('videos')
        .getPublicUrl(finalFileName);

      set({ uploadProgress: 95 });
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

      set({ uploadProgress: 100 });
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
      setTimeout(() => set({ uploadProgress: 0, loading: false, isUploading: false }), 1500);
      return data[0];
    } catch (e) {
      console.log('UPLOAD ERROR RAW:', e);
      console.log('UPLOAD ERROR JSON:', JSON.stringify(e, null, 2));
      if (Platform.OS === 'ios' && NativeModules.TwinUpload) {
        NativeModules.TwinUpload.finalizeActivity('Story Failed');
      }
      set({ loading: false, uploadProgress: 0, isUploading: false });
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
            avatar_url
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
