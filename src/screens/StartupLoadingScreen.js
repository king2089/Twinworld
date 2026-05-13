import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Dimensions, Image, Animated, Easing } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useThemeStore } from '../store/useThemeStore';
import { SOFTWARE_VERSION } from '../config/softwareVersion';

const { width, height } = Dimensions.get('window');

const PARTICLE_COUNT = 30;
const particles = Array.from({ length: PARTICLE_COUNT }).map((_, i) => ({
  id: i,
  size: Math.random() * 4 + 2,
  x: Math.random() * width,
  y: Math.random() * height,
  duration: Math.random() * 3000 + 2000,
  delay: Math.random() * 2000,
}));

const StartupLoadingScreen = () => {
  const { vibeColor } = useThemeStore();
  const [status, setStatus] = useState('INITIALIZING NEURAL CORE...');
  const scaleAnim = React.useRef(new Animated.Value(1)).current;
  const rotateAnim = React.useRef(new Animated.Value(0)).current;
  const opacityAnim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Logo Pulse
    Animated.loop(
      Animated.sequence([
        Animated.timing(scaleAnim, { toValue: 1.1, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    ).start();

    // Subtle Rotation
    Animated.loop(
      Animated.timing(rotateAnim, { toValue: 1, duration: 20000, easing: Easing.linear, useNativeDriver: true })
    ).start();

    // Entrance Fade
    Animated.timing(opacityAnim, { toValue: 1, duration: 800, useNativeDriver: true }).start();

    // Atmospheric Status Updates
    const statusSequence = [
      { time: 1000, text: 'CALIBRATING DIMENSIONAL FREQUENCY...' },
      { time: 2500, text: 'SYNCHRONIZING NEURAL HANDSHAKE...' },
      { time: 4000, text: 'MANIFESTING CLOVER 2.0...' },
      { time: 5500, text: 'ALMOST THERE...' }
    ];

    statusSequence.forEach((step, i) => {
      setTimeout(() => setStatus(step.text), step.time);
    });
  }, []);

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  const Particle = ({ config }) => {
    const pAnim = React.useRef(new Animated.Value(0)).current;
    useEffect(() => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pAnim, { toValue: 1, duration: config.duration, delay: config.delay, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(pAnim, { toValue: 0, duration: config.duration, useNativeDriver: true }),
        ])
      ).start();
    }, []);

    return (
      <Animated.View 
        style={[
          styles.particle,
          { 
            left: config.x, 
            top: config.y, 
            width: config.size, 
            height: config.size, 
            borderRadius: config.size / 2,
            opacity: pAnim.interpolate({ inputRange: [0, 1], outputRange: [0.1, 0.6] }),
            transform: [{ scale: pAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 2] }) }]
          }
        ]}
      />
    );
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#050816', '#000']} style={StyleSheet.absoluteFill} />
      
      {particles.map(p => <Particle key={p.id} config={p} />)}
      
      <Animated.View style={[styles.content, { opacity: opacityAnim }]}>
        <View style={styles.logoContainer}>
            <Animated.View style={[styles.aura, { backgroundColor: vibeColor || '#00CCFF', transform: [{ scale: scaleAnim }] }]} />
            <Animated.View style={[styles.ring, { borderColor: vibeColor || '#00CCFF', transform: [{ rotate: spin }] }]} />
            <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
                <Image 
                    source={require('../assets/twinworld_logo_new.png')} 
                    style={styles.logo} 
                    resizeMode="contain"
                />
            </Animated.View>
        </View>
        
        <View style={styles.textContainer}>
            <Text style={styles.engineText}>TWIN WORLD ENGINE v1.0.0</Text>
            <Text style={styles.statusText}>{status}</Text>
            <View style={styles.progressBarContainer}>
                <Animated.View style={[styles.progressBar, { backgroundColor: vibeColor || '#00CCFF', width: '100%', transform: [{ scaleX: scaleAnim.interpolate({ inputRange: [1, 1.1], outputRange: [0.3, 0.6] }) }] }]} />
            </View>
        </View>
      </Animated.View>
      
      <View style={styles.footer}>
        <MaterialCommunityIcons name="shield-check" size={16} color="rgba(255,255,255,0.2)" />
        <Text style={styles.footerText}>NEURAL INTEGRITY VERIFIED · v{SOFTWARE_VERSION.version}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  content: { alignItems: 'center', justifyContent: 'center' },
  logoContainer: { width: 200, height: 200, justifyContent: 'center', alignItems: 'center' },
  logo: { width: 120, height: 120 },
  aura: { position: 'absolute', width: 140, height: 140, borderRadius: 70, opacity: 0.2, shadowColor: '#fff', shadowRadius: 30, shadowOpacity: 1 },
  ring: { position: 'absolute', width: 180, height: 180, borderRadius: 90, borderWidth: 1, borderStyle: 'dashed', opacity: 0.3 },
  textContainer: { marginTop: 60, alignItems: 'center' },
  engineText: { color: 'rgba(255,255,255,0.3)', fontSize: 8, fontWeight: '900', letterSpacing: 4, marginBottom: 8 },
  statusText: { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '900', letterSpacing: 3, textTransform: 'uppercase' },
  progressBarContainer: { width: 200, height: 2, backgroundColor: 'rgba(255,255,255,0.1)', marginTop: 20, borderRadius: 1, overflow: 'hidden' },
  progressBar: { height: '100%', borderRadius: 1 },
  particle: { position: 'absolute', backgroundColor: '#fff' },
  footer: { position: 'absolute', bottom: 60, flexDirection: 'row', alignItems: 'center', gap: 10 },
  footerText: { color: 'rgba(255,255,255,0.2)', fontSize: 8, fontWeight: '900', letterSpacing: 2 }
});

export default StartupLoadingScreen;
