import { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { supabase } from '../utils/supabase';

const DEDUPE_MS = 10 * 60 * 1000;

async function ensureNotificationPermission() {
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === 'granted') return true;
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch (e) {
    console.warn('[LiveNotify] permission:', e?.message);
    return false;
  }
}

async function scheduleLocalLiveNotification(title, body, data = {}) {
  try {
    const allowed = await ensureNotificationPermission();
    if (!allowed) return;
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true, data },
      trigger: null,
    });
  } catch (e) {
    console.warn('[LiveNotify] notification:', e?.message);
  }
}

function removeLiveNotifyChannels(userId) {
  const suffix = `live-notify:${userId}`;
  for (const ch of supabase.getChannels()) {
    const topic = ch.topic || '';
    if (topic === `realtime:${suffix}` || topic.endsWith(`:${suffix}`)) {
      supabase.removeChannel(ch);
    }
  }
}

function isNewlyLive(payload) {
  const row = payload?.new;
  if (!row || row.status !== 'live' || row.ended_at) return false;

  if (payload.eventType === 'INSERT') return true;

  if (payload.eventType === 'UPDATE') {
    const oldStatus = payload.old?.status;
    return oldStatus !== 'live';
  }

  return false;
}

/**
 * Foreground/local notifications when followed hosts go live.
 * Off-device push is sent from notifyFollowersHostWentLive + DB trigger.
 */
export function useLiveGoLiveNotifications(userId, { enabled = true } = {}) {
  const channelRef = useRef(null);
  const followingIdsRef = useRef([]);
  const notifiedRef = useRef(new Map());

  useEffect(() => {
    if (!enabled || !userId) return undefined;

    let cancelled = false;

    const loadFollowing = async () => {
      const { data } = await supabase
        .from('follows')
        .select('following_id')
        .eq('follower_id', userId);
      followingIdsRef.current = (data || []).map((f) => f.following_id);
    };

    const shouldNotify = (streamId) => {
      const last = notifiedRef.current.get(streamId);
      if (last && Date.now() - last < DEDUPE_MS) return false;
      notifiedRef.current.set(streamId, Date.now());
      return true;
    };

    const onLiveStreamChange = async (payload) => {
      if (cancelled || !isNewlyLive(payload)) return;

      const row = payload.new;
      if (!row?.host_id) return;

      if (!followingIdsRef.current.length) await loadFollowing();
      if (cancelled || !followingIdsRef.current.includes(row.host_id)) return;
      if (!shouldNotify(row.id)) return;

      const streamTitle = row.feature_config?.title || 'Tap to join the live';
      let hostName = 'A creator you follow';
      let hostAvatar = null;
      try {
        const { data: profile } = await supabase
          .from('profiles')
          .select('username, avatar_url')
          .eq('id', row.host_id)
          .maybeSingle();
        if (profile?.username) hostName = `@${profile.username}`;
        hostAvatar = profile?.avatar_url || null;
      } catch (_) {}

      console.log(`[LiveNotify] ${hostName} went live:`, row.id);
      await scheduleLocalLiveNotification(`${hostName} is LIVE!`, streamTitle, {
        type: 'live_room',
        streamId: row.id,
        channelName: row.channel_name,
        hostId: row.host_id,
        host: {
          username: hostName?.replace(/^@/, '') || null,
          avatar_url: hostAvatar,
        },
      });
    };

    removeLiveNotifyChannels(userId);
    ensureNotificationPermission().catch(() => {});

    const channel = supabase
      .channel(`live-notify:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'live_streams' },
        onLiveStreamChange,
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'live_streams' },
        onLiveStreamChange,
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          loadFollowing().catch((e) => console.warn('[LiveNotify] following:', e?.message));
        }
      });

    channelRef.current = channel;

    return () => {
      cancelled = true;
      channelRef.current = null;
      removeLiveNotifyChannels(userId);
    };
  }, [userId, enabled]);
}
