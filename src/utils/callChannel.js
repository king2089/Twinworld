export { buildPeerCallChannelName, normalizeAgoraChannelName } from './agoraChannel';

/** Map inbox/chat list rows (`user`) to VideoCall `otherUser` (`username`). */
export function peerUserForVideoCall(peer) {
  if (!peer) return null;
  return {
    ...peer,
    id: peer.id,
    username: peer.username || peer.user || 'Twin Node',
    avatar: peer.avatar || peer.avatar_url || null,
  };
}

export function parseCallSignal(content) {
  if (typeof content !== 'string' || !content.startsWith('CALL_SIGNAL:')) return null;
  const parts = content.split(':');
  if (parts.length < 3) return null;
  const callType = parts[1];
  const action = parts[2];
  if (!['video', 'audio'].includes(callType)) return null;
  if (!['INIT', 'ACCEPTED', 'DECLINED', 'ENDED'].includes(action)) return null;
  return { callType, action };
}

export function isCallSignalContent(content) {
  return parseCallSignal(content) != null;
}

export function buildCallSignal(callType, action) {
  return `CALL_SIGNAL:${callType}:${action}`;
}

export function formatCallSignalPreview(content) {
  const signal = parseCallSignal(content);
  if (!signal) return null;
  if (signal.action === 'INIT') {
    return signal.callType === 'audio' ? '📞 Voice call' : '📹 Video call';
  }
  if (signal.action === 'ACCEPTED') {
    return signal.callType === 'audio' ? '✓ Voice call answered' : '✓ Video call answered';
  }
  if (signal.action === 'DECLINED') {
    return signal.callType === 'audio' ? '✗ Voice call declined' : '✗ Video call declined';
  }
  if (signal.action === 'ENDED') {
    return signal.callType === 'audio' ? 'Voice call ended' : 'Video call ended';
  }
  return null;
}

export function getCallPreviewIcon(callType, action) {
  if (action === 'DECLINED' || action === 'ENDED') return 'close-circle';
  if (action === 'ACCEPTED') return 'checkmark-circle';
  return callType === 'audio' ? 'call' : 'videocam';
}

export function getCallPreviewColor(action) {
  if (action === 'DECLINED' || action === 'ENDED') return '#FF453A';
  if (action === 'ACCEPTED') return '#34C759';
  return '#00CCFF';
}

/** Inbox Calls tab pill label */
export function getCallRowLabel(item) {
  if (!item?.isCall) return '';
  if (item.callAction === 'INIT') {
    if (item.callDirection === 'incoming') return 'MISSED';
    return 'OUTGOING';
  }
  if (item.callAction === 'DECLINED') return 'DECLINED';
  if (item.callAction === 'ENDED') return 'ENDED';
  if (item.callAction === 'ACCEPTED') return 'ANSWERED';
  return item.callAction || '';
}

/** Call signaling rows should not light up the messages unread badge. */
export function shouldCallSignalAffectUnread(content) {
  return false;
}
