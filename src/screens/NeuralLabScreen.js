import React, { useState, useRef, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  TextInput, 
  ScrollView, 
  Dimensions,
  Animated,
  ActivityIndicator,
  Switch
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { NeuralBlur } from '../components/NeuralBlur';
import Slider from '@react-native-community/slider';
import { useTheme } from '../hooks/useTheme';
import { useNeuralStore } from '../store/useNeuralStore';
import * as Haptics from 'expo-haptics';
import NeuralParticleSystem from '../components/NeuralParticleSystem';
import NeuralShadowView from '../components/NeuralShadowView';

const { width } = Dimensions.get('window');

const ParameterRow = ({ label, value, onValueChange, minimumValue = 0, maximumValue = 1, step = 0.01, unit = '' }) => {
  const { vibe } = useTheme();
  return (
    <View style={styles.paramRow}>
      <View style={styles.paramHeader}>
        <Text style={styles.paramLabel}>{label}</Text>
        <Text style={[styles.paramValue, { color: vibe.primary }]}>{typeof value === 'number' ? value.toFixed(2) : value}{unit}</Text>
      </View>
      <Slider
        style={styles.slider}
        minimumValue={minimumValue}
        maximumValue={maximumValue}
        step={step}
        value={value}
        onSlidingComplete={onValueChange}
        minimumTrackTintColor={vibe.primary}
        maximumTrackTintColor="rgba(255,255,255,0.1)"
        thumbTintColor="#fff"
      />
    </View>
  );
};

const ToggleRow = ({ label, value, onValueChange, icon }) => {
  const { vibe } = useTheme();
  return (
    <View style={styles.toggleRow}>
      <View style={styles.toggleLabelContainer}>
        <Ionicons name={icon} size={20} color={value ? vibe.primary : 'rgba(255,255,255,0.4)'} />
        <Text style={[styles.toggleLabel, { color: value ? '#fff' : 'rgba(255,255,255,0.6)' }]}>{label}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: 'rgba(255,255,255,0.1)', true: vibe.primary + '44' }}
        thumbColor={value ? vibe.primary : '#666'}
      />
    </View>
  );
};

