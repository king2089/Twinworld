import * as Haptics from 'expo-haptics';
import { create } from 'zustand';

export const useHapticStore = create((set, get) => ({
  profile: 'kinetic', // serene, kinetic, aggressive
  
  setProfile: (profile) => set({ profile }),
  
  trigger: async (type = 'light') => {
    const { profile } = get();
    
    if (profile === 'serene') {
      if (type === 'heavy') await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      else await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      return;
    }
    
    if (profile === 'aggressive') {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), 50);
      return;
    }
    
    // Default (Kinetic)
    switch(type) {
      case 'light': await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); break;
      case 'medium': await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); break;
      case 'heavy': await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy); break;
      case 'success': await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); break;
      case 'warning': await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); break;
      case 'error': await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); break;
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
