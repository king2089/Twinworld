import { create } from 'zustand';
import { Image } from 'react-native';
import { supabase } from '../utils/supabase';
import { HapticEngine } from '../utils/HapticEngine';
import { Platform } from 'react-native';
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import { neuralSecurityService } from '../services/neuralSecurityService';
import { notificationService } from '../services/notificationService';
import { useNeuralStore } from './useNeuralStore';
import * as Device from 'expo-device';
import i18n from '../i18n';
import { mediaCache } from '../utils/MediaCache';
import {
  buildSmartRamProfilePatch,
  sanitizeProfilePatchForSmartRam,
  enforceSmartRamFpsOnProfile,
} from '../utils/smartRamPerformance';

const withTimeout = (promise, ms = 12000) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Auth check timed out')), ms)
    ),
  ]);

/**
 * SemVer Comparison Engine
 * Returns: 
 *   1 if a > b (a is newer)
 *  -1 if a < b (a is older)
 *   0 if a === b
 */
export const compareVersions = (v1, v2) => {
  const normalize = (v) => String(v).split('.').map(s => parseInt(s.replace(/[^0-9].*$/, ''), 10) || 0);
  const a = normalize(v1);
  const b = normalize(v2);
  const len = Math.max(a.length, b.length);
  
  for (let i = 0; i < len; i++) {
    const numA = a[i] || 0;
    const numB = b[i] || 0;
    if (numA > numB) return 1;
    if (numA < numB) return -1;
  }
  return 0;
};

