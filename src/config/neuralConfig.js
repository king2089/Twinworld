import { Platform } from 'react-native';
import { z } from 'zod';
import { SOFTWARE_VERSION } from './softwareVersion';

const IS_ANDROID = Platform.OS === 'android';

/** Android feed/video defaults — reduces decoder + GPU load vs iOS baseline. */
const ANDROID_VIDEO_GRAPHICS_BASE = {
  render_tier: 'low',
  rendering_quality: 'low',
  fidelity_mode: 'performance',
  fps_limit: 30,
  frame_rate_target: 30,
  blur_enabled: false,
  spatial_ui_enabled: false,
  ui_depth_enabled: false,
  ray_tracing_enabled: false,
  dynamic_body_reflections: false,
  light_up_moments: false,
  realistic_glow_enabled: false,
  particle_limit: 100,
  anti_aliasing_enabled: false,
  shadow_quality: 'none',
};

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
    /** Aggressive feed video preload (Settings → UltraSpeed); mirrored from profiles.ultra_speed_enabled */
    ultra_speed_enabled: z.boolean().default(false),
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
    /** Day Glow trigger window is derived from this night window (night = outside day). */
    glow_night_start_hour: z.number().int().min(0).max(23).optional(),
    glow_night_end_hour: z.number().int().min(0).max(23).optional(),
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
  /** Twin World verified badge hub (pink & yellow check). */
  VERIFICATION: z.object({
    hub_enabled: z.boolean().default(true),
    min_age_years: z.number().int().min(13).max(99).default(18),
    min_followers: z.number().int().min(0).default(100_000),
    min_account_days: z.number().int().min(1).default(30),
    badge_pink: z.string().default('#FF3399'),
    badge_yellow: z.string().default('#FFCC00'),
    screen_route: z.string().default('GetVerified'),
  }),
});

/** @typedef {z.infer<typeof NeuralConfigSchema>} NeuralConfig */

const VALID_RENDER_QUALITIES = ['low', 'medium', 'high', 'ultra_4k'];

const QUALITY_ALIASES = {
  mid: 'medium',
  MID: 'medium',
  ultra: 'ultra_4k',
  ultra4k: 'ultra_4k',
  'ULTRA 4K': 'ultra_4k',
  'ultra 4k': 'ultra_4k',
};

function coerceRenderQuality(raw) {
  if (raw == null || raw === '') return 'medium';
  const key = String(raw).trim();
  const aliased = QUALITY_ALIASES[key] ?? QUALITY_ALIASES[key.toLowerCase()] ?? key.toLowerCase();
  return VALID_RENDER_QUALITIES.includes(aliased) ? aliased : 'medium';
}

function coerceFpsLimit(graphics) {
  const fallback = IS_ANDROID ? 30 : 60;
  const raw = graphics.fps_limit ?? graphics.frame_rate_target ?? fallback;
  const fps = Number(raw);
  if (!Number.isFinite(fps)) return fallback;
  const maxFps = IS_ANDROID ? 60 : 120;
  return Math.max(30, Math.min(maxFps, Math.round(fps)));
}

/**
 * Keeps render_tier/rendering_quality and fps_limit/frame_rate_target in sync.
 * Invalid profile/cloud values fall back safely (prevents Zod parse crashes).
 */
export function normalizeGraphicsConfig(graphics = {}) {
  const quality = coerceRenderQuality(graphics.rendering_quality || graphics.render_tier);
  const fps = coerceFpsLimit(graphics);
  const nightStart = graphics.glow_night_start_hour;
  const nightEnd = graphics.glow_night_end_hour;
  return {
    ...graphics,
    rendering_quality: quality,
    render_tier: quality,
    fps_limit: fps,
    frame_rate_target: fps,
    ...(Number.isFinite(nightStart) ? { glow_night_start_hour: Math.max(0, Math.min(23, Math.round(nightStart))) } : {}),
    ...(Number.isFinite(nightEnd) ? { glow_night_end_hour: Math.max(0, Math.min(23, Math.round(nightEnd))) } : {}),
  };
}

const ANDROID_FIDELITY_UNLOCKED = (gfx) => gfx?.fidelity_mode === 'fidelity';

