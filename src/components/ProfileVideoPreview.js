import React, { useState, useEffect, useRef, memo } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
const AnimatedExpoImage = Animated.createAnimatedComponent(Image);
import { useIsFocused } from '@react-navigation/native';
import { supabase } from '../utils/supabase';

async function getStorageUrl(supabase, bucket, path, isPublic = false) {
  if (!path) return null;
  if (path.startsWith('http')) return path;

  if (isPublic) {
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data?.publicUrl ?? null;
  }

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, 60 * 60); // 1 hour

  if (error) {
    console.log('createSignedUrl error:', error.message);
    return null;
  }

  return data?.signedUrl ?? null;
}

/**
 * ProfileVideoPreview - A stabilized, high-performance video preview node.
 * Uses a grace-period strategy to prevent player disposal glitching during scrolling.
 */
const ProfileVideoPreview = ({ videoUrl, thumbnailUrl, style, isVisible = true }) => {
  const isFocused = useIsFocused();
  const [thumbnailLoaded, setThumbnailLoaded] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [shouldWarmup, setShouldWarmup] = useState(false);
  
  const [resolvedVideoUrl, setResolvedVideoUrl] = useState(null);
  const [resolvedThumbnailUrl, setResolvedThumbnailUrl] = useState(null);

  // Start thumbnail visible by default
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(0.5)).current;

  console.log('videoUrl prop =', videoUrl);
  console.log('thumbnailUrl prop =', thumbnailUrl);

  useEffect(() => {
    let isMounted = true;
    const resolveUrls = async () => {
      const vUrl = await getStorageUrl(supabase, 'videos', videoUrl, false);
      const tUrl = await getStorageUrl(supabase, 'thumbnails', thumbnailUrl, true);
      if (isMounted) {
        setResolvedVideoUrl(vUrl);
        setResolvedThumbnailUrl(tUrl);
        console.log('resolved videoUrl =>', vUrl);
        console.log('resolved thumbnailUrl =>', tUrl);
      }
    };
    resolveUrls();
    return () => { isMounted = false; };
  }, [videoUrl, thumbnailUrl]);

  // Neural Warmup Sentinel: Reduced delay (300ms) with Grace Period (150ms)
  useEffect(() => {
    let timer;
    let graceTimer;

    if (isFocused && isVisible) {
      timer = setTimeout(() => {
        setShouldWarmup(true);
      }, 300);
    } else {
      clearTimeout(timer);
      graceTimer = setTimeout(() => {
        setShouldWarmup(false);
        setVideoReady(false);
      }, 150);
    }

    return () => {
      clearTimeout(timer);
      clearTimeout(graceTimer);
    };
  }, [isFocused, isVisible]);

  // Initialize Neural Video Player (Lazy)
  const player = useVideoPlayer(shouldWarmup ? resolvedVideoUrl : null, (p) => {
    p.loop = true;
    p.muted = true;
    p.stayActiveInBackground = false;
    if (isFocused && isVisible) p.play();
  });

  // Focus Synchronization
  useEffect(() => {
    if (isFocused && isVisible && player && shouldWarmup) {
      player.play();
    } else if (player) {
      player.pause();
    }
  }, [isFocused, isVisible, player, shouldWarmup]);

  useEffect(() => {
    if (!player) return;
    
    const s1 = player.addListener('statusChange', (status) => {
      console.log('[Diagnostic] Video status:', status);
      if (status === 'readyToPlay') {
        setVideoReady(true);
      }
    });
    
    const s2 = player.addListener('playingChange', (isPlaying) => {
      if (isPlaying) setVideoReady(true);
    });

    if (player.status === 'readyToPlay' || player.playing) {
      setVideoReady(true);
    }
    
    return () => {
      s1.remove();
      s2.remove();
    };
  }, [player]);

  // Reset state when recycled with a new video
  useEffect(() => {
    setThumbnailLoaded(false);
    setVideoReady(false);
    setShouldWarmup(false);
    fadeAnim.setValue(1); // keep thumbnail visible until video is ready
  }, [videoUrl, thumbnailUrl]);

  // Clean transition to thumbnail immediately when not warming up
  useEffect(() => {
    if (!shouldWarmup) {
      setVideoReady(false);
      fadeAnim.setValue(1);
    }
  }, [shouldWarmup]);

  // Thumbnail cross-fade out when video is ready
  useEffect(() => {
    if (videoReady) {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }).start();
    } else if (thumbnailLoaded) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();
    }
  }, [thumbnailLoaded, videoReady, fadeAnim]);

  // Skeleton Pulse
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.5, duration: 1000, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [pulseAnim]);

  return (
    <View style={[styles.container, style]}>
      {/* Dynamic Video Layer (Bottom Layer) */}
      {shouldWarmup && !!resolvedVideoUrl && (
        <View style={[StyleSheet.absoluteFill, { zIndex: 0 }]}>
          <VideoView
            player={player}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            nativeControls={false}
            fullscreenOptions={{ enabled: false }}
            allowsPictureInPicture={false}
            onError={(e) => console.log('[Diagnostic] VideoView error:', e)}
          />
        </View>
      )}

      {/* Static thumbnail layer */}
      {!!resolvedThumbnailUrl && (
        <AnimatedExpoImage
          source={{ uri: resolvedThumbnailUrl }}
          style={[
            StyleSheet.absoluteFill,
            styles.thumbnail,
            { opacity: fadeAnim, zIndex: 1 },
          ]}
          contentFit="cover"
          onLoad={() => setThumbnailLoaded(true)}
          onError={(e) => {
            console.log('[Diagnostic] Thumbnail load error:', e?.nativeEvent);
            setThumbnailLoaded(false);
          }}
        />
      )}

      {/* Loading Sentinel */}
      {(!thumbnailLoaded && !videoReady) && (
        <View style={[styles.loaderContainer, { zIndex: 2 }]}>
          <Animated.View style={[styles.skeletonPulse, { opacity: pulseAnim }]} />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#050505',
    overflow: 'hidden',
    position: 'relative',
    borderRadius: 2,
  },
  thumbnail: {
    resizeMode: 'cover',
  },
  loaderContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#111',
  },
  skeletonPulse: {
    width: '100%',
    height: '100%',
    backgroundColor: '#1a1a1a',
  },
});

export default memo(ProfileVideoPreview);
