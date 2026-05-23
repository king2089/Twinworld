import { TWIN_MAP_DEFAULT_REGION } from '../config/twinMapConfig';

let locationNativeCached = null;

/** True when ExpoLocation is linked in the current native binary (dev client / release build). */
export function isExpoLocationAvailable() {
  if (locationNativeCached !== null) return locationNativeCached;
  try {
    const { requireOptionalNativeModule } = require('expo-modules-core');
    locationNativeCached = !!requireOptionalNativeModule('ExpoLocation');
  } catch {
    locationNativeCached = false;
  }
  return locationNativeCached;
}

/**
 * Centers the map on the user when permission + native module allow it.
 * Falls back to TWIN_MAP_DEFAULT_REGION (never throws).
 *
 * @param {object} fallback
 * @param {{ requestIfNeeded?: boolean }} options
 *   requestIfNeeded — call requestForegroundPermissionsAsync (requires NSLocation* in Info.plist).
 *   Default false on map load to avoid iOS fatal when plist keys are missing from an old binary.
 */
export async function resolveMapCenterRegion(
  fallback = TWIN_MAP_DEFAULT_REGION,
  { requestIfNeeded = false } = {},
) {
  if (!isExpoLocationAvailable()) {
    return fallback;
  }

  try {
    const Location = await import('expo-location');
    let { status } = await Location.getForegroundPermissionsAsync();

    if (status !== 'granted') {
      if (!requestIfNeeded || status === 'denied') return fallback;
      const asked = await Location.requestForegroundPermissionsAsync();
      status = asked.status;
      if (status !== 'granted') return fallback;
    }

    const loc = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy?.Balanced ?? 3,
    });

    return {
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      latitudeDelta: 8,
      longitudeDelta: 8,
    };
  } catch (e) {
    console.warn('[TwinMap] Location unavailable — using default region:', e?.message);
    return fallback;
  }
}
