/** Stable Agora UID from Supabase UUID (must match token + joinChannel). */
export function hashUserIdToAgoraUid(userId) {
  if (!userId) return 0;
  if (typeof userId === 'number') return userId >>> 0;
  return Math.abs(
    userId.split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a;
    }, 0)
  ) % 4294967295;
}
