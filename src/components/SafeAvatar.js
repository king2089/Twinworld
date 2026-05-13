import React, { useMemo, useState } from 'react';
import { Image } from 'react-native';
import { DEFAULT_AVATAR } from '../constants/media';

/**
 * SafeAvatar Component
 * A robust wrapper for profile pictures that automatically falls back to 
 * the DEFAULT_AVATAR if the primary URI is invalid, broken, or insecure.
 */
export default function SafeAvatar({ uri, style }) {
  const [failed, setFailed] = useState(false);

  const finalUri = useMemo(() => {
    // Neural Fallback Sentinel: Immediate transition to default if load failed
    if (failed) return DEFAULT_AVATAR;
    
    // Integrity Guard: Validate URI existence and type
    if (!uri || typeof uri !== 'string') return DEFAULT_AVATAR;
    
    // Security Guard: Ensure we only attempt loading over HTTP(S)
    if (!uri.startsWith('http')) return DEFAULT_AVATAR;
    
    return uri;
  }, [uri, failed]);

  return (
    <Image
      source={{ uri: finalUri, cache: 'force-cache' }}
      style={style}
      onError={() => {
        console.log(`[SafeAvatar] Load failed for: ${uri}. Manifesting fallback.`);
        setFailed(true);
      }}
    />
  );
}
