import { useThemeStore } from '../store/useThemeStore';
import { useAuthStore } from '../store/useAuthStore';
import { DarkColors, LightColors } from '../utils/theme';

export const useTheme = () => {
  const isDark = useThemeStore((state) => state.isDark);
  const theme = useThemeStore((state) => state.theme);
  const profile = useAuthStore((state) => state.profile);
  
  const vibeColor = useThemeStore((state) => state.vibeColor);

  const isArtistMode = profile?.artist_mode_active || false;
  const colors = isDark ? DarkColors : LightColors;

  // Next-Gen Vibe Palette
  const vibe = {
    primary: vibeColor || (isArtistMode ? '#FF3399' : (isDark ? '#00CCFF' : '#007AFF')),
    secondary: isArtistMode ? '#00CCFF' : (isDark ? '#7B2FFF' : '#5856D6'),
    glow: isArtistMode ? '#FF3399' : colors.textPrimary,
    accent: isArtistMode ? '#00FF99' : '#34C759',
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
