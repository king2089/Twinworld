import * as Device from 'expo-device';
import { Platform } from 'react-native';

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
      
      // If memory detection fails, default to balanced parity
      if (!totalMemory) {
        console.warn('[SpectralEngine] Memory detection unavailable. Defaulting to BALANCED parity.');
        return this.getPreset('balanced');
      }

      // Hardware Tiers based on RAM Manifest (3GB - 12GB Spectrum)
      const GIGABYTE = 1024 * 1024 * 1024;
      const isLowEnd = totalMemory <= 3.5 * GIGABYTE; // 3GB - 3.5GB Tier
      const isHighEnd = totalMemory >= 8 * GIGABYTE; // 8GB+ Tier
      const isUltraEnd = totalMemory >= 11.5 * GIGABYTE; // 12GB Tier Max

      console.log(`[SpectralEngine] v2.0 Audit: ${deviceName} (${(totalMemory / GIGABYTE).toFixed(2)}GB RAM)`);

      let preset = 'balanced';
      if (isUltraEnd) {
        console.log('[SpectralEngine] 12GB Ultra Manifest Detected. Unlocking Fidelity Peak.');
        preset = 'fidelity';
      } else if (isLowEnd) {
        console.log('[SpectralEngine] 3GB Baseline Detected. Engaging Neural Memory Guard.');
        preset = 'performance';
      }

      const config = this.getPreset(preset);

      // Platform Specific & Memory Guard Overrides
      if (isLowEnd) {
        config.particle_limit = 50; // Drastic reduction for 3GB stability
        config.fps_limit = Platform.OS === 'android' ? 30 : 60;
        config.spatial_ui_enabled = false;
        config.ui_depth_enabled = false;
      }

      return {
        ...config,
        is_hardware_accelerated: true,
        audit_timestamp: new Date().toISOString()
      };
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
    switch (tier) {
      case 'performance':
        return {
          fidelity_mode: 'performance',
          rendering_quality: 'low',
          fps_limit: 60, // Capped for stability on low-end
          ray_tracing_enabled: false,
          realistic_glow_enabled: false,
          ui_depth_enabled: false,
          spatial_ui_enabled: false,
          light_up_moments: false,
          particle_limit: 150,
          dynamic_body_reflections: false
        };
      case 'fidelity':
        return {
          fidelity_mode: 'fidelity',
          rendering_quality: 'ultra_4k',
          fps_limit: 60, // Prioritize resolution and effects over high frame rate
          ray_tracing_enabled: true,
          dynamic_shadows_enabled: true, // New Shadow Manifest
          realistic_glow_enabled: true,
          ui_depth_enabled: true,
          spatial_ui_enabled: true,
          light_up_moments: true,
          particle_limit: 2500,
          dynamic_body_reflections: true
        };
      case 'balanced':
      default:
        return {
          fidelity_mode: 'balanced',
          rendering_quality: 'medium',
          fps_limit: 60,
          ray_tracing_enabled: false,
          realistic_glow_enabled: true,
          ui_depth_enabled: true,
          spatial_ui_enabled: true,
          light_up_moments: false,
          particle_limit: 750,
          dynamic_body_reflections: false,
          fidelity: { 
            fps: 60, 
            quality: 'high', 
            rayTracing: true, 
            shadowDepth: 'VOLUMETRIC', 
            glowType: 'NEURAL_PULSE_V2' 
          },
          ultra: { 
            fps: 120, 
            quality: 'ultra_4k', 
            rayTracing: true, 
            shadowDepth: 'SPECTRAL', 
            glowType: 'QUANTUM_GLOW' 
          }
        };
    }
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
      { id: 'void_white', hex: '#FFFFFF', label: 'VOID WHITE' }
    ];
  }
}

export const renderingService = new SpectralEngineV2();

