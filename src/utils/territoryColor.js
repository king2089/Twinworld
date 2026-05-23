/** Deterministic territory color from user id (matches DB md5 fallback). */
export function territoryColorFromUserId(userId) {
  if (!userId) return '#00FF99';
  let hash = 0;
  const s = String(userId);
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash << 5) - hash + s.charCodeAt(i);
    hash |= 0;
  }
  const hex = (Math.abs(hash) % 0xffffff).toString(16).padStart(6, '0');
  return `#${hex.slice(0, 6).toUpperCase()}`;
}

export function territoryColorForProfile(profile, userId) {
  const custom = profile?.map_territory_color;
  if (custom && /^#[0-9A-Fa-f]{6}$/.test(custom.trim())) {
    return custom.trim().toUpperCase();
  }
  return territoryColorFromUserId(userId ?? profile?.id);
}

export function withAlpha(hex, alpha = 0.42) {
  if (!hex || !/^#[0-9A-Fa-f]{6}$/i.test(hex)) return `rgba(0, 255, 153, ${alpha})`;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
