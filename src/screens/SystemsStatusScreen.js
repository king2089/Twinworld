import i18n from '../i18n';
import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Animated, 
  Dimensions, 
  StatusBar,
  useWindowDimensions,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useTheme } from '../hooks/useTheme';
import { supabase } from '../utils/supabase';
import * as Haptics from 'expo-haptics';

// width moved to dynamic hook inside component

const SystemStatCard = ({ label, value, icon, color, subvalue, style }) => {
  return (
    <BlurView intensity={20} tint="dark" style={[styles.statCard, style]}>
      <View style={[styles.statIconContainer, { backgroundColor: color + '22' }]}>
        <Ionicons name={icon} size={24} color={color} />
      </View>
      <View style={styles.statInfo}>
        <Text style={styles.statLabel}>{label}</Text>
        <Text style={[styles.statValue, { color: '#fff' }]}>{value}</Text>
        {subvalue && <Text style={styles.statSubvalue}>{subvalue}</Text>}
      </View>
    </BlurView>
  );
};

const SystemsStatusScreen = ({ navigation }) => {
  const { width } = useWindowDimensions();
  const { colors, isDark, vibe } = useTheme();
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState({
    latency: '24ms',
    neuralLoad: '12.4%',
    activeNodes: 0,
    storageUsage: '1.2 GB',
    apiHealth: 'OPTIMAL'
  });

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    fetchSystemMetrics();
    
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 1000,
      useNativeDriver: true,
    }).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.1, duration: 1000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const fetchSystemMetrics = async () => {
    setLoading(true);
    try {
      // Fetch active nodes from frequency_nodes
      const { count, error } = await supabase
        .from('frequency_nodes')
        .select('*', { count: 'exact', head: true });

      if (!error) {
        setMetrics(prev => ({ ...prev, activeNodes: count || 0 }));
      }
    } catch (e) {
      console.error('Metrics fetch failed', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={['#000', '#0a0a0a', '#000']}
        style={StyleSheet.absoluteFill}
      />
      
      {/* Background Atmosphere */}
      <View style={[styles.atmosphere, { backgroundColor: '#00CCFF', top: -150, right: -100, opacity: 0.15 }]} />
      <View style={[styles.atmosphere, { backgroundColor: '#FF3399', bottom: -150, left: -100, opacity: 0.15 }]} />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{i18n.t('system_core')}</Text>
          <TouchableOpacity onPress={fetchSystemMetrics}>
            <Ionicons name="refresh" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Animated.View style={{ opacity: fadeAnim }}>
            
            {/* Master Core Status */}
            <View style={styles.coreStatusContainer}>
              <Animated.View style={[styles.corePulse, { transform: [{ scale: pulseAnim }] }]}>
                <LinearGradient
                  colors={['#00CCFF', '#FF3399']}
                  style={styles.coreGradient}
                >
                  <MaterialCommunityIcons name="cpu-64-bit" size={48} color="#fff" />
                </LinearGradient>
              </Animated.View>
              <Text style={styles.coreTitle}>{i18n.t('master_creator_core')}</Text>
              <Text style={styles.coreStatus}>STATUS: {metrics.apiHealth}</Text>
            </View>

            {/* Metrics Grid */}
            <View style={styles.grid}>
              <SystemStatCard 
                label="NEURAL LATENCY" 
                value={metrics.latency} 
                icon="speedometer-outline" 
                color="#00CCFF" 
                subvalue="SUPABASE REGION: US-EAST"
                style={{ width: (width - 64) / 2 }}
              />
              <SystemStatCard 
                label="NEURAL LOAD" 
                value={metrics.neuralLoad} 
                icon="pulse" 
                color="#FF3399" 
                subvalue="AUTOSCALING: ACTIVE"
                style={{ width: (width - 64) / 2 }}
              />
              <SystemStatCard 
                label="ACTIVE NODES" 
                value={metrics.activeNodes.toString()} 
                icon="hardware-chip-outline" 
                color="#7B2FFF" 
                subvalue="DECENTRALIZED SYNC"
                style={{ width: (width - 64) / 2 }}
              />
              <SystemStatCard 
                label="STORAGE DENSITY" 
                value={metrics.storageUsage} 
                icon="cloud-done-outline" 
                color="#00FF99" 
                subvalue="CLOUD ASSETS: ENCRYPTED"
                style={{ width: (width - 64) / 2 }}
              />
            </View>

            {/* Neural Handshake Log */}
            <Text style={styles.sectionHeader}>{i18n.t('latest_neural_events')}</Text>
            <BlurView intensity={10} tint="dark" style={styles.eventLog}>
              <View style={styles.eventItem}>
                <View style={[styles.eventDot, { backgroundColor: '#00FF99' }]} />
                <Text style={styles.eventText}>{i18n.t('neural_hub_recalibrated_successfully')}</Text>
                <Text style={styles.eventTime}>{i18n.t('2m_ago')}</Text>
              </View>
              <View style={styles.eventItem}>
                <View style={[styles.eventDot, { backgroundColor: '#00CCFF' }]} />
                <Text style={styles.eventText}>{i18n.t('stripe_handshake_established_for_artist_')}</Text>
                <Text style={styles.eventTime}>{i18n.t('15m_ago')}</Text>
              </View>
              <View style={styles.eventItem}>
                <View style={[styles.eventDot, { backgroundColor: '#FF3399' }]} />
                <Text style={styles.eventText}>{i18n.t('blogger_multiplier_applied_to_1_240_node')}</Text>
                <Text style={styles.eventTime}>{i18n.t('45m_ago')}</Text>
              </View>
              <View style={[styles.eventItem, { borderBottomWidth: 0 }]}>
                <View style={[styles.eventDot, { backgroundColor: '#7B2FFF' }]} />
                <Text style={styles.eventText}>{i18n.t('frequency_hub_expansion_initialized')}</Text>
                <Text style={styles.eventTime}>{i18n.t('1h_ago')}</Text>
              </View>
            </BlurView>

            {/* Global Kill Switch (Visual Only) */}
            <TouchableOpacity 
              style={styles.killSwitch}
              onPress={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                // No-op for safety
              }}
            >
              <LinearGradient
                colors={['#FF330022', '#FF000044']}
                style={styles.killSwitchGradient}
              >
                <MaterialCommunityIcons name="skull-crossbones" size={24} color="#FF3300" />
                <Text style={styles.killSwitchText}>{i18n.t('global_neural_emergency_disconnect')}</Text>
              </LinearGradient>
            </TouchableOpacity>

            <Text style={styles.footerText}>{i18n.t('system_core_v2_0_4_master_creator_auth_l')}</Text>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  safeArea: { flex: 1 },
  atmosphere: {
    position: 'absolute',
    width: 400,
    height: 400,
    borderRadius: 200,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    height: 60,
  },
  headerTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  backButton: { width: 44, height: 44, justifyContent: 'center' },
  scrollContent: { padding: 24, paddingBottom: 60 },
  coreStatusContainer: { alignItems: 'center', marginVertical: 32 },
  corePulse: { width: 120, height: 120, borderRadius: 60, padding: 10, backgroundColor: 'rgba(255,255,255,0.05)' },
  coreGradient: { flex: 1, borderRadius: 50, justifyContent: 'center', alignItems: 'center' },
  coreTitle: { color: '#fff', fontSize: 18, fontWeight: '900', marginTop: 24, letterSpacing: 1 },
  coreStatus: { color: '#00FF99', fontSize: 10, fontWeight: '900', marginTop: 8, letterSpacing: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginBottom: 32 },
  statCard: {
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  statIconContainer: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  statInfo: {},
  statLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, fontWeight: '900', letterSpacing: 1, marginBottom: 4 },
  statValue: { fontSize: 20, fontWeight: '900' },
  statSubvalue: { color: 'rgba(255,255,255,0.3)', fontSize: 7, fontWeight: '800', marginTop: 4 },
  sectionHeader: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 16 },
  eventLog: { borderRadius: 24, padding: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  eventItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: 'rgba(255,255,255,0.05)' },
  eventDot: { width: 8, height: 8, borderRadius: 4, marginRight: 12 },
  eventText: { flex: 1, color: '#fff', fontSize: 12, fontWeight: '600' },
  eventTime: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '800' },
  killSwitch: { marginTop: 40, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,0,0,0.2)' },
  killSwitchGradient: { height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  killSwitchText: { color: '#FF3300', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  footerText: { textAlign: 'center', marginTop: 40, color: 'rgba(255,255,255,0.2)', fontSize: 10, fontWeight: '800' },
});

export default SystemsStatusScreen;
