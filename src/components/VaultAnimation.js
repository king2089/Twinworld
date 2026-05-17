import React, { useEffect } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { Canvas, Group, Path, Skia, BlurMask } from '@shopify/react-native-skia';
import { useSharedValue, withTiming, useDerivedValue, runOnJS, Easing } from 'react-native-reanimated';

/**
 * VaultAnimation - Kinetic Interaction Node
 * Manifests a gravity well effect when a vibration is vaulted.
 */
const VaultAnimation = ({ x, y, onComplete }) => {
  const { width, height } = useWindowDimensions();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(1, {
      duration: 1000,
      easing: Easing.inOut(Easing.cubic)
    }, (finished) => {
      if (finished && onComplete) {
        runOnJS(onComplete)();
      }
    });
  }, []);

  const path = useDerivedValue(() => {
    const p = Skia.Path.Make();
    const currentProgress = progress.value;
    
    // Create a "vortex" line from the point (x,y) to the bottom right (vault icon position)
    const targetX = width - 40;
    const targetY = height - 150;
    
    p.moveTo(x, y);
    const midX = x + (targetX - x) * currentProgress;
    const midY = y + (targetY - y) * currentProgress;
    
    p.quadTo(
      x + (targetX - x) * 0.5 + Math.sin(currentProgress * 10) * 50,
      y + (targetY - y) * 0.5,
      midX,
      midY
    );
    
    return p;
  });

  const opacity = useDerivedValue(() => 1 - progress.value);
  const strokeWidth = useDerivedValue(() => 4 * (1 - progress.value));

  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Group opacity={opacity}>
        <Path 
          path={path}
          color="#00CCFF"
          style="stroke"
          strokeWidth={strokeWidth}
          strokeCap="round"
        >
          <BlurMask blur={5} style="normal" />
        </Path>
        
        {/* Particle blobs along the path */}
        {[0.2, 0.5, 0.8].map((offset, i) => (
           <Path 
             key={i}
             path={path}
             color="#00CCFF"
             style="stroke"
             strokeWidth={2}
             start={0}
             end={progress}
             opacity={0.3}
           />
        ))}
      </Group>
    </Canvas>
  );
};

export default VaultAnimation;
