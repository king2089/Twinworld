import { z } from 'zod';

/**
 * NEURAL SCHEMA DEFINITION
 * Ensures runtime integrity and prevents configuration drift.
 */
export const NeuralConfigSchema = z.object({
  VERSION: z.string(),
  CORE: z.object({
    latency_threshold: z.number().min(1).max(100),
    sync_frequency: z.enum(['low', 'medium', 'high', 'ultra-high']),
    quantum_parity_check: z.boolean(),
    quantum_parity_worker_enabled: z.boolean(),
    experimental_nodes_enabled: z.boolean(),
    predictive_sync_enabled: z.boolean(),
    heartbeat_sync_ms: z.number(),
  }),
  SYSTEM: z.object({
    auto_play_video: z.boolean().default(false),
    auto_scroll_enabled: z.boolean().default(false),
    auto_scroll_speed: z.number().default(500),
  }),
  HAPTICS: z.object({
    sync_enabled: z.boolean(),
    pulse_intensity: z.number().min(0).max(1),
    haptic_profile: z.enum(['serene', 'kinetic', 'aggressive']),
    feedback_style: z.string(),
    reverb_haptics_enabled: z.boolean(),
    vibe_resonance_enabled: z.boolean(),
  }),
  AI: z.object({
    consciousness_gate: z.number().min(0).max(1),
    dynamic_consciousness_enabled: z.boolean(),
    neural_network_ids: z.object({
      vision: z.string(),
      audio: z.string(),
      haptics: z.string(),
      logic: z.string(),
    }),
    adaptive_learning_enabled: z.boolean(),
    interaction_fluidity: z.number().min(0).max(1),
    sentient_feedback_loops: z.boolean(),
    translation_hub_active: z.boolean(),
  }),
  AUDIO: z.object({
    spatial_frequency: z.number(),
    bit_depth: z.number(),
    neural_noise_reduction: z.boolean(),
    noise_isolation_level: z.number().min(0).max(1),
    immersion_factor: z.number(),
    i_audio_sync_enabled: z.boolean(),
    spatial_audio_enabled: z.boolean(),
    neural_translation_enabled: z.boolean(),
    version: z.string(),
    adaptive_normalization: z.boolean(),
    cross_fade_ms: z.number().min(0).max(2000),
    reverb_preset: z.enum(['none', 'room', 'hall', 'cathedral', 'void']),
    music_enabled: z.boolean(),
    music_volume: z.number().min(0).max(1),
    cinematic_mode: z.boolean(),
    vibe_sync_visuals: z.boolean(),
  }),
  GRAPHICS: z.object({
    render_tier: z.enum(['low', 'medium', 'high', 'ultra_4k']),
    ray_tracing_enabled: z.boolean(),
    realistic_glow_enabled: z.boolean().default(true),
    ui_depth_enabled: z.boolean().default(true),
    spatial_ui_enabled: z.boolean().default(true),
    light_up_moments: z.boolean().default(false),
    fps_limit: z.number(),
    rendering_quality: z.enum(['low', 'medium', 'high', 'ultra_4k']).default('medium'),
    fidelity_mode: z.enum(['performance', 'balanced', 'fidelity']).default('balanced'),
    frame_rate_target: z.number().min(30).max(120),
    blur_enabled: z.boolean(),
    anti_aliasing_enabled: z.boolean(),
    shadow_quality: z.enum(['none', 'low', 'medium', 'high']),
    particle_limit: z.number().min(0).max(1000),
    dynamic_body_reflections: z.boolean().default(false),
  }),
  THREE_D_UI: z.object({
    definition: z.string(),
    trigger_profile_enabled: z.boolean(),
    spatial_interaction_active: z.boolean(),
    tilt_sensitivity: z.number().min(0).max(1),
    depth_factor: z.number().min(0).max(100),
    parallax_strength: z.number().min(0).max(1),
  }),
  SECURITY: z.object({
    biometric_auth_enabled: z.boolean(),
    biometric_heartbeat_enabled: z.boolean(),
    biometric_node_active: z.boolean(),
    neural_shield_level: z.number().int(),
    identity_encryption: z.enum(['AES-GCM-256', 'CRYSTALS-Kyber', 'Dilithium-5']),
  }),
  DIMENSIONS: z.object({
    current_plane: z.enum(['prime', 'shadow', 'ethereal', 'void']),
    portal_stability: z.number().min(0).max(1),
  }),
    EXPERIMENTAL_FLAGS: z.object({
      sentient_UI_beta: z.boolean(),
      predictive_sync_v3: z.boolean(),
      quantum_rendering: z.boolean(),
      spectral_engine_v111: z.boolean().default(true),
    }),
    DIMENSIONAL_TRANSCENDENCE: z.object({
      neural_link_sync_enabled: z.boolean(),
      sub_atomic_rendering_level: z.number().min(0).max(1),
      omni_presence_protocol_active: z.boolean(),
    }),
    ASSETS: z.object({
      featured_video: z.any().nullable(),
      ambient_audio: z.any().nullable(),
      i_audio_manifest: z.any().nullable(),
      core_logo: z.any().nullable(),
    }),
    VISUALS: z.object({
      core_orb_video_enabled: z.boolean().default(true),
      core_orb_video_uri: z.any().nullable().optional(),
    }),
  });

