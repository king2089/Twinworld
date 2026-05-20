import React, { useMemo, useEffect } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { Canvas, Points, vec, Paint } from '@shopify/react-native-skia';
import { useSharedValue, useFrameCallback } from 'react-native-reanimated';
import { useNeuralStore } from '../store/useNeuralStore';
import { useTheme } from '../hooks/useTheme';
import { useIsFocused } from '@react-navigation/native';

/**
 * NeuralParticleSystem - A Skia-powered high-performance rendering engine.
 * Dynamically scales particle manifestation based on GRAPHICS.particle_limit
 * and hardware rendering tiers.
 */
export const NeuralParticleSystem = ({ color, count: countOverride }) => {
  const { width, height } = useWindowDimensions();
  const { vibe } = useTheme();
  const graphicsConfig = useNeuralStore(state => state.config.GRAPHICS);
  const particleLimit = graphicsConfig?.particle_limit || 500;
  const antiAliasing = graphicsConfig?.anti_aliasing_enabled !== false;
  const count = countOverride || particleLimit;

  // Initialize particle manifestation nodes
  const particles = useMemo(() => {
    return Array.from({ length: count }).map(() => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 2 + 1,
      speed: Math.random() * 0.5 + 0.2,
      phase: Math.random() * Math.PI * 2,
    }));
  }, [count, width, height]);

  const points = useSharedValue(particles.map(p => vec(p.x, p.y)));
  const isFocused = useIsFocused();

  const frameCallback = useFrameCallback(({ time }) => {
    const t = time / 1000;
    const nextPoints = particles.map((p, i) => {
      const y = (p.y - t * p.speed * 50) % height;
      const x = p.x + Math.sin(t + p.phase) * 10;
      return vec(x, y < 0 ? height + y : y);
    });
    points.value = nextPoints;
  }, isFocused);

  useEffect(() => {
    frameCallback.setActive(isFocused);
  }, [isFocused, frameCallback]);

  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Points
        points={points}
        mode="points"
        color={color || vibe.primary + '33'}
        strokeWidth={2}
        strokeCap="round"
      >
        <Paint antiAlias={antiAliasing} />
      </Points>
    </Canvas>
  );
};

export default NeuralParticleSystem;
