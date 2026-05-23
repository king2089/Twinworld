import { SYSTEM_SETTINGS } from '../config/systemSettings';

const isDevAccount = (profile) => {
  const username = (profile?.username || '').toLowerCase();
  return username === 'kendall' || username === 'hoodtv';
};

/** Open the live map (view regions, arenas, broadcasts). */
export function canAccessTwinMapBeta(user, profile) {
  const userId = user?.id ?? profile?.id;
  return !!(userId && profile);
}

/** Legacy alias — all authenticated users with map access can view. */
export function canViewTwinMap(user, profile) {
  return canAccessTwinMapBeta(user, profile);
}

export function canParticipateCreatorMap(profile) {
  return !!(
    profile?.is_creator || profile?.creator_mode_active ||
    profile?.id === SYSTEM_SETTINGS.OWNER_ID ||
    isDevAccount(profile)
  );
}

export function canParticipateArtistMap(profile) {
  return !!(
    profile?.is_artist || profile?.artist_mode_active ||
    profile?.id === SYSTEM_SETTINGS.OWNER_ID ||
    isDevAccount(profile)
  );
}

export function canAdminTwinMap(user, profile) {
  const userId = user?.id ?? profile?.id;
  if (userId && userId === SYSTEM_SETTINGS.OWNER_ID) return true;
  return isDevAccount(profile);
}
