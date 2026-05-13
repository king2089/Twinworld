import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Image, Animated, ActivityIndicator } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

const ProfileVideoPreview = ({ videoUrl, thumbnailUrl, style }) => {
  const [isReady, setIsReady] = useState(false);
  const [shouldInit, setShouldInit] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Staggered Neural Initialization to prevent memory spikes
  useEffect(() => {
    const timer = setTimeout(() => setShouldInit(true), 500 + Math.random() * 1000);
    return () => clearTimeout(timer);
  }, []);

  const player = useVideoPlayer(shouldInit ? videoUrl : null, (player) => {
    player.loop = true;
    player.muted = true;
    player.play();
  });

  // Neural Monitoring of Player Status
  useEffect(() => {
    if (!shouldInit || !player) return;

    // Force-Reveal Watchdog (3.5s)
    const watchdog = setTimeout(() => {
      if (!isReady) {
        setIsReady(true);
      }
    }, 3500);

    // Proactive check on mount - Handle object or string based on SDK version
    const currentStatus = (player && typeof player.status === 'object') ? player.status?.status : (player ? player.status : null);
    if (currentStatus === 'readyToPlay' || currentStatus === 'playing') {
      setIsReady(true);
    }

    const statusSub = player.addListener('statusChange', (payload) => {
      // payload is usually { status, oldStatus, error }
      const newStatus = typeof payload === 'object' ? payload.status : payload;
      console.log('--- Video Status Update ---', newStatus);
      if (newStatus === 'readyToPlay' || newStatus === 'playing') {
        setIsReady(true);
      }
    });

    const errorSub = player.addListener('error', (error) => {
      console.warn('--- Video Neural Error ---', error);
      setIsReady(true); // Reveal thumbnail on error
    });

    player.play();

    return () => {
      clearTimeout(watchdog);
      statusSub.remove();
      errorSub.remove();
    };
  }, [player, isReady]);

  useEffect(() => {
    if (isReady) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }).start();
    }
  }, [isReady]);

  return (
    <View style={[styles.container, style]}>
      {/* Permanent Thumbnail Layer (until fade completes) */}
      <Image 
        source={{ uri: thumbnailUrl }} 
        style={[StyleSheet.absoluteFill, styles.thumbnail]} 
        blurRadius={isReady ? 0 : 5}
      />

      {/* Looping Video Preview Layer */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fadeAnim, zIndex: 2 }]}>
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          nativeControls={false}
        />
      </Animated.View>

      {!isReady && (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="small" color="rgba(255,255,255,0.3)" />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#000',
    overflow: 'hidden',
    position: 'relative',
  },
  thumbnail: {
    resizeMode: 'cover',
  },
  loaderContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.1)',
  }
});

export default ProfileVideoPreview;