/**
 * Hard caps for Android during manifest merge / cloud sync (feed stays smooth).
 * Fidelity mode on flagship devices can re-enable heavier nodes intentionally.
 */
export function clampGraphicsForPlatform(graphics = {}) {
  const normalized = normalizeGraphicsConfig(graphics);
  if (!IS_ANDROID) return normalized;

  const fidelity = ANDROID_FIDELITY_UNLOCKED(normalized);
  let quality = normalized.rendering_quality === 'ultra_4k' ? 'high' : normalized.rendering_quality;
  if (!fidelity && quality === 'high') {
    quality = 'medium';
  }
  const fps = Math.min(normalized.fps_limit, 60);

  return {
    ...normalized,
    rendering_quality: quality,
    render_tier: quality,
    fps_limit: fps,
    frame_rate_target: fps,
    particle_limit: Math.min(normalized.particle_limit ?? 500, fidelity ? 200 : 120),
    blur_enabled: fidelity ? normalized.blur_enabled : false,
    spatial_ui_enabled: fidelity ? normalized.spatial_ui_enabled : false,
    ui_depth_enabled: fidelity ? normalized.ui_depth_enabled : false,
    realistic_glow_enabled: fidelity ? normalized.realistic_glow_enabled : false,
    anti_aliasing_enabled: fidelity ? normalized.anti_aliasing_enabled : false,
    ray_tracing_enabled: false,
    dynamic_body_reflections: false,
    light_up_moments: false,
  };
}

/** Strip heavy media / sync flags on Android unless user opts into fidelity tier. */
function applyPlatformBranchCaps(config) {
  if (!IS_ANDROID || !config) return config;

  const fidelity = ANDROID_FIDELITY_UNLOCKED(config.GRAPHICS);
  const hasOrbUri = config.VISUALS?.core_orb_video_uri != null;

  return {
    ...config,
    SYSTEM: {
      ...config.SYSTEM,
      ultra_speed_enabled: fidelity ? config.SYSTEM?.ultra_speed_enabled : false,
    },
    AUDIO: {
      ...config.AUDIO,
      vibe_sync_visuals: fidelity ? config.AUDIO?.vibe_sync_visuals : false,
      cinematic_mode: fidelity ? config.AUDIO?.cinematic_mode : false,
    },
    THREE_D_UI: {
      ...config.THREE_D_UI,
      spatial_interaction_active: fidelity
        ? config.THREE_D_UI?.spatial_interaction_active
        : false,
      parallax_strength: fidelity ? (config.THREE_D_UI?.parallax_strength ?? 0) : 0,
    },
    VISUALS: {
      ...config.VISUALS,
      core_orb_video_enabled: fidelity
        ? !!config.VISUALS?.core_orb_video_enabled && hasOrbUri
        : false,
      core_orb_video_uri: hasOrbUri ? config.VISUALS.core_orb_video_uri : null,
    },
    ASSETS: {
      ...config.ASSETS,
      featured_video: fidelity ? config.ASSETS?.featured_video : null,
    },
  };
}

