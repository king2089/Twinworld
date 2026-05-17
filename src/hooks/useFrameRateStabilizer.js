import { useEffect, useRef } from 'react';
import { useNeuralStore } from '../store/useNeuralStore';

/**
 * useFrameRateStabilizer - A sentient performance monitor.
 * Automatically adjusts neural rendering parameters if the manifestation
 * frame rate drifts below the target threshold.
 */
export const useFrameRateStabilizer = () => {
  const { config, updateConfig } = useNeuralStore();
  const targetFps = config.GRAPHICS?.frame_rate_target || 60;
  const frameCount = useRef(0);
  const lastTime = useRef(Date.now());
  const dropCount = useRef(0);

  useEffect(() => {
    let animationFrame;
    
    const monitor = () => {
      frameCount.current++;
      const now = Date.now();
      const delta = now - lastTime.current;

      if (delta >= 1000) {
        const fps = Math.round((frameCount.current * 1000) / delta);
        
        // Sentient Throttling Logic
        if (fps < targetFps * 0.7) { // If dropped below 70% of target
          dropCount.current++;
          if (dropCount.current > 3) { // Consistent lag detected
            console.warn(`[NeuralStabilizer] Performance Drift Detected: ${fps} FPS. Downscaling manifestation...`);
            if (config.GRAPHICS.render_quality === 'high') {
              updateConfig('GRAPHICS', { render_quality: 'medium', particle_limit: 300 });
            } else if (config.GRAPHICS.render_quality === 'medium') {
              updateConfig('GRAPHICS', { render_quality: 'low', blur_enabled: false });
            }
            dropCount.current = 0;
          }
        } else {
          dropCount.current = Math.max(0, dropCount.current - 1);
        }

        frameCount.current = 0;
        lastTime.current = now;
      }
      
      animationFrame = requestAnimationFrame(monitor);
    };

    animationFrame = requestAnimationFrame(monitor);
    return () => cancelAnimationFrame(animationFrame);
  }, [targetFps, config.GRAPHICS.render_quality]);
};

export default useFrameRateStabilizer;
