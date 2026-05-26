import * as Linking from 'expo-linking';
import { useAuthStore } from '../store/useAuthStore';
import { navigateWhenReady } from '../navigation/rootNavigation';

/** Parse twinworld://live/:id or https://…/live/:id */
export function parseLiveDeepLink(url) {
  if (!url || typeof url !== 'string') return null;
  const { path, queryParams } = Linking.parse(url);
  const rawPath = String(path || '').replace(/^\/+/, '');
  const segments = rawPath.split('/').filter(Boolean);
  if (segments[0] === 'live' && segments[1]) {
    return { streamId: segments[1], channelName: queryParams?.channel || null };
  }
  if (queryParams?.liveStreamId || queryParams?.streamId) {
    return {
      streamId: String(queryParams.liveStreamId || queryParams.streamId),
      channelName: queryParams?.channel || null,
    };
  }
  return null;
}

export function navigateToJoinLive(streamId, extra = {}) {
  const userId = useAuthStore.getState().user?.id;
  if (!userId || !streamId) return false;
  return navigateWhenReady('JoinLive', {
    liveRoomId: streamId,
    userId,
    ...extra,
  });
}

export function handleLiveNotificationData(data) {
  const metadata = data?.record?.metadata || data || {};
  if (metadata?.type !== 'live_room' && !metadata?.streamId) return false;
  const streamId = metadata.streamId || metadata.liveStreamId;
  if (!streamId) return false;
  return navigateToJoinLive(streamId, {
    streamerId: metadata.hostId,
    channelName: metadata.channelName,
  });
}

export function handleLiveDeepLinkUrl(url) {
  const parsed = parseLiveDeepLink(url);
  if (!parsed?.streamId) return false;
  return navigateToJoinLive(parsed.streamId, {
    channelName: parsed.channelName || undefined,
  });
}
