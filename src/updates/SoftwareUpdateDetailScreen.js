import React, { useEffect, useMemo } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Dimensions, 
  StatusBar,
  Platform,
  Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { 
  useSharedValue, 
  withTiming, 
  useAnimatedStyle, 
  Easing,
  FadeInDown,
  FadeInUp,
  withRepeat,
  withDelay,
  withSequence,
  useAnimatedScrollHandler,
  interpolate
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { NeuralBlur } from '../components/NeuralBlur';
import { MaterialCommunityIcons, Feather, Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../hooks/useTheme';
import { SOFTWARE_VERSION } from '../config/softwareVersion';

const { width, height } = Dimensions.get('window');
const PLANET_ASSET = require('../../assets/sci_fi_planet.png');

const PARTICLE_COUNT = 20;
const particles = Array.from({ length: PARTICLE_COUNT }).map((_, i) => ({
  id: i,
  size: Math.random() * 2 + 1,
  x: Math.random() * width,
  y: Math.random() * height,
  duration: Math.random() * 5000 + 3000,
  delay: Math.random() * 2000,
}));

const SoftwareUpdateDetailScreen = ({ route, navigation }) => {
  const { update } = route.params;
  const { vibe } = useTheme();

  const iconScale = useSharedValue(0.5);
  const scanY = useSharedValue(-20);
  const scrollY = useSharedValue(0);
  const flashOpacity = useSharedValue(0);

  useEffect(() => {
    // Dimensional Entrance Flash
    flashOpacity.value = withSequence(
      withTiming(0.4, { duration: 150 }),
      withTiming(0, { duration: 600 })
    );

    iconScale.value = withTiming(1, { duration: 800, easing: Easing.out(Easing.back(1.5)) });
    scanY.value = withRepeat(
      withTiming(height * 0.4, { duration: 4000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, []);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  const headerStyle = useAnimatedStyle(() => ({
    backgroundColor: `rgba(5, 8, 22, ${interpolate(scrollY.value, [0, 50], [0, 0.9])})`,
    borderBottomColor: `rgba(255,255,255,${interpolate(scrollY.value, [0, 50], [0, 0.1])})`,
    borderBottomWidth: 1
  }));

  const scanStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scanY.value }],
    opacity: interpolate(scanY.value, [0, 20, height * 0.38, height * 0.4], [0, 0.5, 0.5, 0])
  }));

  const flashStyle = useAnimatedStyle(() => ({ opacity: flashOpacity.value }));

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.goBack();
  };

  const handleAcknowledge = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    flashOpacity.value = withSequence(
      withTiming(0.3, { duration: 100 }),
      withTiming(0, { duration: 400 })
    );
    setTimeout(() => navigation.goBack(), 400);
  };

  const technicalLogs = [
    `HASH: ${Math.random().toString(16).substring(2, 12).toUpperCase()}`,
    `NODE: TW-MANIFEST-${update.version || SOFTWARE_VERSION.version}`,
    `STATUS: DEPLOYED_OPTIMAL`,
    `SECURITY: RSA-4096-ENCRYPTED`,
    `PARITY: SYNCHRONIZED`,
    `LATENCY: 8ms`,
    `AUTH: SIGNED_BY_CORE`
  ];

  const Particle = ({ config }) => {
    const opacity = useSharedValue(0);
    useEffect(() => {
      opacity.value = withDelay(config.delay, withRepeat(withTiming(0.4, { duration: config.duration / 2 }), -1, true));
    }, [config.delay, config.duration]);
    
    const animatedStyle = useAnimatedStyle(() => ({
      opacity: opacity.value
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

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#050816', '#000']} style={StyleSheet.absoluteFill} />
      {particles.map(p => <Particle key={p.id} config={p} />)}
      
      <Animated.View style={[styles.header, headerStyle]}>
        <SafeAreaView edges={['top']} style={styles.headerSafe}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <NeuralBlur intensity={20} tint="light" style={styles.iconCircle}>
              <Feather name="chevron-left" size={24} color="white" />
            </NeuralBlur>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>QUANTUM MANIFEST</Text>
          <View style={{ width: 44 }} />
        </SafeAreaView>
      </Animated.View>

      <Animated.ScrollView 
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false} 
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.heroSection}>
            <View style={styles.holographicFrame}>
                <Image source={PLANET_ASSET} style={styles.planetImage} resizeMode="contain" />
                <View style={styles.iconOverlay}>
                    <MaterialCommunityIcons name={update.icon || 'molecule'} size={60} color="#fff" style={styles.glowIcon} />
                </View>
            </View>
            <Animated.Text entering={FadeInDown.delay(200)} style={styles.versionTag}>REVISION v{update.version || SOFTWARE_VERSION.version}</Animated.Text>
            <Animated.Text entering={FadeInDown.delay(300)} style={styles.titleText}>{(update?.title || 'Unknown Update').toUpperCase()}</Animated.Text>
        </View>

        <Animated.View entering={FadeInDown.delay(400)} style={styles.manifestCard}>
            <NeuralBlur intensity={20} tint="dark" style={styles.manifestInner}>
                <View style={styles.sectionHeader}>
                    <MaterialCommunityIcons name="xml" size={16} color={vibe.primary} />
                    <Text style={styles.sectionLabel}>NEURAL SPECIFICATION</Text>
                </View>
                <Text style={styles.descriptionText}>{update.desc || update.description || 'No dimensional details available.'}</Text>
                
                <View style={styles.divider} />
                
                <View style={styles.logContainer}>
                    {technicalLogs.map((log, i) => (
                        <Text key={i} style={styles.logLine}>{`> ${log}`}</Text>
                    ))}
                    <Animated.View style={[styles.scanLine, scanStyle]} />
                </View>

                <View style={styles.statsGrid}>
                    <View style={styles.statItem}>
                        <Text style={styles.statLabel}>DEPLOYMENT</Text>
                        <Text style={styles.statValue}>STABLE</Text>
                    </View>
                    <View style={styles.statItem}>
                        <Text style={styles.statLabel}>PARITY</Text>
                        <Text style={[styles.statValue, { color: vibe.primary }]}>100%</Text>
                    </View>
                    <View style={styles.statItem}>
                        <Text style={styles.statLabel}>SECURITY</Text>
                        <Text style={styles.statValue}>ACTIVE</Text>
                    </View>
                </View>
            </NeuralBlur>
        </Animated.View>

        {update.release_notes?.features && (
            <Animated.View entering={FadeInDown.delay(500)} style={styles.featuresSection}>
                <Text style={styles.subHeader}>CORE ENHANCEMENTS</Text>
                <View style={styles.featureGrid}>
                    {update.release_notes.features.map((feature, i) => (
                        <NeuralBlur key={i} intensity={10} tint="dark" style={styles.featureMiniCard}>
                            <MaterialCommunityIcons name={feature.icon || 'zap'} size={20} color={vibe.primary} />
                            <Text style={styles.featureMiniTitle}>{feature.title.toUpperCase()}</Text>
                        </NeuralBlur>
                    ))}
                </View>
            </Animated.View>
        )}

        <TouchableOpacity 
            style={styles.actionBtn} 
            onPress={handleAcknowledge}
            activeOpacity={0.8}
        >
            <LinearGradient colors={[vibe.primary + '44', 'transparent']} style={StyleSheet.absoluteFill} start={{x: 0, y: 0}} end={{x: 1, y: 1}} />
            <Text style={[styles.actionBtnText, { color: vibe.primary }]}>ACKNOWLEDGE MANIFEST</Text>
            <Ionicons name="shield-checkmark-outline" size={20} color={vibe.primary} />
        </TouchableOpacity>

        <View style={styles.footer}>
            <MaterialCommunityIcons name="shield-check" size={16} color="rgba(255,255,255,0.2)" />
            <Text style={styles.footerText}>AUTHENTICATED QUANTUM HANDSHAKE</Text>
        </View>
      </Animated.ScrollView>

      <Animated.View style={[styles.dimensionalFlash, flashStyle]} pointerEvents="none" />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050816' },
  header: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 100 },
  headerSafe: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10 },
  backButton: { width: 44, height: 44 },
  iconCircle: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  headerTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 3 },
  scrollContent: { paddingHorizontal: 25, paddingTop: 100, paddingBottom: 60 },
  heroSection: { alignItems: 'center', marginBottom: 40 },
  holographicFrame: { width: 200, height: 200, justifyContent: 'center', alignItems: 'center' },
  planetImage: { width: 180, height: 180, position: 'absolute', opacity: 0.6 },
  iconOverlay: { width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  glowIcon: { textShadowColor: 'rgba(255,255,255,0.5)', textShadowRadius: 15 },
  versionTag: { color: 'rgba(255,255,255,0.3)', fontSize: 12, fontWeight: '900', letterSpacing: 2, marginBottom: 8 },
  titleText: { color: '#fff', fontSize: 32, fontWeight: '900', letterSpacing: 1, textAlign: 'center' },
  manifestCard: { marginBottom: 30, borderRadius: 32, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  manifestInner: { padding: 25 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15 },
  sectionLabel: { color: 'rgba(255,255,255,0.2)', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  descriptionText: { color: 'rgba(255,255,255,0.8)', fontSize: 16, lineHeight: 26, fontWeight: '500' },
  divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.05)', marginVertical: 20 },
  logContainer: { backgroundColor: 'rgba(0,0,0,0.3)', padding: 15, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  logLine: { color: 'rgba(0, 240, 255, 0.4)', fontSize: 10, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', lineHeight: 18, letterSpacing: 1 },
  scanLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(0, 240, 255, 0.3)', shadowColor: '#00F0FF', shadowRadius: 10, shadowOpacity: 1 },
  statsGrid: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 25 },
  statItem: { alignItems: 'center' },
  statLabel: { color: 'rgba(255,255,255,0.2)', fontSize: 8, fontWeight: '900', letterSpacing: 1, marginBottom: 4 },
  statValue: { color: '#fff', fontSize: 12, fontWeight: '800' },
  featuresSection: { marginBottom: 40 },
  subHeader: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 20 },
  featureGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  featureMiniCard: { width: (width - 62) / 2, padding: 20, borderRadius: 24, alignItems: 'center', gap: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', overflow: 'hidden' },
  featureMiniTitle: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 1, textAlign: 'center' },
  actionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 20, borderRadius: 25, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', overflow: 'hidden', marginBottom: 30 },
  actionBtnText: { fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, opacity: 0.5 },
  footerText: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '900', letterSpacing: 1.5 },
  dimensionalFlash: { ...StyleSheet.absoluteFillObject, backgroundColor: '#fff', zIndex: 1000 }
});

export default SoftwareUpdateDetailScreen;