/** Balanced defaults — hardware audit can elevate tier on capable devices. */
const BASE_CONFIG = {
  VERSION: '3.0.1',
  CORE: {
    latency_threshold: 20,
    sync_frequency: 'medium',
    quantum_parity_check: true,
    quantum_parity_worker_enabled: false,
    experimental_nodes_enabled: false,
    predictive_sync_enabled: true,
    heartbeat_sync_ms: 500,
  },
  SYSTEM: {
    auto_play_video: false,
    auto_scroll_enabled: false,
    auto_scroll_speed: 500,
    /** UltraSpeed multi-decodes feed videos — off by default on Android. */
    ultra_speed_enabled: false,
  },
  HAPTICS: {
    sync_enabled: true,
    pulse_intensity: 0.75,
    haptic_profile: 'kinetic',
    feedback_style: 'neural_soft',
    reverb_haptics_enabled: true,
    vibe_resonance_enabled: true,
  },
  AI: {
    consciousness_gate: 0.85,
    dynamic_consciousness_enabled: true,
    neural_network_ids: {
      vision: 'tw-vision-v4',
      audio: 'tw-audio-v2',
      haptics: 'tw-tactile-v1',
      logic: 'tw-core-v3',
    },
    adaptive_learning_enabled: true,
    interaction_fluidity: 0.9,
    sentient_feedback_loops: true,
    translation_hub_active: true,
  },
  AUDIO: {
    spatial_frequency: 48000,
    bit_depth: 24,
    neural_noise_reduction: true,
    noise_isolation_level: 0.75,
    immersion_factor: 1.0,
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
    vibe_sync_visuals: !IS_ANDROID,
  },
  GRAPHICS: normalizeGraphicsConfig(
    IS_ANDROID
      ? ANDROID_VIDEO_GRAPHICS_BASE
      : {
          render_tier: 'medium',
          ray_tracing_enabled: false,
          realistic_glow_enabled: true,
          ui_depth_enabled: true,
          spatial_ui_enabled: true,
          light_up_moments: false,
          fps_limit: 60,
          rendering_quality: 'medium',
          fidelity_mode: 'balanced',
          frame_rate_target: 60,
          blur_enabled: true,
          anti_aliasing_enabled: true,
          shadow_quality: 'medium',
          particle_limit: 500,
          dynamic_body_reflections: false,
        },
  ),
  THREE_D_UI: {
    definition: 'A 3D user interface (3D UI) allows users to interact with digital data and graphical objects within a three-dimensional spatial environment.',
    trigger_profile_enabled: true,
    spatial_interaction_active: !IS_ANDROID,
    tilt_sensitivity: IS_ANDROID ? 0.2 : 0.5,
    depth_factor: IS_ANDROID ? 8 : 20,
    parallax_strength: IS_ANDROID ? 0 : 0.5,
  },
  SECURITY: {
    biometric_auth_enabled: false,
    biometric_heartbeat_enabled: false,
    biometric_node_active: false,
    neural_shield_level: 3,
    identity_encryption: 'AES-GCM-256',
  },
  DIMENSIONS: {
    current_plane: 'prime',
    portal_stability: 0.99,
  },
  EXPERIMENTAL_FLAGS: {
    sentient_UI_beta: false,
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
    featured_video: IS_ANDROID ? null : require('../../assets/videos/hot_mixtape.mp4'),
    ambient_audio: null,
    i_audio_manifest: require('../../assets/newnotification-09-352705.mp3'),
    core_logo: require('../../assets/core_neural_logo.png'),
  },
  VISUALS: {
    core_orb_video_enabled: !IS_ANDROID,
    core_orb_video_uri: IS_ANDROID ? null : require('../../assets/videos/earth_zoom.mp4'),
  },
  VERIFICATION: {
    hub_enabled: true,
    min_age_years: 18,
    min_followers: 100_000,
    min_account_days: 30,
    badge_pink: '#FF3399',
    badge_yellow: '#FFCC00',
    screen_route: 'GetVerified',
  },
};

