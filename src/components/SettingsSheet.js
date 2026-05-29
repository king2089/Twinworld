import i18n from '../i18n';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Image,
  Switch,
  InteractionManager,
} from 'react-native';
import { VideoView } from 'expo-video';
import { useStableVideoPlayer } from '../hooks/useStableVideoPlayer';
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
import Gfx50CoreTrio from './commandCenter/Gfx50CoreTrio';
import { persistGfx50Field } from '../utils/gfx50Persist';
import { mediaCache } from '../utils/MediaCache';
import { buildFidelityPresetPatch } from '../utils/smartRamPerformance';
import {
  registerSettingsFeaturedPlayer,
  unregisterSettingsFeaturedPlayer,
} from '../services/neuralBackgroundAudio';
import { NEURAL_CONFIG, getNeuralSettingsHubDisplay } from '../config/neuralConfig';
import NeuralConfigHubHome from './settings/NeuralConfigHubHome';
import NeuralConfigCategoryTabBar from './settings/NeuralConfigCategoryTabBar';
import { navigateFromSettings } from '../utils/neuralConfigNavigation';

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
  onSystemsStatus,
  onUpdateCommandCenter,
  navigation
}) => {
  const { width, height } = useWindowDimensions();
  const { colors, isDark, setTheme, vibe } = useTheme();
  const user = useAuthStore(state => state?.user);
  const profile = useAuthStore(state => state?.profile);
  const updateProfile = useAuthStore(state => state?.updateProfile);
  const updateConfig = useNeuralStore(state => state?.updateConfig);
  const persistNeuralToCloud = useNeuralStore(state => state?.persistToCloud);
  const hapticProfile = useHapticStore(state => state?.profile);
  const setHapticProfile = useHapticStore(state => state?.setProfile);
  const config = useNeuralStore(state => state?.config) ?? NEURAL_CONFIG;
  const toggleFlag = useNeuralStore(state => state?.toggleFlag);
  const insets = useSafeAreaInsets();

  const hubDisplay = React.useMemo(
    () => getNeuralSettingsHubDisplay(config, { userEmail: user?.email }),
    [config, user?.email],
  );

  const [activeCategory, setActiveCategory] = useState(null);
  const animValue = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(height)).current;
  const wasVisibleRef = useRef(false);
  const [showRenderingHub, setShowRenderingHub] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [guideStep, setGuideStep] = useState(0);
  const [cacheInfo, setCacheInfo] = useState({ totalSize: 0, maxSize: 250 * 1024 * 1024 });
  const [showRAMDiagnostics, setShowRAMDiagnostics] = useState(false);
  const [isOptimizing, setIsOptimizing] = useState(false);

  useEffect(() => {
    if (visible) {
      let isMounted = true;
      const fetchCacheSize = async () => {
        try {
          const info = await mediaCache.getCacheSizeInfo();
          if (isMounted) setCacheInfo(info);
        } catch (e) {
          console.warn('[SettingsSheet] Failed to get cache footprint:', e);
        }
      };
      fetchCacheSize();
      return () => {
        isMounted = false;
      };
    }
  }, [visible]);

  useEffect(() => {
    if (!showRAMDiagnostics) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const needsAudit =
          profile?.device_memory_gb == null || !profile?.detected_device_tier;
        await useAuthStore.getState().profileDevice({ force: needsAudit });
        const info = await mediaCache.getCacheSizeInfo();
        if (!cancelled) setCacheInfo(info);
      } catch (e) {
        console.warn('[Smart RAM AI] Diagnostics refresh failed:', e?.message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [showRAMDiagnostics, profile?.device_memory_gb, profile?.detected_device_tier]);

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

  const musicAllowed = !!user?.id && config.AUDIO?.music_enabled !== false;
  const featuredEnabled = visible && musicAllowed && Platform.OS !== 'android';

  const reducedEffects =
    Platform.OS === 'android' ||
    config.GRAPHICS?.rendering_quality === 'low' ||
    config.GRAPHICS?.fidelity_mode === 'performance';

  const sheetBlurIntensity = reducedEffects ? 0 : Platform.OS === 'ios' ? 60 : 40;

  const { player, showPlayer: showFeaturedVideo } = useStableVideoPlayer(
    config.ASSETS?.featured_video,
    {
      enabled: featuredEnabled,
      loop: true,
      muted: false,
      autoPlay: true,
    },
  );

  useEffect(() => {
    if (player) registerSettingsFeaturedPlayer(player);
    return () => unregisterSettingsFeaturedPlayer(player);
  }, [player]);

  useEffect(() => {
    if (!player || !featuredEnabled) return;

    try {
      player.muted = false;
      player.volume = config.AUDIO?.music_volume ?? config.AUDIO?.immersion_factor ?? 0.5;
      player.playbackSpeed = config.AUDIO?.reverb_preset === 'void' ? 0.8 : 1.0;
      player.play();
    } catch {
      /* background clip optional */
    }
  }, [
    player,
    featuredEnabled,
    config.AUDIO?.music_volume,
    config.AUDIO?.immersion_factor,
    config.AUDIO?.reverb_preset,
  ]);

  useEffect(() => {
    if (!visible) {
      wasVisibleRef.current = false;
      slideAnim.setValue(height);
      Animated.timing(slideAnim, { toValue: height, duration: 280, useNativeDriver: true }).start();
      setShowRenderingHub(false);
      setShowGuide(false);
      setShowRAMDiagnostics(false);
      return undefined;
    }

    if (wasVisibleRef.current) {
      return undefined;
    }
    wasVisibleRef.current = true;

    setActiveCategory(null);
    slideAnim.setValue(height);
    animValue.setValue(0);

    const task = InteractionManager.runAfterInteractions(() => {
      Animated.spring(slideAnim, { toValue: 0, friction: 8, useNativeDriver: true }).start();
      if (Platform.OS !== 'android') {
        Animated.spring(animValue, { toValue: 1, friction: 8, useNativeDriver: true }).start();
      } else {
        animValue.setValue(1);
      }
      useHapticStore.getState().trigger('heartbeat');
    });

    return () => task.cancel();
  }, [visible, height, slideAnim, animValue]);

  const handleCategorySelect = useCallback(
    (catId, source = 'hub') => {
      useHapticStore.getState().trigger('resonance');
      if (catId === 'verified') {
        onClose();
        navigateFromSettings(navigation, 'twinWorldVerified');
        return;
      }
      if (catId === 'graphics' && source === 'orbit') {
        setShowRenderingHub(true);
        return;
      }
      setActiveCategory(catId);
    },
    [navigation, onClose],
  );

  const navigateSettings = React.useCallback(
    (action, legacyCallback) => {
      onClose();
      const ok = navigateFromSettings(navigation, action);
      if (ok) return;
      if (typeof legacyCallback === 'function') {
        legacyCallback();
        return;
      }
      Alert.alert('Navigation unavailable', 'Could not open that section. Try again from your profile.');
    },
    [navigation, onClose],
  );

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

  const footerInset = insets.bottom + 52;

  const hubPanel = useMemo(
    () => (
      <NeuralConfigHubHome
        onNodePress={handleCategorySelect}
        profile={profile}
        hubDisplay={hubDisplay}
        reducedEffects={reducedEffects}
        containerWidth={width}
        bottomInset={footerInset}
      />
    ),
    [handleCategorySelect, profile, hubDisplay, reducedEffects, width, footerInset],
  );

  const subMenuPanel = (
    <View style={styles.subMenuContainer}>
      <View style={styles.subMenuTabBarWrap}>
        <NeuralConfigCategoryTabBar
          activeCategory={activeCategory}
          onSelectCategory={handleCategorySelect}
          onBackToOrbit={() => {
            useHapticStore.getState().trigger('light');
            setActiveCategory(null);
          }}
          profile={profile}
          reducedEffects={reducedEffects}
        />
      </View>
      <ScrollView
        key={`neural-submenu-${activeCategory}`}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        style={styles.subMenuScroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: 10, paddingBottom: footerInset + 24 },
        ]}
      >
        <View style={styles.holographicList}>
          {activeCategory === 'identity' && (
            <>
              <Text style={[styles.sectionHeader, { color: '#00CCFF' }]}>{i18n.t('profile_identity')}</Text>
              <SettingItem index={0} icon="person-outline" label="Edit Profile" action={() => navigateSettings('editProfile', onEditProfile)} colors={colors} />
              <SettingItem index={1} icon="cube-outline" label="Creator Portal" action={() => navigateSettings('creatorStudio', onCreatorPortal)} colors={colors} />
              <SettingItem index={2} icon="stats-chart-outline" label="Neural Analytics" action={() => navigateSettings('creatorAnalytics', onCreatorAnalytics)} colors={colors} />
              <SettingItem index={3} icon="pulse-outline" label="Frequency Pulse" action={() => navigateSettings('frequencyPulse', onFrequencyPulse)} colors={colors} />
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
              <SettingItem index={1} icon="mic-outline" label="Artist Portal" action={() => navigateSettings('artistProgram', onArtistPortal)} colors={colors} />
            </>
          )}
          {activeCategory === 'blogger' && (
            <>
              <Text style={[styles.sectionHeader, { color: '#00CCFF' }]}>{i18n.t('blogger_protocols')}</Text>
              <SettingItem index={0} icon="grid-outline" label="Blogger Dashboard" action={() => navigateSettings('bloggerDashboard')} colors={colors} />
              <SettingItem index={1} icon="flash-outline" label="Synergy Optimization" action={() => {}} colors={colors} />
              <SettingItem index={2} icon="reader-outline" label="Content Guidelines" action={() => navigateSettings('legalGuidelines')} colors={colors} />
            </>
          )}
          {activeCategory === 'support' && (
            <>
              <Text style={[styles.sectionHeader, { color: '#FF3399' }]}>{i18n.t('neural_support')}</Text>
              <SettingItem index={0} icon="rocket-outline" label="Get Started Guide" action={() => { useHapticStore.getState().trigger('success'); setShowGuide(true); setGuideStep(0); }} colors={colors} />
              <SettingItem
                index={1}
                icon="help-circle-outline"
                label="Help Center"
                action={() => navigateSettings('helpCenter', onHelpCenter)}
                colors={colors}
              />
              <SettingItem
                index={2}
                icon="chatbubbles-outline"
                label="Twin AI Assistant"
                action={() => navigateSettings('twinAISupport')}
                colors={colors}
              />
              <SettingItem
                index={3}
                icon="reader-outline"
                label="Community Guidelines"
                action={() => navigateSettings('legalGuidelines')}
                colors={colors}
              />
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
                      const updates = buildFidelityPresetPatch(m, profile);
                      updateProfile(updates);
                    }}
                  >
                    <Text style={[styles.hapticPillText, profile?.fidelity_mode === m && { color: '#000' }]}>{(m || '').toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>
 
              <Gfx50CoreTrio
                profile={profile}
                variant="card"
                includeGlow
                onToggle={async (field, next) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  try {
                    await persistGfx50Field({
                      field,
                      value: next,
                      profile,
                      updateProfile,
                      updateNeuralConfig: updateConfig,
                      persistToCloud: persistNeuralToCloud,
                      userId: user?.id,
                    });
                  } catch (e) {
                    console.error('[Settings] GFX 5.0 save failed:', field, e?.message);
                  }
                }}
              />

              <View style={[styles.optionItem, { marginTop: 12, borderColor: 'rgba(57,255,20,0.2)' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optionLabel, { color: '#39FF14' }]}>AUTO NIGHT GLOW</Text>
                  <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 10, marginTop: 4 }}>
                    Phosphor after 7pm or when you cover the top notch (ambient light)
                  </Text>
                </View>
                <Switch
                  value={profile?.glow_auto_night_only === true}
                  disabled={profile?.glow_in_the_dark_enabled === false}
                  onValueChange={() => {
                    Haptics.selectionAsync();
                    updateProfile({ glow_auto_night_only: !profile?.glow_auto_night_only });
                  }}
                  trackColor={{ false: '#333', true: '#39FF14' }}
                />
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
 
              <SettingItem index={0} icon="cube-outline" label="3D UI Depth" action={() => {
                const newState = !config.GRAPHICS?.ui_depth_enabled;
                updateConfig('GRAPHICS', { ui_depth_enabled: newState });
                updateProfile({ ui_depth_enabled: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: config.GRAPHICS?.ui_depth_enabled ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: config.GRAPHICS?.ui_depth_enabled ? 20 : 0 }] }]} />
                </View>
              } />

              <SettingItem index={1} icon="sparkles-outline" label="Realistic Glow" action={() => {
                const newState = !config.GRAPHICS?.realistic_glow_enabled;
                updateConfig('GRAPHICS', { realistic_glow_enabled: newState });
                updateProfile({ realistic_glow_enabled: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: config.GRAPHICS?.realistic_glow_enabled ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: config.GRAPHICS?.realistic_glow_enabled ? 20 : 0 }] }]} />
                </View>
              } />

              <SettingItem index={2} icon="cube-outline" label="Spatial 3D UI" action={() => {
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
              <SettingItem index={0} icon="sync-outline" label="Registry Audit" action={() => navigateSettings('softwareUpdate', onUpdateCommandCenter)} colors={colors} />
              {user?.id === '6c845bf5-9005-4f40-a193-471241951551' && (
                <TouchableOpacity onLongPress={() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); Alert.alert('GOD MODE ACTIVE', 'Dimensional terminal unlocked.'); }} delayLongPress={2000}>
                  <SettingItem index={1} icon="terminal-outline" label="System Terminal" action={() => {}} colors={colors} />
                </TouchableOpacity>
              )}
              <SettingItem
                index={2}
                icon="flash-outline"
                label={i18n.t('instant_pay')}
                action={() =>
                  Alert.alert(i18n.t('instant_pay_explainer_title'), i18n.t('instant_pay_explainer_body'))
                }
                colors={colors}
              />
              <SettingItem index={3} icon="notifications-outline" label="Push Notifications" action={async () => {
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
              <SettingItem
                index={3}
                icon="flash"
                label="UltraSpeed"
                color="#FFD700"
                action={async () => {
                  const newState = !profile?.ultra_speed_enabled;
                  await updateProfile({ ultra_speed_enabled: newState });
                  updateConfig('SYSTEM', { ultra_speed_enabled: newState });
                  Haptics.notificationAsync(
                    newState
                      ? Haptics.NotificationFeedbackType.Success
                      : Haptics.NotificationFeedbackType.Warning,
                  );
                  if (newState) {
                    Alert.alert(
                      'UltraSpeed ON',
                      'Videos start streaming immediately — even on slow Wi‑Fi or LTE. Posters and links warm up first; full downloads queue so your current clip keeps bandwidth. Still uses more data than normal mode.',
                    );
                  }
                }}
                colors={colors}
                rightElement={
                  <View
                    style={[
                      styles.toggleTrack,
                      {
                        backgroundColor: profile?.ultra_speed_enabled
                          ? '#FFD700'
                          : 'rgba(255,255,255,0.1)',
                      },
                    ]}
                  >
                    <Animated.View
                      style={[
                        styles.toggleThumb,
                        { transform: [{ translateX: profile?.ultra_speed_enabled ? 20 : 0 }] },
                      ]}
                    />
                  </View>
                }
              />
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
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  setShowRAMDiagnostics(true);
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
              <SettingItem index={2} icon="ban-outline" label="Blocked Nodes" action={() => navigateSettings('blockedNodes')} colors={colors} />
              <SettingItem index={3} icon="text-outline" label="Muted Neural Keywords" action={() => {}} colors={colors} />
              <SettingItem index={4} icon="lock-closed-outline" label="Privacy Settings" action={() => navigateSettings('privacySettings', onPrivacySettings)} colors={colors} />
            </>
          )}
          {activeCategory === 'legal' && (
            <>
              <Text style={[styles.sectionHeader, { color: '#FF3399' }]}>{i18n.t('legal_artifacts')}</Text>
              <SettingItem index={0} icon="document-text-outline" label="Terms of Service" action={() => navigateSettings('legalTos')} colors={colors} />
              <SettingItem index={1} icon="shield-checkmark-outline" label="Privacy Policy" action={() => navigateSettings('legalPrivacy')} colors={colors} />
              <SettingItem index={2} icon="people-outline" label="Community Guidelines" action={() => navigateSettings('legalGuidelines')} colors={colors} />
              <SettingItem index={3} icon="code-slash-outline" label="Open Source Registry" action={() => navigateSettings('legalOpenSource')} colors={colors} />
              <SettingItem index={4} icon="shield-checkmark-outline" label="Cookie Registry" action={() => navigateSettings('legalCookies')} colors={colors} />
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

  if (!visible) {
    return (
      <Modal visible={false} transparent animationType="none" onRequestClose={onClose}>
        {null}
      </Modal>
    );
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Animated.View
        style={[
          styles.sheetContainer,
          Platform.OS === 'android' && styles.sheetContainerAndroid,
          { transform: [{ translateY: slideAnim }] },
        ]}
      >
        {showFeaturedVideo ? (
          <VideoView
            player={player}
            style={StyleSheet.absoluteFill}
            nativeControls={false}
            pointerEvents="none"
          />
        ) : null}
        <NeuralBlur intensity={sheetBlurIntensity} tint="dark" style={styles.sheetBlurRoot} solid={reducedEffects}>
          <View style={styles.sheetLayout}>
            <View style={[styles.ambientGlow, { top: -100, left: -100, backgroundColor: vibe.primary + '05' }]} />
            <View style={[styles.ambientGlow, { bottom: -100, right: -100, backgroundColor: vibe.secondary + '05' }]} />
            <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
              <View style={styles.headerTitleWrapper}>
                <View style={styles.headerStatusDot} />
                <Text style={styles.headerTitle}>{hubDisplay.headerTitle}</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={12}>
                <View style={styles.closeBtnInner}>
                  <Ionicons name="close" size={22} color="rgba(255,255,255,0.9)" />
                </View>
              </TouchableOpacity>
            </View>
            <View style={styles.sheetBody}>
              {activeCategory ? subMenuPanel : hubPanel}
            </View>
            <View style={[styles.footerStatus, { paddingBottom: Math.max(insets.bottom, 12) }]}>
              <Text style={styles.footerStatusText} numberOfLines={2}>
                {hubDisplay.syncLine}
              </Text>
            </View>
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
          <NeuralBlur intensity={95} tint="dark" style={StyleSheet.absoluteFill} solid={reducedEffects}>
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

      {/* Smart RAM AI 2.0 Diagnostics & Recovery Modal */}
      <Modal visible={showRAMDiagnostics} transparent animationType="fade" onRequestClose={() => setShowRAMDiagnostics(false)}>
        <View style={styles.guideOverlay}>
          <NeuralBlur intensity={95} tint="dark" style={StyleSheet.absoluteFill} solid={reducedEffects}>
            <View style={[styles.ambientGlow, { top: -50, left: -50, backgroundColor: '#00FFCC15' }]} />
            <View style={[styles.ambientGlow, { bottom: -50, right: -50, backgroundColor: '#7B2FFF10' }]} />
            
            <View style={[styles.guideHeader, { paddingTop: insets.top + 20 }]}>
              <Text style={[styles.guideStepIndicator, { color: '#00FFCC' }]}>SMART RAM AI v2.0</Text>
              <TouchableOpacity onPress={() => setShowRAMDiagnostics(false)} style={styles.guideCloseBtn}>
                <Ionicons name="close" size={24} color="rgba(255,255,255,0.4)" />
              </TouchableOpacity>
            </View>

            <View style={styles.guideBody}>
              <View style={[styles.guideIconContainer, { borderColor: '#00FFCC44', shadowColor: '#00FFCC' }]}>
                <LinearGradient colors={['#00FFCC22', 'transparent']} style={StyleSheet.absoluteFill} />
                <Ionicons name="speedometer-outline" size={64} color="#00FFCC" />
              </View>

              <Text style={[styles.guideTitle, { color: '#00FFCC' }]}>SYSTEM OPTIMIZATION</Text>
              <Text style={styles.guideSubtitle}>Dynamic Memory & Graphics Guard</Text>

              {/* Status Report Section */}
              <View style={styles.diagnosticsContainer}>
                <View style={styles.diagRow}>
                  <Text style={styles.diagLabel}>Device Memory:</Text>
                  <Text style={styles.diagValue}>{profile?.device_memory_gb ? profile.device_memory_gb.toFixed(2) + ' GB RAM' : 'Auditing...'}</Text>
                </View>
                <View style={styles.diagRow}>
                  <Text style={styles.diagLabel}>Detected Tier:</Text>
                  <Text style={[styles.diagValue, { color: profile?.detected_device_tier === 'high-end' ? '#00FFCC' : '#FFD700' }]}>
                    {profile?.detected_device_tier === 'low-end' ? 'Low-End (Login Device)' : profile?.detected_device_tier === 'mid-range' ? 'Mid-Range Balanced' : 'High-End Dimension'}
                  </Text>
                </View>
                <View style={styles.diagRow}>
                  <Text style={styles.diagLabel}>Cache Size Limit:</Text>
                  <Text style={styles.diagValue}>{(cacheInfo.maxSize / (1024 * 1024)).toFixed(0)} MB</Text>
                </View>
                <View style={styles.diagRow}>
                  <Text style={styles.diagLabel}>Current Cache Footprint:</Text>
                  <Text style={styles.diagValue}>{(cacheInfo.totalSize / (1024 * 1024)).toFixed(1)} MB</Text>
                </View>
                <View style={styles.diagRow}>
                  <Text style={styles.diagLabel}>Fidelity Mode:</Text>
                  <Text style={styles.diagValue}>{(profile?.fidelity_mode || 'balanced').toUpperCase()}</Text>
                </View>
                <View style={styles.diagRow}>
                  <Text style={styles.diagLabel}>Frame Lock:</Text>
                  <Text style={styles.diagValue}>{profile?.fps_limit || 60} FPS</Text>
                </View>
              </View>
            </View>

            <View style={[styles.guideFooter, { paddingBottom: insets.bottom + 30 }]}>
              <TouchableOpacity 
                style={[styles.guidePrimaryAction, isOptimizing && { opacity: 0.6 }]}
                disabled={isOptimizing}
                onPress={async () => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  setIsOptimizing(true);
                  try {
                    const result = await useAuthStore.getState().manuallyReoptimizeRAM();
                    if (result.success) {
                      const nextInfo = await mediaCache.getCacheSizeInfo();
                      setCacheInfo(nextInfo);
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                      Alert.alert(
                        "RECOVERY COMPLETED",
                        `Memory recovery executed successfully!\n\nFreed Storage: ${(result.bytesFreed / (1024 * 1024)).toFixed(1)} MB\nDynamic Tier: ${result.currentTier.toUpperCase()}`
                      );
                    } else {
                      Alert.alert("Failure", result.reason || "Auditing failed.");
                    }
                  } catch (e) {
                    Alert.alert("Error", e.message);
                  } finally {
                    setIsOptimizing(false);
                  }
                }}
              >
                <LinearGradient 
                  colors={isOptimizing ? ['#333', '#444'] : ['#00FFCC', '#7B2FFF']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.guideActionGradient}
                >
                  <Text style={styles.guideActionText}>
                    {isOptimizing ? 'RECOVERING RAM...' : 'RUN RAM RECOVERY'}
                  </Text>
                  <Ionicons name="refresh-outline" size={16} color="#fff" />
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
  sheetContainerAndroid: {
    backgroundColor: '#050510',
  },
  sheetBlurRoot: { flex: 1 },
  sheetLayout: { flex: 1 },
  sheetBody: {
    flex: 1,
    minHeight: 0,
  },
  subMenuScroll: { flex: 1 },
  ambientGlow: { position: 'absolute', width: 400, height: 400, borderRadius: 200 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingBottom: 8,
    zIndex: 10,
  },
  headerTitleWrapper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#FF3399',
    shadowColor: '#FF3399',
    shadowOpacity: 0.9,
    shadowRadius: 6,
  },
  headerTitle: {
    color: '#00E5FF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2.5,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnInner: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radialContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  neuralWebOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', pointerEvents: 'none' },
  webRing: { position: 'absolute', borderWidth: 1, borderRadius: 1000, opacity: 0.5 },
  centerCore: { width: 240, height: 240, justifyContent: 'center', alignItems: 'center' },
  coreAura: { width: 240, height: 240, borderRadius: 120, justifyContent: 'center', alignItems: 'center', zIndex: 10 },
  corePulse: { ...StyleSheet.absoluteFillObject, borderRadius: 120 },
  coreCircle: { width: 240, height: 240, justifyContent: 'center', alignItems: 'center' },
  coreInnerGlow: { ...StyleSheet.absoluteFillObject, borderRadius: 55, borderWidth: 2, borderColor: 'rgba(255,255,255,0.2)' },
  nodeWrapper: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  nodeCircle: { width: 82, height: 82, borderRadius: 41, borderWidth: 1.5, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', backgroundColor: 'rgba(10,10,20,0.6)', elevation: 8 },
  nodeBlur: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
  nodeLabel: { position: 'absolute', bottom: -28, fontSize: 8, fontWeight: '900', letterSpacing: 1.5, textAlign: 'center', width: 100 },
  footerStatus: {
    alignItems: 'center',
    paddingTop: 10,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
    backgroundColor: 'rgba(5,5,16,0.92)',
  },
  footerStatusText: {
    color: 'rgba(255,255,255,0.35)',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.5,
    textAlign: 'center',
  },
  subMenuContainer: { flex: 1, minHeight: 0 },
  subMenuTabBarWrap: { flexShrink: 0 },
  holographicList: { gap: 5 },
  scrollContent: { paddingHorizontal: 24, paddingBottom: 24 },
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
  diagnosticsContainer: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 20,
    marginTop: 25,
    gap: 12,
  },
  diagRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  diagLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  diagValue: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
});

export default SettingsSheet;
