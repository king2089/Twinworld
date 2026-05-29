import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { normalizeGraphicsConfig } from '../config/neuralConfig';
import { isBudgetCaptureDevice } from '../utils/deviceTier';

/**
 * SPECTRAL ENGINE v2.0 - Hardware Intelligence Manifest
 * This service audits the physical manifestation node (the device) to determine
 * the optimal rendering tier for the Twin World Neural Architecture.
 */
class SpectralEngineV2 {
  /**
   * Performs a high-fidelity hardware audit.
   * @returns {Promise<Object>} The recommended graphics configuration.
   */
  async auditHardware() {
    try {
      // Defensive memory manifest detection
      let totalMemory = 0;
      if (typeof Device.getTotalMemoryAsync === 'function') {
        totalMemory = await Device.getTotalMemoryAsync();
      } else if (Device.totalMemory) {
        totalMemory = Device.totalMemory;
      }

      const deviceName = Device.modelName || 'Unknown manifestation';
      const model = Device.modelName || '';
      const brand = Device.brand || '';
      const isPicasso = isBudgetCaptureDevice(model, brand);
      
      // If memory detection fails, default to balanced parity
      if (!totalMemory) {
        console.warn('[SpectralEngine] Memory detection unavailable. Defaulting to BALANCED parity.');
        return this.getPreset('balanced');
      }

      // Hardware Tiers based on RAM Manifest (3GB - 12GB Spectrum)
      const GIGABYTE = 1024 * 1024 * 1024;
      const ramLimit = Platform.OS === 'android' ? 7.5 : 3.5;
      const isLowEnd = isPicasso || totalMemory <= ramLimit * GIGABYTE;
      const isHighEnd = !isPicasso && totalMemory >= (Platform.OS === 'android' ? 10.0 : 8.0) * GIGABYTE;
      const isUltraEnd = !isPicasso && totalMemory >= 11.5 * GIGABYTE; // 12GB Tier Max

      console.log(`[SpectralEngine] v2.0 Audit: ${deviceName} (${(totalMemory / GIGABYTE).toFixed(2)}GB RAM)${isPicasso ? ' [PicassoTab Override]' : ''}`);

      let preset = 'balanced';
      if (isUltraEnd) {
        console.log('[SpectralEngine] 12GB Ultra Manifest Detected. Unlocking Fidelity Peak.');
        preset = 'fidelity';
      } else if (isLowEnd) {
        console.log(`[SpectralEngine] ${isPicasso ? 'PicassoTab' : 'Low-End'} Hardware Detected. Engaging Neural Memory Guard.`);
        preset = 'performance';
      }

      const config = this.getPreset(preset);

      // Platform Specific & Memory Guard Overrides
      if (isLowEnd) {
        config.particle_limit = 50; // Drastic reduction for 3GB stability
        config.fps_limit = Platform.OS === 'android' ? 30 : 60;
        config.spatial_ui_enabled = false;
        config.ui_depth_enabled = false;
        config.blur_enabled = false;
        config.light_up_moments = false;
      }

      return normalizeGraphicsConfig({
        ...config,
        is_hardware_accelerated: true,
        audit_timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.warn('[SpectralEngine] Hardware audit drifted:', error);
      return this.getPreset('balanced');
    }
  }

  /**
   * Returns a static preset manifest based on the Spectral Engine v2.0 standards.
   * @param {'performance' | 'balanced' | 'fidelity'} tier 
   */
  getPreset(tier = 'balanced') {
    let preset;
    switch (tier) {
      case 'performance':
        preset = {
          fidelity_mode: 'performance',
          rendering_quality: 'low',
          fps_limit: 60,
          ray_tracing_enabled: false,
          realistic_glow_enabled: false,
          ui_depth_enabled: false,
          spatial_ui_enabled: false,
          light_up_moments: false,
          particle_limit: 150,
          dynamic_body_reflections: false,
        };
        break;
      case 'fidelity':
        preset = {
          fidelity_mode: 'fidelity',
          rendering_quality: 'ultra_4k',
          fps_limit: 60,
          ray_tracing_enabled: true,
          realistic_glow_enabled: true,
          ui_depth_enabled: true,
          spatial_ui_enabled: true,
          light_up_moments: true,
          particle_limit: 750,
          dynamic_body_reflections: true,
        };
        break;
      case 'balanced':
      default:
        preset = {
          fidelity_mode: 'balanced',
          rendering_quality: 'medium',
          fps_limit: 60,
          ray_tracing_enabled: false,
          realistic_glow_enabled: true,
          ui_depth_enabled: true,
          spatial_ui_enabled: true,
          light_up_moments: false,
          particle_limit: 500,
          dynamic_body_reflections: false,
        };
    }
    return normalizeGraphicsConfig(preset);
  }

  /**
   * Returns the definitive Frame Lock manifest for the current hardware tier.
   */
  getFrameLockRange(ramGB) {
    if (ramGB < 4) return { min: 24, max: 30, status: 'LOCKED (ECO)' };
    if (ramGB < 8) return { min: 58, max: 60, status: 'LOCKED (STABLE)' };
    return { min: 118, max: 120, status: 'LOCKED (ULTRA)' };
  }

  /**
   * Returns the sentient color palette for neural manifestation.
   */
  getVibePalette() {
    return [
      { id: 'neural_blue', hex: '#00CCFF', label: 'NEURAL BLUE' },
      { id: 'sentient_pink', hex: '#FF3399', label: 'SENTIENT PINK' },
      { id: 'vibe_gold', hex: '#FFD700', label: 'VIBE GOLD' },
      { id: 'quantum_green', hex: '#00FFCC', label: 'QUANTUM GREEN' },
      { id: 'spectral_violet', hex: '#7B2FFF', label: 'SPECTRAL VIOLET' },
      { id: 'void_white', hex: '#FFFFFF', label: 'VOID WHITE' },
      { id: 'bismuth_glow', hex: '#E8A0BF', label: 'BISMUTH GLOW' },
      { id: 'liquid_magma', hex: '#FF2A00', label: 'LIQUID MAGMA' },
      { id: 'chromatic_anomaly', hex: '#CCFF00', label: 'CHROMATIC ANOMALY' },
      { id: 'abyss_indigo', hex: '#1F004D', label: 'ABYSS INDIGO' },
      { id: 'neon_lime', hex: '#39FF14', label: 'NEON LIME' },
      { id: 'cyber_yellow', hex: '#FFD300', label: 'CYBER YELLOW' },
      { id: 'hot_pink', hex: '#FF69B4', label: 'HOT PINK' },
      { id: 'deep_ocean', hex: '#00BFFF', label: 'DEEP OCEAN' },
      { id: 'blood_red', hex: '#8A0303', label: 'BLOOD RED' },
      { id: 'plasma_orange', hex: '#FF4500', label: 'PLASMA' },
      { id: 'toxic_green', hex: '#00FF00', label: 'TOXIC' },
      { id: 'dark_matter', hex: '#1A1A1A', label: 'DARK MATTER' },
      { id: 'synthwave_cyan', hex: '#00FFFF', label: 'SYNTHWAVE CYAN' },
      { id: 'radium_green', hex: '#7FFF00', label: 'RADIUM GREEN' },
      { id: 'supernova_pink', hex: '#FF1493', label: 'SUPERNOVA PINK' },
      { id: 'frostbite_blue', hex: '#E0FFFF', label: 'FROSTBITE BLUE' },
      { id: 'molten_gold', hex: '#FFB300', label: 'MOLTEN GOLD' },
      { id: 'dark_ethereal', hex: '#2B00FF', label: 'DARK ETHEREAL' }
    ];
  }
}

export const renderingService = new SpectralEngineV2();