const ENV_CONFIGS = {
  development: {
    ...BASE_CONFIG,
    CORE: { ...BASE_CONFIG.CORE, latency_threshold: 30, experimental_nodes_enabled: !IS_ANDROID },
    GRAPHICS: clampGraphicsForPlatform(
      normalizeGraphicsConfig({
        ...BASE_CONFIG.GRAPHICS,
        ...(IS_ANDROID
          ? ANDROID_VIDEO_GRAPHICS_BASE
          : {
              rendering_quality: 'high',
              render_tier: 'high',
              fidelity_mode: 'balanced',
              frame_rate_target: 60,
              fps_limit: 60,
              light_up_moments: true,
            }),
      }),
    ),
    EXPERIMENTAL_FLAGS: {
      ...BASE_CONFIG.EXPERIMENTAL_FLAGS,
      sentient_UI_beta: true,
      predictive_sync_v3: true,
      spectral_engine_v111: true,
    },
    ASSETS: {
      ...BASE_CONFIG.ASSETS,
      featured_video: IS_ANDROID ? null : require('../../assets/videos/hot_mixtape.mp4'),
      i_audio_manifest: require('../../assets/newnotification-09-352705.mp3'),
      core_logo: require('../../assets/core_neural_logo.png'),
    },
  },
  staging: {
    ...BASE_CONFIG,
    DIMENSIONS: { ...BASE_CONFIG.DIMENSIONS, portal_stability: 0.95 },
    EXPERIMENTAL_FLAGS: {
      ...BASE_CONFIG.EXPERIMENTAL_FLAGS,
      sentient_UI_beta: true,
      quantum_rendering: false,
    },
  },
  production: {
    ...BASE_CONFIG,
    CORE: {
      ...BASE_CONFIG.CORE,
      quantum_parity_worker_enabled: false,
      experimental_nodes_enabled: false,
      predictive_sync_enabled: !IS_ANDROID,
      heartbeat_sync_ms: IS_ANDROID ? 1200 : 500,
    },
    GRAPHICS: clampGraphicsForPlatform(
      normalizeGraphicsConfig({
        ...BASE_CONFIG.GRAPHICS,
        ray_tracing_enabled: false,
        particle_limit: IS_ANDROID ? 100 : 400,
      }),
    ),
    EXPERIMENTAL_FLAGS: {
      sentient_UI_beta: false,
      predictive_sync_v3: true,
      quantum_rendering: false,
      spectral_engine_v111: true,
    },
    DIMENSIONAL_TRANSCENDENCE: {
      neural_link_sync_enabled: false,
      sub_atomic_rendering_level: 0.05,
      omni_presence_protocol_active: false,
    },
    ASSETS: {
      ...BASE_CONFIG.ASSETS,
      featured_video: IS_ANDROID ? null : require('../../assets/videos/hot_mixtape.mp4'),
      i_audio_manifest: require('../../assets/newnotification-09-352705.mp3'),
      core_logo: require('../../assets/core_neural_logo.png'),
    },
  },
};

/**
 * Validates and normalizes a full or partial neural manifest.
 */
export function normalizeNeuralConfig(config) {
  const merged = applyPlatformBranchCaps({
    ...config,
    GRAPHICS: clampGraphicsForPlatform(config?.GRAPHICS || {}),
  });
  const result = NeuralConfigSchema.safeParse(merged);
  if (result.success) return applyPlatformBranchCaps(result.data);
  console.warn('[neuralConfig] Invalid manifest; applying defaults where possible:', result.error?.issues?.[0]?.message);
  return applyPlatformBranchCaps(
    NeuralConfigSchema.parse({
      ...BASE_CONFIG,
      ...merged,
      GRAPHICS: clampGraphicsForPlatform({ ...BASE_CONFIG.GRAPHICS, ...merged.GRAPHICS }),
    }),
  );
}

/** True when feed should avoid heavy neural visuals (Android baseline + performance tier). */
export function isFeedVideoLiteMode(config) {
  if (!config) return IS_ANDROID;
  const gfx = config.GRAPHICS || {};
  if (IS_ANDROID && gfx.fidelity_mode !== 'fidelity') return true;
  return gfx.fidelity_mode === 'performance' || gfx.rendering_quality === 'low';
}

export function isAndroidNeuralPlatform() {
  return IS_ANDROID;
}

/**
 * Deep-merge branch patches, then validate.
 */
export function mergeNeuralPatch(base, patch) {
  const merged = { ...base };
  for (const [key, value] of Object.entries(patch || {})) {
    if (value === undefined) continue;
    if (value === null) continue;
    if (typeof value === 'object' && !Array.isArray(value) && merged[key] && typeof merged[key] === 'object') {
      merged[key] = { ...merged[key], ...value };
    } else {
      merged[key] = value;
    }
  }
  return normalizeNeuralConfig(merged);
}

const getEnv = () => {
  const variant = (
    process.env.EXPO_PUBLIC_APP_VARIANT ||
    process.env.APP_VARIANT ||
    ''
  ).toLowerCase();
  if (variant === 'staging') return 'staging';
  if (__DEV__) return 'development';
  return 'production';
};

const rawConfig = ENV_CONFIGS[getEnv()] || BASE_CONFIG;

export const NEURAL_CONFIG = normalizeNeuralConfig(rawConfig);

