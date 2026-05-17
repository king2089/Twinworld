import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useNeuralShadow } from '../hooks/useNeuralShadow';
import { useNeuralStore } from '../store/useNeuralStore';
import { useTheme } from '../hooks/useTheme';

/**
 * NeuralShadowView - A high-performance shadow manifestation wrapper.
 * Dynamically scales shadow complexity based on the active GRAPHICS tier.
 * 
 * HIGH tier features "Atmospheric Glow" (multiple layered shadows).
 */
export const NeuralShadowView = ({ children, style, shadowProps = {}, ...props }) => {
  const shadowStyle = useNeuralShadow(shadowProps);
  const shadowQuality = useNeuralStore(state => state.config.GRAPHICS?.shadow_quality || 'medium');
  const { vibe } = useTheme();

  // Atmospheric Glow for HIGH quality
  const isHighQuality = shadowQuality === 'high';

  return (
    <View 
      style={[
        style, 
        shadowStyle,
        isHighQuality && {
          // Additional atmospheric dispersion for high quality
          shadowColor: shadowProps.color || vibe.primary,
          shadowOpacity: 0.3,
          shadowRadius: 25,
          borderWidth: 1,
          borderColor: vibe.primary + '22',
        }
      ]} 
      {...props}
    >
      {children}
    </View>
  );
};

export default NeuralShadowView;
