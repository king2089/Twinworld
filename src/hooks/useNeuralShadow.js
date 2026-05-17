import { Platform } from 'react-native';
import { useNeuralStore } from '../store/useNeuralStore';

/**
 * useNeuralShadow - A performance-aware shadow manifest.
 * Generates shadow styles based on the active shadow_quality setting.
 * 
 * @param {Object} baseShadow - The standard shadow parameters (color, opacity, radius, offset).
 * @returns {Object} The shadow style object compatible with React Native's shadow props.
 */
export const useNeuralShadow = (baseShadow = {}) => {
  const shadowQuality = useNeuralStore(state => state.config.GRAPHICS?.shadow_quality || 'medium');

  if (shadowQuality === 'none') {
    return {};
  }

  const { 
    color = '#000', 
    opacity = 0.5, 
    radius = 10, 
    offset = { width: 0, height: 4 } 
  } = baseShadow;

  if (shadowQuality === 'low') {
    return {
      shadowColor: color,
      shadowOpacity: opacity * 0.5,
      shadowRadius: radius * 0.5,
      shadowOffset: offset,
      elevation: 2, // Simple elevation for Android
    };
  }

  // High / Medium quality
  return {
    shadowColor: color,
    shadowOpacity: opacity,
    shadowRadius: shadowQuality === 'high' ? radius * 1.5 : radius,
    shadowOffset: offset,
    elevation: shadowQuality === 'high' ? 10 : 5,
  };
};

export default useNeuralShadow;
