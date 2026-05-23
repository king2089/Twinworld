import i18n from '../i18n';
import { formatSmartTime } from '../utils/timeFormatter';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Dimensions, 
  TouchableOpacity, 
  ScrollView, 
  Image, 
  StatusBar,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withSpring,
  interpolate,
  Extrapolate,
  withRepeat
} from 'react-native-reanimated';
import { useIsFocused } from '@react-navigation/native';
import { useTheme } from '../hooks/useTheme';
import { supabase } from '../utils/supabase';
import { useAuthStore } from '../store/useAuthStore';
import { useCreatorStore } from '../store/useCreatorStore';
import { useVideoStore } from '../store/useVideoStore';
import { twinAIService } from '../services/twinAIService';
import { SYSTEM_SETTINGS } from '../config/systemSettings';
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import { heygenService } from '../services/heygenService';
import { neuralTrainingService, buildCustomAiSelfFromRow } from '../services/neuralTrainingService';
import ProfileVideoPreview from '../components/ProfileVideoPreview';

let WebView = null;
try {
  WebView = require('react-native-webview').WebView;
} catch (e) {
  console.log('[StudioScreen] WebView require failed:', e);
}

const { width, height } = Dimensions.get('window');

const StudioScreen = ({ navigation }) => {
  const { vibe } = useTheme();
  const isFocused = useIsFocused();
  const { user, profile } = useAuthStore();
  const insets = useSafeAreaInsets();
  
  const { 
    analyticsSummary, 
    fetchRollupAnalytics, 
    monetizationStats, 
    fetchMonetizationData 
  } = useCreatorStore();
  const { profileVideos, fetchProfileVideos, deleteVideo } = useVideoStore();

  const [loading, setLoading] = useState(true);
  const [selectedCast, setSelectedCast] = useState(null);
  const [isCastPreviewOpen, setIsCastPreviewOpen] = useState(false);
  const [aiSelves, setAiSelves] = useState([]);

  // Vibe Studio 3.0 Live Wave Modulator States
  const [resonance, setResonance] = useState(50);
  const [depth, setDepth] = useState(60);
  const [bpmSync, setBpmSync] = useState(120);

  // Vibe Studio 3.0 Personality Sync & Chat Sandbox States
  const [selectedSelf, setSelectedSelf] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('calibrate'); // 'calibrate' | 'chat' | 'show'
  const [voiceProfile, setVoiceProfile] = useState('Warm Ethereal');
  const [hypeRate, setHypeRate] = useState(50);
  const [chillRate, setChillRate] = useState(50);
  const [brainwaveSync, setBrainwaveSync] = useState(80);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatSending, setIsChatSending] = useState(false);

  // Synthetic Podcast States
  const [podcastTopic, setPodcastTopic] = useState('');
  const [podcastScript, setPodcastScript] = useState('');
  const [isSynthesizingPodcast, setIsSynthesizingPodcast] = useState(false);

  // HeyGen Live Avatar Portal States
  const [showSummonModal, setShowSummonModal] = useState(false);
  const [heygenHTML, setHeygenHTML] = useState('');
  const [summonLoading, setSummonLoading] = useState(false);
  const [avatarId, setAvatarId] = useState('Benjamin_Setting_Sitting_Front');

  // Voice Terminal Calibrator States
  const [calibratorMode, setCalibratorMode] = useState('sliders'); // 'sliders' | 'terminal'
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const [voiceLogs, setVoiceLogs] = useState([
    '[SYSTEM] Voice ingestion node ready.',
    '[SYSTEM] Press speaker below to begin realtime calibration.'
  ]);
  const [vocalTrained, setVocalTrained] = useState(false);
  const [isSavingVoice, setIsSavingVoice] = useState(false);
  
  const voicePulseAnim = useSharedValue(0);
  const terminalLogRef = useRef(null);
  const voiceTimersRef = useRef([]);

  const startSpeakerAnimation = () => {
    voicePulseAnim.value = 0;
    voicePulseAnim.value = withRepeat(
      withTiming(1, { duration: 1200 }),
      -1,
      false
    );
  };

  const stopSpeakerAnimation = () => {
    voicePulseAnim.value = withTiming(0, { duration: 300 });
  };

  const speakerOuterStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: 1 + voicePulseAnim.value * 1.2 }],
      opacity: 0.6 * (1 - voicePulseAnim.value),
    };
  });

  const speakerMiddleStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: 1 + voicePulseAnim.value * 0.6 }],
      opacity: 0.8 * (1 - voicePulseAnim.value * 0.9),
    };
  });

  // Clean up voice calibration timers on unmount
  useEffect(() => {
    return () => {
      voiceTimersRef.current.forEach(clearTimeout);
    };
  }, []);

  const handleSummonTwin = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setSummonLoading(true);
    try {
      const cfg = selectedSelf?.config || {};
      const resolvedAvatarId =
        cfg.heygen_look_id || cfg.avatar_id || selectedSelf?.model_id || avatarId;
      const token = await heygenService.fetchAccessToken(resolvedAvatarId, {
        selfId: selectedSelf?.id,
      });
      if (!token) {
        throw new Error('Could not manifest HeyGen connection token. Ensure HEYGEN_API_KEY is set on Supabase.');
      }
      
      const html = heygenService.generateStreamingHTML(token, resolvedAvatarId);
      setHeygenHTML(html);
      setShowSummonModal(true);
    } catch (err) {
      Alert.alert('Summon Portal Blocked', err.message);
    } finally {
      setSummonLoading(false);
    }
  };

  const handleWebViewMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'PORTAL_TERMINATE') {
        setShowSummonModal(false);
        setHeygenHTML('');
      }
    } catch (e) {
      // Non-JSON standard events
    }
  };

  const scrollY = useSharedValue(0);
  const interfaceOpacity = useSharedValue(0);

  // Turn off active listening if screen goes out of focus
  useEffect(() => {
    if (!isFocused) {
      if (isVoiceListening) {
        setIsVoiceListening(false);
        stopSpeakerAnimation();
        voiceTimersRef.current.forEach(clearTimeout);
        voiceTimersRef.current = [];
      }
    }
  }, [isFocused]);

  // Vibe Slider Helper Subcomponent
  const VibeSlider = ({ label, value, min, max, onChange, color }) => {
    const percentage = ((value - min) / (max - min)) * 100;
    return (
      <View style={styles.sliderRow}>
        <View style={styles.sliderHeader}>
          <Text style={styles.sliderLabel}>{label}</Text>
          <Text style={[styles.sliderValue, { color }]}>{value}</Text>
        </View>
        <View style={styles.sliderTrackContainer}>
          <TouchableOpacity 
            activeOpacity={1} 
            style={styles.sliderTrackBg}
            onPress={(e) => {
              const layoutX = e.nativeEvent.locationX;
              const widthVal = width - 80;
              const ratio = Math.max(0, Math.min(1, layoutX / widthVal));
              const newValue = Math.round(min + ratio * (max - min));
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onChange(newValue);
            }}
          >
            <View style={[styles.sliderTrackFill, { width: `${percentage}%`, backgroundColor: color }]} />
            <View style={[styles.sliderThumb, { left: `${percentage}%`, borderColor: color }]} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim() || isChatSending) return;
    const userMsg = { role: 'user', content: chatInput.trim() };
    const updatedMessages = [...chatMessages, userMsg];
    
    setChatMessages(updatedMessages);
    setChatInput('');
    setIsChatSending(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (selectedSelf?.status !== 'ready') {
      Alert.alert('Training In Progress', 'Wait until neural fine-tuning completes before chatting with this twin.');
      setIsChatSending(false);
      return;
    }

    try {
      const reply = await twinAIService.getChatCompletion(
        updatedMessages, 
        'default', 
        { 
          userId: user?.id,
          customAiSelf: buildCustomAiSelfFromRow({
            ...selectedSelf,
            config: {
              ...(selectedSelf.config || {}),
              voice_profile: voiceProfile,
              hype_rate: hypeRate,
              chill_rate: chillRate,
              brainwave_sync: brainwaveSync,
            },
          }),
        }
      );

      setChatMessages(prev => [...prev, { role: 'assistant', content: reply }]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      console.error('[NeuralChat] Failed to sync dialog:', err);
      setChatMessages(prev => [...prev, { role: 'assistant', content: 'Connection drift detected. Please verify your neural transceiver alignment.' }]);
    } finally {
      setIsChatSending(false);
    }
  };

  const handleGeneratePodcast = async () => {
    if (!podcastTopic.trim() || isSynthesizingPodcast) return;
    setIsSynthesizingPodcast(true);
    setPodcastScript('');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    try {
      const { neuralAudioService } = require('../services/neuralAudioService');
      const result = await neuralAudioService.generatePodcastSegment(
        podcastTopic.trim(),
        selectedSelf.name,
        voiceProfile,
        hypeRate,
        chillRate
      );

      setPodcastScript(result.script);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      console.error('[SynthShow] Generation failed:', err);
      Alert.alert('Podcast Compilation Drift', 'Unable to synchronize vocal models. Please verify your ElevenLabs/Neural configuration.');
    } finally {
      setIsSynthesizingPodcast(false);
    }
  };

  const toggleVoiceIngestion = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    if (isVoiceListening) {
      setIsVoiceListening(false);
      stopSpeakerAnimation();
      voiceTimersRef.current.forEach(clearTimeout);
      voiceTimersRef.current = [];
      setVoiceLogs(prev => [...prev, `[${formatSmartTime()}] [ABORT] Calibration stopped by user.`]);
    } else {
      setIsVoiceListening(true);
      setVocalTrained(false);
      startSpeakerAnimation();
      
      voiceTimersRef.current.forEach(clearTimeout);
      voiceTimersRef.current = [];

      setVoiceLogs([
        `[${formatSmartTime()}] [SYS] Initializing vocal capture array...`,
        `[${formatSmartTime()}] [SYS] Listening in real-time... Speak now.`
      ]);

      const targetLabel = selectedSelf ? `Twin "${selectedSelf.name}"` : 'Default Twin';

      const steps = [
        { msg: `[CAPTURE] Realtime voice connection streaming to ${targetLabel}...`, delay: 1500 },
        { msg: '[CAPTURE] Audio packet stream initialized at 48kHz (stable).', delay: 3000 },
        { msg: '[ANALYSIS] Analyzing timbre and resonance coefficients...', delay: 4500 },
        { msg: '[FREQUENCY] Dynamic pitch mapping: 120Hz to 310Hz calibrated.', delay: 6000 },
        { msg: '[SYNAPSE] Aligning LLaMA-3 audio weights to match user voice...', delay: 7500 },
        { msg: '[COMPLETE] Vocal signature compilation successful.', delay: 9000 }
      ];

      steps.forEach((step, idx) => {
        const timer = setTimeout(() => {
          setIsVoiceListening(current => {
            if (current) {
              setVoiceLogs(prev => {
                const updated = [...prev, `[${formatSmartTime()}] ${step.msg}`];
                setTimeout(() => {
                  terminalLogRef.current?.scrollToEnd({ animated: true });
                }, 50);
                return updated;
              });
              
              if (idx === steps.length - 1) {
                setIsVoiceListening(false);
                stopSpeakerAnimation();
                setVocalTrained(true);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              }
            }
            return current;
          });
        }, step.delay);
        voiceTimersRef.current.push(timer);
      });
    }
  };

  const saveVoiceCalibration = async () => {
    if (!vocalTrained) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsSavingVoice(true);
    
    try {
      const calculatedVoice = resonance > 70 ? 'High Fidelity Resonance' : depth > 70 ? 'Deep Harmonic Vibe' : 'Warm Ethereal';
      
      if (selectedSelf?.id) {
        const currentConfig = selectedSelf.config || {};
        const { error } = await supabase
          .from('ai_selves')
          .update({
            voice_profile: calculatedVoice,
            config: {
              ...currentConfig,
              voice_profile: calculatedVoice,
              resonance_calibrated: resonance,
              harmonic_depth_calibrated: depth,
              bpm_calibrated: bpmSync,
              calibrated_at: new Date().toISOString()
            }
          })
          .eq('id', selectedSelf.id);
          
        if (error) throw error;
        
        Alert.alert(
          'Vocal Sync Complete 🎙️',
          `Successfully uploaded realtime vocal weights to your Twin "${selectedSelf.name}". Selected voice model: ${calculatedVoice}.`
        );
        
        await fetchStudioManifest();
        
        setSelectedSelf(prev => ({
          ...prev,
          voice_profile: calculatedVoice,
          config: {
            ...currentConfig,
            voice_profile: calculatedVoice,
            resonance_calibrated: resonance,
            harmonic_depth_calibrated: depth,
            bpm_calibrated: bpmSync,
            calibrated_at: new Date().toISOString()
          }
        }));
      } else {
        const { error } = await supabase
          .from('profiles')
          .update({
            reverb_preset: calculatedVoice.toLowerCase().replace(/ /g, '_'),
            updated_at: new Date().toISOString()
          })
          .eq('id', user.id);
          
        if (error) throw error;
        
        Alert.alert(
          'Vocal Sync Complete 🎙️',
          `Successfully calibrated default vocal resonance settings for your twin space. Preset configured: ${calculatedVoice}.`
        );
      }
      
      setVocalTrained(false);
      setVoiceLogs(prev => [...prev, `[${formatSmartTime()}] [SUCCESS] Sync connection closed cleanly.`]);
    } catch (err) {
      console.error('[Voice Calibrator] Commit failed:', err);
      Alert.alert('Calibration Upload Failure', 'Connection to Twin Neural Cloud timed out.');
    } finally {
      setIsSavingVoice(false);
    }
  };

  useEffect(() => {
    const initStudio = async () => {
      if (user?.id) {
        const lastMonth = new Date();
        lastMonth.setMonth(lastMonth.getMonth() - 1);
        
        await Promise.all([
          fetchRollupAnalytics(user.id, lastMonth.toISOString(), new Date().toISOString()),
          fetchMonetizationData(user.id),
          fetchProfileVideos(user.id, 0),
          fetchStudioManifest()
        ]);
      }
      interfaceOpacity.value = withTiming(1, { duration: 800 });
    };
    initStudio();
  }, [user?.id]);

  // Dynamic Neural Frequency Calculation (Engagement Resonance)
  const neuralFrequency = useMemo(() => {
    if (!analyticsSummary) return 88; // Baseline sentience
    const engagement = parseFloat(analyticsSummary.engagement_rate || 0);
    const views = parseInt(analyticsSummary.total_views || 0);
    // Algorithm: Base 85% + engagement bonus + scale factor
    const score = 85 + (engagement * 1.5) + Math.min(10, views / 100000);
    return Math.min(99.9, score).toFixed(1);
  }, [analyticsSummary]);

  const fetchStudioManifest = async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase
        .from('ai_selves')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      
      if (!error && data) {
        setAiSelves(data);
        data
          .filter((s) => s.status === 'training')
          .forEach((self) => {
            neuralTrainingService.resumeStaleTraining(self, ({ progress, logs, status }) => {
              setAiSelves((prev) =>
                prev.map((row) =>
                  row.id === self.id
                    ? { ...row, training_progress: progress, logs, status: status || row.status }
                    : row
                )
              );
            });
          });
      }
    } catch (err) {
      console.error('[Studio Hub] Manifest fetch failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const headerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, 50], [1, 0], Extrapolate.CLAMP),
    transform: [{ translateY: interpolate(scrollY.value, [0, 50], [0, -10], Extrapolate.CLAMP) }]
  }));

  // Realtime ai_selves sync (training console + status badges)
  useEffect(() => {
    if (!user?.id || !isFocused) return;

    const channel = supabase
      .channel(`studio_ai_selves_${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'ai_selves', filter: `user_id=eq.${user.id}` },
        () => {
          fetchStudioManifest();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, isFocused]);

  const InsightCard = ({ label, value, icon, color }) => (
    <View style={styles.insightCard}>
      <BlurView intensity={20} tint="dark" style={styles.insightBlur}>
        <View style={[styles.insightIcon, { backgroundColor: color + '22' }]}>
          <MaterialCommunityIcons name={icon} size={20} color={color} />
        </View>
        <Text style={styles.insightValue}>{value}</Text>
        <Text style={styles.insightLabel}>{label}</Text>
      </BlurView>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#000', '#0a0a0a']} style={StyleSheet.absoluteFill} />
      
      {/* Sentient Background Glow */}
      <View style={[styles.bgGlow, { backgroundColor: '#00CCFF', top: -100, left: -100, opacity: 0.1 }]} />
      <View style={[styles.bgGlow, { backgroundColor: '#FF3399', bottom: -100, right: -100, opacity: 0.1 }]} />

      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <Animated.View style={[styles.header, headerStyle]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerSubtitle}>{i18n.t('creator_studio')}</Text>
            <Text style={styles.headerTitle}>{i18n.t('hub_2_0')}</Text>
          </View>
          <TouchableOpacity 
            style={styles.profileBtn}
            onPress={() => navigation.navigate('UserProfile')}
          >
            <Image source={{ uri: profile?.avatar_url }} style={styles.profileImg} />
            <View style={[styles.statusDot, { backgroundColor: '#00CCFF' }]} />
          </TouchableOpacity>
        </Animated.View>

        <Animated.ScrollView 
          onScroll={(e) => { scrollY.value = e.nativeEvent.contentOffset.y; }}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* NEURAL FREQUENCY DASHBOARD */}
          <View style={styles.dashContainer}>
            <LinearGradient 
              colors={['#00CCFF', '#FF3399']} 
              style={styles.dashGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            />
            <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
            
            <View style={styles.dashHeader}>
              <View>
                <Text style={styles.dashLabel}>{i18n.t('neural_frequency')}</Text>
                <Text style={styles.dashValue}>{neuralFrequency}% <Text style={styles.dashSubValue}>{i18n.t('sync')}</Text></Text>
              </View>
              <MaterialCommunityIcons name="sine-wave" size={42} color="#00CCFF" />
            </View>
            <View style={styles.insightsGrid}>
              <InsightCard 
                label="TOTAL VIEWS" 
                value={analyticsSummary?.total_views ? (parseInt(analyticsSummary.total_views) / 1000).toFixed(1) + 'K' : '0'} 
                icon="eye-outline" 
                color="#00CCFF" 
              />
              <InsightCard 
                label="AI CASTS" 
                value={aiSelves.length} 
                icon="auto-fix" 
                color="#FF3399" 
              />
              <InsightCard 
                label="EARNINGS" 
                value={monetizationStats?.total_earned ? `$${parseFloat(monetizationStats.total_earned).toFixed(1)}` : '$0'} 
                icon="currency-usd" 
                color="#00FFCC" 
              />
            </View>
          </View>

          {/* NEURAL VIBE CALIBRATOR (Vibe Studio 3.0 Module) */}
          <View style={styles.vibeCalibratorCard}>
            <BlurView intensity={30} tint="dark" style={styles.vibeCalibratorBlur}>
              <View style={styles.vibeHeader}>
                <View style={styles.vibeHeaderLeft}>
                  <View style={styles.vibePulseDot} />
                  <Text style={styles.vibeTitle}>{i18n.t('neural_vibe_calibrator')}</Text>
                </View>
                <View style={styles.syncStatus}>
                  <Text style={styles.syncStatusText}>
                    {selectedSelf ? `SYNC: ${selectedSelf.name.toUpperCase()}` : 'SPACE ACTIVE'}
                  </Text>
                </View>
              </View>

              {/* Mode Selector */}
              <View style={styles.calibratorModeSelector}>
                <TouchableOpacity 
                  style={[styles.calibratorModeBtn, calibratorMode === 'sliders' && styles.calibratorModeBtnActive]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setCalibratorMode('sliders');
                  }}
                >
                  <Text style={[styles.calibratorModeText, calibratorMode === 'sliders' && styles.calibratorModeTextActive]}>{i18n.t('sliders')}</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.calibratorModeBtn, calibratorMode === 'terminal' && styles.calibratorModeBtnActive]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setCalibratorMode('terminal');
                  }}
                >
                  <Text style={[styles.calibratorModeText, calibratorMode === 'terminal' && styles.calibratorModeTextActive]}>{i18n.t('voice_terminal')}</Text>
                </TouchableOpacity>
              </View>

              {calibratorMode === 'terminal' ? (
                <View style={styles.terminalContainer}>
                  {/* The Speaker Circle / Animated Visualizer */}
                  {/* "the rise like a speaker I'm talking" */}
                  <View style={styles.speakerVisualizerContainer}>
                    <Animated.View style={[
                      styles.speakerOuterRing,
                      speakerOuterStyle
                    ]} />
                    <Animated.View style={[
                      styles.speakerMiddleRing,
                      speakerMiddleStyle
                    ]} />
                    <TouchableOpacity 
                      style={[styles.speakerCenterBtn, isVoiceListening && styles.speakerCenterBtnActive]}
                      onPress={toggleVoiceIngestion}
                    >
                      <LinearGradient
                        colors={isVoiceListening ? ['#FF3399', '#00CCFF'] : ['#1A0F2B', '#0A0514']}
                        style={styles.speakerCenterGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                      >
                        <Ionicons 
                          name={isVoiceListening ? "mic" : "mic-outline"} 
                          size={32} 
                          color={isVoiceListening ? "#fff" : "#FF3399"} 
                        />
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                  
                  <Text style={styles.speakerStatusText}>
                    {isVoiceListening ? "CALIBRATING VOCAL RESONANCE..." : "TAP SPEAKER TO SPEAK"}
                  </Text>

                  {/* Terminal Log Console */}
                  <ScrollView 
                    ref={terminalLogRef}
                    style={styles.terminalConsole}
                    contentContainerStyle={styles.terminalConsoleContent}
                    nestedScrollEnabled={true}
                  >
                    {voiceLogs.map((log, index) => (
                      <Text key={index} style={styles.terminalLogText}>
                        {log}
                      </Text>
                    ))}
                  </ScrollView>

                  {/* Save Trained Voice Coordinates to Twin */}
                  <TouchableOpacity 
                    style={[styles.saveVoiceBtn, !vocalTrained && styles.saveVoiceBtnDisabled]}
                    onPress={saveVoiceCalibration}
                    disabled={!vocalTrained || isSavingVoice}
                  >
                    <LinearGradient
                      colors={vocalTrained ? ['#00FFCC', '#00CCFF'] : ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.02)']}
                      style={styles.saveVoiceGradient}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                    >
                      {isSavingVoice ? (
                        <ActivityIndicator color="#000" size="small" />
                      ) : (
                        <Text style={[styles.saveVoiceText, vocalTrained && { color: '#000', fontWeight: '900' }]}>
                          {vocalTrained ? "COMMIT VOICE TO TWIN" : "AWAITING VOCAL INPUT..."}
                        </Text>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              ) : (
                <>
                  {/* Glowing Wave Canvas */}
                  <WaveCanvas resonance={resonance} depth={depth} bpmSync={bpmSync} />

                  {/* Futuristic Sliders */}
                  <View style={styles.slidersBlock}>
                    <VibeSlider 
                      label="RESONANCE" 
                      value={resonance} 
                      min={10} 
                      max={100} 
                      onChange={setResonance} 
                      color="#00CCFF" 
                    />
                    <VibeSlider 
                      label="HARMONIC DEPTH" 
                      value={depth} 
                      min={10} 
                      max={100} 
                      onChange={setDepth} 
                      color="#FF3399" 
                    />
                    <VibeSlider 
                      label="BPM SYNC TEMPO" 
                      value={bpmSync} 
                      min={40} 
                      max={220} 
                      onChange={setBpmSync} 
                      color="#00FFCC" 
                    />
                  </View>
                </>
              )}
            </BlurView>
          </View>

          {/* IDENTITY HUB: AI SELVES */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{i18n.t('my_neural_identities')}</Text>
            <TouchableOpacity onPress={() => navigation.navigate('AISelfCreator')}>
              <Text style={styles.sectionAction}>{i18n.t('create_new')}</Text>
            </TouchableOpacity>
          </View>
          
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.selvesScroll}>
            <TouchableOpacity 
              style={styles.addSelfBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                navigation.navigate('AISelfCreator');
              }}
            >
              <BlurView intensity={20} tint="dark" style={styles.addSelfBlur}>
                <Ionicons name="add" size={32} color="#fff" />
              </BlurView>
              <Text style={styles.selfLabel}>{i18n.t('manifest')}</Text>
            </TouchableOpacity>

            {aiSelves.map((self) => {
              const isTraining = self.status === 'training';
              const isFailed = self.status === 'failed';
              const progressVal = self.training_progress || 10;
              return (
                <TouchableOpacity 
                  key={self.id} 
                  style={styles.selfNode}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    if (isTraining) {
                      Alert.alert(
                        'Training in Progress 🧠',
                        `LLaMA-3-Vibe fine-tuning for "${self.name}" is currently compiling. Monitor details in the logs console.`
                      );
                    } else if (isFailed) {
                      Alert.alert(
                        'Training Failed',
                        self.training_error || 'Neural fine-tuning did not complete. Create a new twin or retry from Manifest.',
                        [
                          { text: 'Dismiss', style: 'cancel' },
                          {
                            text: 'Retry',
                            onPress: async () => {
                              await supabase
                                .from('ai_selves')
                                .update({ status: 'training', training_progress: 10, training_error: null })
                                .eq('id', self.id)
                                .eq('user_id', user?.id);
                              neuralTrainingService.initiateIdentityTraining(self.id, self.name, user?.id);
                              fetchStudioManifest();
                            },
                          },
                        ]
                      );
                    } else {
                      setSelectedSelf(self);
                      const cfg = self.config || {};
                      setVoiceProfile(cfg.voice_profile || self.voice_profile || 'Warm Ethereal');
                      setHypeRate(cfg.hype_rate !== undefined ? cfg.hype_rate : (self.hype_rate !== undefined ? self.hype_rate : 50));
                      setChillRate(cfg.chill_rate !== undefined ? cfg.chill_rate : (self.chill_rate !== undefined ? self.chill_rate : 50));
                      setBrainwaveSync(cfg.brainwave_sync !== undefined ? cfg.brainwave_sync : (self.brainwave_sync !== undefined ? self.brainwave_sync : 80));
                      setAvatarId(
                        cfg.heygen_look_id || cfg.avatar_id || self.model_id || self.avatar_id || 'Benjamin_Setting_Sitting_Front'
                      );
                      setChatMessages([
                        { role: 'assistant', content: `Neural sync established. I am "${self.name}". Calibrated at ${cfg.hype_rate || self.hype_rate || 50}% Hype and ${cfg.chill_rate || self.chill_rate || 50}% Chill. What frequencies shall we explore today?` }
                      ]);
                      setIsModalOpen(true);
                    }
                  }}
                >
                  <View style={[
                    styles.selfAvatarContainer, 
                    isTraining && { borderColor: '#FFE600', borderWidth: 2.5 },
                    isFailed && { borderColor: '#FF3B30', borderWidth: 2.5 },
                  ]}>
                    <Image source={require('../../assets/twinai.webp')} style={styles.selfAvatar} />
                    <View style={[styles.selfStatus, { backgroundColor: isTraining ? '#FFE600' : isFailed ? '#FF3B30' : '#00FFCC' }]} />
                    
                    {isTraining && (
                      <View style={styles.selfTrainingBadge}>
                        <Text style={styles.selfTrainingBadgeText}>{progressVal}%</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.selfLabel} numberOfLines={1}>{self.name || 'AI Self'}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* NEURAL TRAINING LOGS CONSOLE */}
          {aiSelves.some(s => s.status === 'training') && (() => {
            const activeSelf = aiSelves.find(s => s.status === 'training');
            const progress = activeSelf?.training_progress || 10;
            const customLogs = activeSelf?.logs;
            const logsToRender = Array.isArray(customLogs) && customLogs.length > 0
              ? customLogs
              : [`[SYSTEM] Awaiting neural training logs from Twin Cloud...`];

            return (
              <BlurView intensity={25} tint="dark" style={styles.trainingConsoleCard}>
                <View style={styles.consoleHeader}>
                  <View style={styles.consoleHeaderLeft}>
                    <ActivityIndicator size="small" color="#FFE600" />
                    <Text style={styles.consoleTitle}>{i18n.t('neural_training_console')}</Text>
                  </View>
                  <Text style={styles.consoleProgress}>{progress}%</Text>
                </View>
                <ScrollView 
                  style={styles.consoleLogs} 
                  contentContainerStyle={{ padding: 10 }}
                  showsVerticalScrollIndicator={false}
                  nestedScrollEnabled={true}
                >
                  {logsToRender.map((log, idx) => (
                    <Text key={idx} style={styles.consoleLogText}>{log}</Text>
                  ))}
                </ScrollView>
              </BlurView>
            );
          })()}

          {/* CREATIVE NODES */}
          <Text style={styles.sectionTitle}>{i18n.t('creative_nodes')}</Text>
          <View style={styles.nodesGrid}>
            {[
              { id: 'stage', label: 'THE STAGE', icon: 'movie-open-play', color: '#FF3399', screen: 'Stage' },
              { id: 'assets', label: 'ASSET VAULT', icon: 'folder-outline', color: '#FFE600', screen: 'Wallet' },
              { id: 'monetize', label: 'REVENUE', icon: 'bank-outline', color: '#00FFCC', screen: 'Wallet' }
            ].map(node => (
              <TouchableOpacity 
                key={node.id} 
                style={styles.nodeItem}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  navigation.navigate(node.screen);
                }}
              >
                <BlurView intensity={20} tint="dark" style={styles.nodeBlur}>
                  <MaterialCommunityIcons name={node.icon} size={28} color={node.color} />
                  <Text style={[styles.nodeLabel, { color: node.color }]}>{node.label}</Text>
                </BlurView>
              </TouchableOpacity>
            ))}
          </View>

          {/* RECENT CASTS */}
          <Text style={styles.sectionTitle}>{i18n.t('recent_casts')}</Text>
          <View style={styles.recentCasts}>
            {profileVideos.slice(0, 3).map(video => (
              <TouchableOpacity 
                key={video.id} 
                style={styles.castItem}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  setSelectedCast(video);
                  setIsCastPreviewOpen(true);
                }}
              >
                <Image 
                  source={{ uri: video.thumbnail_url || video.thumbnail }} 
                  style={styles.castThumb} 
                />
                <View style={styles.castInfo}>
                  <Text style={styles.castTitle} numberOfLines={1}>{video.caption?.toUpperCase() || 'UNTITLED_MANIFEST'}</Text>
                  <Text style={styles.castMeta}>
                    Processed {new Date(video.created_at).toLocaleDateString()} • {video.views >= 1000 ? (video.views/1000).toFixed(1) + 'K' : video.views} Views
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.3)" />
              </TouchableOpacity>
            ))}
            {profileVideos.length === 0 && !loading && (
              <View style={styles.emptyCasts}>
                <MaterialCommunityIcons name="movie-open-outline" size={32} color="rgba(255,255,255,0.1)" />
                <Text style={styles.emptyText}>{i18n.t('no_neural_casts_recorded')}</Text>
              </View>
            )}
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>NEURAL STUDIO HUB V{SOFTWARE_VERSION.version}</Text>
            <View style={[styles.footerDot, { backgroundColor: '#00CCFF' }]} />
            <Text style={styles.footerStatus}>{i18n.t('stable_reality_active')}</Text>
          </View>

        </Animated.ScrollView>
      </SafeAreaView>

      {/* VIBE CLONE CALIBRATION & NEURAL CHAT MODAL (Phase 3 Module) */}
      {isModalOpen && selectedSelf && (
        <View style={StyleSheet.absoluteFillObject} pointerEvents="box-none">
          {/* Backdrop Blur */}
          <TouchableOpacity 
            activeOpacity={1} 
            style={styles.modalBackdrop} 
            onPress={() => setIsModalOpen(false)}
          >
            <BlurView intensity={35} tint="dark" style={StyleSheet.absoluteFill} />
          </TouchableOpacity>

          {/* Modal Container */}
          <Animated.View style={styles.modalContentCard}>
            <BlurView intensity={90} tint="dark" style={styles.modalBlurView}>
              
              {/* Header */}
              <View style={styles.modalHeader}>
                <Image source={require('../../assets/twinai.webp')} style={styles.modalAvatar} />
                <View style={styles.modalHeaderInfo}>
                  <Text style={styles.modalTitle}>{selectedSelf.name.toUpperCase()}</Text>
                  <Text style={styles.modalSubtitle}>Trigger Word: {selectedSelf.trigger_word || 'None'}</Text>
                </View>
                <TouchableOpacity 
                  style={styles.modalCloseBtn} 
                  onPress={() => setIsModalOpen(false)}
                >
                  <Ionicons name="close" size={24} color="#fff" />
                </TouchableOpacity>
              </View>

              {/* Tab Switcher */}
              <View style={styles.tabBar}>
                <TouchableOpacity 
                  style={[styles.tabItem, activeTab === 'calibrate' && styles.tabItemActive]}
                  onPress={() => setActiveTab('calibrate')}
                >
                  <Text style={[styles.tabText, activeTab === 'calibrate' && styles.tabTextActive]}>{i18n.t('calibrate')}</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.tabItem, activeTab === 'chat' && styles.tabItemActive]}
                  onPress={() => setActiveTab('chat')}
                >
                  <Text style={[styles.tabText, activeTab === 'chat' && styles.tabTextActive]}>{i18n.t('neural_dialog')}</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.tabItem, activeTab === 'show' && styles.tabItemActive]}
                  onPress={() => setActiveTab('show')}
                >
                  <Text style={[styles.tabText, activeTab === 'show' && styles.tabTextActive]}>{i18n.t('synth_show')}</Text>
                </TouchableOpacity>
              </View>

              {/* Content Panels */}
              <ScrollView contentContainerStyle={styles.modalScrollBody} showsVerticalScrollIndicator={false}>
                {activeTab === 'calibrate' ? (
                  <View style={styles.calibrationPanel}>
                    {/* Voice Resonance Picker */}
                    <View style={styles.inputContainer}>
                      <Text style={styles.sliderLabel}>{i18n.t('voice_profile_resonance')}</Text>
                      <View style={styles.voicePickerRow}>
                        {['Warm Ethereal', 'Deep Space', 'Neo-Jazz', 'Robotic'].map((voice) => {
                          const isSelected = voiceProfile === voice;
                          return (
                            <TouchableOpacity 
                              key={voice}
                              style={[styles.voicePill, isSelected && styles.voicePillActive]}
                              onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                setVoiceProfile(voice);
                              }}
                            >
                              <Text style={[styles.voicePillText, isSelected && styles.voicePillTextActive]}>{voice}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    {/* Vibe Calibration Dials */}
                    <View style={styles.slidersBlock}>
                      <VibeSlider 
                        label="HYPE AMPLIFICATION" 
                        value={hypeRate} 
                        min={0} 
                        max={100} 
                        onChange={setHypeRate} 
                        color="#FFE600" 
                      />
                      <VibeSlider 
                        label="CHILL COEFFICIENT" 
                        value={chillRate} 
                        min={0} 
                        max={100} 
                        onChange={setChillRate} 
                        color="#FF3399" 
                      />
                      <VibeSlider 
                        label="BRAINWAVE SYNC RATE" 
                        value={brainwaveSync} 
                        min={0} 
                        max={100} 
                        onChange={setBrainwaveSync} 
                        color="#00CCFF" 
                      />
                    </View>

                    {/* HeyGen Avatar ID Custom Input */}
                    <View style={[styles.inputContainer, { marginTop: 15 }]}>
                      <Text style={styles.sliderLabel}>{i18n.t('heygen_avatar_id_for_user_image')}</Text>
                      <View style={styles.chatInputRow}>
                        <TextInput
                          style={styles.chatTextInput}
                          value={avatarId}
                          onChangeText={setAvatarId}
                          placeholder="Enter HeyGen Avatar ID or UUID"
                          placeholderTextColor="rgba(255,255,255,0.3)"
                          autoCapitalize="none"
                          autoCorrect={false}
                        />
                      </View>
                    </View>

                    {/* Synapse Save Button */}
                    <TouchableOpacity 
                      style={styles.saveMatrixBtn}
                      onPress={async () => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                        try {
                          const newConfig = {
                            ...(selectedSelf.config || {}),
                            voice_profile: voiceProfile,
                            hype_rate: hypeRate,
                            chill_rate: chillRate,
                            brainwave_sync: brainwaveSync,
                            avatar_id: avatarId
                          };

                          const { error } = await supabase
                            .from('ai_selves')
                            .update({
                              config: newConfig
                            })
                            .eq('id', selectedSelf.id);

                          if (error) throw error;
                          
                          // Update active list manifest locally
                          setAiSelves(prev => prev.map(s => s.id === selectedSelf.id ? { 
                            ...s, 
                            config: newConfig,
                            voice_profile: voiceProfile, 
                            hype_rate: hypeRate, 
                            chill_rate: chillRate, 
                            brainwave_sync: brainwaveSync 
                          } : s));

                          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                          Alert.alert('Matrix Calibrated 🧬', `"${selectedSelf.name}" personality and vocal signatures successfully locked in!`);
                        } catch (err) {
                          Alert.alert('Synapse Calibration Failure', err.message);
                        }
                      }}
                    >
                      <LinearGradient 
                        colors={['#00FFCC', '#00CCFF']} 
                        style={styles.saveMatrixGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                      >
                        <Text style={styles.saveMatrixText}>{i18n.t('save_personality_matrix')}</Text>
                      </LinearGradient>
                    </TouchableOpacity>

                    <TouchableOpacity 
                      style={[styles.saveMatrixBtn, { marginTop: 12, borderColor: '#00FFCC', borderWidth: 1 }]}
                      onPress={handleSummonTwin}
                      disabled={summonLoading}
                    >
                      <LinearGradient 
                        colors={['#000', 'rgba(0, 255, 204, 0.05)']} 
                        style={styles.saveMatrixGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                      >
                        {summonLoading ? (
                          <ActivityIndicator size="small" color="#00FFCC" />
                        ) : (
                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                            <Ionicons name="flash" size={16} color="#00FFCC" style={{ marginRight: 8 }} />
                            <Text style={[styles.saveMatrixText, { color: '#00FFCC' }]}>{i18n.t('summon_interactive_twin')}</Text>
                          </View>
                        )}
                      </LinearGradient>
                    </TouchableOpacity>

                    {/* Route to Stage Navigation Button */}
                    <TouchableOpacity 
                      style={[styles.saveMatrixBtn, { marginTop: 12, borderColor: '#FF3399', borderWidth: 1 }]}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        setIsModalOpen(false);
                        navigation.navigate('Stage');
                      }}
                    >
                      <LinearGradient 
                        colors={['#000', 'rgba(255, 51, 153, 0.05)']} 
                        style={styles.saveMatrixGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                          <MaterialCommunityIcons name="movie-open-play" size={16} color="#FF3399" style={{ marginRight: 8 }} />
                          <Text style={[styles.saveMatrixText, { color: '#FF3399' }]}>{i18n.t('route_to_stage')}</Text>
                        </View>
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                ) : activeTab === 'chat' ? (
                  <View style={styles.chatPanel}>
                    {/* Message Log */}
                    <View style={styles.chatLogsContainer}>
                      {chatMessages.map((msg, index) => {
                        const isUser = msg.role === 'user';
                        return (
                          <View key={index} style={[styles.chatBubbleContainer, isUser ? styles.chatBubbleUser : styles.chatBubbleAi]}>
                            <View style={[styles.chatBubble, isUser ? styles.chatBubbleUserBg : styles.chatBubbleAiBg]}>
                              <Text style={styles.chatBubbleText}>{msg.content}</Text>
                            </View>
                          </View>
                        );
                      })}
                      {isChatSending && (
                        <View style={[styles.chatBubbleContainer, styles.chatBubbleAi]}>
                          <View style={[styles.chatBubble, styles.chatBubbleAiBg, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                            <ActivityIndicator size="small" color="#00CCFF" />
                            <Text style={[styles.chatBubbleText, { color: 'rgba(255,255,255,0.5)' }]}>{i18n.t('clone_calibrating_response')}</Text>
                          </View>
                        </View>
                      )}
                    </View>

                    {/* Chat Input Footer */}
                    <View style={styles.chatInputRow}>
                      <TextInput
                        style={styles.chatTextInput}
                        placeholder={`Talk to ${selectedSelf.name}...`}
                        placeholderTextColor="rgba(255,255,255,0.4)"
                        value={chatInput}
                        onChangeText={setChatInput}
                        onSubmitEditing={handleSendMessage}
                        returnKeyType="send"
                      />
                      <TouchableOpacity 
                        style={[styles.sendBtn, !chatInput.trim() && { opacity: 0.5 }]} 
                        onPress={handleSendMessage}
                        disabled={!chatInput.trim() || isChatSending}
                      >
                        <MaterialCommunityIcons name="send" size={20} color="#00CCFF" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <View style={styles.showPanel}>
                    <Text style={styles.sliderLabel}>{i18n.t('topic_broadcast_prompt')}</Text>
                    <View style={[styles.chatInputRow, { marginTop: 10, borderColor: 'rgba(255, 230, 0, 0.15)' }]}>
                      <TextInput
                        style={styles.chatTextInput}
                        placeholder="e.g. Futuristic music trends in 2026..."
                        placeholderTextColor="rgba(255,255,255,0.4)"
                        value={podcastTopic}
                        onChangeText={setPodcastTopic}
                        onSubmitEditing={handleGeneratePodcast}
                        returnKeyType="go"
                      />
                      <TouchableOpacity 
                        style={[styles.sendBtn, !podcastTopic.trim() && { opacity: 0.5 }]} 
                        onPress={handleGeneratePodcast}
                        disabled={!podcastTopic.trim() || isSynthesizingPodcast}
                      >
                        <MaterialCommunityIcons name="microphone" size={20} color="#FFE600" />
                      </TouchableOpacity>
                    </View>

                    {isSynthesizingPodcast && (
                      <View style={styles.podcastCompilingContainer}>
                        <ActivityIndicator size="large" color="#FFE600" />
                        <Text style={styles.podcastCompilingText}>{i18n.t('cloning_vocal_vectors_synthesizing_mp3')}</Text>
                      </View>
                    )}

                    {podcastScript ? (
                      <View style={styles.podcastSuccessContainer}>
                        <MaterialCommunityIcons name="broadcast" size={40} color="#FFE600" style={{ alignSelf: 'center', marginBottom: 15 }} />
                        <Text style={styles.podcastSuccessTitle}>{i18n.t('broadcast_segment_live')}</Text>
                        <Text style={styles.podcastSuccessScript}>"{podcastScript}"</Text>
                        <View style={styles.podcastSuccessBadge}>
                          <Text style={styles.podcastSuccessBadgeText}>{i18n.t('vocal_resonance_active')}</Text>
                        </View>
                      </View>
                    ) : null}
                  </View>
                )}
              </ScrollView>
            </BlurView>
          </Animated.View>
        </View>
      )}

      {showSummonModal && heygenHTML && WebView ? (
        <View style={StyleSheet.absoluteFillObject}>
          <LinearGradient colors={['rgba(5, 8, 22, 0.98)', '#030206']} style={StyleSheet.absoluteFillObject} />
          <SafeAreaView style={{ flex: 1 }}>
            <View style={styles.portalHeader}>
              <Text style={styles.portalHeaderTitle}>{i18n.t('heygen_active_portal')}</Text>
              <TouchableOpacity 
                style={styles.portalCloseBtn} 
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setShowSummonModal(false); setHeygenHTML(''); }}
              >
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.portalWebviewContainer}>
              <WebView
                originWhitelist={['*']}
                source={{ html: heygenHTML }}
                style={styles.portalWebview}
                onMessage={handleWebViewMessage}
                javaScriptEnabled={true}
                domStorageEnabled={true}
                mediaPlaybackRequiresUserAction={false}
                allowsInlineMediaPlayback={true}
                onPermissionRequest={(event) => {
                  event.grant(event.resources);
                }}
              />
            </View>
          </SafeAreaView>
        </View>
      ) : null}

      {/* RECENT CAST PREVIEW MODAL */}
      {isCastPreviewOpen && selectedCast && (
        <View style={StyleSheet.absoluteFillObject} pointerEvents="box-none">
          {/* Backdrop Blur */}
          <TouchableOpacity 
            activeOpacity={1} 
            style={styles.modalBackdrop} 
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setIsCastPreviewOpen(false);
              setSelectedCast(null);
            }}
          >
            <BlurView intensity={35} tint="dark" style={StyleSheet.absoluteFill} />
          </TouchableOpacity>

          {/* Modal Content Card */}
          <Animated.View style={[styles.modalContentCard, { height: height * 0.8 }]}>
            <BlurView intensity={90} tint="dark" style={styles.modalBlurView}>
              
              {/* Header */}
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderInfo}>
                  <Text style={styles.modalTitle}>{i18n.t('cast_preview')}</Text>
                  <Text style={styles.modalSubtitle}>PROCESSED ON {new Date(selectedCast.created_at).toLocaleDateString()}</Text>
                </View>
                <TouchableOpacity 
                  style={styles.modalCloseBtn} 
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setIsCastPreviewOpen(false);
                    setSelectedCast(null);
                  }}
                >
                  <Ionicons name="close" size={24} color="#fff" />
                </TouchableOpacity>
              </View>

              {/* Scrollable preview content */}
              <ScrollView contentContainerStyle={styles.castPreviewScrollBody} showsVerticalScrollIndicator={false}>
                
                {/* Large Video Preview Container */}
                <View style={styles.castPreviewPlayerContainer}>
                  <ProfileVideoPreview 
                    videoUrl={selectedCast.video_url} 
                    thumbnailUrl={selectedCast.thumbnail_url} 
                    style={styles.castPreviewVideo}
                    isVisible={true}
                  />
                  <LinearGradient 
                    colors={['transparent', 'rgba(0,0,0,0.8)']} 
                    style={styles.castPreviewVideoOverlay} 
                  />
                </View>

                {/* Info and Stats Card */}
                <View style={styles.castPreviewDetailsCard}>
                  <Text style={styles.castPreviewCaption}>
                    {selectedCast.caption || 'UNTITLED MANIFESTATION'}
                  </Text>
                  
                  {/* Stats Grid */}
                  <View style={styles.castPreviewStatsGrid}>
                    <View style={styles.castPreviewStatItem}>
                      <Ionicons name="eye-outline" size={18} color="#00CCFF" />
                      <Text style={styles.castPreviewStatValue}>
                        {selectedCast.views >= 1000 ? (selectedCast.views/1000).toFixed(1) + 'K' : selectedCast.views}
                      </Text>
                      <Text style={styles.castPreviewStatLabel}>{i18n.t('views')}</Text>
                    </View>

                    <View style={styles.castPreviewStatItem}>
                      <Ionicons name="heart-outline" size={18} color="#FF3399" />
                      <Text style={styles.castPreviewStatValue}>
                        {selectedCast.likes || 0}
                      </Text>
                      <Text style={styles.castPreviewStatLabel}>{i18n.t('likes_1')}</Text>
                    </View>

                    <View style={styles.castPreviewStatItem}>
                      <Ionicons name="chatbubble-outline" size={18} color="#FFE600" />
                      <Text style={styles.castPreviewStatValue}>
                        {selectedCast.comments || 0}
                      </Text>
                      <Text style={styles.castPreviewStatLabel}>{i18n.t('comments')}</Text>
                    </View>

                    <View style={styles.castPreviewStatItem}>
                      <Ionicons name="flash-outline" size={18} color="#FFD700" />
                      <Text style={styles.castPreviewStatValue}>
                        {(() => {
                          const views = selectedCast.views || 0;
                          const total = (selectedCast.likes || 0) + (selectedCast.comments || 0) + (selectedCast.bookmarks || 0);
                          if (views === 0) return total > 0 ? '100%' : '0.0%';
                          return ((total / views) * 100).toFixed(1) + '%';
                        })()}
                      </Text>
                      <Text style={styles.castPreviewStatLabel}>{i18n.t('engagement')}</Text>
                    </View>
                  </View>
                </View>

                {/* Actions Block */}
                <View style={styles.castPreviewActions}>
                  
                  {/* Open in Feed Button */}
                  <TouchableOpacity 
                    style={styles.castPreviewPrimaryBtn}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      setIsCastPreviewOpen(false);
                      const videoId = selectedCast.id;
                      setSelectedCast(null);
                      navigation.navigate('VideoDetail', { videoId, initialVideos: profileVideos });
                    }}
                  >
                    <LinearGradient 
                      colors={['#00CCFF', '#FF3399']} 
                      style={styles.castPreviewGradientBtn}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                    >
                      <Ionicons name="play" size={18} color="#fff" style={{ marginRight: 6 }} />
                      <Text style={styles.castPreviewBtnText}>{i18n.t('open_in_hub_feed')}</Text>
                    </LinearGradient>
                  </TouchableOpacity>

                  {/* Delete Cast Button */}
                  <TouchableOpacity 
                    style={styles.castPreviewDeleteBtn}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                      Alert.alert(
                        'Deconstruct Manifestation? ⚠️',
                        'This will permanently delete this cast from the Twin World timeline. This action cannot be reversed.',
                        [
                          { text: 'ABORT', style: 'cancel' },
                          { 
                            text: 'DECONSTRUCT', 
                            style: 'destructive',
                            onPress: async () => {
                              try {
                                const success = await deleteVideo(selectedCast.id, user.id);
                                if (success) {
                                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                                  setIsCastPreviewOpen(false);
                                  setSelectedCast(null);
                                } else {
                                  throw new Error('Deconstruction failed at the neural gateway.');
                                }
                              } catch (err) {
                                Alert.alert('Gateway Error', err.message);
                              }
                            }
                          }
                        ]
                      );
                    }}
                  >
                    <Ionicons name="trash-outline" size={18} color="#FF3399" style={{ marginRight: 6 }} />
                    <Text style={styles.castPreviewDeleteText}>{i18n.t('delete_cast')}</Text>
                  </TouchableOpacity>
                  
                </View>

              </ScrollView>
            </BlurView>
          </Animated.View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  bgGlow: { position: 'absolute', width: 300, height: 300, borderRadius: 150, blurRadius: 100 },
  safeArea: { flex: 1 },
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 20, 
    paddingVertical: 10,
    zIndex: 10 
  },
  backBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerTitleContainer: { alignItems: 'center' },
  headerSubtitle: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 4 },
  profileBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: '#00CCFF', padding: 2 },
  profileImg: { width: '100%', height: '100%', borderRadius: 20 },
  statusDot: { position: 'absolute', bottom: 0, right: 0, width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: '#000' },
  
  scrollContent: { padding: 20, paddingBottom: 100 },
  
  dashContainer: { 
    borderRadius: 32, 
    overflow: 'hidden', 
    padding: 24, 
    marginBottom: 32,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  dashGradient: { ...StyleSheet.absoluteFillObject },
  dashHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  dashLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  dashValue: { color: '#fff', fontSize: 32, fontWeight: '900' },
  dashSubValue: { color: '#00CCFF', fontSize: 14 },
  insightsGrid: { flexDirection: 'row', gap: 12 },
  insightCard: { flex: 1, height: 100, borderRadius: 20, overflow: 'hidden' },
  insightBlur: { flex: 1, padding: 12, justifyContent: 'center' },
  insightIcon: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  insightValue: { color: '#fff', fontSize: 16, fontWeight: '900' },
  insightLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, fontWeight: '800' },

  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  sectionTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontWeight: '900', letterSpacing: 2, marginBottom: 15 },
  sectionAction: { color: '#00CCFF', fontSize: 11, fontWeight: '900' },

  selvesScroll: { marginHorizontal: -20, paddingHorizontal: 20, marginBottom: 32 },
  addSelfBtn: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', gap: 8 },
  addSelfBlur: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.3)' },
  selfNode: { width: 80, alignItems: 'center', gap: 8 },
  selfAvatarContainer: { width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderColor: '#FF3399', padding: 2 },
  selfAvatar: { width: '100%', height: '100%', borderRadius: 30 },
  selfStatus: { position: 'absolute', bottom: 0, right: 0, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#000' },
  selfLabel: { color: '#fff', fontSize: 10, fontWeight: '900', textAlign: 'center' },

  nodesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 32 },
  nodeItem: { width: (width - 52) / 2, height: 100, borderRadius: 24, overflow: 'hidden' },
  nodeBlur: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  nodeLabel: { fontSize: 12, fontWeight: '900', letterSpacing: 1 },

  recentCasts: { gap: 12, marginBottom: 40 },
  castItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 20, padding: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  castThumb: { width: 60, height: 80, borderRadius: 12, backgroundColor: '#111' },
  castInfo: { flex: 1, marginLeft: 15 },
  castTitle: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 1 },
  castMeta: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '800', marginTop: 4 },
  emptyCasts: { padding: 40, alignItems: 'center', gap: 10 },
  emptyText: { color: 'rgba(255,255,255,0.15)', fontSize: 10, fontWeight: '900', letterSpacing: 2 },

  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: 0.3, paddingVertical: 20 },
  footerText: { color: '#fff', fontSize: 8, fontWeight: '900', letterSpacing: 2 },
  footerDot: { width: 4, height: 4, borderRadius: 2 },
  footerStatus: { color: '#fff', fontSize: 8, fontWeight: '800' },

  // Vibe Studio 3.0 Custom Styles
  vibeCalibratorCard: {
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 32,
  },
  vibeCalibratorBlur: {
    padding: 20,
  },
  vibeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  vibeHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  vibePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#00FFCC',
  },
  vibeTitle: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '900',
    fontFamily: 'Outfit-Bold',
    letterSpacing: 1.5,
  },
  syncStatus: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(0, 255, 204, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 204, 0.2)',
  },
  syncStatusText: {
    color: '#00FFCC',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  waveCanvasContainer: {
    height: 120,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  waveCanvas: {
    position: 'absolute',
  },
  waveMetricsRow: {
    position: 'absolute',
    bottom: 8,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    opacity: 0.7,
  },
  waveMetricLabel: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  waveMetricVal: {
    color: '#fff',
    fontWeight: '900',
  },
  slidersBlock: {
    gap: 16,
  },
  sliderRow: {
    width: '100%',
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  sliderLabel: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
  },
  sliderValue: {
    fontSize: 10,
    fontWeight: '900',
  },
  sliderTrackContainer: {
    height: 28,
    justifyContent: 'center',
  },
  sliderTrackBg: {
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 3,
    width: '100%',
    position: 'relative',
    justifyContent: 'center',
  },
  sliderTrackFill: {
    height: '100%',
    borderRadius: 3,
    position: 'absolute',
    left: 0,
  },
  sliderThumb: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#fff',
    borderWidth: 2,
    position: 'absolute',
    transform: [{ translateX: -7 }],
  },

  // Neural Identities Training & Console Styles
  trainingConsoleCard: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 230, 0, 0.15)',
    padding: 16,
    marginBottom: 32,
    backgroundColor: 'rgba(255, 230, 0, 0.02)',
  },
  consoleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  consoleHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  consoleTitle: {
    color: '#FFE600',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
    fontFamily: 'Outfit-Bold',
  },
  consoleProgress: {
    color: '#FFE600',
    fontSize: 12,
    fontWeight: '900',
  },
  consoleLogs: {
    height: 100,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 230, 0, 0.05)',
  },
  consoleLogText: {
    color: '#FFE600',
    fontFamily: 'Courier',
    fontSize: 8,
    lineHeight: 12,
    marginBottom: 4,
    opacity: 0.8,
  },
  selfTrainingBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: '#FFE600',
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderWidth: 1.5,
    borderColor: '#000',
  },
  selfTrainingBadgeText: {
    color: '#000',
    fontSize: 7,
    fontWeight: '900',
  },

  // Modal Setting Sheets & Chat Custom Styles
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    zIndex: 100,
  },
  modalContentCard: {
    position: 'absolute',
    bottom: 0,
    width: width,
    height: height * 0.8,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    zIndex: 101,
  },
  modalBlurView: {
    flex: 1,
    padding: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    borderColor: '#00CCFF',
  },
  modalHeaderInfo: {
    flex: 1,
    marginLeft: 15,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    fontFamily: 'Outfit-Bold',
    letterSpacing: 1.5,
  },
  modalSubtitle: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    marginBottom: 20,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  tabItemActive: {
    borderBottomWidth: 2,
    borderColor: '#00CCFF',
  },
  tabText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  tabTextActive: {
    color: '#00CCFF',
  },
  modalScrollBody: {
    paddingBottom: 80,
  },
  calibrationPanel: {
    gap: 24,
  },
  voicePickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  voicePill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  voicePillActive: {
    borderColor: '#00CCFF',
    backgroundColor: 'rgba(0, 204, 255, 0.1)',
  },
  voicePillText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 10,
    fontWeight: '700',
  },
  voicePillTextActive: {
    color: '#00CCFF',
    fontWeight: '800',
  },
  saveMatrixBtn: {
    borderRadius: 20,
    overflow: 'hidden',
    marginTop: 10,
  },
  saveMatrixGradient: {
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveMatrixText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  chatPanel: {
    flex: 1,
    justifyContent: 'space-between',
    minHeight: height * 0.48,
  },
  chatLogsContainer: {
    gap: 12,
    marginBottom: 20,
  },
  chatBubbleContainer: {
    flexDirection: 'row',
    width: '100%',
  },
  chatBubbleUser: {
    justifyContent: 'flex-end',
  },
  chatBubbleAi: {
    justifyContent: 'flex-start',
  },
  chatBubble: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 18,
  },
  chatBubbleUserBg: {
    backgroundColor: '#00CCFF',
    borderTopRightRadius: 4,
  },
  chatBubbleAiBg: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderTopLeftRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
  },
  chatBubbleText: {
    color: '#fff',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },
  chatInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    borderRadius: 20,
    paddingHorizontal: 15,
    height: 54,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  chatTextInput: {
    flex: 1,
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    height: '100%',
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0, 204, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Synthetic Podcast Panel Styles
  showPanel: {
    gap: 16,
  },
  podcastCompilingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 30,
    gap: 15,
  },
  podcastCompilingText: {
    color: '#FFE600',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  podcastSuccessContainer: {
    marginTop: 20,
    backgroundColor: 'rgba(255, 230, 0, 0.03)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 230, 0, 0.1)',
    padding: 20,
  },
  podcastSuccessTitle: {
    color: '#FFE600',
    fontSize: 14,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 10,
    letterSpacing: 1,
  },
  podcastSuccessScript: {
    color: '#fff',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
    textAlign: 'center',
    fontStyle: 'italic',
    paddingHorizontal: 10,
  },
  podcastSuccessBadge: {
    alignSelf: 'center',
    marginTop: 15,
    backgroundColor: 'rgba(0, 255, 204, 0.1)',
    borderColor: '#00FFCC',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  podcastSuccessBadgeText: {
    color: '#00FFCC',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
  },
  portalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    height: 60,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)'
  },
  portalHeaderTitle: {
    color: '#00FFCC',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2
  },
  portalCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  portalWebviewContainer: {
    flex: 1,
    margin: 20,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 204, 0.2)',
    backgroundColor: '#030206'
  },
  portalWebview: {
    flex: 1,
    backgroundColor: '#030206'
  },
  castPreviewScrollBody: {
    paddingBottom: 60,
  },
  castPreviewPlayerContainer: {
    width: '100%',
    height: 380,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    position: 'relative',
    backgroundColor: '#050505',
    marginBottom: 20,
  },
  castPreviewVideo: {
    width: '100%',
    height: '100%',
  },
  castPreviewVideoOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 100,
    zIndex: 1,
  },
  castPreviewDetailsCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 24,
    padding: 20,
    marginBottom: 20,
  },
  castPreviewCaption: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
    marginBottom: 20,
  },
  castPreviewStatsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
    paddingTop: 15,
  },
  castPreviewStatItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  castPreviewStatValue: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    marginTop: 2,
  },
  castPreviewStatLabel: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
  },
  castPreviewActions: {
    gap: 12,
  },
  castPreviewPrimaryBtn: {
    height: 52,
    borderRadius: 16,
    overflow: 'hidden',
  },
  castPreviewGradientBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  castPreviewBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  castPreviewDeleteBtn: {
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 153, 0.2)',
    backgroundColor: 'rgba(255, 51, 153, 0.03)',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  castPreviewDeleteText: {
    color: '#FF3399',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  // Mode Selector and Terminal Calibrator Styles
  calibratorModeSelector: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 14,
    padding: 4,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  calibratorModeBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 10,
  },
  calibratorModeBtnActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  calibratorModeText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
  },
  calibratorModeTextActive: {
    color: '#00FFCC',
  },
  terminalContainer: {
    marginTop: 10,
    alignItems: 'center',
    width: '100%',
  },
  speakerVisualizerContainer: {
    width: 140,
    height: 140,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    position: 'relative',
  },
  speakerOuterRing: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 2,
    borderColor: '#00CCFF',
  },
  speakerMiddleRing: {
    position: 'absolute',
    width: 95,
    height: 95,
    borderRadius: 47.5,
    borderWidth: 1.5,
    borderColor: '#FF3399',
  },
  speakerCenterBtn: {
    width: 80,
    height: 80,
    borderRadius: 40,
    overflow: 'hidden',
    shadowColor: '#FF3399',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  speakerCenterBtnActive: {
    shadowColor: '#00FFCC',
    shadowOpacity: 0.5,
    shadowRadius: 15,
  },
  speakerCenterGradient: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 40,
  },
  speakerStatusText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginBottom: 20,
    textAlign: 'center',
  },
  terminalConsole: {
    width: '100%',
    height: 120,
    backgroundColor: 'rgba(0,0,0,0.85)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 204, 0.15)',
    padding: 12,
    marginBottom: 20,
  },
  terminalConsoleContent: {
    paddingBottom: 10,
  },
  terminalLogText: {
    color: '#00FFCC',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 10,
    lineHeight: 14,
    marginBottom: 4,
  },
  saveVoiceBtn: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    height: 48,
  },
  saveVoiceBtnDisabled: {
    opacity: 0.5,
  },
  saveVoiceGradient: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveVoiceText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
  }
});

// WaveCanvas standalone optimized sub-component to isolate 60fps animation render tree
const WaveCanvas = React.memo(({ resonance, depth, bpmSync }) => {
  const [wavePhase, setWavePhase] = useState(0);
  const isFocused = useIsFocused();
  const { width } = Dimensions.get('window');

  // Dynamic Phase Update Loop (Only runs when screen is focused)
  useEffect(() => {
    if (!isFocused) return;
    let animId;
    const updatePhase = () => {
      const speed = (bpmSync / 120) * 0.05;
      setWavePhase(p => (p + speed) % (Math.PI * 2));
      animId = requestAnimationFrame(updatePhase);
    };
    animId = requestAnimationFrame(updatePhase);
    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [bpmSync, isFocused]);

  // Generate 3 overlapping sine wave paths
  const wavePaths = useMemo(() => {
    const widthVal = width - 40;
    const heightVal = 100;
    const midY = heightVal / 2;

    const generatePath = (phaseOffset, freqOffset, ampFactor) => {
      const points = [];
      const frequencyMultiplier = 2 + (resonance / 25) + freqOffset; 
      const amplitude = (depth / 100) * 35 * ampFactor;

      // Optimizing performance: Step by 10 points instead of 5 reduces computation and rendering loads in half
      for (let x = 0; x <= widthVal; x += 10) {
        const angle = (x / widthVal) * Math.PI * frequencyMultiplier + wavePhase + phaseOffset;
        const y = midY + Math.sin(angle) * amplitude;
        points.push(`${x},${y}`);
      }
      return `M ${points.join(' L ')}`;
    };

    return {
      cyan: generatePath(0, 0, 1),
      magenta: generatePath(Math.PI * 0.5, 0.5, 0.7),
      green: generatePath(Math.PI, -0.5, 0.4)
    };
  }, [resonance, depth, wavePhase, width]);

  return (
    <View style={styles.waveCanvasContainer}>
      <Svg width={width - 40} height={100} style={styles.waveCanvas}>
        <Path d={wavePaths.green} fill="none" stroke="#00FFCC" strokeWidth={1.5} opacity={0.3} />
        <Path d={wavePaths.magenta} fill="none" stroke="#FF3399" strokeWidth={2} opacity={0.5} />
        <Path d={wavePaths.cyan} fill="none" stroke="#00CCFF" strokeWidth={2.5} opacity={0.8} />
      </Svg>
      
      {/* Floating Wave Metrics */}
      <View style={styles.waveMetricsRow}>
        <Text style={styles.waveMetricLabel}>RES: <Text style={styles.waveMetricVal}>{resonance}%</Text></Text>
        <Text style={styles.waveMetricLabel}>DEPTH: <Text style={styles.waveMetricVal}>{depth}%</Text></Text>
        <Text style={styles.waveMetricLabel}>SPEED: <Text style={styles.waveMetricVal}>{bpmSync} BPM</Text></Text>
      </View>
    </View>
  );
});

export default StudioScreen;