const NeuralLabScreen = ({ navigation }) => {
  const { colors, vibe } = useTheme();
  const { config, updateConfig, updateTranscendence, toggleFlag } = useNeuralStore();
  const [activeTab, setActiveTab] = useState('graphics'); // synthesis, calibration, graphics, transcendence
  
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.05, duration: 2000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const renderSynthesis = () => (
    <View style={styles.tabContent}>
    <NeuralShadowView style={styles.promptCard} shadowProps={{ color: vibe.primary, opacity: 0.4, radius: 20 }}>
      <NeuralBlur intensity={20} tint="dark" style={StyleSheet.absoluteFill}>
        <View style={{ padding: 20 }}>
          <Text style={styles.cardLabel}>AI SENTIENCE PROMPT</Text>
          <TextInput
            style={styles.input}
            placeholder="Manifest a new vibration..."
            placeholderTextColor="rgba(255,255,255,0.3)"
            multiline
          />
          <TouchableOpacity style={styles.generateBtn} onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)}>
            <LinearGradient colors={[vibe.primary, vibe.secondary]} style={styles.generateGradient} start={{x: 0, y: 0}} end={{x: 1, y: 1}}>
              <Ionicons name="sparkles" size={18} color="#fff" />
              <Text style={styles.generateBtnText}>SYNTHESIZE REALITY</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </NeuralBlur>
    </NeuralShadowView>

      <View style={styles.sectionHeaderContainer}>
        <Text style={styles.sectionHeader}>CORE PARAMETERS</Text>
      </View>

      <ParameterRow 
        label="CONSCIOUSNESS GATE" 
        value={config.AI.consciousness_gate} 
        onValueChange={(v) => updateConfig('AI', { consciousness_gate: v })}
      />
      <ParameterRow 
        label="LATENCY THRESHOLD" 
        value={config.CORE.latency_threshold} 
        minimumValue={1}
        maximumValue={50}
        step={1}
        unit="ms"
        onValueChange={(v) => updateConfig('CORE', { latency_threshold: v })}
      />
      
      <ToggleRow 
        label="PREDICTIVE SYNC V3" 
        value={config.CORE.predictive_sync_enabled} 
        icon="flash-outline"
        onValueChange={() => updateConfig('CORE', { predictive_sync_enabled: !config.CORE.predictive_sync_enabled })}
      />
    </View>
  );

  const renderGraphics = () => (
    <View style={styles.tabContent}>
      <Text style={styles.sectionHeader}>RENDERING ENGINE</Text>
      
      <View style={styles.qualityContainer}>
        {['low', 'medium', 'high'].map(q => (
          <TouchableOpacity 
            key={q} 
            style={[styles.qualityPill, config.GRAPHICS?.render_quality === q && { backgroundColor: vibe.primary, borderColor: vibe.primary }]}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); updateConfig('GRAPHICS', { render_quality: q }); }}
          >
            <Text style={[styles.qualityPillText, config.GRAPHICS?.render_quality === q && { color: '#000' }]}>{q.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ParameterRow 
        label="FRAME RATE TARGET" 
        value={config.GRAPHICS?.frame_rate_target || 60} 
        minimumValue={30}
        maximumValue={120}
        step={30}
        unit=" FPS"
        onValueChange={(v) => updateConfig('GRAPHICS', { frame_rate_target: v })}
      />

      <ParameterRow 
        label="PARTICLE LIMIT" 
        value={config.GRAPHICS?.particle_limit || 500} 
        minimumValue={0}
        maximumValue={1000}
        step={50}
        onValueChange={(v) => updateConfig('GRAPHICS', { particle_limit: v })}
      />

      <ToggleRow 
        label="HIGH-FIDELITY BLUR" 
        value={config.GRAPHICS?.blur_enabled || false} 
        icon="sparkles-outline"
        onValueChange={() => updateConfig('GRAPHICS', { blur_enabled: !config.GRAPHICS?.blur_enabled })}
      />
      <ToggleRow 
        label="ANTI-ALIASING" 
        value={config.GRAPHICS?.anti_aliasing_enabled || false} 
        icon="cut-outline"
        onValueChange={() => updateConfig('GRAPHICS', { anti_aliasing_enabled: !config.GRAPHICS?.anti_aliasing_enabled })}
      />
    </View>
  );

  const renderCalibration = () => (
    <View style={styles.tabContent}>
      <Text style={styles.sectionHeader}>SENSORY IMMERSION</Text>
      <ParameterRow 
        label="SPATIAL FREQUENCY" 
        value={config.AUDIO.spatial_frequency} 
        minimumValue={44100}
        maximumValue={192000}
        step={100}
        unit="Hz"
        onValueChange={(v) => updateConfig('AUDIO', { spatial_frequency: v })}
      />
      <ParameterRow 
        label="IMMERSION FACTOR" 
        value={config.AUDIO.immersion_factor} 
        minimumValue={0.5}
        maximumValue={2.5}
        onValueChange={(v) => updateConfig('AUDIO', { immersion_factor: v })}
      />
      
      <ToggleRow 
        label="REVERB HAPTICS" 
        value={config.HAPTICS.reverb_haptics_enabled} 
        icon="pulse-outline"
        onValueChange={() => updateConfig('HAPTICS', { reverb_haptics_enabled: !config.HAPTICS.reverb_haptics_enabled })}
      />
      <ToggleRow 
        label="NEURAL NOISE ISOLATION" 
        value={config.AUDIO.neural_noise_reduction} 
        icon="shield-checkmark-outline"
        onValueChange={() => updateConfig('AUDIO', { neural_noise_reduction: !config.AUDIO.neural_noise_reduction })}
      />
    </View>
  );

  const renderTranscendence = () => (
    <View style={styles.tabContent}>
      <View style={styles.transcendenceHeader}>
        <MaterialCommunityIcons name="atom" size={32} color={vibe.primary} />
        <Text style={styles.transcendenceTitle}>PHASE 6: TRANSCENDENCE</Text>
      </View>
      
      <ParameterRow 
        label="SUB-ATOMIC RENDERING" 
        value={config.DIMENSIONAL_TRANSCENDENCE.sub_atomic_rendering_level} 
        onValueChange={(v) => updateTranscendence('sub_atomic_rendering_level', v)}
      />
      
      <ToggleRow 
        label="NEURAL LINK SYNC" 
        value={config.DIMENSIONAL_TRANSCENDENCE.neural_link_sync_enabled} 
        icon="link-outline"
        onValueChange={(v) => updateTranscendence('neural_link_sync_enabled', !config.DIMENSIONAL_TRANSCENDENCE.neural_link_sync_enabled)}
      />
      <ToggleRow 
        label="OMNI-PRESENCE PROTOCOL" 
        value={config.DIMENSIONAL_TRANSCENDENCE.omni_presence_protocol_active} 
        icon="infinite-outline"
        onValueChange={(v) => updateTranscendence('omni_presence_protocol_active', !config.DIMENSIONAL_TRANSCENDENCE.omni_presence_protocol_active)}
      />

      <NeuralBlur intensity={10} tint="dark" style={styles.warningCard}>
        <Ionicons name="alert-circle" size={20} color="#FFCC00" />
        <Text style={styles.warningText}>EXPERIMENTAL: Transcendence protocols may cause temporal drift in local manifestation planes.</Text>
      </NeuralBlur>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      <LinearGradient colors={['#0a0a0a', '#000']} style={StyleSheet.absoluteFill} />
      <NeuralParticleSystem />
      
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>NEURAL <Text style={{ color: vibe.primary }}>LAB</Text></Text>
          <Animated.View style={[styles.engineBadge, { transform: [{ scale: pulseAnim }], borderColor: vibe.primary + '44' }]}>
            <Text style={[styles.engineBadgeText, { color: vibe.primary }]}>SENTIENCE v{config.VERSION}</Text>
          </Animated.View>
        </View>

        <View style={styles.tabBar}>
          {[
            { id: 'synthesis', label: 'SYNTHESIS', icon: 'flask-outline' },
            { id: 'calibration', label: 'SENSORY', icon: 'options-outline' },
            { id: 'graphics', label: 'GRAPHICS', icon: 'color-filter-outline' },
            { id: 'transcendence', label: 'PHASE 6', icon: 'infinite' }
          ].map(tab => (
            <TouchableOpacity 
              key={tab.id} 
              style={[styles.tabItem, activeTab === tab.id && { borderBottomColor: vibe.primary }]}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setActiveTab(tab.id); }}
            >
              <Ionicons name={tab.icon} size={20} color={activeTab === tab.id ? vibe.primary : 'rgba(255,255,255,0.4)'} />
              <Text style={[styles.tabLabel, { color: activeTab === tab.id ? '#fff' : 'rgba(255,255,255,0.4)' }]}>{tab.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          {activeTab === 'synthesis' && renderSynthesis()}
          {activeTab === 'calibration' && renderCalibration()}
          {activeTab === 'graphics' && renderGraphics()}
          {activeTab === 'transcendence' && renderTranscendence()}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, height: 60 },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '900', letterSpacing: 3, color: '#fff' },
  engineBadge: { backgroundColor: 'rgba(255,255,255,0.03)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1 },
  engineBadgeText: { fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  tabBar: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)', paddingHorizontal: 20 },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 15, borderBottomWidth: 2, borderBottomColor: 'transparent', gap: 6 },
  tabLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  content: { padding: 20, paddingBottom: 100 },
  tabContent: { gap: 20 },
  promptCard: { borderRadius: 24, padding: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', overflow: 'hidden', marginBottom: 10 },
  cardLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 2, color: 'rgba(255,255,255,0.4)', marginBottom: 12 },
  input: { color: '#fff', fontSize: 16, minHeight: 80, textAlignVertical: 'top', marginBottom: 20 },
  generateBtn: { height: 54, borderRadius: 16, overflow: 'hidden' },
  generateGradient: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  generateBtnText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  sectionHeaderContainer: { marginTop: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)', paddingBottom: 8 },
  sectionHeader: { fontSize: 10, fontWeight: '900', letterSpacing: 2, color: 'rgba(255,255,255,0.4)' },
  paramRow: { gap: 12, backgroundColor: 'rgba(255,255,255,0.02)', padding: 15, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  paramHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  paramLabel: { fontSize: 11, fontWeight: '800', color: 'rgba(255,255,255,0.6)', letterSpacing: 1 },
  paramValue: { fontSize: 12, fontWeight: '900' },
  slider: { width: '100%', height: 40 },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.02)', padding: 15, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  toggleLabelContainer: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  toggleLabel: { fontSize: 13, fontWeight: '700', letterSpacing: 0.5 },
  qualityContainer: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  qualityPill: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.03)' },
  qualityPillText: { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  transcendenceHeader: { alignItems: 'center', gap: 10, paddingVertical: 20 },
  transcendenceTitle: { fontSize: 14, fontWeight: '900', letterSpacing: 2, color: '#fff' },
  warningCard: { flexDirection: 'row', gap: 15, backgroundColor: 'rgba(255, 204, 0, 0.05)', padding: 15, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255, 204, 0, 0.1)', marginTop: 20 },
  warningText: { flex: 1, color: '#FFCC00', fontSize: 10, fontWeight: '600', lineHeight: 16 },
});

export default NeuralLabScreen;
