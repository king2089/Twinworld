import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, ImageBackground } from 'react-native';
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

  const pulse = useSharedValue(1);
  const rotation = useSharedValue(0);
  const isPressed = useSharedValue(false);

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

  const orbStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { scale: pulse.value },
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
      transform: [{ scale: withSpring(isPressed.value ? 0.96 : 1) }]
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
    <ImageBackground
      source={require('../../assets/space-bg.jpg')}
      style={styles.container}
      resizeMode="cover"
    >
      <LinearGradient
        colors={['rgba(5, 8, 22, 0.7)', 'rgba(10, 10, 37, 0.9)']}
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

        <View style={styles.textStack}>
          <Text style={[styles.title, { color: vibe.primary }]}>TWIN WORLD</Text>
          <Text style={styles.versionLabel}>NEURAL STABILIZED v{SOFTWARE_VERSION.version}</Text>
          <Text style={styles.manifesto}>Synchronizing your frequency with the Neural Core. Dimension is stable and optimized.</Text>
        </View>
      </View>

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
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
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
  versionLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
    marginTop: 8,
    textTransform: 'uppercase',
  },
  manifesto: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 15,
    letterSpacing: 0.5,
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
