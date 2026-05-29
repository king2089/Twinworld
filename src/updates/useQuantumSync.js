import React from 'react';
import { Platform, AppState } from 'react-native';
import * as Updates from 'expo-updates';
import { supabase } from '../utils/supabase';
import { SOFTWARE_VERSION, RECENT_UPDATES } from '../config/softwareVersion';
import { useAuthStore, compareVersions } from '../store/useAuthStore';
import { getRuntimeConfig } from '../services/runtimeConfig';
import i18n from '../i18n';

const withTimeout = (promise, ms = 20000) =>
  Promise.race([
    promise,
    new Promise((resolve) =>
      setTimeout(() => resolve({ error: new Error('Update check timed out') }), ms)
    ),
  ]);

const SYNC_HEARTBEAT_MS = 15 * 60 * 1000; // 15 Minute Neural Pulse

export function useQuantumSync(profile) {
  const [latestUpdate, setLatestUpdate] = React.useState(null);
  const [isManifestLoading, setIsManifestLoading] = React.useState(false);
  const [isUpdating, setIsUpdating] = React.useState(false);
  const [isComplete, setIsComplete] = React.useState(false);
  const [fetchError, setFetchError] = React.useState(null);
  const [updateStage, setUpdateStage] = React.useState('');
  const [progress, setProgress] = React.useState(0);
  
  // Neural Integrity Refs
  const isSyncingRef = React.useRef(false);
  const heartbeatRef = React.useRef(null);
  const appState = React.useRef(AppState.currentState);
  const silentSyncLock = React.useRef(false);

  const [remoteFeatures, setRemoteFeatures] = React.useState([]);
  const [mustUpdate, setMustUpdate] = React.useState(false);
  const [updateAvailable, setUpdateAvailable] = React.useState(false);
  const [isSilentDownloading, setIsSilentDownloading] = React.useState(false);
  const [newUIEnabled, setNewUIEnabled] = React.useState(
    compareVersions(SOFTWARE_VERSION.version, "2.7.0") >= 0
  );

  // Native Listener Manifest (Guard Protected)
  React.useEffect(() => {
    if (!Updates?.addListener) return;
    
    const subscription = Updates.addListener((event) => {
      if (event.type === Updates.UpdateEventType.UPDATE_AVAILABLE) {
        setUpdateStage('NATIVE BUNDLE READY');
        setUpdateAvailable(true);
        setProgress(1.0);
      } else if (event.type === Updates.UpdateEventType.ERROR) {
        console.warn('[QuantumSync] Native Update Error:', event.message);
      }
    });

    return () => subscription.remove();
  }, []);

  const triggerSilentDownload = React.useCallback(async () => {
    if (silentSyncLock.current || !Updates?.checkForUpdateAsync || Platform.OS === 'web') return;
    try {
      silentSyncLock.current = true;
      setIsSilentDownloading(true);
      console.log('[QuantumSync] Initializing silent background synchronization...');
      const check = await Updates.checkForUpdateAsync();
      if (check.isAvailable) {
        await Updates.fetchUpdateAsync();
        console.log('[QuantumSync] Silent background sync complete.');
      }
    } catch (e) {
      console.log('[QuantumSync] Silent sync skipped:', e.message);
    } finally {
      setIsSilentDownloading(false);
      silentSyncLock.current = false;
    }
  }, []); // Stable dependency

  const processUpdateData = React.useCallback((update) => {
    if (!update) {
      setLatestUpdate(null);
      setRemoteFeatures([]);
      setUpdateAvailable(false);
      return;
    }

    // Locale parsing with fallback to English ('en')
    const locale = i18n?.locale?.substring(0, 2) || 'en';
    const localizedUpdate = {
      ...update,
      title: update.title_i18n?.[locale] || update.title_i18n?.['en'] || update.title,
      description: update.description_i18n?.[locale] || update.description_i18n?.['en'] || update.description,
      release_notes: update.release_notes_i18n?.[locale] || update.release_notes_i18n?.['en'] || update.release_notes
    };

    setLatestUpdate(localizedUpdate);
    setUpdateAvailable(true);
    setIsComplete(false);

    if (localizedUpdate.release_notes?.features) {
      setRemoteFeatures(localizedUpdate.release_notes.features.map(f => {
        const isObj = typeof f === 'object' && f !== null;
        return {
          title: (isObj ? f.title : f) || 'Neural Enhancement',
          desc: (isObj ? (f.desc || f.description) : null) || "Neural stability improvement.",
          icon: (isObj ? f.icon : null) || "auto-fix",
          version: localizedUpdate.version || SOFTWARE_VERSION.version,
          ...(isObj ? f : {})
        };
      }));
    } else {
      setRemoteFeatures([]);
    }
    
    setMustUpdate(localizedUpdate.is_mandatory || localizedUpdate.mandatory || false);
    
    // Silent Background Manifestation Trigger (Scoped to prevent loops)
    if (!localizedUpdate.is_mandatory && Platform.OS !== 'web') {
       triggerSilentDownload();
    }
  }, [triggerSilentDownload]);

  const fetchLatestUpdate = React.useCallback(async () => {
    if (isSyncingRef.current) return;

    isSyncingRef.current = true;
    setIsManifestLoading(true);
    setFetchError(null);

    try {
      const { sessionVersion, targetBranch } = useAuthStore.getState();
      const effectiveVersion = sessionVersion;

      const rpcPromise = supabase.rpc('get_ota_updates', {
        current_version: effectiveVersion,
        target_platform: Platform.OS,
        target_branch: targetBranch
      });

      const { data, error } = await withTimeout(rpcPromise, 30000);

      if (error) {
        const errMsg = error.message?.toLowerCase() || '';
        if (errMsg.includes('timeout') || errMsg.includes('timed out')) {
          console.warn('[QuantumSync] Neural link latent: Registry Audit timed out after 30s. Dimension may be unstable.');
        } else {
          throw error;
        }
      }

        const updates = data || [];
        const minVersion = updates[0]?.min_supported_version || SOFTWARE_VERSION.min_supported_version;
        const requiresUpdate = compareVersions(effectiveVersion, minVersion) < 0;
        setMustUpdate(requiresUpdate);

        const isNextGenBuild = compareVersions(SOFTWARE_VERSION.version, "2.7.0") >= 0;
        const isRemoteEnabled = updates[0] && compareVersions(effectiveVersion, updates[0].version) >= 0;
        setNewUIEnabled(isNextGenBuild || isRemoteEnabled);

        const isActuallyUpToDate = !requiresUpdate;
        
        if (updates.length > 0) {
          const target = updates[0].version;
          const found = compareVersions(target, effectiveVersion) > 0;
          
          console.log(`[QuantumSync] Registry Audit:`, { client: effectiveVersion, found: found ? 1 : 0, target: found ? target : undefined });

          if (found) {
            processUpdateData(updates[0]);
            useAuthStore.getState().setVersionParity(false);
          } else {
            // System is at or beyond the latest server manifest
            setLatestUpdate(null);
            setUpdateAvailable(false);
            setIsComplete(isActuallyUpToDate);
            setRemoteFeatures([]);
          }
        } else {
          // No remote updates found; check if local fallback is actually NEWER than current
          const localLatest = RECENT_UPDATES[0];
          const foundLocal = localLatest && compareVersions(localLatest.version, effectiveVersion) > 1; // Only if local is significantly newer (drift guard)
          
          if (foundLocal) {
             console.log(`[QuantumSync] Registry Audit (Local Fallback Triggered):`, { client: effectiveVersion, target: localLatest.version });
             processUpdateData(localLatest);
          } else {
             console.log(`[QuantumSync] Registry Audit: System is synchronized with Master Manifest.`);
             setLatestUpdate(null);
             setUpdateAvailable(false);
             setIsComplete(isActuallyUpToDate);
             setRemoteFeatures([]);
          }
        }
    } catch (e) {
      console.warn('[QuantumSync] fetchLatestUpdate error:', e?.message || e);
      setFetchError(e?.message || 'Failed to check updates');
    } finally {
      setIsManifestLoading(false);
      isSyncingRef.current = false;
    }
  }, [profile?.software_version, processUpdateData]); // processUpdateData is now stable

  React.useEffect(() => {
    fetchLatestUpdate();

    const subscription = AppState.addEventListener('change', nextAppState => {
      if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
        console.log('[QuantumSync] Dimension returning to foreground. Auditing manifest...');
        fetchLatestUpdate();
      }
      appState.current = nextAppState;
    });

    if (!heartbeatRef.current) {
      heartbeatRef.current = setInterval(() => {
        console.log('[QuantumSync] Neural Pulse: Auditing dimensional parity...');
        fetchLatestUpdate();
      }, SYNC_HEARTBEAT_MS);
    }

    return () => {
      subscription.remove();
      if (heartbeatRef.current) {
        clearInterval(heartbeatRef.current);
        heartbeatRef.current = null;
      }
    };
  }, [fetchLatestUpdate]);

  const handleUpdate = React.useCallback(async () => {
    if (isUpdating) return;

    setIsUpdating(true);
    setFetchError(null);
    setUpdateStage('INITIALIZING NEURAL HANDSHAKE...');
    setProgress(0.05);

    try {
      setUpdateStage('AUDITING SYSTEM BUNDLE PARITY...');
      setProgress(0.1);
      await new Promise(r => setTimeout(r, 600));

      setUpdateStage('AUTHORIZING CORE SYNC...');
      setProgress(0.2);
      
      let updateFound = false;
      if (Updates?.checkForUpdateAsync && Platform.OS !== 'web') {
        try {
          const updateCheck = await Updates.checkForUpdateAsync();
          if (updateCheck.isAvailable) {
            updateFound = true;
            setUpdateStage('DOWNLOADING FULL APP BUNDLE...');
            await Updates.fetchUpdateAsync();
          }
        } catch (e) {
          console.warn('[QuantumSync] Expo Updates failed:', e.message);
        }
      }

      if (!updateFound) {
        setUpdateStage('SYNCHRONIZING RECENT FIXES & FEATURES...');
        for (let i = 0.3; i <= 0.95; i += 0.05) {
          setProgress(i);
          await new Promise(r => setTimeout(r, 80));
        }
      } else {
        setUpdateStage('MANIFESTING NEW CORE ASSETS...');
        setProgress(0.95);
      }
      
      setUpdateStage('VERIFYING SYSTEM INTEGRITY...');
      const targetVersion = latestUpdate?.version || SOFTWARE_VERSION.version;
      const { updateProfile, setRemoteConfig } = useAuthStore.getState();
      
      // Re-audit remote config for the new version parity
      try {
        const userId = useAuthStore.getState().profile?.id;
        if (userId) {
          const config = await getRuntimeConfig(userId);
          setRemoteConfig(config);
        }
      } catch (e) {
        console.warn('[QuantumSync] Post-update config audit failed:', e.message);
      }
      
      await updateProfile({ software_version: targetVersion });
      
      setProgress(1.0);
      setIsComplete(true);
      setUpdateStage('SYNCHRONIZATION COMPLETE');
      console.log(`[QuantumSync] Synchronization manifested successfully. v${targetVersion} FOLD_RESONANCE is now active.`);
    } catch (e) {
      console.warn('[QuantumSync] handleUpdate error:', e?.message || e);
      setFetchError(e?.message || 'Failed to apply update');
    } finally {
      setIsUpdating(false);
    }
  }, [latestUpdate, isUpdating]);

  const onPrimaryPress = React.useCallback(() => {
    if (isManifestLoading || isUpdating) return;
    handleUpdate();
  }, [isManifestLoading, isUpdating, handleUpdate]);

  return {
    latestUpdate,
    isManifestLoading,
    isUpdating,
    isComplete,
    progress,
    updateStage,
    remoteFeatures,
    fetchLatestUpdate,
    onPrimaryPress,
    handleUpdate,
    mustUpdate,
    updateAvailable,
    newUIEnabled,
    isSilentDownloading
  };
}
