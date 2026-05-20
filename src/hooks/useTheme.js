import { useThemeStore } from '../store/useThemeStore';
import { useAuthStore } from '../store/useAuthStore';
import { DarkColors, LightColors, AdaptivePalettes } from '../utils/theme';

export const useTheme = () => {
  const isDark = useThemeStore((state) => state.isDark);
  const theme = useThemeStore((state) => state.theme);
  const profile = useAuthStore((state) => state.profile);
  
  const vibeColor = useThemeStore((state) => state.vibeColor);

  const isArtistMode = profile?.artist_mode_active || false;
  const colors = isDark ? DarkColors : LightColors;

  // Determine Time-of-Day for Adaptive Palette
  const hour = new Date().getHours();
  let currentPalette = AdaptivePalettes.default;
  
  if (hour >= 5 && hour < 10) {
    currentPalette = AdaptivePalettes.cyberDawn;
  } else if (hour >= 17 && hour < 20) {
    currentPalette = AdaptivePalettes.sunsetAura;
  } else if (hour >= 20 || hour < 5) {
    currentPalette = AdaptivePalettes.midnightVoid;
  }

  // Next-Gen Vibe Palette (Adaptive + Configurable)
  const vibe = {
    primary: vibeColor || (isArtistMode ? currentPalette.secondary : currentPalette.primary),
    secondary: isArtistMode ? currentPalette.primary : currentPalette.secondary,
    glow: isArtistMode ? currentPalette.secondary : currentPalette.primary,
    accent: isArtistMode ? '#00FF99' : currentPalette.accent,
  };
  
  return {
    colors,
    isDark,
    theme,
    isArtistMode,
    vibe,
    toggleTheme: useThemeStore((state) => state.toggleTheme),
    setTheme: useThemeStore((state) => state.setTheme),
    setVibeColor: useThemeStore((state) => state.setVibeColor),
  };
};

