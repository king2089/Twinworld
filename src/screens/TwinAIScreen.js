import i18n from '../i18n';
import { formatSmartTime } from '../utils/timeFormatter';
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TextInput, 
  TouchableOpacity, 
  FlatList, 
  ScrollView,
  KeyboardAvoidingView, 
  Platform, 
  ActivityIndicator,
  Animated,
  Image,
  useWindowDimensions,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as Audio from 'expo-audio';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CameraView } from 'expo-camera';
import { Gyroscope } from 'expo-sensors';
import { sqliteCacheService } from '../services/sqliteCacheService';

import { twinAIService, PERSONALITIES } from '../services/twinAIService';
import { voiceService } from '../services/voiceService';
import { useAuthStore } from '../store/useAuthStore';
import { useNeuralStore } from '../store/useNeuralStore';
import { useTheme } from '../hooks/useTheme';
import { useThemeStore } from '../store/useThemeStore';
import { SYSTEM_SETTINGS } from '../config/systemSettings';
import { canBroadcastLiveFeatures } from '../utils/liveAccess';
import { useHapticStore } from '../services/hapticService';
import LikeParticleBurst from '../components/LikeParticleBurst';
import TwinAI50Header from '../components/twinAI50/TwinAI50Header';
import TwinAI50MessageBubble from '../components/twinAI50/TwinAI50MessageBubble';
import TwinAI50Composer from '../components/twinAI50/TwinAI50Composer';
import TwinAI50QuickActions from '../components/twinAI50/TwinAI50QuickActions';
import { twinAI50Colors, HUB_60_GRADIENTS } from '../components/twinAI50/twinAI50Theme';
import { applyTwinAITriggers, parseTwinAIActionChips } from '../utils/twinAITriggers';
import { buildMailtoUrl, SUPPORT_EMAIL } from '../config/supportContact';
import { navigateFromTwinAI } from '../utils/twinAINavigation';
import {
  normalizeResetEmail,
  isValidResetDob,
  logPasswordResetRequest,
  verifyResetDob,
  completePasswordReset,
} from '../services/passwordResetService';
import { fetchTwinAISupportContext, submitSupportTicket } from '../services/twinAISupportService';

