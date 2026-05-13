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
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useTheme } from '../hooks/useTheme';
import { supabase } from '../utils/supabase';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');

const NeuralLabScreen = ({ navigation }) => {
  const { colors, isDark } = useTheme();
  const [activeTool, setActiveTool] = useState('script'); // script, voice, visual
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState('');
  const [metadata, setMetadata] = useState(null);
  
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isGenerating) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.1, duration: 1000, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isGenerating]);

  const handleGenerate = async () => {
    if (!prompt) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsGenerating(true);
    setResult('');
    setMetadata(null);
    
    try {
      const { data, error } = await supabase.functions.invoke('neural-lab-synthesis', {
        body: { prompt, tool: activeTool }
      });

      if (error) throw error;
      
      setResult(data.result);
      setMetadata(data.metadata);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error('Neural Sync Failed:', error);
      alert('Neural link interrupted: ' + error.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const renderToolPill = (id, label, icon) => (
    <TouchableOpacity 
      style={[styles.toolPill, activeTool === id && styles.toolPillActive, { borderColor: colors.border }]}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setActiveTool(id);
        setResult('');
      }}
    >
      <Ionicons name={icon} size={18} color={activeTool === id ? '#fff' : colors.textMuted} />
      <Text style={[styles.toolPillText, { color: activeTool === id ? '#fff' : colors.textMuted }]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      <LinearGradient colors={['#0a0a0a', '#000']} style={StyleSheet.absoluteFill} />
      
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>NEURAL <Text style={{ color: '#FF3399' }}>LAB</Text></Text>
          <View style={styles.engineBadge}>
            <Text style={styles.engineBadgeText}>ENGINE v1.0</Text>
          </View>
          <TouchableOpacity style={styles.headerAction}>
             <MaterialCommunityIcons name="brain" size={24} color="#00CCFF" />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <View style={styles.toolSelector}>
            {renderToolPill('script', 'AI SCRIPT', 'document-text-outline')}
            {renderToolPill('voice', 'NEURAL TTS', 'mic-outline')}
            {renderToolPill('visual', 'AI VIDEO', 'videocam-outline')}
          </View>

          <BlurView intensity={20} tint="dark" style={styles.promptCard}>
            <Text style={styles.cardLabel}>NEURAL PROMPT</Text>
            <TextInput
              style={styles.input}
              placeholder={activeTool === 'script' ? "Describe your vibration's vibe..." : "Enter text for neural synthesis..."}
              placeholderTextColor="rgba(255,255,255,0.3)"
              multiline
              value={prompt}
              onChangeText={setPrompt}
            />
            
            <TouchableOpacity 
              style={[styles.generateBtn, !prompt && { opacity: 0.5 }]} 
              onPress={handleGenerate}
              disabled={isGenerating || !prompt}
            >
              <LinearGradient
                colors={['#FF3399', '#7B2FFF', '#00CCFF']}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
                style={styles.generateGradient}
              >
                {isGenerating ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="sparkles" size={18} color="#fff" />
                    <Text style={styles.generateBtnText}>SYNTHESIZE</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </BlurView>

          {isGenerating && (
             <View style={styles.processingContainer}>
                <Animated.View style={[styles.processingCore, { transform: [{ scale: pulseAnim }] }]}>
                   <LinearGradient
                      colors={['#FF3399', '#00CCFF']}
                      style={styles.coreGradient}
                   />
                </Animated.View>
                <Text style={styles.processingText}>COMMUNING WITH THE NETWORK...</Text>
             </View>
          )}

          {result && (
            <Animated.View style={styles.resultCard}>
              <BlurView intensity={30} tint="dark" style={styles.resultBlur}>
                <View style={styles.resultHeader}>
                  <Text style={styles.resultLabel}>SYNTHESIS COMPLETE</Text>
                  <TouchableOpacity onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}>
                    <Ionicons name="copy-outline" size={18} color="#00CCFF" />
                  </TouchableOpacity>
                </View>
                
                {metadata && (
                  <View style={styles.metadataRow}>
                    {Object.entries(metadata).map(([key, value]) => (
                      <View key={key} style={styles.metadataBadge}>
                        <Text style={styles.metadataKey}>{key.toUpperCase()}:</Text>
                        <Text style={styles.metadataValue}>{value}</Text>
                      </View>
                    ))}
                  </View>
                )}

                <Text style={styles.resultText}>{result}</Text>
                
                <TouchableOpacity style={styles.syncBtn}>
                   <Text style={styles.syncBtnText}>SYNC TO STUDIO</Text>
                   <Ionicons name="cloud-upload-outline" size={16} color="#fff" />
                </TouchableOpacity>
              </BlurView>
            </Animated.View>
          )}

          <View style={styles.infoSection}>
             <Text style={styles.infoTitle}>HOW IT WORKS</Text>
             <Text style={styles.infoDesc}>
                The Neural Lab uses advanced spatial AI to transform your ideas into dimensional content. 
                Combined with our **Neural Text-to-Speech (TTS)** engine, you can create professional videos without ever picking up a camera.
             </Text>
             <View style={styles.featureRow}>
                <View style={styles.featureItem}>
                   <Ionicons name="flash" size={16} color="#FF3399" />
                   <Text style={styles.featureText}>Instant Scripting</Text>
                </View>
                <View style={styles.featureItem}>
                   <Ionicons name="volume-high" size={16} color="#00CCFF" />
                   <Text style={styles.featureText}>Pro Neural Voices</Text>
                </View>
             </View>
          </View>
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
  engineBadge: {
    backgroundColor: 'rgba(255, 51, 153, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 153, 0.2)',
  },
  engineBadgeText: {
    color: '#FF3399',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  headerAction: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 20, paddingBottom: 100 },
  toolSelector: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  toolPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  toolPillActive: { backgroundColor: '#FF3399', borderColor: '#FF3399' },
  toolPillText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  promptCard: { borderRadius: 24, padding: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  cardLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 2, color: 'rgba(255,255,255,0.4)', marginBottom: 12 },
  input: {
    color: '#fff',
    fontSize: 16,
    minHeight: 120,
    textAlignVertical: 'top',
    paddingTop: 0,
    marginBottom: 20,
  },
  generateBtn: { height: 54, borderRadius: 16, overflow: 'hidden' },
  generateGradient: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  generateBtnText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  processingContainer: { marginTop: 40, alignItems: 'center' },
  processingCore: { width: 60, height: 60, borderRadius: 30, overflow: 'hidden' },
  coreGradient: { flex: 1 },
  processingText: { color: '#00CCFF', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginTop: 20 },
  resultCard: { marginTop: 32, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(0, 204, 255, 0.3)' },
  resultBlur: { padding: 24 },
  resultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  resultLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 2, color: '#00CCFF' },
  resultText: { color: '#fff', fontSize: 15, lineHeight: 24 },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 24,
    backgroundColor: 'rgba(255,255,255,0.1)',
    height: 44,
    borderRadius: 12,
  },
  syncBtnText: { color: '#fff', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  infoSection: { marginTop: 48 },
  infoTitle: { fontSize: 10, fontWeight: '900', letterSpacing: 2, color: 'rgba(255,255,255,0.4)', marginBottom: 16 },
  infoDesc: { color: 'rgba(255,255,255,0.6)', fontSize: 14, lineHeight: 22, marginBottom: 24 },
  featureRow: { flexDirection: 'row', gap: 24 },
  featureItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  featureText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  metadataRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  metadataBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 204, 255, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.2)',
  },
  metadataKey: {
    color: 'rgba(0, 204, 255, 0.6)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  metadataValue: {
    color: '#00CCFF',
    fontSize: 9,
    fontWeight: '900',
  }
});

export default NeuralLabScreen;
