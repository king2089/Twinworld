import React from 'react';
import { View, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { useNeuralStore } from '../store/useNeuralStore';

/**
 * NeuralBlur - A performance-aware blur manifestation.
 * Automatically downscales to a translucent overlay if GRAPHICS.blur_enabled is false,
 * saving GPU cycles on low-end manifestation nodes.
 */
export const NeuralBlur = ({
  intensity = 20,
  tint = 'dark',
  style,
  children,
  solid = false,
  ...props
}) => {
  const blurEnabled = useNeuralStore(state => state.config.GRAPHICS?.blur_enabled !== false);
  const renderQuality = useNeuralStore(state => state.config.GRAPHICS?.render_quality || 'medium');

  let adjustedIntensity = renderQuality === 'low' ? intensity * 0.5 : intensity;
  if (Platform.OS === 'android') {
    adjustedIntensity = Math.min(adjustedIntensity, 32);
  }

  const useSolid =
    solid ||
    !blurEnabled ||
    (Platform.OS === 'android' && adjustedIntensity <= 0);

  if (useSolid) {
    const fallbackColor = tint === 'dark' ? 'rgba(0,0,0,0.72)' : 'rgba(255,255,255,0.4)';
    return (
      <View style={[style, { backgroundColor: fallbackColor }]} {...props}>
        {children}
      </View>
    );
  }

  return (
    <BlurView
      intensity={adjustedIntensity}
      tint={tint}
      style={style}
      {...(Platform.OS === 'android' ? { experimentalBlurMethod: 'dimezisBlurView' } : {})}
      {...props}
    >
      {children}
    </BlurView>
  );
};

export default NeuralBlur;
