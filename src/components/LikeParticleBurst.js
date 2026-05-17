import React, { useEffect, useMemo } from 'react';
import { StyleSheet, Dimensions } from 'react-native';
import { Canvas, Group, Circle, vec, BlurMask } from '@shopify/react-native-skia';
import { useSharedValue, withTiming, useDerivedValue, runOnJS, Easing } from 'react-native-reanimated';

const { width, height } = Dimensions.get('window');

/**
 * LikeParticleBurst - Sentient Interaction Node
 * Renders a high-fidelity Skia burst at the interaction manifest coordinate.
 * v3.0.0: Supports standard vibe bursts and Gold Monetization blooms.
 */
export const LikeParticleBurst = ({ x, y, color = '#FF3399', mode = 'standard', onComplete }) => {
  const particleCount = mode === 'gold' ? 24 : 12;
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(1, {
      duration: mode === 'gold' ? 1200 : 800,
      easing: Easing.out(Easing.cubic)
    }, (finished) => {
      if (finished && onComplete) {
        runOnJS(onComplete)();
      }
    });
  }, []);

  const particles = useMemo(() => {
    return Array.from({ length: particleCount }).map((_, i) => {
      const angle = (i / particleCount) * Math.PI * 2 + (Math.random() * 0.5);
      const velocity = mode === 'gold' ? (80 + Math.random() * 120) : (50 + Math.random() * 70);
      return {
        angle,
        velocity,
        size: mode === 'gold' ? (3 + Math.random() * 6) : (2 + Math.random() * 4),
        color: mode === 'gold' ? (Math.random() > 0.5 ? '#FFD700' : '#FFA500') : color
      };
    });
  }, [mode, color]);

  return (
    <Canvas style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
      {particles.map((p, i) => {
        const cx = useDerivedValue(() => x + Math.cos(p.angle) * p.velocity * progress.value);
        const cy = useDerivedValue(() => y + Math.sin(p.angle) * p.velocity * progress.value);
        const opacityValue = useDerivedValue(() => 1 - Math.pow(progress.value, mode === 'gold' ? 1.5 : 2));
        const radius = useDerivedValue(() => p.size * (1 - progress.value * 0.3));

        return (
          <Group key={i}>
            <Circle 
              cx={cx}
              cy={cy}
              r={radius}
              color={p.color}
              opacity={opacityValue}
            />
            {mode === 'gold' && (
              <Circle 
                cx={cx}
                cy={cy}
                r={useDerivedValue(() => radius.value * 1.5)}
                color={p.color}
                opacity={useDerivedValue(() => opacityValue.value * 0.3)}
              >
                <BlurMask blur={3} style="normal" />
              </Circle>
            )}
          </Group>
        );
      })}
    </Canvas>
  );
};

export default LikeParticleBurst;
