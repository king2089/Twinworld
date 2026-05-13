import * as Haptics from 'expo-haptics';
import { supabase } from './supabase';

/**
 * Clover Neural Haptic Engine
 * Provides biometric-inspired haptic sequences for 'Next-Gen' immersion.
 * Updated to respect user-specific neural stability settings.
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const pickImpactStyle = (intensity) => {
  if (intensity >= 0.75) return Haptics.ImpactFeedbackStyle.Heavy;
  if (intensity >= 0.4) return Haptics.ImpactFeedbackStyle.Medium;
  return Haptics.ImpactFeedbackStyle.Light;
};

/**
 * Fetches neural haptic settings from the profile layer.
 * @param {string} userId - The unique identifier for the creator node.
 */
export async function getNeuralHapticSettings(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'haptics_enabled,haptic_intensity,haptic_achievements,haptic_atmosphere,experimental_mode,neural_sync_level'
    )
    .eq('id', userId)
    .single();

  if (error) throw error;
  return data;
}

let currentSettings = {};

/**
 * Factory for creating reactive haptic protocols.
 * @param {Object} settings - Neural haptic configuration.
 */
export function createNeuralHaptics(settings = {}) {
  const getEnabled = () => settings.haptics_enabled ?? true;
  const getIntensity = () => Math.max(0, Math.min(1, settings.haptic_intensity ?? 0.6));
  const getStyle = () => pickImpactStyle(getIntensity());

  return {
    // A subtle, double-tap pulse mimicking a heartbeat
    heartbeat: async () => {
      if (!getEnabled()) return;
      await Haptics.impactAsync(getStyle());
      await sleep(settings.experimental_mode ? 70 : 100);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    },

    // A rapid succession of light taps simulating a ripple or neural transmission
    ripple: async () => {
      if (!getEnabled() || !settings.haptic_atmosphere) return;
      const taps = settings.experimental_mode ? 6 : 4;
      const gap = settings.experimental_mode ? 45 : 60;
      for (let i = 0; i < taps; i++) {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        await sleep(gap);
      }
    },

    // A heavy synchronization pulse
    sync: async () => {
      if (!getEnabled()) return;
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },

    // A sharp, energetic flash
    flash: async () => {
      if (!getEnabled()) return;
      await Haptics.impactAsync(getStyle());
    },

    // High-fidelity achievement sequence with sync-level validation
    achievement: async () => {
      if (!getEnabled() || !settings.haptic_achievements) return;
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if ((settings.neural_sync_level ?? 0) > 0.7) {
        await sleep(80);
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    },

    // A warning or 'out of sync' vibration
    error: async () => {
      if (!getEnabled()) return;
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    },

    // Neural Biometric Node: A sharp, dual-pulse validation
    biometric: async () => {
      if (!getEnabled()) return;
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      await sleep(80);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    },

    // Standard Impact Manifestation
    impact: async (style = 'LIGHT') => {
      if (!getEnabled()) return;
      const hapticStyle = style.toUpperCase() === 'HEAVY' ? Haptics.ImpactFeedbackStyle.Heavy :
                          style.toUpperCase() === 'MEDIUM' ? Haptics.ImpactFeedbackStyle.Medium :
                          Haptics.ImpactFeedbackStyle.Light;
      await Haptics.impactAsync(hapticStyle);
    },

    // Standard Notification Manifestation
    notification: async (type = 'SUCCESS') => {
      if (!getEnabled()) return;
      const hapticType = type.toUpperCase() === 'ERROR' ? Haptics.NotificationFeedbackType.Error :
                         type.toUpperCase() === 'WARNING' ? Haptics.NotificationFeedbackType.Warning :
                         Haptics.NotificationFeedbackType.Success;
      await Haptics.notificationAsync(hapticType);
    },

    // Synchronize the engine with new neural settings
    updateSettings: (newSettings) => {
      Object.assign(settings, newSettings);
    }
  };
}

// Export a legacy-compatible HapticEngine singleton with standard calibration
export const HapticEngine = createNeuralHaptics(currentSettings);
