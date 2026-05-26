const SORT_VIEWERS = 'viewers';
const SORT_RECENT = 'recent';
const SORT_BOOSTED = 'boosted';

export const LIVE_SORT_MODES = [SORT_VIEWERS, SORT_RECENT, SORT_BOOSTED];

export function sortLiveStreams(streams, sortMode = SORT_VIEWERS, followingIds = null) {
  const list = [...(streams || [])];
  const followSet =
    followingIds?.length > 0
      ? new Set(followingIds.map((id) => String(id)))
      : null;
  const hostKey = (s) => String(s.host_id || s.user_id || s.user?.id || '');
  list.sort((a, b) => {
    if (followSet) {
      const aFollow = followSet.has(hostKey(a)) ? 1 : 0;
      const bFollow = followSet.has(hostKey(b)) ? 1 : 0;
      if (bFollow !== aFollow) return bFollow - aFollow;
    }
    const aFeatured = a.is_featured || a.feature_config?.featured ? 1 : 0;
    const bFeatured = b.is_featured || b.feature_config?.featured ? 1 : 0;
    if (bFeatured !== aFeatured) return bFeatured - aFeatured;
    if (a.is_boosted !== b.is_boosted) return (b.is_boosted ? 1 : 0) - (a.is_boosted ? 1 : 0);
    if (sortMode === SORT_RECENT) {
      return new Date(b.started_at || b.created_at || 0) - new Date(a.started_at || a.created_at || 0);
    }
    if (sortMode === SORT_BOOSTED) {
      const boost = (b.is_boosted ? 2 : 0) - (a.is_boosted ? 2 : 0);
      if (boost) return boost;
    }
    return (b.viewer_count || b.views || 0) - (a.viewer_count || a.views || 0);
  });
  return list;
}

function normalizeCategory(cat) {
  if (!cat) return '';
  return String(cat).toLowerCase().trim().replace(/\s+/g, '');
}

export function filterLiveByCategory(streams, category) {
  if (!category || category === 'all') return streams;
  const want = normalizeCategory(category);
  return (streams || []).filter((s) => {
    const cat = normalizeCategory(s.category || s.feature_config?.category);
    if (!cat) return want === 'other';
    if (want === 'hoodtv') return cat.includes('hood');
    if (want === 'other') {
      return !['gaming', 'music', 'chat', 'hoodtv', 'hood', 'general'].some((k) => cat.includes(k));
    }
    if (want === 'chat' && cat.includes('general')) return true;
    return cat === want || cat.includes(want);
  });
}

export const LIVE_CATEGORIES = ['all', 'gaming', 'music', 'hoodtv', 'chat', 'other'];

const LIVE_HEARTBEAT_MS = 90 * 1000;
const LIVE_FRESH_MS = 5 * 60 * 1000;

/** Host signaled broadcast in the last 90 seconds (Camera LIVE heartbeat). */
export function hasRecentLiveHeartbeat(stream) {
  const at = stream?.host_last_seen_at;
  if (!at) return false;
  return Date.now() - new Date(at).getTime() < LIVE_HEARTBEAT_MS;
}

function isFreshGoLive(stream) {
  const at = stream?.created_at || stream?.started_at;
  if (!at) return false;
  return Date.now() - new Date(at).getTime() < LIVE_FRESH_MS;
}

/** Rail + vertical feed: real broadcasts only (no DB ghosts, no avatar-only placeholders). */
export function filterRealLiveStreams(streams, options = {}) {
  const { viewerId = null, broadcastingStreamId = null } = options;
  return (streams || []).filter((s) => {
    if (!s?.id || s.is_live === false) return false;
    if (s.status === 'ended' || s.ended_at) return false;
    if (s.is_really_live === false) return false;
    if (!hasRecentLiveHeartbeat(s)) return false;

    const host = s.user || s.profiles || {};
    if (!host.username && !s.username) return false;

    const hostId = s.user_id || s.host_id || host.id;
    const isActiveBroadcast =
      broadcastingStreamId && String(s.id) === String(broadcastingStreamId);
    const hasMux = Boolean(s.mux_playback_id || s.mux_hls_url);

    // Mux or fresh go-live window (Mux may still be provisioning)
    if (!hasMux && !isActiveBroadcast && !isFreshGoLive(s)) return false;

    // Hide stale self rows unless Camera LIVE is active on this stream
    if (viewerId && hostId && String(hostId) === String(viewerId) && !isActiveBroadcast) {
      return false;
    }

    return true;
  });
}