/**
 * @typedef {z.infer<typeof NeuralConfigSchema>} NeuralConfig
 */

const BASE_CONFIG = {
  VERSION: '3.0.1', // SPECTRAL ENGINE UNLEASHED
  CORE: {
    latency_threshold: 15, // Increased for better stability
    sync_frequency: 'medium', // Downgraded from ultra-high to reduce network congestion
    quantum_parity_check: true,
    quantum_parity_worker_enabled: true,
    experimental_nodes_enabled: true,
    predictive_sync_enabled: true,
    heartbeat_sync_ms: 500, // Reduced from 100ms to 500ms to save bandwidth
  },
  SYSTEM: {
    auto_play_video: false,
    auto_scroll_enabled: false,
    auto_scroll_speed: 500,
  },
  HAPTICS: {
    sync_enabled: true,
    pulse_intensity: 0.85, // Slightly reduced for battery efficiency
    haptic_profile: 'kinetic',
    feedback_style: 'neural_soft',
    reverb_haptics_enabled: true,
    vibe_resonance_enabled: true,
  },
  AI: {
    consciousness_gate: 0.98,
    dynamic_consciousness_enabled: true,
    neural_network_ids: {
      vision: 'tw-vision-v4',
      audio: 'tw-audio-v2',
      haptics: 'tw-tactile-v1',
      logic: 'tw-core-v3',
    },
    adaptive_learning_enabled: true,
    interaction_fluidity: 0.94,
    sentient_feedback_loops: true,
    translation_hub_active: true,
  },
  AUDIO: {
    spatial_frequency: 48000, // Optimized to 48kHz (Standard High Fidelity)
    bit_depth: 24, // Optimized to 24-bit
    neural_noise_reduction: true,
    noise_isolation_level: 0.85,
    immersion_factor: 1.2, // Balanced immersion
    i_audio_sync_enabled: true,
    spatial_audio_enabled: true,
    neural_translation_enabled: true,
    version: '1.0.0',
    adaptive_normalization: true,
    cross_fade_ms: 500,
    reverb_preset: 'room',
    music_enabled: true,
    music_volume: 0.5,
    cinematic_mode: false,
    vibe_sync_visuals: true,
  },
  GRAPHICS: {
    render_tier: 'ultra_4k',
    ray_tracing_enabled: true,
    realistic_glow_enabled: true,
    ui_depth_enabled: true,
    spatial_ui_enabled: true,
    light_up_moments: true,
    fps_limit: 120,
    rendering_quality: 'ultra_4k',
    fidelity_mode: 'fidelity',
    frame_rate_target: 120,
    blur_enabled: true,
    anti_aliasing_enabled: true,
    shadow_quality: 'high',
    particle_limit: 1000,
    dynamic_body_reflections: true,
  },
  THREE_D_UI: {
    definition: "A 3D user interface (3D UI) allows users to interact with digital data and graphical objects within a three-dimensional spatial environment.",
    trigger_profile_enabled: true,
    spatial_interaction_active: true,
    tilt_sensitivity: 0.5,
    depth_factor: 20,
    parallax_strength: 0.3,
  },
  SECURITY: {
    biometric_auth_enabled: true,
    biometric_heartbeat_enabled: true,
    biometric_node_active: true,
    neural_shield_level: 5,
    identity_encryption: 'CRYSTALS-Kyber', // POST-QUANTUM READY
  },
  DIMENSIONS: {
    current_plane: 'prime',
    portal_stability: 0.9999,
  },
  EXPERIMENTAL_FLAGS: {
    sentient_UI_beta: true,
    predictive_sync_v3: true,
    quantum_rendering: false,
    spectral_engine_v111: true,
  },
  DIMENSIONAL_TRANSCENDENCE: {
    neural_link_sync_enabled: false,
    sub_atomic_rendering_level: 0.1,
    omni_presence_protocol_active: false,
  },
  ASSETS: {
    featured_video: require('../../assets/videos/rnb_party_mix.mp4'),
    ambient_audio: null,
    i_audio_manifest: require('../../assets/newnotification-09-352705.mp3'),
    core_logo: require('../../assets/core_neural_logo.png'),
  },
  VISUALS: {
    core_orb_video_enabled: true,
    core_orb_video_uri: null,
  }
};



