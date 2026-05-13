import { useMemo } from 'react';
import { Platform } from 'react-native';
import * as Device from 'expo-device';

/**
 * usePerformance Hook
 * Monitors hardware capabilities to gate memory-intensive visual manifestations.
 */
export function usePerformance() {
  const deviceType = Device.deviceType;
  const totalMemory = Device.totalMemory; // in bytes
  const modelName = Device.modelName;

  const isLowEnd = useMemo(() => {
    if (Platform.OS === 'web') return false;
    
    // RAM Check: < 4GB is considered Low-End for the Twin World engine
    const fourGB = 4 * 1024 * 1024 * 1024;
    if (totalMemory && totalMemory < fourGB) return true;

    // Heuristic: Old device models or specific low-power families
    const lowEndModels = ['iPhone 8', 'iPhone 7', 'iPhone 6', 'SE', 'Galaxy A', 'Galaxy J'];
    if (modelName && lowEndModels.some(m => modelName.includes(m))) return true;

    return false;
  }, [totalMemory, modelName]);

  return {
    isLowEnd,
    showEffects: !isLowEnd,
    deviceType,
    modelName,
    performanceTier: isLowEnd ? 'ECO' : 'HIGH_FIDELITY'
  };
}
