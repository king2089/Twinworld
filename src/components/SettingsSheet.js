import i18n from '../i18n';
import React, { useEffect, useRef, useState } from 'react';
import { 
  View, 
  StyleSheet, 
  Text, 
  TouchableOpacity, 
  Animated, 
  ScrollView,
  Alert,
  Modal,
  Platform,
  StatusBar,
  Easing,
  useWindowDimensions,
  Image
} from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { LinearGradient } from 'expo-linear-gradient';
import { NeuralBlur } from './NeuralBlur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useHapticStore } from '../services/hapticService';
import { useNeuralStore } from '../store/useNeuralStore';
import * as LocalAuthentication from 'expo-local-authentication';
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import { supabase } from '../utils/supabase';
import { notificationService } from '../services/notificationService';
import NeuralRenderingHub from './NeuralRenderingHub';

const SETTING_CATEGORIES = [
  { id: 'identity', icon: 'person-outline', label: 'IDENTITY', color: '#00CCFF' },
  { id: 'graphics', icon: 'flash-outline', label: 'ULTRA 4K', color: '#FFD700' },
  { id: 'artist', icon: 'mic-outline', label: 'ARTIST', color: '#FF3399' },
  { id: 'haptic', icon: 'finger-print-outline', label: 'SECURITY', color: '#00FFCC' },
  { id: 'privacy', icon: 'eye-off-outline', label: 'PRIVACY', color: '#FFCC00' },
  { id: 'system', icon: 'settings-outline', label: 'SYSTEM', color: '#7B2FFF' },
  { id: 'support', icon: 'help-buoy-outline', label: 'SUPPORT', color: '#00CCFF' },
  { id: 'audio', icon: 'musical-notes-outline', label: 'AUDIO', color: '#00CCFF' },
  { id: 'legal', icon: 'document-text-outline', label: 'LEGAL', color: '#00FF99' },
  { id: 'access', icon: 'power-outline', label: 'ACCESS', color: '#FF453a' },
];

const SettingItem = ({ icon, label, action, color, colors, rightElement = null, index = 0 }) => {
  const itemColor = color || (index % 2 === 0 ? '#00CCFF' : '#FF3399');
  return (
    <TouchableOpacity 
      style={styles.optionItem}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (typeof action === 'function') {
          action();
        } else {
          console.warn(`[Neural Config] Node action undefined for ${label}`);
        }
      }}
    >
      <View style={styles.optionLeft}>
        <Ionicons name={icon} size={22} color={itemColor} />
        <Text style={[styles.optionLabel, { color: itemColor }]}>{label}</Text>
      </View>
      {rightElement || <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.3)" />}
    </TouchableOpacity>
  );
};

