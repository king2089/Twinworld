import { SYSTEM_SETTINGS } from '../config/systemSettings';

/**
 * Live beta gate — owner, internal accounts, and TestFlight testers with
 * `sentient_ui_beta` enabled on their profile (set via Supabase / OTA menu).
 */
export function canAccessLiveFeatures(user, profile) {
  const userId = user?.id ?? profile?.id;
  if (userId && userId === SYSTEM_SETTINGS.OWNER_ID) return true;

  if (profile?.sentient_ui_beta === true) return true;

  const username = (profile?.username || '').toLowerCase();
  if (username === 'kendall' || username === 'hoodtv') return true;

  return false;
}

/** Legacy alias for components */
export function canJoinLiveFeatures(user) {
  // Pass user as both user and profile since auth store often merges them
  return canAccessLiveFeatures(user, user);
}

/** Alias for camera/broadcasting */
export function canBroadcastLiveFeatures(user, profile) {
  return canAccessLiveFeatures(user, profile);
}
