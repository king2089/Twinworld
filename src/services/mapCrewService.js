import { supabase } from '../utils/supabase';

const crewSelect = `
  id, name, tag, leader_id, territory_mode, crew_color, logo_url, invite_code,
  max_members, revenue_split_note, heat_score, is_active, created_at,
  leader:profiles!leader_id(id, username, avatar_url)
`;

export async function uploadCrewLogo(userId, localUri) {
  if (!userId || !localUri || localUri.startsWith('http')) {
    return localUri?.startsWith('http') ? localUri : null;
  }
  const ext = (localUri.split('.').pop()?.split('?')[0] || 'jpg').toLowerCase();
  const mime = ext === 'png' ? 'image/png' : 'image/jpeg';
  const filePath = `${userId}/crew_logo_${Date.now()}.${ext === 'png' ? 'png' : 'jpg'}`;
  const fileRes = await fetch(localUri);
  const arrayBuffer = await fileRes.arrayBuffer();
  const { data, error } = await supabase.storage.from('avatars').upload(filePath, arrayBuffer, {
    contentType: mime,
    upsert: true,
  });
  if (error) throw error;
  const { data: pub } = supabase.storage.from('avatars').getPublicUrl(data.path);
  return pub.publicUrl;
}

const memberSelect = `
  id, crew_id, user_id, role, joined_at,
  profile:profiles!user_id(id, username, avatar_url)
`;

export const mapCrewService = {
  async fetchActiveCrews(territoryMode = null) {
    let query = supabase
      .from('map_crews')
      .select(crewSelect)
      .eq('is_active', true)
      .order('heat_score', { ascending: false })
      .limit(40);

    if (territoryMode) {
      query = query.eq('territory_mode', territoryMode);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data ?? [];
  },

  async fetchCrew(crewId) {
    const { data, error } = await supabase
      .from('map_crews')
      .select(crewSelect)
      .eq('id', crewId)
      .single();
    if (error) throw error;
    return data;
  },

  async fetchMyMemberships(userId) {
    const { data, error } = await supabase
      .from('map_crew_members')
      .select(`
        id, role, joined_at,
        crew:map_crews!inner(${crewSelect})
      `)
      .eq('user_id', userId);
    if (error) throw error;
    return data ?? [];
  },

  async fetchCrewMembers(crewId) {
    const { data, error } = await supabase
      .from('map_crew_members')
      .select(memberSelect)
      .eq('crew_id', crewId)
      .order('joined_at', { ascending: true });
    if (error) throw error;
    return data ?? [];
  },

  async fetchCrewBlocks(crewId) {
    const { data, error } = await supabase
      .from('map_territory_blocks')
      .select(`
        id, block_key, grid_x, grid_y, territory_mode, claim_color, heat_score,
        region:map_regions(name),
        owner:profiles!claimed_by(username)
      `)
      .eq('crew_id', crewId);
    if (error) throw error;
    return data ?? [];
  },

  async createCrew(name, territoryMode, tag = null, crewColor = null, logoUrl = null) {
    const { data, error } = await supabase.rpc('create_map_crew', {
      p_name: name,
      p_territory_mode: territoryMode,
      p_tag: tag,
      p_crew_color: crewColor,
      p_logo_url: logoUrl,
    });
    if (error) throw error;
    return data;
  },

  async updateCrewLogo(crewId, logoUrl) {
    const { data, error } = await supabase.rpc('update_map_crew_logo', {
      p_crew_id: crewId,
      p_logo_url: logoUrl,
    });
    if (error) throw error;
    return data;
  },

  async updateCrewColor(crewId, hexColor) {
    const invoke = () =>
      supabase.rpc('update_map_crew_color', { p_crew_id: crewId, p_color: hexColor });

    let { data, error } = await invoke();
    if (error && /schema cache|find the function/i.test(error.message || '')) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      ({ data, error } = await invoke());
    }
    if (error) throw error;
    return data;
  },

  async joinCrew(inviteCode) {
    const { data, error } = await supabase.rpc('join_map_crew', {
      p_invite_code: inviteCode.trim().toUpperCase(),
    });
    if (error) throw error;
    return data;
  },

  async leaveCrew() {
    const { data, error } = await supabase.rpc('leave_map_crew');
    if (error) throw error;
    return data;
  },

  async dissolveCrew() {
    const { data, error } = await supabase.rpc('dissolve_map_crew');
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
};
