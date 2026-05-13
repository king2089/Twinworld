import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { mediaCache } from '../utils/MediaCache';
import * as Haptics from 'expo-haptics';
import { supabase } from '../utils/supabase';
import { MOCK_DISCOVER, SEED_VIDEOS } from '../data/mockData';
import { DEFAULT_AVATAR, DEFAULT_VIDEO_THUMB } from '../constants/media';

export { DEFAULT_AVATAR, DEFAULT_VIDEO_THUMB };

export const useVideoStore = create(
  persist(
    (set, get) => ({
  videos: [],
  discoverVideos: [],
  profileVideos: [],
  stories: [],
  followingStories: [], // Stories from followed users, grouped
  loading: false,
  discoverLoading: false,
  profileLoading: false,
  risingCreators: [],
  profileStats: { following: 0, followers: 0, likes: 0, views: 0 },
  lastRefresh: {}, // { category: timestamp }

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
        followers: followersCount || 0, 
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
        .from('stories')
        .select(`
          *,
          profiles:user_id (id, username, avatar_url, vibe_color)
        `)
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
      await supabase.from('story_views').upsert({ story_id: storyId, user_id: userId }, { onConflict: 'story_id,user_id' });
    } catch (e) {
      console.warn('[VideoStore] Story view tracking failed silently');
    }
  },

  // Main Feed - Supports For You and Following
  fetchVideos: async (type = 'foryou', userId = null) => {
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
        .eq('is_story', false);

      if (type === 'following' && userId) {
        // Fetch users the current user follows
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
          // If following no one, return empty to show the EmptyComponent
          set({ videos: [], loading: false });
          return;
        }
      } else if (type === 'foryou') {
        // Use high-performance RPC for AI-ranked videos
        const { data, error } = await supabase.rpc('get_ranked_videos', { 
          limit: 20, 
          offset: 0 
        });
        
        if (error) {
          console.log('Supabase RPC Error (get_ranked_videos):', error.code, error.message, error.details);
          throw error;
        }
        
        if (data && data.length > 0) {
          // Filter out "fake" videos (placeholders and broken profiles)
          const filteredData = data.filter(video => {
            const vUrl = video.video_url || video.uri || '';
            const isSystem = video.user_id?.includes('system') || 
                            video.profiles?.username?.toLowerCase() === 'twinai' ||
                            video.user?.username?.toLowerCase() === 'twinai';
            
            return vUrl && 
                   !vUrl.includes('w3schools') && 
                   !vUrl.includes('mov_bbb') &&
                   !isSystem;
          });

          if (filteredData.length > 0) {
            const { normalizeVideo } = get();
            const mapped = filteredData.map(normalizeVideo);

            // Neural Prefetch: Warm up the cache for the top 5 vibes
            filteredData.slice(0, 5).forEach(v => {
              if (v.video_url) mediaCache.prefetch(v.video_url);
            });

            set({ videos: mapped, loading: false });
            return;
          }
          // If all videos were filtered, fall through to fallback
        }
        
        // Fallback: If no ranked videos (or all were fake), show latest real vibrations
        const { data: fallbackData } = await supabase
          .from('videos')
          .select(`
            *,
            user:profiles!videos_user_id_fkey (
              username,
              avatar_url,
              id
            )
          `)
          .eq('is_story', false)
          .not('video_url', 'ilike', '%w3schools%')
          .not('video_url', 'ilike', '%mov_bbb%')
          .not('video_url', 'is', null)
          .order('created_at', { ascending: false })
          .limit(15);
          
        if (fallbackData) {
          const { normalizeVideo } = get();
          const mappedFallback = fallbackData.map(normalizeVideo);
          if (mappedFallback.length > 0) {
            set({ videos: mappedFallback, loading: false });
          } else {
            // Production Purge: No real videos found, show empty state instead of placeholders
            set({ videos: [], loading: false });
          }
        } else {
          set({ videos: [], loading: false });
        }
        return;
      }

      const { data, error } = await query.limit(20);

      if (error) throw error;
      
      if (data && data.length > 0) {
        const { normalizeVideo, lastRefresh } = get();
        const mappedVideos = data.map(normalizeVideo);

        // Neural Prefetch: Warm up the cache for the top 5 vibes
        data.slice(0, 5).forEach(v => {
          if (v.video_url) mediaCache.prefetch(v.video_url);
        });

        set({ 
          videos: mappedVideos, 
          loading: false,
          lastRefresh: { ...lastRefresh, [type]: Date.now() }
        });
      } else {
        set({ videos: [], loading: false });
      }
    } catch (err) {
      console.error('Error fetching videos:', err.message);
      set({ error: err.message, loading: false, videos: [] });
    }
  },

  recordView: async (videoId) => {
    try {
      // Optimistic update globally
      get().updateVideoLocalState(videoId, v => ({ ...v, views: (v.views || 0) + 1 }));

      // RPC call for views
      await supabase.rpc('increment_views', { vid: videoId });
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
  fetchDiscoverVideos: async (category = 'All') => {
    set({ discoverLoading: true });
    try {
      const { normalizeVideo } = get();

      let finalVideos = [];
      const { data: ranked, error: rankedError } = await supabase.rpc('get_discovery_feed', {
        p_limit: 30,
        p_offset: 0,
      });

      if (!rankedError && ranked?.length) {
        finalVideos = ranked;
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

      const mappedDiscover = finalVideos
        .filter(v => {
          const vUrl = v.video_url || v.uri || '';
          const isSystem = v.user_id?.includes('system') || 
                          v.user?.username?.toLowerCase().includes('twin') ||
                          v.profiles?.username?.toLowerCase().includes('twin');
          
          return vUrl && 
                 !vUrl.includes('w3schools') && 
                 !vUrl.includes('mov_bbb') &&
                 !isSystem;
        })
        .map(normalizeVideo);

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

  // Profile Feed - From profile_grid_videos
  fetchProfileVideos: async (userId) => {
    // Ensure we are passing a valid UUID format, not just "king"
    const validUserId = userId === 'king' ? 'c0cc7d4f-b78a-4a0b-81c7-b5458ef6c46c' : userId;
    
    set({ profileLoading: true });
    try {
      const { data, error } = await supabase
        .from('profile_grid_videos')
        .select('*')
        .eq('user_id', validUserId);

      if (error) throw error;
      
      if (data && data.length > 0) {
        const { normalizeVideo } = get();
        set({ profileVideos: data.map(normalizeVideo), profileLoading: false });
      } else {
        set({ profileVideos: [], profileLoading: false });
      }
    } catch (err) {
      console.error('Error fetching profile videos:', err.message);
      set({ profileVideos: [], profileLoading: false });
    }
  },

  likeVideo: async (videoId, userId) => {
    // If it's a toggle, we actually don't know if it's unlike or like without checking current state.
    // Assuming the UI handles the local +1/-1 logic before calling this, or we just optimistic +1.
    // The previous implementation blindly did + 1. Let's assume it handles toggle on UI.
    get().updateVideoLocalState(videoId, v => ({ ...v, likes: (v.likes || 0) + 1 }));

    try {
      await supabase.rpc('toggle_video_like', { p_video_id: videoId });
    } catch (err) {
      console.error('Error liking video:', err.message);
    }
  },

  saveVideo: async (videoId, userId) => {
    try {
      get().updateVideoLocalState(videoId, v => ({ ...v, bookmarks: (v.bookmarks || 0) + 1 }));

      const { error } = await supabase.from('bookmarks').insert({ user_id: userId, video_id: videoId });
      if (error && error.code !== '23505') console.log('Backend sync error (bookmarks):', error.message);

      const { videos, discoverVideos, profileVideos } = get();
      const all = [...videos, ...discoverVideos, ...profileVideos];
      const vid = all.find(v => v.id === videoId);

      const videoOwner = vid?.user?.id || vid?.user_id;
      if (videoOwner && videoOwner !== userId) {
        await supabase.from('notifications').insert({
          user_id: videoOwner,
          sender_id: userId,
          type: 'bookmark',
          message: 'saved your video to their vault',
          reference_id: videoId
        }).catch(() => {});
      }
    } catch (err) {
      console.error('Error saving video:', err.message);
    }
  },

  postVideo: async (videoUri, caption, userId, username, musicData = null, collabProjectId = null) => {
    set({ loading: true, uploadProgress: 5 });
    try {
      // 1. Initial Processing
      set({ uploadProgress: 15 });
      
      // Better extension detection
      const extension = videoUri.split('.').pop().toLowerCase();
      const isMov = extension === 'mov';
      const contentType = isMov ? 'video/quicktime' : 'video/mp4';
      const finalFileName = `${userId}/${Date.now()}.${extension}`;

      const response = await fetch(videoUri);
      const arrayBuffer = await response.arrayBuffer();
      console.log('--- Starting Neural Upload (ArrayBuffer) ---', { uri: videoUri, size: arrayBuffer.byteLength, type: contentType });
      
      set({ uploadProgress: 40 });
      
      // 2. Upload to 'videos' bucket
      set({ uploadProgress: 60 });
      console.log('--- Synchronizing with Storage ---', finalFileName);
      const { data: storageData, error: storageError } = await supabase.storage
        .from('videos')
        .upload(finalFileName, arrayBuffer, {
          contentType: contentType,
          upsert: true
        });

      if (storageError) {
        console.error('--- Storage Sync Failed ---', storageError);
        throw storageError;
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
          caption: caption,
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
      const { fetchVideos, fetchDiscoverVideos } = get();
      await Promise.all([fetchVideos(), fetchDiscoverVideos()]);

      setTimeout(() => set({ uploadProgress: 0, loading: false }), 500);
      return data[0];
    } catch (e) {
      console.log('UPLOAD ERROR RAW:', e);
      console.log('UPLOAD ERROR JSON:', JSON.stringify(e, null, 2));
      set({ loading: false, uploadProgress: 0 });
      throw e;
    }
  },

  postStory: async (videoUri, userId, musicData = null, collabProjectId = null) => {
    set({ loading: true, uploadProgress: 5 });
    try {
      set({ uploadProgress: 15 });
      
      const extension = videoUri.split('.').pop().toLowerCase();
      const isMov = extension === 'mov';
      const contentType = isMov ? 'video/quicktime' : 'video/mp4';
      const finalFileName = `stories/${userId}/${Date.now()}.${extension}`;

      const response = await fetch(videoUri);
      const arrayBuffer = await response.arrayBuffer();
      console.log('--- Starting Neural Story Upload (ArrayBuffer) ---', { uri: videoUri, size: arrayBuffer.byteLength, type: contentType });
      
      set({ uploadProgress: 40 });
      
      // 2. Upload to 'videos' bucket
      set({ uploadProgress: 60 });
      const { data: storageData, error: storageError } = await supabase.storage
        .from('videos')
        .upload(finalFileName, arrayBuffer, {
          contentType: contentType,
          upsert: true
        });

      if (storageError) throw storageError;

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
          caption: 'Story',
          is_story: true,
          expires_at: expiresAt,
          music_id: musicData?.id,
          music_name: musicData?.title || 'Original Sound',
          music_artist: musicData?.artist || '',
          music_url: musicData?.url || '',
          music_cover: musicData?.cover || '',
          collab_project_id: collabProjectId,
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
      setTimeout(() => set({ uploadProgress: 0, loading: false }), 500);
      return data[0];
    } catch (e) {
      console.log('UPLOAD ERROR RAW:', e);
      console.log('UPLOAD ERROR JSON:', JSON.stringify(e, null, 2));
      set({ loading: false, uploadProgress: 0 });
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

      // If currentUserId provided, check which stories are seen
      if (currentUserId && (data?.length || 0) > 0) {
        const storyIds = data.map(s => s.id);
        const { data: seenData } = await supabase
          .from('story_views')
          .select('story_id')
          .eq('viewer_id', currentUserId)
          .in('story_id', storyIds);
        
        const seenIds = new Set(seenData?.map(s => s.story_id) || []);
        const enrichedStories = data.map(s => ({
          ...s,
          is_seen: seenIds.has(s.id)
        }));
        set({ stories: enrichedStories });
        return enrichedStories;
      }

      set({ stories: data || [] });
      return data;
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
      const { data, error } = await supabase.rpc('get_story_viewers', { 
        p_story_id: storyId 
      });

      if (error) throw error;
      return data || [];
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

  saveVideo: async (videoId, userId) => {
    try {
      get().updateVideoLocalState(videoId, v => ({ ...v, bookmarks: (v.bookmarks || 0) + 1 }));
      // Insert into bookmarks table, trigger handles the rest
      const { error } = await supabase.from('bookmarks').insert({ user_id: userId, video_id: videoId });
      if (error && error.code !== '23505') console.log('Backend sync error (bookmarks):', error.message);
      
      // Also fetch the video owner to send a notification
      const videoOwner = videos.find(v => v.id === videoId)?.user_id;
      if (videoOwner && videoOwner !== userId) {
         // Insert a notification for the owner
         await supabase.from('notifications').insert({
           user_id: videoOwner,
           sender_id: userId,
           type: 'bookmark',
           message: 'saved your video to their vault',
           reference_id: videoId
         }).catch(() => {});
      }
    } catch (err) {
      console.error('Error saving video:', err.message);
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
      return data.map(b => normalizeVideo(b.videos)).filter(v => v && v.id);
    } catch (err) {
      console.error('Error fetching saved videos:', err.message);
      return [];
    }
  },

  fetchLikedVideos: async (userId) => {
    try {
      const { data, error } = await supabase
        .from('video_likes')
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
      return data.map(l => normalizeVideo(l.videos)).filter(v => v && v.id);
    } catch (err) {
      console.error('Error fetching liked videos:', err.message);
      return [];
    }
  },

  shareVideo: async (videoId) => {
    try {
      get().updateVideoLocalState(videoId, v => ({ ...v, shares: (v.shares || 0) + 1 }));
      // Best effort backend sync
      const { error } = await supabase.rpc('increment_shares', { p_video_id: videoId });
      if (error) console.log('Backend sync error (shares):', error.message);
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
