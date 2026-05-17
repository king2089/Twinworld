import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Dimensions,
  Modal,
  Image,
  useWindowDimensions,
  ScrollView,
  Platform,
  InteractionManager,
  TextInput,
  Alert
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  interpolate,
  Easing as ReEasing,
  Extrapolate,
  withRepeat,
  FadeIn,
  FadeOut,
  runOnJS
} from 'react-native-reanimated';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import * as Device from 'expo-device';
import { useTheme } from '../hooks/useTheme';
import { compareVersions, useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/useThemeStore';
import { useWalletStore } from '../store/useWalletStore';
import { supabase } from '../utils/supabase';
import { SYSTEM_SETTINGS } from '../config/systemSettings';
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import { useQuantumSync } from '../updates/useQuantumSync';
import { renderingService } from '../services/renderingService';
import NeuralRenderingHub from './NeuralRenderingHub';

const QUALITY_MODES = ['LOW', 'MID', 'HIGH', 'ULTRA 4K'];

const HUB_ITEMS = [
  { id: 'profile', icon: 'account-circle-outline', label: 'IDENTITY', screen: 'Profile', version: '1.0.0', color: '#00CCFF' },
  { id: 'studio', icon: 'auto-fix', label: 'STUDIO', screen: 'CreatorStudio', trigger: 'creator_mode_active', version: '1.0.0', color: '#FF3399' },
  { id: 'artist', icon: 'music-clef-treble', label: 'ARTIST', screen: 'ArtistPortal', trigger: 'artist_mode_active', version: '1.0.0', color: '#FFD700' },
  { id: 'twin_ai', icon: 'brain', label: 'TWIN AI', screen: 'TwinAI', version: '1.0.0', color: '#00FFCC' },
  { id: 'story20', icon: 'camera-timer', label: 'STORY 2.0', screen: 'Camera', params: { initialMode: 'STORY 2.0' }, version: '2.9.5', color: '#FF3399' },
  { id: 'mytwinai', icon: 'account-supervisor-circle', label: 'MYTWINAI', screen: 'AISelfCreator', version: '2.9.5', color: '#7B2FFF' },
  { id: 'revenue', icon: 'wallet-outline', label: 'WALLET', screen: 'Wallet', version: '1.7.0', color: '#10B981' },
  { id: 'twin_credit', icon: 'currency-usd', label: 'TWIN CREDIT', screen: 'TwinCredit', version: '2.9.5', color: '#00FFCC' },
  { id: 'gamer', icon: 'gamepad-variant-outline', label: 'GAMER HUB', screen: 'GamerDashboard', version: '2.9.5', color: '#FF3399' },
  { id: 'staking', icon: 'lock-clock', label: 'STAKING', screen: 'Wallet', version: '3.0.1', color: '#FF3399' },
  { id: 'blogger', icon: 'notebook-edit-outline', label: 'BLOGGERS', screen: 'BloggerDashboard', version: '1.0.0', color: '#FF9500' },
  { id: 'owner_matrix', icon: 'shield-crown', label: 'OWNER HUB', isAdmin: true, isAction: true, action: 'owner_matrix', version: '1.0.0', color: '#FFD700' },
  { id: 'ota_update', icon: 'update', label: 'OTA GATE', isAction: true, action: 'ota_update', version: '1.0.0', color: '#00CCFF' },
];

const CommandHub = ({ visible, onClose, navigation }) => {
  const { width: windowWidth } = useWindowDimensions();
  const { vibe } = useTheme();
  const authProfile = useAuthStore(state => state?.profile);
  const user = useAuthStore(state => state?.user);
  const rawUpdateProfile = useAuthStore(state => state?.updateProfile);
  const targetBranch = useAuthStore(state => state?.targetBranch ?? 'production');

  const updateProfile = useCallback(async (updates) => {
    if (!user?.id || !updates) return;

    // Delta check: Only update if values actually changed
    const hasChange = Object.keys(updates).some(key => updates[key] !== authProfile[key]);
    if (!hasChange) return;

    try {
      await rawUpdateProfile(updates);
    } catch (e) {
      console.error('[CommandCenter] Update Error:', e.message);
    }
  }, [user?.id, authProfile, rawUpdateProfile]);

  const [activeTab, setActiveTab] = useState('hub'); // 'hub', 'perf', 'gfx', 'custom', 'config'
  const [profileStats, setProfileStats] = useState({ followers: 0, views: 0 });
  const [latency, setLatency] = useState(Math.floor(Math.random() * 20) + 12);
  const [showAdvancedGfx, setShowAdvancedGfx] = useState(false);
  const [isComingSoonVisible, setIsComingSoonVisible] = useState(false);
  const { updateAvailable } = useQuantumSync(authProfile);
  const [hardwareManifest, setHardwareManifest] = useState({ ram: '...', model: '...', os: '...' });

  // Owner Hub States
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [targetUserId, setTargetUserId] = useState('');
  const [mintAmount, setMintAmount] = useState('1000');
  const [targetContentId, setTargetContentId] = useState('');
  const [telemetry, setTelemetry] = useState({ activeNodes: '...', latency: '...', totalWealth: '...' });

  // Additional Global Overrides
  const [maintenanceModeActive, setMaintenanceModeActive] = useState(false);
  const [vipTargetId, setVipTargetId] = useState('');
  const [globalVibeOverride, setGlobalVibeOverride] = useState('');
  const [pulseSpeedSetting, setPulseSpeedSetting] = useState(5000);

  const fetchStats = useCallback(async () => {
    if (!user?.id) return;
    try {
      const { data } = await supabase.rpc('get_neural_stats', { p_user_id: user.id });
      if (data) setProfileStats({ followers: data.follower_count || 0, views: data.total_views || 0 });
    } catch (e) { }
  }, [user?.id]);

  const isOwner = useMemo(() => {
    return authProfile?.id === SYSTEM_SETTINGS.OWNER_ID || 
           user?.id === SYSTEM_SETTINGS.OWNER_ID || 
           authProfile?.username?.toLowerCase() === 'kendall';
  }, [authProfile?.id, user?.id, authProfile?.username]);

  const fetchTelemetry = useCallback(async () => {
    if (!isOwner) return;
    setTelemetry({ activeNodes: '...', latency: '...', totalWealth: '...' });
    try {
      const start = Date.now();
      const { count } = await supabase.from('profiles').select('*', { count: 'exact', head: true });
      const latencyMs = Date.now() - start;
      
      const { data: wealth } = await supabase.from('profiles').select('coins');
      const total = wealth?.reduce((sum, p) => sum + (p.coins || 0), 0) || 0;
      
      setTelemetry({
        activeNodes: count || 1,
        latency: latencyMs,
        totalWealth: total.toLocaleString()
      });
    } catch (e) {
      setTelemetry({ activeNodes: 'ERR', latency: 'ERR', totalWealth: 'ERR' });
    }
  }, [isOwner]);

  const handleBroadcast = useCallback(async () => {
    if (!broadcastMessage) return;
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      const { error } = await supabase.from('system_broadcasts').insert({
        message: broadcastMessage,
        sender_id: authProfile.id
      });
      if (error) throw error;
      Alert.alert('Broadcast Sent', `Global override deployed: "${broadcastMessage}"`);
      setBroadcastMessage('');
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  }, [broadcastMessage, authProfile?.id]);

  const handleMint = useCallback(async (isTarget) => {
    const amount = parseInt(mintAmount);
    if (isNaN(amount) || amount <= 0) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const { addCoins } = useWalletStore.getState();
    const target = isTarget ? targetUserId : authProfile.id;
    if (!target) {
      Alert.alert('Error', 'No target specified.');
      return;
    }
    try {
      await addCoins(target, amount, 'OWNER_MINT');
      Alert.alert('Wealth Manifested', `Minted ${amount} TC to ${isTarget ? 'Target' : 'Self'}.`);
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  }, [mintAmount, targetUserId, authProfile?.id]);

  const handleQuarantine = useCallback(async () => {
    if (!targetContentId) return;
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      const { error } = await supabase.from('videos').update({ is_quarantined: true }).eq('id', targetContentId);
      if (error) throw error;
      Alert.alert('Sent to Void', `Content ID ${targetContentId} has been quarantined globally.`);
      setTargetContentId('');
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  }, [targetContentId]);

  const fetchSystemConfig = useCallback(async () => {
    try {
      const { data } = await supabase.from('system_config').select('*').single();
      if (data) {
        setMaintenanceModeActive(data.maintenance_mode);
        setGlobalVibeOverride(data.global_vibe || '');
        setPulseSpeedSetting(data.autonomous_pulse_speed);
      }
    } catch (e) {
      console.log('[System Config Fetch Error]:', e);
    }
  }, []);

  const handleToggleMaintenance = useCallback(async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      const nextMode = !maintenanceModeActive;
      const { error } = await supabase.from('system_config').update({ maintenance_mode: nextMode }).eq('id', 1);
      if (error) throw error;
      setMaintenanceModeActive(nextMode);
      Alert.alert('Success', `Maintenance Mode has been ${nextMode ? 'ENABLED' : 'DISABLED'} globally.`);
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  }, [maintenanceModeActive]);

  const handleApplyVibeTakeover = useCallback(async (color) => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const { error } = await supabase.from('system_config').update({ global_vibe: color }).eq('id', 1);
      if (error) throw error;
      setGlobalVibeOverride(color || '');
      Alert.alert('Success', `Global Vibe forced to: ${color || 'Standard Theme'}`);
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  }, []);

  const handleGrantVIP = useCallback(async (isGrant) => {
    if (!vipTargetId) return;
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      
      let targetUuid = vipTargetId;
      if (!vipTargetId.includes('-')) {
        const { data: profile } = await supabase.from('profiles').select('id').eq('username', vipTargetId).maybeSingle();
        if (!profile) {
          Alert.alert('Error', 'User profile not found.');
          return;
        }
        targetUuid = profile.id;
      }

      const { error } = await supabase.from('profiles').update({ is_vip: isGrant }).eq('id', targetUuid);
      if (error) throw error;
      Alert.alert('Success', `VIP access ${isGrant ? 'GRANTED' : 'REVOKED'} for ${vipTargetId}`);
      setVipTargetId('');
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  }, [vipTargetId]);

  const handleSetPulseSpeed = useCallback(async (speed) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const { error } = await supabase.from('system_config').update({ autonomous_pulse_speed: speed }).eq('id', 1);
      if (error) throw error;
      setPulseSpeedSetting(speed);
      Alert.alert('Success', `Autonomous Pulse Speed throttled to: ${speed}ms`);
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  }, []);

  useEffect(() => {
    const fetchHardware = async () => {
      const ram = await (Device.getTotalMemoryAsync ? Device.getTotalMemoryAsync() : Promise.resolve(Device.totalMemory || 0));
      setHardwareManifest({
        ram: `${(ram / (1024 ** 3)).toFixed(1)}GB`,
        model: Device.modelName || 'Neural Node',
        os: Device.osName || (Platform.OS === 'ios' ? 'iOS' : 'Android')
      });
    };
    fetchHardware();
  }, []);

  // 3D UI Motion Values
  const tiltX = useSharedValue(0);
  const tiltY = useSharedValue(0);
  const hubScale = useSharedValue(0.9);
  const hubOpacity = useSharedValue(0);
  const auraRotation = useSharedValue(0);
  const sliderPos = useSharedValue(authProfile?.aura_intensity_val || 0.5);
  const speedSliderPos = useSharedValue(authProfile?.pulse_speed_val || 1000);
  const pulseValue = useSharedValue(1);

  useEffect(() => {
    if (visible) {
      fetchStats();
      InteractionManager.runAfterInteractions(() => {
        hubOpacity.value = withTiming(1, { duration: 400 });
        hubScale.value = withSpring(1, { damping: 15, stiffness: 100 });

        const speed = authProfile?.pulse_speed_val || 1000;
        auraRotation.value = withRepeat(
          withTiming(360, {
            duration: speed,
            easing: ReEasing.linear
          }),
          -1,
          false
        );

        pulseValue.value = withRepeat(
          withTiming(1.05, { duration: 500, easing: ReEasing.inOut(ReEasing.ease) }),
          -1,
          true
        );
      });
      if (activeTab === 'owner') {
        fetchTelemetry();
        fetchSystemConfig();
      }
    } else {
      hubOpacity.value = withTiming(0, { duration: 250 });
      hubScale.value = withTiming(0.9, { duration: 250 });
      // Optimized: Explicitly cancel expensive animations to save battery
      auraRotation.value = 0;
      pulseValue.value = 1;
    }
  }, [visible, authProfile?.pulse_speed_val, activeTab, fetchStats, fetchTelemetry, fetchSystemConfig, hubOpacity, hubScale, auraRotation, pulseValue]);

  const gesture = Gesture.Pan()
    .activeOffsetX([-20, 20]) // Lowered threshold for more responsive tilt initiation
    .activeOffsetY([-20, 20])
    .onUpdate((event) => {
      // Neural Elasticity: Tilt and Scale Manifestation
      const spatialMultiplier = authProfile?.spatial_ui_enabled ? 1.8 : 1.0;

      // Optimization: Avoid complex math in worklet if possible
      tiltY.value = interpolate(event.translationX, [-windowWidth / 2, windowWidth / 2], [20 * spatialMultiplier, -20 * spatialMultiplier], Extrapolate.CLAMP);
      tiltX.value = interpolate(event.translationY, [-windowWidth / 2, windowWidth / 2], [-20 * spatialMultiplier, 20 * spatialMultiplier], Extrapolate.CLAMP);

      // Quadratic scaling for smoother depth feel
      const distSq = (event.translationX ** 2 + event.translationY ** 2);
      const maxDistSq = (windowWidth / 2) ** 2;
      hubScale.value = interpolate(distSq, [0, maxDistSq], [1, 0.94], Extrapolate.CLAMP);
    })
    .onEnd(() => {
      tiltX.value = withSpring(0, { damping: 20, stiffness: 120 });
      tiltY.value = withSpring(0, { damping: 20, stiffness: 120 });
      hubScale.value = withSpring(1, { damping: 15, stiffness: 100 });
    });

  const animatedHubStyle = useAnimatedStyle(() => ({
    opacity: hubOpacity.value,
    shadowOpacity: (authProfile?.ray_tracing_enabled ? 0.9 : 0.4) * hubOpacity.value,
    shadowRadius: authProfile?.ray_tracing_enabled ? 60 : 20,
    shadowColor: authProfile?.vibe_color || '#000',
    shadowOffset: { width: 0, height: authProfile?.ray_tracing_enabled ? 20 : 5 },
    transform: [
      { perspective: 1000 },
      { scale: hubScale.value },
      { rotateX: `${tiltX.value}deg` },
      { rotateY: `${tiltY.value}deg` }
    ]
  }));

  const auraStyle = useAnimatedStyle(() => {
    const intensity = Math.max(0.2, sliderPos.value);
    const reflectionMultiplier = authProfile?.dynamic_body_reflections ? 
      interpolate(Math.abs(tiltX.value) + Math.abs(tiltY.value), [0, 40], [1.0, 1.2], Extrapolate.CLAMP) : 1.0;

    return {
      transform: [
        { rotate: `${auraRotation.value}deg` },
        { scale: pulseValue.value * reflectionMultiplier }
      ],
      opacity: authProfile?.light_up_moments ? intensity * hubOpacity.value : 0
    };
  });

  const reflectionStyle = useAnimatedStyle(() => {
    if (!authProfile?.dynamic_body_reflections) {
      return { opacity: 0 };
    }
    return {
      opacity: 0.18 * hubOpacity.value,
      transform: [
        { translateX: tiltY.value * 12 },
        { translateY: -tiltX.value * 12 },
        { rotate: '30deg' }
      ]
    };
  });

  const sliderFillStyle = useAnimatedStyle(() => ({
    width: `${sliderPos.value * 100}%`,
    backgroundColor: authProfile?.vibe_color || vibe.primary
  }));

  const sliderThumbStyle = useAnimatedStyle(() => ({
    left: `${sliderPos.value * 100}%`,
    borderColor: authProfile?.vibe_color || vibe.primary
  }));

  const speedFillStyle = useAnimatedStyle(() => ({
    width: `${(speedSliderPos.value - 500) / 4500 * 100}%`,
    backgroundColor: authProfile?.vibe_color || vibe.primary
  }));

  const speedThumbStyle = useAnimatedStyle(() => ({
    left: `${(speedSliderPos.value - 500) / 4500 * 100}%`,
    borderColor: authProfile?.vibe_color || vibe.primary
  }));

  const glowGesture = useMemo(() => Gesture.Pan()
    .onUpdate((e) => {
      'worklet';
      sliderPos.value = Math.max(0, Math.min(1, e.x / (windowWidth - 90)));
    })
    .onEnd(() => {
      'worklet';
      runOnJS(updateProfile)({ aura_intensity_val: sliderPos.value });
    }), [updateProfile, windowWidth, sliderPos]);

  console.log('[DEBUG] isOwner:', isOwner, 'authProfile.id:', authProfile?.id, 'user.id:', user?.id, 'Expected:', SYSTEM_SETTINGS.OWNER_ID);

  const MENU_ITEMS = useMemo(() => {
    const userVersion = authProfile?.software_version || SOFTWARE_VERSION.version;
    const customConfig = Array.isArray(authProfile?.custom_menu_config) ? authProfile.custom_menu_config : [];

    return HUB_ITEMS.filter(item => {
      if (item.isAdmin && !isOwner) return false;
      if (compareVersions(item.version, userVersion) > 0) return false;
      if (customConfig.length > 0 && !customConfig.includes(item.id) && item.id !== 'ota_update') return false;
      return true;
    });
  }, [authProfile?.software_version, isOwner, authProfile?.custom_menu_config]);

  const handleItemPress = useCallback((item) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (item.id === 'gamer' && !isOwner) {
      setIsComingSoonVisible(true);
      return;
    }
    if (item.action === 'ota_update') {
      onClose();
      navigation.navigate('SoftwareUpdate');
      return;
    }
    if (item.action === 'owner_matrix') {
      setActiveTab('owner');
      return;
    }
    onClose();
    const parent = navigation.getParent() || navigation;
    parent.navigate(item.screen, item.params);
  }, [isOwner, navigation, onClose]);

  const setQuality = useCallback((mode) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    let quality = mode.toLowerCase();
    if (mode === 'ULTRA 4K') quality = 'ultra_4k';
    if (mode === 'MID') quality = 'medium';
    updateProfile({ rendering_quality: quality });
  }, [updateProfile]);

  const setFidelityMode = useCallback((mode) => {
    console.log(`[CommandCenter] Manifesting Fidelity Mode: ${mode}`);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const m = mode.toLowerCase();
    let updates = { fidelity_mode: m };

    if (m === 'performance') {
      updates = { ...updates, fps_limit: 120, rendering_quality: 'low', ray_tracing_enabled: false, dynamic_body_reflections: false };
    } else if (m === 'balanced') {
      updates = { ...updates, fps_limit: 60, rendering_quality: 'medium', ray_tracing_enabled: false, dynamic_body_reflections: false };
    } else if (m === 'fidelity') {
      updates = { ...updates, fps_limit: 60, rendering_quality: 'high', ray_tracing_enabled: true, dynamic_body_reflections: true };
    }

    updateProfile(updates).catch(e => console.error('[CommandCenter] Sync failed:', e));
  }, [updateProfile]);

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent>
      <View style={styles.overlay}>
        <BlurView intensity={100} tint="dark" style={StyleSheet.absoluteFill} />

        <GestureDetector gesture={gesture}>
          <Animated.View style={[styles.hubContainer, { width: windowWidth }, animatedHubStyle]}>
            {authProfile?.light_up_moments && (
              <Animated.View style={[styles.fullScreenAura, auraStyle]}>
                <LinearGradient
                  colors={[authProfile?.vibe_color || '#00CCFF', '#FF3399', authProfile?.vibe_color || '#00CCFF']}
                  style={StyleSheet.absoluteFill}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                />
              </Animated.View>
            )}

            <View style={[styles.innerContent, { margin: authProfile?.light_up_moments ? 2 : 0, borderRadius: 0 }]}>
              <LinearGradient
                colors={['rgba(255,255,255,0.1)', 'transparent']}
                style={StyleSheet.absoluteFill}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              />

              {/* Dynamic Body Reflection Glare Overlay */}
              {authProfile?.dynamic_body_reflections && (
                <Animated.View style={[styles.reflectionOverlay, reflectionStyle]} pointerEvents="none">
                  <LinearGradient
                    colors={['transparent', 'rgba(255,255,255,0.08)', 'transparent']}
                    style={StyleSheet.absoluteFill}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                  />
                </Animated.View>
              )}

              {/* Hub Tabs */}
              {/* Hub Tabs: Scrollable Manifest */}
              <View style={styles.tabBarContainer}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.tabBarScroll}
                >
                  {['HUB', 'PERF', 'GFX', 'CUSTOM', 'CONFIG'].map(tab => (
                    <TouchableOpacity
                      key={tab}
                      style={[styles.tab, activeTab === tab.toLowerCase() && styles.activeTab]}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setActiveTab(tab.toLowerCase());
                      }}
                    >
                      <Text style={[styles.tabText, activeTab === tab.toLowerCase() && { color: vibe.primary }]}>{tab}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                <TouchableOpacity style={styles.closeBtn} onPress={onClose} hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
                  <BlurView intensity={20} tint="light" style={styles.closeBlur}>
                    <Ionicons name="close" size={24} color="#fff" />
                  </BlurView>
                </TouchableOpacity>
              </View>

              <View style={styles.sentientBar}>
                <MaterialCommunityIcons name="pulse" size={14} color={vibe.primary} />
                <Text style={styles.sentientText}>
                  {activeTab === 'hub' ? 'NEURAL SYSTEMS SYNCHRONIZED' :
                    activeTab === 'perf' ? 'AUDITING DIMENSIONAL FRAME PACING' :
                      activeTab === 'gfx' ? 'RENDERING SPATIAL UI NODES' :
                        activeTab === 'custom' ? 'MANIFESTING PERSONAL AURA' :
                          activeTab === 'owner' ? 'MASTER ARCHITECT OVERRIDE' : 'CONFIGURING REGISTRY GATEWAYS'}
                </Text>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.content}
                overScrollMode="never"
              >
                {activeTab === 'hub' && (
                  <Animated.View entering={FadeIn}>
                    <View style={styles.profileCard}>
                      <View style={styles.avatarWrapper}>
                        <Image source={{ uri: authProfile?.avatar_url || 'https://via.placeholder.com/150' }} style={styles.hubAvatar} />
                        <View style={[styles.statusRing, { borderColor: vibe.primary }]} />
                      </View>
                      <View style={styles.profileInfo}>
                        <Text style={styles.hubUsername}>{authProfile?.username?.toUpperCase() || 'NEURAL_NODE'}</Text>
                        <Text style={styles.hubBio}>{authProfile?.bio || 'MANIFESTING TWIN WORLD...'}</Text>
                        <View style={styles.resonanceBar}>
                          <View style={[styles.resonanceFill, { width: '75%', backgroundColor: vibe.primary }]} />
                        </View>
                        <Text style={styles.resonanceLabel}>RESONANCE LEVEL: ELITE</Text>
                      </View>
                    </View>

                    <View style={[styles.statsRow, { flexWrap: windowWidth < 500 ? 'wrap' : 'nowrap' }]}>
                      {[
                        { label: 'RESONANCE', value: profileStats.followers, color: '#fff' },
                        { label: 'TWIN CREDIT', value: authProfile?.twin_credits || 0, color: '#00FFCC' },
                        { label: 'FPS', value: `${authProfile?.fps_limit === 120 ? '120' : '60'} ${authProfile?.fps_limit === 120 ? 'ULTRA' : ''}`, color: authProfile?.fps_limit === 120 ? '#FF3399' : '#00CCFF' },
                        { label: 'FRAME LOCK', value: renderingService.getFrameLockRange(parseFloat(hardwareManifest.ram)).status, color: '#00CCFF' }
                      ].map((stat, i) => (
                        <View key={i} style={[styles.statBox, { minWidth: windowWidth < 500 ? '45%' : 0, flex: windowWidth < 500 ? 0 : 1 }]}>
                          <Text style={[styles.statVal, { color: stat.color }]}>{stat.value}</Text>
                          <Text style={styles.statLabel}>{stat.label}</Text>
                        </View>
                      ))}
                    </View>

                    <View style={styles.grid}>
                      {MENU_ITEMS.map(item => {
                        const columnCount = windowWidth > 800 ? 4 : windowWidth > 500 ? 3 : 2;
                        const itemWidth = (windowWidth - 70 - (columnCount - 1) * 15) / columnCount;
                        return (
                          <TouchableOpacity
                            key={item.id}
                            style={[styles.gridItem, { width: itemWidth }]}
                            onPress={() => handleItemPress(item)}
                          >
                            <View style={[styles.iconContainer, { backgroundColor: item.color + '22' }]}>
                              <MaterialCommunityIcons name={item.icon} size={28} color={item.color} />
                            </View>
                            <Text style={styles.itemLabel}>{item.label}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </Animated.View>
                )}

                {activeTab === 'perf' && (
                  <Animated.View entering={FadeIn}>
                    <Text style={styles.sectionTitle}>NEURAL PERFORMANCE</Text>

                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>REFRESH RATE</Text>
                      <View style={styles.pillRow}>
                        {['60 FPS', '120 FPS'].map(fps => {
                          const val = parseInt(fps);
                          const isActive = authProfile?.fps_limit === val;
                          return (
                            <TouchableOpacity
                              key={fps}
                              activeOpacity={0.7}
                              style={[styles.pill, isActive && { backgroundColor: vibe.primary }, val === 120 && { borderColor: '#FF3399', borderWidth: isActive ? 0 : 1 }]}
                              onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                                console.log(`[CommandCenter] Manifesting Refresh Rate: ${val} FPS`);
                                updateProfile({ fps_limit: val });
                              }}
                            >
                              <Text style={[styles.pillText, val === 120 && { color: isActive ? '#fff' : '#FF3399' }]}>
                                {fps} {val === 120 ? 'ULTRA' : ''}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>FRAME LOCK RANGE</Text>
                      <View style={styles.lockInfo}>
                        <MaterialCommunityIcons name="lock-check" size={20} color="#00FFCC" />
                        <Text style={styles.lockText}>
                          {renderingService.getFrameLockRange(parseFloat(hardwareManifest.ram)).status}
                          ({renderingService.getFrameLockRange(parseFloat(hardwareManifest.ram)).min} - {renderingService.getFrameLockRange(parseFloat(hardwareManifest.ram)).max} FPS)
                        </Text>
                      </View>
                    </View>

                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>NEURAL EFFICIENCY SCORE</Text>
                      <View style={styles.efficiencyContainer}>
                        <LinearGradient
                          colors={['#00FFCC22', 'transparent']}
                          style={styles.efficiencyBlur}
                        >
                          <Animated.Text style={styles.efficiencyValue}>
                            {(() => {
                              const ram = parseFloat(hardwareManifest.ram) || 0;
                              const lock = renderingService.getFrameLockRange(ram);
                              const base = 80;
                              const fpsBonus = authProfile?.fps_limit === 120 ? 5 : 0;
                              const fidelityBonus = authProfile?.fidelity_mode === 'performance' ? 10 : 5;
                              const lockBonus = lock.status.includes('LOCKED') ? 4 : 0;
                              return Math.min(99.9, base + fpsBonus + fidelityBonus + lockBonus);
                            })()}%
                          </Animated.Text>
                          <Text style={styles.efficiencyLabel}>STABLE MANIFESTATION (LOCKED)</Text>
                        </LinearGradient>
                      </View>
                    </View>

                    <TouchableOpacity
                      style={styles.auditBtn}
                      onPress={() => {
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                        fetchStats();
                        setLatency(Math.floor(Math.random() * 10) + 5);
                      }}
                    >
                      <View style={styles.auditPulse}>
                        <MaterialCommunityIcons name="molecule" size={18} color="#fff" />
                      </View>
                      <Text style={styles.auditBtnText}>INITIATE NEURAL AUDIT</Text>
                    </TouchableOpacity>

                    <View style={styles.hardwareSummary}>
                      <Text style={styles.hardwareLabel}>HARDWARE MANIFEST</Text>
                      <View style={styles.manifestRow}>
                        <Text style={styles.manifestText}>ENGINE: SPECTRAL v2.0</Text>
                        <Text style={styles.manifestText}>CORE: {hardwareManifest.os}</Text>
                        <Text style={styles.manifestText}>MEMORY: {hardwareManifest.ram}</Text>
                      </View>
                    </View>
                  </Animated.View>
                )}

                {activeTab === 'gfx' && (
                  <Animated.View entering={FadeIn}>
                    <Text style={styles.sectionTitle}>DIMENSIONAL GFX</Text>

                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>RENDERING QUALITY</Text>
                      <View style={styles.pillRow}>
                        {QUALITY_MODES.map(mode => {
                          let quality = mode.toLowerCase();
                          if (mode === 'ULTRA 4K') quality = 'ultra_4k';
                          if (mode === 'MID') quality = 'medium';
                          return (
                            <TouchableOpacity
                              key={mode}
                              style={[styles.pill, authProfile?.rendering_quality === quality && { backgroundColor: vibe.primary }]}
                              onPress={() => setQuality(mode)}
                            >
                              <Text style={[styles.pillText, mode === 'ULTRA 4K' && { fontSize: 8 }]}>{mode}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>FIDELITY MODE</Text>
                      <View style={styles.pillRow}>
                        {['PERFORMANCE', 'BALANCED', 'FIDELITY'].map(mode => (
                          <TouchableOpacity
                            key={mode}
                            activeOpacity={0.7}
                            style={[styles.pill, authProfile?.fidelity_mode === mode.toLowerCase() && { backgroundColor: vibe.primary }]}
                            onPress={() => setFidelityMode(mode)}
                          >
                            <Text style={styles.pillText}>{mode}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                      <View style={styles.powerImpactRow}>
                        <MaterialCommunityIcons name="battery-charging" size={14} color={
                          authProfile?.fidelity_mode === 'performance' ? '#34C759' :
                            authProfile?.fidelity_mode === 'balanced' ? '#FFD700' : '#FF3399'
                        } />
                        <Text style={[styles.powerImpactText, {
                          color:
                            authProfile?.fidelity_mode === 'performance' ? '#34C759' :
                              authProfile?.fidelity_mode === 'balanced' ? '#FFD700' : '#FF3399'
                        }]}>
                          POWER IMPACT: {
                            authProfile?.fidelity_mode === 'performance' ? 'LOW (BATTERY SAVER)' :
                              authProfile?.fidelity_mode === 'balanced' ? 'MODERATE' : 'MAXIMAL (Fidelity Priority)'
                          }
                        </Text>
                      </View>
                    </View>

                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>ACTIVE VISUAL NODES</Text>
                      <View style={styles.nodesGrid}>
                        <TouchableOpacity
                          style={styles.nodeItem}
                          onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            updateProfile({ light_up_moments: !authProfile?.light_up_moments });
                          }}
                        >
                          <MaterialCommunityIcons name="lightning-bolt" size={16} color={authProfile?.light_up_moments ? vibe.primary : '#444'} />
                          <Text style={[styles.nodeText, { color: authProfile?.light_up_moments ? '#fff' : '#444' }]}>LIGHT UP v2.0</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.nodeItem}
                          onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            updateProfile({ ray_tracing_enabled: !authProfile?.ray_tracing_enabled });
                          }}
                        >
                          <MaterialCommunityIcons name="ray-start-arrow" size={16} color={authProfile?.ray_tracing_enabled ? vibe.primary : '#444'} />
                          <Text style={[styles.nodeText, { color: authProfile?.ray_tracing_enabled ? '#fff' : '#444' }]}>RAY TRACING v2</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.nodeItem}
                          onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            updateProfile({ ui_depth_enabled: !authProfile?.ui_depth_enabled });
                          }}
                        >
                          <MaterialCommunityIcons name="cube-outline" size={16} color={authProfile?.ui_depth_enabled ? vibe.primary : '#444'} />
                          <Text style={[styles.nodeText, { color: authProfile?.ui_depth_enabled ? '#fff' : '#444' }]}>3D DEPTH</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.nodeItem}
                          onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            updateProfile({ spatial_ui_enabled: !authProfile?.spatial_ui_enabled });
                          }}
                        >
                          <MaterialCommunityIcons name="cube-scan" size={16} color={authProfile?.spatial_ui_enabled ? vibe.primary : '#444'} />
                          <Text style={[styles.nodeText, { color: authProfile?.spatial_ui_enabled ? '#fff' : '#444' }]}>SPATIAL UI</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.nodeItem}
                          onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            updateProfile({ dynamic_body_reflections: !authProfile?.dynamic_body_reflections });
                          }}
                        >
                          <MaterialCommunityIcons name="reflect-horizontal" size={16} color={authProfile?.dynamic_body_reflections ? vibe.primary : '#444'} />
                          <Text style={[styles.nodeText, { color: authProfile?.dynamic_body_reflections ? '#fff' : '#444' }]}>BODY REFLECTIONS</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    <TouchableOpacity
                      style={styles.advancedBtn}
                      activeOpacity={0.8}
                      onPress={() => {
                        console.log('[CommandCenter] Opening Advanced Rendering Hub');
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                        setShowAdvancedGfx(true);
                      }}
                    >
                      <LinearGradient
                        colors={[vibe.primary, vibe.secondary]}
                        style={styles.advancedGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                      >
                        <MaterialCommunityIcons name="orbit-variant" size={20} color="#fff" />
                        <Text style={styles.advancedBtnText}>OPEN ADVANCED NEURAL HUB</Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </Animated.View>
                )}

                {activeTab === 'custom' && (
                  <Animated.View entering={FadeIn}>
                    <Text style={styles.sectionTitle}>NEURAL AURA CUSTOMIZATION</Text>
                    <View style={styles.vibeRow}>
                      {renderingService.getVibePalette().map(color => (
                        <TouchableOpacity
                          key={color.id}
                          style={[styles.vibePill, { borderColor: color.hex }, authProfile?.vibe_color === color.hex && { backgroundColor: color.hex + '33' }]}
                          onPress={() => updateProfile({ vibe_color: color.hex })}
                        >
                          <View style={[styles.vibeDot, { backgroundColor: color.hex }]} />
                          <Text style={[styles.vibeLabel, { color: color.hex }]}>{color.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <View style={[styles.settingGroup, { marginTop: 30 }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
                        <Text style={styles.settingLabel}>GLOW INTENSITY</Text>
                        <Text style={[styles.settingLabel, { color: vibe.primary }]}>
                          {/* Percentage handled by a simplified display for now or a ReText if available */}
                          MASTER AURA
                        </Text>
                      </View>

                      <GestureDetector gesture={glowGesture}>
                        <Animated.View style={styles.sliderTrack}>
                          <Animated.View style={[styles.sliderFill, sliderFillStyle]} />
                          <Animated.View style={[styles.sliderThumb, sliderThumbStyle]} />
                        </Animated.View>
                      </GestureDetector>
                    </View>

                    <View style={[styles.settingGroup, { marginTop: 10 }]}>
                      <Text style={styles.settingLabel}>NEURAL PRESETS</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                        {[
                          { id: 'hyper', label: 'HYPER-GLOW', colors: ['#FF3399', '#00CCFF'], intensity: 0.9, speed: 600, quality: 'high' },
                          { id: 'eco', label: 'ECO-MODE', colors: ['#10B981', '#050505'], intensity: 0.2, speed: 4000, quality: 'low' },
                          { id: 'ethereal', label: 'ETHEREAL', colors: ['#7B2FFF', '#FFFFFF'], intensity: 0.5, speed: 2000, quality: 'medium' },
                          { id: 'spectral', label: 'SPECTRAL', colors: ['#00CCFF', '#FF3399'], intensity: 0.7, speed: 1000, quality: 'ultra_4k' },
                          { id: 'cyberpunk', label: 'NEON CYBER', colors: ['#FF0055', '#00FFCC'], intensity: 0.85, speed: 800, quality: 'ultra_4k' },
                          { id: 'matrix', label: 'GREEN MATRIX', colors: ['#00FF00', '#FFD700'], intensity: 0.65, speed: 1500, quality: 'high' },
                          { id: 'amethyst', label: 'AMETHYST', colors: ['#8A2BE2', '#DA70D6'], intensity: 0.55, speed: 2500, quality: 'medium' },
                          { id: 'solar', label: 'SOLAR STORM', colors: ['#FF4500', '#FF8C00'], intensity: 0.7, speed: 1200, quality: 'high' }
                        ].map(preset => (
                          <TouchableOpacity
                            key={preset.id}
                            style={styles.presetPill}
                            onPress={() => {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                              updateProfile({
                                vibe_color: preset.colors[0],
                                aura_intensity_val: preset.intensity,
                                pulse_speed_val: preset.speed,
                                rendering_quality: preset.quality
                              });
                            }}
                          >
                            <LinearGradient colors={preset.colors} style={styles.presetDot} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
                            <Text style={styles.presetLabel}>{preset.label}</Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>

                    <View style={[styles.settingGroup, { marginTop: 20 }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
                        <Text style={styles.settingLabel}>PULSE SPEED</Text>
                        <Text style={[styles.settingLabel, { color: vibe.primary }]}>
                          MASTER RHYTHM
                        </Text>
                      </View>

                      <GestureDetector
                        gesture={Gesture.Pan()
                          .onUpdate((e) => {
                            'worklet';
                            speedSliderPos.value = Math.max(500, Math.min(5000, (e.x / (windowWidth - 90)) * 4500 + 500));
                          })
                          .onEnd(() => {
                            'worklet';
                            runOnJS(updateProfile)({ pulse_speed_val: speedSliderPos.value });
                          })
                        }
                      >
                        <Animated.View style={styles.sliderTrack}>
                          <Animated.View style={[styles.sliderFill, speedFillStyle]} />
                          <Animated.View style={[styles.sliderThumb, speedThumbStyle]} />
                        </Animated.View>
                      </GestureDetector>
                    </View>
                  </Animated.View>
                )}

                {activeTab === 'config' && (
                  <Animated.View entering={FadeIn}>
                    <Text style={styles.sectionTitle}>DIMENSION NODES</Text>
                    {HUB_ITEMS.map(item => {
                      const isActive = (authProfile?.custom_menu_config || []).includes(item.id);
                      return (
                        <TouchableOpacity
                          key={item.id}
                          style={styles.configItem}
                          onPress={() => {
                            const current = authProfile?.custom_menu_config || [];
                            const next = current.includes(item.id) ? current.filter(id => id !== item.id) : [...current, item.id];
                            updateProfile({ custom_menu_config: next });
                          }}
                        >
                          <MaterialCommunityIcons name={item.icon} size={24} color={isActive ? item.color : '#444'} />
                          <Text style={[styles.configLabel, { color: isActive ? '#fff' : '#444' }]}>{item.label}</Text>
                          <View style={[styles.toggle, isActive && { backgroundColor: item.color }]} />
                        </TouchableOpacity>
                      );
                    })}

                    <View style={[styles.settingGroup, { marginTop: 30 }]}>
                      <Text style={styles.sectionTitle}>SECURITY MANIFEST</Text>
                      <TouchableOpacity
                        style={styles.configItem}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                          updateProfile({ biometric_enabled: !authProfile?.biometric_enabled });
                        }}
                      >
                        <MaterialCommunityIcons name="face-recognition" size={24} color={authProfile?.biometric_enabled ? '#00FFCC' : '#444'} />
                        <Text style={[styles.configLabel, { color: authProfile?.biometric_enabled ? '#fff' : '#444' }]}>BIOMETRIC SOVEREIGN GATE</Text>
                        <View style={[styles.toggle, authProfile?.biometric_enabled && { backgroundColor: '#00FFCC' }]} />
                      </TouchableOpacity>
                    </View>
                  </Animated.View>
                )}

                {activeTab === 'owner' && isOwner && (
                  <Animated.View entering={FadeIn}>
                    <Text style={styles.sectionTitle}>MASTER ARCHITECT TOOLS</Text>

                    {/* 5. Live Server Telemetry */}
                    <View style={styles.statsRow}>
                      <View style={[styles.statBox, { minWidth: windowWidth < 500 ? '30%' : 0 }]}>
                        <Text style={[styles.statVal, { color: '#00FFCC' }]}>{telemetry.activeNodes}</Text>
                        <Text style={styles.statLabel}>ACTIVE NODES</Text>
                      </View>
                      <View style={[styles.statBox, { minWidth: windowWidth < 500 ? '30%' : 0 }]}>
                        <Text style={[styles.statVal, { color: '#FF3399' }]}>{telemetry.latency}ms</Text>
                        <Text style={styles.statLabel}>LATENCY</Text>
                      </View>
                      <View style={[styles.statBox, { minWidth: windowWidth < 500 ? '30%' : 0 }]}>
                        <Text style={[styles.statVal, { color: '#FFD700' }]}>{telemetry.totalWealth}</Text>
                        <Text style={styles.statLabel}>CIRCULATING TC</Text>
                      </View>
                    </View>

                    <TouchableOpacity style={[styles.auditBtn, { marginBottom: 30 }]} onPress={fetchTelemetry}>
                      <Text style={styles.auditBtnText}>REFRESH TELEMETRY</Text>
                    </TouchableOpacity>

                    {/* 3. Ghost Mode, Admin Badging & Global Maintenance Lockdown */}
                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>SYSTEM OVERRIDES</Text>
                      <TouchableOpacity
                        style={styles.configItem}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                          updateProfile({ ghost_mode: !authProfile?.ghost_mode });
                        }}
                      >
                        <MaterialCommunityIcons name="ghost" size={24} color={authProfile?.ghost_mode ? '#00FFCC' : '#444'} />
                        <Text style={[styles.configLabel, { color: authProfile?.ghost_mode ? '#fff' : '#444' }]}>GHOST MODE (STEALTH VIEWING)</Text>
                        <View style={[styles.toggle, authProfile?.ghost_mode && { backgroundColor: '#00FFCC' }]} />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.configItem}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                          updateProfile({ owner_badge: !authProfile?.owner_badge });
                        }}
                      >
                        <MaterialCommunityIcons name="shield-star" size={24} color={authProfile?.owner_badge ? '#FFD700' : '#444'} />
                        <Text style={[styles.configLabel, { color: authProfile?.owner_badge ? '#fff' : '#444' }]}>FORCE ADMIN BADGE</Text>
                        <View style={[styles.toggle, authProfile?.owner_badge && { backgroundColor: '#FFD700' }]} />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.configItem}
                        onPress={handleToggleMaintenance}
                      >
                        <MaterialCommunityIcons name="lock-alert" size={24} color={maintenanceModeActive ? '#FF3399' : '#444'} />
                        <Text style={[styles.configLabel, { color: maintenanceModeActive ? '#fff' : '#444' }]}>GLOBAL MAINTENANCE LOCKDOWN</Text>
                        <View style={[styles.toggle, maintenanceModeActive && { backgroundColor: '#FF3399' }]} />
                      </TouchableOpacity>
                    </View>

                    {/* 1. Global Neural Broadcasts */}
                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>GLOBAL BROADCAST</Text>
                      <TextInput 
                        style={styles.ownerInput} 
                        placeholder="Enter system broadcast message..." 
                        placeholderTextColor="#666"
                        value={broadcastMessage}
                        onChangeText={setBroadcastMessage}
                      />
                      <TouchableOpacity style={[styles.auditBtn, { backgroundColor: '#FF339922', borderColor: '#FF3399' }]} onPress={handleBroadcast}>
                        <Text style={[styles.auditBtnText, { color: '#FF3399' }]}>DEPLOY TO ALL DEVICES</Text>
                      </TouchableOpacity>
                    </View>

                    {/* Vibe Takeover (Global Aesthetic Control) */}
                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>GLOBAL VIBE TAKEOVER (AESTHETIC FORCE)</Text>
                      <TextInput 
                        style={styles.ownerInput} 
                        placeholder="Vibe Hex Color (e.g. #FF3399, Blank to reset)" 
                        placeholderTextColor="#666" 
                        value={globalVibeOverride} 
                        onChangeText={setGlobalVibeOverride} 
                      />
                      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: 'rgba(255, 51, 153, 0.1)', borderColor: '#FF3399' }]} onPress={() => handleApplyVibeTakeover('#FF3399')}>
                          <Text style={[styles.itemLabel, { color: '#FF3399' }]}>NEON PINK</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: 'rgba(0, 255, 204, 0.1)', borderColor: '#00FFCC' }]} onPress={() => handleApplyVibeTakeover('#00FFCC')}>
                          <Text style={[styles.itemLabel, { color: '#00FFCC' }]}>ECO GREEN</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: 'rgba(255, 255, 255, 0.1)', borderColor: '#ccc' }]} onPress={() => handleApplyVibeTakeover('')}>
                          <Text style={[styles.itemLabel, { color: '#ccc' }]}>RESET</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Subscription God-Mode (VIP Pass) */}
                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>SUBSCRIPTION OVERRIDE (VIP GRANT)</Text>
                      <TextInput 
                        style={styles.ownerInput} 
                        placeholder="Target Username / UUID" 
                        placeholderTextColor="#666" 
                        value={vipTargetId} 
                        onChangeText={setVipTargetId} 
                      />
                      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: 'rgba(0, 255, 204, 0.1)', borderColor: '#00FFCC' }]} onPress={() => handleGrantVIP(true)}>
                          <Text style={[styles.itemLabel, { color: '#00FFCC' }]}>GRANT VIP PASS</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: 'rgba(255, 51, 153, 0.1)', borderColor: '#FF3399' }]} onPress={() => handleGrantVIP(false)}>
                          <Text style={[styles.itemLabel, { color: '#FF3399' }]}>REVOKE VIP</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Autonomous Pulse Throttle (Twin AI Control) */}
                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>AUTONOMOUS PULSE SPEED (TWIN AI)</Text>
                      <Text style={[styles.presetLabel, { color: vibe.primary, marginBottom: 10, alignSelf: 'flex-start' }]}>Current Speed: {pulseSpeedSetting === 0 ? 'PAUSED' : `${pulseSpeedSetting}ms`}</Text>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: pulseSpeedSetting === 500 ? 'rgba(0, 255, 204, 0.1)' : 'transparent', borderColor: '#00FFCC' }]} onPress={() => handleSetPulseSpeed(500)}>
                          <Text style={[styles.itemLabel, { color: '#00FFCC', fontSize: 8 }]}>OVERDRIVE (500ms)</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: pulseSpeedSetting === 5000 ? 'rgba(0, 204, 255, 0.1)' : 'transparent', borderColor: '#00CCFF' }]} onPress={() => handleSetPulseSpeed(5000)}>
                          <Text style={[styles.itemLabel, { color: '#00CCFF', fontSize: 8 }]}>NORMAL (5s)</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: pulseSpeedSetting === 0 ? 'rgba(255, 51, 153, 0.1)' : 'transparent', borderColor: '#FF3399' }]} onPress={() => handleSetPulseSpeed(0)}>
                          <Text style={[styles.itemLabel, { color: '#FF3399', fontSize: 8 }]}>STASIS (PAUSED)</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* 2. Economy God Mode */}
                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>ECONOMY OVERRIDE (MINTING)</Text>
                      <TextInput 
                        style={styles.ownerInput} 
                        placeholder="Target User UUID (Blank for Self)" 
                        placeholderTextColor="#666" 
                        value={targetUserId} 
                        onChangeText={setTargetUserId} 
                      />
                      <TextInput 
                        style={styles.ownerInput} 
                        placeholder="Amount (TC)" 
                        placeholderTextColor="#666" 
                        value={mintAmount} 
                        onChangeText={setMintAmount} 
                        keyboardType="numeric" 
                      />
                      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1 }]} onPress={() => handleMint(true)}>
                          <Text style={styles.itemLabel}>MINT TO TARGET</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: 'rgba(255, 215, 0, 0.1)', borderColor: '#FFD700' }]} onPress={() => handleMint(false)}>
                          <Text style={[styles.itemLabel, { color: '#FFD700' }]}>MINT TO SELF</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* 4. The Void (Instant Moderation) */}
                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>THE VOID (QUARANTINE)</Text>
                      <TextInput 
                        style={styles.ownerInput} 
                        placeholder="Target Content ID / Video ID" 
                        placeholderTextColor="#666" 
                        value={targetContentId} 
                        onChangeText={setTargetContentId} 
                      />
                      <TouchableOpacity style={[styles.auditBtn, { backgroundColor: '#FF000022', borderColor: '#FF0000' }]} onPress={handleQuarantine}>
                        <Text style={[styles.auditBtnText, { color: '#FF0000' }]}>SEND TO VOID</Text>
                      </TouchableOpacity>
                    </View>

                  </Animated.View>
                )}
              </ScrollView>

              <View style={styles.manifestFooter}>
                <Text style={styles.footerText}>TWIN WORLD DIMENSIONAL MANIFEST v{SOFTWARE_VERSION.version}</Text>
                <Text style={styles.footerSub}>REGISTRY: {user?.id?.slice(0, 8).toUpperCase()}</Text>
              </View>
            </View>
          </Animated.View>
        </GestureDetector>

        {isComingSoonVisible && (
          <View style={styles.comingSoonWrapper}>
            <BlurView intensity={95} tint="dark" style={StyleSheet.absoluteFill} />
            <View style={styles.comingSoonAura} />
            <View style={styles.comingSoonCard}>
              <View style={styles.comingSoonIconBox}>
                <MaterialCommunityIcons name="gamepad-variant" size={48} color="#FF3399" />
                <View style={styles.comingSoonLock}>
                  <MaterialCommunityIcons name="lock" size={12} color="#fff" />
                </View>
              </View>
              <Text style={styles.comingSoonTitle}>GAMER HUB 3.0</Text>
              <Text style={styles.comingSoonSubtitle}>DIMENSIONAL ENGINE CALIBRATING</Text>
              
              <View style={styles.comingSoonDateCapsule}>
                <MaterialCommunityIcons name="calendar-month-outline" size={14} color="#00FFCC" />
                <Text style={styles.comingSoonDateText}>COMING SOON: 07-26-2026</Text>
              </View>

              <Text style={styles.comingSoonDescription}>
                We are currently forging high-performance WebGL frameworks, peer-to-peer battlegrounds, and procedural synthesizer modules inside the sandbox.
              </Text>

              <View style={styles.comingSoonProgress}>
                <View style={styles.comingSoonProgressFill} />
                <Text style={styles.comingSoonProgressText}>FORGING SPEED: 87% CALIBRATED</Text>
              </View>

              <TouchableOpacity
                style={styles.comingSoonCloseBtn}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIsComingSoonVisible(false);
                }}
              >
                <Text style={styles.comingSoonCloseBtnText}>STANDBY</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <NeuralRenderingHub
          visible={showAdvancedGfx}
          onClose={() => setShowAdvancedGfx(false)}
        />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
  comingSoonWrapper: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
  },
  comingSoonAura: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(255, 51, 153, 0.12)',
  },
  comingSoonCard: {
    width: '85%',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 30,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  comingSoonIconBox: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 51, 153, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 153, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    position: 'relative',
  },
  comingSoonLock: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FF3399',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  comingSoonTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 4,
  },
  comingSoonSubtitle: {
    color: '#00CCFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 16,
  },
  comingSoonDateCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 255, 204, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 204, 0.2)',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginBottom: 16,
  },
  comingSoonDateText: {
    color: '#00FFCC',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  comingSoonDescription: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 9.5,
    lineHeight: 14,
    textAlign: 'center',
    paddingHorizontal: 10,
    marginBottom: 20,
  },
  comingSoonProgress: {
    width: '100%',
    height: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    position: 'relative',
  },
  comingSoonProgressFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '87%',
    backgroundColor: 'rgba(255, 51, 153, 0.15)',
    borderRightWidth: 1.5,
    borderRightColor: '#FF3399',
  },
  comingSoonProgressText: {
    color: '#FF3399',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 1,
  },
  comingSoonCloseBtn: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  comingSoonCloseBtnText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
  },
  hubContainer: {
    height: '100%',
    backgroundColor: 'rgba(5, 5, 15, 0.98)',
    borderRadius: 0,
    borderWidth: 0,
    overflow: 'hidden'
  },
  fullScreenAura: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 0,
    overflow: 'hidden'
  },
  innerContent: {
    flex: 1,
    backgroundColor: 'rgba(10, 10, 25, 0.95)',
    borderRadius: 40,
    overflow: 'hidden'
  },
  reflectionOverlay: {
    ...StyleSheet.absoluteFillObject,
    width: '200%',
    height: '200%',
    left: '-50%',
    top: '-50%',
  },
  tabBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
    paddingRight: 15,
    paddingTop: Platform.OS === 'ios' ? 50 : 30
  },
  tabBarScroll: { paddingHorizontal: 20, paddingVertical: 15 },
  tab: { marginRight: 25, paddingVertical: 8 },
  activeTab: { borderBottomWidth: 2, borderBottomColor: '#00CCFF' },
  tabText: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  closeBtn: { marginLeft: 'auto', padding: 10 },
  closeBlur: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  content: { padding: 25 },
  identityMatrix: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 30 },
  avatar: { width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderColor: '#00CCFF' },
  username: { color: '#fff', fontSize: 20, fontWeight: '900' },
  rank: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  statsRow: { flexDirection: 'row', gap: 15, marginBottom: 30 },
  statBox: { flex: 1, backgroundColor: 'rgba(255,255,255,0.03)', padding: 10, borderRadius: 16, alignItems: 'center' },
  statVal: { color: '#fff', fontSize: 10, fontWeight: '900', textAlign: 'center' },
  statLabel: { color: 'rgba(255,255,255,0.3)', fontSize: 7, fontWeight: '900', letterSpacing: 1, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 15 },
  gridItem: { alignItems: 'center', gap: 10 },
  iconContainer: { width: 60, height: 60, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  itemLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 9, fontWeight: '800', textAlign: 'center' },
  sectionTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2, marginBottom: 20 },
  settingGroup: { marginBottom: 30 },
  settingLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 1, marginBottom: 15 },
  pillRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  pill: { flex: 1, minWidth: '22%', height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center' },
  pillText: { color: '#fff', fontSize: 10, fontWeight: '900' },
  nodesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  nodeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  nodeText: { fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  advancedBtn: { marginTop: 10, borderRadius: 20, overflow: 'hidden' },
  advancedGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 16
  },
  advancedBtnText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  configItem: { flexDirection: 'row', alignItems: 'center', padding: 15, backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: 20, marginBottom: 10, gap: 15 },
  configLabel: { flex: 1, fontSize: 12, fontWeight: '800' },
  toggle: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#222' },
  powerImpactText: { fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  efficiencyContainer: { height: 60, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(0, 255, 204, 0.2)' },
  efficiencyBlur: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  efficiencyValue: { color: '#00FFCC', fontSize: 24, fontWeight: '900' },
  efficiencyLabel: { color: 'rgba(0, 255, 204, 0.4)', fontSize: 7, fontWeight: '900', letterSpacing: 1, marginTop: 2 },
  vibeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  vibePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    minWidth: '47%'
  },
  vibeDot: { width: 8, height: 8, borderRadius: 4 },
  vibeLabel: { fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  sliderTrack: { height: 6, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 3, overflow: 'visible', marginVertical: 10 },
  sliderFill: { height: '100%', borderRadius: 3 },
  sliderThumb: {
    position: 'absolute',
    top: -7,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff',
    borderWidth: 3,
    marginLeft: -10
  },
  lockInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(0, 255, 204, 0.05)',
    padding: 15,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 204, 0.1)'
  },
  lockText: { color: '#00FFCC', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  presetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  presetDot: { width: 12, height: 12, borderRadius: 6 },
  presetLabel: { color: '#fff', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  auditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 18,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 24,
    marginTop: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  auditBtnText: { color: '#fff', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  auditPulse: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  hardwareSummary: { marginTop: 30, padding: 20, backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: 24, borderDashArray: [5, 5], borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  hardwareLabel: { color: 'rgba(255,255,255,0.3)', fontSize: 7, fontWeight: '900', letterSpacing: 2, marginBottom: 12 },
  manifestRow: { flexDirection: 'row', justifyContent: 'space-between' },
  manifestText: { color: '#fff', fontSize: 7, fontWeight: '800', opacity: 0.6 },
  sentientBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 25,
    paddingVertical: 12,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.03)'
  },
  sentientText: { color: 'rgba(255,255,255,0.3)', fontSize: 7, fontWeight: '900', letterSpacing: 2 },
  manifestFooter: { padding: 20, alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.03)' },
  footerText: { color: 'rgba(255,255,255,0.2)', fontSize: 7, fontWeight: '900', letterSpacing: 3 },
  footerSub: { color: 'rgba(255,255,255,0.1)', fontSize: 6, fontWeight: '800', letterSpacing: 1, marginTop: 4 },
  profileCard: { flexDirection: 'row', gap: 20, marginBottom: 30, backgroundColor: 'rgba(255,255,255,0.02)', padding: 20, borderRadius: 30 },
  avatarWrapper: { width: 70, height: 70, position: 'relative' },
  hubAvatar: { width: 70, height: 70, borderRadius: 35 },
  statusRing: { ...StyleSheet.absoluteFillObject, borderRadius: 35, borderWidth: 2, margin: -4 },
  profileInfo: { flex: 1, justifyContent: 'center' },
  hubUsername: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  hubBio: { color: 'rgba(255,255,255,0.4)', fontSize: 8, fontWeight: '800', marginTop: 4 },
  resonanceBar: { height: 4, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 2, marginTop: 12, overflow: 'hidden' },
  resonanceFill: { height: '100%', borderRadius: 2 },
  resonanceLabel: { color: 'rgba(255,255,255,0.2)', fontSize: 6, fontWeight: '900', letterSpacing: 1, marginTop: 6 },
  ownerInput: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    padding: 15,
    color: '#fff',
    fontSize: 14,
    marginBottom: 10,
    fontWeight: '600'
  }
});

export default CommandHub;
