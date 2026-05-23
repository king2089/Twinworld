/** Deterministic 1:1 call channel so caller and callee join the same Agora room. */
export function buildPeerCallChannelName(userIdA, userIdB) {
  if (!userIdA || !userIdB) return '';
  const [a, b] = [userIdA, userIdB].sort();
  return `call_${a}_${b}`;
}

export function parseCallSignal(content) {
  if (typeof content !== 'string' || !content.startsWith('CALL_SIGNAL:')) return null;
  const parts = content.split(':');
  if (parts.length < 3) return null;
  const callType = parts[1];
  const action = parts[2];
  if (!['video', 'audio'].includes(callType)) return null;
  if (!['INIT', 'ACCEPTED', 'DECLINED'].includes(action)) return null;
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
  return null;
}

export function getCallPreviewIcon(callType, action) {
  if (action === 'DECLINED') return 'close-circle';
  if (action === 'ACCEPTED') return 'checkmark-circle';
  return callType === 'audio' ? 'call' : 'videocam';
}

export function getCallPreviewColor(action) {
  if (action === 'DECLINED') return '#FF453A';
  if (action === 'ACCEPTED') return '#34C759';
  return '#00CCFF';
}

/** Call signaling rows should not light up the messages unread badge. */
export function shouldCallSignalAffectUnread(content) {
  return false;
}
