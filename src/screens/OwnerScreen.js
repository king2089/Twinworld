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
  const { vibe, isDark } = useTheme();
  const { profile, user } = useAuthStore();
  const [activeTab, setActiveTab] = useState('FORGE');
  const [isSyncing, setIsSyncing] = useState(false);
  const [telemetry, setTelemetry] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [globalConfig, setGlobalConfig] = useState({});
  const [sqlQuery, setSqlQuery] = useState('');
  const [sqlResults, setSqlResults] = useState(null);

  // Forge & SQL State
  const [newVersion, setNewVersion] = useState('');
  const [newCodename, setNewCodename] = useState('');
  const [mustUpdate, setMustUpdate] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (profile?.id !== SYSTEM_SETTINGS.OWNER_ID) {
      navigation.goBack();
      return;
    }
    Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }).start();
    fetchArchitectData();
  }, [profile]);

  const fetchArchitectData = async () => {
    setIsSyncing(true);
    try {
      const { data: profiles } = await supabase.from('profiles').select('software_version');
      const dist = {};
      profiles?.forEach(p => {
        const v = p.software_version || 'LEGACY';
        dist[v] = (dist[v] || 0) + 1;
      });
      setTelemetry(Object.entries(dist).map(([v, count]) => ({ version: v, count })));

      const { data: config } = await supabase.from('system_config').select('*').single();
      setGlobalConfig(config || {});

      const { data: logs } = await supabase.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(20);
      setAuditLogs(logs || []);
    } catch (e) {
      console.error('[Architect] Sync Failure:', e);
    } finally {
      setIsSyncing(false);
    }
  };

  const executeNeuralSQL = async () => {
    if (!sqlQuery.trim()) return;
    setIsSyncing(true);
    try {
      // NOTE: This requires a custom RPC in Supabase named 'execute_neural_query'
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

  const handleSiphon = async (table) => {
    setIsSyncing(true);
    try {
      const { data, error } = await supabase.from(table).select('*');
      if (error) throw error;
      const artifact = JSON.stringify(data, null, 2);
      await Share.share({ message: artifact, title: `${table}_SIPHON` });
      await logAdminAction('DB_SIPHON', `Siphoned ${table} artifact.`);
    } catch (e) {
      Alert.alert('Siphon Failed', e.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const logAdminAction = async (action, details) => {
    await supabase.from('admin_audit_logs').insert({ admin_id: user.id, action, details });
  };

  const renderSQLConsole = () => (
    <ScrollView style={styles.tabContent}>
      <BlurView intensity={30} tint="dark" style={styles.card}>
        <Text style={styles.cardTitle}>NEURAL SQL CONSOLE</Text>
        <Text style={styles.cardSubtitle}>Direct atomic manipulation of the dimension</Text>
        
        <TextInput 
          style={[styles.input, { height: 120, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', fontSize: 12 }]} 
          placeholder="SELECT * FROM profiles LIMIT 5;" 
          placeholderTextColor="rgba(255,255,255,0.2)"
          multiline
          autoCapitalize="none"
          value={sqlQuery}
          onChangeText={setSqlQuery}
        />

        <View style={styles.sqlActions}>
          <TouchableOpacity 
            style={[styles.primaryBtn, { flex: 1, backgroundColor: vibe.primary }]}
            onPress={executeNeuralSQL}
            disabled={isSyncing}
          >
            <Text style={styles.btnText}>EXECUTE SQL</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.primaryBtn, { width: 60, backgroundColor: 'rgba(255,255,255,0.1)' }]}
            onPress={() => setSqlQuery('')}
          >
            <Ionicons name="trash-outline" size={20} color="#fff" />
          </TouchableOpacity>
        </View>

        {sqlResults && (
          <View style={styles.resultsContainer}>
            <Text style={styles.resultsHeader}>MANIFESTED RESULTS:</Text>
            <ScrollView horizontal>
              <Text style={styles.resultsText}>{JSON.stringify(sqlResults, null, 2)}</Text>
            </ScrollView>
          </View>
        )}
      </BlurView>

      <View style={styles.siphonRow}>
        {['profiles', 'software_updates', 'revenue'].map(table => (
          <TouchableOpacity key={table} style={styles.siphonBtn} onPress={() => handleSiphon(table)}>
            <MaterialCommunityIcons name="database-export" size={16} color={vibe.primary} />
            <Text style={styles.siphonLabel}>{table.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );

  const renderForge = () => (
    <ScrollView style={styles.tabContent}>
      <BlurView intensity={30} tint="dark" style={styles.card}>
        <Text style={styles.cardTitle}>OTA GENERATIONAL FORGE</Text>
        <TextInput style={styles.input} placeholder="VERSION" value={newVersion} onChangeText={setNewVersion} />
        <TextInput style={[styles.input, { marginTop: 15 }]} placeholder="CODENAME" value={newCodename} onChangeText={setNewCodename} />
        <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: vibe.primary, marginTop: 20 }]}>
          <Text style={styles.btnText}>MANIFEST VERSION</Text>
        </TouchableOpacity>
      </BlurView>
    </ScrollView>
  );

  const renderTelemetry = () => (
    <ScrollView style={styles.tabContent}>
      <BlurView intensity={30} tint="dark" style={styles.card}>
        <Text style={styles.cardTitle}>NODE DISTRIBUTION</Text>
        {telemetry.map((t, i) => (
          <View key={i} style={styles.telemetryRow}>
            <Text style={styles.vText}>v{t.version}</Text>
            <View style={styles.vBarContainer}><View style={[styles.vBar, { width: `${(t.count / 10) * 100}%`, backgroundColor: vibe.primary }]} /></View>
            <Text style={styles.vCount}>{t.count}</Text>
          </View>
        ))}
      </BlurView>
    </ScrollView>
  );

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#050816', '#000']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}><Ionicons name="chevron-back" size={28} color="#fff" /></TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={styles.headerSubtitle}>SOVEREIGN ARCHITECT</Text>
            <Text style={styles.headerTitle}>SQL CORE</Text>
          </View>
          <TouchableOpacity onPress={fetchArchitectData}><MaterialCommunityIcons name="refresh" size={24} color="#fff" /></TouchableOpacity>
        </View>

        <View style={styles.tabBar}>
          {ARCHITECT_TABS.map(tab => (
            <TouchableOpacity key={tab.id} onPress={() => setActiveTab(tab.id)} style={[styles.tabItem, activeTab === tab.id && { borderBottomColor: vibe.primary }]}>
              <MaterialCommunityIcons name={tab.icon} size={22} color={activeTab === tab.id ? vibe.primary : 'rgba(255,255,255,0.4)'} />
              <Text style={[styles.tabLabel, activeTab === tab.id && { color: vibe.primary }]}>{tab.id}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
          {activeTab === 'SQL' && renderSQLConsole()}
          {activeTab === 'FORGE' && renderForge()}
          {activeTab === 'TELEMETRY' && renderTelemetry()}
          {activeTab === 'GATING' && (
            <View style={styles.tabContent}><Text style={{color: '#fff'}}>Gating panel active.</Text></View>
          )}
          {activeTab === 'AUDIT' && (
            <ScrollView style={styles.tabContent}>
              {auditLogs.map((log, i) => (
                <View key={i} style={styles.logItem}><Text style={styles.logAction}>{log.action}</Text><Text style={styles.logDetails}>{log.details}</Text></View>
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
  headerSubtitle: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '900', letterSpacing: 2 },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 4, marginTop: 4 },
  tabBar: { flexDirection: 'row', paddingHorizontal: 10, height: 70, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  tabItem: { flex: 1, justifyContent: 'center', alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabLabel: { fontSize: 8, fontWeight: '900', marginTop: 4 },
  tabContent: { flex: 1, padding: 20 },
  card: { padding: 24, borderRadius: 30, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', marginBottom: 20 },
  cardTitle: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 2, marginBottom: 5 },
  cardSubtitle: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '700', marginBottom: 25 },
  input: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 15, padding: 15, color: '#fff', fontWeight: '700' },
  sqlActions: { flexDirection: 'row', gap: 10, marginTop: 15 },
  primaryBtn: { height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  resultsContainer: { marginTop: 20, padding: 15, backgroundColor: '#000', borderRadius: 15 },
  resultsHeader: { color: '#10B981', fontSize: 10, fontWeight: '900', marginBottom: 10 },
  resultsText: { color: '#00CCFF', fontSize: 11, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  siphonRow: { flexDirection: 'row', gap: 10, marginBottom: 30 },
  siphonBtn: { flex: 1, height: 44, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.05)', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  siphonLabel: { color: '#fff', fontSize: 8, fontWeight: '900' },
  telemetryRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15, gap: 15 },
  vText: { color: '#fff', fontSize: 12, fontWeight: '800', width: 50 },
  vBarContainer: { flex: 1, height: 8, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 4, overflow: 'hidden' },
  vBar: { height: '100%', borderRadius: 4 },
  vCount: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '800', width: 30, textAlign: 'right' },
  logItem: { marginBottom: 15, paddingBottom: 15, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  logAction: { color: '#FF3399', fontSize: 12, fontWeight: '900' },
  logDetails: { color: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: '600' },
});

export default OwnerScreen;
