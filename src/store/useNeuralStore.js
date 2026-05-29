import { create } from 'zustand';
import {
  NEURAL_CONFIG,
  NeuralConfigSchema,
  normalizeNeuralConfig,
  mergeNeuralPatch,
  normalizeGraphicsConfig,
  clampGraphicsForPlatform,
  parallaxStrengthToMultiplier,
  parallaxMultiplierToStrength,
} from '../config/neuralConfig';
import { supabase } from '../utils/supabase';

/**
 * @typedef {import('../config/neuralConfig').NeuralConfig} NeuralConfig
 */

const VALID_REVERB = ['none', 'room', 'hall', 'cathedral', 'void'];
const VALID_HAPTIC_PROFILES = ['serene', 'kinetic', 'aggressive'];

const pickDefined = (value, fallback) => (value !== undefined && value !== null ? value : fallback);

const deepMergeBranches = (local, remote) => {
  const merged = { ...local };
  for (const key of Object.keys(remote || {})) {
    if (key === 'ASSETS' || key === 'VERSION') continue;
    const remoteVal = remote[key];
    if (remoteVal && typeof remoteVal === 'object' && !Array.isArray(remoteVal) && merged[key]) {
      merged[key] = { ...merged[key], ...remoteVal };
    } else if (remoteVal !== undefined) {
      merged[key] = remoteVal;
    }
  }
  return merged;
};

/**
 * useNeuralStore - Reactive state for the Twin World Neural Architecture.
 */
