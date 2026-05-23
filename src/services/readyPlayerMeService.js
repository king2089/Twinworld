import { RPM_SUBDOMAIN, RPM_TARGET } from '../config/rpmConfig';

/**
 * Builds the iframe/frameApi URL used by React Native WebView.
 * Mirrors readyplayerme/Example-React-Native and rpm-react-avatar-creator config.
 */
export function buildAvatarCreatorUrl(subdomain = RPM_SUBDOMAIN, config = {}) {
  let url = `https://${subdomain || 'demo'}.readyplayer.me`;

  if (config.language) {
    url += `/${config.language}`;
  }

  url += '/avatar?frameApi&source=twinworld-mobile';

  if (config.clearCache) url += '&clearCache';
  if (config.quickStart) url += '&quickStart';
  if (config.bodyType) url += `&bodyType=${config.bodyType}`;

  return url;
}

/** Subscribe to all RPM iframe events (call from WebView onLoad). */
export function buildSubscribeMessage() {
  return JSON.stringify({
    target: RPM_TARGET,
    type: 'subscribe',
    eventName: 'v1.**',
  });
}

/**
 * @param {string} raw - WebView onMessage payload
 * @returns {{ eventName: string, data?: Record<string, unknown> } | null}
 */
export function parseRpmWebViewMessage(raw) {
  try {
    const event = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (event?.source !== RPM_TARGET || !event?.eventName) return null;
    return event;
  } catch {
    return null;
  }
}

export function rpmGlbUrl(avatarId) {
  if (!avatarId) return null;
  return `https://models.readyplayer.me/${avatarId}.glb`;
}

/** 2D portrait render for profile cards and lists. */
export function rpmPortraitUrl(avatarId, size = 512) {
  if (!avatarId) return null;
  return `https://models.readyplayer.me/${avatarId}.png?camera=portrait&size=${size}`;
}

export function rpmAvatarIdFromGlbUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const match = url.match(/\/([a-f0-9]{24})\.glb/i);
  return match?.[1] || null;
}
