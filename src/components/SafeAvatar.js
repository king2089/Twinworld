import React, { useMemo, useState } from 'react';
import { Image } from 'react-native';
import { DEFAULT_AVATAR } from '../constants/media';

/**
 * SafeAvatar Component
 * A robust wrapper for profile pictures that automatically falls back to 
 * the DEFAULT_AVATAR if the primary URI is invalid, broken, or insecure.
 */
export default function SafeAvatar({ uri, style, seed }) {
  const [failed, setFailed] = useState(false);

  const fallbackUri = useMemo(() => {
    if (seed) {
      return `https://api.dicebear.com/7.x/bottts/png?seed=${encodeURIComponent(seed)}`;
    }
    return DEFAULT_AVATAR;
  }, [seed]);

  const source = useMemo(() => {
    // 1. Failure Fallback
    if (failed) return { uri: fallbackUri };

    // 2. Local Asset Manifestation (require)
    if (typeof uri === 'number' || (typeof uri === 'object' && uri?.testUri)) {
      return uri;
    }

    // 3. String URI Validation
    if (typeof uri === 'string' && uri.startsWith('http')) {
      return { uri, cache: 'force-cache' };
    }

    // 4. Final Fallback
    return { uri: fallbackUri };
  }, [uri, failed, fallbackUri]);

  return (
    <Image
      source={source}
      style={style}
      onError={() => {
        console.log(`[SafeAvatar] Load failed. Manifesting fallback.`);
        setFailed(true);
      }}
    />
  );
}
