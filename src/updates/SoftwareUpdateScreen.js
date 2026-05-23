import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  StatusBar,
  ScrollView,
  Platform,
  ActivityIndicator,
  Modal,
  Alert,
  Image
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { NeuralBlur } from '../components/NeuralBlur';
import Animated, {
  useSharedValue,
  withRepeat,
  withTiming,
  withSpring,
  useAnimatedStyle,
  Easing,
  interpolate,
  withSequence,
  withDelay,
  useAnimatedScrollHandler
} from 'react-native-reanimated';
import { useAudioPlayer } from 'expo-audio';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { usePerformance } from '../hooks/usePerformance';
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import { getNeuralCapabilities } from '../config/neuralConfig';
import { useQuantumSync } from './useQuantumSync';
import { useNeuralStore } from '../store/useNeuralStore';
import { getRuntimeConfig } from '../services/runtimeConfig';
import { SYSTEM_SETTINGS } from '../config/systemSettings';
import * as Haptics from 'expo-haptics';
import Constants from 'expo-constants';

const { width, height } = Dimensions.get('window');
const SUCCESS_CRESCENDO_URL = 'https://assets.mixkit.co/sfx/preview/mixkit-cinematic-mystery-reveal-539.mp3';
const SCANNING_HUM_URL = 'https://assets.mixkit.co/sfx/preview/mixkit-sci-fi-scanning-beeps-928.mp3';
const DATA_LOCK_URL = 'https://assets.mixkit.co/sfx/preview/mixkit-lock-click-2854.mp3';
const CURRENT_VERSION = SOFTWARE_VERSION.version;

const PLANET_ASSET = require('../../assets/sci_fi_planet.png');

const PARTICLE_COUNT = 24;
const particles = Array.from({ length: PARTICLE_COUNT }).map((_, i) => ({
  id: i, size: Math.random() * 4 + 2, x: Math.random() * width, y: Math.random() * height,
  duration: Math.random() * 5000 + 3000, delay: Math.random() * 2000,
}));

const Particle = ({ config }) => {
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0);

  useEffect(() => {
    opacity.value = withDelay(config.delay, withRepeat(withTiming(0.6, { duration: config.duration / 2 }), -1, true));
    scale.value = withDelay(config.delay, withRepeat(withTiming(1, { duration: config.duration }), -1, true));
  }, [config.delay, config.duration]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }]
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: config.x,
          top: config.y,
          width: config.size,
          height: config.size,
          borderRadius: config.size / 2,
          backgroundColor: '#fff'
        },
        animatedStyle
      ]}
    />
  );
};

const HolographicManifest = ({ feature, visible, onClose, colors }) => (
  <Modal visible={visible} transparent animationType="fade">
    <View style={styles.modalOverlay}>
      <NeuralBlur intensity={90} tint="dark" style={styles.holographicCard}>
        <LinearGradient
          colors={[feature?.color + '44', 'transparent']}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.modalIconBox, { backgroundColor: feature?.color + '33' }]}>
          <MaterialCommunityIcons name={feature?.icon} size={40} color={feature?.color} />
        </View>
        <Text style={styles.modalTitle}>{feature?.title?.toUpperCase()}</Text>
        <Text style={styles.modalSubtitle}>{feature?.subtitle}</Text>

        <ScrollView style={styles.modalScroll}>
          <View style={styles.codeBlock}>
            <Text style={styles.codeHeader}>NEURAL_CODE_MANIFEST</Text>
            <Text style={styles.codeText}>
              {`// Gating: ${feature?.title}\n// Hash: ${Math.random().toString(36).substring(7)}\n// Status: MANIFESTED\n\n${feature?.note || "Optimizing dimensional render loops and hardening the startup gate for v2.7.8 parity."}`}
            </Text>
          </View>
          <View style={styles.impactMetrics}>
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>STABILITY</Text>
              <Text style={[styles.metricValue, { color: '#00FF99' }]}>+24%</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={styles.metricLabel}>LATENCY</Text>
              <Text style={[styles.metricValue, { color: '#FF3399' }]}>-12ms</Text>
            </View>
          </View>
        </ScrollView>

        <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
          <Text style={styles.closeBtnText}>CLOSE MANIFEST</Text>
        </TouchableOpacity>
      </NeuralBlur>
    </View>
  </Modal>
);

const KineticWaveform = ({ progress, color }) => {
  return (
    <View style={styles.waveformContainer}>
      {[...Array(20)].map((_, i) => {
        const height = useSharedValue(10);
        useEffect(() => {
          height.value = withRepeat(
            withTiming(10 + Math.random() * 40 * (progress + 0.2), { duration: 500 + Math.random() * 500 }),
            -1,
            true
          );
        }, [progress]);

        const animatedStyle = useAnimatedStyle(() => ({
          height: height.value,
          backgroundColor: color,
          opacity: 0.3 + (progress * 0.7)
        }));

        return <Animated.View key={i} style={[styles.waveBar, animatedStyle]} />;
      })}
    </View>
  );
};

const remapIcon = (name) => {
  const mapping = {
    'arrow-up-right-circle': 'arrow-top-right',
    'arrow-top-right-circle': 'arrow-top-right',
    'clover-evolution': 'molecule',
  };
  return mapping[name] || name;
};