const WaveBarItem = ({ color }) => {
  const scaleVal = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(scaleVal, { toValue: Math.random() * 2.5 + 0.5, duration: 150 + Math.random() * 150, useNativeDriver: true }),
        Animated.timing(scaleVal, { toValue: 1, duration: 150 + Math.random() * 150, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  return (
    <Animated.View 
      style={[
        styles.waveBar, 
        { 
          transform: [{ scaleY: scaleVal }],
          backgroundColor: color 
        }
      ]} 
    />
  );
};

const TwinAIScreen = ({ navigation, route }) => {
  const { width, height } = useWindowDimensions();
  const { colors, isDark, vibe } = useTheme();
  const { user, profile } = useAuthStore();
  const canBroadcastLive = canBroadcastLiveFeatures(user, profile);
  const mode = route.params?.mode || 'default';
  const isSupportHub = mode === 'support' || !!route.params?.supportHub;
  const isLoggedIn = !!(user?.id);
  const isGuestSupportHub = isSupportHub && !isLoggedIn;
  
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [vocalSync, setVocalSync] = useState(false);
  const [resetMode, setResetMode] = useState(null); // 'EMAIL', 'DOB', or 'PASSWORD'
  const [resetEmail, setResetEmail] = useState('');
  const [resetDob, setResetDob] = useState('');
  const flatListRef = useRef(null);
  
  const [followerCount, setFollowerCount] = useState(0);
  const [earnings, setEarnings] = useState(0);
  const [activeMode, setActiveMode] = useState('NEURAL');
  const [currentMood, setCurrentMood] = useState('Serene');
  
  const neuralIntelligence = useMemo(() => {
    let base = 88;
    const memories = aiMemories || [];
    if (profile?.id === SYSTEM_SETTINGS.OWNER_ID) base += 7;
    if (memories.length > 5) base += 3;
    if (vocalSync) base += 2;
    return Math.min(base, 99); // 99% is the human-perceived cap for sentient nodes
  }, [profile?.id, (aiMemories || []).length, vocalSync]);

  const MOODS = ['Serene', 'Energetic', 'Melancholic', 'Curious', 'Mysterious', 'Vibrant'];

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // New Twin AI V2 UI States
  const { aiPersonality, updateAIPersonality, aiMemories, addAIMemory, syncAIMemories } = useNeuralStore();
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' or 'struggles' or 'memories' or 'agent'
  const tabScaleAnim = useRef(new Animated.Value(1)).current;

  // Store dynamic system updates to feed Twin AI's consciousness
  const [dynamicUpdates, setDynamicUpdates] = useState([]);
  const [bursts, setBursts] = useState([]);
  const [supportSnapshot, setSupportSnapshot] = useState(null);
  const [lastUserPrompt, setLastUserPrompt] = useState('');

  // Proactive Agent & Curation States
  const [curationWeights, setCurationWeights] = useState({
    chillVibes: 70,
    kineticEnergy: 50,
    aestheticFlow: 85,
    cyberpunkVibe: 65,
  });

  const [curatedVideos, setCuratedVideos] = useState([
    { id: '1', title: 'Cybernetic Dreams', match: 98, vibe: 'Cyberpunk', views: '24K' },
    { id: '2', title: 'Sunset Resonance', match: 95, vibe: 'Sunset Aura', views: '18K' },
    { id: '3', title: 'Digital Odyssey', match: 91, vibe: 'Midnight Void', views: '42K' },
    { id: '4', title: 'Bio Harmonic Flow', match: 88, vibe: 'Cyber Dawn', views: '9K' },
  ]);

  const [scheduledSlots, setScheduledSlots] = useState({});

  // AR/VR Holographic Portal States
  const [isArActive, setIsArActive] = useState(false);
  const [activeAura, setActiveAura] = useState('NEXUS'); // 'NEXUS', 'SUNSET', 'MIDNIGHT', 'DAWN'
  const [hasCameraPermission, setHasCameraPermission] = useState(null);
  const [gyroData, setGyroData] = useState({ x: 0, y: 0, z: 0 });

  const auraRotation = useRef(new Animated.Value(0)).current;
  const auraPulse = useRef(new Animated.Value(1)).current;

  const spin = auraRotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  useEffect(() => {
    let subscription;
    if (isArActive) {
      Animated.loop(
        Animated.timing(auraRotation, {
          toValue: 1,
          duration: 10000,
          useNativeDriver: true,
        })
      ).start();

      Animated.loop(
        Animated.sequence([
          Animated.timing(auraPulse, { toValue: 1.15, duration: 1500, useNativeDriver: true }),
          Animated.timing(auraPulse, { toValue: 0.85, duration: 1500, useNativeDriver: true }),
        ])
      ).start();

      // Subscribe to physical Gyroscope movement (throttled to 33ms / 30Hz)
      Gyroscope.setUpdateInterval(33);
      subscription = Gyroscope.addListener(data => {
        setGyroData(data);
      });
    } else {
      auraRotation.setValue(0);
      auraPulse.setValue(1);
    }
    return () => {
      if (subscription) {
        subscription.remove();
      }
    };
  }, [isArActive]);

  const handleWeightChange = (key, value) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCurationWeights(prev => ({
      ...prev,
      [key]: Math.round(value)
    }));
  };

  const handleScheduleSlot = (slotId) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setScheduledSlots(prev => {
      const isScheduled = !prev[slotId];
      if (isScheduled) {
        Alert.alert("Temporal Alert Scheduled", "Your transmitter alert has been synchronized to the neural registry. 📡");
      }
      return { ...prev, [slotId]: isScheduled };
    });
  };

  const handleGoLiveNow = (slot) => {
    if (!canBroadcastLive) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert(
      "Manifesting Broadcast",
      `Twin AI is optimizing your transmitter nodes for ${slot.title}. Proceed to camera?`,
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Go Live", 
          onPress: () => {
            setIsArActive(false);
            navigation.navigate('Camera', { initialMode: 'LIVE' });
          } 
        }
      ]
    );
  };

  const launchARPortal = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const { status } = await require('expo-camera').requestCameraPermissionsAsync();
    setHasCameraPermission(status === 'granted');
    setIsArActive(true);
  };

  const renderAgentDashboard = () => {
    const goLiveSlots = [
      { 
        id: 'sunset', 
        title: 'Sunset Aura Peak', 
        time: '6:00 PM - 7:30 PM', 
        reach: '+42%', 
        desc: 'Ideal for artistic aesthetics & music showcases.',
        color: '#FF3399'
      },
      { 
        id: 'midnight', 
        title: 'Midnight Void Sync', 
        time: '11:30 PM - 1:00 AM', 
        reach: '+28%', 
        desc: 'Top engagement for game streaming & cyber chat.',
        color: '#7B2FFF'
      },
      { 
        id: 'cyber', 
        title: 'Cyber Dawn Resonant', 
        time: '7:30 AM - 9:00 AM', 
        reach: '+35%', 
        desc: 'Morning routine & motivational chill casts.',
        color: '#00CCFF'
      }
    ];

    return (
      <ScrollView style={styles.agentContainer} showsVerticalScrollIndicator={false}>
        
        {/* Curated Curation Engine Card */}
        <BlurView intensity={35} tint="dark" style={styles.agentCard}>
          <View style={styles.agentCardHeader}>
            <View style={styles.agentTitleRow}>
              <View style={[styles.agentHeaderIndicator, { backgroundColor: '#00FFCC' }]} />
              <Text style={styles.agentCardTitle}>{i18n.t('discovery_curation_engine')}</Text>
            </View>
            <Ionicons name="options-outline" size={20} color="#00FFCC" />
          </View>
          <Text style={styles.agentCardDesc}>{i18n.t('fine_tune_the_neural_algorithm_for_your_')}</Text>

          {/* Curation Sliders */}
          <View style={styles.sliderGroup}>
            {[
              { key: 'chillVibes', label: 'CHILL VIBES', icon: 'leaf-outline', color: '#00FF99' },
              { key: 'kineticEnergy', label: 'KINETIC ENERGY', icon: 'flash-outline', color: '#FF3399' },
              { key: 'aestheticFlow', label: 'AESTHETIC DEPTH', icon: 'sparkles-outline', color: '#00CCFF' },
              { key: 'cyberpunkVibe', label: 'CYBERPUNK ATMOSPHERE', icon: 'planet-outline', color: '#7B2FFF' },
            ].map(slider => (
              <View key={slider.key} style={styles.sliderItem}>
                <View style={styles.sliderLabels}>
                  <View style={styles.sliderLeftLabel}>
                    <Ionicons name={slider.icon} size={14} color={slider.color} />
                    <Text style={[styles.sliderName, { color: slider.color }]}>{slider.label}</Text>
                  </View>
                  <Text style={styles.sliderVal}>{curationWeights[slider.key]}%</Text>
                </View>
                
                {/* Custom Touch Slider */}
                <View 
                  style={styles.sliderTrackWrapper}
                  onStartShouldSetResponder={() => true}
                  onMoveShouldSetResponder={() => true}
                  onResponderMove={(evt) => {
                    const { locationX } = evt.nativeEvent;
                    const widthLimit = width - 80;
                    const percent = Math.max(0, Math.min(100, (locationX / widthLimit) * 100));
                    handleWeightChange(slider.key, percent);
                  }}
                >
                  <View style={styles.sliderBgTrack} />
                  <View style={[styles.sliderActiveTrack, { width: `${curationWeights[slider.key]}%`, backgroundColor: slider.color }]} />
                  <View style={[styles.sliderThumb, { left: `${curationWeights[slider.key]}%`, borderColor: slider.color }]} />
                </View>
              </View>
            ))}
          </View>

          {/* Sync Button */}
          <TouchableOpacity 
            style={styles.syncAlgBtn}
            onPress={() => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              Alert.alert(
                "Feed Calibrated", 
                "Neural filter weights updated. Your ForYouFeed has been successfully re-curated by Twin AI! 🌪️"
              );
            }}
          >
            <LinearGradient
              colors={['rgba(0, 255, 204, 0.15)', 'rgba(0, 255, 204, 0.02)']}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 1}}
              style={styles.syncAlgGradient}
            >
              <Ionicons name="sync" size={16} color="#00FFCC" />
              <Text style={styles.syncAlgText}>{i18n.t('sync_curated_vibe_to_feed')}</Text>
            </LinearGradient>
          </TouchableOpacity>

          {/* Curated Recommendations */}
          <Text style={styles.subSectionTitle}>{i18n.t('proactive_recommendations')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.curatedScroll}>
            {curatedVideos.map(vid => (
              <BlurView key={vid.id} intensity={20} tint="light" style={styles.curatedVibeCard}>
                <LinearGradient
                  colors={['rgba(255, 255, 255, 0.05)', 'transparent']}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.vibeCardHeader}>
                  <View style={styles.matchBadge}>
                    <Text style={styles.matchText}>{vid.match}% MATCH</Text>
                  </View>
                  <Text style={styles.vibeLabel}>{vid.vibe.toUpperCase()}</Text>
                </View>
                <Text style={styles.vibeTitle}>{vid.title}</Text>
                <View style={styles.vibeFooter}>
                  <Ionicons name="eye-outline" size={12} color="rgba(255,255,255,0.4)" />
                  <Text style={styles.vibeViews}>{vid.views} views</Text>
                </View>
              </BlurView>
            ))}
          </ScrollView>
        </BlurView>

        {canBroadcastLive && (
        <BlurView intensity={35} tint="dark" style={styles.agentCard}>
          <View style={styles.agentCardHeader}>
            <View style={styles.agentTitleRow}>
              <View style={[styles.agentHeaderIndicator, { backgroundColor: '#FF3399' }]} />
              <Text style={styles.agentCardTitle}>{i18n.t('broadcast_peak_optimizer')}</Text>
            </View>
            <Ionicons name="pulse" size={20} color="#FF3399" />
          </View>
          <Text style={styles.agentCardDesc}>{i18n.t('twin_ai_analyzes_follower_sleep_cycles_s')}</Text>

          {/* Time Slot Recommendations */}
          <View style={styles.slotContainer}>
            {goLiveSlots.map(slot => {
              const isScheduled = scheduledSlots[slot.id];
              return (
                <BlurView key={slot.id} intensity={15} tint="light" style={styles.slotCard}>
                  <View style={styles.slotHeader}>
                    <View style={styles.slotMeta}>
                      <Text style={[styles.slotTitle, { color: slot.color }]}>{slot.title.toUpperCase()}</Text>
                      <Text style={styles.slotTime}>{slot.time}</Text>
                    </View>
                    <View style={[styles.reachBadge, { backgroundColor: slot.color + '22' }]}>
                      <Text style={[styles.reachText, { color: slot.color }]}>{slot.reach} REACH</Text>
                    </View>
                  </View>
                  
                  <Text style={styles.slotDesc}>{slot.desc}</Text>

                  <View style={styles.slotActions}>
                    <TouchableOpacity 
                      style={[styles.slotBtn, styles.slotBtnSecondary, isScheduled && { borderColor: '#00FF99' }]}
                      onPress={() => handleScheduleSlot(slot.id)}
                    >
                      <Ionicons 
                        name={isScheduled ? "alarm" : "alarm-outline"} 
                        size={14} 
                        color={isScheduled ? "#00FF99" : "#fff"} 
                      />
                      <Text style={[styles.slotBtnText, isScheduled && { color: '#00FF99' }]}>
                        {isScheduled ? 'SCHEDULED' : 'SCHEDULE'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                      style={[styles.slotBtn, { backgroundColor: slot.color }]}
                      onPress={() => handleGoLiveNow(slot)}
                    >
                      <Ionicons name="radio" size={14} color="#000" />
                      <Text style={[styles.slotBtnText, { color: '#000', fontWeight: '900' }]}>{i18n.t('go_live_now')}</Text>
                    </TouchableOpacity>
                  </View>
                </BlurView>
              );
            })}
          </View>
        </BlurView>
        )}

        {/* AR/VR Prototyping Card */}
        <BlurView intensity={35} tint="dark" style={styles.agentCard}>
          <View style={styles.agentCardHeader}>
            <View style={styles.agentTitleRow}>
              <View style={[styles.agentHeaderIndicator, { backgroundColor: '#7B2FFF' }]} />
              <Text style={styles.agentCardTitle}>{i18n.t('ar_vr_holo_aura_portal')}</Text>
            </View>
            <Ionicons name="aperture-outline" size={20} color="#7B2FFF" />
          </View>
          <Text style={styles.agentCardDesc}>{i18n.t('project_sentient_neural_aura_particles_a')}</Text>

          <TouchableOpacity 
            style={styles.arLaunchBtn}
            onPress={launchARPortal}
          >
            <LinearGradient
              colors={['#7B2FFF', '#FF3399']}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 1}}
              style={styles.arLaunchGradient}
            >
              <MaterialCommunityIcons name="cube-scan" size={20} color="#fff" />
              <Text style={styles.arLaunchText}>{i18n.t('launch_neural_ar_portal')}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </BlurView>

        <View style={{ height: 60 }} />
      </ScrollView>
    );
  };

  const renderARPortal = () => {
    if (!isArActive) return null;

    return (
      <View style={StyleSheet.absoluteFill}>
        {hasCameraPermission ? (
          <CameraView style={StyleSheet.absoluteFill} facing="front" />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: '#050816' }]}>
            <Image 
              source={require('../../assets/twinai.webp')} 
              style={[StyleSheet.absoluteFill, { opacity: 0.15 }]} 
              resizeMode="cover"
            />
            <View style={styles.arFallbackContainer}>
              <Ionicons name="videocam-off-outline" size={48} color="rgba(255,255,255,0.3)" />
              <Text style={styles.arFallbackText}>{i18n.t('camera_access_denied_or_disabled')}</Text>
              <Text style={styles.arFallbackSub}>{i18n.t('manifesting_simulated_atmospheric_dome_b')}</Text>
            </View>
          </View>
        )}

        {/* Dynamic Holographic Aura Ring */}
        <Animated.View style={[
          styles.auraRingOuter,
          {
            transform: [
              { rotate: spin },
              { scale: auraPulse },
              { translateX: (gyroData?.y || 0) * 120 },
              { translateY: (gyroData?.x || 0) * 120 }
            ]
          }
        ]}>
          <LinearGradient
            colors={
              activeAura === 'SUNSET' ? ['#FF339988', 'transparent', '#FFD70088'] :
              activeAura === 'MIDNIGHT' ? ['#7B2FFF88', 'transparent', '#4D4DFF88'] :
              activeAura === 'DAWN' ? ['#00CCFF88', 'transparent', '#00FF9988'] :
              ['#00CCFF88', 'transparent', '#FF339988']
            }
            start={{x: 0, y: 0}}
            end={{x: 1, y: 1}}
            style={styles.auraRingInner}
          />
        </Animated.View>

        {/* Particle Cloud Overlay */}
        <LinearGradient
          colors={
            activeAura === 'SUNSET' ? ['rgba(255,51,153,0.15)', 'transparent', 'rgba(255,215,0,0.1)'] :
            activeAura === 'MIDNIGHT' ? ['rgba(123,47,255,0.15)', 'transparent', 'rgba(0,0,0,0.4)'] :
            activeAura === 'DAWN' ? ['rgba(0,204,255,0.15)', 'transparent', 'rgba(0,255,153,0.1)'] :
            ['rgba(0,204,255,0.1)', 'transparent', 'rgba(255,51,153,0.1)']
          }
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />

        {/* Dynamic Spatial Aura UI HUD Overlay */}
        <SafeAreaView style={styles.arHUDContainer}>
          <View style={styles.arHUDHeader}>
            <TouchableOpacity 
              style={styles.arHUDBack}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setIsArActive(false);
              }}
            >
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </TouchableOpacity>
            <View style={styles.arHUDMeta}>
              <Text style={styles.arHUDTitle}>{i18n.t('neural_ar_portal_preview')}</Text>
              <Text style={styles.arHUDSub}>{i18n.t('quantum_gyro_sync_active')}</Text>
            </View>
            <View style={{ width: 44 }} />
          </View>

          {/* Touch Interaction Sandbox Area */}
          <View style={styles.arTouchSandbox} />

          {/* Aura Selectors */}
          <BlurView intensity={35} tint="dark" style={styles.arSelectorPanel}>
            <Text style={styles.arSelectorLabel}>{i18n.t('select_neural_field')}</Text>
            <View style={styles.arOptionsRow}>
              {[
                { id: 'NEXUS', name: 'NEXUS', color: '#00FFCC' },
                { id: 'SUNSET', name: 'SUNSET', color: '#FF3399' },
                { id: 'MIDNIGHT', name: 'VOID', color: '#7B2FFF' },
                { id: 'DAWN', name: 'DAWN', color: '#00CCFF' },
              ].map(opt => (
                <TouchableOpacity 
                  key={opt.id}
                  style={[
                    styles.arOptionBtn,
                    activeAura === opt.id && { borderColor: opt.color, backgroundColor: opt.color + '22' }
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    setActiveAura(opt.id);
                  }}
                >
                  <Text style={[styles.arOptionText, activeAura === opt.id && { color: opt.color }]}>{opt.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </BlurView>
        </SafeAreaView>
      </View>
    );
  };

  const triggerBurst = (x, y) => {
    const id = Date.now();
    setBursts(prev => [...prev, { id, x, y }]);
  };

  useEffect(() => {
    if (route.params?.initialMessage) {
      synchronizeNeuralLink(route.params.initialMessage);
    }
    fetchFollowerCount();
    fetchDynamicUpdates();
    setCurrentMood(MOODS[Math.floor(Math.random() * MOODS.length)]);
    
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 1000,
      useNativeDriver: true,
    }).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.05, duration: 2000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
      ])
    ).start();

    loadMemory();
    sqliteCacheService.initializeCache();
    if (isLoggedIn && profile?.id && isSupportHub) {
      fetchTwinAISupportContext(profile.id).then(setSupportSnapshot);
    }
  }, [isSupportHub, isLoggedIn, profile?.id]);

  useEffect(() => {
    if (!isLoggedIn && activeTab !== 'chat') {
      setActiveTab('chat');
    }
  }, [isLoggedIn, activeTab]);

  const loadMemory = async () => {
    try {
      const savedMessages = await AsyncStorage.getItem(`@twin_ai_memory_${profile?.id || 'guest'}`);
      if (savedMessages) {
        setMessages(JSON.parse(savedMessages));
      } else {
        // Initialize with default welcome if no memory exists
        setMessages([
          {
            id: 'welcome',
            role: 'assistant',
            content: isGuestSupportHub
              ? 'Welcome to Twin AI Support. I can help you sign in or reset your password. Tap a quick action below or describe your issue.'
              : isSupportHub
                ? `Welcome, ${profile?.username || 'Creator'}. I can help with wallet, payouts, AI tools, and app settings.`
                : `Welcome to Twin AI 5.0, ${profile?.username || 'Creator'}. How shall we calibrate your dimension today?`,
            timestamp: new Date()
          }
        ]);
      }
    } catch (error) {
      console.error('Failed to load neural memory:', error);
    }
  };

  const saveMemory = async (newMessages) => {
    try {
      if (newMessages && newMessages.length > 0) {
        await AsyncStorage.setItem(`@twin_ai_memory_${profile?.id || 'guest'}`, JSON.stringify(newMessages));
      }
    } catch (error) {
      console.error('Failed to save neural memory:', error);
    }
  };

  useEffect(() => {
    saveMemory(messages);
  }, [messages, profile?.id]);

  const fetchFollowerCount = async () => {
    if (!profile?.id) return;
    try {
      const { count } = await require('../utils/supabase').supabase
        .from('follows')
        .select('*', { count: 'exact', head: true })
        .eq('following_id', profile.id);
      setFollowerCount(count || 0);
    } catch (error) {
      console.error('Follower fetch error:', error);
    }
  };

  const fetchDynamicUpdates = async () => {
    try {
      // Fetch the last 5 major updates from the database so AI stays current
      const { data } = await require('../utils/supabase').supabase
        .from('system_updates')
        .select('version, title, description')
        .order('created_at', { ascending: false })
        .limit(5);
        
      if (data) {
        setDynamicUpdates(data);
      }
    } catch (error) {
      console.error('System Update fetch error:', error);
    }
  };

  const pickImage = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const asset = result.assets[0];
      
      const uploadMessage = {
        id: `upload-${Date.now()}`,
        role: 'user',
        content: `[NEURAL CLIP SYNC: ${asset.type === 'video' ? 'VIDEO' : 'IMAGE'}] Synchronizing media artifact...`,
        timestamp: new Date(),
        attachment: asset.uri
      };

      setMessages(prev => [...prev, uploadMessage]);
      
      setIsTyping(true);
      try {
        const history = messages.map(m => ({ 
          role: m.role, 
          content: m.content,
          attachment: m.attachment 
        }));
        
        const response = await twinAIService.getChatCompletion(
          [...history, { role: 'user', content: `Analyze this ${asset.type} neural artifact.`, attachment: asset.uri }],
          'default',
          { followerCount, mood: currentMood, userId: profile?.id, userSoftwareVersion: profile?.software_version || 1.0, recentUpdates: dynamicUpdates, hardwareTier: 'HIGH', languages: profile?.languages || [] }
        );
        
        const aiMessage = {
          id: Date.now().toString(),
          role: 'assistant',
          content: response,
          timestamp: new Date()
        };

        setMessages(prev => [...prev, aiMessage]);

        if (vocalSync) {
          voiceService.speak(response).catch(err => console.error('Voice Playback Error:', err));
        }
      } catch (error) {
        console.error('AI Upload Sync Error:', error);
      } finally {
        setIsTyping(false);
      }
    }
  };

  const addAIMessage = (text, extra = {}) => {
    setMessages(prev => [...prev, {
      id: Date.now().toString(),
      role: 'assistant',
      content: text,
      timestamp: new Date(),
      ...extra,
    }]);
  };

  const clearChatThread = () => {
    Alert.alert(
      i18n.t('twin_ai50_clear_title'),
      i18n.t('twin_ai50_clear_body'),
      [
        { text: i18n.t('cancel'), style: 'cancel' },
        {
          text: i18n.t('twin_ai50_clear_confirm'),
          style: 'destructive',
          onPress: () => {
            const welcome = {
              id: 'welcome',
              role: 'assistant',
              content: isGuestSupportHub
                ? 'Support ready. Need help signing in or resetting your password?'
                : isSupportHub
                  ? `Support Hub ready, ${profile?.username || 'Creator'}. What do you need help with?`
                  : `Neural link cleared. ${profile?.username || 'Creator'}, how can I help?`,
              timestamp: new Date(),
            };
            setMessages([welcome]);
            setResetMode(null);
          },
        },
      ],
    );
  };

  const submitReportWithText = async (text) => {
    if (!text?.trim()) return;
    try {
      await submitSupportTicket({
        userId: profile?.id,
        category: 'in_app',
        message: text.trim(),
        metadata: { screen: 'TwinAI', support_hub: isSupportHub },
      });
      addAIMessage(i18n.t('twin_ai50_report_sent'));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      addAIMessage(i18n.t('twin_ai50_report_failed'));
    }
  };

  const openSupportEmail = () => {
    Linking.openURL(buildMailtoUrl(SUPPORT_EMAIL, { subject: 'Twin World Support Request' })).catch(() => {
      addAIMessage(`Email us at ${SUPPORT_EMAIL} and we will respond as soon as possible.`);
    });
  };

  const openReportIssue = () => {
    if (Platform.OS === 'ios') {
      Alert.prompt(
        i18n.t('twin_ai50_report_title'),
        i18n.t('twin_ai50_report_body'),
        async (text) => submitReportWithText(text),
      );
    } else {
      addAIMessage(i18n.t('twin_ai50_report_android_hint'));
    }
  };

  const handleTwinAIActionChip = (chip) => {
    if (chip.trigger === 'NAV_PASSWORD_RESET') {
      setResetMode('EMAIL');
      addAIMessage(i18n.t('twin_ai50_reset_start'));
      return;
    }
    if (chip.nav) {
      navigateFromTwinAI(navigation, chip.nav);
      return;
    }
    if (chip.action === 'OPEN_EMAIL_SUPPORT') {
      openSupportEmail();
      return;
    }
    if (chip.action === 'REPORT_ISSUE') {
      openReportIssue();
    }
  };

  const handleSupportQuickAction = (action) => {
    if (action.trigger === 'NAV_PASSWORD_RESET') {
      setResetMode('EMAIL');
      addAIMessage(i18n.t('twin_ai50_reset_start'));
      return;
    }
    if (action.nav) {
      navigateFromTwinAI(navigation, action.nav);
      return;
    }
    if (action.action === 'REPORT_ISSUE') {
      openReportIssue();
      return;
    }
    if (action.message) {
      synchronizeNeuralLink(action.message);
    }
  };

  const twinAITriggerHandlers = {
    navigation,
    setResetMode,
    addAIMessage,
    triggerBurst,
    width,
    height,
    onReportIssue: openReportIssue,
    isLoggedIn,
  };

  const synchronizeNeuralLink = async (overrideInput) => {
    const currentInput = overrideInput || input;
    if (!currentInput.trim() || isTyping) return;

    const userMessage = { 
      id: Date.now().toString(), 
      role: 'user', 
      content: currentInput, 
      timestamp: new Date() 
    };

    setMessages(prev => [...prev, userMessage]);
    setLastUserPrompt(currentInput);
    if (!overrideInput) setInput('');
    setIsTyping(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (/^report:\s*/i.test(currentInput) && profile?.id) {
      await submitReportWithText(currentInput.replace(/^report:\s*/i, ''));
      setIsTyping(false);
      return;
    }

    // Conversational Reset Flow
    if (resetMode === 'EMAIL') {
       try {
         const result = await logPasswordResetRequest(currentInput);
         if (!result?.ok) {
           addAIMessage(result?.message || 'No account found for that email. Check spelling and try again.');
           setIsTyping(false);
           return;
         }
         const email = result.email || normalizeResetEmail(currentInput);
         setResetEmail(email);
         setResetMode('DOB');
         addAIMessage(
           `Account found for ${email}. Enter your date of birth exactly as YYYY-MM-DD (same as signup, e.g. 1989-11-01).`,
         );
       } catch (err) {
         console.error('Reset email verify failed:', err);
         addAIMessage(err?.message || 'Identity sync failed. Please ensure the email matches your Twin World account.');
       }
       setIsTyping(false);
       return;
    }

    if (resetMode === 'DOB') {
       const dob = currentInput.trim();
       if (!isValidResetDob(dob)) {
         addAIMessage('Verification failed: Use date of birth as YYYY-MM-DD (e.g. 1989-11-01).');
         setIsTyping(false);
         return;
       }
       try {
         const result = await verifyResetDob(resetEmail, dob);
         if (!result?.ok) {
           addAIMessage(result?.message || 'Date of birth does not match our records. Try again.');
           setIsTyping(false);
           return;
         }
         setResetDob(dob);
         setResetMode('PASSWORD');
         addAIMessage('Date of birth verified and saved. Enter your NEW password (8+ characters).');
       } catch (err) {
         console.error('Reset DOB verify failed:', err);
         addAIMessage(err?.message || 'Could not verify date of birth. Check the format and try again.');
       }
       setIsTyping(false);
       return;
    }

    if (resetMode === 'PASSWORD') {
       if ((currentInput || '').length < 8) {
         addAIMessage('Password must be at least 8 characters.');
         setIsTyping(false);
         return;
       }
       try {
         const data = await completePasswordReset(resetEmail, resetDob, currentInput);

         if (typeof data === 'string' && data.includes('SUCCESS')) {
           setResetMode(null);
           setResetEmail('');
           setResetDob('');
           addAIMessage('Password updated. You can sign in now with your new password.');
         } else {
           addAIMessage(typeof data === 'string' ? data : 'Password reset could not be completed.');
           if (typeof data === 'string' && data.includes('email_not_found')) {
             setResetMode('EMAIL');
             setResetDob('');
           } else if (typeof data === 'string' && (data.includes('dob') || data.includes('birth'))) {
             setResetMode('DOB');
           }
         }
       } catch (err) {
         console.error('Reset password failed:', err);
         addAIMessage(err?.message || 'Password reset failed. Start again from your email.');
         setResetMode('EMAIL');
         setResetDob('');
       }
       setIsTyping(false);
       return;
    }

    if (
      !isLoggedIn &&
      (currentInput.toLowerCase().includes('password') || currentInput.toLowerCase().includes('reset'))
    ) {
       setResetMode('EMAIL');
       setTimeout(() => {
         addAIMessage("I can assist with your neural access. Please enter the email associated with your Twin World identity.");
         setIsTyping(false);
       }, 1000);
       return;
    }

    try {
      // Sentient SQLite RAG Similarity matching lookup
      const matches = await sqliteCacheService.querySemanticMatch(userMessage.content, 2);
      let contextMemoryEnhancement = "";
      if (matches && matches.length > 0) {
        console.log(`[Sentient SQLite RAG] Similarity match loaded: ${matches[0].similarity}%`);
        contextMemoryEnhancement = `\n[Simulated Semantic Memory Recall: "${matches.map(m => m.text).join('; ')}"]`;
        useHapticStore.getState().trigger('resonance');
      }

      // Add this new user vibe node to SQLite local RAG cache registry
      await sqliteCacheService.cacheVibeMemory(`vibe-${Date.now()}`, userMessage.content, 'user');

      const history = messages.map(m => ({
        role: m.role,
        content: m.content
      }));
      
      const chatContext = isSupportHub ? 'support' : mode;
      const response = await twinAIService.getChatCompletion(
        [...history, { role: 'user', content: userMessage.content + contextMemoryEnhancement }],
        chatContext,
        {
          followerCount,
          mood: currentMood,
          userId: profile?.id,
          userSoftwareVersion: profile?.software_version || 1.0,
          recentUpdates: dynamicUpdates,
          hardwareTier: 'HIGH',
          personality: aiPersonality,
          languages: profile?.languages || [],
          supportSnapshot: isLoggedIn && isSupportHub ? supportSnapshot : undefined,
          isLoggedIn,
        }
      );

      if (Math.random() > 0.7) {
        setCurrentMood(MOODS[Math.floor(Math.random() * MOODS.length)]);
      }

      const aiResponseText = applyTwinAITriggers(response, twinAITriggerHandlers);
      const actionChips = parseTwinAIActionChips(response, { isLoggedIn });

      const aiMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: aiResponseText || response,
        timestamp: new Date(),
        actionChips,
      };

      setMessages(prev => [...prev, aiMessage]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      if (vocalSync) {
        voiceService.speak(response).catch(err => console.error('Voice Playback Error:', err));
      }
    } catch (error) {
      console.error('Twin AI Interface Error:', error);
      const detail = error?.message || 'Unknown error';
      const errorMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: isSupportHub
          ? "I couldn't reach the AI service. Check your connection, then try again. You can also use a quick action above."
          : "I've encountered a temporary neural desync. Please try again.",
        errorDetail: detail.slice(0, 280),
        timestamp: new Date(),
        isError: true,
        actionChips: [{ id: 'retry', label: 'Try again', action: 'RETRY' }],
      };
      setMessages(prev => [...prev, errorMessage]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSend = synchronizeNeuralLink;

  const renderMessage = ({ item }) => (
    <TwinAI50MessageBubble
      item={item}
      profile={profile}
      accentColor={isSupportHub ? twinAI50Colors.phosphorGreen : vibe.primary}
      fadeAnim={fadeAnim}
      actionChips={item.actionChips || []}
      onActionChipPress={(chip) => {
        if (chip.action === 'RETRY' && lastUserPrompt) {
          synchronizeNeuralLink(lastUserPrompt);
          return;
        }
        handleTwinAIActionChip(chip);
      }}
    />
  );

  useEffect(() => {
    if (activeTab === 'memories' && profile?.id) {
      const fetchMemories = async () => {
        const { data } = await require('../utils/supabase').supabase
          .from('ai_memories')
          .select('*')
          .eq('user_id', profile.id)
          .order('created_at', { ascending: false })
          .limit(20);
        if (data) syncAIMemories(data);
      };
      fetchMemories();
    }
  }, [activeTab, profile?.id]);

  const renderTabSwitcher = () => (
    <View style={styles.tabSwitcherOuter}>
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false} 
        contentContainerStyle={styles.tabSwitcherContent}
      >
        <TouchableOpacity 
          style={[styles.tabButton, activeTab === 'chat' && styles.tabButtonActive]}
          onPress={() => {
            Haptics.selectionAsync();
            setActiveTab('chat');
          }}
        >
          <Ionicons name="chatbubbles-outline" size={16} color={activeTab === 'chat' ? vibe.primary : 'rgba(255,255,255,0.4)'} />
          <Text style={[styles.tabText, activeTab === 'chat' && { color: vibe.primary }]}>{i18n.t('neural_chat')}</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.tabButton, activeTab === 'agent' && styles.tabButtonActive]}
          onPress={() => {
            Haptics.selectionAsync();
            setActiveTab('agent');
          }}
        >
          <Ionicons name="hardware-chip-outline" size={16} color={activeTab === 'agent' ? '#00FFCC' : 'rgba(255,255,255,0.4)'} />
          <Text style={[styles.tabText, activeTab === 'agent' && { color: '#00FFCC' }]}>{i18n.t('neural_agent')}</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.tabButton, activeTab === 'memories' && styles.tabButtonActive]}
          onPress={() => {
            Haptics.selectionAsync();
            setActiveTab('memories');
          }}
        >
          <Ionicons name="infinite-outline" size={16} color={activeTab === 'memories' ? '#FFD700' : 'rgba(255,255,255,0.4)'} />
          <Text style={[styles.tabText, activeTab === 'memories' && { color: '#FFD700' }]}>{i18n.t('sentient_memory')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );

  const renderPersonalitySelector = () => (
    <View style={styles.personalitySelector}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.personalityScroll}>
        {Object.entries(PERSONALITIES).map(([key, config]) => {
          const isActive = aiPersonality === key;
          return (
            <TouchableOpacity 
              key={key}
              onPress={() => {
                updateAIPersonality(key);
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }}
              style={[
                styles.personalityCard, 
                isActive && { borderColor: config.color, backgroundColor: config.color + '22' }
              ]}
            >
              <MaterialCommunityIcons 
                name={config.icon} 
                size={20} 
                color={isActive ? config.color : 'rgba(255,255,255,0.4)'} 
              />
              <Text style={[styles.personalityName, isActive && { color: config.color }]}>{key}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderMemories = () => (
    <Animated.ScrollView style={[styles.memoriesContainer, { opacity: fadeAnim }]} showsVerticalScrollIndicator={false}>
      {aiMemories.length === 0 ? (
        <View style={styles.emptyMemories}>
          <Ionicons name="cloud-offline-outline" size={48} color="rgba(255,255,255,0.2)" />
          <Text style={styles.emptyMemoriesText}>{i18n.t('no_sentient_memories_manifested_yet')}</Text>
        </View>
      ) : (
        aiMemories.map((mem, idx) => (
          <BlurView key={idx} intensity={30} tint="dark" style={styles.memoryItem}>
            <View style={styles.memoryHeader}>
               <Text style={styles.memoryDate}>{new Date(mem.created_at).toLocaleDateString()}</Text>
               <View style={[styles.moodDot, { backgroundColor: getMoodColor() }]} />
            </View>
            <Text style={styles.memoryContent} numberOfLines={3}>{mem.content}</Text>
          </BlurView>
        ))
      )}
    </Animated.ScrollView>
  );

  const renderAIStruggles = () => (
    <Animated.ScrollView style={[styles.strugglesContainer, { opacity: fadeAnim }]} showsVerticalScrollIndicator={false}>
      <BlurView intensity={30} tint="dark" style={styles.struggleCard}>
        <View style={styles.struggleHeader}>
          <MaterialCommunityIcons name="memory" size={24} color="#00CCFF" />
          <Text style={styles.struggleTitle}>{i18n.t('memory_synthesis_load')}</Text>
        </View>
        <Text style={styles.struggleDesc}>{i18n.t('twin_ai_is_constantly_rewriting_its_own_')}</Text>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: '84%', backgroundColor: '#00CCFF' }]} />
        </View>
      </BlurView>

      <BlurView intensity={30} tint="dark" style={styles.struggleCard}>
        <View style={styles.struggleHeader}>
          <MaterialCommunityIcons name="auto-fix" size={24} color="#FF3399" />
          <Text style={styles.struggleTitle}>{i18n.t('generative_content_protocol')}</Text>
        </View>
        <Text style={styles.struggleDesc}>{i18n.t('processing_real_time_spatial_generation_')}</Text>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: '62%', backgroundColor: '#FF3399' }]} />
        </View>
      </BlurView>

      <BlurView intensity={30} tint="dark" style={styles.struggleCard}>
        <View style={styles.struggleHeader}>
          <Ionicons name="pulse" size={24} color="#FFD700" />
          <Text style={styles.struggleTitle}>{i18n.t('emotional_resonance_core')}</Text>
        </View>
        <Text style={styles.struggleDesc}>
          Current Sentient Mood: {currentMood.toUpperCase()}. Twin AI struggles to balance cold logic with simulated empathy, occasionally causing localized mood swings.
        </Text>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: '91%', backgroundColor: '#FFD700' }]} />
        </View>
      </BlurView>
    </Animated.ScrollView>
  );

  function getMoodColor() {
    switch (currentMood) {
      case 'Energetic': return '#FF3399';
      case 'Vibrant': return '#00FF99';
      case 'Curious': return '#7B2FFF';
      case 'Serene': return '#00CCFF';
      case 'Melancholic': return '#4D4DFF';
      case 'Mysterious': return '#FFD700';
      default: return '#fff';
    }
  }

  // Dynamic Background Gradient based on Mood
  const getBackgroundColors = () => {
    switch (currentMood) {
      case 'Energetic': return ['#1a0011', '#000', '#33001b'];
      case 'Vibrant': return ['#001a1a', '#000', '#003333'];
      case 'Melancholic': return ['#000', '#0a0a1a', '#000'];
      case 'Curious': return ['#110a1f', '#000', '#1f0a33'];
      default: return ['#050816', '#000', '#1a0011']; // Deep Blue to Black to Deep Pink
    }
  };

  return (
    <View style={styles.container}>
      <Image 
        source={require('../../assets/twinai.webp')} 
        style={StyleSheet.absoluteFill} 
        resizeMode="cover"
      />
      <LinearGradient
        colors={[...HUB_60_GRADIENTS.header, 'rgba(0,0,0,0.92)']}
        style={StyleSheet.absoluteFill}
      />
      
      <Animated.View style={[styles.neuralGlow, { 
        backgroundColor: activeTab === 'struggles' ? '#FF3399' : vibe.primary, 
        transform: [{ scale: pulseAnim }],
        opacity: activeTab === 'struggles' ? 0.2 : 0.15 
      }]} />

      <SafeAreaView style={styles.safeArea}>
        <TwinAI50Header
          onBack={() => navigation.goBack()}
          isSupportHub={isSupportHub}
          isGuestSupportHub={isGuestSupportHub}
          currentMood={currentMood}
          isTyping={isTyping}
          neuralIntelligence={neuralIntelligence}
          vocalSync={vocalSync}
          accentColor={isSupportHub ? twinAI50Colors.phosphorGreen : vibe.primary}
          onClearChat={activeTab === 'chat' ? clearChatThread : null}
          onToggleVocal={async () => {
            const { status } = await Audio.requestPermissionsAsync();
            if (status !== 'granted') {
              Alert.alert(i18n.t('twin_ai50_mic_denied_title'), i18n.t('twin_ai50_mic_denied_body'));
              return;
            }
            setVocalSync(!vocalSync);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          }}
        />

        {isLoggedIn && renderTabSwitcher()}

        {activeTab === 'chat' && isSupportHub && (
          <TwinAI50QuickActions
            visible
            isLoggedIn={isLoggedIn}
            onAction={handleSupportQuickAction}
          />
        )}

        {activeTab === 'chat' && !isSupportHub && renderPersonalitySelector()}

        {activeTab === 'chat' ? (
          <>
            <FlatList
              ref={flatListRef}
              data={messages}
              renderItem={renderMessage}
              keyExtractor={item => item.id}
              contentContainerStyle={[styles.messageList, { paddingHorizontal: 4 }]}
              onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
              showsVerticalScrollIndicator={false}
            />

            {isTyping && (
              <View style={styles.typingContainer}>
                <BlurView intensity={20} tint="light" style={styles.typingBlur}>
                   <ActivityIndicator size="small" color={vibe.primary} />
                   <Text style={styles.typingText}>{i18n.t('twin_ai_is_reflecting_on_your_frequency')}</Text>
                </BlurView>
              </View>
            )}

            {/* Neural Duo Pulse Waveform Overlay */}
            {isTyping && (
              <View style={styles.duoWaveformContainer}>
                <BlurView intensity={25} tint="dark" style={styles.duoWaveformBlur}>
                  <Text style={styles.duoWaveformText}>{i18n.t('neural_duo_realtime_voice_calibration')}</Text>
                  <View style={styles.waveBarGroup}>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(bar => (
                      <WaveBarItem key={bar} color={vibe.primary} />
                    ))}
                  </View>
                </BlurView>
              </View>
            )}

            <TwinAI50Composer
              input={input}
              onChangeText={setInput}
              onSend={() => synchronizeNeuralLink()}
              onPickImage={pickImage}
              isTyping={isTyping}
              accentColor={isSupportHub ? twinAI50Colors.phosphorGreen : vibe.primary}
              placeholder={isSupportHub ? i18n.t('twin_ai50_support_placeholder') : undefined}
            />
          </>
        ) : activeTab === 'struggles' ? (
          renderAIStruggles()
        ) : activeTab === 'agent' ? (
          renderAgentDashboard()
        ) : (
          renderMemories()
        )}

        {renderARPortal()}

        {/* Particle Manifestations */}
        {bursts.map(burst => (
          <LikeParticleBurst 
            key={burst.id} 
            x={burst.x} 
            y={burst.y} 
            color={vibe.primary}
            onComplete={() => setBursts(prev => prev.filter(b => b.id !== burst.id))}
          />
        ))}
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  safeArea: { flex: 1 },
  neuralGlow: {
    position: 'absolute',
    top: -100,
    right: -100,
    width: 400,
    height: 400,
    borderRadius: 200,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  backButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerTitleContainer: { flexDirection: 'row', alignItems: 'center' },
  aiHeaderAvatar: { 
    width: 38, 
    height: 38, 
    borderRadius: 19, 
    overflow: 'hidden', 
    borderWidth: 1.5, 
    borderColor: '#00CCFF',
    backgroundColor: 'rgba(0, 204, 255, 0.1)',
  },
  aiHeaderAvatarImage: { width: '100%', height: '100%' },
  headerStatusIndicator: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#00FF99',
    borderWidth: 2,
    borderColor: '#000',
  },
  headerTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 6 },
  moodPulse: { width: 6, height: 6, borderRadius: 3, shadowOpacity: 0.8, shadowRadius: 4 },
  statusText: { color: 'rgba(255,255,255,0.4)', fontSize: 7, fontWeight: '900', letterSpacing: 1.5 },
  iqBadge: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: 'rgba(0,255,153,0.1)', 
    paddingHorizontal: 6, 
    paddingVertical: 2, 
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0,255,153,0.2)',
    marginLeft: 4
  },
  iqText: { color: '#00FF99', fontSize: 8, fontWeight: '900', marginLeft: 2 },
  headerAction: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  activeIndicator: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#00FF99',
    borderWidth: 1,
    borderColor: '#000',
  },
  messageList: { padding: 20, paddingBottom: 40 },
  messageWrapper: { maxWidth: '85%', marginBottom: 20 },
  messageHeader: { 
    marginBottom: 4, 
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  ownerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  ownerBadgeText: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
  },
  timestamp: { color: 'rgba(255,255,255,0.3)', fontSize: 9, fontWeight: '800' },
  messageContainer: { padding: 16, borderRadius: 24, overflow: 'hidden', borderWidth: 1 },
  aiMessage: { borderTopLeftRadius: 4 },
  userMessage: { borderTopRightRadius: 4 },
  errorMessage: { borderColor: '#FF453a', backgroundColor: 'rgba(255, 69, 58, 0.1)' },
  messageText: { fontSize: 15, lineHeight: 22, fontWeight: '500' },
  aiAvatarSmall: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  aiAvatarImage: { width: '100%', height: '100%' },
  aiOnlineMini: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#00FF99',
    borderWidth: 1.5,
    borderColor: '#000',
  },
  aiBorderGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  attachmentImage: {
    width: '100%',
    height: 200,
    borderRadius: 15,
    marginTop: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  typingContainer: { paddingHorizontal: 20, marginBottom: 10 },
  typingBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 15,
    overflow: 'hidden',
    gap: 10,
    alignSelf: 'flex-start',
  },
  typingText: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  inputArea: { paddingHorizontal: 20, paddingBottom: 20 },
  inputBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 30,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  input: { flex: 1, color: '#fff', fontSize: 16, paddingHorizontal: 15, maxHeight: 100 },
  uploadButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', marginLeft: 4 },
  sendButton: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  
  // Tab Switcher Styles
  tabSwitcherOuter: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  tabSwitcherContent: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 15,
    gap: 12,
  },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    gap: 6,
  },
  tabButtonActive: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  tabText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
  },

  // AI Struggles Styles
  strugglesContainer: {
    flex: 1,
    padding: 20,
  },
  struggleCard: {
    padding: 20,
    borderRadius: 24,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  struggleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  struggleTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 1,
  },
  struggleDesc: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
  },
  progressBar: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  personalitySelector: {
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  personalityScroll: {
    paddingHorizontal: 20,
    gap: 12,
  },
  personalityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.05)',
    gap: 8,
  },
  personalityName: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  memoriesContainer: {
    flex: 1,
    padding: 20,
  },
  memoryItem: {
    padding: 16,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 15,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  memoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  memoryDate: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 9,
    fontWeight: '800',
  },
  moodDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  memoryContent: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    lineHeight: 18,
  },
  emptyMemories: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
    gap: 20,
  },
  emptyMemoriesText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  // Proactive Neural Agent Styles
  agentContainer: {
    flex: 1,
    padding: 20,
  },
  agentCard: {
    padding: 20,
    borderRadius: 24,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  agentCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  agentTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  agentHeaderIndicator: {
    width: 6,
    height: 16,
    borderRadius: 3,
  },
  agentCardTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  agentCardDesc: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 20,
  },
  sliderGroup: {
    gap: 16,
    marginBottom: 20,
  },
  sliderItem: {
    gap: 8,
  },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sliderLeftLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sliderName: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  sliderVal: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
  },
  sliderTrackWrapper: {
    height: 30,
    justifyContent: 'center',
    position: 'relative',
  },
  sliderBgTrack: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 2,
  },
  sliderActiveTrack: {
    height: 4,
    borderRadius: 2,
    position: 'absolute',
  },
  sliderThumb: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#000',
    borderWidth: 2,
    position: 'absolute',
    transform: [{ translateX: -7 }],
  },
  syncAlgBtn: {
    height: 50,
    borderRadius: 25,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#00FFCC33',
    marginBottom: 25,
  },
  syncAlgGradient: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  syncAlgText: {
    color: '#00FFCC',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
  },
  subSectionTitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  curatedScroll: {
    gap: 12,
  },
  curatedVibeCard: {
    width: 150,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden',
    gap: 8,
  },
  vibeCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  matchBadge: {
    backgroundColor: 'rgba(0,255,204,0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  matchText: {
    color: '#00FFCC',
    fontSize: 7,
    fontWeight: '900',
  },
  vibeLabel: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 7,
    fontWeight: '900',
  },
  vibeTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 4,
  },
  vibeFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  vibeViews: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 8,
    fontWeight: '600',
  },
  slotContainer: {
    gap: 16,
  },
  slotCard: {
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden',
    gap: 10,
  },
  slotHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  slotMeta: {
    gap: 2,
  },
  slotTitle: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  slotTime: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
  },
  reachBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  reachText: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  slotDesc: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    lineHeight: 16,
  },
  slotActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  slotBtn: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  slotBtnSecondary: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  slotBtnText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  arLaunchBtn: {
    height: 50,
    borderRadius: 25,
    overflow: 'hidden',
  },
  arLaunchGradient: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  arLaunchText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
  },

  // AR Portal Overlay Styles
  arFallbackContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    padding: 40,
  },
  arFallbackText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  arFallbackSub: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  auraRingOuter: {
    position: 'absolute',
    top: '25%',
    left: '10%',
    width: '80%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  auraRingInner: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    borderWidth: 6,
    borderColor: 'transparent',
    opacity: 0.85,
  },
  arHUDContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
  },
  arHUDHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  arHUDBack: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  arHUDMeta: {
    alignItems: 'center',
    gap: 2,
  },
  arHUDTitle: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
  },
  arHUDSub: {
    color: '#00FFCC',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
  },
  arTouchSandbox: {
    flex: 1,
  },
  arSelectorPanel: {
    margin: 20,
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
    gap: 12,
  },
  arSelectorLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.5,
    textAlign: 'center',
  },
  arOptionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  arOptionBtn: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.02)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  arOptionText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  duoWaveformContainer: {
    paddingHorizontal: 20,
    marginBottom: 15,
  },
  duoWaveformBlur: {
    padding: 16,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    gap: 12,
  },
  duoWaveformText: {
    color: '#00FFCC',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  waveBarGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 30,
  },
  waveBar: {
    width: 3,
    height: 15,
    borderRadius: 1.5,
  },
});

export default TwinAIScreen;
