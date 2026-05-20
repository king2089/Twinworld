// Design tokens for Clover 2.0 & Twin World 3.0 "Neural Nexus"

export const DarkColors = {
  // Core
  background: '#000000',
  surface: '#0f0f0f',
  surfaceElevated: '#1a1a1a',
  border: 'rgba(255,255,255,0.08)',

  // Brand - Twin World Pink
  primary: '#FF3399',
  primaryDark: '#D62B7F',
  primaryGlow: 'rgba(255, 51, 153, 0.25)',

  // Accent - Twin World Blue
  accent: '#00CCFF',
  accentGlow: 'rgba(0, 204, 255, 0.3)',

  // Text
  textPrimary: '#FFFFFF',
  textSecondary: 'rgba(255,255,255,0.65)',
  textMuted: 'rgba(255,255,255,0.35)',

  // Action
  like: '#FF2D55',
  error: '#FF453A',
  tabActive: '#FFFFFF',
  tabInactive: 'rgba(255,255,255,0.4)',
  overlay: 'rgba(0,0,0,0.5)',
};

export const LightColors = {
  // Core
  background: '#FDFDFF',
  surface: '#F5F7FA',
  surfaceElevated: '#FFFFFF',
  border: 'rgba(0,0,0,0.06)',

  // Brand - Twin World Pink
  primary: '#FF3399',
  primaryDark: '#D62B7F',
  primaryGlow: 'rgba(255, 51, 153, 0.12)',

  // Accent - Twin World Blue
  accent: '#00B8E6',
  accentGlow: 'rgba(0, 184, 230, 0.15)',

  // Text
  textPrimary: '#1A1A1E',
  textSecondary: '#4A4A52',
  textMuted: '#8E8E93',

  // Action
  like: '#FF2D55',
  error: '#FF3B30',
  tabActive: '#1A1A1E',
  tabInactive: 'rgba(0,0,0,0.3)',
  overlay: 'rgba(0,0,0,0.05)',
};

// Adaptive Time-of-Day Palettes (v3.0 Neural Nexus)
export const AdaptivePalettes = {
  default: { primary: '#00CCFF', secondary: '#FF3399', accent: '#00FFCC' }, // Classic Blue/Pink
  sunsetAura: { primary: '#FF5E3A', secondary: '#FF2A68', accent: '#FFCC00' }, // Warm Sunset
  midnightVoid: { primary: '#7B2FFF', secondary: '#00CCFF', accent: '#FF3399' }, // Deep Purple/Blue
  cyberDawn: { primary: '#00FFCC', secondary: '#7B2FFF', accent: '#FFCC00' }, // Electric Green/Purple
};

// Default export for legacy compatibility
export const Colors = DarkColors;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const Typography = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 22,
  xxl: 28,
  display: 36,
};

export const BorderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
};
