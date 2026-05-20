import { create } from 'zustand';
import { NEURAL_CONFIG, NeuralConfigSchema } from '../config/neuralConfig';
import { supabase } from '../utils/supabase';

/**
 * @typedef {import('../config/neuralConfig').NeuralConfig} NeuralConfig
 */

/**
 * useNeuralStore - A reactive state machine for the Twin World Neural Architecture.
 * This store allows for real-time updates to configuration parameters, enabling
 * dynamic interaction tuning and sentient UI manifestations.
 */
export const useNeuralStore = create((set, get) => ({
  /** @type {NeuralConfig} */
  config: NEURAL_CONFIG,
  
  /** @type {'MUSE' | 'ARCHITECT' | 'SENTRY' | 'RENEGADE'} */
  aiPersonality: 'MUSE',
  
  /** @type {Array<{role: string, content: string, timestamp: string}>} */
  aiMemories: [],
  
  /**
   * Updates the sentient personality branch of the Twin AI.
   * @param {'MUSE' | 'ARCHITECT' | 'SENTRY' | 'RENEGADE'} personality 
   */
  updateAIPersonality: (personality) => set({ aiPersonality: personality }),

  /**
   * Chronicling a new sentient memory into the neural registry.
   * @param {Object} memory 
   */
  addAIMemory: (memory) => set((state) => ({
    aiMemories: [memory, ...state.aiMemories].slice(0, 50)
  })),

  /**
   * Synchronizing memory with local or remote manifestations.
   */
  syncAIMemories: (memories) => set({ aiMemories: memories }),
  
  /**
   * Updates a specific branch of the neural configuration.
   * @param {string} branch - The branch to update (e.g., 'CORE', 'HAPTICS')
   * @param {Object} updates - The new parameters to merge
   */
  updateConfig: (branch, updates) => set((state) => ({
    config: {
      ...state.config,
      [branch]: {
        ...state.config[branch],
        ...updates
      }
    }
  })),
  
  /**
   * Synchronizes the neural configuration with the user's persisted profile.
   * This is the legacy flat-field synchronization.
   * @param {Object} profile 
   */
  syncWithProfile: (profile) => {
    if (!profile) return;
    
    set((state) => ({
      config: {
        ...state.config,
        AUDIO: {
          ...state.config.AUDIO,
          music_enabled: profile.music_enabled !== undefined ? profile.music_enabled : state.config.AUDIO.music_enabled,
          music_volume: profile.music_volume !== undefined ? profile.music_volume : state.config.AUDIO.music_volume,
          spatial_audio_enabled: profile.spatial_audio_enabled !== undefined ? profile.spatial_audio_enabled : state.config.AUDIO.spatial_audio_enabled,
          neural_translation_enabled: profile.neural_translation_enabled !== undefined ? profile.neural_translation_enabled : state.config.AUDIO.neural_translation_enabled,
          adaptive_normalization: profile.adaptive_normalization !== undefined ? profile.adaptive_normalization : state.config.AUDIO.adaptive_normalization,
          cross_fade_ms: profile.cross_fade_ms !== undefined ? profile.cross_fade_ms : state.config.AUDIO.cross_fade_ms,
          reverb_preset: (['none', 'room', 'hall', 'cathedral', 'void'].includes(profile.reverb_preset))
            ? profile.reverb_preset
            : (state.config.AUDIO.reverb_preset || 'room'),
          i_audio_sync_enabled: profile.i_audio_sync_enabled !== undefined ? profile.i_audio_sync_enabled : state.config.AUDIO.i_audio_sync_enabled,
          cinematic_mode: profile.cinematic_mode !== undefined ? profile.cinematic_mode : state.config.AUDIO.cinematic_mode,
          vibe_sync_visuals: profile.vibe_sync_visuals !== undefined ? profile.vibe_sync_visuals : state.config.AUDIO.vibe_sync_visuals,
        },
        GRAPHICS: {
          ...state.config.GRAPHICS,
          render_tier: profile.render_tier || state.config.GRAPHICS.render_tier,
          ray_tracing_enabled: profile.ray_tracing_enabled !== undefined ? profile.ray_tracing_enabled : state.config.GRAPHICS.ray_tracing_enabled,
          realistic_glow_enabled: profile.realistic_glow_enabled !== undefined ? profile.realistic_glow_enabled : state.config.GRAPHICS.realistic_glow_enabled,
          ui_depth_enabled: profile.ui_depth_enabled !== undefined ? profile.ui_depth_enabled : state.config.GRAPHICS.ui_depth_enabled,
          fps_limit: profile.fps_limit !== undefined ? profile.fps_limit : state.config.GRAPHICS.fps_limit,
          spatial_ui_enabled: profile.spatial_ui_enabled !== undefined ? profile.spatial_ui_enabled : state.config.GRAPHICS.spatial_ui_enabled,
          light_up_moments: profile.light_up_moments !== undefined ? profile.light_up_moments : state.config.GRAPHICS.light_up_moments,
          rendering_quality: profile.rendering_quality || state.config.GRAPHICS.rendering_quality,
          fidelity_mode: profile.fidelity_mode || state.config.GRAPHICS.fidelity_mode,
          dynamic_body_reflections: profile.dynamic_body_reflections !== undefined ? profile.dynamic_body_reflections : state.config.GRAPHICS.dynamic_body_reflections,
        },
        VISUALS: {
          ...state.config.VISUALS,
          core_orb_video_enabled: profile.core_orb_video_enabled !== undefined ? profile.core_orb_video_enabled : state.config.VISUALS?.core_orb_video_enabled,
        },
        EXPERIMENTAL_FLAGS: {
          ...state.config.EXPERIMENTAL_FLAGS,
          sentient_UI_beta: profile.sentient_ui_beta !== undefined ? profile.sentient_ui_beta : state.config.EXPERIMENTAL_FLAGS?.sentient_UI_beta,
          predictive_sync_v3: profile.predictive_sync_v3 !== undefined ? profile.predictive_sync_v3 : state.config.EXPERIMENTAL_FLAGS?.predictive_sync_v3,
          quantum_rendering: profile.quantum_rendering !== undefined ? profile.quantum_rendering : state.config.EXPERIMENTAL_FLAGS?.quantum_rendering,
          spectral_engine_v111: profile.spectral_engine_v111 !== undefined ? profile.spectral_engine_v111 : state.config.EXPERIMENTAL_FLAGS?.spectral_engine_v111,
        }
      }
    }));
  },

  /**
   * Performs a high-fidelity cloud handshake to ensure 1:1 parity with the SENTIENCE manifest.
   * @param {string} userId 
   */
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
        
        // Sanitize known enum fields before Zod validation to prevent drift errors
        const VALID_REVERB = ['none', 'room', 'hall', 'cathedral', 'void'];
        if (data.config_json?.AUDIO?.reverb_preset && !VALID_REVERB.includes(data.config_json.AUDIO.reverb_preset)) {
          data.config_json.AUDIO.reverb_preset = 'room';
        }
        
        // Validate and merge with local manifest
        try {
          const remoteConfig = NeuralConfigSchema.partial().parse(data.config_json);
          set((state) => ({
            config: {
              ...state.config,
              ...remoteConfig,
              VERSION: data.version || state.config.VERSION
            }
          }));
        } catch (validationError) {
          console.warn('[NeuralStore] Parity drift detected in cloud manifest. Falling back to local baseline.', validationError);
        }
      } else {
        console.log('[NeuralStore] No cloud manifest found. Manifesting new neural node.');
        await get().persistToCloud(userId);
      }
    } catch (e) {
      console.error('[NeuralStore] Handshake failed:', e.message);
    }
  },

  /**
   * Persists the current neural configuration to the cloud registry.
   * @param {string} userId 
   */
  persistToCloud: async (userId) => {
    if (!userId) return;
    
    const { config } = get();
    // Strip assets and non-serializable nodes before persistence
    const { ASSETS, ...serializableConfig } = config;
    
    try {
      const { error } = await supabase
        .from('neural_parameters')
        .upsert({
          user_id: userId,
          config_json: serializableConfig,
          version: config.VERSION,
          last_sync: new Date().toISOString()
        }, { onConflict: 'user_id' });
      
      if (error) throw error;
      console.log('[NeuralStore] Configuration Manifested to Cloud.');
    } catch (e) {
      console.error('[NeuralStore] Persistence failed:', e.message);
    }
  },

  /**
   * Resets the neural configuration to the original manifest.
   */
  resetConfig: () => set({ config: NEURAL_CONFIG }),

  /**
   * Toggles an experimental flag.
   * @param {string} flag - The flag name within EXPERIMENTAL_FLAGS
   */
  toggleFlag: (flag) => {
    const nextState = !get().config.EXPERIMENTAL_FLAGS[flag];
    set((state) => ({
      config: {
        ...state.config,
        EXPERIMENTAL_FLAGS: {
          ...state.config.EXPERIMENTAL_FLAGS,
          [flag]: nextState
        }
      }
    }));
    
    // Auto-persist if user is authenticated
    const authStore = require('./useAuthStore').useAuthStore;
    const userId = authStore.getState().user?.id;
    if (userId) {
      get().persistToCloud(userId);
      const profile = authStore.getState().profile;
      if (profile) {
        const dbKey = flag.toLowerCase();
        authStore.getState().updateProfile({
          ...profile,
          [dbKey]: nextState
        });
      }
    }
  },

  /**
   * Returns the current portal stability.
   * @returns {number}
   */
  getStability: () => get().config.DIMENSIONS.portal_stability,

  /**
   * Updates a transcendental parameter.
   * @param {string} key 
   * @param {any} value 
   */
  updateTranscendence: (key, value) => {
    set((state) => ({
      config: {
        ...state.config,
        DIMENSIONAL_TRANSCENDENCE: {
          ...state.config.DIMENSIONAL_TRANSCENDENCE,
          [key]: value
        }
      }
    }));
    
    const authStore = require('./useAuthStore').useAuthStore;
    const userId = authStore.getState().user?.id;
    if (userId) get().persistToCloud(userId);
  },

  /**
   * Performs a hardware handshake and initializes graphics parity.
   */
  initializeHardwareParity: async () => {
    const { renderingService } = await import('../services/renderingService');
    const recommended = await renderingService.auditHardware();
    if (recommended) {
      console.log(`[NeuralStore] Hardware Parity Established: ${(recommended.rendering_quality || 'unknown').toUpperCase()} mode active.`);
      get().updateConfig('GRAPHICS', recommended);
      
      const authStore = require('./useAuthStore').useAuthStore;
      const userId = authStore.getState().user?.id;
      if (userId) get().persistToCloud(userId);
    }
  },
}));
