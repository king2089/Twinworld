import { SYSTEM_SETTINGS } from '../config/systemSettings';

/** Internal live beta — owner + HoodTV test account only. */
export function canAccessLiveFeatures(user, profile) {
  const userId = user?.id ?? profile?.id;
  if (userId && userId === SYSTEM_SETTINGS.OWNER_ID) return true;

  const username = (profile?.username || '').toLowerCase();
  if (username === 'kendall' || username === 'hoodtv') return true;

  return false;
}