const SettingsSheet = ({ 
  visible, 
  onClose, 
  onSignOut, 
  onEditProfile, 
  onHelpCenter, 
  onCreatorPortal, 
  onArtistPortal,
  onCreatorAnalytics, 
  onFrequencyPulse,
  onPrivacySettings,
  onTOS,
  onPrivacy,
  onGuidelines,
  onOpenSource = () => {},
  onCookies = () => {},
  onSystemsStatus,
  onUpdateCommandCenter,
  navigation
}) => {
  const { width, height } = useWindowDimensions();
  const { colors, isDark, setTheme, vibe } = useTheme();
  const user = useAuthStore(state => state?.user);
  const profile = useAuthStore(state => state?.profile);
  const updateProfile = useAuthStore(state => state?.updateProfile);
  const hapticProfile = useHapticStore(state => state?.profile);
  const setHapticProfile = useHapticStore(state => state?.setProfile);
  const config = useNeuralStore(state => state?.config);
  const toggleFlag = useNeuralStore(state => state?.toggleFlag);
  const updateConfig = useNeuralStore(state => state?.updateConfig);
  const insets = useSafeAreaInsets();
  
  const RADIUS = 170;
  const [activeCategory, setActiveCategory] = useState(null); 
  const animValue = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(height)).current;
  const [showRenderingHub, setShowRenderingHub] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [guideStep, setGuideStep] = useState(0);

  const guideSteps = [
    {
      icon: 'planet-outline',
      title: 'WELCOME TO TWIN WORLD',
      subtitle: 'MANIFEST YOUR VIBE',
      description: 'Twin World is a spatial, visual social dimension designed to synchronize your frequency. Share vertical video nodes, build private subscriber rings, and express your creative vibe.',
      color: '#00CCFF'
    },
    {
      icon: 'compass-outline',
      title: 'DYNAMIC NAVIGATION',
      subtitle: 'SEAMLESS EXPLORATION',
      description: 'Swipe vertically on the main feed to discover recommendation nodes. Tap a user’s aura-ring avatar to view their active stories. Tap "Edit Identity" in your profile to customize your custom bio badges.',
      color: '#7B2FFF'
    },
    {
      icon: 'ellipsis-horizontal-circle-outline',
      title: 'THE THREE-DOT MENU',
      subtitle: 'PROFILE OPTIONS & SECURITY',
      description: 'When viewing another node profile, the top-right three-dot menu gives you direct access to block the user securely. Direct messaging is also immediately available side-by-side with follow buttons.',
      color: '#FF3399'
    },
    {
      icon: 'settings-outline',
      title: 'CALIBRATING SETTINGS',
      subtitle: 'IMMERSE YOUR FREQUENCY',
      description: 'Tap the Settings icon on your profile to customize your immersion. Adjust high-fidelity spatial sound frequencies, toggle ray-tracing quality overrides, configure Face ID authentication, or summon your AI Twin.',
      color: '#00FFCC'
    }
  ];

  const currentGuide = guideSteps[guideStep];

  const player = useVideoPlayer(config.ASSETS.featured_video, (player) => {
    player.loop = true;
    player.muted = !config.AUDIO?.music_enabled;
    player.volume = config.AUDIO?.immersion_factor || 0.5;
    
    // Dimensional Sync: Slow down in the "Void"
    if (config.AUDIO?.reverb_preset === 'void') {
      player.playbackSpeed = 0.8;
    } else {
      player.playbackSpeed = 1.0;
    }

    if (visible) player.play();
  });

  useEffect(() => {
    if (visible) {
      if (config.AUDIO?.music_enabled) {
        player.play();
      } else {
        player.pause();
      }
      
      if (config.VISUALS?.core_orb_video_enabled) corePlayer.play();
      setActiveCategory(null);
      Animated.parallel([
        Animated.spring(slideAnim, { toValue: 0, friction: 8, useNativeDriver: true }),
        Animated.spring(animValue, { toValue: 1, friction: 8, useNativeDriver: true })
      ]).start();
      useHapticStore.getState().trigger('heartbeat');
    } else {
      player.pause();
      corePlayer.pause();
      Animated.timing(slideAnim, { toValue: height, duration: 300, useNativeDriver: true }).start();
    }
  }, [visible, height, player, corePlayer, config.AUDIO?.music_enabled]);

  const handleCategorySelect = (catId) => {
    useHapticStore.getState().trigger('resonance');
    if (catId === 'graphics') {
      setShowRenderingHub(true);
      return;
    }
    setActiveCategory(catId);
  };

  const handleNavigation = (action) => {
    onClose();
    if (typeof action === 'function') {
      action();
    }
  };

  const handleDeleteAccount = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      "TERMINATION PROTOCOL",
      "Initiating the deletion of your Neural Identity. This action will permanently sever all dimensional links. Are you absolutely certain?",
      [
        { text: "ABORT SYNC", style: "cancel" },
        { 
          text: "CONFIRM SEVERANCE", 
          style: "destructive",
          onPress: () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            Alert.alert(
              "FINAL CALIBRATION",
              "All artifacts, vibes, and connections will be purged from the core. This cannot be undone.",
              [
                { text: "CANCEL", style: "cancel" },
                { text: "PURGE IDENTITY", style: "destructive", onPress: () => {
                   Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                   onSignOut(); 
                }}
              ]
            );
          }
        }
      ]
    );
  };

  const CategoryNode = ({ item, index }) => {
    const angle = (index / SETTING_CATEGORIES.length) * 2 * Math.PI - Math.PI / 2;
    const floatAnim = useRef(new Animated.Value(0)).current;
    
    useEffect(() => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(floatAnim, { toValue: 1, duration: 2000 + index * 200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(floatAnim, { toValue: 0, duration: 2000 + index * 200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      ).start();
    }, []);

    const translateX = animValue.interpolate({
      inputRange: [0, 1],
      outputRange: [0, RADIUS * Math.cos(angle)],
    });
    const translateY = animValue.interpolate({
      inputRange: [0, 1],
      outputRange: [0, RADIUS * Math.sin(angle)],
    });
    const floatY = floatAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [-5, 5],
    });

    const activeColor = item.id === 'artist' && profile?.artist_mode_active ? '#FF3399' : item.color;

    return (
      <Animated.View style={[
        styles.nodeWrapper,
        { transform: [{ translateX }, { translateY }, { translateY: floatY }], opacity: animValue }
      ]}>
        <TouchableOpacity 
          activeOpacity={0.7}
          style={[styles.nodeCircle, { borderColor: activeColor + '44' }]} 
          onPress={() => handleCategorySelect(item.id)}
        >
          <NeuralBlur intensity={25} tint="dark" style={styles.nodeBlur}>
            <LinearGradient colors={[activeColor + '22', 'transparent']} style={StyleSheet.absoluteFill} />
            <Ionicons name={item.icon} size={28} color={activeColor} />
          </NeuralBlur>
          <Animated.Text style={[styles.nodeLabel, { color: activeColor, opacity: animValue }]}>
            {item.label}
          </Animated.Text>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  const corePlayer = useVideoPlayer(config.VISUALS?.core_orb_video_uri, (player) => {
    player.loop = true;
    player.muted = true;
    if (visible && config.VISUALS?.core_orb_video_enabled) player.play();
  });

  const RadialView = () => (
    <View style={styles.radialContainer}>
      <View style={styles.neuralWebOverlay}>
        <View style={[styles.webRing, { width: RADIUS * 2, height: RADIUS * 2, borderColor: vibe.primary + '11' }]} />
        <View style={[styles.webRing, { width: RADIUS * 1.2, height: RADIUS * 1.2, borderColor: vibe.secondary + '08' }]} />
      </View>
      <View style={styles.centerCore}>
        <TouchableOpacity 
          activeOpacity={0.9} 
          style={styles.coreCircle}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          }}
        >
            <Image 
              source={config.ASSETS?.core_logo} 
              style={{ width: 240, height: 240 }} 
              resizeMode="contain"
            />
        </TouchableOpacity>
      </View>
      {SETTING_CATEGORIES.map((item, index) => <CategoryNode key={item.id} item={item} index={index} />)}
      <Animated.Text style={[styles.radialHint, { opacity: animValue }]}>SYNCHRONIZING CONFIGURATION NODES</Animated.Text>
    </View>
  );

  const CategoryTabs = () => (
    <ScrollView 
      horizontal 
      showsHorizontalScrollIndicator={false} 
      style={styles.tabsScroll}
      contentContainerStyle={styles.tabsContent}
    >
      {SETTING_CATEGORIES.map((cat) => (
        <TouchableOpacity 
          key={cat.id} 
          style={[styles.tabItem, activeCategory === cat.id && styles.activeTabItem]}
          onPress={() => {
            useHapticStore.getState().trigger('light');
            setActiveCategory(cat.id);
          }}
        >
          <Ionicons 
            name={cat.icon} 
            size={18} 
            color={activeCategory === cat.id ? cat.color : 'rgba(255,255,255,0.4)'} 
          />
          <Text style={[
            styles.tabLabel, 
            { color: activeCategory === cat.id ? cat.color : 'rgba(255,255,255,0.4)' }
          ]}>
            {cat.label}
          </Text>
          {activeCategory === cat.id && (
            <View style={[styles.activeTabIndicator, { backgroundColor: cat.color }]} />
          )}
        </TouchableOpacity>
      ))}
    </ScrollView>
  );

  const SubMenuView = () => (
    <View style={styles.subMenuContainer}>
      <NeuralBlur intensity={40} tint="dark" style={styles.subMenuHeaderBlur}>
        <TouchableOpacity style={styles.backToOrbit} onPress={() => { useHapticStore.getState().trigger('light'); setActiveCategory(null); }}>
          <Ionicons name="apps-outline" size={20} color="#00CCFF" />
          <Text style={[styles.backToOrbitText, { color: '#00CCFF' }]}>{i18n.t('return_to_hub')}</Text>
        </TouchableOpacity>
        <Text style={[styles.categoryTitle, { color: '#FF3399' }]}>{activeCategory?.toUpperCase()}</Text>
      </NeuralBlur>
      <CategoryTabs />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scrollContent, { paddingTop: 10 }]}>
        <View style={styles.holographicList}>
          {activeCategory === 'identity' && (
            <>
              <Text style={[styles.sectionHeader, { color: '#00CCFF' }]}>{i18n.t('profile_identity')}</Text>
              <SettingItem index={0} icon="person-outline" label="Edit Profile" action={() => handleNavigation(onEditProfile)} colors={colors} />
              <SettingItem index={1} icon="cube-outline" label="Creator Portal" action={() => handleNavigation(onCreatorPortal)} colors={colors} />
              <SettingItem index={2} icon="stats-chart-outline" label="Neural Analytics" action={() => handleNavigation(onCreatorAnalytics)} colors={colors} />
              <SettingItem index={3} icon="pulse-outline" label="Frequency Pulse" action={() => handleNavigation(onFrequencyPulse)} colors={colors} />
            </>
          )}
          {activeCategory === 'artist' && (
            <>
              <Text style={[styles.sectionHeader, { color: '#FF3399' }]}>{i18n.t('artist_protocols')}</Text>
              <SettingItem index={0} icon="radio-outline" label="Artist Mode" action={async () => {
                const newState = !profile?.artist_mode_active;
                await updateProfile({ ...profile, artist_mode_active: newState });
                useHapticStore.getState().trigger('success');
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: vibe.primary }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: profile?.artist_mode_active ? 20 : 0 }] }]} />
                </View>
              } />
              <SettingItem index={1} icon="mic-outline" label="Artist Portal" action={() => handleNavigation(onArtistPortal)} colors={colors} />
            </>
          )}
          {activeCategory === 'blogger' && (
            <>
              <Text style={[styles.sectionHeader, { color: '#00CCFF' }]}>{i18n.t('blogger_protocols')}</Text>
              <SettingItem index={0} icon="grid-outline" label="Blogger Dashboard" action={() => handleNavigation(() => navigation.navigate('BloggerDashboard'))} colors={colors} />
              <SettingItem index={1} icon="flash-outline" label="Synergy Optimization" action={() => {}} colors={colors} />
              <SettingItem index={2} icon="reader-outline" label="Content Guidelines" action={() => handleNavigation(onGuidelines)} colors={colors} />
            </>
          )}
          {activeCategory === 'support' && (
            <>
              <Text style={[styles.sectionHeader, { color: '#FF3399' }]}>{i18n.t('neural_support')}</Text>
              <SettingItem index={0} icon="rocket-outline" label="Get Started Guide" action={() => { useHapticStore.getState().trigger('success'); setShowGuide(true); setGuideStep(0); }} colors={colors} />
              <SettingItem index={1} icon="help-circle-outline" label="Help Center" action={() => handleNavigation(onHelpCenter)} colors={colors} />
              <SettingItem index={2} icon="chatbubbles-outline" label="Twin AI Assistant" action={() => handleNavigation(() => navigation.navigate('TwinAI', { mode: 'support' }))} colors={colors} />
              <SettingItem index={3} icon="reader-outline" label="Community Guidelines" action={() => handleNavigation(onGuidelines)} colors={colors} />
            </>
          )}
          {activeCategory === 'audio' && (
            <>
              <Text style={[styles.sectionHeader, { color: '#00CCFF' }]}>{i18n.t('neural_audio_engine')}</Text>
              <SettingItem index={0} icon="musical-note-outline" label="Neural Music" action={() => {
                const newState = !config.AUDIO?.music_enabled;
                updateConfig('AUDIO', { music_enabled: newState });
                updateProfile({ music_enabled: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: config.AUDIO?.music_enabled ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: config.AUDIO?.music_enabled ? 20 : 0 }] }]} />
                </View>
              } />

              <Text style={[styles.sectionHeader, { color: '#FF3399', marginTop: 20 }]}>{i18n.t('volume_calibration')}</Text>
              <View style={styles.themeRow}>
                {[0, 0.25, 0.5, 0.75, 1].map(vol => (
                  <TouchableOpacity 
                    key={vol} 
                    style={[styles.themeBtn, (config.AUDIO?.music_volume === vol || (vol === 0.5 && !config.AUDIO?.music_volume)) && { borderColor: vibe.primary, backgroundColor: vibe.primary + '11' }]} 
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      updateConfig('AUDIO', { music_volume: vol });
                      updateProfile({ music_volume: vol });
                    }}
                  >
                    <Text style={[styles.hapticPillText, (config.AUDIO?.music_volume === vol || (vol === 0.5 && !config.AUDIO?.music_volume)) && { color: vibe.primary }]}>{Math.round(vol * 100)}%</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <SettingItem index={1} icon="pulse-outline" label="Intelligent Audio Sync" action={() => {
                const newState = !config.AUDIO?.i_audio_sync_enabled;
                updateConfig('AUDIO', { i_audio_sync_enabled: newState });
                updateProfile({ i_audio_sync_enabled: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: config.AUDIO?.i_audio_sync_enabled ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: config.AUDIO?.i_audio_sync_enabled ? 20 : 0 }] }]} />
                </View>
              } />

              <SettingItem index={2} icon="options-outline" label="Adaptive Normalization" action={() => {
                const newState = !config.AUDIO?.adaptive_normalization;
                updateConfig('AUDIO', { adaptive_normalization: newState });
                updateProfile({ adaptive_normalization: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: config.AUDIO?.adaptive_normalization ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: config.AUDIO?.adaptive_normalization ? 20 : 0 }] }]} />
                </View>
              } />

              <Text style={[styles.sectionHeader, { color: '#00CCFF', marginTop: 20 }]}>{i18n.t('neural_transitions')}</Text>
              <View style={styles.themeRow}>
                {[0, 250, 500, 1000].map(ms => (
                  <TouchableOpacity 
                    key={ms} 
                    style={[styles.themeBtn, config.AUDIO?.cross_fade_ms === ms && { borderColor: vibe.primary, backgroundColor: vibe.primary + '11' }]} 
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      updateConfig('AUDIO', { cross_fade_ms: ms });
                      updateProfile({ cross_fade_ms: ms });
                    }}
                  >
                    <Text style={[styles.hapticPillText, config.AUDIO?.cross_fade_ms === ms && { color: vibe.primary }]}>{ms}ms</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[styles.sectionHeader, { color: '#FF3399', marginTop: 20 }]}>{i18n.t('dimensional_reverb')}</Text>
              <View style={styles.hapticProfileGrid}>
                {['none', 'room', 'hall', 'cathedral', 'void'].map(r => (
                  <TouchableOpacity 
                    key={r} 
                    style={[styles.hapticPill, config.AUDIO?.reverb_preset === r && { backgroundColor: vibe.primary }]} 
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      updateConfig('AUDIO', { reverb_preset: r });
                      updateProfile({ reverb_preset: r });
                    }}
                  >
                    <Text style={[styles.hapticPillText, config.AUDIO?.reverb_preset === r && { color: '#000' }]}>{r.toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              
              <Text style={[styles.sectionHeader, { color: '#00CCFF', marginTop: 20 }]}>{i18n.t('spatial_fidelity')}</Text>
              <View style={styles.themeRow}>
                {[44100, 48000, 96000].map(freq => (
                  <TouchableOpacity 
                    key={freq} 
                    style={[styles.themeBtn, config.AUDIO?.spatial_frequency === freq && { borderColor: vibe.primary, backgroundColor: vibe.primary + '11' }]} 
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      updateConfig('AUDIO', { spatial_frequency: freq });
                    }}
                  >
                    <Text style={[styles.hapticPillText, config.AUDIO?.spatial_frequency === freq && { color: vibe.primary }]}>{freq / 1000}kHz</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <SettingItem index={3} icon="volume-high-outline" label="Noise Reduction" action={() => {
                updateConfig('AUDIO', { neural_noise_reduction: !config.AUDIO?.neural_noise_reduction });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: config.AUDIO?.neural_noise_reduction ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: config.AUDIO?.neural_noise_reduction ? 20 : 0 }] }]} />
                </View>
              } />

              <Text style={[styles.sectionHeader, { color: '#FF3399', marginTop: 20 }]}>{i18n.t('omni_vision_protocols')}</Text>
              <SettingItem index={4} icon="film-outline" label="Cinematic Gating (21:9)" action={() => {
                const newState = !config.AUDIO?.cinematic_mode;
                updateConfig('AUDIO', { cinematic_mode: newState });
                updateProfile({ cinematic_mode: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: config.AUDIO?.cinematic_mode ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: config.AUDIO?.cinematic_mode ? 20 : 0 }] }]} />
                </View>
              } />

              <SettingItem index={5} icon="color-palette-outline" label="Vibe-Sync Visuals" action={() => {
                const newState = !config.AUDIO?.vibe_sync_visuals;
                updateConfig('AUDIO', { vibe_sync_visuals: newState });
                updateProfile({ vibe_sync_visuals: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: config.AUDIO?.vibe_sync_visuals ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: config.AUDIO?.vibe_sync_visuals ? 20 : 0 }] }]} />
                </View>
              } />
            </>
          )}
          {activeCategory === 'graphics' && (
            <>
              <Text style={[styles.sectionHeader, { color: '#00CCFF' }]}>{i18n.t('fidelity_presets')}</Text>
              <View style={styles.hapticProfileGrid}>
                {['performance', 'balanced', 'fidelity'].map(m => (
                  <TouchableOpacity 
                    key={m} 
                    style={[styles.hapticPill, profile?.fidelity_mode === m && { backgroundColor: vibe.primary }]} 
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                      let updates = { fidelity_mode: m };
                      if (m === 'performance') {
                        updates = { ...updates, fps_limit: 120, rendering_quality: 'low', ray_tracing_enabled: false, dynamic_body_reflections: false };
                      } else if (m === 'balanced') {
                        updates = { ...updates, fps_limit: 60, rendering_quality: 'medium', ray_tracing_enabled: false, dynamic_body_reflections: false };
                      } else if (m === 'fidelity') {
                        updates = { ...updates, fps_limit: 60, rendering_quality: 'high', ray_tracing_enabled: true, dynamic_body_reflections: true };
                      }
                      updateConfig('GRAPHICS', updates);
                      updateProfile(updates);
                    }}
                  >
                    <Text style={[styles.hapticPillText, profile?.fidelity_mode === m && { color: '#000' }]}>{(m || '').toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>
 
              <Text style={[styles.sectionHeader, { color: '#FF3399', marginTop: 15 }]}>{i18n.t('quality_overrides')}</Text>
              <View style={styles.hapticProfileGrid}>
                {['low', 'medium', 'high', 'ultra_4k'].map(t => (
                  <TouchableOpacity 
                    key={t} 
                    style={[styles.hapticPill, profile?.rendering_quality === t && { backgroundColor: vibe.primary }]} 
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                      updateConfig('GRAPHICS', { rendering_quality: t });
                      updateProfile({ rendering_quality: t });
                    }}
                  >
                    <Text style={[styles.hapticPillText, profile?.rendering_quality === t && { color: '#000' }]}>{t === 'medium' ? 'MID' : (t || '').toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>
 
              <SettingItem index={0} icon="flash-outline" label="Ray Tracing Simulation" action={() => {
                const newState = !config.GRAPHICS?.ray_tracing_enabled;
                updateConfig('GRAPHICS', { ray_tracing_enabled: newState });
                updateProfile({ ray_tracing_enabled: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: config.GRAPHICS?.ray_tracing_enabled ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: config.GRAPHICS?.ray_tracing_enabled ? 20 : 0 }] }]} />
                </View>
              } />

              <SettingItem index={1} icon="body-outline" label="Dynamic Reflections" action={() => {
                const newState = !config.GRAPHICS?.dynamic_body_reflections;
                updateConfig('GRAPHICS', { dynamic_body_reflections: newState });
                updateProfile({ dynamic_body_reflections: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: config.GRAPHICS?.dynamic_body_reflections ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: config.GRAPHICS?.dynamic_body_reflections ? 20 : 0 }] }]} />
                </View>
              } />

              <SettingItem index={2} icon="sunny-outline" label="Light Up Your Moments" action={() => {
                const newState = !config.GRAPHICS?.light_up_moments;
                updateConfig('GRAPHICS', { light_up_moments: newState });
                updateProfile({ light_up_moments: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: config.GRAPHICS?.light_up_moments ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: config.GRAPHICS?.light_up_moments ? 20 : 0 }] }]} />
                </View>
              } />

              <SettingItem index={3} icon="cube-outline" label="3D UI Depth" action={() => {
                const newState = !config.GRAPHICS?.ui_depth_enabled;
                updateConfig('GRAPHICS', { ui_depth_enabled: newState });
                updateProfile({ ui_depth_enabled: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: config.GRAPHICS?.ui_depth_enabled ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: config.GRAPHICS?.ui_depth_enabled ? 20 : 0 }] }]} />
                </View>
              } />

              <SettingItem index={4} icon="sparkles-outline" label="Realistic Glow" action={() => {
                const newState = !config.GRAPHICS?.realistic_glow_enabled;
                updateConfig('GRAPHICS', { realistic_glow_enabled: newState });
                updateProfile({ realistic_glow_enabled: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: config.GRAPHICS?.realistic_glow_enabled ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: config.GRAPHICS?.realistic_glow_enabled ? 20 : 0 }] }]} />
                </View>
              } />

              <SettingItem index={5} icon="cube-outline" label="Spatial 3D UI" action={() => {
                const newState = !config.THREE_D_UI?.spatial_interaction_active;
                updateConfig('THREE_D_UI', { spatial_interaction_active: newState, trigger_profile_enabled: newState });
                updateConfig('GRAPHICS', { spatial_ui_enabled: newState });
                updateProfile({ spatial_ui_enabled: newState, three_d_ui_active: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                Alert.alert("SPATIAL PROTOCOL", "3D Interaction Layer has been manifested in your profile.");
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: config.THREE_D_UI?.spatial_interaction_active ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: config.THREE_D_UI?.spatial_interaction_active ? 20 : 0 }] }]} />
                </View>
              } />
            </>
          )}
          {activeCategory === 'haptic' && (
            <>
              <Text style={[styles.sectionHeader, { color: '#00CCFF' }]}>{i18n.t('neural_security')}</Text>
              <SettingItem 
                index={0}
                icon="finger-print-outline" 
                label={Platform.OS === 'ios' ? 'Face ID / Touch ID' : 'Biometric Auth'} 
                action={async () => {
                  const hasHardware = await LocalAuthentication.hasHardwareAsync();
                  const isEnrolled = await LocalAuthentication.isEnrolledAsync();
                  
                  if (!hasHardware || !isEnrolled) {
                    Alert.alert('Security Protocol Error', 'No biometric identity found on this device.');
                    return;
                  }

                  const newState = !profile?.biometric_enabled;
                  
                  if (newState) {
                    const result = await LocalAuthentication.authenticateAsync({
                      promptMessage: 'Confirm identity for Neural Sync',
                      fallbackLabel: 'Use Passcode',
                    });
                    
                    if (result.success) {
                      await updateProfile({ ...profile, biometric_enabled: true });
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    }
                  } else {
                    await updateProfile({ ...profile, biometric_enabled: false });
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  }
                }} 
                colors={colors}
                rightElement={
                  <View style={[styles.toggleTrack, { backgroundColor: profile?.biometric_enabled ? '#00FFCC' : 'rgba(255,255,255,0.1)' }]}>
                    <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: profile?.biometric_enabled ? 20 : 0 }] }]} />
                  </View>
                }
              />

              <Text style={[styles.sectionHeader, { color: '#FF3399', marginTop: 20 }]}>{i18n.t('spatial_haptics')}</Text>
              <View style={styles.hapticProfileGrid}>
                {['serene', 'kinetic', 'aggressive'].map(p => (
                  <TouchableOpacity key={p} style={[styles.hapticPill, hapticProfile === p && { backgroundColor: vibe.primary }]} onPress={() => { setHapticProfile(p); setTimeout(() => useHapticStore.getState().trigger('success'), 100); }}>
                    <Text style={[styles.hapticPillText, hapticProfile === p && { color: '#000' }]}>{p.toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <SettingItem index={1} icon="pulse-outline" label="Intensity Calibration" action={() => {}} colors={colors} />
            </>
          )}
          {activeCategory === 'system' && (
            <>
              <Text style={[styles.sectionHeader, { color: '#00CCFF' }]}>{i18n.t('dimensional_core')}</Text>
              <SettingItem index={0} icon="sync-outline" label="Registry Audit" action={() => handleNavigation(onUpdateCommandCenter)} colors={colors} />
              {user?.id === '6c845bf5-9005-4f40-a193-471241951551' && (
                <TouchableOpacity onLongPress={() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); Alert.alert('GOD MODE ACTIVE', 'Dimensional terminal unlocked.'); }} delayLongPress={2000}>
                  <SettingItem index={1} icon="terminal-outline" label="System Terminal" action={() => {}} colors={colors} />
                </TouchableOpacity>
              )}
              <SettingItem index={2} icon="notifications-outline" label="Push Notifications" action={async () => {
                const newState = !profile?.notifications_enabled;
                if (newState) {
                  const token = await notificationService.registerForPushNotificationsAsync(user.id);
                  if (!token) {
                    Alert.alert('Neural Sync Failed', 'Could not manifest push token. Please check your device permissions.');
                    return;
                  }
                } else {
                  await updateProfile({ ...profile, notifications_enabled: false });
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                }
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: profile?.notifications_enabled ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: profile?.notifications_enabled ? 20 : 0 }] }]} />
                </View>
              } />
              <SettingItem index={3} icon="play-circle-outline" label="Autoplay Videos" action={async () => {
                const newState = !profile?.autoplay_enabled;
                await updateProfile({ ...profile, autoplay_enabled: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: profile?.autoplay_enabled !== false ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: (profile?.autoplay_enabled !== false) ? 20 : 0 }] }]} />
                </View>
              } />
              <SettingItem index={4} icon="swap-vertical-outline" label="Auto-Scroll Feed" action={async () => {
                const newState = !profile?.auto_scroll_enabled;
                await updateProfile({ ...profile, auto_scroll_enabled: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: profile?.auto_scroll_enabled ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: profile?.auto_scroll_enabled ? 20 : 0 }] }]} />
                </View>
              } />

              <SettingItem index={5} icon="hardware-chip-outline" label="Autonomous AI Curation" action={async () => {
                const newState = !profile?.autonomous_curation_enabled;
                await updateProfile({ ...profile, autonomous_curation_enabled: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                Alert.alert("NEURAL AGENT PROTOCOL", newState ? "Twin AI authorized to publish optimized drafts to your channel." : "Autonomous publishing revoked.");
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: profile?.autonomous_curation_enabled ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: profile?.autonomous_curation_enabled ? 20 : 0 }] }]} />
                </View>
              } />

              <SettingItem 
                index={6} 
                icon="speedometer-outline" 
                label="Smart RAM AI Optimization" 
                action={() => {
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                  Alert.alert(
                    "SMART RAM AI LOCK",
                    `This safety protocol is locked ON to prevent thermal overheating and optimize physical memory footprint.\n\nDetected Tier: ${profile?.detected_device_tier === 'low-end' ? 'Low-End (Login Device)' : 'High-End Dimension'}\nMemory Profile: ${profile?.device_memory_gb ? profile.device_memory_gb + ' GB RAM' : 'Automatic Detect'}`
                  );
                }} 
                colors={colors} 
                rightElement={
                  <View style={[styles.toggleTrack, { backgroundColor: vibe.primary, opacity: 0.6 }]}>
                    <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: 20 }] }]} />
                  </View>
                } 
              />

              <Text style={[styles.sectionHeader, { color: '#FF3399', marginTop: 20 }]}>{i18n.t('neural_visuals')}</Text>
              <SettingItem 
                index={8}
                icon="videocam-outline" 
                label="Core Orb Video" 
                action={async () => {
                  const newState = profile?.core_orb_video_enabled !== false ? false : true;
                  await updateProfile({ ...profile, core_orb_video_enabled: newState });
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                }} 
                colors={colors}
                rightElement={
                  <View style={[styles.toggleTrack, { backgroundColor: (profile?.core_orb_video_enabled !== false) ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                    <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: (profile?.core_orb_video_enabled !== false) ? 20 : 0 }] }]} />
                  </View>
                }
              />


              <Text style={[styles.sectionHeader, { color: '#00CCFF', marginTop: 20 }]}>{i18n.t('experimental_manifestations')}</Text>
              {Object.keys(config.EXPERIMENTAL_FLAGS).map((flag, idx) => (
                <SettingItem 
                  key={flag}
                  index={idx + 10}
                  icon="flask-outline" 
                  label={flag.replace(/_/g, ' ').toUpperCase()} 
                  action={() => {
                    toggleFlag(flag);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  }} 
                  colors={colors}
                  rightElement={
                    <View style={[styles.toggleTrack, { backgroundColor: config.EXPERIMENTAL_FLAGS[flag] ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                      <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: config.EXPERIMENTAL_FLAGS[flag] ? 20 : 0 }] }]} />
                    </View>
                  }
                />
              ))}
            </>
          )}
          {activeCategory === 'privacy' && (
            <>
              <Text style={[styles.sectionHeader, { color: '#00CCFF' }]}>{i18n.t('neural_stealth')}</Text>
              <SettingItem index={0} icon="eye-off-outline" label="Incognito Mode" action={async () => {
                const newState = !profile?.incognito_mode;
                await updateProfile({ ...profile, incognito_mode: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: profile?.incognito_mode ? '#FFCC00' : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: profile?.incognito_mode ? 20 : 0 }] }]} />
                </View>
              } />
              <SettingItem index={1} icon="shield-outline" label="Private Profile" action={async () => {
                const newState = !profile?.is_private_profile;
                await updateProfile({ ...profile, is_private_profile: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: profile?.is_private_profile ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: profile?.is_private_profile ? 20 : 0 }] }]} />
                </View>
              } />
              <SettingItem index={2} icon="ban-outline" label="Blocked Nodes" action={() => handleNavigation(() => navigation.navigate('BlockedNodes'))} colors={colors} />
              <SettingItem index={3} icon="text-outline" label="Muted Neural Keywords" action={() => {}} colors={colors} />
              <SettingItem index={4} icon="lock-closed-outline" label="Privacy Settings" action={() => handleNavigation(onPrivacySettings)} colors={colors} />
            </>
          )}
          {activeCategory === 'legal' && (
            <>
              <Text style={[styles.sectionHeader, { color: '#FF3399' }]}>{i18n.t('legal_artifacts')}</Text>
              <SettingItem index={0} icon="document-text-outline" label="Terms of Service" action={() => handleNavigation(onTOS)} colors={colors} />
              <SettingItem index={1} icon="shield-checkmark-outline" label="Privacy Policy" action={() => handleNavigation(onPrivacy)} colors={colors} />
              <SettingItem index={2} icon="people-outline" label="Community Guidelines" action={() => handleNavigation(onGuidelines)} colors={colors} />
              <SettingItem index={3} icon="code-slash-outline" label="Open Source Registry" action={() => handleNavigation(onOpenSource)} colors={colors} />
              <SettingItem index={4} icon="shield-checkmark-outline" label="Cookie Registry" action={() => handleNavigation(onCookies)} colors={colors} />
            </>
          )}
          {activeCategory === 'access' && (
            <>
              <Text style={[styles.sectionHeader, { color: '#00CCFF' }]}>{i18n.t('access_terminal')}</Text>
              <TouchableOpacity style={styles.signOutBtn} onPress={onSignOut}>
                <LinearGradient colors={['rgba(255,69,58,0.2)', 'rgba(255,69,58,0.05)']} style={styles.signOutGradient}>
                  <Text style={styles.signOutText}>{i18n.t('terminate_session')}</Text>
                </LinearGradient>
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteAccountLink} onPress={handleDeleteAccount}>
                <Text style={styles.deleteAccountText}>{i18n.t('delete_account_protocol')}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );

  return (
    <Modal visible={visible} transparent animationType="fade">
      <Animated.View style={[styles.sheetContainer, { transform: [{ translateY: slideAnim }] }]}>
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          nativeControls={false}
        />
        <NeuralBlur intensity={60} tint="dark" style={StyleSheet.absoluteFill}>
          <View style={[styles.ambientGlow, { top: -100, left: -100, backgroundColor: vibe.primary + '05' }]} />
          <View style={[styles.ambientGlow, { bottom: -100, right: -100, backgroundColor: vibe.secondary + '05' }]} />
          <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
            <View style={styles.headerTitleWrapper}>
               <View style={[styles.headerStatusDot, { backgroundColor: '#FF3399' }]} />
               <Text style={[styles.headerTitle, { color: '#00CCFF' }]}>NEURAL CONFIG V{config.VERSION}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <NeuralBlur intensity={20} tint="light" style={styles.closeBlur}><Ionicons name="close" size={24} color="#fff" /></NeuralBlur>
            </TouchableOpacity>
          </View>
          {activeCategory ? <SubMenuView /> : <RadialView />}
          <View style={[styles.footerStatus, { paddingBottom: insets.bottom + 10 }]}>
             <Text style={styles.footerStatusText}>STABLE SYNC • {user?.email?.toUpperCase()}</Text>
          </View>
        </NeuralBlur>
      </Animated.View>
      <NeuralRenderingHub 
        visible={showRenderingHub} 
        onClose={() => setShowRenderingHub(false)} 
      />
      
      {/* Dynamic Immersive Get Started Guide Modal */}
      <Modal visible={showGuide} transparent animationType="fade" onRequestClose={() => setShowGuide(false)}>
        <View style={styles.guideOverlay}>
          <NeuralBlur intensity={95} tint="dark" style={StyleSheet.absoluteFill}>
            <View style={[styles.ambientGlow, { top: -50, left: -50, backgroundColor: currentGuide.color + '15' }]} />
            
            <View style={[styles.guideHeader, { paddingTop: insets.top + 20 }]}>
              <Text style={styles.guideStepIndicator}>STEP {guideStep + 1} OF {guideSteps.length}</Text>
              <TouchableOpacity onPress={() => setShowGuide(false)} style={styles.guideCloseBtn}>
                <Ionicons name="close" size={24} color="rgba(255,255,255,0.4)" />
              </TouchableOpacity>
            </View>

            <View style={styles.guideBody}>
              <View style={[styles.guideIconContainer, { borderColor: currentGuide.color + '44', shadowColor: currentGuide.color }]}>
                <LinearGradient colors={[currentGuide.color + '22', 'transparent']} style={StyleSheet.absoluteFill} />
                <Ionicons name={currentGuide.icon} size={64} color={currentGuide.color} />
              </View>

              <Text style={[styles.guideTitle, { color: currentGuide.color }]}>{currentGuide.title}</Text>
              <Text style={styles.guideSubtitle}>{currentGuide.subtitle}</Text>
              <Text style={styles.guideDescription}>{currentGuide.description}</Text>
            </View>

            <View style={[styles.guideFooter, { paddingBottom: insets.bottom + 30 }]}>
              <View style={styles.guidePips}>
                {guideSteps.map((_, i) => (
                  <View 
                    key={i} 
                    style={[
                      styles.guidePip, 
                      { 
                        backgroundColor: i === guideStep ? currentGuide.color : 'rgba(255,255,255,0.15)',
                        width: i === guideStep ? 24 : 8 
                      }
                    ]} 
                  />
                ))}
              </View>

              <TouchableOpacity 
                style={styles.guidePrimaryAction}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  if (guideStep < guideSteps.length - 1) {
                    setGuideStep(guideStep + 1);
                  } else {
                    setShowGuide(false);
                  }
                }}
              >
                <LinearGradient 
                  colors={[currentGuide.color, currentGuide.color === '#00CCFF' ? '#7B2FFF' : '#FF3399']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.guideActionGradient}
                >
                  <Text style={styles.guideActionText}>
                    {guideStep < guideSteps.length - 1 ? 'CONTINUE SYNC' : 'ENTER TWIN WORLD'}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color="#fff" />
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </NeuralBlur>
        </View>
      </Modal>
    </Modal>
  );
};

