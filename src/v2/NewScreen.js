import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withRepeat, 
  withTiming, 
  withSpring,
  Easing, 
  interpolate 
} from 'react-native-reanimated';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Asset } from 'expo-asset';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useQuantumSync } from '../updates/useQuantumSync';
import { useNavigation } from '@react-navigation/native';
import { SOFTWARE_VERSION } from '../config/softwareVersion';

export default function NewScreen() {
  const { vibe } = useTheme();
  const { profile } = useAuthStore();
  const navigation = useNavigation();
  const { newUIEnabled } = useQuantumSync(profile);

  // Instantly skip entering domain if returning/existing profile is detected, unless they are a brand new user
  useEffect(() => {
    const isNewUser = profile?.onboarded_at ? (Date.now() - new Date(profile.onboarded_at).getTime() < 60 * 60 * 1000) : false;
    // Fallback: check profile.updated_at if onboarded_at doesn't exist, though it's less accurate over time.
    // Actually, we can use useAuthStore(state => state.user) to check user created_at, but we only have profile here. Let's pull user.
    if (profile) {
      const user = useAuthStore.getState().user;
      const userIsNew = user?.created_at && (Date.now() - new Date(user.created_at).getTime() < 60 * 60 * 1000);
      if (!userIsNew) {
        console.log('[NewScreen] Existing profile detected. Bypassing cinematic domain entry, routing directly to feed.');
        navigation.replace('MainTabs');
      }
    }
  }, [profile]);

  const pulse = useSharedValue(1);
  const rotation = useSharedValue(0);
  const isPressed = useSharedValue(false);
  
  const [videoFinished, setVideoFinished] = useState(false);
  const buttonOpacity = useSharedValue(0);

  // High-fidelity kinetic entry shared values
  const logoOpacity = useSharedValue(0);
  const logoScale = useSharedValue(0.5);
  const textOpacity = useSharedValue(0);
  const textTranslateY = useSharedValue(30);

  // Synchronously resolve local asset number to dynamic Metro/bundle string URI
  const resolvedVideoSource = useMemo(() => {
    try {
      const asset = Asset.fromModule(require('../../assets/videos/earth_zoom.mp4'));
      console.log('[NewScreen] Resolved Earth Zoom dynamic URI:', asset.uri);
      return asset.uri || '';
    } catch (e) {
      console.warn('[NewScreen] Failed to resolve video asset module:', e);
      return '';
    }
  }, []);

  // Initialize high-fidelity Earth Zoom cinematic player
  const player = useVideoPlayer(resolvedVideoSource, (p) => {
    p.loop = false;
    p.muted = true; // Muted to bypass iOS hardware silent switch autoplay block
    p.autoplay = true;
  });

  // Bulletproof layout-ready playback trigger
  useEffect(() => {
    if (player) {
      console.log('[NewScreen] Triggering active video playback...');
      player.play();
    }
  }, [player]);

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1.2, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
    rotation.value = withRepeat(
      withTiming(1, { duration: 10000, easing: Easing.linear }),
      -1,
      false
    );
  }, []);

  // Cinematic progressive entrance timers linked to Earth Zoom frames
  useEffect(() => {
    // Stage 1: Reveal Futuristic Logo Orb (as Earth is emerging)
    const logoDelay = setTimeout(() => {
      logoOpacity.value = withTiming(1, { duration: 1200 });
      logoScale.value = withSpring(1.0, { damping: 10, stiffness: 80 });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, 1200);

    // Stage 2: Reveal Text Stack (Title & Manifesto as zoom decelerates)
    const textDelay = setTimeout(() => {
      textOpacity.value = withTiming(1, { duration: 1500 });
      textTranslateY.value = withSpring(0, { damping: 12, stiffness: 70 });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }, 2400);

    return () => {
      clearTimeout(logoDelay);
      clearTimeout(textDelay);
    };
  }, []);

  // Listen to video completion to trigger the immersive button reveal
  useEffect(() => {
    if (!player) return;
    const subscription = player.addListener('playToEnd', () => {
      console.log('[NewScreen] Earth Zoom finished! Fading in Action trigger.');
      setVideoFinished(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    });
    return () => subscription.remove();
  }, [player]);

  useEffect(() => {
    if (videoFinished) {
      buttonOpacity.value = withTiming(1, { duration: 800 });
    }
  }, [videoFinished]);

  const orbStyle = useAnimatedStyle(() => {
    return {
      opacity: logoOpacity.value,
      transform: [
        { scale: logoScale.value * pulse.value },
        { rotate: `${rotation.value * 360}deg` }
      ],
      shadowOpacity: interpolate(pulse.value, [1, 1.2], [0.3, 0.8]),
      shadowRadius: interpolate(pulse.value, [1, 1.2], [10, 30]),
    };
  });

  const auraStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: pulse.value * 1.5 }],
      opacity: interpolate(pulse.value, [1, 1.2], [0.2, 0.05]),
    };
  });

  const buttonAnimatedStyle = useAnimatedStyle(() => {
    return {
      opacity: buttonOpacity.value,
      transform: [{ scale: withSpring(isPressed.value ? 0.96 : (videoFinished ? 1.0 : 0.8)) }]
    };
  });

  const textStyle = useAnimatedStyle(() => {
    return {
      opacity: textOpacity.value,
      transform: [{ translateY: textTranslateY.value }]
    };
  });

  if (!newUIEnabled) {
    return (
      <View style={styles.container}>
        <LinearGradient
          colors={['#050816', '#0A0A25']}
          style={StyleSheet.absoluteFill}
        />
        <ActivityIndicator size="large" color={vibe.primary} />
        <Text style={[styles.subtext, { marginTop: 20 }]}>CALIBRATING EVOLUTION...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Cinematic Earth Zoom Background Layer */}
      <VideoView
        player={player}
        style={styles.videoView}
        contentFit="cover"
        allowsFullscreen={false}
        showsPlaybackControls={false}
      />

      <LinearGradient
        colors={['rgba(5, 8, 22, 0.3)', 'rgba(10, 10, 37, 0.85)']}
        style={StyleSheet.absoluteFill}
      />

      <Animated.View style={[styles.orbAura, { backgroundColor: vibe.primary }, auraStyle]} />

      <View style={styles.centerStage}>
        <Animated.View style={[styles.orbContainer, orbStyle]}>
          <LinearGradient
            colors={[vibe.primary, vibe.secondary]}
            style={styles.orb}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          />
          <BlurView intensity={20} tint="light" style={StyleSheet.absoluteFill} />
          <MaterialCommunityIcons name="atom" size={60} color="#fff" />
        </Animated.View>

        <Animated.View style={[styles.textStack, textStyle]}>
          <Text style={[styles.title, { color: vibe.primary }]}>TWIN WORLD</Text>
          <Text style={styles.tagline}>YOUR WORLD • YOUR VIBE</Text>
          <Text style={styles.shareMoment}>SHARE THE MOMENT</Text>
        </Animated.View>
      </View>

      {videoFinished && (
        <Animated.View style={[styles.actionBtnWrapper, buttonAnimatedStyle]}>
          <TouchableOpacity 
            activeOpacity={1}
            onPressIn={() => { isPressed.value = true; }}
            onPressOut={() => { isPressed.value = false; }}
            onPress={() => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              navigation.replace('MainTabs');
            }}
            style={styles.actionBtn}
          >
            <BlurView intensity={20} tint="light" style={styles.btnBlur}>
              <Text style={styles.btnText}>ENTER DIMENSION</Text>
              <Ionicons name="chevron-forward" size={20} color="#fff" />
            </BlurView>
          </TouchableOpacity>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoView: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    right: 0,
    width: '100%',
    height: '100%',
  },
  centerStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    elevation: 20,
  },
  orb: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.8,
  },
  orbAura: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
  },
  textStack: {
    marginTop: 40,
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 8,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  tagline: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 4,
    marginTop: 12,
    textTransform: 'uppercase',
    textShadowColor: 'rgba(0, 204, 255, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  shareMoment: {
    color: 'rgba(255, 255, 255, 0.45)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
    marginTop: 15,
    textTransform: 'uppercase',
  },
  actionBtnWrapper: {
    position: 'absolute',
    bottom: 60,
    width: '80%',
    height: 64,
  },
  actionBtn: {
    flex: 1,
    borderRadius: 32,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  btnBlur: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  btnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  subtext: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 1,
  }
});
