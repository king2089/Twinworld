import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ScrollView,
  Alert,
  Platform
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withRepeat, 
  withSequence,
  withSpring,
  interpolate,
} from 'react-native-reanimated';
import { useTheme } from '../hooks/useTheme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../utils/supabase';
import { useAuthStore } from '../store/useAuthStore';
import { sextantWorkerService } from '../services/sextantWorkerService';

const { width, height } = Dimensions.get('window');

/**
 * StageScreen - Quantum AI Forge [v3.0 - Spectral Edition]
 * 
 * High-fidelity 'Next-Gen AI Tools Coming Soon' dashboard.
 * Features glassmorphic inspect panels, haptic engine selectors, and holographic glows.
 */
export default function StageScreen({ navigation }) {
  const { vibe } = useTheme();
  const insets = useSafeAreaInsets();
  const user = useAuthStore(state => state?.user);
  const profile = useAuthStore(state => state?.profile);
  
  const [selectedModule, setSelectedModule] = useState('video');
  const [inspectCore, setInspectCore] = useState(false);
  const [accessRequested, setAccessRequested] = useState(false);
  const [queuePosition, setQueuePosition] = useState(null);
  const [telemetryTick, setTelemetryTick] = useState(0);
  const [followerCount, setFollowerCount] = useState(0);

  const isOwnerOrDev = 
    user?.id === '6c845bf5-cccf-4f3e-a155-8b8c60cab073' || 
    profile?.username?.toLowerCase() === 'kendall' || 
    profile?.username?.toLowerCase() === 'hoodtv';

  const pulseAnim = useSharedValue(1);
  const rotationAnim = useSharedValue(0);

  useEffect(() => {
    pulseAnim.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 1500 }),
        withTiming(1, { duration: 1500 })
      ),
      -1,
      true
    );

    rotationAnim.value = withRepeat(
      withTiming(360, { duration: 10000 }),
      -1,
      false
    );

    // Start background node listening
    sextantWorkerService.startListening();
    return () => {
      sextantWorkerService.stopListening();
    };
  }, []);

  // Sync access request status and follower count on mount
  useEffect(() => {
    if (!user?.id) return;

    // Owner / Developer ID Bypass Check
    if (isOwnerOrDev) {
      setAccessRequested(true);
      setQueuePosition('OWNER');
      // Fetch follower count anyway for telemetry/progress bar view
      const fetchFollowerCountOnly = async () => {
        try {
          const { count } = await supabase
            .from('follows')
            .select('*', { count: 'exact', head: true })
            .eq('following_id', user.id);
          setFollowerCount(count ?? 0);
        } catch (e) {
          console.log('[StageScreen] Follower check failed:', e);
        }
      };
      fetchFollowerCountOnly();
      return;
    }

    const checkAccess = async () => {
      try {
        // 1. Fetch stage VIP queue status
        const { data, error } = await supabase
          .from('stage_vip_access')
          .select('queue_position, status')
          .eq('user_id', user.id)
          .maybeSingle();

        if (error) throw error;
        if (data) {
          setAccessRequested(true);
          setQueuePosition(data.queue_position);
        }

        // 2. Fetch exact follower count for auto-tester criteria
        const { count, error: followError } = await supabase
          .from('follows')
          .select('*', { count: 'exact', head: true })
          .eq('following_id', user.id);

        if (followError) throw followError;
        setFollowerCount(count ?? 0);

      } catch (err) {
        console.log('[StageScreen] Access / Follows check failed:', err.message);
      }
    };

    checkAccess();
  }, [user?.id]);

  // Neural telemetry simulator tick
  useEffect(() => {
    const timer = setInterval(() => {
      setTelemetryTick(prev => (prev + 1) % 100);
    }, 1200);
    return () => clearInterval(timer);
  }, []);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: pulseAnim.value },
      { rotate: `${rotationAnim.value}deg` }
    ]
  }));

  const handleRequestAccess = async () => {
    if (accessRequested || !user?.id) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    
    try {
      const { data, error } = await supabase
        .from('stage_vip_access')
        .insert([{ user_id: user.id }])
        .select('queue_position')
        .single();

      if (error) throw error;

      setAccessRequested(true);
      if (data) {
        setQueuePosition(data.queue_position);
      }
      
      Alert.alert(
        'Spectral Sync Initiated',
        'Your VIP Neural core has been registered to the queue for Sextant V3 early release access.'
      );
    } catch (err) {
      Alert.alert('Sync Registration Failed', err.message);
    }
  };

  const handleModuleSelect = (id) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSelectedModule(id);
  };

  return (
    <View style={styles.container}>
      {/* ─── ATMOSPHERIC NEON BACKGROUND ─── */}
      <View style={styles.background}>
        <LinearGradient
          colors={['#030206', '#080812', '#020005']}
          style={StyleSheet.absoluteFill}
        />
        {/* Holographic Cyan Spotlight */}
        <LinearGradient
          colors={['rgba(0, 204, 255, 0.15)', 'transparent']}
          style={[styles.spotlight, { transform: [{ scaleX: 1.1 }, { translateY: -height * 0.15 }] }]}
          pointerEvents="none"
        />
        {/* Holographic Pink Side Aura */}
        <LinearGradient
          colors={['rgba(255, 51, 153, 0.1)', 'transparent']}
          style={[StyleSheet.absoluteFill, { top: height * 0.4, height: height * 0.6 }]}
          pointerEvents="none"
        />
      </View>

      {/* ─── TOP CAP NAVIGATION HUD ─── */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity 
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.goBack();
          }} 
          style={styles.closeBtn}
        >
          <BlurView intensity={20} tint="light" style={styles.hudBlurBtn}>
            <Ionicons name="chevron-back" size={20} color="#fff" />
          </BlurView>
        </TouchableOpacity>
        
        <View style={styles.titleContainer}>
          <Text style={styles.title}>QUANTUM STAGE</Text>
          <View style={styles.versionBadge}>
            <Text style={styles.versionText}>SEXTANT V3</Text>
          </View>
        </View>

        <TouchableOpacity 
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setInspectCore(!inspectCore);
          }} 
          style={styles.menuBtn}
        >
          <BlurView intensity={20} tint="light" style={[styles.hudBlurBtn, inspectCore && { borderColor: '#00CCFF', borderWidth: 1 }]}>
            <MaterialCommunityIcons name="cube-scan" size={20} color={inspectCore ? '#00CCFF' : '#fff'} />
          </BlurView>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]} showsVerticalScrollIndicator={false}>
        {/* ─── NEURAL ORB CONSOLE ─── */}
        <View style={styles.centerStage}>
          <View style={styles.orbWrapper}>
            <Animated.View style={[styles.manifestOrb, orbStyle]}>
              <LinearGradient
                colors={['#00CCFF', '#FF3399', '#7B2FFF']}
                style={StyleSheet.absoluteFill}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              />
              <View style={styles.orbInner}>
                <MaterialCommunityIcons name="integrated-circuit-chip" size={48} color="#00CCFF" />
              </View>
            </Animated.View>
            <View style={[styles.auraGlow, { shadowColor: '#FF3399' }]} />
            <View style={[styles.auraGlowOuter, { shadowColor: '#00CCFF' }]} />
          </View>

          <Text style={styles.manifestTitle}>NEXT GEN AI TOOLS</Text>
          <Text style={styles.manifestSubtitle}>SEXTANT ENGINE COMING SOON</Text>
          
          <View style={styles.statusRow}>
            <View style={styles.pulseIndicator} />
            <Text style={styles.statusText}>CALIBRATING NEURAL FREQUENCIES</Text>
          </View>
        </View>

        {/* ─── DYNAMIC CORE TELEMETRY INSPECTOR ─── */}
        {inspectCore && (
          <View style={styles.glassCardWrapper}>
            <BlurView intensity={25} tint="light" style={styles.glassCard}>
              <LinearGradient colors={['rgba(0, 204, 255, 0.15)', 'transparent']} style={StyleSheet.absoluteFill} />
              <View style={styles.cardHeader}>
                <MaterialCommunityIcons name="sine-wave" size={20} color="#00CCFF" />
                <Text style={styles.cardTitle}>CORE TELEMETRY INSPECT</Text>
              </View>
              <View style={styles.telemetryGrid}>
                <View style={styles.telemetryRow}>
                  <Text style={styles.telemetryLabel}>Dimensional Synapses</Text>
                  <Text style={styles.telemetryValue}>{(84.2 + (telemetryTick % 5) * 0.13).toFixed(2)} TF/s</Text>
                </View>
                <View style={styles.telemetryRow}>
                  <Text style={styles.telemetryLabel}>Spatial Latency</Text>
                  <Text style={styles.telemetryValue}>{12 + (telemetryTick % 3)} ms</Text>
                </View>
                <View style={styles.telemetryRow}>
                  <Text style={styles.telemetryLabel}>Engine Frequency</Text>
                  <Text style={styles.telemetryValue}>{(998.4 + telemetryTick * 0.15).toFixed(1)} MHz</Text>
                </View>
                <View style={styles.telemetryRow}>
                  <Text style={styles.telemetryLabel}>VIP Priority Queue</Text>
                  <Text style={[styles.telemetryValue, { color: '#FF3399' }]}>STAGE_GATE_2026</Text>
                </View>
              </View>
            </BlurView>
          </View>
        )}

        {/* ─── STAGE MODULE CHOOSER ─── */}
        <Text style={styles.sectionTitle}>PREVIEW SYSTEM MODULES</Text>
        <View style={styles.pillsRow}>
          {[
            { id: 'video', label: 'DREAMINA 3.0', icon: 'movie-filter-outline', color: '#00CCFF' },
            { id: 'audio', label: 'VOICE SYNC', icon: 'waveform', color: '#FF3399' },
            { id: 'avatar', label: 'AURA CLONER', icon: 'face-recognition', color: '#7B2FFF' }
          ].map(module => {
            const isSelected = selectedModule === module.id;
            return (
              <TouchableOpacity
                key={module.id}
                style={[styles.modulePill, isSelected && { borderColor: module.color, backgroundColor: module.color + '22' }]}
                onPress={() => handleModuleSelect(module.id)}
              >
                <MaterialCommunityIcons name={module.icon} size={18} color={isSelected ? module.color : 'rgba(255,255,255,0.3)'} />
                <Text style={[styles.pillLabel, { color: isSelected ? '#fff' : 'rgba(255,255,255,0.4)' }]}>{module.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ─── SELECTED SYSTEM BRIEFING CARD ─── */}
        <BlurView intensity={20} tint="light" style={styles.briefCard}>
          {selectedModule === 'video' && (
            <View style={styles.briefContent}>
              <View style={styles.briefIconBox}>
                <Ionicons name="videocam" size={28} color="#00CCFF" />
              </View>
              <Text style={styles.briefTitle}>Dreamina Video Synthesis 3.0</Text>
              <Text style={styles.briefDesc}>
                Render ultra high-resolution, cinema-grade social scenes directly inside your Twin World timeline. Merges character physics with contextual spatial environment maps.
              </Text>
            </View>
          )}

          {selectedModule === 'audio' && (
            <View style={styles.briefContent}>
              <View style={styles.briefIconBox}>
                <MaterialCommunityIcons name="waveform" size={28} color="#FF3399" />
              </View>
              <Text style={styles.briefTitle}>Neural Acoustic Voice Sync</Text>
              <Text style={styles.briefDesc}>
                Perfectly sync vocal tracks, ambient frequencies, and custom scores with your generated scenes. Dynamic reverb matching based on spatial grid coordinates.
              </Text>
            </View>
          )}

          {selectedModule === 'avatar' && (
            <View style={styles.briefContent}>
              <View style={styles.briefIconBox}>
                <MaterialCommunityIcons name="face-recognition" size={28} color="#7B2FFF" />
              </View>
              <Text style={styles.briefTitle}>Deep Aura Live Lipsync</Text>
              <Text style={styles.briefDesc}>
                Convert high-resolution facial meshes into custom fully-articulated digital avatars. Complete with high-fidelity micro-expressions and identity sync triggers.
              </Text>
            </View>
          )}
        </BlurView>

        {/* ─── TESTER REQUIREMENTS PANEL ─── */}
        <BlurView intensity={10} style={styles.requirementPanel}>
          <View style={styles.requirementHeader}>
            <MaterialCommunityIcons name="shield-account" size={18} color="#FFD700" style={{ marginRight: 6 }} />
            <Text style={styles.requirementTitle}>VIP Tester Gate</Text>
          </View>
          <Text style={styles.requirementDesc}>
            Users with <Text style={{ color: '#00CCFF', fontWeight: '800' }}>2,000+ followers</Text> are granted auto-tester access. Otherwise, requests route to the Owner Hub for manual evaluation.
          </Text>
          <View style={styles.progressBarWrapper}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressLabel}>Your Followers</Text>
              <Text style={styles.progressValue}>
                {isOwnerOrDev ? 'Bypassed (VIP Developer)' : `${followerCount.toLocaleString()} / 2,000`}
              </Text>
            </View>
            <View style={styles.progressBarBg}>
              <View 
                style={[
                  styles.progressBarFill, 
                  { 
                    width: isOwnerOrDev ? '100%' : `${Math.min(100, (followerCount / 2000) * 100)}%`,
                    backgroundColor: isOwnerOrDev ? '#00FFCC' : '#00CCFF'
                  }
                ]} 
              />
            </View>
          </View>
        </BlurView>

        {/* ─── VIP PRIORITY ACCESS ACCESS BUTTON ─── */}
        <TouchableOpacity 
          style={styles.requestButton}
          onPress={handleRequestAccess}
        >
          <LinearGradient
            colors={accessRequested ? ['#1a1a24', '#2d2d3c'] : ['#00CCFF', '#FF3399']}
            style={styles.btnGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <MaterialCommunityIcons 
              name={accessRequested ? "shield-check" : "rocket-launch"} 
              size={20} 
              color="#fff" 
              style={{ marginRight: 8 }} 
            />
            <Text style={styles.btnText}>
              {accessRequested 
                ? (queuePosition === 'OWNER' 
                  ? 'ACCESS GRANTED (OWNER CONTROL)' 
                  : `ACCESS REGISTERED (QUEUE: #${queuePosition || '...'})`)
                : 'REQUEST VIP ENGINE ACCESS'}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#030206' },
  background: { ...StyleSheet.absoluteFillObject },
  spotlight: { position: 'absolute', top: 0, left: 0, right: 0, height: height * 0.65, opacity: 0.65 },
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 20,
    zIndex: 10
  },
  closeBtn: { width: 40, height: 40 },
  hudBlurBtn: { 
    width: 40, 
    height: 40, 
    borderRadius: 20, 
    justifyContent: 'center', 
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden'
  },
  titleContainer: { alignItems: 'center' },
  title: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 2 },
  versionBadge: { 
    marginTop: 4, 
    paddingHorizontal: 8, 
    paddingVertical: 2, 
    borderRadius: 10, 
    backgroundColor: 'rgba(255, 51, 153, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 153, 0.3)'
  },
  versionText: { color: '#FF3399', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  menuBtn: { width: 40, height: 40, alignItems: 'flex-end' },
  scrollContent: { paddingHorizontal: 20, paddingTop: 40 },
  centerStage: { alignItems: 'center', marginBottom: 35 },
  orbWrapper: { 
    width: 150, 
    height: 150, 
    justifyContent: 'center', 
    alignItems: 'center',
    marginBottom: 30
  },
  manifestOrb: { 
    width: 120, 
    height: 120, 
    borderRadius: 60, 
    justifyContent: 'center', 
    alignItems: 'center', 
    borderWidth: 1, 
    borderColor: 'rgba(255,255,255,0.15)',
    padding: 3
  },
  orbInner: { 
    width: '100%', 
    height: '100%', 
    borderRadius: 57, 
    backgroundColor: '#030206', 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  auraGlow: { 
    position: 'absolute', 
    width: 90, 
    height: 90, 
    borderRadius: 45, 
    shadowOffset: { width: 0, height: 0 }, 
    shadowOpacity: 0.8, 
    shadowRadius: 28, 
    zIndex: -1 
  },
  auraGlowOuter: { 
    position: 'absolute', 
    width: 140, 
    height: 140, 
    borderRadius: 70, 
    shadowOffset: { width: 0, height: 0 }, 
    shadowOpacity: 0.6, 
    shadowRadius: 40, 
    zIndex: -2 
  },
  manifestTitle: { color: '#fff', fontSize: 24, fontWeight: '900', letterSpacing: 2, textAlign: 'center' },
  manifestSubtitle: { color: '#00CCFF', fontSize: 13, fontWeight: '800', letterSpacing: 4, marginTop: 6, textAlign: 'center' },
  statusRow: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginTop: 20,
    backgroundColor: 'rgba(0, 204, 255, 0.08)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.2)'
  },
  pulseIndicator: { 
    width: 6, 
    height: 6, 
    borderRadius: 3, 
    backgroundColor: '#00CCFF', 
    marginRight: 8,
    shadowColor: '#00CCFF',
    shadowOpacity: 0.8,
    shadowRadius: 4
  },
  statusText: { color: '#00CCFF', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  glassCardWrapper: { marginBottom: 30, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
  glassCard: { padding: 20 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 15, gap: 8 },
  cardTitle: { color: '#fff', fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  telemetryGrid: { gap: 12 },
  telemetryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  telemetryLabel: { color: 'rgba(255,255,255,0.3)', fontSize: 12, fontWeight: '700' },
  telemetryValue: { color: '#fff', fontSize: 12, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace' },
  sectionTitle: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 15 },
  pillsRow: { flexDirection: 'row', gap: 12, marginBottom: 25, flexWrap: 'wrap' },
  modulePill: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 6, 
    paddingHorizontal: 16, 
    paddingVertical: 10, 
    borderRadius: 20, 
    borderWidth: 1, 
    borderColor: 'rgba(255,255,255,0.08)' 
  },
  pillLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  briefCard: { 
    borderRadius: 24, 
    borderWidth: 1, 
    borderColor: 'rgba(255,255,255,0.06)', 
    overflow: 'hidden', 
    marginBottom: 35 
  },
  briefContent: { padding: 20 },
  briefIconBox: { 
    width: 48, 
    height: 48, 
    borderRadius: 24, 
    backgroundColor: 'rgba(255,255,255,0.05)', 
    justifyContent: 'center', 
    alignItems: 'center',
    marginBottom: 16
  },
  briefTitle: { color: '#fff', fontSize: 16, fontWeight: '800', marginBottom: 8 },
  briefDesc: { color: 'rgba(255,255,255,0.45)', fontSize: 13, fontWeight: '500', lineHeight: 20 },
  requestButton: { borderRadius: 25, overflow: 'hidden' },
  btnGradient: { 
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16, 
    borderRadius: 25 
  },
  btnText: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 1 },
  requirementPanel: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.15)',
    padding: 20,
    marginBottom: 20,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 215, 0, 0.02)'
  },
  requirementHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10
  },
  requirementTitle: {
    color: '#FFD700',
    fontSize: 12,
    fontWeight: '950',
    letterSpacing: 1.5
  },
  requirementDesc: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '500',
    marginBottom: 15
  },
  progressBarWrapper: {
    marginTop: 5
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6
  },
  progressLabel: {
    color: 'rgba(255, 255, 255, 0.35)',
    fontSize: 11,
    fontWeight: '700'
  },
  progressValue: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '900'
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden'
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#00CCFF'
  }
});
