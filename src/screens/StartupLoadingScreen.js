import i18n from '../i18n';
import React, { useEffect, useState, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Dimensions, 
  Image, 
  Animated, 
  Easing, 
  Platform,
  StatusBar
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useThemeStore } from '../store/useThemeStore';
import { SOFTWARE_VERSION } from '../config/softwareVersion';

const { width, height } = Dimensions.get('window');

const PARTICLE_COUNT = 35;
const particles = Array.from({ length: PARTICLE_COUNT }).map((_, i) => ({
  id: i,
  size: Math.random() * 3 + 1.5,
  x: Math.random() * width,
  y: Math.random() * height,
  duration: Math.random() * 4000 + 3000,
  delay: Math.random() * 1500,
}));

const StartupLoadingScreen = () => {
  const { vibeColor } = useThemeStore();
  const [statusText, setStatusText] = useState('INIT.CORE: INITIALIZING NEURAL NODE...');
  const [percent, setPercent] = useState(0);

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const rotateAnimClockwise = useRef(new Animated.Value(0)).current;
  const rotateAnimCounterClockwise = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Logo Ambient Breathing Pulse
    Animated.loop(
      Animated.sequence([
        Animated.timing(scaleAnim, { toValue: 1.05, duration: 2500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 1, duration: 2500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    ).start();

    // Dual Orbital Rotations (Clockwise & Counter-Clockwise)
    Animated.loop(
      Animated.timing(rotateAnimClockwise, { toValue: 1, duration: 12000, easing: Easing.linear, useNativeDriver: true })
    ).start();

    Animated.loop(
      Animated.timing(rotateAnimCounterClockwise, { toValue: 1, duration: 18000, easing: Easing.linear, useNativeDriver: true })
    ).start();

    // Fade-in HUD Elements
    Animated.timing(opacityAnim, { toValue: 1, duration: 1000, useNativeDriver: true }).start();

    // Animate Progress bar track
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 6000,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false
    }).start();

    // Numerical Percent Generator & Procedural Terminal Logs
    let startPercent = 0;
    const interval = setInterval(() => {
      startPercent += Math.floor(Math.random() * 3) + 1;
      if (startPercent >= 100) {
        startPercent = 100;
        clearInterval(interval);
      }
      setPercent(startPercent);

      // Procedural Gating Updates based on percentage milestone
      if (startPercent >= 0 && startPercent < 25) {
        setStatusText('SYS.LOAD: CORE_ENGINE_INITIALIZED');
      } else if (startPercent >= 25 && startPercent < 55) {
        setStatusText('NET.SYNC: SUPABASE_REALTIME_SIGNAL_OK');
      } else if (startPercent >= 55 && startPercent < 80) {
        setStatusText('DB.ENFORCE: REFLECTIONS_SCHEMA_NOT_NULL');
      } else if (startPercent >= 80 && startPercent < 95) {
        setStatusText('SYS.CALIBRATE: SPECTRAL_ENGINE_v1.1.1');
      } else if (startPercent >= 95) {
        setStatusText('SYS.READY: NEURAL_HANDSHAKE_COMPLETE');
      }
    }, 150);

    return () => clearInterval(interval);
  }, []);

  const spinClockwise = rotateAnimClockwise.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  const spinCounterClockwise = rotateAnimCounterClockwise.interpolate({
    inputRange: [0, 1],
    outputRange: ['360deg', '0deg']
  });

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%']
  });

  const Particle = ({ config }) => {
    const pAnim = useRef(new Animated.Value(0)).current;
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
            opacity: pAnim.interpolate({ inputRange: [0, 1], outputRange: [0.08, 0.5] }),
            transform: [{ scale: pAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.8] }) }]
          }
        ]}
      />
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      {/* Immersive Atmospheric Space Gradient */}
      <LinearGradient 
        colors={['#040715', '#080410', '#000']} 
        start={{x: 0, y: 0}} 
        end={{x: 1, y: 1}} 
        style={StyleSheet.absoluteFill} 
      />

      {/* Pulsating Glowing Nebulas */}
      <View style={[styles.glowOrb, { backgroundColor: '#00CCFF', top: -height * 0.2, left: -width * 0.25 }]} />
      <View style={[styles.glowOrb, { backgroundColor: '#FF3399', bottom: -height * 0.2, right: -width * 0.25 }]} />

      {/* Floating Shimmer Dust Particles */}
      {particles.map(p => <Particle key={p.id} config={p} />)}
      
      <Animated.View style={[styles.content, { opacity: opacityAnim }]}>
        <View style={styles.logoContainer}>
            {/* Pulsing Gradient Ambient Back-Aura */}
            <Animated.View style={[styles.aura, { shadowColor: '#FF3399', transform: [{ scale: scaleAnim }] }]} />
            
            {/* Dual Orbital Concentric HUD Rings */}
            <Animated.View style={[styles.ringOuter, { borderColor: '#00CCFF', transform: [{ rotate: spinClockwise }] }]} />
            <Animated.View style={[styles.ringInner, { borderColor: '#FF3399', transform: [{ rotate: spinCounterClockwise }] }]} />

            {/* Core Brand Emblem */}
            <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
                <Image 
                    source={require('../assets/twinworld_logo_new.png')} 
                    style={styles.logo} 
                    resizeMode="contain"
                />
            </Animated.View>
        </View>
        
        {/* Futuristic Telemetry HUD */}
        <View style={styles.hudPanel}>
            <Text style={[styles.engineText, { color: '#00CCFF' }]}>{i18n.t('spectral_engine_v1_1_1')}</Text>
            
            <View style={styles.statusRow}>
              <Text style={styles.statusText}>{statusText}</Text>
              <Text style={[styles.percentText, { color: '#FF3399' }]}>{percent}%</Text>
            </View>

            {/* Neon charging progress line */}
            <View style={styles.progressBarContainer}>
              <Animated.View style={[styles.progressBarBg, { width: progressWidth, overflow: 'hidden', height: '100%' }]}>
                <LinearGradient
                  colors={['#00CCFF', '#FF3399']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={StyleSheet.absoluteFill}
                />
              </Animated.View>
            </View>

            <View style={styles.telemetryRow}>
              <Text style={styles.telemetryLabel}>{i18n.t('thread_sync_active')}</Text>
              <Text style={styles.telemetryLabel}>{i18n.t('gate_secured')}</Text>
            </View>
        </View>
      </Animated.View>
      
      {/* Footer Parity Token */}
      <View style={styles.footer}>
        <MaterialCommunityIcons name="security" size={14} color="rgba(255,255,255,0.25)" />
        <Text style={styles.footerText}>NEURAL_INTEGRITY_VERIFIED • v{SOFTWARE_VERSION.version}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  content: { alignItems: 'center', justifyContent: 'center' },
  glowOrb: { position: 'absolute', width: width * 1.2, height: width * 1.2, borderRadius: width * 0.6, opacity: 0.15 },
  
  logoContainer: { width: 220, height: 220, justifyContent: 'center', alignItems: 'center' },
  logo: { width: 124, height: 124 },
  aura: { position: 'absolute', width: 150, height: 150, borderRadius: 75, opacity: 0.22, shadowColor: '#fff', shadowRadius: 35, shadowOpacity: 1 },
  ringOuter: { position: 'absolute', width: 200, height: 200, borderRadius: 100, borderWidth: 1.5, borderStyle: 'dashed', opacity: 0.35 },
  ringInner: { position: 'absolute', width: 176, height: 176, borderRadius: 88, borderWidth: 1, borderStyle: 'dotted', opacity: 0.25 },
  
  hudPanel: { marginTop: 50, alignItems: 'center', width: width * 0.75 },
  engineText: { fontSize: 9, fontWeight: '900', letterSpacing: 4, marginBottom: 12, textTransform: 'uppercase' },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: 10 },
  statusText: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '900', letterSpacing: 1.5, textTransform: 'uppercase' },
  percentText: { fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  
  progressBarContainer: { width: '100%', height: 4, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 2, overflow: 'hidden' },
  progressBarBg: { ...StyleSheet.absoluteFillObject },
  
  telemetryRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginTop: 8 },
  telemetryLabel: { color: 'rgba(255,255,255,0.2)', fontSize: 7, fontWeight: '900', letterSpacing: 1.5 },

  particle: { position: 'absolute', backgroundColor: '#fff' },
  footer: { position: 'absolute', bottom: 50, flexDirection: 'row', alignItems: 'center', gap: 8 },
  footerText: { color: 'rgba(255,255,255,0.22)', fontSize: 8, fontWeight: '900', letterSpacing: 2 }
});

export default StartupLoadingScreen;
