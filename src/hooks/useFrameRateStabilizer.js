import { useEffect, useRef } from 'react';
import { useNeuralStore } from '../store/useNeuralStore';
import { useAuthStore } from '../store/useAuthStore';

/**
 * useFrameRateStabilizer - A sentient performance monitor.
 * Automatically adjusts neural rendering parameters if the manifestation
 * frame rate drifts below the target threshold.
 */
export const useFrameRateStabilizer = () => {
  const { config, updateConfig } = useNeuralStore();
  const profileFps = useAuthStore((s) => s.profile?.fps_limit);
  const targetFps = profileFps ?? config.GRAPHICS?.frame_rate_target ?? config.GRAPHICS?.fps_limit ?? 60;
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
            const quality = config.GRAPHICS.rendering_quality || config.GRAPHICS.render_tier;
            if (quality === 'high' || quality === 'ultra_4k') {
              updateConfig('GRAPHICS', { rendering_quality: 'medium', render_tier: 'medium', particle_limit: 300 });
            } else if (quality === 'medium') {
              updateConfig('GRAPHICS', { rendering_quality: 'low', render_tier: 'low', blur_enabled: false });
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
  }, [targetFps, config.GRAPHICS.rendering_quality, config.GRAPHICS.render_tier]);
};

export default useFrameRateStabilizer;
