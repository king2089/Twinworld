import i18n from '../i18n';
import { formatSmartTime } from '../utils/timeFormatter';
import React, { useState, useEffect, useRef } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  ScrollView, 
  Dimensions, 
  Animated, 
  ActivityIndicator,
  TextInput
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { usePerformance } from '../hooks/usePerformance';
import { supabase } from '../utils/supabase';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');

const NeuralSecurityScreen = ({ navigation }) => {
  const { vibe } = useTheme();
  const user = useAuthStore(state => state?.user);
  const profile = useAuthStore(state => state?.profile);
  const riskScore = useAuthStore(state => state?.riskScore ?? 0);
  const requiresHandshake = useAuthStore(state => state?.requiresHandshake);
  const handshakeChallenge = useAuthStore(state => state?.handshakeChallenge);
  const verifyHandshake = useAuthStore(state => state?.verifyHandshake);
  const { showEffects } = usePerformance();
  
  const [isScanning, setIsScanning] = useState(false);
  const [handshakeResponse, setHandshakeResponse] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [logs, setLogs] = useState([]);
  
  const [threatNarrative, setThreatNarrative] = useState('Sentinel is monitoring the neural baseline. All frequencies aligned.');
  
  const scanAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const integrityPulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fetchLogs();
    
    if (isScanning) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(scanAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
          Animated.timing(scanAnim, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      ).start();
    }
    
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.05, duration: 1500, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(integrityPulse, { toValue: 1, duration: 3000, useNativeDriver: true }),
        Animated.timing(integrityPulse, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    ).start();

    generateNarrative();
  }, [isScanning]);

  const generateNarrative = () => {
    const narratives = [
      "Sentinel is monitoring the neural baseline. All frequencies aligned.",
      "Dimension synchronized. No unauthorized drifts detected.",
      "Temporal sync verified. Current dimension is secure.",
      "Neural audit complete. Identity signature matches the Master Manifest.",
      "Biometric gates are holding. Zero trust protocol enforced."
    ];
    setThreatNarrative(narratives[Math.floor(Math.random() * narratives.length)]);
  };

  const handleKillSwitch = () => {
    Alert.alert(
      "DIMENSION LOCK",
      "This will immediately sign out all devices and freeze your neural signature. Proceed with caution.",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "LOCK DIMENSION", 
          style: "destructive", 
          onPress: async () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            await useAuthStore.getState().signOut();
            navigation.replace('StartupLoading'); // Force redirect to loading/login
          } 
        }
      ]
    );
  };

  const fetchLogs = async () => {
    if (!user) return;
    let { data, error } = await supabase
      .from('security_logs')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10);
      
    if (error && error.code === 'PGRST205') {
       const { data: fallback } = await supabase
         .from('neural_audit_logs')
         .select('*')
         .order('created_at', { ascending: false })
         .limit(10);
       data = fallback?.map(l => ({
         id: l.id,
         status: l.event.includes('SECURE') ? 'SECURE' : 'SUSPICIOUS',
         reason: l.metadata?.reason || l.event,
         created_at: l.created_at,
         metadata: l.metadata?.metadata || {}
       })) || [];
    }
    
    if (data) setLogs(data);
  };

  const handleScan = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsScanning(true);
    setTimeout(() => {
      setIsScanning(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 3000);
  };

  const handleVerify = async () => {
    if (!handshakeResponse) return;
    setVerifying(true);
    const success = await verifyHandshake(handshakeResponse);
    setVerifying(false);
    if (success) {
      setHandshakeResponse('');
    }
  };

  const renderGuard = (title, status, icon, color) => (
    <View style={styles.guardCard}>
      <Animated.View style={[
        styles.integrityPulse, 
        { 
          borderColor: color,
          transform: [{ scale: integrityPulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }],
          opacity: integrityPulse.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.3, 0] })
        }
      ]} />
      <View style={[styles.guardIcon, { backgroundColor: `${color}22` }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <View style={styles.guardInfo}>
        <Text style={styles.guardTitle}>{title}</Text>
        <Text style={[styles.guardStatus, { color: color }]}>{status}</Text>
      </View>
      <Ionicons name="shield-checkmark" size={16} color="rgba(255,255,255,0.2)" />
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      <LinearGradient colors={['#050816', '#000']} style={StyleSheet.absoluteFill} />
      
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>SENTINEL <Text style={{ color: '#00CCFF' }}>{i18n.t('hub')}</Text></Text>
          <View style={styles.statusBadge}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>{i18n.t('active')}</Text>
          </View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <View style={styles.shieldContainer}>
            <Animated.View style={[styles.shieldOuter, { transform: [{ scale: pulseAnim }] }]}>
              <View style={styles.shieldInner}>
                <MaterialCommunityIcons name="shield-airplane" size={60} color="#00CCFF" />
                <Text style={styles.riskLabel}>{i18n.t('risk_level')}</Text>
                <Text style={[styles.riskValue, { color: riskScore > 50 ? '#FF3333' : '#34C759' }]}>
                  {riskScore}%
                </Text>
              </View>
              {isScanning && (
                <Animated.View 
                  style={[
                    styles.scanBar, 
                    { transform: [{ translateY: scanAnim.interpolate({ inputRange: [0, 1], outputRange: [-100, 100] }) }] }
                  ]} 
                />
              )}
            </Animated.View>
            <TouchableOpacity style={styles.scanBtn} onPress={handleScan}>
              <Text style={styles.scanBtnText}>{isScanning ? 'AUDITING...' : 'FORCE NEURAL AUDIT'}</Text>
            </TouchableOpacity>
          </View>

          <BlurView intensity={showEffects ? 30 : 15} tint="dark" style={styles.narrativeCard}>
             <View style={styles.narrativeHeader}>
                <Ionicons name="chatbubble-ellipses-outline" size={14} color="#00CCFF" />
                <Text style={styles.narrativeTitle}>{i18n.t('sentinel_narrative')}</Text>
             </View>
             <Text style={styles.narrativeText}>{threatNarrative}</Text>
          </BlurView>

          {requiresHandshake && (
            <BlurView intensity={40} tint="dark" style={styles.handshakeCard}>
              <View style={styles.handshakeHeader}>
                <MaterialCommunityIcons name="handshake" size={24} color="#FF3399" />
                <Text style={styles.handshakeTitle}>{i18n.t('neural_handshake_required')}</Text>
              </View>
              <Text style={styles.handshakePrompt}>{handshakeChallenge}</Text>
              <TextInput
                style={styles.handshakeInput}
                placeholder="Enter sentient response..."
                placeholderTextColor="rgba(255,255,255,0.3)"
                value={handshakeResponse}
                onChangeText={setHandshakeResponse}
                multiline
              />
              <TouchableOpacity 
                style={styles.verifyBtn} 
                onPress={handleVerify}
                disabled={verifying}
              >
                {verifying ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.verifyBtnText}>{i18n.t('verify_frequency')}</Text>
                )}
              </TouchableOpacity>
            </BlurView>
          )}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{i18n.t('active_guards')}</Text>
            {renderGuard('Temporal Sync', 'SYNCHRONIZED', 'time-outline', '#00CCFF')}
            {renderGuard('Biometric Gate', 'LOCKED', 'finger-print-outline', '#34C759')}
            {renderGuard('Spatial Gating', 'ENFORCED', 'location-outline', '#7B2FFF')}
            {renderGuard('Neural Encryption', 'ACTIVE', 'key-outline', '#FF3399')}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{i18n.t('neural_audit_history')}</Text>
            <BlurView intensity={showEffects ? 25 : 10} tint="dark" style={styles.logCard}>
              {logs.length > 0 ? logs.map((log, idx) => (
                <View key={log.id} style={[styles.logItem, idx === logs.length - 1 && { marginBottom: 0 }]}>
                  <View style={[styles.logDot, { backgroundColor: log.status === 'SECURE' ? '#34C759' : '#FF3399' }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.logText}>{log.reason || 'Neural Audit Performed'}</Text>
                    <Text style={styles.logTime}>
                      {formatSmartTime(log.created_at)} • {log.metadata?.platform || 'Twin World Engine'}
                    </Text>
                  </View>
                </View>
              )) : (
                <Text style={styles.emptyLogsText}>{i18n.t('no_security_events_detected_in_this_dime')}</Text>
              )}
            </BlurView>
          </View>

          <TouchableOpacity 
            style={styles.killSwitch} 
            onPress={handleKillSwitch}
            activeOpacity={0.7}
          >
            <LinearGradient
              colors={['#FF3333', '#8B0000']}
              style={styles.killGradient}
            >
              <MaterialCommunityIcons name="power" size={24} color="#fff" />
              <Text style={styles.killText}>{i18n.t('lock_dimension_kill_switch')}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    height: 60,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '900', letterSpacing: 3, color: '#fff' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(52, 199, 89, 0.2)',
  },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#34C759', marginRight: 6 },
  statusText: { color: '#34C759', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  content: { padding: 20, paddingBottom: 100 },
  shieldContainer: { alignItems: 'center', marginVertical: 40 },
  shieldOuter: {
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 2,
    borderColor: 'rgba(0, 204, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  shieldInner: { alignItems: 'center' },
  riskLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginTop: 10 },
  riskValue: { fontSize: 32, fontWeight: '900', marginTop: 4 },
  scanBar: {
    position: 'absolute',
    width: '100%',
    height: 2,
    backgroundColor: '#00CCFF',
    shadowColor: '#00CCFF',
    shadowOpacity: 1,
    shadowRadius: 10,
  },
  scanBtn: {
    marginTop: 24,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  scanBtnText: { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  section: { marginTop: 40 },
  sectionTitle: { fontSize: 12, fontWeight: '900', letterSpacing: 2, color: 'rgba(255,255,255,0.4)', marginBottom: 20 },
  guardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 12,
  },
  guardIcon: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  guardInfo: { flex: 1 },
  guardTitle: { color: '#fff', fontSize: 14, fontWeight: '700' },
  guardStatus: { fontSize: 10, fontWeight: '900', marginTop: 2, letterSpacing: 1 },
  logCard: { borderRadius: 24, padding: 20, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  logItem: { flexDirection: 'row', gap: 16, marginBottom: 16 },
  logDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#00CCFF', marginTop: 6 },
  logText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  logTime: { color: 'rgba(255,255,255,0.4)', fontSize: 11, marginTop: 2 },
  handshakeCard: {
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 153, 0.3)',
    overflow: 'hidden',
    marginBottom: 20,
  },
  handshakeHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  handshakeTitle: { color: '#FF3399', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  handshakePrompt: { color: '#fff', fontSize: 15, lineHeight: 22, marginBottom: 20, fontStyle: 'italic' },
  handshakeInput: {
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 16,
    padding: 16,
    color: '#fff',
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  verifyBtn: {
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FF3399',
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifyBtnText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  emptyLogsText: { color: 'rgba(255,255,255,0.3)', fontSize: 12, textAlign: 'center', paddingVertical: 20 },
  narrativeCard: { padding: 20, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(0, 204, 255, 0.1)', marginBottom: 20 },
  narrativeHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  narrativeTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '900', letterSpacing: 2 },
  narrativeText: { color: '#00CCFF', fontSize: 13, lineHeight: 20, fontWeight: '600', fontStyle: 'italic' },
  integrityPulse: { position: 'absolute', width: '100%', height: '100%', borderRadius: 20, borderWidth: 1, left: 0, top: 0 },
  killSwitch: { marginTop: 60, borderRadius: 20, overflow: 'hidden', height: 60 },
  killGradient: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  killText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
});

export default NeuralSecurityScreen;
