import i18n from '../i18n';
import { formatSmartTime } from '../utils/timeFormatter';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Dimensions,
  Image,
  Modal,
  Platform,
  ActivityIndicator,
  TextInput,
  Alert,
  FlatList,
  Share
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { SYSTEM_SETTINGS } from '../config/systemSettings';
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import { supabase } from '../utils/supabase';

const { width, height } = Dimensions.get('window');

const ARCHITECT_TABS = [
  { id: 'FORGE', label: 'FORGE', icon: 'hammer-wrench' },
  { id: 'SQL', label: 'SQL CORE', icon: 'console-line' },
  { id: 'TELEMETRY', label: 'NODES', icon: 'gauge' },
  { id: 'GATING', label: 'GATING', icon: 'shield-lock-outline' },
  { id: 'AUDIT', label: 'AUDIT', icon: 'script-text-outline' },
];

const OwnerScreen = ({ navigation }) => {
  const { vibe, isDark, colors } = useTheme();
  const { profile, user, remoteConfig, setRemoteConfig } = useAuthStore();
  const [activeTab, setActiveTab] = useState('FORGE');
  const [isSyncing, setIsSyncing] = useState(false);
  const [telemetry, setTelemetry] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [globalConfig, setGlobalConfig] = useState(remoteConfig || {});
  const [sqlQuery, setSqlQuery] = useState('');
  const [sqlResults, setSqlResults] = useState(null);

  // Forge State
  const [newVersion, setNewVersion] = useState(SOFTWARE_VERSION.version);
  const [newCodename, setNewCodename] = useState(SOFTWARE_VERSION.codename);
  const [isMandatory, setIsMandatory] = useState(remoteConfig?.forceUpdate || false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    // Identity Gating
    if (profile?.id !== SYSTEM_SETTINGS.OWNER_ID && profile?.username !== 'kendall') {
      navigation.goBack();
      return;
    }
    
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 600, useNativeDriver: true })
    ]).start();

    fetchArchitectData();
  }, [profile]);

  const fetchArchitectData = async () => {
    setIsSyncing(true);
    try {
      // Node Distribution Sync
      const { data: profiles } = await supabase.from('profiles').select('software_version');
      const dist = {};
      profiles?.forEach(p => {
        const v = p.software_version || 'LEGACY';
        dist[v] = (dist[v] || 0) + 1;
      });
      setTelemetry(Object.entries(dist)
        .sort((a, b) => compareVersions(b[0], a[0]))
        .map(([v, count]) => ({ version: v, count }))
      );

      // Global Configuration Sync
      const { data: config, error: configError } = await supabase
        .from('system_config')
        .select('*')
        .eq('id', 'global_manifest')
        .maybeSingle();
      
      if (config) {
        setGlobalConfig(config);
        setRemoteConfig(config);
      }

      // Audit Log Sync
      const { data: logs } = await supabase
        .from('admin_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(30);
      setAuditLogs(logs || []);
    } catch (e) {
      console.error('[Architect Hub] Sync Failure:', e.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const manifestNewDimension = async () => {
    if (!newVersion || !newCodename) return;
    setIsSyncing(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

    try {
      const updateData = {
        latest_version: newVersion,
        latest_codename: newCodename,
        forceUpdate: isMandatory,
        updated_at: new Date().toISOString()
      };

      const { error } = await supabase
        .from('system_config')
        .update(updateData)
        .eq('id', 'global_manifest');

      if (error) throw error;

      await logAdminAction('DIMENSIONAL_STITCH', `Manifested v${newVersion} (${newCodename})`);
      Alert.alert('Dimension Manifested', `Version ${newVersion} is now the global standard.`);
      fetchArchitectData();
    } catch (e) {
      Alert.alert('Manifest Failure', e.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const executeNeuralSQL = async () => {
    if (!sqlQuery.trim()) return;
    setIsSyncing(true);
    try {
      const { data, error } = await supabase.rpc('execute_neural_query', { query_text: sqlQuery });
      if (error) throw error;
      setSqlResults(data);
      await logAdminAction('SQL_EXEC', `Query: ${sqlQuery.substring(0, 50)}...`);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setSqlResults({ error: e.message });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsSyncing(false);
    }
  };

  const toggleGatingFeature = async (key, value) => {
    setIsSyncing(true);
    try {
      const updatedFlags = { ...(globalConfig.enabledFlags || {}), [key]: value };
      const { error } = await supabase
        .from('system_config')
        .update({ enabledFlags: updatedFlags })
        .eq('id', 'global_manifest');
      
      if (error) throw error;
      
      await logAdminAction('GATING_CHANGE', `Toggled ${key} to ${value}`);
      fetchArchitectData();
    } catch (e) {
      Alert.alert('Gating Error', e.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const logAdminAction = async (action, details) => {
    await supabase.from('admin_audit_logs').insert({ 
      admin_id: user.id, 
      admin_username: profile.username,
      action, 
      details 
    });
  };

  const renderForge = () => (
    <ScrollView style={styles.tabContent} showsVerticalScrollIndicator={false}>
      <BlurView intensity={20} tint="dark" style={styles.glassCard}>
        <LinearGradient 
          colors={[vibe.primary + '22', 'transparent']} 
          style={StyleSheet.absoluteFill} 
          start={{x: 0, y: 0}} end={{x: 1, y: 1}}
        />
        <View style={styles.cardHeader}>
          <MaterialCommunityIcons name="hammer-wrench" size={24} color={vibe.primary} />
          <Text style={styles.cardTitle}>{i18n.t('dimensional_forge')}</Text>
        </View>
        <Text style={styles.cardSubtitle}>{i18n.t('configure_global_versioning_and_mandator')}</Text>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>{i18n.t('target_version')}</Text>
          <TextInput 
            style={styles.architectInput} 
            value={newVersion} 
            onChangeText={setNewVersion} 
            placeholder="e.g. 3.0.0" 
            placeholderTextColor="rgba(255,255,255,0.2)"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>{i18n.t('codename')}</Text>
          <TextInput 
            style={styles.architectInput} 
            value={newCodename} 
            onChangeText={setNewCodename} 
            placeholder="e.g. NEURAL_DAWN" 
            placeholderTextColor="rgba(255,255,255,0.2)"
          />
        </View>

        <TouchableOpacity 
          style={styles.mandatoryToggle}
          onPress={() => setIsMandatory(!isMandatory)}
        >
          <View style={[styles.toggleBox, isMandatory && { backgroundColor: vibe.primary, borderColor: vibe.primary }]}>
            {isMandatory && <Ionicons name="checkmark" size={14} color="#000" />}
          </View>
          <Text style={styles.toggleText}>{i18n.t('mandatory_gate_force_update')}</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.manifestBtn, { backgroundColor: vibe.primary }]}
          onPress={manifestNewDimension}
          disabled={isSyncing}
        >
          {isSyncing ? <ActivityIndicator color="#fff" /> : <Text style={styles.manifestBtnText}>{i18n.t('manifest_version')}</Text>}
        </TouchableOpacity>
      </BlurView>

      <View style={styles.infoRow}>
        <View style={styles.infoBox}>
          <Text style={styles.infoValue}>{SOFTWARE_VERSION.version}</Text>
          <Text style={styles.infoLabel}>{i18n.t('local_build')}</Text>
        </View>
        <View style={styles.infoBox}>
          <Text style={[styles.infoValue, { color: vibe.secondary }]}>{globalConfig.latest_version || '???'}</Text>
          <Text style={styles.infoLabel}>{i18n.t('remote_head')}</Text>
        </View>
      </View>
    </ScrollView>
  );

  const renderSQLConsole = () => (
    <View style={{ flex: 1 }}>
      <View style={styles.consoleWrapper}>
        <View style={styles.consoleHeader}>
          <View style={styles.dotRow}>
            <View style={[styles.consoleDot, { backgroundColor: '#FF5F56' }]} />
            <View style={[styles.consoleDot, { backgroundColor: '#FFBD2E' }]} />
            <View style={[styles.consoleDot, { backgroundColor: '#27C93F' }]} />
          </View>
          <Text style={styles.consoleTitle}>{i18n.t('neural_sql_v1_0_exe')}</Text>
        </View>
        <TextInput 
          style={styles.sqlTerminal} 
          placeholder="-- Execute neural query..." 
          placeholderTextColor="rgba(16, 185, 129, 0.3)"
          multiline
          autoCapitalize="none"
          value={sqlQuery}
          onChangeText={setSqlQuery}
          spellCheck={false}
          autoCorrect={false}
        />
        <TouchableOpacity style={styles.executeBar} onPress={executeNeuralSQL} disabled={isSyncing}>
          <Text style={styles.executeText}>{isSyncing ? 'EXECUTING...' : 'RUN_QUERY'}</Text>
          <Ionicons name="play" size={12} color="#10B981" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.resultsTerminal} contentContainerStyle={{ padding: 15 }}>
        {sqlResults ? (
          <Text style={styles.terminalOutput}>{JSON.stringify(sqlResults, null, 2)}</Text>
        ) : (
          <Text style={[styles.terminalOutput, { opacity: 0.3 }]}>{i18n.t('idle_waiting_for_manifestation_signal')}</Text>
        )}
      </ScrollView>
    </View>
  );

  const renderGating = () => (
    <ScrollView style={styles.tabContent}>
      <Text style={styles.sectionTitle}>{i18n.t('feature_protocols')}</Text>
      {['story_ai_active', 'creator_portal_enabled', 'experimental_v3_ui', 'sentient_monetization'].map(flag => {
        const isActive = globalConfig.enabledFlags?.[flag];
        return (
          <TouchableOpacity 
            key={flag} 
            style={styles.gateItem}
            onPress={() => toggleGatingFeature(flag, !isActive)}
          >
            <View style={styles.gateInfo}>
              <Text style={[styles.gateLabel, isActive && { color: vibe.primary }]}>{flag.toUpperCase().replace(/_/g, ' ')}</Text>
              <Text style={styles.gateStatus}>{isActive ? 'PROTOCOLS ACTIVE' : 'GATED / OFFLINE'}</Text>
            </View>
            <View style={[styles.gateSwitch, isActive && { backgroundColor: vibe.primary, borderColor: vibe.primary }]}>
              <Animated.View style={[styles.gateKnob, isActive && { transform: [{ translateX: 20 }] }]} />
            </View>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#050816', '#020205']} style={StyleSheet.absoluteFill} />
      
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backBtn}
            onPress={() => navigation.goBack()}
          >
            <BlurView intensity={20} tint="light" style={styles.miniBlur}>
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </BlurView>
          </TouchableOpacity>
          
          <View style={styles.headerCenter}>
            <Text style={styles.architectLabel}>{i18n.t('sovereign_architect')}</Text>
            <Text style={styles.hubTitle}>{i18n.t('command_core')}</Text>
          </View>

          <TouchableOpacity style={styles.syncBtn} onPress={fetchArchitectData}>
            <MaterialCommunityIcons name={isSyncing ? "loading" : "sync"} size={22} color={vibe.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.architectTabs}>
          {ARCHITECT_TABS.map(tab => (
            <TouchableOpacity 
              key={tab.id} 
              onPress={() => {
                Haptics.selectionAsync();
                setActiveTab(tab.id);
              }} 
              style={[styles.architectTabItem, activeTab === tab.id && styles.activeTabItem]}
            >
              <MaterialCommunityIcons 
                name={tab.icon} 
                size={20} 
                color={activeTab === tab.id ? vibe.primary : 'rgba(255,255,255,0.3)'} 
              />
              {activeTab === tab.id && <View style={[styles.tabDot, { backgroundColor: vibe.primary }]} />}
            </TouchableOpacity>
          ))}
        </View>

        <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          {activeTab === 'FORGE' && renderForge()}
          {activeTab === 'SQL' && renderSQLConsole()}
          {activeTab === 'GATING' && renderGating()}
          {activeTab === 'TELEMETRY' && (
            <ScrollView style={styles.tabContent}>
              <Text style={styles.sectionTitle}>{i18n.t('node_distribution')}</Text>
              {telemetry.map((t, i) => (
                <View key={i} style={styles.nodeRow}>
                  <View style={styles.nodeInfo}>
                    <Text style={styles.nodeVersion}>v{t.version}</Text>
                    <Text style={styles.nodeCount}>{t.count} NODES</Text>
                  </View>
                  <View style={styles.nodeProgressContainer}>
                    <View style={[styles.nodeProgress, { width: `${Math.min((t.count / 100) * 100, 100)}%`, backgroundColor: vibe.primary }]} />
                  </View>
                </View>
              ))}
            </ScrollView>
          )}
          {activeTab === 'AUDIT' && (
            <ScrollView style={styles.tabContent}>
              <Text style={styles.sectionTitle}>{i18n.t('event_horizon_logs')}</Text>
              {auditLogs.map((log, i) => (
                <View key={i} style={styles.auditLog}>
                  <View style={styles.auditHeader}>
                    <Text style={styles.auditAction}>{log.action}</Text>
                    <Text style={styles.auditTime}>{formatSmartTime(log.created_at)}</Text>
                  </View>
                  <Text style={styles.auditAdmin}>BY: {log.admin_username || 'SYSTEM'}</Text>
                  <Text style={styles.auditDetails}>{log.details}</Text>
                </View>
              ))}
            </ScrollView>
          )}
        </Animated.View>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  safeArea: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 15 },
  backBtn: { width: 40, height: 40, borderRadius: 20, overflow: 'hidden' },
  miniBlur: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerCenter: { alignItems: 'center' },
  architectLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '900', letterSpacing: 2 },
  hubTitle: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 4, marginTop: 2 },
  syncBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  
  architectTabs: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  architectTabItem: { padding: 12, alignItems: 'center', justifyContent: 'center' },
  activeTabItem: { transform: [{ scale: 1.1 }] },
  tabDot: { width: 4, height: 4, borderRadius: 2, marginTop: 6, position: 'absolute', bottom: 0 },
  
  content: { flex: 1 },
  tabContent: { flex: 1, padding: 20 },
  sectionTitle: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 20 },
  
  glassCard: { padding: 24, borderRadius: 25, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  cardTitle: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  cardSubtitle: { color: 'rgba(255,255,255,0.4)', fontSize: 11, marginBottom: 25 },
  
  inputGroup: { marginBottom: 15 },
  inputLabel: { color: 'rgba(255,255,255,0.3)', fontSize: 9, fontWeight: '800', marginBottom: 8 },
  architectInput: { backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 12, padding: 15, color: '#fff', fontWeight: '700', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  
  mandatoryToggle: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 15 },
  toggleBox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  toggleText: { color: '#fff', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  
  manifestBtn: { height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', marginTop: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
  manifestBtnText: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  
  infoRow: { flexDirection: 'row', gap: 15, marginTop: 20 },
  infoBox: { flex: 1, backgroundColor: 'rgba(255,255,255,0.03)', padding: 15, borderRadius: 15, alignItems: 'center' },
  infoValue: { color: '#fff', fontSize: 16, fontWeight: '900' },
  infoLabel: { color: 'rgba(255,255,255,0.3)', fontSize: 8, fontWeight: '800', marginTop: 4 },
  
  consoleWrapper: { margin: 20, backgroundColor: '#1e1e1e', borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  consoleHeader: { height: 36, backgroundColor: '#323232', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15 },
  dotRow: { flexDirection: 'row', gap: 6 },
  consoleDot: { width: 10, height: 10, borderRadius: 5 },
  consoleTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '700', marginLeft: 15 },
  sqlTerminal: { height: 180, padding: 15, color: '#10B981', fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', fontSize: 13, textAlignVertical: 'top' },
  executeBar: { height: 40, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  executeText: { color: '#10B981', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  resultsTerminal: { flex: 1, backgroundColor: '#0a0a0a', marginHorizontal: 20, marginBottom: 20, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  terminalOutput: { color: '#00CCFF', fontSize: 11, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  
  gateItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'rgba(255,255,255,0.03)', padding: 18, borderRadius: 20, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  gateInfo: { flex: 1 },
  gateLabel: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 1 },
  gateStatus: { color: 'rgba(255,255,255,0.3)', fontSize: 9, fontWeight: '700', marginTop: 4 },
  gateSwitch: { width: 48, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.2)', padding: 2, backgroundColor: 'rgba(255,255,255,0.05)' },
  gateKnob: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff' },
  
  nodeRow: { marginBottom: 15 },
  nodeInfo: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  nodeVersion: { color: '#fff', fontSize: 14, fontWeight: '900' },
  nodeCount: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '800' },
  nodeProgressContainer: { height: 6, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 3, overflow: 'hidden' },
  nodeProgress: { height: '100%', borderRadius: 3 },
  
  auditLog: { backgroundColor: 'rgba(255,255,255,0.02)', padding: 15, borderRadius: 15, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  auditHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  auditAction: { color: '#FF3399', fontSize: 11, fontWeight: '900' },
  auditTime: { color: 'rgba(255,255,255,0.2)', fontSize: 10 },
  auditAdmin: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '800', marginTop: 4 },
  auditDetails: { color: 'rgba(255,255,255,0.6)', fontSize: 11, marginTop: 8 },
});

export default OwnerScreen;