/** Maps Command Center parallax multiplier (0.1–3.0) to stored parallax_strength (0–1). */
export const parallaxMultiplierToStrength = (multiplier) =>
  Math.max(0, Math.min(1, (multiplier - 0.1) / 2.9));

export const parallaxStrengthToMultiplier = (strength) =>
  Math.max(0.1, Math.min(3, (strength ?? 0.5) * 2.9 + 0.1));

/**
 * Version-aware neural manifest for AI prompts and update screens.
 * @param {string} [version] — defaults to current SOFTWARE_VERSION
 * @returns {NeuralConfig & { SYSTEM_DIRECTIONS?: string }}
 */
export const getNeuralStatus = (version = SOFTWARE_VERSION.version) => {
  const vNum = parseFloat(version) || parseFloat(SOFTWARE_VERSION.version);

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
        8. Performance: On hardware, suggest performance optimizations.`,
      }),
    },
    {
      condition: (v) => v >= 2.9,
      map: () => ({
        ...NEURAL_CONFIG,
        CORE: { ...NEURAL_CONFIG.CORE, experimental_nodes_enabled: !IS_ANDROID },
        GRAPHICS: clampGraphicsForPlatform({
          ...NEURAL_CONFIG.GRAPHICS,
          dynamic_body_reflections: !IS_ANDROID,
        }),
        SYSTEM_DIRECTIONS: `
        9. Spectral Hardening: Decoupled story feeds are fully active on profiles. Reflections parameter is NOT NULL.`,
      }),
    },
    {
      condition: (v) => v >= 1.1,
      map: () => ({
        ...NEURAL_CONFIG,
        CORE: { ...NEURAL_CONFIG.CORE, latency_threshold: 10 },
        HAPTICS: { ...NEURAL_CONFIG.HAPTICS, pulse_intensity: 0.98, feedback_style: 'spectral_hard' },
      }),
    },
  ];

  const matchedStatus = statusMappers.find((m) => m.condition(vNum));
  const status = matchedStatus ? matchedStatus.map() : { ...NEURAL_CONFIG };
  return normalizeNeuralConfig(status);
};

/**
 * Capability summary for OTA / settings surfaces.
 */
export const getNeuralCapabilities = (version = SOFTWARE_VERSION.version) => {
  const status = getNeuralStatus(version);
  return {
    version: status.VERSION,
    graphicsTier: status.GRAPHICS.rendering_quality,
    spatialUi: status.GRAPHICS.spatial_ui_enabled,
    experimentalNodes: status.CORE.experimental_nodes_enabled,
    translationHub: status.AI.translation_hub_active,
    spectralEngine: status.EXPERIMENTAL_FLAGS.spectral_engine_v111,
    ultraSpeed: status.SYSTEM.ultra_speed_enabled === true,
    systemDirections: status.SYSTEM_DIRECTIONS || null,
  };
};

export {
  getUltraSpeedFeedPlan,
  resolveUltraSpeedEnabled,
  isUltraSpeedEnabled,
} from './ultraSpeedConfig';

/** Display engine line on Neural Config hub footer (Settings orbit). */
export const NEURAL_ENGINE_DISPLAY = '5.1';

/**
 * Header + footer copy for Neural Config hub (v2 grid home).
 */
export function getNeuralSettingsHubDisplay(config, options = {}) {
  const { userEmail = '' } = options;
  const nodesLit =
    (config?.GRAPHICS?.spatial_ui_enabled ? 1 : 0) +
    (config?.CORE?.predictive_sync_enabled ? 1 : 0) +
    (config?.AI?.translation_hub_active ? 1 : 0) +
    (config?.EXPERIMENTAL_FLAGS?.spectral_engine_v111 ? 1 : 0);

  return {
    headerTitle: 'NEURAL CONFIG v2.0.0',
    engineStatus: `TWIN ENGINE ${NEURAL_ENGINE_DISPLAY} · NEURAL NODES ACTIVE`,
    syncLine: userEmail ? `STABLE SYNC · ${String(userEmail).toUpperCase()}` : 'STABLE SYNC',
    nodesLit,
    graphicsTier: (config?.GRAPHICS?.rendering_quality || 'medium').toUpperCase().replace('_', ' '),
  };
}