export const useNeuralStore = create((set, get) => ({
  /** @type {NeuralConfig} */
  config: NEURAL_CONFIG,

  /** @type {'MUSE' | 'ARCHITECT' | 'SENTRY' | 'RENEGADE'} */
  aiPersonality: 'MUSE',

  /** @type {Array<{role: string, content: string, timestamp: string}>} */
  aiMemories: [],

  updateAIPersonality: (personality) => set({ aiPersonality: personality }),

  addAIMemory: (memory) => set((state) => ({
    aiMemories: [memory, ...state.aiMemories].slice(0, 50),
  })),

  syncAIMemories: (memories) => set({ aiMemories: memories }),

  /**
   * Updates a neural branch with Zod validation.
   */
  updateConfig: (branch, updates) => {
    const next = mergeNeuralPatch(get().config, { [branch]: updates });
    set({ config: next });
    return next;
  },

  /** Mirror profile SYSTEM fields (UltraSpeed, auto-scroll). */
  applyProfileSystemPatch: (patch) => {
    if (!patch) return;
    const system = {};
    if (patch.auto_scroll_enabled != null) system.auto_scroll_enabled = patch.auto_scroll_enabled;
    if (patch.ultra_speed_enabled != null) system.ultra_speed_enabled = patch.ultra_speed_enabled;
    if (Object.keys(system).length > 0) {
      get().updateConfig('SYSTEM', system);
    }
  },

  /** Mirror profile performance fields into GRAPHICS (Command Center / Performance parity). */
  applyProfileGraphicsPatch: (patch) => {
    if (!patch) return;
    const gfx = {};
    if (patch.fidelity_mode != null) gfx.fidelity_mode = patch.fidelity_mode;
    if (patch.rendering_quality != null) {
      gfx.rendering_quality = patch.rendering_quality;
      gfx.render_tier = patch.render_tier ?? patch.rendering_quality;
    }
    if (patch.fps_limit != null) {
      gfx.fps_limit = patch.fps_limit;
      gfx.frame_rate_target = patch.fps_limit;
    }
    if (patch.ray_tracing_enabled != null) gfx.ray_tracing_enabled = patch.ray_tracing_enabled;
    if (patch.dynamic_body_reflections != null) {
      gfx.dynamic_body_reflections = patch.dynamic_body_reflections;
    }
    if (patch.realistic_glow_enabled != null) {
      gfx.realistic_glow_enabled = patch.realistic_glow_enabled;
    }
    if (patch.ui_depth_enabled != null) gfx.ui_depth_enabled = patch.ui_depth_enabled;
    if (patch.spatial_ui_enabled != null) gfx.spatial_ui_enabled = patch.spatial_ui_enabled;
    // Persisted New Day schedule → map to GRAPHICS glow night window (night is outside day window)
    if (patch.glow_day_start_hour != null && Number.isFinite(Number(patch.glow_day_start_hour))) {
      gfx.glow_night_end_hour = Number(patch.glow_day_start_hour);
    }
    if (patch.glow_day_end_hour != null && Number.isFinite(Number(patch.glow_day_end_hour))) {
      gfx.glow_night_start_hour = Number(patch.glow_day_end_hour);
    }
    if (Object.keys(gfx).length > 0) {
      get().updateConfig('GRAPHICS', clampGraphicsForPlatform(gfx));
    }
  },

  /**
   * Replaces config from a validated manifest (e.g. cloud sync).
   */
  setConfig: (config) => {
    try {
      set({ config: normalizeNeuralConfig(config) });
    } catch (e) {
      console.warn('[NeuralStore] Invalid config rejected', e?.message);
    }
  },

  syncWithProfile: (profile) => {
    if (!profile) return;

    set((state) => {
      const spatialActive = pickDefined(
        profile.spatial_ui_enabled,
        state.config.THREE_D_UI?.spatial_interaction_active
      );

      const next = mergeNeuralPatch(state.config, {
        SYSTEM: {
          auto_scroll_enabled: pickDefined(profile.auto_scroll_enabled, state.config.SYSTEM?.auto_scroll_enabled),
          ultra_speed_enabled: pickDefined(
            profile.ultra_speed_enabled,
            state.config.SYSTEM?.ultra_speed_enabled,
          ),
        },
        HAPTICS: {
          sync_enabled: pickDefined(profile.vibe_resonance_enabled, state.config.HAPTICS?.sync_enabled),
          vibe_resonance_enabled: pickDefined(profile.vibe_resonance_enabled, state.config.HAPTICS?.vibe_resonance_enabled),
        },
        AI: {
          translation_hub_active: pickDefined(profile.translation_hub_active, state.config.AI?.translation_hub_active),
        },
        AUDIO: {
          music_enabled: pickDefined(profile.music_enabled, state.config.AUDIO.music_enabled),
          music_volume: pickDefined(profile.music_volume, state.config.AUDIO.music_volume),
          spatial_audio_enabled: pickDefined(profile.spatial_audio_enabled, state.config.AUDIO.spatial_audio_enabled),
          neural_translation_enabled: pickDefined(profile.neural_translation_enabled, state.config.AUDIO.neural_translation_enabled),
          adaptive_normalization: pickDefined(profile.adaptive_normalization, state.config.AUDIO.adaptive_normalization),
          cross_fade_ms: pickDefined(profile.cross_fade_ms, state.config.AUDIO.cross_fade_ms),
          reverb_preset: VALID_REVERB.includes(profile.reverb_preset)
            ? profile.reverb_preset
            : state.config.AUDIO.reverb_preset,
          i_audio_sync_enabled: pickDefined(profile.i_audio_sync_enabled, state.config.AUDIO.i_audio_sync_enabled),
          cinematic_mode: pickDefined(profile.cinematic_mode, state.config.AUDIO.cinematic_mode),
          vibe_sync_visuals: pickDefined(profile.vibe_sync_visuals, state.config.AUDIO.vibe_sync_visuals),
        },
        GRAPHICS: clampGraphicsForPlatform({
          ...state.config.GRAPHICS,
          render_tier: profile.render_tier || profile.rendering_quality || state.config.GRAPHICS.render_tier,
          rendering_quality: profile.rendering_quality || profile.render_tier || state.config.GRAPHICS.rendering_quality,
          ray_tracing_enabled: pickDefined(profile.ray_tracing_enabled, state.config.GRAPHICS.ray_tracing_enabled),
          realistic_glow_enabled: pickDefined(profile.realistic_glow_enabled, state.config.GRAPHICS.realistic_glow_enabled),
          ui_depth_enabled: pickDefined(profile.ui_depth_enabled, state.config.GRAPHICS.ui_depth_enabled),
          fps_limit: pickDefined(profile.fps_limit, state.config.GRAPHICS.fps_limit),
          frame_rate_target: pickDefined(profile.fps_limit, state.config.GRAPHICS.frame_rate_target),
          spatial_ui_enabled: spatialActive,
          light_up_moments: pickDefined(profile.light_up_moments, state.config.GRAPHICS.light_up_moments),
          rendering_quality: profile.rendering_quality || profile.render_tier || state.config.GRAPHICS.rendering_quality,
          fidelity_mode: profile.fidelity_mode || state.config.GRAPHICS.fidelity_mode,
          dynamic_body_reflections: pickDefined(profile.dynamic_body_reflections, state.config.GRAPHICS.dynamic_body_reflections),
        }),
        THREE_D_UI: {
          ...state.config.THREE_D_UI,
          spatial_interaction_active: spatialActive,
          trigger_profile_enabled: pickDefined(profile.three_d_ui_active, state.config.THREE_D_UI?.trigger_profile_enabled ?? true),
        },
        SECURITY: {
          ...state.config.SECURITY,
          biometric_auth_enabled: pickDefined(profile.biometric_enabled, state.config.SECURITY?.biometric_auth_enabled),
          biometric_node_active: pickDefined(profile.biometric_enabled, state.config.SECURITY?.biometric_node_active),
        },
        CORE: {
          ...state.config.CORE,
          predictive_sync_enabled: pickDefined(profile.predictive_sync_v3, state.config.CORE?.predictive_sync_enabled),
          experimental_nodes_enabled: pickDefined(profile.smart_ram_ai_enabled, state.config.CORE?.experimental_nodes_enabled),
        },
        VISUALS: {
          ...state.config.VISUALS,
          core_orb_video_enabled: pickDefined(profile.core_orb_video_enabled, state.config.VISUALS?.core_orb_video_enabled),
        },
        EXPERIMENTAL_FLAGS: {
          ...state.config.EXPERIMENTAL_FLAGS,
          sentient_UI_beta: pickDefined(profile.sentient_ui_beta, state.config.EXPERIMENTAL_FLAGS?.sentient_UI_beta),
          predictive_sync_v3: pickDefined(profile.predictive_sync_v3, state.config.EXPERIMENTAL_FLAGS?.predictive_sync_v3),
          quantum_rendering: pickDefined(profile.quantum_rendering, state.config.EXPERIMENTAL_FLAGS?.quantum_rendering),
          spectral_engine_v111: pickDefined(profile.spectral_engine_v111, state.config.EXPERIMENTAL_FLAGS?.spectral_engine_v111),
        },
      });

      return { config: next };
    });
  },

  syncWithCloud: async (userId) => {
    if (!userId) return;

    try {
      const { data, error } = await supabase
        .from('neural_parameters')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) throw error;

      if (data?.config_json) {
        console.log(`[NeuralStore] Dimensional Handshake Established (v${data.version})`);

        const remote = { ...data.config_json };
        if (remote?.AUDIO?.reverb_preset && !VALID_REVERB.includes(remote.AUDIO.reverb_preset)) {
          remote.AUDIO.reverb_preset = 'room';
        }
        if (remote?.HAPTICS?.haptic_profile && !VALID_HAPTIC_PROFILES.includes(remote.HAPTICS.haptic_profile)) {
          remote.HAPTICS.haptic_profile = 'kinetic';
        }

        try {
          const parsed = NeuralConfigSchema.partial().parse(remote);
          const merged = deepMergeBranches(get().config, parsed);
          if (data.version) merged.VERSION = data.version;
          set({ config: normalizeNeuralConfig(merged) });
        } catch (validationError) {
          console.warn('[NeuralStore] Parity drift in cloud manifest. Keeping local baseline.', validationError);
        }
      } else {
        console.log('[NeuralStore] No cloud manifest found. Manifesting new neural node.');
        await get().persistToCloud(userId);
      }
    } catch (e) {
      console.error('[NeuralStore] Handshake failed:', e.message);
    }
  },

  persistToCloud: async (userId) => {
    if (!userId) return;

    const { config } = get();
    const { ASSETS, ...serializableConfig } = config;

    try {
      const validated = normalizeNeuralConfig({ ...serializableConfig, ASSETS });
      const { ASSETS: _assets, ...forCloud } = validated;
      const { error } = await supabase
        .from('neural_parameters')
        .upsert({
          user_id: userId,
          config_json: forCloud,
          version: validated.VERSION,
          last_sync: new Date().toISOString(),
        }, { onConflict: 'user_id' });

      if (error) throw error;
      console.log('[NeuralStore] Configuration Manifested to Cloud.');
    } catch (e) {
      console.error('[NeuralStore] Persistence failed:', e.message);
    }
  },

  resetConfig: () => set({ config: NEURAL_CONFIG }),

  toggleFlag: (flag) => {
    const nextState = !get().config.EXPERIMENTAL_FLAGS[flag];
    get().updateConfig('EXPERIMENTAL_FLAGS', { [flag]: nextState });

    const FLAG_PROFILE_KEYS = {
      sentient_UI_beta: 'sentient_ui_beta',
      predictive_sync_v3: 'predictive_sync_v3',
      quantum_rendering: 'quantum_rendering',
      spectral_engine_v111: 'spectral_engine_v111',
    };

    const authStore = require('./useAuthStore').useAuthStore;
    const userId = authStore.getState().user?.id;
    if (userId) {
      get().persistToCloud(userId);
      const dbKey = FLAG_PROFILE_KEYS[flag];
      if (dbKey) {
        authStore.getState().updateProfile({ [dbKey]: nextState });
      }
    }
  },

  getStability: () => get().config.DIMENSIONS.portal_stability,

  /** Parallax multiplier (0.1–3.0) for Command Center UI. */
  getParallaxMultiplier: () => parallaxStrengthToMultiplier(get().config.THREE_D_UI?.parallax_strength),

  setParallaxMultiplier: (multiplier) => {
    get().updateConfig('THREE_D_UI', {
      parallax_strength: parallaxMultiplierToStrength(multiplier),
    });
    const authStore = require('./useAuthStore').useAuthStore;
    const userId = authStore.getState().user?.id;
    if (userId) get().persistToCloud(userId);
  },

  updateTranscendence: (key, value) => {
    get().updateConfig('DIMENSIONAL_TRANSCENDENCE', { [key]: value });
    const authStore = require('./useAuthStore').useAuthStore;
    const userId = authStore.getState().user?.id;
    if (userId) get().persistToCloud(userId);
  },

  initializeHardwareParity: async () => {
    const { renderingService } = await import('../services/renderingService');
    const recommended = await renderingService.auditHardware();
    if (recommended) {
      console.log(`[NeuralStore] Hardware Parity Established: ${(recommended.rendering_quality || 'unknown').toUpperCase()} mode active.`);
      get().updateConfig('GRAPHICS', normalizeGraphicsConfig(recommended));

      const authStore = require('./useAuthStore').useAuthStore;
      const userId = authStore.getState().user?.id;
      const profile = authStore.getState().profile;
      if (userId) get().persistToCloud(userId);
      if (profile?.id) {
        authStore.getState().updateProfile({
          rendering_quality: recommended.rendering_quality,
          render_tier: recommended.rendering_quality,
          fidelity_mode: recommended.fidelity_mode,
          fps_limit: recommended.fps_limit,
          ray_tracing_enabled: recommended.ray_tracing_enabled,
          spatial_ui_enabled: recommended.spatial_ui_enabled,
          ui_depth_enabled: recommended.ui_depth_enabled,
          light_up_moments: recommended.light_up_moments,
          dynamic_body_reflections: recommended.dynamic_body_reflections,
        });
      }
    }
  },
}));