export const useAuthStore = create((set, get) => ({
  session: null,
  user: null,
  profile: null,
  loading: true,
  isSyncingVersion: true,
  isUpToDate: true,
  sessionVersion: SOFTWARE_VERSION.version,
  previousSessionVersion: null,
  targetBranch: 'production',
  isOnboarded: false,
  isFreshSignup: false,
  skipUpdate: false,
  isNeuralShieldActive: true,
  requiresHandshake: false,
  handshakeChallenge: null,
  riskScore: 0,
  referralInfo: null,
  setReferralInfo: (info) => set({ referralInfo: info }),
  remoteConfig: {
    forceUpdate: false,
    enabledFlags: {},
    releaseNotes: null,
    latestVersion: SOFTWARE_VERSION.version,
    inRollout: true
  },
  setRemoteConfig: (config) => set({ remoteConfig: config }),
  setReferrer: (userId) => set({ referralInfo: { referrerId: userId } }),

  initialize: async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      let onboarded = false;
      let userProfile = null;
      if (session?.user) {
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .maybeSingle();
        
        if (profileError) {
          console.warn('Profile fetch warning:', profileError.message);
        }
        userProfile = enforceSmartRamFpsOnProfile(profile);
        onboarded = !!(userProfile?.bio || userProfile?.avatar_url);

        // --- SELF-REPORTING VERSION SYNC ---
        if (userProfile) {
          const clientVersion = SOFTWARE_VERSION.version;
          const registryVersion = userProfile.software_version || '0.0.0';
          
          // If code is newer than registry, update the manifest
          if (compareVersions(clientVersion, registryVersion) === 1) {
            console.log(`[Neural Sync] Claiming New Version Identity: ${clientVersion}`);
            const { data: updatedProfile } = await supabase
              .from('profiles')
              .update({ software_version: clientVersion })
              .eq('id', session.user.id)
              .select()
              .single();
            
            if (updatedProfile) userProfile = updatedProfile;
          }
        }
      }

      if (userProfile) {
        // --- GLOBAL i18n LOCALE SYNC ---
        if (userProfile.languages && userProfile.languages.length > 0) {
          const mainLang = userProfile.languages[0].substring(0, 2).toLowerCase();
          if (['en', 'es', 'fr', 'ja'].includes(mainLang)) {
            i18n.locale = mainLang;
          }
        }

        HapticEngine.updateSettings(userProfile);
        const neuralStore = useNeuralStore.getState();
        neuralStore.syncWithProfile(userProfile);
        await neuralStore.syncWithCloud(session.user.id);
        await neuralStore.initializeHardwareParity();
      }

      // --- MANDATORY VERSION CHECK ---
      // Hard floor check against manifest first
      let upToDate = compareVersions(SOFTWARE_VERSION.version, SOFTWARE_VERSION.min_supported_version) >= 0;
      
      try {
        const otaPromise = supabase.rpc('get_ota_updates', {
          current_version: SOFTWARE_VERSION.version,
          target_platform: Platform.OS || 'ios',
          target_branch: get().targetBranch
        });

        const { data: updates, error: otaError } = await withTimeout(otaPromise, 15000);
        
        if (otaError) throw otaError;

        if (updates && updates.length > 0) {
          const targetVersion = updates[0].version;
          const currentManifestVersion = get().sessionVersion;
          
          const remoteIsNewer = compareVersions(targetVersion, currentManifestVersion) > 0;
          if (remoteIsNewer) {
            console.log(`[AuthStore] Version Parity Audit: Manifest (${currentManifestVersion}) < Remote (${targetVersion}). Update Required.`);
            upToDate = false;
          } else {
            console.log(`[AuthStore] Version Parity Audit: Manifest (${currentManifestVersion}) is synchronized.`);
            upToDate = true;
          }
        }
      } catch (e) {
        console.warn('[AuthStore] Version Parity Audit bypassed (Timeout/Error):', e.message);
      }

      // --- NEURAL SECURITY AUDIT ---
      if (session?.user) {
        const metadata = {
          platform: Platform.OS,
          version: SOFTWARE_VERSION.version,
          timestamp: new Date().toISOString(),
          // In a real app, we'd include IP/DeviceID here
        };
        
        const audit = await neuralSecurityService.auditNeuralFrequency(session.user.id, metadata);
        if (audit.status === 'SUSPICIOUS' && audit.risk_score > 70) {
          console.warn('[NeuralShield] HIGH RISK DETECTED:', audit.reason);
          const challenge = await neuralSecurityService.triggerNeuralHandshake(session.user.id);
          set({ requiresHandshake: true, handshakeChallenge: challenge, riskScore: audit.risk_score });
        }
      }

      set({ 
        session, 
        user: session?.user ?? null, 
        profile: userProfile, 
        isOnboarded: onboarded, 
        loading: false,
        isSyncingVersion: false,
        isUpToDate: upToDate
      });

      if (userProfile) {
        get().profileDevice().catch(e => console.warn('[Smart RAM AI] Init profiling error:', e));
      }

      // Register for push notifications after successful manifestation
      if (session?.user?.id && notificationService?.registerForPushNotificationsAsync) {
        notificationService.registerForPushNotificationsAsync(session.user.id);
      }
    } catch (error) {
      console.error('Auth initialization failed:', error);
      set({ loading: false });
    }

    supabase.auth.onAuthStateChange(async (_event, session) => {
      try {
        let onboarded = false;
        let userProfile = null;
        if (session?.user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('*, stripe_connect_id')
            .eq('id', session.user.id)
            .maybeSingle();
          userProfile = profile;
          onboarded = !!(profile?.bio || profile?.avatar_url);
          if (userProfile) {
            // --- GLOBAL i18n LOCALE SYNC ---
            if (userProfile.languages && userProfile.languages.length > 0) {
              const mainLang = userProfile.languages[0].substring(0, 2).toLowerCase();
              if (['en', 'es', 'fr', 'ja'].includes(mainLang)) {
                i18n.locale = mainLang;
              }
            }
            HapticEngine.updateSettings(userProfile);
          }
        }
        set({ session, user: session?.user ?? null, profile: userProfile, isOnboarded: onboarded, loading: false });
        if (userProfile) {
          get().profileDevice().catch(e => console.warn('[Smart RAM AI] Auth change profiling error:', e));
        }
      } catch (e) {
        console.error('Auth state change error:', e);
      }
    });
  },

  setVersionParity: (value) => set({ isUpToDate: value }),
  setOnboarded: (value) => set({ isOnboarded: value }),
  setSkipUpdate: (value) => set({ skipUpdate: value }),
  setFreshSignup: (value) => set({ isFreshSignup: value }),

  signIn: async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    
    // Immediate Neural Audit after sign in
    if (data.user) {
      const metadata = {
        platform: Platform.OS,
        version: SOFTWARE_VERSION.version,
        timestamp: new Date().toISOString(),
        action: 'SIGN_IN'
      };
      const audit = await neuralSecurityService.auditNeuralFrequency(data.user.id, metadata);
      if (audit.status === 'SUSPICIOUS') {
        const challenge = await neuralSecurityService.triggerNeuralHandshake(data.user.id);
        set({ requiresHandshake: true, handshakeChallenge: challenge, riskScore: audit.risk_score });
      }
      
      // Register for push notifications after sign in
      if (notificationService?.registerForPushNotificationsAsync) {
        notificationService.registerForPushNotificationsAsync(data.user.id);
      }
    }
    
    return data;
  },

  verifyHandshake: async (response) => {
    const { user, handshakeChallenge } = get();
    if (!user || !handshakeChallenge) return false;
    
    const verified = await neuralSecurityService.verifyHandshakeResponse(user.id, handshakeChallenge, response);
    if (verified) {
      set({ requiresHandshake: false, handshakeChallenge: null, riskScore: 0 });
      HapticEngine.sync();
    } else {
      HapticEngine.error();
    }
    return verified;
  },

  signUp: async (email, password, username, isArtist = false, dob = null) => {
    set({ loading: true });
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { 
            username, 
            full_name: username, 
            is_artist: isArtist,
            dob,
            referral_id: get().referralInfo?.referrerId
          },
        },
      });
      
      if (error) throw error;
      if (data.session) {
        set({ 
          session: data.session, 
          user: data.session.user,
          profile: {
            id: data.session.user.id,
            username: username,
            full_name: username,
            is_artist: isArtist,
            dob,
            software_version: SOFTWARE_VERSION.version
          },
          isOnboarded: false
        });
      }
      return data;
    } catch (error) {
      throw error;
    } finally {
      set({ loading: false });
    }
  },

  profileDevice: async (options = {}) => {
    const { force = false } = options;
    const profile = get().profile;
    if (!profile?.id) {
      return { skipped: true, reason: 'no_profile', tier: null, memoryGB: null };
    }
    
    try {
      const totalMem = Device.totalMemory;
      const memoryGB = totalMem ? totalMem / (1024 * 1024 * 1024) : null;
      const model = Device.modelName || '';
      const brand = Device.brand || '';
      const { isBudgetCaptureDevice } = require('../utils/deviceTier');
      const isPicasso = isBudgetCaptureDevice(model, brand);
      
      let tier = 'high-end';
      if (isPicasso) {
        tier = 'low-end';
      } else if (memoryGB) {
        const threshold = Platform.OS === 'android' ? 7.5 : 4.1;
        tier = memoryGB <= threshold ? 'low-end' : 'high-end';
      } else {
        // Fallback for devices/simulators where Device.totalMemory is 0 or null
        const isOlderIphone = /iPhone (6|7|8|X|XS|XR|11)/i.test(model);
        if (isOlderIphone || Platform.OS === 'android') {
          tier = 'low-end';
        }
      }
      
      console.log(`[Smart RAM AI] Profiling Complete. RAM: ${memoryGB ? memoryGB.toFixed(2) + ' GB' : 'Unknown'}, Tier: ${tier.toUpperCase()}${isPicasso ? ' (PicassoTab Force-Low)' : ''}`);
      
      const currentGB = memoryGB ? parseFloat(memoryGB.toFixed(2)) : null;
      const isLowEnd = tier === 'low-end';
      const lowEndFpsTarget = Platform.OS === 'android' ? 30 : 60;
      const matches = 
        profile.smart_ram_ai_enabled === true &&
        profile.detected_device_tier === tier &&
        profile.device_memory_gb === currentGB &&
        (!isLowEnd || (
          profile.fidelity_mode === 'performance' &&
          profile.rendering_quality === 'low' &&
          profile.fps_limit === lowEndFpsTarget &&
          profile.ray_tracing_enabled === false &&
          profile.dynamic_body_reflections === false &&
          profile.realistic_glow_enabled === false &&
          profile.ui_depth_enabled === false
        ));

      if (matches && !force) {
        console.log('[Smart RAM AI] Profile already optimized for current device. Skipping cloud sync write.');
        return { skipped: true, tier, memoryGB: currentGB };
      }
      
      const patch = {
        smart_ram_ai_enabled: true,
        detected_device_tier: tier,
        device_memory_gb: memoryGB ? parseFloat(memoryGB.toFixed(2)) : null,
        optimized_at: new Date().toISOString()
      };

      if (tier === 'low-end') {
        Object.assign(patch, buildSmartRamProfilePatch('low-end'));
      }
      
      await get().updateProfile(patch);
      return { skipped: false, tier, memoryGB: currentGB };
    } catch (err) {
      console.warn('[Smart RAM AI] Optimization profiling failed:', err);
      return { skipped: true, reason: err?.message || 'profiling_failed', tier: null, memoryGB: null };
    }
  },

  /**
   * Manual RAM recovery from Settings → Smart RAM diagnostics.
   * Clears video cache, re-profiles device, and syncs graphics presets.
   */
  manuallyReoptimizeRAM: async () => {
    const profile = get().profile;
    if (!profile?.id) {
      return { success: false, reason: 'Sign in to run Smart RAM recovery.' };
    }

    try {
      const before = await mediaCache.getCacheSizeInfo();
      const bytesBefore = before?.totalSize || 0;

      await mediaCache.clearCache();

      const audit = await get().profileDevice({ force: true });
      if (audit?.skipped && audit?.reason && audit.reason !== 'no_profile') {
        console.warn('[Smart RAM AI] Forced profiling did not update profile:', audit.reason);
      }

      try {
        await useNeuralStore.getState().initializeHardwareParity();
      } catch (parityErr) {
        console.warn('[Smart RAM AI] Hardware parity sync:', parityErr?.message);
      }

      const tier = get().profile?.detected_device_tier || audit?.tier || 'mid-range';
      const memoryGB = get().profile?.device_memory_gb ?? audit?.memoryGB ?? null;

      console.log(
        `[Smart RAM AI] Recovery complete. Tier: ${tier}, RAM: ${
          memoryGB != null ? `${memoryGB} GB` : 'unknown'
        }, cache freed: ${(bytesBefore / (1024 * 1024)).toFixed(1)} MB`,
      );

      return {
        success: true,
        bytesFreed: bytesBefore,
        currentTier: tier,
        memoryGB,
      };
    } catch (err) {
      console.warn('[Smart RAM AI] manuallyReoptimizeRAM failed:', err);
      return {
        success: false,
        reason: err?.message || 'RAM recovery failed.',
      };
    }
  },

  signOut: async () => {
    await supabase.auth.signOut();
  },

  updateProfile: async (patch) => {
    const current = get().profile;

    if (!current?.id) {
      throw new Error('updateProfile: Missing profile id in store');
    }

    // Whitelist allowed keys for neural synchronization
    const allowed = [
      'software_version',
      'autonomous_curation_enabled',
      'full_name', 
      'avatar_url', 
      'bio', 
      'username', 
      'is_artist', 
      'is_creator',
      'is_gamer',
      'is_blogger',
      'is_fan',
      'blogger_mode_active',
      'fan_mode_active',
      'dob',
      'preferred_resolution',
      'haptic_feedback_enabled',
      'haptic_feedback_intensity',
      'auto_update_enabled',
      'command_center_onboarded',
      'custom_menu_config',
      'biometric_enabled',
      'experimental_mode',
      'incognito_mode',
      'artist_mode_active',
      'creator_mode_active',
      'gamer_mode_active',
      'is_private_profile',
      'muted_words',
      'vibe_color',
      'secondary_vibe_color',
      'map_territory_color',
      'aura_particles_enabled',
      'audio_reactive_aura',
      'ghost_mode',
      'owner_badge',
      'push_token',
      'notifications_enabled',
      'autoplay_enabled',
      'ultra_speed_enabled',
      'auto_scroll_enabled',
      'pinned_track_id',
      'pinned_track_name',
      'pinned_track_artist',
      'pinned_track_cover',
      'apple_music_connected',
      'apple_music_user_token',
      'vibe_resonance_enabled',
      'translation_hub_active',
      'spatial_audio_enabled',
      'neural_translation_enabled',
      'adaptive_normalization',
      'cross_fade_ms',
      'reverb_preset',
      'music_enabled',
      'music_volume',
      'render_tier',
      'ray_tracing_enabled',
      'realistic_glow_enabled',
      'ui_depth_enabled',
      'spatial_ui_enabled',
      'rendering_quality',
      'fidelity_mode',
      'light_up_moments',
      'fps_limit',
      'cinematic_mode',
      'vibe_sync_visuals',
      'three_d_ui_active',
      'languages',
      'aura_intensity_val',
      'pulse_speed_val',
      'dynamic_body_reflections',
      'smart_ram_ai_enabled',
      'detected_device_tier',
      'device_memory_gb',
      'optimized_at',
      'core_orb_video_enabled',
      'sentient_ui_beta',
      'predictive_sync_v3',
      'quantum_rendering',
      'spectral_engine_v111',
      'glow_in_the_dark_enabled',
      'glow_auto_night_only',
    ];
    
    let safePatch = Object.fromEntries(
      Object.entries(patch || {}).filter(([k, v]) => allowed.includes(k) && v !== undefined)
    );

    safePatch = sanitizeProfilePatchForSmartRam(safePatch, current);

    const hasGraphicsPatch =
      safePatch.fps_limit != null ||
      safePatch.fidelity_mode != null ||
      safePatch.rendering_quality != null ||
      safePatch.ray_tracing_enabled != null ||
      safePatch.dynamic_body_reflections != null;
    if (hasGraphicsPatch) {
      useNeuralStore.getState().applyProfileGraphicsPatch(safePatch);
    }

    if (safePatch.ultra_speed_enabled != null || safePatch.auto_scroll_enabled != null) {
      useNeuralStore.getState().applyProfileSystemPatch(safePatch);
    }

    if (Object.keys(safePatch).length === 0) {
      const rejectedKeys = Object.keys(patch || {}).filter(
        (k) => !allowed.includes(k) || patch[k] === undefined
      );
      if (__DEV__ && rejectedKeys.length > 0) {
        console.warn('[updateProfile] Empty or invalid patch ignored', { rejectedKeys });
      }
      return current;
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({
          ...safePatch,
          updated_at: new Date().toISOString(),
        })
        .eq('id', current.id)
        .select('*')
        .single();

      if (error) {
        console.error('[updateProfile] Supabase error', {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
          patch: safePatch,
          profileId: current.id,
        });
        throw new Error(`Profile update failed (${error.code || 'unknown'}): ${error.message}`);
      }

      if (data) {
        if (data.avatar_url) Image.prefetch(data.avatar_url);
        HapticEngine.updateSettings(data);
        
        // Re-check version parity if software_version was updated
        if (patch.software_version) {
          set((state) => ({ 
            profile: { ...state.profile, ...data },
            previousSessionVersion: state.sessionVersion,
            sessionVersion: patch.software_version,
            isUpToDate: true 
          }));
          console.log(`[AuthStore] Session Parity Restored: ${patch.software_version}`);
        } else {
          set((state) => ({ profile: { ...state.profile, ...data } }));
        }
        useNeuralStore.getState().syncWithProfile(data);
      }
      return data;
    } catch (e) {
      console.error('[updateProfile] Critical failure', e);
      throw e;
    }
  },

  syncProfileData: (data) => {
    if (!data) return;
    const normalized = enforceSmartRamFpsOnProfile(data);
    if (data.avatar_url) Image.prefetch(data.avatar_url);
    set((state) => ({
      profile: { ...state.profile, ...normalized },
    }));
    useNeuralStore.getState().syncWithProfile(normalized);
  },

  setTargetBranch: (branch) => {
    set({ targetBranch: branch });
    get().initialize(); // Re-audit immediately
  },

  rollbackSession: () => {
    const prev = get().previousSessionVersion;
    if (prev) {
      set({ sessionVersion: prev, isUpToDate: false });
    }
  },
}));
