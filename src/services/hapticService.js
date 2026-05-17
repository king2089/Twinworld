import * as Haptics from 'expo-haptics';
import { create } from 'zustand';
import { useNeuralStore } from '../store/useNeuralStore';

export const useHapticStore = create((set, get) => ({
  profile: 'kinetic', // serene, kinetic, aggressive
  
  setProfile: (profile) => set({ profile }),
  
  trigger: async (type = 'light') => {
    const { profile } = get();
    const { config } = useNeuralStore.getState();
    const isReverb = config.HAPTICS.reverb_haptics_enabled;
    const pulseIntensity = config.HAPTICS.pulse_intensity;
    
    // Adjust based on consciousness gate (higher gate = more refined haptics)
    const intensity = config.AI.consciousness_gate > 0.9 ? 0.8 : 1.0;

    const execute = async (style) => {
      if (Math.random() > intensity) return; // Neural filtering
      await Haptics.impactAsync(style);
    };

    if (type === 'vibe_pulse') {
      await execute(Haptics.ImpactFeedbackStyle.Heavy);
      setTimeout(() => execute(Haptics.ImpactFeedbackStyle.Medium), 50);
      return;
    }

    if (profile === 'serene') {
      await execute(Haptics.ImpactFeedbackStyle.Light);
      if (isReverb) {
        setTimeout(() => execute(Haptics.ImpactFeedbackStyle.Light), 100);
      }
      return;
    }
    
    if (profile === 'aggressive') {
      await execute(Haptics.ImpactFeedbackStyle.Heavy);
      if (isReverb) {
        setTimeout(() => execute(Haptics.ImpactFeedbackStyle.Medium), 60);
        setTimeout(() => execute(Haptics.ImpactFeedbackStyle.Light), 150);
      } else {
        setTimeout(() => execute(Haptics.ImpactFeedbackStyle.Medium), 50);
      }
      return;
    }
    
    // Default (Kinetic)
    switch(type) {
      case 'light': await execute(Haptics.ImpactFeedbackStyle.Light); break;
      case 'medium': await execute(Haptics.ImpactFeedbackStyle.Medium); break;
      case 'heavy': await execute(Haptics.ImpactFeedbackStyle.Heavy); break;
      case 'heartbeat': 
        await execute(Haptics.ImpactFeedbackStyle.Heavy);
        setTimeout(() => execute(Haptics.ImpactFeedbackStyle.Medium), 100);
        break;
      case 'resonance':
        await execute(Haptics.ImpactFeedbackStyle.Light);
        setTimeout(() => execute(Haptics.ImpactFeedbackStyle.Light), 50);
        setTimeout(() => execute(Haptics.ImpactFeedbackStyle.Light), 100);
        break;
      case 'spatial':
        await execute(Haptics.ImpactFeedbackStyle.Medium);
        setTimeout(() => execute(Haptics.ImpactFeedbackStyle.Light), 40);
        break;
      case 'holographic':
        await execute(Haptics.ImpactFeedbackStyle.Light);
        setTimeout(() => execute(Haptics.ImpactFeedbackStyle.Medium), 30);
        setTimeout(() => execute(Haptics.ImpactFeedbackStyle.Light), 60);
        break;
      case 'success': await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); break;
      case 'warning': await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); break;
      case 'error': await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); break;
      case 'milestone': 
        await execute(Haptics.ImpactFeedbackStyle.Heavy);
        setTimeout(() => execute(Haptics.ImpactFeedbackStyle.Heavy), 150);
        break;
    }

    // Secondary Reverb Pulse
    if (isReverb && ['medium', 'heavy'].includes(type)) {
      setTimeout(() => execute(Haptics.ImpactFeedbackStyle.Light), 80);
    }
  }
}));

export const hapticService = {
  light: () => useHapticStore.getState().trigger('light'),
  medium: () => useHapticStore.getState().trigger('medium'),
  heavy: () => useHapticStore.getState().trigger('heavy'),
  success: () => useHapticStore.getState().trigger('success'),
  warning: () => useHapticStore.getState().trigger('warning'),
  error: () => useHapticStore.getState().trigger('error'),
};

