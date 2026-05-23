import Constants from 'expo-constants';

/**
 * Ready Player Me public APIs and Studio were discontinued (Netflix acquisition,
 * shutdown ~Jan 2026). studio.readyplayer.me and creator iframes no longer resolve.
 * Keep false until you migrate to a replacement (e.g. Genies, custom GLB pipeline).
 */
export const RPM_SERVICE_AVAILABLE = false;

/**
 * Ready Player Me Studio subdomain (only used when RPM_SERVICE_AVAILABLE is true).
 * Set in app.json → expo.extra.rpmSubdomain.
 */
export const RPM_SUBDOMAIN =
  Constants.expoConfig?.extra?.rpmSubdomain ||
  Constants.manifest?.extra?.rpmSubdomain ||
  'demo';

export const RPM_TARGET = 'readyplayerme';

export const RPM_SHUTDOWN_MESSAGE =
  'Ready Player Me Studio and public avatar APIs were shut down in early 2026. ' +
  'Use training photos + HeyGen in Manifest Twin for likeness, or integrate a new avatar provider.';