const FeatureCard = ({ title, subtitle, icon, color, note, onPress }) => (
  <TouchableOpacity style={styles.featureCard} onPress={() => onPress({ title, subtitle, note, color, icon: remapIcon(icon) })}>
    <NeuralBlur intensity={25} tint="dark" style={styles.featureBlur}>
      <LinearGradient colors={[color + '22', 'transparent']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
      <View style={[styles.iconBox, { backgroundColor: color + '33' }]}>
        <MaterialCommunityIcons name={remapIcon(icon) || "auto-fix"} size={24} color={color} />
      </View>
      <View style={styles.featureText}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureSubtitle} numberOfLines={1}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.2)" />
    </NeuralBlur>
  </TouchableOpacity>
);

const SoftwareUpdateScreen = ({ navigation }) => {
  const { vibe, setVibeColor } = useTheme();
  const { profile, sessionVersion, targetBranch, setTargetBranch, previousSessionVersion, rollbackSession, setSkipUpdate, updateProfile } = useAuthStore();
  const { config, toggleFlag } = useNeuralStore();
  const [isVerifying, setIsVerifying] = useState(false);
  const [selectedFeature, setSelectedFeature] = useState(null);
  const [menuVisible, setMenuVisible] = useState(false);
  const [showAudit, setShowAudit] = useState(false);
  const [integrity, setIntegrity] = useState(85);
  const [nodesCount, setNodesCount] = useState(128);
  const [sentientLog, setSentientLog] = useState('Initiating neural handshake...');
  const [isManifestOpen, setIsManifestOpen] = useState(false);

  const [showToast, setShowToast] = useState(false);
  const [manualCheckTriggered, setManualCheckTriggered] = useState(false);
  const toastY = useSharedValue(-100);

  useEffect(() => {
    if (showToast) {
      toastY.value = withSpring(0, { damping: 15 });
      const timer = setTimeout(() => {
        toastY.value = withTiming(-100, { duration: 300 });
        setShowToast(false);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [showToast]);

  const toastStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: toastY.value }],
    opacity: interpolate(toastY.value, [-100, 0], [0, 1]),
  }));

  useEffect(() => {
    if (manualCheckTriggered && !isManifestLoading) {
      setManualCheckTriggered(false);
      if (!updateAvailable && isComplete && !fetchError) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setShowToast(true);
      }
    }
  }, [isManifestLoading, manualCheckTriggered, updateAvailable, isComplete, fetchError]);

  const portalScale = useSharedValue(0);
  const portalOpacity = useSharedValue(0);
  const flashOpacity = useSharedValue(0);
  const liquidFill = useSharedValue(0);

  // Background Ambient Nebula Animations
  const nebula1X = useSharedValue(0);
  const nebula1Y = useSharedValue(0);
  const nebula1Scale = useSharedValue(1);

  const nebula2X = useSharedValue(0);
  const nebula2Y = useSharedValue(0);
  const nebula2Scale = useSharedValue(1);

  const nebula3X = useSharedValue(0);
  const nebula3Y = useSharedValue(0);
  const nebula3Scale = useSharedValue(1);

  useEffect(() => {
    // Speed up and scale up nebulas when update check is active
    const durationMultiplier = isManifestLoading ? 0.35 : 1.0;
    const rangeMultiplier = isManifestLoading ? 1.6 : 1.0;

    // Nebula 1 (Cyan) - Top Left
    nebula1X.value = withRepeat(
      withSequence(
        withTiming(-35 * rangeMultiplier, { duration: 7000 * durationMultiplier, easing: Easing.inOut(Easing.ease) }),
        withTiming(35 * rangeMultiplier, { duration: 9000 * durationMultiplier, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 6000 * durationMultiplier, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    nebula1Y.value = withRepeat(
      withSequence(
        withTiming(45 * rangeMultiplier, { duration: 8000 * durationMultiplier, easing: Easing.inOut(Easing.ease) }),
        withTiming(-25 * rangeMultiplier, { duration: 7000 * durationMultiplier, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 7000 * durationMultiplier, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    nebula1Scale.value = withRepeat(
      withSequence(
        withTiming(1.2, { duration: 5500 * durationMultiplier, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.85, { duration: 5500 * durationMultiplier, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    // Nebula 2 (Magenta) - Bottom Right
    nebula2X.value = withRepeat(
      withSequence(
        withTiming(35 * rangeMultiplier, { duration: 9000 * durationMultiplier, easing: Easing.inOut(Easing.ease) }),
        withTiming(-35 * rangeMultiplier, { duration: 8000 * durationMultiplier, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 7000 * durationMultiplier, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    nebula2Y.value = withRepeat(
      withSequence(
        withTiming(-45 * rangeMultiplier, { duration: 7000 * durationMultiplier, easing: Easing.inOut(Easing.ease) }),
        withTiming(25 * rangeMultiplier, { duration: 9000 * durationMultiplier, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 6000 * durationMultiplier, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    nebula2Scale.value = withRepeat(
      withSequence(
        withTiming(0.85, { duration: 6500 * durationMultiplier, easing: Easing.inOut(Easing.ease) }),
        withTiming(1.25, { duration: 6500 * durationMultiplier, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    // Nebula 3 (Purple) - Center
    nebula3X.value = withRepeat(
      withSequence(
        withTiming(-25 * rangeMultiplier, { duration: 10000 * durationMultiplier, easing: Easing.inOut(Easing.ease) }),
        withTiming(25 * rangeMultiplier, { duration: 10000 * durationMultiplier, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 8000 * durationMultiplier, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    nebula3Y.value = withRepeat(
      withSequence(
        withTiming(-25 * rangeMultiplier, { duration: 9000 * durationMultiplier, easing: Easing.inOut(Easing.ease) }),
        withTiming(45 * rangeMultiplier, { duration: 8000 * durationMultiplier, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 9000 * durationMultiplier, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    nebula3Scale.value = withRepeat(
      withSequence(
        withTiming(1.3, { duration: 7500 * durationMultiplier, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.8, { duration: 7500 * durationMultiplier, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [isManifestLoading]);

  const nebula1Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: nebula1X.value },
      { translateY: nebula1Y.value },
      { scale: nebula1Scale.value }
    ]
  }));

  const nebula2Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: nebula2X.value },
      { translateY: nebula2Y.value },
      { scale: nebula2Scale.value }
    ]
  }));

  const nebula3Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: nebula3X.value },
      { translateY: nebula3Y.value },
      { scale: nebula3Scale.value }
    ]
  }));

  const launchingRef = useRef(false);
  const updateCompletedRef = useRef(false);
  const autoAttemptedRef = useRef(false);


  const {
    latestUpdate, isManifestLoading, isUpdating, isComplete, progress, updateStage,
    fetchLatestUpdate, handleUpdate, updateAvailable, fetchError, remoteFeatures,
    mustUpdate
  } = useQuantumSync(profile);
  const neuralCapabilities = useMemo(
    () => getNeuralCapabilities(latestUpdate?.version || CURRENT_VERSION),
    [latestUpdate?.version]
  );
  const { showEffects } = usePerformance();

  const handleManualUpdate = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    handleUpdate();
  };

  const crescendoPlayer = useAudioPlayer(SUCCESS_CRESCENDO_URL);
  const scanningPlayer = useAudioPlayer(SCANNING_HUM_URL);
  const lockPlayer = useAudioPlayer(DATA_LOCK_URL);

  useEffect(() => {
    // Feature 5: Startup Silence Guard
    const safePause = (player) => {
      try {
        if (player && typeof player.pause === 'function') {
          player.pause();
        }
      } catch (e) { }
    };

    safePause(crescendoPlayer);
    safePause(scanningPlayer);
    safePause(lockPlayer);

    return () => {
      safePause(crescendoPlayer);
      safePause(scanningPlayer);
      safePause(lockPlayer);
    };
  }, [crescendoPlayer, scanningPlayer, lockPlayer]);

  const orbScale = useSharedValue(1);
  const orbRotation = useSharedValue(0);
  const syncSpin = useSharedValue(0);
  const scanY = useSharedValue(-100);

  const moodColors = useMemo(() => [vibe.secondary, vibe.primary], [vibe]);

  useEffect(() => {
    scanY.value = withRepeat(withTiming(100, { duration: 3000 }), -1, true);

    // Scanning sound loop with safety checks
    try {
      if ((isManifestLoading || updateStage?.includes('NEURAL')) && scanningPlayer && typeof scanningPlayer.play === 'function') {
        scanningPlayer.play();
        scanningPlayer.loop = true;
      } else if (scanningPlayer && typeof scanningPlayer.pause === 'function') {
        scanningPlayer.pause();
      }
    } catch (e) {
      console.warn('[SoftwareUpdate] Scanning audio sync failed:', e.message);
    }

    return () => {
      try {
        if (scanningPlayer && typeof scanningPlayer.pause === 'function') {
          scanningPlayer.pause();
        }
      } catch (e) { /* silent cleanup */ }
    };
  }, [isManifestLoading, updateStage, scanningPlayer]);

  useEffect(() => {
    if (isUpdating) {
      liquidFill.value = withTiming(progress, { duration: 500 });
      // Tactile heartbeat
      if (Math.floor(progress * 10) > Math.floor((liquidFill.value) * 10)) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      // Integrity climbing
      setIntegrity(85 + Math.floor(progress * 15));
      setNodesCount(128 + Math.floor(Math.random() * 50));

      // Sentient Narration
      if (progress > 0.1 && progress < 0.2) setSentientLog('Purifying monetization schemas...');
      if (progress > 0.3 && progress < 0.4) setSentientLog('Provisioning creator virtual debit cards...');
      if (progress > 0.5 && progress < 0.6) setSentientLog('Synchronizing active-mode cashout ledgers...');
      if (progress > 0.7 && progress < 0.8) setSentientLog('Enforcing 30-day node capability locks...');
      if (progress > 0.9 && progress < 1.0) setSentientLog('Manifesting Earth Zoom cinematic entry...');
    }
  }, [progress, isUpdating]);

  useEffect(() => {
    if (isComplete && !isUpdating) {
      liquidFill.value = withTiming(1, { duration: 1000 });
      try {
        if (!updateCompletedRef.current && lockPlayer && typeof lockPlayer.play === 'function') {
          lockPlayer.play();
        }
      } catch (err) { }
    }
  }, [isComplete, isUpdating, lockPlayer]);

  useEffect(() => {
    if (progress === 1 && !isComplete && isUpdating) {
      setIsVerifying(true);
      setTimeout(() => {
        setIsVerifying(false);
        updateCompletedRef.current = true;
      }, 2500);
    }
  }, [progress, isComplete, isUpdating]);

  useEffect(() => {
    if (updateAvailable && !isUpdating && !isComplete && !fetchError) {
      // Transition Flash: Dimensional shift when update is manifested
      flashOpacity.value = withSequence(
        withTiming(0.4, { duration: 150 }),
        withTiming(0, { duration: 400 })
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
  }, [updateAvailable, isUpdating, isComplete, fetchError]);

  useEffect(() => {
    if (isManifestLoading || isUpdating || isVerifying) {
      syncSpin.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1, false);
      orbScale.value = withRepeat(withTiming(1.1, { duration: 2000 }), -1, true);
      orbRotation.value = withRepeat(withTiming(1, { duration: 10000, easing: Easing.linear }), -1, false);
    } else {
      syncSpin.value = withTiming(0, { duration: 300 });
      orbScale.value = withTiming(1, { duration: 500 });
    }
  }, [isManifestLoading, isUpdating, isVerifying]);

  useEffect(() => {
    if (!isManifestLoading && !isUpdating && !isVerifying) {
      if (updateAvailable && !isComplete && !fetchError && profile?.auto_update_enabled !== false && !autoAttemptedRef.current) {
        autoAttemptedRef.current = true;
        onPrimaryPress();
      }

      if (isComplete && updateCompletedRef.current && !launchingRef.current && profile?.auto_update_enabled !== false) {
        handleLaunch();
      }
    }

    if (!updateAvailable && !isComplete) {
      autoAttemptedRef.current = false;
    }
  }, [updateAvailable, isComplete, fetchError, profile?.auto_update_enabled, isManifestLoading, isUpdating, isVerifying]);

  const showUpdateAction = updateAvailable || isComplete;

  const handleLaunch = async () => {
    if (!showUpdateAction || launchingRef.current) return;
    launchingRef.current = true;

    flashOpacity.value = withSequence(
      withTiming(0.8, { duration: 100 }),
      withTiming(0, { duration: 800 })
    );
    portalScale.value = withTiming(25, { duration: 1600, easing: Easing.in(Easing.exp) });
    portalOpacity.value = withTiming(1, { duration: 800 });

    try {
      if (crescendoPlayer && typeof crescendoPlayer.play === 'function') {
        crescendoPlayer.play();
      }
    } catch (err) { }

    // Neural Handshake Sequence
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 200);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), 400);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 600);

    setTimeout(async () => {
      try {
        const Updates = require('expo-updates');
        if (isComplete && Updates?.reloadAsync && Platform.OS !== 'web') {
          await Updates.reloadAsync();
        } else {
          navigation.replace('MainTabs');
        }
      } catch (e) {
        navigation.replace('MainTabs');
      }
    }, 1600);
  };

  const syncStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${syncSpin.value * 360}deg` }]
  }));
  const orbStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: orbScale.value },
      { rotate: `${orbRotation.value * 360}deg` }
    ]
  }));
  const scanStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scanY.value }],
    opacity: isUpdating || isManifestLoading || updateStage?.includes('NEURAL') ? 1 : 0
  }));
  const portalStyle = useAnimatedStyle(() => ({
    transform: [{ scale: portalScale.value }],
    opacity: portalOpacity.value
  }));
  const flashStyle = useAnimatedStyle(() => ({
    opacity: flashOpacity.value
  }));

  const progressBarStyle = useAnimatedStyle(() => ({
    width: `${liquidFill.value * 100}%`,
    backgroundColor: vibe.primary
  }));

  const depthStyle = useAnimatedStyle(() => {
    if (!config.GRAPHICS?.ui_depth_3d) return {};
    return {
      transform: [
        { perspective: 1000 },
        { rotateY: withTiming(isManifestLoading || isUpdating ? '10deg' : '0deg', { duration: 1000 }) },
        { rotateX: withTiming(isManifestLoading || isUpdating ? '-5deg' : '0deg', { duration: 1000 }) }
      ]
    };
  });

  const realisticGlowStyle = useAnimatedStyle(() => {
    if (!config.GRAPHICS?.realistic_glow) return { opacity: 0 };
    return {
      opacity: withTiming(isManifestLoading || isUpdating ? 0.8 : 0.2, { duration: 1000 }),
      transform: [{ scale: withTiming(isManifestLoading || isUpdating ? 1.2 : 1, { duration: 1000 }) }]
    };
  });

  const getDisplayLabels = () => {
    if (isManifestLoading || updateStage?.includes('NEURAL')) return { top: 'SENTIENT AI AUDIT', main: 'NEURAL SCANNING...' };
    if (isUpdating) return { top: 'DIMENSION GATE', main: 'SYNCHRONIZING...' };
    if (isVerifying) return { top: 'DIMENSION GATE', main: 'VERIFYING...' };
    if (updateAvailable) return { top: 'NEXUS GATE', main: 'UPDATE AVAILABLE' };
    if (isComplete) return { top: 'NEURAL HANDSHAKE COMPLETE', main: 'v' + (latestUpdate?.version || CURRENT_VERSION) };
    return { top: 'NEURAL CORE', main: 'AWAITING INPUT' };
  };

  const renderAction = () => {
    if (fetchError) return 'RETRY HANDSHAKE';
    if (isManifestLoading) return 'CHECKING...';
    if (isUpdating) return 'DOWNLOADING...';
    if (isVerifying) return 'FINALIZING...';
    if (isComplete) return updateCompletedRef.current ? 'RESTART NOW' : 'UP TO DATE';
    if (updateAvailable) return 'UPDATE READY';
    return 'CHECK FOR UPDATES';
  };

  const onPrimaryPress = () => {
    if (isManifestLoading || (isUpdating && !isVerifying)) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Dimensional Transition Trigger
    flashOpacity.value = withSequence(
      withTiming(0.2, { duration: 50 }),
      withTiming(0, { duration: 200 })
    );

    if (fetchError) { 
      setManualCheckTriggered(true);
      fetchLatestUpdate(); 
      return; 
    }
    if (isComplete) { 
      if (updateCompletedRef.current) {
        handleLaunch(); 
      } else {
        setManualCheckTriggered(true);
        fetchLatestUpdate(); 
      }
      return; 
    }
    if (updateAvailable) {
      handleUpdate(); 
    } else {
      setManualCheckTriggered(true);
      fetchLatestUpdate();
    }
  };

  const handleBranchSelect = (branch) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    setTargetBranch(branch);
    setMenuVisible(false);
    setTimeout(() => {
      setManualCheckTriggered(true);
      fetchLatestUpdate();
    }, 300);
  };

  const handleRollback = () => {
    Alert.alert('EMERGENCY ROLLBACK', 'Restore previous stable session identity?', [
      { text: 'CANCEL', style: 'cancel' },
      {
        text: 'RESTORE', style: 'destructive', onPress: () => {
          rollbackSession();
          setMenuVisible(false);
        }
      }
    ]);
  };

  const { top: topLabel, main: mainLabel } = getDisplayLabels();

  const isBrainMode = isManifestLoading || updateStage?.includes('NEURAL');

  return (
    <View style={styles.root}>
      {showToast && (
        <Animated.View style={[styles.toastContainer, toastStyle]}>
          <NeuralBlur intensity={90} tint="dark" style={styles.toastBlur}>
            <LinearGradient
              colors={['#00CCFF', '#FF3399']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.toastIconBox}
            >
              <MaterialCommunityIcons name="check-decagram" size={18} color="#fff" />
            </LinearGradient>
            <View style={styles.toastTextContainer}>
              <Text style={styles.toastTitle}>DIMENSION PARITY</Text>
              <Text style={styles.toastMessage}>v{sessionVersion} is fully synchronized</Text>
            </View>
          </NeuralBlur>
        </Animated.View>
      )}
      <StatusBar barStyle="light-content" />
      {/* Deep Space Base Gradient */}
      <LinearGradient 
        colors={['#040816', '#090412', '#000']} 
        start={{x: 0, y: 0}} 
        end={{x: 1, y: 1}} 
        style={StyleSheet.absoluteFill} 
      />
      
      {/* Floating Prismatic Glowing Nebulas */}
      <Animated.View style={[styles.moodGlow, { backgroundColor: '#00CCFF', top: -height * 0.22, left: -width * 0.3, opacity: 0.24 }, nebula1Style]} pointerEvents="none" />
      <Animated.View style={[styles.moodGlow, { backgroundColor: '#FF3399', bottom: -height * 0.22, right: -width * 0.3, top: undefined, opacity: 0.24 }, nebula2Style]} pointerEvents="none" />
      <Animated.View style={[styles.moodGlow, { backgroundColor: '#7B2FFF', top: height * 0.3, left: width * 0.1, width: width * 0.8, height: width * 0.8, opacity: 0.1 }, nebula3Style]} pointerEvents="none" />

      {showEffects && particles.map(p => <Particle key={p.id} config={p} />)}

      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                setSkipUpdate(true);
              }
            }}
            style={styles.headerBtn}
          >
            <NeuralBlur intensity={20} tint="light" style={styles.miniBlur}>
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </NeuralBlur>
          </TouchableOpacity>
          <View style={styles.headerTitle}>
            <Text style={styles.headerSubtitle}>{topLabel}</Text>
            <Text style={styles.headerText}>{mainLabel}</Text>
          </View>
          <TouchableOpacity onPress={() => setMenuVisible(true)} style={styles.headerBtn}>
            <NeuralBlur intensity={20} tint="light" style={styles.miniBlur}>
              <MaterialCommunityIcons name="dots-vertical" size={24} color="#fff" />
            </NeuralBlur>
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
          <View style={styles.heroContainer}>
            {/* Holographic Frame */}
            <Animated.View style={[styles.holographicFrame, depthStyle]}>
              <NeuralBlur intensity={10} tint="dark" style={styles.frameInner}>
                {/* Realistic Glow Overlay */}
                {config.GRAPHICS?.realistic_glow_enabled && (
                  <Animated.View
                    style={[
                      styles.portalGlowOverlay,
                      realisticGlowStyle,
                      { shadowColor: vibe.primary }
                    ]}
                    pointerEvents="none"
                  />
                )}
                {/* Background Planet */}
                <Image source={PLANET_ASSET} style={styles.planetImage} resizeMode="contain" />

                {/* Rotating Rings */}
                <Animated.View style={[styles.ringContainer, orbStyle]}>
                  <View style={[styles.ring, { borderColor: moodColors[1] + '44' }]} />
                  <View style={[styles.ring, { width: 180, height: 180, borderColor: moodColors[0] + '44', transform: [{ rotateZ: '45deg' }] }]} />
                </Animated.View>

                {/* Central Portal */}
                <View style={styles.portalCenter}>
                  <Animated.View style={syncStyle}>
                    <MaterialCommunityIcons name={isBrainMode ? "brain" : "molecule"} size={60} color="#fff" style={styles.syncShadow} />
                  </Animated.View>
                  <Animated.View style={[styles.scanLine, { backgroundColor: isBrainMode ? '#FF3399' : moodColors[1] }, scanStyle]} />
                </View>
              </NeuralBlur>

              {/* Vertical Data Lines */}
              <View style={styles.dataLines}>
                {[1, 2, 3].map(i => <View key={i} style={[styles.dataLine, { left: i * 30, opacity: 0.2 + (i * 0.1) }]} />)}
                {[1, 2, 3].map(i => <View key={i} style={[styles.dataLine, { right: i * 30, opacity: 0.2 + (i * 0.1) }]} />)}
              </View>
            </Animated.View>

            {/* State Badge for Version */}
            {updateAvailable && (
              <View style={styles.versionBadgeContainer}>
                <NeuralBlur intensity={30} tint="light" style={styles.versionBadge}>
                  <MaterialCommunityIcons name="identifier" size={14} color="#fff" />
                  <Text style={styles.versionBadgeText}>{latestUpdate?.version}</Text>
                </NeuralBlur>
              </View>
            )}
          </View>

          {/* Action Section */}
          <View style={styles.actionSection}>
            {isUpdating ? (
              <View style={styles.updateProgressSection}>
                <Text style={styles.technicalStatusText}>{sentientLog}</Text>

                <KineticWaveform progress={progress} color={moodColors[1]} />

                <View style={styles.technicalProgressBarContainer}>
                  <View style={styles.technicalProgressBarBg}>
                    <Animated.View style={[styles.technicalProgressBarFill, progressBarStyle]} />
                  </View>
                  <Text style={styles.progressPercentageText}>{Math.round(progress * 100)}%</Text>
                </View>

                {/* Technical Micro-Logs */}
                <View style={styles.technicalLogs}>
                  <View style={styles.logRow}>
                    <Text style={styles.logLabel}>Neural Stabilization</Text>
                    <Text style={styles.logValue}>{Math.floor(progress * 100)}%</Text>
                  </View>
                  <View style={styles.logRow}>
                    <Text style={styles.logLabel}>Quantum Optimization</Text>
                    <Text style={styles.logValue}>{Math.floor(progress * 98)}%</Text>
                  </View>
                  <View style={styles.logRow}>
                    <Text style={styles.logLabel}>Core Integrity</Text>
                    <Text style={styles.logValue}>{Math.floor(progress * 95)}%</Text>
                  </View>
                </View>

                <TouchableOpacity onPress={onPrimaryPress} style={styles.cancelBtn}>
                  <Text style={styles.cancelBtnText}>CANCEL UPDATE</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.idleActionSection}>
                <TouchableOpacity 
                  onPress={onPrimaryPress} 
                  activeOpacity={0.8} 
                  style={[
                    styles.mainCommandBar, 
                    isComplete && { borderColor: '#FF3399', borderWidth: 1.5 }
                  ]}
                >
                  <LinearGradient 
                    colors={isComplete ? ['#00CCFF', '#FF3399'] : ['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.03)']} 
                    style={StyleSheet.absoluteFill} 
                    start={{x: 0, y: 0}}
                    end={{x: 1, y: 0}}
                  />
                  <View style={styles.commandContent}>
                    <MaterialCommunityIcons name={isComplete ? "check-decagram" : "update"} size={20} color="#fff" />
                    <Text style={styles.commandText}>{renderAction()}</Text>
                  </View>
                </TouchableOpacity>

                <Text style={styles.versionFooter}>
                  {isComplete ? `Neural Bundle Manifest · v${sessionVersion}` : `Dimension baseline · v${CURRENT_VERSION}`}
                </Text>
              </View>
            )}
          </View>

          {/* Enhancement List (Only if not updating or if complete) */}
          {!isUpdating && (
            <View style={styles.featuresList}>
              <Text style={styles.sectionHeader}>{`SYSTEM ENHANCEMENTS (v${SOFTWARE_VERSION.version})`}</Text>
              {(remoteFeatures && remoteFeatures.length > 0 ? remoteFeatures : [
                {
                  title: 'Unified Monetization Hub',
                  desc: 'Consolidated wallet cash and TwinCredit balances.',
                  note: 'Combines multiple financial streams into a single asset dashboard, featuring side-by-side ledgers and real-time network transaction sweeps.',
                  icon: 'wallet'
                },
                {
                  title: 'Virtual Creator Cards',
                  desc: 'Auto-provisioned cyber-debit card credentials.',
                  note: 'Wires dynamic DB triggers to auto-issue cards for creators with security reveals, freeze states, and virtual Apple Wallet provisioning.',
                  icon: 'credit-card'
                },
                {
                  title: 'Immersive Earth Boot Cinematic',
                  desc: 'High-fidelity cinematic zoom intro sequence.',
                  note: 'Plays progressive orbital animations, theme glows, tactile haptic handshakes, and smart returning-user direct bypass logic.',
                  icon: 'earth'
                },
                {
                  title: 'Custom Swap Calculator',
                  desc: 'Interactive TC-to-USD conversion presets.',
                  note: 'Integrated real-time valuation inputs with 50% and MAX sliders, matching local currency rates with double-entry ledger audits.',
                  icon: 'calculator'
                },
                {
                  title: 'Dynamic Gifting Sync',
                  desc: 'Multi-mode community rewards sync and premium overlays.',
                  note: 'Recipients automatically get gifts credited directly to their active mode balance, paired with a gorgeous glassmorphic sending animation.',
                  icon: 'gift'
                },
                {
                  title: 'Node Capability Lock',
                  desc: 'Secure 30-day mode select cooldown gate.',
                  note: 'Locks node switches for 30 days to avoid manifestation drift and coordinate desync.',
                  icon: 'lock'
                }
              ]).map((f, index) => (
                <FeatureCard
                  key={index}
                  title={f.title || 'Improvement'}
                  subtitle={f.desc || 'Synchronizing...'}
                  note={f.note || 'Stability update.'}
                  icon={f.icon}
                  color={index % 4 === 0 ? '#00CCFF' : index % 4 === 1 ? '#FF3399' : index % 4 === 2 ? '#7B2FFF' : '#00FF99'}
                  onPress={setSelectedFeature}
                />
              ))}
              {selectedFeature && (
                <HolographicManifest
                  feature={selectedFeature}
                  visible={!!selectedFeature}
                  onClose={() => setSelectedFeature(null)}
                  colors={moodColors}
                />
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>

      <Modal visible={menuVisible} transparent animationType="slide">
        <TouchableOpacity style={styles.menuOverlay} activeOpacity={1} onPress={() => setMenuVisible(false)}>
          <NeuralBlur intensity={80} tint="dark" style={styles.menuContent}>
            <TouchableOpacity style={styles.menuItem} onPress={() => updateProfile({ auto_update_enabled: !profile?.auto_update_enabled })}>
              <View style={styles.menuItemLeft}>
                <MaterialCommunityIcons name={profile?.auto_update_enabled !== false ? "sync" : "sync-off"} size={22} color={profile?.auto_update_enabled !== false ? vibe.primary : "rgba(255,255,255,0.4)"} />
                <Text style={styles.menuItemText}>AUTO UPDATE</Text>
              </View>
              <View style={[styles.toggleTrack, { backgroundColor: profile?.auto_update_enabled !== false ? vibe.primary + '44' : 'rgba(255,255,255,0.1)' }]}>
                <View style={[styles.toggleThumb, { marginLeft: profile?.auto_update_enabled !== false ? 20 : 2, backgroundColor: profile?.auto_update_enabled !== false ? vibe.primary : 'rgba(255,255,255,0.4)' }]} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuItem} onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              toggleFlag('sentient_UI_beta');
            }}>
              <View style={styles.menuItemLeft}>
                <MaterialCommunityIcons name={config?.EXPERIMENTAL_FLAGS?.sentient_UI_beta ? "flask" : "flask-outline"} size={22} color={config?.EXPERIMENTAL_FLAGS?.sentient_UI_beta ? vibe.primary : "rgba(255,255,255,0.4)"} />
                <Text style={styles.menuItemText}>BETA TESTING</Text>
              </View>
              <View style={[styles.toggleTrack, { backgroundColor: config?.EXPERIMENTAL_FLAGS?.sentient_UI_beta ? vibe.primary + '44' : 'rgba(255,255,255,0.1)' }]}>
                <View style={[styles.toggleThumb, { marginLeft: config?.EXPERIMENTAL_FLAGS?.sentient_UI_beta ? 20 : 2, backgroundColor: config?.EXPERIMENTAL_FLAGS?.sentient_UI_beta ? vibe.primary : 'rgba(255,255,255,0.4)' }]} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuItem} onPress={() => setShowAudit(!showAudit)}>
              <View style={styles.menuItemLeft}><MaterialCommunityIcons name="database-eye-outline" size={22} color="#fff" /><Text style={styles.menuItemText}>MANIFEST AUDIT</Text></View>
              <Ionicons name={showAudit ? "eye-off-outline" : "eye-outline"} size={20} color="rgba(255,255,255,0.4)" />
            </TouchableOpacity>

            {showAudit && (
              <>
                <View style={styles.branchRow}>
                  {['production', 'staging', 'development'].map((branch) => {
                    const isActive = targetBranch === branch;
                    return (
                      <TouchableOpacity
                        key={branch}
                        style={[
                          styles.branchBtn,
                          isActive && { borderColor: vibe.primary, backgroundColor: vibe.primary + '15' }
                        ]}
                        onPress={() => handleBranchSelect(branch)}
                      >
                        <Text style={[
                          styles.branchBtnText,
                          isActive && { color: vibe.primary }
                        ]}>
                          {branch.toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.auditLog}>
                  <Text style={styles.auditLogText}>BRANCH: {(targetBranch || '').toUpperCase()}</Text>
                  <Text style={styles.auditLogText}>CLIENT: v{SOFTWARE_VERSION.version}</Text>
                  <Text style={styles.auditLogText}>SESSION: v{sessionVersion}</Text>
                  <Text style={styles.auditLogText}>STATUS: {integrity}% INTEGRITY</Text>
                  <Text style={styles.auditLogText}>NEURAL: v{neuralCapabilities.version} · {neuralCapabilities.graphicsTier?.toUpperCase()}</Text>
                  <Text style={styles.auditLogText}>SPATIAL: {neuralCapabilities.spatialUi ? 'ON' : 'OFF'} · SPECTRAL: {neuralCapabilities.spectralEngine ? 'ON' : 'OFF'}</Text>
                </View>
              </>
            )}

            {previousSessionVersion && (
              <TouchableOpacity style={styles.menuItem} onPress={handleRollback}>
                <View style={styles.menuItemLeft}><MaterialCommunityIcons name="history" size={22} color="#FF3B30" /><Text style={[styles.menuItemText, { color: '#FF3B30' }]}>ROLLBACK TO v{previousSessionVersion}</Text></View>
              </TouchableOpacity>
            )}

            <View style={styles.menuDivider} />
            <TouchableOpacity style={styles.menuItem} onPress={() => setMenuVisible(false)}><Text style={[styles.menuItemText, { color: 'rgba(255,255,255,0.4)' }]}>DISMISS</Text></TouchableOpacity>
          </NeuralBlur>
        </TouchableOpacity>
      </Modal>

      <Animated.View style={[styles.portalAura, portalStyle]} />
      <Animated.View style={[styles.dimensionalFlash, flashStyle]} />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  moodGlow: { position: 'absolute', width: width * 1.2, height: width * 1.2, borderRadius: width * 0.6, opacity: 0.15 },
  header: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 10, height: 80, alignItems: 'center', zIndex: 20 },
  headerTitle: { alignItems: 'center' },
  headerSubtitle: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 3, textTransform: 'uppercase' },
  headerText: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 1, marginTop: 4, textTransform: 'uppercase' },
  headerBtn: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden' },
  miniBlur: { flex: 1, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },

  heroContainer: { height: 420, justifyContent: 'center', alignItems: 'center', zIndex: 10 },
  holographicFrame: { width: 300, height: 300, justifyContent: 'center', alignItems: 'center' },
  frameInner: { width: 280, height: 280, borderRadius: 140, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  planetImage: { width: 260, height: 260, position: 'absolute', opacity: 0.8 },
  ringContainer: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
  ring: { position: 'absolute', width: 220, height: 220, borderRadius: 110, borderWidth: 2, borderStyle: 'dashed' },
  portalCenter: { justifyContent: 'center', alignItems: 'center' },
  syncShadow: { textShadowColor: 'rgba(0,240,255,0.8)', textShadowRadius: 20 },
  scanLine: { position: 'absolute', width: 300, height: 2, shadowColor: '#fff', shadowRadius: 10, shadowOpacity: 1, zIndex: 10 },

  dataLines: { ...StyleSheet.absoluteFillObject, pointerEvents: 'none' },
  dataLine: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(255,255,255,0.1)' },

  versionBadgeContainer: { position: 'absolute', bottom: 40 },
  versionBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, gap: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  versionBadgeText: { color: '#fff', fontSize: 12, fontWeight: '900' },

  actionSection: { paddingHorizontal: 25, marginTop: 20 },
  idleActionSection: { alignItems: 'center' },
  mainCommandBar: { width: '100%', height: 60, borderRadius: 30, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', justifyContent: 'center' },
  commandContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  commandText: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2, textTransform: 'uppercase' },
  versionFooter: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '700', marginTop: 15, letterSpacing: 0.5 },

  updateProgressSection: { width: '100%' },
  technicalStatusText: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontWeight: '800', marginBottom: 10, letterSpacing: 1, textTransform: 'uppercase' },
  technicalProgressBarContainer: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  technicalProgressBarBg: { flex: 1, height: 6, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 3, overflow: 'hidden' },
  technicalProgressBarFill: { height: '100%', borderRadius: 3 },
  progressPercentageText: { color: '#fff', fontSize: 12, fontWeight: '900', width: 40 },

  technicalLogs: { marginTop: 25, gap: 8, padding: 15, backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  logRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  logValue: { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '900' },

  cancelBtn: { marginTop: 20, alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 20, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  cancelBtnText: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 1 },

  featuresList: { paddingHorizontal: 25, marginTop: 40, gap: 16 },
  sectionHeader: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 10 },
  featureCard: { borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  featureBlur: { flexDirection: 'row', alignItems: 'center', padding: 20, gap: 18 },
  iconBox: { width: 48, height: 48, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  featureText: { flex: 1 },
  featureTitle: { color: '#fff', fontSize: 16, fontWeight: '800', letterSpacing: 0.5 },
  featureSubtitle: { color: 'rgba(255,255,255,0.5)', fontSize: 13, fontWeight: '600', marginTop: 4 },

  portalAura: { position: 'absolute', top: height / 2 - 50, left: width / 2 - 50, width: 100, height: 100, borderRadius: 50, backgroundColor: '#fff', zIndex: 100 },
  dimensionalFlash: { ...StyleSheet.absoluteFillObject, backgroundColor: '#fff', zIndex: 101, pointerEvents: 'none' },
  portalGlowOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 140,
    backgroundColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 50,
    zIndex: 5,
  },
  menuOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  menuContent: { padding: 30, borderTopLeftRadius: 40, borderTopRightRadius: 40, borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  menuHeader: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '900', letterSpacing: 3, marginBottom: 25 },
  branchRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  branchBtn: { flex: 1, paddingVertical: 12, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', alignItems: 'center' },
  branchBtnText: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  menuItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 18 },
  menuItemLeft: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  menuItemText: { color: '#fff', fontSize: 15, fontWeight: '700', letterSpacing: 0.5 },
  menuDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.1)', marginVertical: 10 },
  auditLog: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16, padding: 15, marginTop: 10, gap: 5 },
  auditLogText: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  toggleTrack: { width: 44, height: 24, borderRadius: 12, justifyContent: 'center' },
  toggleThumb: { width: 20, height: 20, borderRadius: 10 },
  waveformContainer: {
    flexDirection: 'row',
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginBottom: 20,
  },
  waveBar: {
    width: 3,
    borderRadius: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  holographicCard: {
    width: '100%',
    borderRadius: 32,
    padding: 30,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
    alignItems: 'center',
  },
  modalIconBox: {
    width: 80,
    height: 80,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 3,
    marginBottom: 8,
  },
  modalSubtitle: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 30,
  },
  modalScroll: {
    width: '100%',
    maxHeight: 300,
  },
  codeBlock: {
    backgroundColor: '#000',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 24,
  },
  codeHeader: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 12,
  },
  codeText: {
    color: '#00FF99',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 12,
    lineHeight: 18,
  },
  impactMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 20,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 30,
  },
  metricItem: {
    alignItems: 'center',
  },
  metricLabel: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '900',
  },
  metricDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  closeBtn: {
    width: '100%',
    height: 54,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  closeBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
  },
  toastContainer: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 60 : 40,
    left: 20,
    right: 20,
    zIndex: 9999,
  },
  toastBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  toastIconBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  toastTextContainer: {
    flex: 1,
  },
  toastTitle: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  toastMessage: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
});

export default SoftwareUpdateScreen;