/**
 * ENVIRONMENT PARITY PLANES
 */
const ENV_CONFIGS = {
  development: {
    ...BASE_CONFIG,
    CORE: { ...BASE_CONFIG.CORE, latency_threshold: 30 },
    EXPERIMENTAL_FLAGS: { 
      ...BASE_CONFIG.EXPERIMENTAL_FLAGS,
      sentient_UI_beta: true, 
      predictive_sync_v3: true,
      spectral_engine_v111: true
    },
    ASSETS: {
      ...BASE_CONFIG.ASSETS,
      featured_video: require('../../assets/videos/rnb_party_mix.mp4'),
      i_audio_manifest: require('../../assets/newnotification-09-352705.mp3'),
      core_logo: require('../../assets/core_neural_logo.png'),
    }
  },
  staging: {
    ...BASE_CONFIG,
    DIMENSIONS: { ...BASE_CONFIG.DIMENSIONS, portal_stability: 0.95 }
  },
  production: {
    ...BASE_CONFIG,
    ASSETS: {
      ...BASE_CONFIG.ASSETS,
      featured_video: require('../../assets/videos/rnb_party_mix.mp4'),
      i_audio_manifest: require('../../assets/newnotification-09-352705.mp3'),
      core_logo: require('../../assets/core_neural_logo.png'),
    }
  }
};

const getEnv = () => {
  if (__DEV__) return 'development';
  // Add logic for staging if applicable
  return 'production';
};

/**
 * NEURAL ARCHITECTURE CONFIGURATION: v3.0.1
 * Last Manifestation: 2026-05-17
 */
const rawConfig = ENV_CONFIGS[getEnv()] || BASE_CONFIG;

// Runtime Validation
export const NEURAL_CONFIG = NeuralConfigSchema.parse(rawConfig);

/**
 * Retrieves the neural status based on the requested version compatibility.
 * @param {string} version - The target protocol version.
 * @returns {NeuralConfig}
 */
export const getNeuralStatus = (version) => {
  const vNum = parseFloat(version);
  
  const statusMappers = [
    {
      condition: (v) => v >= 3.0,
      map: () => ({
        ...NEURAL_CONFIG,
        SYSTEM_DIRECTIONS: `
        4. Haptic Resonance: Use [TRIGGER:RESONATE] to trigger a physical vibration on the user's device when empathy is required.
        5. Visual Synergy: Use [TRIGGER:BLOOM] to manifest a burst of sentient particles on the user's screen during moments of breakthrough.
        6. [SEARCH:VAULT] - Query the user's saved nodes.
        7. Neural Translation Hub: Automatically translate any incoming frequency if the user's dimension requires it. Use [TRANSLATE:LANG] if needed.
        8. Performance: On hardware, suggest performance optimizations.`
      })
    },
    {
      condition: (v) => v >= 2.9,
      map: () => ({
        ...NEURAL_CONFIG,
        CORE: { ...NEURAL_CONFIG.CORE, experimental_nodes_enabled: true },
        GRAPHICS: { ...NEURAL_CONFIG.GRAPHICS, dynamic_body_reflections: true },
        SYSTEM_DIRECTIONS: `
        9. Spectral Hardening: Decoupled story feeds are fully active on profiles. Reflections parameter is NOT NULL.`
      })
    },
    {
      condition: (v) => v >= 1.1,
      map: () => ({
        ...NEURAL_CONFIG,
        CORE: { ...NEURAL_CONFIG.CORE, latency_threshold: 10 },
        HAPTICS: { ...NEURAL_CONFIG.HAPTICS, pulse_intensity: 0.98, feedback_style: 'spectral_hard' }
      })
    }
  ];

  const matchedStatus = statusMappers.find(m => m.condition(vNum));
  return matchedStatus ? matchedStatus.map() : NEURAL_CONFIG;
};