const styles = StyleSheet.create({
  sheetContainer: { flex: 1 },
  ambientGlow: { position: 'absolute', width: 400, height: 400, borderRadius: 200 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingBottom: 20, zIndex: 10 },
  headerTitleWrapper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerStatusDot: { width: 6, height: 6, borderRadius: 3, shadowColor: '#00FF99', shadowOpacity: 1, shadowRadius: 4 },
  headerTitle: { color: '#fff', fontSize: 10, fontWeight: '900', letterSpacing: 3, opacity: 0.8 },
  closeBtn: { width: 40, height: 40, borderRadius: 20, overflow: 'hidden' },
  closeBlur: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  radialContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  neuralWebOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', pointerEvents: 'none' },
  webRing: { position: 'absolute', borderWidth: 1, borderRadius: 1000, opacity: 0.5 },
  centerCore: { width: 240, height: 240, justifyContent: 'center', alignItems: 'center' },
  coreAura: { width: 240, height: 240, borderRadius: 120, justifyContent: 'center', alignItems: 'center', zIndex: 10 },
  corePulse: { ...StyleSheet.absoluteFillObject, borderRadius: 120 },
  coreCircle: { width: 240, height: 240, justifyContent: 'center', alignItems: 'center' },
  coreInnerGlow: { ...StyleSheet.absoluteFillObject, borderRadius: 55, borderWidth: 2, borderColor: 'rgba(255,255,255,0.2)' },
  nodeWrapper: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  nodeCircle: { width: 80, height: 80, borderRadius: 40, borderWidth: 1.5, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.02)' },
  nodeBlur: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
  nodeLabel: { position: 'absolute', bottom: -28, fontSize: 8, fontWeight: '900', letterSpacing: 1.5, textAlign: 'center', width: 100 },
  radialHint: { position: 'absolute', bottom: 80, color: 'rgba(255,255,255,0.2)', fontSize: 9, fontWeight: '900', letterSpacing: 2 },
  subMenuContainer: { flex: 1 },
  subMenuHeaderBlur: { paddingHorizontal: 24, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  categoryTitle: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 2 },
  holographicList: { gap: 5 },
  scrollContent: { padding: 24, paddingBottom: 100 },
  backToOrbit: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backToOrbitText: { fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  tabsScroll: { flexGrow: 0, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  tabsContent: { paddingHorizontal: 24, paddingVertical: 12, gap: 20 },
  tabItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 4 },
  activeTabItem: { opacity: 1 },
  tabLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  activeTabIndicator: { position: 'absolute', bottom: -14, left: 0, right: 0, height: 3, borderRadius: 1.5, shadowOpacity: 0.8, shadowRadius: 4 },
  sectionHeader: { fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 15, marginTop: 20, textTransform: 'uppercase' },
  optionItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 18, paddingHorizontal: 15, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.02)', marginBottom: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  optionLeft: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  optionLabel: { fontSize: 15, fontWeight: '600' },
  toggleTrack: { width: 44, height: 24, borderRadius: 12, justifyContent: 'center' },
  toggleThumb: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 2 },
  themeRow: { flexDirection: 'row', gap: 12, marginBottom: 10 },
  themeBtn: { flex: 1, height: 50, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.03)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  themeBtnActive: { backgroundColor: 'rgba(0, 204, 255, 0.05)' },
  hapticProfileGrid: { flexDirection: 'row', gap: 8, marginBottom: 20, paddingHorizontal: 5 },
  hapticPill: { flex: 1, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.05)' },
  hapticPillText: { color: 'rgba(255,255,255,0.6)', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  signOutBtn: { height: 60, borderRadius: 20, overflow: 'hidden', marginTop: 20 },
  signOutGradient: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  signOutText: { color: '#FF453a', fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  deleteAccountLink: { alignSelf: 'center', marginTop: 20 },
  deleteAccountText: { color: 'rgba(255,255,255,0.2)', fontSize: 10, fontWeight: '600', textDecorationLine: 'underline' },
  footerStatus: { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' },
  footerStatusText: { color: 'rgba(255,255,255,0.15)', fontSize: 8, fontWeight: '800', letterSpacing: 2 },
  guideOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
  },
  guideHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  guideStepIndicator: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
  },
  guideCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  guideBody: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 30,
    marginTop: -40,
  },
  guideIconContainer: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 40,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
  },
  guideTitle: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 1.5,
    textAlign: 'center',
  },
  guideSubtitle: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 3,
    marginTop: 8,
    opacity: 0.6,
  },
  guideDescription: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 24,
    paddingHorizontal: 10,
  },
  guideFooter: {
    alignItems: 'center',
    paddingHorizontal: 24,
    gap: 30,
  },
  guidePips: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  guidePip: {
    height: 8,
    borderRadius: 4,
  },
  guidePrimaryAction: {
    width: '100%',
    height: 60,
    borderRadius: 20,
    overflow: 'hidden',
  },
  guideActionGradient: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  guideActionText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
  },
});

export default SettingsSheet;
