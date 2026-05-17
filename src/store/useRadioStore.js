/**
 * Twin Network Radio Store v1.0
 * Centralized 24-Hour streaming frequency management.
 * Manages: track queue, playback state, trending sync, listener telemetry.
 */
import { create } from 'zustand';
import { supabase } from '../utils/supabase';

const FALLBACK_TRACKS = [
  {
    id: 'res-432',
    title: 'Neural Resonance',
    artist: 'Twin World AI',
    artist_id: null,
    cover: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=2564&auto=format&fit=crop',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    frequency: '432Hz',
    plays: 0,
    likes: 0,
  },
  {
    id: 'vibe-528',
    title: 'Aura Alignment',
    artist: 'Aura Nexus',
    artist_id: null,
    cover: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?q=80&w=2564&auto=format&fit=crop',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    frequency: '528Hz',
    plays: 0,
    likes: 0,
  },
  {
    id: 'cyber-963',
    title: 'Cybernetic Gaze',
    artist: 'Neo Kyoto',
    artist_id: null,
    cover: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?q=80&w=2564&auto=format&fit=crop',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
    frequency: '963Hz',
    plays: 0,
    likes: 0,
  },
];

export const useRadioStore = create((set, get) => ({
  // ─── State ───────────────────────────────────────────────────────────────
  playlist: FALLBACK_TRACKS,
  currentIndex: 0,
  isPlaying: false,
  isMiniPlayerVisible: false,
  listenerCount: 0,
  isLoadingPlaylist: false,
  lastFetchedAt: null,

  // ─── Getters ─────────────────────────────────────────────────────────────
  get activeTrack() {
    const { playlist, currentIndex } = get();
    return playlist[currentIndex] || FALLBACK_TRACKS[0];
  },

  // ─── Actions ─────────────────────────────────────────────────────────────

  /** Fetch trending tracks via RPC and populate the 24-hr queue */
  fetchTrendingQueue: async () => {
    set({ isLoadingPlaylist: true });
    try {
      const { data, error } = await supabase.rpc('fetch_trending_radio_tracks');

      if (error) throw error;

      if (data && data.length > 0) {
        const mapped = data.map((track, i) => ({
          id: track.id || `dynamic-${i}`,
          title: track.title || 'Untitled Frequency',
          artist: track.artist_name || 'Twin Artist',
          artist_id: track.user_id || null,
          cover: track.cover_url || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=2564&auto=format&fit=crop',
          url: track.audio_url,
          frequency: track.play_count ? `${track.play_count.toLocaleString()} plays` : 'Trending',
          plays: track.play_count || 0,
          likes: track.like_count || 0,
        }));
        set({ playlist: mapped, currentIndex: 0, lastFetchedAt: new Date().toISOString() });
        console.log(`[Twin Radio] Loaded ${mapped.length} trending tracks.`);
      } else {
        console.log('[Twin Radio] Registry empty — using fallback frequencies.');
      }
    } catch (err) {
      console.log('[Twin Radio] Trending fetch offline, using fallback:', err.message);
    } finally {
      set({ isLoadingPlaylist: false });
    }
  },

  /** Play / Pause toggle */
  togglePlay: () => set(state => ({ isPlaying: !state.isPlaying })),

  /** Skip to next track (wraps around) */
  nextTrack: () => set(state => ({
    currentIndex: (state.currentIndex + 1) % state.playlist.length,
    isPlaying: true,
  })),

  /** Go back one track */
  prevTrack: () => set(state => ({
    currentIndex: (state.currentIndex - 1 + state.playlist.length) % state.playlist.length,
    isPlaying: true,
  })),

  /** Jump directly to a specific index */
  jumpTo: (index) => set({ currentIndex: index, isPlaying: true }),

  /** Show / hide mini-player HUD */
  showMiniPlayer: () => set({ isMiniPlayerVisible: true }),
  hideMiniPlayer: () => set({ isMiniPlayerVisible: false }),

  /** Update live listener count from WebSocket presence */
  setListenerCount: (count) => set({ listenerCount: count }),

  /** Register a play on the active track for trending algorithm */
  recordPlay: async () => {
    const { activeTrack } = get();
    if (!activeTrack?.id || activeTrack.id.startsWith('res-') || activeTrack.id.startsWith('vibe-') || activeTrack.id.startsWith('cyber-')) return;
    try {
      await supabase.rpc('increment_radio_play', { p_track_id: activeTrack.id });
    } catch (err) {
      console.log('[Twin Radio] Play registration skipped:', err.message);
    }
  },
}));
