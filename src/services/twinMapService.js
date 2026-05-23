import { supabase } from '../utils/supabase';

/** Multiplex map realtime — one channel, many listeners (avoids subscribe-then-.on error). */
const mapListeners = new Set();
let mapChannel = null;

function broadcastMapChange(payload) {
  mapListeners.forEach((fn) => {
    try {
      fn(payload);
    } catch (e) {
      console.warn('[TwinMap] realtime listener error:', e?.message);
    }
  });
}

function ensureMapChannel() {
  if (mapChannel) return;
  mapChannel = supabase
    .channel('twin_map_live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'map_arenas' }, broadcastMapChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'map_entries' }, broadcastMapChange)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'map_artist_broadcasts' },
      broadcastMapChange,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'map_territory_blocks' },
      broadcastMapChange,
    )
    .on('postgres_changes', { event: '*', schema: 'public', table: 'map_crews' }, broadcastMapChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'map_crew_members' }, broadcastMapChange)
    .subscribe();
}

function teardownMapChannelIfIdle() {
  if (mapListeners.size === 0 && mapChannel) {
    supabase.removeChannel(mapChannel);
    mapChannel = null;
  }
}

const arenaSelect = `
  *,
  region:map_regions(id, slug, name, center_lat, center_lng, map_zoom, accent_color)
`;

export const twinMapService = {
  async fetchRegions() {
    const { data, error } = await supabase
      .from('map_regions')
      .select('*')
      .eq('is_active', true)
      .order('name');
    if (error) throw error;
    return data ?? [];
  },

  async fetchActiveArenas() {
    const { data, error } = await supabase
      .from('map_arenas')
      .select(arenaSelect)
      .in('status', ['active', 'scheduled'])
      .order('starts_at', { ascending: false });
    if (error) throw error;
    return data ?? [];
  },

  async fetchArena(arenaId) {
    const { data, error } = await supabase
      .from('map_arenas')
      .select(arenaSelect)
      .eq('id', arenaId)
      .single();
    if (error) throw error;
    return data;
  },

  async fetchLeaderboard(arenaId, limit = 25) {
    const { data, error } = await supabase
      .from('map_entries')
      .select(`
        id, user_id, score, rank, video_id, live_session_id, entry_type, created_at,
        profiles(id, username, avatar_url),
        videos(id, caption, thumbnail_url, views, like_count)
      `)
      .eq('arena_id', arenaId)
      .order('score', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data ?? [];
  },

  async fetchMyEntry(arenaId, userId) {
    const { data, error } = await supabase
      .from('map_entries')
      .select('id, video_id, score, rank, entry_type')
      .eq('arena_id', arenaId)
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    return data;
  },

  async fetchTerritoryBlocks(territoryMode = null) {
    let query = supabase
      .from('map_territory_blocks')
      .select(`
        id, region_id, territory_mode, block_key, grid_x, grid_y,
        center_lat, center_lng, half_lat, half_lng,
        claimed_by, claim_color, crew_id, heat_score, claimed_at,
        region:map_regions(id, slug, name, accent_color),
        owner:profiles!claimed_by(id, username, avatar_url),
        crew:map_crews(id, name, tag, crew_color, logo_url, territory_mode)
      `)
      .order('region_id')
      .order('grid_y')
      .order('grid_x');

    if (territoryMode) {
      query = query.eq('territory_mode', territoryMode);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data ?? [];
  },

  async claimTerritoryBlock(blockId, claimColor = null) {
    const { data, error } = await supabase.rpc('claim_map_territory_block', {
      p_block_id: blockId,
      p_claim_color: claimColor,
    });
    if (error) throw error;
    return data;
  },

  async setTerritoryColor(hexColor) {
    const invoke = () =>
      supabase.rpc('set_map_territory_color', { p_color: hexColor });

    let { data, error } = await invoke();
    if (error && /schema cache|find the function/i.test(error.message || '')) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      ({ data, error } = await invoke());
    }
    if (error) throw error;
    return data;
  },

  async assignBlockToCrew(blockId) {
    const { data, error } = await supabase.rpc('assign_territory_block_to_crew', {
      p_block_id: blockId,
    });
    if (error) throw error;
    return data;
  },

  async fetchArtistBroadcasts() {
    const { data, error } = await supabase
      .from('map_artist_broadcasts')
      .select(`
        id, lat, lng, listener_count, heat_score, arena_id, region_id, is_active,
        profiles(id, username, avatar_url),
        map_arenas(id, title, mode)
      `)
      .eq('is_active', true);
    if (error) throw error;
    return data ?? [];
  },

  async refreshScoresAndReload(arenaId) {
    await this.refreshArenaScores(arenaId);
    return this.fetchLeaderboard(arenaId);
  },

  async fetchMapProgress() {
    const { data, error } = await supabase
      .from('system_config')
      .select('twin_map_progress')
      .limit(1)
      .maybeSingle();
    if (error) return 42;
    return data?.twin_map_progress ?? 42;
  },

  async enterCreatorArena(arenaId) {
    const { data, error } = await supabase.rpc('enter_map_creator_arena', { p_arena_id: arenaId });
    if (error) throw error;
    return data;
  },

  async submitVideoEntry(entryId, videoId) {
    const { data, error } = await supabase.rpc('submit_map_video_entry', {
      p_entry_id: entryId,
      p_video_id: videoId,
    });
    if (error) throw error;
    return data;
  },

  async refreshArenaScores(arenaId) {
    const { error } = await supabase.rpc('refresh_map_arena_scores', { p_arena_id: arenaId });
    if (error) throw error;
  },

  async claimArtistBroadcast(arenaId, liveSessionId, lat, lng) {
    const { data, error } = await supabase.rpc('claim_map_artist_broadcast', {
      p_arena_id: arenaId,
      p_live_session_id: liveSessionId,
      p_lat: lat,
      p_lng: lng,
    });
    if (error) throw error;
    return data;
  },

  async settleArena(arenaId) {
    const { data, error } = await supabase.rpc('settle_map_arena', { p_arena_id: arenaId });
    if (error) throw error;
    return data;
  },

  async fetchUserVideos(userId) {
    const { data, error } = await supabase
      .from('videos')
      .select('id, caption, thumbnail_url, views, like_count, created_at')
      .eq('user_id', userId)
      .eq('is_published', true)
      .order('created_at', { ascending: false })
      .limit(40);
    if (error) throw error;
    return data ?? [];
  },

  subscribeMapUpdates(onChange) {
    if (typeof onChange === 'function') {
      mapListeners.add(onChange);
    }
    ensureMapChannel();
    return () => {
      mapListeners.delete(onChange);
      teardownMapChannelIfIdle();
    };
  },
};
