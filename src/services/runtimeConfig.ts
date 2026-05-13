import { supabase } from '../utils/supabase';
import * as Application from 'expo-application';
import { SOFTWARE_VERSION } from '../config/softwareVersion';

type UpdateRow = {
  version: string;
  mandatory: boolean;
  rollout_percentage: number;
  min_app_version: string;
  feature_flags: Record<string, boolean>;
  release_notes: any;
};

/**
 * compareSemver
 * Compares two semantic version strings.
 * Returns 1 if a > b, -1 if a < b, 0 if equal.
 */
function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  console.log(`[Neural Sync] Comparing Local (${a}) vs Min Required (${b})`);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  return 0;
}

/**
 * bucketPercent
 * Deterministic 0..99 bucket from a stable string (user id / device id).
 */
function bucketPercent(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % 100;
}

/**
 * getRuntimeConfig
 * Fetches the latest app configuration and determines rollout status.
 */
export async function getRuntimeConfig(userId: string) {
  // Use code version as primary authority, fallback to native if needed
  const appVersion = SOFTWARE_VERSION.version || Application.nativeApplicationVersion || '0.0.0';

  const { data, error } = await supabase
    .from('current_app_update')
    .select('*')
    .single<UpdateRow>();

  if (error || !data) {
    console.warn('[RuntimeConfig] Failed to fetch remote config, using fallbacks.');
    return {
      forceUpdate: false,
      enabledFlags: {},
      releaseNotes: null,
      latestVersion: appVersion,
    };
  }

  const minVersion = data.min_app_version || '0.0.0';
  const forceUpdate = compareSemver(appVersion, minVersion) < 0;
  const inRollout = bucketPercent(userId) < (data.rollout_percentage ?? 0);
  
  console.log(`[RuntimeConfig] Parity Audit Result:`, {
    local: appVersion,
    remoteMin: minVersion,
    forceUpdate,
    latest: data.version
  });

  return {
    // Master Bypass: If we are on the current release manifest, never force update
    forceUpdate: appVersion === SOFTWARE_VERSION.version ? false : forceUpdate,
    inRollout,
    enabledFlags: data.feature_flags || {},
    releaseNotes: data.release_notes,
    latestVersion: data.version
  };
}
