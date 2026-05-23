import i18n from '../i18n';
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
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
  FlatList,
  Platform,
  InteractionManager,
  TextInput,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  interpolate,
  Easing as ReEasing,
  Extrapolate,
  withRepeat,
  withSequence,
  cancelAnimation,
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
import { useNeuralStore } from '../store/useNeuralStore';
import { parallaxStrengthToMultiplier } from '../config/neuralConfig';
import NeuralRenderingHub from './NeuralRenderingHub';
import TutorialModal from './TutorialModal';
import TutorialSlide from './TutorialSlide';
import { getTutorialForTab, getOnboardingTutorials } from '../utils/commandCenterTutorials';
import { canAccessTwinMapBeta } from '../utils/twinMapAccess';
import { heygenService } from '../services/heygenService';

let WebView = null;
try {
  WebView = require('react-native-webview').WebView;
} catch (e) {
  console.log('[CommandCenter] WebView require failed:', e);
}

const QUALITY_MODES = ['LOW', 'MID', 'HIGH', 'ULTRA 4K'];

/** Creator / artist / blogger economy — hidden for original (fan) accounts. */
const isCreatorEconomyProfile = (profile) => !!(
  profile?.is_creator || profile?.creator_mode_active ||
  profile?.is_artist || profile?.artist_mode_active ||
  profile?.is_blogger || profile?.blogger_mode_active
);

const FOLLOWER_THRESHOLDS = {
  ai_tools: 1000,
  feature_me: 5000,
  portal_3: 10000,
};

const HUB_ITEMS = [
  { id: 'profile', icon: 'account-circle-outline', label: 'IDENTITY', screen: 'UserProfile', version: '1.0.0', color: '#00CCFF' },
  { id: 'manifest_twin', icon: 'account-voice', label: 'MANIFEST', screen: 'AISelfCreator', trigger: 'creator_mode_active', version: '1.0.0', color: '#7B2FFF' },
  { id: 'studio', icon: 'auto-fix', label: 'STUDIO', screen: 'CreatorStudio', trigger: 'creator_mode_active', version: '1.0.0', color: '#FF3399' },
  { id: 'artist', icon: 'music-clef-treble', label: 'ARTIST', screen: 'ArtistPortal', trigger: 'artist_mode_active', version: '1.0.0', color: '#FF5F1F' },
  { id: 'twin_ai', icon: 'brain', label: 'TWIN AI', screen: 'TwinAI', version: '1.0.0', color: '#00FFCC' },
  { id: 'ai_tools', icon: 'robot', label: 'AI TOOLS', screen: 'AITools', version: '1.0.0', color: '#00FFCC' },
  { id: 'story20', icon: 'camera-timer', label: 'STORY 2.0', screen: 'Camera', params: { initialMode: 'STORY 2.0' }, version: '2.9.5', color: '#FF3399' },
  { id: 'twin_map', icon: 'map-marker-radius', label: 'TWIN MAP', screen: 'TwinMap', version: '1.1.0', color: '#00FF99' },
  {
    id: 'creators_territory',
    icon: 'grid',
    label: 'CREATORS',
    screen: 'TwinMap',
    params: { initialLayer: 'creators_territory' },
    trigger: 'creator_mode_active',
    version: '1.1.0',
    color: '#FF3399',
  },
  {
    id: 'artists_territory',
    icon: 'grid-large',
    label: 'ARTISTS',
    screen: 'TwinMap',
    params: { initialLayer: 'artists_territory' },
    trigger: 'artist_mode_active',
    version: '1.1.0',
    color: '#FF5F1F',
  },
  {
    id: 'map_crews',
    icon: 'account-group-outline',
    label: 'CREWS',
    isAction: true,
    action: 'map_crews_soon',
    version: '1.0.0',
    color: '#FFD700',
  },
  { id: 'revenue', icon: 'wallet-outline', label: 'WALLET', screen: 'Wallet', version: '1.7.0', color: '#10B981' },
  { id: 'coins', icon: 'circle-multiple', label: 'COINS', screen: 'Coins', version: '1.0.0', color: '#FF3399' },
  { id: 'gamer', icon: 'gamepad-variant-outline', label: 'THE HUB', screen: 'GamerDashboard', version: '2.0.9', color: '#FF3399' },
  { id: 'twin_tv', icon: 'gamepad-variant', label: 'CLOUD GAMING', version: '1.0.0', color: '#00CCFF' },
  { id: 'staking', icon: 'lock-clock', label: 'STAKING', screen: 'Wallet', version: '3.0.1', color: '#FF3399' },
  { id: 'blogger', icon: 'notebook-edit-outline', label: 'BLOGGERS', screen: 'BloggerDashboard', version: '1.0.0', color: '#FF9500' },
  { id: 'owner_matrix', icon: 'shield-crown', label: 'OWNER HUB', isAdmin: true, isAction: true, action: 'owner_matrix', version: '1.0.0', color: '#FFD700' },
  { id: 'ota_update', icon: 'update', label: 'OTA GATE', isAction: true, action: 'ota_update', version: '1.0.0', color: '#00CCFF' },
];

const CommandHub = ({ visible, onClose, navigation }) => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const containerWidth = Math.min(600, windowWidth);
  const containerHeight = windowWidth > 600 ? Math.min(850, windowHeight * 0.9) : '100%';
  const { vibe } = useTheme();
  const authProfile = useAuthStore(state => state?.profile);
  const user = useAuthStore(state => state?.user);
  const coins = useWalletStore(state => state?.coins ?? 0);
  const earnings = useWalletStore(state => state?.earnings ?? 0);
  const fetchWallet = useWalletStore(state => state?.fetchWallet);
  const isCreatorEconomy = useMemo(() => isCreatorEconomyProfile(authProfile), [authProfile]);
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

  const parallaxStrength = useNeuralStore((state) => state.config.THREE_D_UI?.parallax_strength ?? 0.5);
  const neuralParallaxMultiplier = parallaxStrengthToMultiplier(parallaxStrength);
  const setNeuralParallaxMultiplier = useNeuralStore((state) => state.setParallaxMultiplier);

  const theme = useThemeStore(state => state.theme);
  const isDark = useThemeStore(state => state.isDark);
  const setTheme = useThemeStore(state => state.setTheme);

  const [themeSyncMode, setThemeSyncMode] = useState('manual'); // 'manual' | 'astro'

  useEffect(() => {
    if (!visible || themeSyncMode !== 'astro') return;
    
    const checkAstroTime = () => {
      const hour = new Date().getHours();
      const targetTheme = (hour >= 6 && hour < 18) ? 'light' : 'dark';
      if (theme !== targetTheme) {
        setTheme(targetTheme);
      }
    };
    
    checkAstroTime();
    const interval = setInterval(checkAstroTime, 15000); // Audit time pacing every 15 seconds
    return () => clearInterval(interval);
  }, [visible, themeSyncMode, theme, setTheme]);

  const [hapticPattern, setHapticPattern] = useState('none'); // 'none' | 'heartbeat' | 'flare' | 'drift'
  const [acousticSyncEnabled, setAcousticSyncEnabled] = useState(false);

  useEffect(() => {
    if (!visible || hapticPattern === 'none') return;

    const pulseSpeed = authProfile?.pulse_speed_val ?? 2000;

    const triggerHapticPattern = async () => {
      if (hapticPattern === 'heartbeat') {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setTimeout(() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        }, 150);
      } else if (hapticPattern === 'flare') {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        setTimeout(() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }, 80);
      } else if (hapticPattern === 'drift') {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    };

    triggerHapticPattern();
    const interval = setInterval(triggerHapticPattern, Math.max(500, pulseSpeed));
    return () => clearInterval(interval);
  }, [visible, hapticPattern, authProfile?.pulse_speed_val]);

  const [activeTab, setActiveTab] = useState('hub'); // 'hub', 'tutorial', 'perf', 'gfx', 'custom', 'config'
  const [showTutorialModal, setShowTutorialModal] = useState(false);
  const [onboardingPageIndex, setOnboardingPageIndex] = useState(0);
  const onboardingListRef = useRef(null);

  useEffect(() => {
    if (visible && authProfile && !authProfile.command_center_onboarded) {
      setActiveTab('tutorial');
    }
  }, [visible, authProfile?.command_center_onboarded]);

  const handleAcknowledgeTutorial = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await updateProfile({ command_center_onboarded: true });
    setActiveTab('hub');
  };
  const defaultPinnedTools = useMemo(
    () => (isCreatorEconomy ? ['manifest_twin', 'studio', 'ai_tools'] : ['twin_ai', 'story20', 'revenue']),
    [isCreatorEconomy],
  );
  const [pinnedTools, setPinnedTools] = useState(defaultPinnedTools);
  const [activeAiSelf, setActiveAiSelf] = useState(null);
  const [profileStats, setProfileStats] = useState({ followers: 0, views: 0 });
  const [latency, setLatency] = useState(Math.floor(Math.random() * 20) + 12);
  const [showAdvancedGfx, setShowAdvancedGfx] = useState(false);
  const [isComingSoonVisible, setIsComingSoonVisible] = useState(false);
  const [comingSoonType, setComingSoonType] = useState('gamer');
  const canOpenTwinMap = useMemo(
    () => canAccessTwinMapBeta(user, authProfile),
    [user, authProfile]
  );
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
  const [mytwinProgress, setMytwinProgress] = useState(null);
  const [twinMapProgress, setTwinMapProgress] = useState(58);
  const [pendingTracks, setPendingTracks] = useState([]);

  // HeyGen Active Portal States
  const [showSummonModal, setShowSummonModal] = useState(false);
  const [heygenHTML, setHeygenHTML] = useState('');
  const [summonLoading, setSummonLoading] = useState(false);

  const fetchActiveAiSelf = useCallback(async () => {
    if (!user?.id) {
      setActiveAiSelf(null);
      return null;
    }
    try {
      const { data } = await supabase
        .from('ai_selves')
        .select('id, name, status, config, training_progress, training_error, logs')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      setActiveAiSelf(data || null);
      return data || null;
    } catch (e) {
      console.warn('[CommandCenter] ai_selves fetch failed:', e?.message);
      setActiveAiSelf(null);
      return null;
    }
  }, [user?.id]);

  const handleSummonTwin = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setSummonLoading(true);
    try {
      const self = activeAiSelf || (await fetchActiveAiSelf());
      if (!self || self.status !== 'ready') {
        Alert.alert(
          'Twin Not Ready',
          'Manifest a twin with photos in MANIFEST, then open Creator Studio when training completes.',
        );
        return;
      }

      const cfg = self.config || {};
      const customAvatarId =
        cfg.heygen_look_id || cfg.avatar_id || self.model_id || '7b888024-f8c9-4205-95e1-78ce01497bda';

      const token = await heygenService.fetchAccessToken(customAvatarId, { selfId: self.id });
      if (!token) {
        throw new Error('Could not manifest HeyGen connection token. Check HEYGEN_API_KEY on Supabase.');
      }

      const html = heygenService.generateStreamingHTML(token, customAvatarId);
      setHeygenHTML(html);
      setShowSummonModal(true);
    } catch (err) {
      Alert.alert('Summon Portal Blocked', err.message);
    } finally {
      setSummonLoading(false);
    }
  }, [user?.id, activeAiSelf, fetchActiveAiSelf]);

  const handleWebViewMessage = useCallback((event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'PORTAL_TERMINATE') {
        setShowSummonModal(false);
        setHeygenHTML('');
      }
    } catch (e) {
      // Non-JSON standard events
    }
  }, []);

  const isOwner = useMemo(() => {
    return authProfile?.id === SYSTEM_SETTINGS.OWNER_ID ||
           user?.id === SYSTEM_SETTINGS.OWNER_ID ||
           authProfile?.username?.toLowerCase() === 'kendall';
  }, [authProfile?.id, user?.id, authProfile?.username]);

  const isOwnerOrDev = useMemo(() => {
    return isOwner ||
           authProfile?.username?.toLowerCase() === 'hoodtv' ||
           user?.id === '6c845bf5-cccf-4f3e-a155-8b8c60cab073';
  }, [isOwner, authProfile?.username, user?.id]);

  const showCoinsHub = isCreatorEconomy || isOwner;

  const onboardingSlides = useMemo(
    () => getOnboardingTutorials({ includeOwner: isOwner }),
    [isOwner]
  );
  const onboardingSlideWidth = Math.max(280, containerWidth - 50);
  const tutorialModalTab = activeTab === 'tutorial'
    ? onboardingSlides[onboardingPageIndex]?.tabId
    : activeTab;
  const activeTutorial = getTutorialForTab(tutorialModalTab);
  const infoAccentColor = activeTutorial?.iconColor ?? '#00CCFF';

  useEffect(() => {
    if (!visible || !showCoinsHub || !user?.id) return;
    fetchWallet?.(user.id);
  }, [visible, showCoinsHub, user?.id, fetchWallet]);

  const fetchPendingTracks = useCallback(async () => {
    if (!isOwner) return;
    try {
      const { data, error } = await supabase
        .from('artist_tracks')
        .select('*, profiles(username)')
        .eq('status', 'PENDING_REVIEW')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setPendingTracks(data || []);
    } catch (e) {
      console.error('[Curation] Error fetching pending tracks:', e);
    }
  }, [isOwner]);

  const handleCuration = async (trackId, approve, genreTag) => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const nextStatus = approve ? 'APPROVED' : 'REJECTED';
      const updates = { status: nextStatus };
      if (genreTag) {
        updates.genre = genreTag;
      }
      const { error } = await supabase.from('artist_tracks').update(updates).eq('id', trackId);
      if (error) throw error;
      Alert.alert('Success', `Track has been successfully ${nextStatus.toLowerCase()}!`);
      fetchPendingTracks();
    } catch (e) {
      Alert.alert('Curation Error', e.message);
    }
  };

  const [artistTracks, setArtistTracks] = useState([]);
  const [artistStats, setArtistStats] = useState({ totalStreams: 0, totalEarned: 0, activeCount: 0 });

  const fetchArtistData = useCallback(async () => {
    if (!authProfile?.id) return;
    try {
      const { data, error } = await supabase
        .from('artist_tracks')
        .select('*')
        .eq('artist_id', authProfile.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      const tracksList = data || [];
      const streamsSum = tracksList.reduce((sum, t) => sum + (t.total_streams || 0), 0);
      const earningsSum = tracksList.reduce((sum, t) => sum + (parseFloat(t.total_earnings_tc) || 0), 0);

      setArtistTracks(tracksList);
      setArtistStats({
        totalStreams: streamsSum,
        totalEarned: earningsSum,
        activeCount: tracksList.filter(t => t.status === 'APPROVED').length
      });
    } catch (e) {
      console.error('[Artist Stats] Error fetching stats:', e);
    }
  }, [authProfile?.id]);

  const fetchStats = useCallback(async () => {
    if (!user?.id) return;
    try {
      const { data } = await supabase.rpc('get_neural_stats', { p_user_id: user.id });
      if (data) setProfileStats({ followers: data.follower_count || 0, views: data.total_views || 0 });
    } catch (e) { }
  }, [user?.id]);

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
        if (data.mytwin_progress !== undefined && data.mytwin_progress !== null) {
          setMytwinProgress(data.mytwin_progress);
        }
        if (data.twin_map_progress !== undefined && data.twin_map_progress !== null) {
          setTwinMapProgress(data.twin_map_progress);
        }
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
  const parallaxMultiplier = useSharedValue(neuralParallaxMultiplier);
  const [localParallax, setLocalParallax] = useState(neuralParallaxMultiplier);

  useEffect(() => {
    parallaxMultiplier.value = neuralParallaxMultiplier;
    setLocalParallax(neuralParallaxMultiplier);
  }, [neuralParallaxMultiplier, parallaxMultiplier]);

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
    } else {
      hubOpacity.value = withTiming(0, { duration: 250 });
      hubScale.value = withTiming(0.9, { duration: 250 });
      // Optimized: Explicitly cancel expensive animations to save battery
      cancelAnimation(auraRotation);
      cancelAnimation(pulseValue);
      auraRotation.value = 0;
      pulseValue.value = 1;
    }
  }, [visible, authProfile?.pulse_speed_val]);

  useEffect(() => {
    if (visible) {
      if (activeTab === 'owner') {
        fetchTelemetry();
        fetchPendingTracks();
      } else if (activeTab === 'artist') {
        fetchArtistData();
      }
    }
  }, [visible, activeTab, fetchTelemetry, fetchPendingTracks, fetchArtistData]);

  const creatorEconomyPinnedRef = useRef(isCreatorEconomy);
  useEffect(() => {
    if (creatorEconomyPinnedRef.current === isCreatorEconomy) return;
    creatorEconomyPinnedRef.current = isCreatorEconomy;
    setPinnedTools(defaultPinnedTools);
  }, [isCreatorEconomy, defaultPinnedTools]);

  useEffect(() => {
    if (!visible) return;
    fetchActiveAiSelf();
  }, [visible, fetchActiveAiSelf]);

  useEffect(() => {
    if (!visible) return;

    fetchSystemConfig();

    const channel = supabase
      .channel('command_center_system_config')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'system_config' }, payload => {
        if (payload.new) {
          if (payload.new.maintenance_mode !== undefined) setMaintenanceModeActive(payload.new.maintenance_mode);
          if (payload.new.global_vibe !== undefined) setGlobalVibeOverride(payload.new.global_vibe || '');
          if (payload.new.autonomous_pulse_speed !== undefined) setPulseSpeedSetting(payload.new.autonomous_pulse_speed);
          if (payload.new.mytwin_progress !== undefined && payload.new.mytwin_progress !== null) {
            setMytwinProgress(payload.new.mytwin_progress);
          }
          if (payload.new.twin_map_progress !== undefined && payload.new.twin_map_progress !== null) {
            setTwinMapProgress(payload.new.twin_map_progress);
          }
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [visible, fetchSystemConfig]);

  const gesture = useMemo(() => Gesture.Pan()
    .activeOffsetX([-20, 20]) // Lowered threshold for more responsive tilt initiation
    .activeOffsetY([-20, 20])
    .onUpdate((event) => {
      // Neural Elasticity: Elegant, safe tilt range to avoid Z-axis plane clipping
      const spatialMultiplier = authProfile?.spatial_ui_enabled ? 1.5 : 1.0;

      // Optimization: Clamp max tilt to a safe, premium 8 degrees to prevent frustum cutting
      tiltY.value = interpolate(event.translationX, [-containerWidth / 2, containerWidth / 2], [8 * spatialMultiplier, -8 * spatialMultiplier], Extrapolate.CLAMP);
      tiltX.value = interpolate(event.translationY, [-containerWidth / 2, containerWidth / 2], [-8 * spatialMultiplier, 8 * spatialMultiplier], Extrapolate.CLAMP);

      // Quadratic scaling for smoother depth feel
      const distSq = (event.translationX ** 2 + event.translationY ** 2);
      const maxDistSq = (containerWidth / 2) ** 2;
      hubScale.value = interpolate(distSq, [0, maxDistSq], [1, 0.96], Extrapolate.CLAMP);
    })
    .onEnd(() => {
      tiltX.value = withSpring(0, { damping: 20, stiffness: 120 });
      tiltY.value = withSpring(0, { damping: 20, stiffness: 120 });
      hubScale.value = withSpring(1, { damping: 15, stiffness: 100 });
    }), [authProfile?.spatial_ui_enabled, containerWidth, tiltX, tiltY, hubScale]);

  const animatedHubStyle = useAnimatedStyle(() => {
    const isSpatial = authProfile?.spatial_ui_enabled !== false;
    const mult = isSpatial ? parallaxMultiplier.value : 0.0;
    return {
      opacity: hubOpacity.value,
      shadowOpacity: (authProfile?.ray_tracing_enabled ? 0.9 : 0.4) * hubOpacity.value,
      shadowRadius: authProfile?.ray_tracing_enabled ? 60 : 20,
      shadowColor: authProfile?.vibe_color || '#000',
      shadowOffset: { width: 0, height: authProfile?.ray_tracing_enabled ? 20 : 5 },
      transform: [
        { scale: hubScale.value },
        { translateX: tiltY.value * mult }, // Horizontal (left-to-right) kinetic slide offset
        { translateY: -tiltX.value * mult }  // Vertical kinetic slide offset
      ]
    };
  });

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

  const audioReactiveAura = !!authProfile?.audio_reactive_aura;
  const auraRingPreviewStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: audioReactiveAura ? 1.2 : pulseValue.value },
      { rotate: `${auraRotation.value}deg` },
    ],
    opacity: authProfile?.aura_intensity_val ?? 0.8,
  }));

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

  const parallaxFillStyle = useAnimatedStyle(() => ({
    width: `${(parallaxMultiplier.value / 3.0) * 100}%`,
    backgroundColor: authProfile?.vibe_color || vibe.primary
  }));

  const parallaxThumbStyle = useAnimatedStyle(() => ({
    left: `${(parallaxMultiplier.value / 3.0) * 100}%`,
    borderColor: authProfile?.vibe_color || vibe.primary
  }));

  const glowGesture = useMemo(() => Gesture.Pan()
    .onUpdate((e) => {
      'worklet';
      sliderPos.value = Math.max(0, Math.min(1, e.x / (containerWidth - 90)));
    })
    .onEnd(() => {
      'worklet';
      runOnJS(updateProfile)({ aura_intensity_val: sliderPos.value });
    }), [updateProfile, containerWidth, sliderPos]);

  const persistParallax = useCallback((strength) => {
    setNeuralParallaxMultiplier(strength);
  }, [setNeuralParallaxMultiplier]);

  const parallaxGesture = useMemo(() => Gesture.Pan()
    .onUpdate((e) => {
      'worklet';
      const strength = Math.max(0.1, Math.min(3.0, (e.x / (containerWidth - 90)) * 2.9 + 0.1));
      parallaxMultiplier.value = strength;
      runOnJS(setLocalParallax)(strength);
    })
    .onEnd(() => {
      'worklet';
      runOnJS(persistParallax)(parallaxMultiplier.value);
    }), [parallaxMultiplier, containerWidth, persistParallax]);

  const speedGesture = useMemo(() => Gesture.Pan()
    .onUpdate((e) => {
      'worklet';
      speedSliderPos.value = Math.max(500, Math.min(5000, (e.x / (containerWidth - 90)) * 4500 + 500));
    })
    .onEnd(() => {
      'worklet';
      runOnJS(updateProfile)({ pulse_speed_val: speedSliderPos.value });
    }), [updateProfile, containerWidth, speedSliderPos]);

  const checkIsItemLocked = useCallback((item) => {
    // Owner bypasses all locks
    if (isOwner) return false;

    // Follower-based locks
    if (item.id === 'ai_tools' && (authProfile?.follower_count || 0) < FOLLOWER_THRESHOLDS.ai_tools) return true;

    // Creator items
    if (item.id === 'studio' || item.id === 'manifest_twin') {
      return !(authProfile?.is_creator || authProfile?.creator_mode_active);
    }
    // Artist items
    if (item.id === 'artist') {
      return !(authProfile?.is_artist || authProfile?.artist_mode_active);
    }
    // Gamer items
    if (item.id === 'gamer' || item.id === 'twin_tv') {
      return !(authProfile?.is_gamer || authProfile?.gamer_mode_active);
    }
    // Blogger items
    if (item.id === 'blogger') {
      return !(authProfile?.is_blogger || authProfile?.blogger_mode_active);
    }
    // Coins shop — creator / artist / blogger (owner bypasses lock)
    if (item.id === 'coins') {
      return !showCoinsHub;
    }

    return false;
  }, [authProfile, isOwner, showCoinsHub]);

  const MENU_ITEMS = useMemo(() => {
    const userVersion = authProfile?.software_version || SOFTWARE_VERSION.version;
    const customConfig = Array.isArray(authProfile?.custom_menu_config) ? authProfile.custom_menu_config : [];
    const hubAlwaysVisible = [
      'ota_update',
      'twin_tv',
      'ai_tools',
      'twin_map',
      'creators_territory',
      'artists_territory',
      'map_crews',
      'manifest_twin',
      'studio',
    ];
    if (showCoinsHub) hubAlwaysVisible.push('coins');

    return HUB_ITEMS.filter(item => {
      if (item.isAdmin && !isOwner) return false;
      if (item.id === 'coins' && !showCoinsHub) return false;
      if (compareVersions(item.version, userVersion) > 0) return false;
      const inCustomMenu = customConfig.includes(item.id)
        || (item.id === 'coins' && customConfig.includes('twin_credit'));
      if (customConfig.length > 0 && !inCustomMenu && !hubAlwaysVisible.includes(item.id)) return false;
      return true;
    });
  }, [authProfile?.software_version, isOwner, authProfile?.custom_menu_config, showCoinsHub]);

  const handleLongPress = useCallback((item) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    if (pinnedTools.includes(item.id)) {
      setPinnedTools(prev => prev.filter(id => id !== item.id));
      Alert.alert('Unpinned', `${item.label} removed from Quick Access.`);
    } else {
      if (pinnedTools.length >= 3) {
        Alert.alert('Pin Limit Reached', 'You can only pin up to 3 tools. Unpin one to add another.');
        return;
      }
      setPinnedTools(prev => [...prev, item.id]);
      Alert.alert('Pinned', `${item.label} added to Quick Access.`);
    }
  }, [pinnedTools]);

  const handleItemPress = useCallback((item) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Enforce capability core locks dynamically
    if (checkIsItemLocked(item)) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

      if (['ai_tools'].includes(item.id)) {
        let required = FOLLOWER_THRESHOLDS[item.id] || 0;
        if ((authProfile?.follower_count || 0) < required) {
           Alert.alert('Follower Threshold Locked', `Access to ${item.label} requires ${required.toLocaleString()} followers. You currently have ${(authProfile?.follower_count || 0).toLocaleString()}.`);
           return;
        }
      }

      let roleLabel = 'specialized';
      if (item.id === 'studio') roleLabel = 'CREATOR';
      if (item.id === 'artist') roleLabel = 'ARTIST';
      if (item.id === 'gamer' || item.id === 'twin_tv') roleLabel = 'GAMER';
      if (item.id === 'blogger') roleLabel = 'BLOGGER';
      if (item.id === 'coins') roleLabel = 'CREATOR, ARTIST, or BLOGGER';

      Alert.alert(
        'Node Capability Locked',
        `Access to ${item.label} requires the ${roleLabel} capability node active on your Neural Identity Core.`
      );
      return;
    }

    if (item.id === 'manifest_twin') {
      onClose();
      const parent = navigation.getParent() || navigation;
      parent.navigate('AISelfCreator');
      return;
    }

    if (item.id === 'ai_tools') {
      onClose();
      const parent = navigation.getParent() || navigation;
      parent.navigate('AITools');
      return;
    }

    if (item.id === 'twin_tv') {
      onClose();
      const parent = navigation.getParent() || navigation;
      parent.navigate('CloudGaming');
      return;
    }
    if (item.id === 'twin_map' || item.id === 'creators_territory' || item.id === 'artists_territory') {
      onClose();
      const parent = navigation.getParent() || navigation;
      parent.navigate('TwinMap', item.params || undefined);
      return;
    }
    if (item.action === 'map_crews_soon') {
      setComingSoonType('map_crews');
      setIsComingSoonVisible(true);
      return;
    }
    if (item.id === 'artist') {
      setActiveTab('artist');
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
  }, [checkIsItemLocked, navigation, onClose, isOwnerOrDev, handleSummonTwin, canOpenTwinMap]);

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

  const getActiveNodesCount = () => {
    let count = 0;
    if (authProfile?.light_up_moments) count++;
    if (authProfile?.ray_tracing_enabled) count++;
    if (authProfile?.ui_depth_enabled) count++;
    if (authProfile?.spatial_ui_enabled) count++;
    if (authProfile?.dynamic_body_reflections) count++;
    return count;
  };

  const getSynergyStatus = () => {
    const active = getActiveNodesCount();
    if (active === 5) return { label: 'DIMENSIONAL ARCHITECT', color: '#FF3399' };
    if (authProfile?.spatial_ui_enabled && authProfile?.ui_depth_enabled) return { label: 'SPATIAL MASTER', color: '#00CCFF' };
    if (authProfile?.ray_tracing_enabled && authProfile?.dynamic_body_reflections) return { label: 'LIGHT BENDER', color: '#FFD700' };
    return null;
  };

  const activeNodesCount = getActiveNodesCount();
  const synergyStatus = getSynergyStatus();

  // Eco Mode reduces heavy BlurView computations to save battery
  const isEcoMode = authProfile?.fidelity_mode === 'performance' || authProfile?.rendering_quality === 'low';


  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent>
      <View style={[styles.overlay, isEcoMode && { backgroundColor: 'rgba(0,0,0,0.85)' }]}>
        {!isEcoMode && <BlurView intensity={100} tint="dark" style={StyleSheet.absoluteFill} />}

        <GestureDetector gesture={gesture}>
          <Animated.View style={[
            styles.hubContainer,
            { width: containerWidth, height: containerHeight },
            windowWidth > 600 && {
              borderRadius: 24,
              borderWidth: 1,
              borderColor: 'rgba(255, 255, 255, 0.08)',
            },
            animatedHubStyle
          ]}>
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

            <View style={[
              styles.innerContent,
              {
                margin: authProfile?.light_up_moments ? 2 : 0,
                borderRadius: windowWidth > 600 ? (authProfile?.light_up_moments ? 22 : 24) : 0
              }
            ]}>
              <LinearGradient
                colors={['rgba(255,255,255,0.1)', 'rgba(255,255,255,0)']}
                style={StyleSheet.absoluteFill}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              />

              {/* Dynamic Body Reflection Glare Overlay */}
              {authProfile?.dynamic_body_reflections && (
                <Animated.View style={[styles.reflectionOverlay, reflectionStyle]} pointerEvents="none">
                  <LinearGradient
                    colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
                    style={StyleSheet.absoluteFill}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                  />
                </Animated.View>
              )}

              {/* Hub Tabs */}
              {/* Hub Tabs: Scrollable Manifest */}
              <View style={[styles.tabBarContainer, windowWidth > 600 && { paddingTop: 15 }]}>
                {activeTab !== 'hub' && (
                  <TouchableOpacity
                    style={styles.backBtn}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setActiveTab('hub');
                    }}
                    hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                  >
                    <BlurView intensity={20} tint="light" style={styles.closeBlur}>
                      <Ionicons name="chevron-back" size={24} color="#fff" />
                    </BlurView>
                  </TouchableOpacity>
                )}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={[styles.tabBarScroll, activeTab !== 'hub' && { paddingLeft: 10 }]}
                >
                  {['TUTORIAL', 'HUB', 'PERF', 'GFX', 'CUSTOM', 'ARTIST', 'CONFIG'].map(tab => (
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
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {activeTutorial && (
                    <TouchableOpacity
                      style={[styles.closeBtn, styles.infoBtnGlow, { shadowColor: infoAccentColor }]}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setShowTutorialModal(true);
                      }}
                      hitSlop={{ top: 20, bottom: 20, left: 10, right: 10 }}
                    >
                      <BlurView intensity={20} tint="light" style={styles.closeBlur}>
                        <Ionicons name="information-circle-outline" size={24} color={infoAccentColor} />
                      </BlurView>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity style={styles.closeBtn} onPress={onClose} hitSlop={{ top: 20, bottom: 20, left: 10, right: 20 }}>
                    <BlurView intensity={20} tint="light" style={styles.closeBlur}>
                      <Ionicons name="close" size={24} color="#fff" />
                    </BlurView>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.sentientBar}>
                <MaterialCommunityIcons name="pulse" size={14} color={vibe.primary} />
                <Text style={styles.sentientText}>
                  {activeTab === 'tutorial' ? 'NEURAL ONBOARDING SEQUENCE' :
                    activeTab === 'hub' ? 'NEURAL SYSTEMS SYNCHRONIZED' :
                    activeTab === 'perf' ? 'AUDITING DIMENSIONAL FRAME PACING' :
                      activeTab === 'gfx' ? 'RENDERING SPATIAL UI NODES' :
                        activeTab === 'custom' ? 'MANIFESTING PERSONAL AURA' :
                          activeTab === 'artist' ? 'ACOUSTIC MUSIC DISTRIBUTION FORGE' :
                            activeTab === 'owner' ? 'MASTER ARCHITECT OVERRIDE' : 'CONFIGURING REGISTRY GATEWAYS'}
                </Text>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.content}
                overScrollMode="never"
              >
                {activeTab === 'tutorial' && (
                  <View style={styles.onboardingContainer}>
                    <Text style={styles.onboardingTitle}>COMMAND CORE</Text>
                    <Text style={styles.onboardingSubtitle}>NEURAL ONBOARDING SEQUENCE</Text>
                    <Text style={styles.onboardingSwipeHint}>Swipe to explore each command tab</Text>

                    <FlatList
                      ref={onboardingListRef}
                      data={onboardingSlides}
                      horizontal
                      nestedScrollEnabled
                      showsHorizontalScrollIndicator={false}
                      keyExtractor={(item) => item.tabId}
                      style={{ flexGrow: 0, height: 420 }}
                      snapToInterval={onboardingSlideWidth}
                      decelerationRate="fast"
                      getItemLayout={(_, index) => ({
                        length: onboardingSlideWidth,
                        offset: onboardingSlideWidth * index,
                        index,
                      })}
                      onMomentumScrollEnd={(e) => {
                        const idx = Math.round(e.nativeEvent.contentOffset.x / onboardingSlideWidth);
                        setOnboardingPageIndex(Math.min(idx, onboardingSlides.length - 1));
                      }}
                      onScrollToIndexFailed={() => {}}
                      renderItem={({ item }) => (
                        <View style={{ width: onboardingSlideWidth, height: 400 }}>
                          <LinearGradient
                            colors={item.colors}
                            style={[styles.onboardingSlideCard, { borderColor: item.borderColor }]}
                          >
                            <TutorialSlide tutorial={item} compact />
                          </LinearGradient>
                        </View>
                      )}
                    />

                    <View style={styles.onboardingDots}>
                      {onboardingSlides.map((slide, i) => (
                        <View
                          key={slide.tabId}
                          style={[
                            styles.onboardingDot,
                            i === onboardingPageIndex && {
                              backgroundColor: slide.iconColor,
                              width: 18,
                            },
                          ]}
                        />
                      ))}
                    </View>

                    <View style={styles.onboardingActions}>
                      {onboardingPageIndex < onboardingSlides.length - 1 ? (
                        <>
                          <TouchableOpacity
                            onPress={handleAcknowledgeTutorial}
                            style={styles.onboardingSkipBtn}
                          >
                            <Text style={styles.onboardingSkipText}>SKIP</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => {
                              Haptics.selectionAsync();
                              const next = Math.min(onboardingPageIndex + 1, onboardingSlides.length - 1);
                              setOnboardingPageIndex(next);
                              onboardingListRef.current?.scrollToIndex({ index: next, animated: true });
                            }}
                            style={{ flex: 1, borderRadius: 25, overflow: 'hidden' }}
                          >
                            <LinearGradient
                              colors={[
                                onboardingSlides[onboardingPageIndex]?.iconColor ?? '#00CCFF',
                                onboardingSlides[onboardingPageIndex + 1]?.iconColor ?? '#7B2FFF',
                              ]}
                              start={{ x: 0, y: 0 }}
                              end={{ x: 1, y: 0 }}
                              style={{ paddingVertical: 16, alignItems: 'center' }}
                            >
                              <Text style={styles.onboardingNextText}>NEXT</Text>
                            </LinearGradient>
                          </TouchableOpacity>
                        </>
                      ) : (
                        <TouchableOpacity onPress={handleAcknowledgeTutorial} style={{ flex: 1, borderRadius: 25, overflow: 'hidden' }}>
                          <LinearGradient colors={['#00CCFF', '#7B2FFF', '#FF3399']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ paddingVertical: 18, alignItems: 'center' }}>
                            <Text style={{ color: '#fff', fontWeight: '900', fontSize: 16, letterSpacing: 2 }}>INITIALIZE CORE</Text>
                          </LinearGradient>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                )}

                {activeTab === 'hub' && (
                  <Animated.View entering={FadeIn}>
                    {/* ─── LIVE DASHBOARD HUD ─── */}
                    <View style={styles.hudContainer}>
                      <BlurView intensity={isEcoMode ? 0 : 20} tint="light" style={styles.hudBlur}>
                        <View style={styles.hudHeaderRow}>
                          <View style={styles.hudProfileLeft}>
                            <Image source={{ uri: authProfile?.avatar_url || 'https://via.placeholder.com/150' }} style={styles.hudAvatar} />
                            <View style={styles.hudProfileText}>
                              <Text style={styles.hudUsername}>{authProfile?.username?.toUpperCase() || 'NEURAL_NODE'}</Text>
                              <Text style={styles.hudBio}>{authProfile?.bio || 'MANIFESTING TWIN WORLD...'}</Text>
                            </View>
                          </View>
                          <MaterialCommunityIcons name="shield-check" size={24} color={vibe.primary} />
                        </View>
                        
                        <View style={styles.hudStatsGrid}>
                          <View style={styles.hudStatBox}>
                            <Text style={styles.hudStatLabel}>FOLLOWERS</Text>
                            <Text style={styles.hudStatValue}>{(authProfile?.follower_count || 0).toLocaleString()}</Text>
                          </View>
                          {showCoinsHub && (
                            <View style={[styles.hudStatBox, { borderLeftWidth: 1, borderRightWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }]}>
                              <Text style={styles.hudStatLabel}>TWIN COINS</Text>
                              <Text style={[styles.hudStatValue, { color: '#FF3399' }]}>{coins.toLocaleString()}</Text>
                            </View>
                          )}
                          <View style={styles.hudStatBox}>
                            <Text style={styles.hudStatLabel}>EARNINGS</Text>
                            <Text style={[styles.hudStatValue, { color: '#10B981' }]}>${earnings.toFixed(2)}</Text>
                          </View>
                        </View>
                      </BlurView>
                    </View>

                    {/* ─── QUICK ACCESS (PINNED TOOLS) ─── */}
                    {pinnedTools.length > 0 && (
                      <View style={styles.pinnedSection}>
                        <Text style={styles.sectionTitle}>QUICK ACCESS</Text>
                        <View style={styles.pinnedRow}>
                          {pinnedTools.map(pinId => {
                            const item = MENU_ITEMS.find(m => m.id === pinId);
                            if (!item) return null;
                            return (
                              <TouchableOpacity
                                key={`pin-${item.id}`}
                                activeOpacity={0.8}
                                onLongPress={() => handleLongPress(item)}
                                onPress={() => handleItemPress(item)}
                                style={styles.pinnedCard}
                              >
                                <BlurView intensity={isEcoMode ? 0 : 25} tint="light" style={[styles.pinnedBlur, { borderColor: item.color + '44' }]}>
                                  <MaterialCommunityIcons name={item.icon} size={28} color={item.color} style={{ marginBottom: 8 }} />
                                  <Text style={styles.pinnedLabel}>{item.label}</Text>
                                </BlurView>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                    )}

                    {/* ─── MAIN NEURAL GRID ─── */}
                    <Text style={[styles.sectionTitle, { marginTop: 20 }]}>ALL PROTOCOLS</Text>
                    <View style={styles.grid}>
                      {MENU_ITEMS.filter(m => !pinnedTools.includes(m.id)).map(item => {
                        const columnCount = containerWidth > 800 ? 4 : containerWidth > 500 ? 3 : 2;
                        const itemWidth = (containerWidth - 70 - (columnCount - 1) * 15) / columnCount;
                        const isLocked = checkIsItemLocked(item);
                        const isTwinMapSoon = item.id === 'map_crews';
                        return (
                          <TouchableOpacity
                            key={item.id}
                            style={[styles.gridItem, { width: itemWidth }]}
                            onLongPress={() => handleLongPress(item)}
                            onPress={() => handleItemPress(item)}
                            activeOpacity={0.7}
                          >
                            <BlurView intensity={isEcoMode ? 0 : 15} tint="light" style={[styles.gridBlur, { borderColor: isLocked ? 'rgba(255,255,255,0.05)' : item.color + '33' }]}>
                              <View style={[styles.iconContainer, { backgroundColor: isLocked ? 'rgba(255,255,255,0.02)' : item.color + '15' }]}>
                                <MaterialCommunityIcons name={item.icon} size={28} color={isLocked ? 'rgba(255,255,255,0.2)' : item.color} />
                                {isLocked && (
                                  <View style={styles.gridLockBadge}>
                                    <Ionicons name="lock-closed" size={10} color="#fff" />
                                  </View>
                                )}
                                {isTwinMapSoon && (
                                  <View style={[styles.gridLockBadge, styles.gridSoonBadge]}>
                                    <Text style={styles.gridSoonText}>SOON</Text>
                                  </View>
                                )}
                              </View>
                              <Text style={[styles.itemLabel, isLocked && { color: 'rgba(255,255,255,0.2)' }]}>{item.label}</Text>
                            </BlurView>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </Animated.View>
                )}

                {activeTab === 'perf' && (
                  <Animated.View entering={FadeIn}>
                    <Text style={styles.sectionTitle}>{i18n.t('neural_performance')}</Text>

                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>{i18n.t('refresh_rate')}</Text>
                      <View style={styles.pillRow}>
                        {[
                          { label: '30 FPS', val: 30, tag: 'ECO', accent: '#10B981' },
                          { label: '60 FPS', val: 60, tag: null, accent: null },
                          { label: '120 FPS', val: 120, tag: 'ULTRA', accent: '#FF3399' },
                        ].map(({ label, val, tag, accent }) => {
                          const isActive = authProfile?.fps_limit === val;
                          return (
                            <TouchableOpacity
                              key={label}
                              activeOpacity={0.7}
                              style={[
                                styles.pill,
                                isActive && { backgroundColor: vibe.primary },
                                accent && !isActive && { borderColor: accent, borderWidth: 1 },
                              ]}
                              onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                                console.log(`[CommandCenter] Manifesting Refresh Rate: ${val} FPS`);
                                updateProfile({ fps_limit: val });
                              }}
                            >
                              <Text style={[styles.pillText, accent && { color: isActive ? '#fff' : accent }, tag && { fontSize: 9 }]}>
                                {label}{tag ? ` ${tag}` : ''}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>{i18n.t('frame_lock_range')}</Text>
                      <View style={styles.lockInfo}>
                        <MaterialCommunityIcons name="lock-check" size={20} color="#00FFCC" />
                        <Text style={styles.lockText}>
                          {renderingService.getFrameLockRange(parseFloat(hardwareManifest.ram)).status}
                          ({renderingService.getFrameLockRange(parseFloat(hardwareManifest.ram)).min} - {renderingService.getFrameLockRange(parseFloat(hardwareManifest.ram)).max} FPS)
                        </Text>
                      </View>
                    </View>

                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>{i18n.t('neural_efficiency_score')}</Text>
                      <View style={styles.efficiencyContainer}>
                        <LinearGradient
                          colors={['rgba(0, 255, 204, 0.13)', 'rgba(0, 255, 204, 0)']}
                          style={styles.efficiencyBlur}
                        >
                          <Animated.Text style={styles.efficiencyValue}>
                            {(() => {
                              const ram = parseFloat(hardwareManifest.ram) || 0;
                              const lock = renderingService.getFrameLockRange(ram);
                              const base = 80;
                              const fpsLimit = authProfile?.fps_limit ?? 60;
                              const fpsBonus = fpsLimit === 30 ? 12 : fpsLimit === 120 ? 5 : 2;
                              const fidelityBonus = authProfile?.fidelity_mode === 'performance' ? 10 : 5;
                              const lockBonus = lock.status.includes('LOCKED') ? 4 : 0;
                              return Math.min(99.9, base + fpsBonus + fidelityBonus + lockBonus);
                            })()}%
                          </Animated.Text>
                          <Text style={styles.efficiencyLabel}>{i18n.t('stable_manifestation_locked')}</Text>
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
                      <Text style={styles.auditBtnText}>{i18n.t('initiate_neural_audit')}</Text>
                    </TouchableOpacity>

                    <View style={styles.hardwareSummary}>
                      <Text style={styles.hardwareLabel}>{i18n.t('hardware_manifest')}</Text>
                      <View style={styles.manifestRow}>
                        <Text style={styles.manifestText}>{i18n.t('engine_spectral_v2_0')}</Text>
                        <Text style={styles.manifestText}>CORE: {hardwareManifest.os}</Text>
                        <Text style={styles.manifestText}>MEMORY: {hardwareManifest.ram}</Text>
                      </View>
                    </View>
                  </Animated.View>
                )}

                {activeTab === 'gfx' && (
                  <Animated.View entering={FadeIn}>
                    <Text style={styles.sectionTitle}>{i18n.t('dimensional_gfx')}</Text>

                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>{i18n.t('rendering_quality')}</Text>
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
                      <Text style={styles.settingLabel}>{i18n.t('fidelity_mode')}</Text>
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
                      <Text style={styles.settingLabel}>{i18n.t('active_visual_nodes')}</Text>

                      {/* 1. Live Mini-Preview Hologram */}
                      <View style={styles.hologramContainer}>
                        <BlurView 
                          intensity={activeNodesCount > 0 ? 30 : 10} 
                          tint="light" 
                          style={[
                            styles.hologramCore, 
                            authProfile?.light_up_moments && { backgroundColor: 'rgba(0,204,255,0.3)', shadowColor: '#00CCFF', shadowOpacity: 0.8, shadowRadius: 20 },
                            authProfile?.ray_tracing_enabled && { borderColor: '#fff', borderWidth: 2 },
                            authProfile?.ui_depth_enabled && { transform: [{ scale: 1.1 }] }
                          ]}
                        >
                          <MaterialCommunityIcons name="molecule" size={32} color={activeNodesCount > 0 ? '#fff' : 'rgba(255,255,255,0.2)'} />
                        </BlurView>
                      </View>

                      {/* 2. Core Temperature (Neural Overload) Meter */}
                      <View style={styles.overloadContainer}>
                        <View style={styles.overloadHeader}>
                          <Text style={styles.overloadLabel}>CORE LOAD</Text>
                          <Text style={[styles.overloadStatus, { color: activeNodesCount >= 5 ? '#FF3333' : activeNodesCount >= 3 ? '#FFD700' : '#10B981' }]}>
                            {activeNodesCount >= 5 ? 'NEURAL OVERLOAD' : activeNodesCount >= 3 ? 'HIGH LOAD' : 'NOMINAL DRAW'}
                          </Text>
                        </View>
                        <View style={styles.overloadBarBg}>
                          <Animated.View style={[styles.overloadBarFill, { 
                            width: `${(activeNodesCount / 5) * 100}%`,
                            backgroundColor: activeNodesCount >= 5 ? '#FF3333' : activeNodesCount >= 3 ? '#FFD700' : '#10B981'
                          }]} />
                        </View>
                      </View>

                      {/* 3. Node-Graph UI (The Circuit Board) */}
                      <View style={styles.circuitBoard}>
                        <View style={styles.circuitRow}>
                          <TouchableOpacity
                            style={[styles.circuitNode, authProfile?.light_up_moments && styles.circuitNodeActive]}
                            onPress={() => {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                              updateProfile({ light_up_moments: !authProfile?.light_up_moments });
                            }}
                          >
                            <MaterialCommunityIcons name="lightning-bolt" size={16} color={authProfile?.light_up_moments ? vibe.primary : '#666'} />
                            <Text style={[styles.circuitText, { color: authProfile?.light_up_moments ? '#fff' : '#666' }]}>{i18n.t('light_up_v2_0')}</Text>
                          </TouchableOpacity>

                          <View style={[styles.circuitLine, authProfile?.light_up_moments && styles.circuitLineActive]} />

                          <TouchableOpacity
                            style={[styles.circuitNode, authProfile?.ray_tracing_enabled && styles.circuitNodeActive]}
                            onPress={() => {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                              updateProfile({ ray_tracing_enabled: !authProfile?.ray_tracing_enabled });
                            }}
                          >
                            <MaterialCommunityIcons name="ray-start-arrow" size={16} color={authProfile?.ray_tracing_enabled ? vibe.primary : '#666'} />
                            <Text style={[styles.circuitText, { color: authProfile?.ray_tracing_enabled ? '#fff' : '#666' }]}>{i18n.t('ray_tracing_v2')}</Text>
                          </TouchableOpacity>
                        </View>

                        <View style={styles.circuitRow}>
                          <TouchableOpacity
                            style={[styles.circuitNode, authProfile?.ui_depth_enabled && styles.circuitNodeActive]}
                            onPress={() => {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                              updateProfile({ ui_depth_enabled: !authProfile?.ui_depth_enabled });
                            }}
                          >
                            <MaterialCommunityIcons name="cube-outline" size={16} color={authProfile?.ui_depth_enabled ? vibe.primary : '#666'} />
                            <Text style={[styles.circuitText, { color: authProfile?.ui_depth_enabled ? '#fff' : '#666' }]}>{i18n.t('3d_depth')}</Text>
                          </TouchableOpacity>

                          <View style={[styles.circuitLine, authProfile?.ui_depth_enabled && styles.circuitLineActive]} />
                          
                          <TouchableOpacity
                            style={[styles.circuitNode, authProfile?.spatial_ui_enabled && styles.circuitNodeActive]}
                            onPress={() => {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                              updateProfile({ spatial_ui_enabled: !authProfile?.spatial_ui_enabled });
                            }}
                          >
                            <MaterialCommunityIcons name="cube-scan" size={16} color={authProfile?.spatial_ui_enabled ? vibe.primary : '#666'} />
                            <Text style={[styles.circuitText, { color: authProfile?.spatial_ui_enabled ? '#fff' : '#666' }]}>{i18n.t('spatial_ui')}</Text>
                          </TouchableOpacity>
                        </View>

                        <View style={styles.circuitRowCentered}>
                          <TouchableOpacity
                            style={[styles.circuitNode, authProfile?.dynamic_body_reflections && styles.circuitNodeActive]}
                            onPress={() => {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                              updateProfile({ dynamic_body_reflections: !authProfile?.dynamic_body_reflections });
                            }}
                          >
                            <MaterialCommunityIcons name="reflect-horizontal" size={16} color={authProfile?.dynamic_body_reflections ? vibe.primary : '#666'} />
                            <Text style={[styles.circuitText, { color: authProfile?.dynamic_body_reflections ? '#fff' : '#666' }]}>{i18n.t('body_reflections')}</Text>
                          </TouchableOpacity>
                        </View>
                      </View>

                      {/* 4. Node Synergy Combos */}
                      {synergyStatus && (
                        <View style={styles.synergyContainer}>
                          <MaterialCommunityIcons name="flare" size={16} color={synergyStatus.color} />
                          <Text style={[styles.synergyText, { color: synergyStatus.color }]}>
                            SYNERGY: {synergyStatus.label}
                          </Text>
                        </View>
                      )}
                    </View>

                    {authProfile?.spatial_ui_enabled !== false && (
                      <View style={[styles.settingGroup, { marginTop: 15 }]}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                          <Text style={styles.settingLabel}>{i18n.t('3d_ui_parallax_strength_l_to_r')}</Text>
                          <Text style={[styles.settingLabel, { color: authProfile?.vibe_color || vibe.primary }]}>
                            {localParallax.toFixed(1)}x
                          </Text>
                        </View>
                        
                        <GestureDetector gesture={parallaxGesture}>
                          <Animated.View style={styles.sliderTrack}>
                            <Animated.View style={[styles.sliderFill, parallaxFillStyle]} />
                            <Animated.View style={[styles.sliderThumb, parallaxThumbStyle]} />
                          </Animated.View>
                        </GestureDetector>
                        
                        <Text style={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: 9, fontFamily: 'Inter-Medium', marginTop: 4, lineHeight: 12 }}>{i18n.t('calibrate_the_horizontal_left_to_right_k')}</Text>
                      </View>
                    )}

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
                        <Text style={styles.advancedBtnText}>{i18n.t('open_advanced_neural_hub')}</Text>
                      </LinearGradient>
                    </TouchableOpacity>
                  </Animated.View>
                )}

                {activeTab === 'custom' && (
                  <Animated.View entering={FadeIn}>
                    <Text style={styles.sectionTitle}>{i18n.t('neural_aura_customization')}</Text>
                    {/* Live Aura Ring Preview */}
                    <View style={styles.auraRingPreviewContainer}>
                      <Animated.View style={[styles.auraRingCore, auraRingPreviewStyle]}>
                        <LinearGradient
                          colors={[authProfile?.vibe_color || '#FF3399', authProfile?.secondary_vibe_color || '#00CCFF']}
                          style={StyleSheet.absoluteFill}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                        />
                      </Animated.View>
                      
                      {authProfile?.aura_particles_enabled && (
                        <View style={styles.particlesOverlay} pointerEvents="none">
                           <MaterialCommunityIcons name="star-four-points" size={10} color={authProfile?.vibe_color || '#fff'} style={{ position: 'absolute', top: 10, left: 20, opacity: 0.6 }} />
                           <MaterialCommunityIcons name="star-four-points" size={14} color={authProfile?.secondary_vibe_color || '#00CCFF'} style={{ position: 'absolute', bottom: 20, right: 30, opacity: 0.8 }} />
                           <MaterialCommunityIcons name="star-four-points" size={8} color="#fff" style={{ position: 'absolute', top: 40, right: 10, opacity: 0.4 }} />
                        </View>
                      )}
                    </View>

                    <Text style={styles.settingLabel}>PRIMARY CORE</Text>
                    <View style={styles.vibeRow}>
                      {renderingService.getVibePalette().map(color => (
                        <TouchableOpacity
                          key={`primary-${color.id}`}
                          style={[styles.vibePill, { borderColor: color.hex }, authProfile?.vibe_color === color.hex && { backgroundColor: color.hex + '33' }]}
                          onPress={() => updateProfile({ vibe_color: color.hex })}
                        >
                          <View style={[styles.vibeDot, { backgroundColor: color.hex }]} />
                          <Text style={[styles.vibeLabel, { color: color.hex }]}>{color.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <Text style={[styles.settingLabel, { marginTop: 15 }]}>SECONDARY CORE</Text>
                    <View style={styles.vibeRow}>
                      {renderingService.getVibePalette().map(color => (
                        <TouchableOpacity
                          key={`secondary-${color.id}`}
                          style={[styles.vibePill, { borderColor: color.hex }, authProfile?.secondary_vibe_color === color.hex && { backgroundColor: color.hex + '33' }]}
                          onPress={() => updateProfile({ secondary_vibe_color: color.hex })}
                        >
                          <View style={[styles.vibeDot, { backgroundColor: color.hex }]} />
                          <Text style={[styles.vibeLabel, { color: color.hex }]}>{color.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <View style={[styles.settingGroup, { marginTop: 30 }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
                        <Text style={styles.settingLabel}>{i18n.t('glow_intensity')}</Text>
                        <Text style={[styles.settingLabel, { color: vibe.primary }]}>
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
                      <Text style={styles.settingLabel}>AURA EFFECTS</Text>
                      <View style={styles.circuitRow}>
                        <TouchableOpacity
                          style={[styles.circuitNode, authProfile?.aura_particles_enabled && styles.circuitNodeActive]}
                          onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            updateProfile({ aura_particles_enabled: !authProfile?.aura_particles_enabled });
                          }}
                        >
                          <MaterialCommunityIcons name="creation" size={16} color={authProfile?.aura_particles_enabled ? vibe.primary : '#666'} />
                          <Text style={[styles.circuitText, { color: authProfile?.aura_particles_enabled ? '#fff' : '#666' }]}>AURA DUST</Text>
                        </TouchableOpacity>

                        <View style={[styles.circuitLine, (authProfile?.aura_particles_enabled || authProfile?.audio_reactive_aura) && styles.circuitLineActive]} />

                        <TouchableOpacity
                          style={[styles.circuitNode, authProfile?.audio_reactive_aura && styles.circuitNodeActive]}
                          onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            updateProfile({ audio_reactive_aura: !authProfile?.audio_reactive_aura });
                          }}
                        >
                          <MaterialCommunityIcons name="waveform" size={16} color={authProfile?.audio_reactive_aura ? vibe.primary : '#666'} />
                          <Text style={[styles.circuitText, { color: authProfile?.audio_reactive_aura ? '#fff' : '#666' }]}>AUDIO REACTIVE</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={[styles.settingGroup, { marginTop: 10 }]}>
                      <Text style={styles.settingLabel}>{i18n.t('neural_presets')}</Text>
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
                                secondary_vibe_color: preset.colors[1],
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
                      <Text style={styles.settingLabel}>{i18n.t('astronomical_theme_controller')}</Text>
                      <View style={styles.pillRow}>
                        {[
                          { id: 'astro', label: '🌓 AUTO SYNC', icon: 'weather-sunset' },
                          { id: 'light', label: '☀️ SOLAR DAY', icon: 'weather-sunny' },
                          { id: 'dark', label: '🌙 MIDNIGHT', icon: 'weather-night' }
                        ].map(mode => {
                          const isSelected = mode.id === 'astro' 
                            ? themeSyncMode === 'astro' 
                            : (themeSyncMode === 'manual' && theme === mode.id);
                          return (
                            <TouchableOpacity
                              key={mode.id}
                              style={[styles.pill, isSelected && { backgroundColor: vibe.primary }]}
                              onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                if (mode.id === 'astro') {
                                  setThemeSyncMode('astro');
                                  const hour = new Date().getHours();
                                  setTheme((hour >= 6 && hour < 18) ? 'light' : 'dark');
                                } else {
                                  setThemeSyncMode('manual');
                                  setTheme(mode.id);
                                }
                              }}
                            >
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                <MaterialCommunityIcons name={mode.icon} size={14} color={isSelected ? '#fff' : vibe.primary} />
                                <Text style={[styles.pillText, isSelected && { color: '#fff' }]}>{mode.label}</Text>
                              </View>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      
                      <View style={styles.eclipseContainer}>
                        <BlurView intensity={20} tint="light" style={styles.eclipseBlur}>
                          <MaterialCommunityIcons 
                            name={isDark ? "weather-night" : "weather-sunny"} 
                            size={32} 
                            color={isDark ? "#A855F7" : "#F59E0B"} 
                            style={styles.eclipseIcon} 
                          />
                          <View style={styles.eclipseTextContainer}>
                            <Text style={styles.eclipseStatusText}>
                              {themeSyncMode === 'astro' ? 'ASTRONOMICAL CALIBRATION ACTIVE' : 'MANUAL OVERRIDE LOCKED'}
                            </Text>
                            <Text style={styles.eclipseDetailsText}>
                              {themeSyncMode === 'astro' 
                                ? `Current Local Shift: ${new Date().getHours() >= 6 && new Date().getHours() < 18 ? 'Solar Daylight' : 'Quantum Midnight'}` 
                                : `Active Theme: ${theme === 'dark' ? 'MIDNIGHT CORES' : 'SOLAR CORES'}`
                              }
                            </Text>
                          </View>
                        </BlurView>
                      </View>
                    </View>

                    <View style={[styles.settingGroup, { marginTop: 20 }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
                        <Text style={styles.settingLabel}>{i18n.t('pulse_speed')}</Text>
                        <Text style={[styles.settingLabel, { color: vibe.primary }]}>{i18n.t('master_rhythm')}</Text>
                      </View>

                      <GestureDetector
                        gesture={speedGesture}
                      >
                        <Animated.View style={styles.sliderTrack}>
                          <Animated.View style={[styles.sliderFill, speedFillStyle]} />
                          <Animated.View style={[styles.sliderThumb, speedThumbStyle]} />
                        </Animated.View>
                      </GestureDetector>
                    </View>

                    <View style={[styles.settingGroup, { marginTop: 25 }]}>
                      <Text style={styles.settingLabel}>{i18n.t('tactile_resonance_waveform')}</Text>
                      <View style={styles.pillRow}>
                        {[
                          { id: 'none', label: '📳 OFF', icon: 'vibrate-off' },
                          { id: 'heartbeat', label: '🌌 HEARTBEAT', icon: 'heart-pulse' },
                          { id: 'flare', label: '⚡ FLARE', icon: 'flash' },
                          { id: 'drift', label: '🌊 DRIFT', icon: 'sine-wave' }
                        ].map(pat => {
                          const isSelected = hapticPattern === pat.id;
                          return (
                            <TouchableOpacity
                              key={pat.id}
                              style={[styles.pill, isSelected && { backgroundColor: vibe.primary }]}
                              onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                setHapticPattern(pat.id);
                              }}
                            >
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                <MaterialCommunityIcons name={pat.icon} size={14} color={isSelected ? '#fff' : vibe.primary} />
                                <Text style={[styles.pillText, isSelected && { color: '#fff' }]}>{pat.label}</Text>
                              </View>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    <View style={[styles.settingGroup, { marginTop: 20 }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <MaterialCommunityIcons name="microphone-variant" size={16} color={vibe.primary} />
                          <Text style={styles.settingLabel}>{i18n.t('acoustic_vibe_sync')}</Text>
                        </View>
                        <TouchableOpacity
                          style={[styles.toggleTrack, { backgroundColor: acousticSyncEnabled ? vibe.primary : 'rgba(255,255,255,0.1)' }]}
                          onPress={() => {
                            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                            setAcousticSyncEnabled(!acousticSyncEnabled);
                          }}
                        >
                          <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: acousticSyncEnabled ? 20 : 0 }] }]} />
                        </TouchableOpacity>
                      </View>
                      <Text style={{ color: 'rgba(255, 255, 255, 0.4)', fontSize: 8, fontFamily: 'Inter-Medium', marginTop: 6, lineHeight: 12 }}>
                        {acousticSyncEnabled 
                          ? 'VIBE CALIBRATION SENSORS ACTIVE: Aura rate synchronizing with ElevenLabs speaker streams and dynamic media decibels!' 
                          : 'Acoustic syncing deactivated. Defaulting to static slider controls.'
                        }
                      </Text>
                    </View>
                  </Animated.View>
                )}

                {activeTab === 'artist' && (
                  <Animated.View entering={FadeIn}>
                    <Text style={[styles.sectionTitle, { color: '#FF5F1F' }]}>{i18n.t('artist_portal')}</Text>
                    
                    {/* Glassmorphic Brand Banner */}
                    <View style={[styles.settingGroup, { borderColor: 'rgba(255, 95, 31, 0.3)', backgroundColor: 'rgba(255, 95, 31, 0.05)' }]}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <BlurView intensity={30} tint="light" style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 95, 31, 0.1)' }}>
                          <MaterialCommunityIcons name="music-clef-treble" size={24} color="#FF5F1F" />
                        </BlurView>
                        <View>
                          <Text style={{ color: '#fff', fontSize: 13, fontWeight: 'bold', fontFamily: 'Outfit-Bold', letterSpacing: 0.5 }}>{i18n.t('acoustic_distribution_active')}</Text>
                          <Text style={{ color: 'rgba(255, 255, 255, 0.6)', fontSize: 10, fontFamily: 'Inter-Medium', marginTop: 1 }}>{i18n.t('ethereal_coral_tangerine_v1_0')}</Text>
                        </View>
                      </View>
                    </View>

                    {/* Stats Matrix Grid */}
                    <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
                      <View style={{ flex: 1, backgroundColor: 'rgba(255, 255, 255, 0.03)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.05)', borderRadius: 12, padding: 12, alignItems: 'center' }}>
                        <MaterialCommunityIcons name="play-circle-outline" size={20} color="#FF5F1F" style={{ marginBottom: 4 }} />
                        <Text style={{ color: '#fff', fontSize: 16, fontWeight: 'bold', fontFamily: 'Outfit-Bold' }}>
                          {artistStats.totalStreams > 1000 ? `${(artistStats.totalStreams / 1000).toFixed(1)}K` : artistStats.totalStreams}
                        </Text>
                        <Text style={{ color: 'rgba(255, 255, 255, 0.5)', fontSize: 8, fontFamily: 'Inter-Medium' }}>{i18n.t('global_streams')}</Text>
                      </View>
                      <View style={{ flex: 1, backgroundColor: 'rgba(255, 255, 255, 0.03)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.05)', borderRadius: 12, padding: 12, alignItems: 'center' }}>
                        <MaterialCommunityIcons name="currency-usd" size={20} color="#FF5F1F" style={{ marginBottom: 4 }} />
                        <Text style={{ color: '#fff', fontSize: 16, fontWeight: 'bold', fontFamily: 'Outfit-Bold' }}>
                          {artistStats.totalEarned.toLocaleString()}
                        </Text>
                        <Text style={{ color: 'rgba(255, 255, 255, 0.5)', fontSize: 8, fontFamily: 'Inter-Medium' }}>{i18n.t('earned_tc')}</Text>
                      </View>
                      <View style={{ flex: 1, backgroundColor: 'rgba(255, 255, 255, 0.03)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.05)', borderRadius: 12, padding: 12, alignItems: 'center' }}>
                        <MaterialCommunityIcons name="music-box-multiple-outline" size={20} color="#FF5F1F" style={{ marginBottom: 4 }} />
                        <Text style={{ color: '#fff', fontSize: 16, fontWeight: 'bold', fontFamily: 'Outfit-Bold' }}>
                          {artistStats.activeCount} / {artistTracks.length}
                        </Text>
                        <Text style={{ color: 'rgba(255, 255, 255, 0.5)', fontSize: 8, fontFamily: 'Inter-Medium' }}>{i18n.t('active_sounds')}</Text>
                      </View>
                    </View>

                    {/* Active Uploads / Submissions */}
                    <Text style={[styles.settingLabel, { color: '#FF5F1F', marginBottom: 10 }]}>{i18n.t('active_releases')}</Text>
                    {artistTracks.length === 0 ? (
                      <Text style={[styles.presetLabel, { color: '#666', fontStyle: 'italic', marginBottom: 20 }]}>{i18n.t('no_songs_distributed_yet_tap_the_button_')}</Text>
                    ) : (
                      <View style={{ gap: 10, marginBottom: 20 }}>
                        {artistTracks.map((item) => (
                          <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'rgba(255, 255, 255, 0.03)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.05)', borderRadius: 12, padding: 12 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                              <BlurView intensity={20} tint="light" style={{ width: 32, height: 32, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.05)' }}>
                                <MaterialCommunityIcons name="music" size={16} color="#FF5F1F" />
                              </BlurView>
                              <View>
                                <Text style={{ color: '#fff', fontSize: 12, fontWeight: 'bold', fontFamily: 'Outfit-Bold' }}>{item.title}</Text>
                                <Text style={{ color: 'rgba(255, 255, 255, 0.5)', fontSize: 9, fontFamily: 'Inter-Medium' }}>BPM: {item.bpm || 'N/A'} • {item.total_streams || 0} Streams</Text>
                              </View>
                            </View>
                            <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: item.status === 'APPROVED' ? 'rgba(52, 199, 89, 0.15)' : item.status === 'PENDING_REVIEW' ? 'rgba(255, 149, 0, 0.15)' : 'rgba(255, 59, 48, 0.15)' }}>
                              <Text style={{ color: item.status === 'APPROVED' ? '#34C759' : item.status === 'PENDING_REVIEW' ? '#FF9500' : '#FF3B30', fontSize: 8, fontWeight: 'bold', fontFamily: 'Outfit-Bold' }}>{item.status}</Text>
                            </View>
                          </View>
                        ))}
                      </View>
                    )}

                    {/* Launch Portal / Upload Action */}
                    <TouchableOpacity
                      style={[styles.auditBtn, { borderColor: '#FF5F1F', backgroundColor: 'rgba(255, 95, 31, 0.15)', marginTop: 10 }]}
                      onPress={() => {
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                        onClose();
                        const parent = navigation.getParent() || navigation;
                        parent.navigate('ArtistPortal');
                      }}
                    >
                      <View style={[styles.auditPulse, { backgroundColor: '#FF5F1F' }]}>
                        <MaterialCommunityIcons name="cloud-upload" size={18} color="#fff" />
                      </View>
                      <Text style={[styles.auditBtnText, { color: '#fff' }]}>{i18n.t('launch_music_uploader')}</Text>
                    </TouchableOpacity>
                  </Animated.View>
                )}

                {activeTab === 'config' && (
                  <Animated.View entering={FadeIn}>
                    <View style={[styles.settingGroup, { marginBottom: 24 }]}>
                      <Text style={styles.sectionTitle}>AI TWIN PIPELINE</Text>
                      <Text style={[styles.presetLabel, { color: vibe.primary, marginBottom: 12, alignSelf: 'flex-start' }]}>
                        {activeAiSelf
                          ? `${(activeAiSelf.name || 'TWIN').toUpperCase()} · ${(activeAiSelf.status || 'pending').toUpperCase()}${activeAiSelf.training_progress != null ? ` · ${activeAiSelf.training_progress}%` : ''}`
                          : 'No twin manifested yet — open MANIFEST with training photos.'}
                      </Text>
                      {activeAiSelf ? (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                          {[
                            { label: 'HEYGEN', ok: !!(activeAiSelf.config?.heygen_look_id || activeAiSelf.config?.avatar_id) },
                            { label: 'RUNWAY', ok: !!(activeAiSelf.config?.runway_preview_url || activeAiSelf.config?.runway_task_id) },
                            { label: 'SORA', ok: !!activeAiSelf.config?.sora_preview_url },
                            { label: 'VISION', ok: !!(activeAiSelf.config?.vision_notes || activeAiSelf.config?.training_vision) },
                          ].map((chip) => (
                            <View
                              key={chip.label}
                              style={{
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 8,
                                borderWidth: 1,
                                borderColor: chip.ok ? 'rgba(0,255,204,0.35)' : 'rgba(255,255,255,0.08)',
                                backgroundColor: chip.ok ? 'rgba(0,255,204,0.08)' : 'rgba(255,255,255,0.03)',
                              }}
                            >
                              <Text style={{ color: chip.ok ? '#00FFCC' : 'rgba(255,255,255,0.35)', fontSize: 8, fontWeight: '900', letterSpacing: 1 }}>{chip.label}</Text>
                            </View>
                          ))}
                        </View>
                      ) : null}
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                        <TouchableOpacity
                          style={[styles.gridItem, { flex: 1, minWidth: '30%', borderColor: '#7B2FFF' }]}
                          onPress={() => { onClose(); (navigation.getParent() || navigation).navigate('AISelfCreator'); }}
                        >
                          <Text style={[styles.itemLabel, { color: '#7B2FFF', fontSize: 9 }]}>MANIFEST</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.gridItem, { flex: 1, minWidth: '30%', borderColor: '#FF3399' }]}
                          onPress={() => { onClose(); (navigation.getParent() || navigation).navigate('CreatorStudio'); }}
                        >
                          <Text style={[styles.itemLabel, { color: '#FF3399', fontSize: 9 }]}>STUDIO</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.gridItem, { flex: 1, minWidth: '30%', borderColor: '#00FFCC', opacity: summonLoading ? 0.5 : 1 }]}
                          onPress={handleSummonTwin}
                          disabled={summonLoading}
                        >
                          <Text style={[styles.itemLabel, { color: '#00FFCC', fontSize: 9 }]}>
                            {summonLoading ? 'SUMMONING…' : 'SUMMON LIVE'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    <Text style={styles.sectionTitle}>{i18n.t('dimension_nodes')}</Text>
                    {HUB_ITEMS.map(item => {
                      const menuConfig = authProfile?.custom_menu_config || [];
                      const isActive = menuConfig.includes(item.id)
                        || (item.id === 'coins' && menuConfig.includes('twin_credit'));
                      return (
                        <TouchableOpacity
                          key={item.id}
                          style={styles.configItem}
                          onPress={() => {
                            const current = authProfile?.custom_menu_config || [];
                            const hasCoins = current.includes('coins') || current.includes('twin_credit');
                            const next = item.id === 'coins'
                              ? (hasCoins
                                ? current.filter(id => id !== 'coins' && id !== 'twin_credit')
                                : [...current.filter(id => id !== 'twin_credit'), 'coins'])
                              : (current.includes(item.id)
                                ? current.filter(id => id !== item.id)
                                : [...current, item.id]);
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
                      <Text style={styles.sectionTitle}>{i18n.t('security_manifest')}</Text>
                      <TouchableOpacity
                        style={styles.configItem}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                          updateProfile({ biometric_enabled: !authProfile?.biometric_enabled });
                        }}
                      >
                        <MaterialCommunityIcons name="face-recognition" size={24} color={authProfile?.biometric_enabled ? '#00FFCC' : '#444'} />
                        <Text style={[styles.configLabel, { color: authProfile?.biometric_enabled ? '#fff' : '#444' }]}>{i18n.t('biometric_sovereign_gate')}</Text>
                        <View style={[styles.toggle, authProfile?.biometric_enabled && { backgroundColor: '#00FFCC' }]} />
                      </TouchableOpacity>
                    </View>
                  </Animated.View>
                )}

                {activeTab === 'owner' && isOwner && (
                  <Animated.View entering={FadeIn}>
                    <Text style={styles.sectionTitle}>{i18n.t('master_architect_tools')}</Text>

                    {/* 5. Live Server Telemetry */}
                    <View style={styles.statsRow}>
                      <View style={[styles.statBox, { minWidth: containerWidth < 500 ? '30%' : 0 }]}>
                        <Text style={[styles.statVal, { color: '#00FFCC' }]}>{telemetry.activeNodes}</Text>
                        <Text style={styles.statLabel}>{i18n.t('active_nodes')}</Text>
                      </View>
                      <View style={[styles.statBox, { minWidth: containerWidth < 500 ? '30%' : 0 }]}>
                        <Text style={[styles.statVal, { color: '#FF3399' }]}>{telemetry.latency}ms</Text>
                        <Text style={styles.statLabel}>{i18n.t('latency')}</Text>
                      </View>
                      <View style={[styles.statBox, { minWidth: containerWidth < 500 ? '30%' : 0 }]}>
                        <Text style={[styles.statVal, { color: '#FFD700' }]}>{telemetry.totalWealth}</Text>
                        <Text style={styles.statLabel}>{i18n.t('circulating_tc')}</Text>
                      </View>
                    </View>

                    <TouchableOpacity style={[styles.auditBtn, { marginBottom: 30 }]} onPress={fetchTelemetry}>
                      <Text style={styles.auditBtnText}>{i18n.t('refresh_telemetry')}</Text>
                    </TouchableOpacity>

                    {/* 3. Ghost Mode, Admin Badging & Global Maintenance Lockdown */}
                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>{i18n.t('system_overrides')}</Text>
                      <TouchableOpacity
                        style={styles.configItem}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                          updateProfile({ ghost_mode: !authProfile?.ghost_mode });
                        }}
                      >
                        <MaterialCommunityIcons name="ghost" size={24} color={authProfile?.ghost_mode ? '#00FFCC' : '#444'} />
                        <Text style={[styles.configLabel, { color: authProfile?.ghost_mode ? '#fff' : '#444' }]}>{i18n.t('ghost_mode_stealth_viewing')}</Text>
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
                        <Text style={[styles.configLabel, { color: authProfile?.owner_badge ? '#fff' : '#444' }]}>{i18n.t('force_admin_badge')}</Text>
                        <View style={[styles.toggle, authProfile?.owner_badge && { backgroundColor: '#FFD700' }]} />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.configItem}
                        onPress={handleToggleMaintenance}
                      >
                        <MaterialCommunityIcons name="lock-alert" size={24} color={maintenanceModeActive ? '#FF3399' : '#444'} />
                        <Text style={[styles.configLabel, { color: maintenanceModeActive ? '#fff' : '#444' }]}>{i18n.t('global_maintenance_lockdown')}</Text>
                        <View style={[styles.toggle, maintenanceModeActive && { backgroundColor: '#FF3399' }]} />
                      </TouchableOpacity>
                    </View>

                    {/* 1. Global Neural Broadcasts */}
                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>{i18n.t('global_broadcast')}</Text>
                      <TextInput 
                        style={styles.ownerInput} 
                        placeholder="Enter system broadcast message..." 
                        placeholderTextColor="#666"
                        value={broadcastMessage}
                        onChangeText={setBroadcastMessage}
                      />
                      <TouchableOpacity style={[styles.auditBtn, { backgroundColor: '#FF339922', borderColor: '#FF3399' }]} onPress={handleBroadcast}>
                        <Text style={[styles.auditBtnText, { color: '#FF3399' }]}>{i18n.t('deploy_to_all_devices')}</Text>
                      </TouchableOpacity>
                    </View>

                    {/* Vibe Takeover (Global Aesthetic Control) */}
                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>{i18n.t('global_vibe_takeover_aesthetic_force')}</Text>
                      <TextInput 
                        style={styles.ownerInput} 
                        placeholder="Vibe Hex Color (e.g. #FF3399, Blank to reset)" 
                        placeholderTextColor="#666" 
                        value={globalVibeOverride} 
                        onChangeText={setGlobalVibeOverride} 
                      />
                      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: 'rgba(255, 51, 153, 0.1)', borderColor: '#FF3399' }]} onPress={() => handleApplyVibeTakeover('#FF3399')}>
                          <Text style={[styles.itemLabel, { color: '#FF3399' }]}>{i18n.t('neon_pink')}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: 'rgba(0, 255, 204, 0.1)', borderColor: '#00FFCC' }]} onPress={() => handleApplyVibeTakeover('#00FFCC')}>
                          <Text style={[styles.itemLabel, { color: '#00FFCC' }]}>{i18n.t('eco_green')}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: 'rgba(255, 255, 255, 0.1)', borderColor: '#ccc' }]} onPress={() => handleApplyVibeTakeover('')}>
                          <Text style={[styles.itemLabel, { color: '#ccc' }]}>{i18n.t('reset')}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Subscription God-Mode (VIP Pass) */}
                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>{i18n.t('subscription_override_vip_grant')}</Text>
                      <TextInput 
                        style={styles.ownerInput} 
                        placeholder="Target Username / UUID" 
                        placeholderTextColor="#666" 
                        value={vipTargetId} 
                        onChangeText={setVipTargetId} 
                      />
                      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: 'rgba(0, 255, 204, 0.1)', borderColor: '#00FFCC' }]} onPress={() => handleGrantVIP(true)}>
                          <Text style={[styles.itemLabel, { color: '#00FFCC' }]}>{i18n.t('grant_vip_pass')}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: 'rgba(255, 51, 153, 0.1)', borderColor: '#FF3399' }]} onPress={() => handleGrantVIP(false)}>
                          <Text style={[styles.itemLabel, { color: '#FF3399' }]}>{i18n.t('revoke_vip')}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Autonomous Pulse Throttle (Twin AI Control) */}
                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>{i18n.t('autonomous_pulse_speed_twin_ai')}</Text>
                      <Text style={[styles.presetLabel, { color: vibe.primary, marginBottom: 10, alignSelf: 'flex-start' }]}>Current Speed: {pulseSpeedSetting === 0 ? 'PAUSED' : `${pulseSpeedSetting}ms`}</Text>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: pulseSpeedSetting === 500 ? 'rgba(0, 255, 204, 0.1)' : 'transparent', borderColor: '#00FFCC' }]} onPress={() => handleSetPulseSpeed(500)}>
                          <Text style={[styles.itemLabel, { color: '#00FFCC', fontSize: 8 }]}>{i18n.t('overdrive_500ms')}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: pulseSpeedSetting === 5000 ? 'rgba(0, 204, 255, 0.1)' : 'transparent', borderColor: '#00CCFF' }]} onPress={() => handleSetPulseSpeed(5000)}>
                          <Text style={[styles.itemLabel, { color: '#00CCFF', fontSize: 8 }]}>{i18n.t('normal_5s')}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: pulseSpeedSetting === 0 ? 'rgba(255, 51, 153, 0.1)' : 'transparent', borderColor: '#FF3399' }]} onPress={() => handleSetPulseSpeed(0)}>
                          <Text style={[styles.itemLabel, { color: '#FF3399', fontSize: 8 }]}>{i18n.t('stasis_paused')}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* My Twin AI Calibration Override */}
                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>{i18n.t('my_twin_ai_progress_calibration')}</Text>
                      <Text style={[styles.presetLabel, { color: vibe.primary, marginBottom: 10, alignSelf: 'flex-start' }]}>
                        Current Status: {mytwinProgress != null ? `${mytwinProgress}%` : '—'} Synced (from system_config)
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                        {[45, 65, 85, 95, 100].map(pct => (
                          <TouchableOpacity
                            key={pct}
                            style={[
                              styles.gridItem, 
                              { 
                                flex: 1, 
                                minWidth: '18%', 
                                backgroundColor: mytwinProgress === pct ? 'rgba(123, 47, 255, 0.15)' : 'transparent', 
                                borderColor: '#7B2FFF' 
                              }
                            ]}
                            onPress={async () => {
                              try {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                const { error } = await supabase.from('system_config').update({ mytwin_progress: pct }).eq('id', 1);
                                if (error) throw error;
                                setMytwinProgress(pct);
                                Alert.alert('Success', `My Twin AI calibration forced to: ${pct}%`);
                              } catch (e) {
                                Alert.alert('Error', e.message);
                              }
                            }}
                          >
                            <Text style={[styles.itemLabel, { color: '#7B2FFF', fontSize: 8 }]}>{pct}%</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>

                    {/* Phase 3: Acoustic Forge Curation Matrix */}
                    <View style={styles.settingGroup}>
                      <Text style={[styles.settingLabel, { color: '#FF5F1F' }]}>{i18n.t('acoustic_curation_matrix')}</Text>
                      {pendingTracks.length === 0 ? (
                        <Text style={[styles.presetLabel, { color: '#666', fontStyle: 'italic', marginTop: 10 }]}>{i18n.t('no_pending_audio_tracks_awaiting_forge_a')}</Text>
                      ) : (
                        <View style={{ gap: 12, marginTop: 10 }}>
                          {pendingTracks.map((track) => (
                            <View key={track.id} style={{ backgroundColor: 'rgba(255, 95, 31, 0.05)', borderWidth: 1, borderColor: 'rgba(255, 95, 31, 0.2)', borderRadius: 16, padding: 16 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                                <View>
                                  <Text style={{ color: '#fff', fontSize: 13, fontWeight: 'bold', fontFamily: 'Outfit-Bold' }}>{track.title}</Text>
                                  <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 10, fontFamily: 'Inter-Medium' }}>Artist: @{track.profiles?.username || 'Unknown'}</Text>
                                </View>
                                <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: 'rgba(255, 95, 31, 0.15)' }}>
                                  <Text style={{ color: '#FF5F1F', fontSize: 8, fontWeight: 'bold', fontFamily: 'Outfit-Bold' }}>{i18n.t('pending_review')}</Text>
                                </View>
                              </View>

                              {/* Action Options */}
                              <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                                <TouchableOpacity 
                                  style={[styles.gridItem, { flex: 1, backgroundColor: 'rgba(52, 199, 89, 0.1)', borderColor: '#34C759' }]}
                                  onPress={() => handleCuration(track.id, true, track.genre)}
                                >
                                  <Text style={[styles.itemLabel, { color: '#34C759', fontSize: 9 }]}>{i18n.t('approve_sound')}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity 
                                  style={[styles.gridItem, { flex: 1, backgroundColor: 'rgba(255, 59, 48, 0.1)', borderColor: '#FF3B30' }]}
                                  onPress={() => handleCuration(track.id, false, null)}
                                >
                                  <Text style={[styles.itemLabel, { color: '#FF3B30', fontSize: 9 }]}>{i18n.t('reject_sound')}</Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>

                    {/* 2. Economy God Mode */}
                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>{i18n.t('economy_override_minting')}</Text>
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
                          <Text style={styles.itemLabel}>{i18n.t('mint_to_target')}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.gridItem, { flex: 1, backgroundColor: 'rgba(255, 215, 0, 0.1)', borderColor: '#FFD700' }]} onPress={() => handleMint(false)}>
                          <Text style={[styles.itemLabel, { color: '#FFD700' }]}>{i18n.t('mint_to_self')}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* 4. The Void (Instant Moderation) */}
                    <View style={styles.settingGroup}>
                      <Text style={styles.settingLabel}>{i18n.t('the_void_quarantine')}</Text>
                      <TextInput 
                        style={styles.ownerInput} 
                        placeholder="Target Content ID / Video ID" 
                        placeholderTextColor="#666" 
                        value={targetContentId} 
                        onChangeText={setTargetContentId} 
                      />
                      <TouchableOpacity style={[styles.auditBtn, { backgroundColor: '#FF000022', borderColor: '#FF0000' }]} onPress={handleQuarantine}>
                        <Text style={[styles.auditBtnText, { color: '#FF0000' }]}>{i18n.t('send_to_void')}</Text>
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
            <View style={[
              styles.comingSoonAura, 
              comingSoonType === 'twin_tv' && { backgroundColor: 'rgba(0, 204, 255, 0.2)' },
              comingSoonType === 'twin_map' && { backgroundColor: 'rgba(0, 255, 153, 0.2)' },
              comingSoonType === 'map_crews' && { backgroundColor: 'rgba(255, 215, 0, 0.2)' },
              comingSoonType === 'mytwinai' && { backgroundColor: 'rgba(123, 47, 255, 0.2)' },
              comingSoonType === 'ai_tools' && { backgroundColor: 'rgba(0, 255, 204, 0.2)' }
            ]} />
            <View style={styles.comingSoonCard}>
              <View style={[
                styles.comingSoonIconBox,
                comingSoonType === 'twin_map' && { borderColor: 'rgba(0, 255, 153, 0.2)', backgroundColor: 'rgba(0, 255, 153, 0.05)' },
                comingSoonType === 'map_crews' && { borderColor: 'rgba(255, 215, 0, 0.2)', backgroundColor: 'rgba(255, 215, 0, 0.05)' },
                comingSoonType === 'mytwinai' && { borderColor: 'rgba(123, 47, 255, 0.2)', backgroundColor: 'rgba(123, 47, 255, 0.05)' },
                comingSoonType === 'ai_tools' && { borderColor: 'rgba(0, 255, 204, 0.2)', backgroundColor: 'rgba(0, 255, 204, 0.05)' }
              ]}>
                <MaterialCommunityIcons 
                  name={
                    comingSoonType === 'twin_tv' ? "television-play" : 
                    comingSoonType === 'twin_map' ? "map-marker-radius" :
                    comingSoonType === 'map_crews' ? "account-group" :
                    comingSoonType === 'mytwinai' ? "brain" : 
                    comingSoonType === 'ai_tools' ? "robot" : "gamepad-variant"
                  } 
                  size={48} 
                  color={
                    comingSoonType === 'twin_tv' ? "#00CCFF" : 
                    comingSoonType === 'twin_map' ? "#00FF99" :
                    comingSoonType === 'map_crews' ? "#FFD700" :
                    comingSoonType === 'mytwinai' ? "#7B2FFF" : 
                    comingSoonType === 'ai_tools' ? "#00FFCC" : "#FF3399"
                  } 
                />
                <View style={[
                  styles.comingSoonLock, 
                  comingSoonType === 'twin_tv' && { backgroundColor: '#00CCFF' },
                  comingSoonType === 'twin_map' && { backgroundColor: '#00FF99' },
                  comingSoonType === 'map_crews' && { backgroundColor: '#FFD700' },
                  comingSoonType === 'mytwinai' && { backgroundColor: '#7B2FFF' },
                  comingSoonType === 'ai_tools' && { backgroundColor: '#00FFCC' }
                ]}>
                  <MaterialCommunityIcons name="lock" size={12} color="#fff" />
                </View>
              </View>
              <Text style={styles.comingSoonTitle}>
                {
                  comingSoonType === 'twin_tv' ? "CLOUD GAMING" : 
                  comingSoonType === 'twin_map' ? "TWIN MAP" :
                  comingSoonType === 'map_crews' ? "MAP CREWS" :
                  comingSoonType === 'mytwinai' ? "MY TWIN AI" : 
                  comingSoonType === 'ai_tools' ? "AI TOOLS" : "GAME HUB 2.0.9"
                }
              </Text>
              <Text style={styles.comingSoonSubtitle}>
                {
                  comingSoonType === 'twin_tv' ? "LOW-LATENCY RIG STREAMER" : 
                  comingSoonType === 'twin_map' ? "CREATORS TERRITORY · ARTISTS TERRITORY" :
                  comingSoonType === 'map_crews' ? "TEAM BLOCKS · REVENUE SPLITS · CREW WARS" :
                  comingSoonType === 'mytwinai' ? "NEURAL INTEGRITY VALIDATION" : 
                  comingSoonType === 'ai_tools' ? "AI COGNITIVE HUB (LIVE)" : "DIMENSIONAL ENGINE CALIBRATING"
                }
              </Text>
              
              <View style={[
                styles.comingSoonDateCapsule, 
                comingSoonType === 'twin_tv' && { borderColor: 'rgba(0,204,255,0.3)' },
                comingSoonType === 'twin_map' && { borderColor: 'rgba(0,255,153,0.3)', backgroundColor: 'rgba(0,255,153,0.08)' },
                comingSoonType === 'map_crews' && { borderColor: 'rgba(255,215,0,0.35)', backgroundColor: 'rgba(255,215,0,0.08)' },
                comingSoonType === 'mytwinai' && { borderColor: 'rgba(123,47,255,0.3)', backgroundColor: 'rgba(123,47,255,0.08)' },
                comingSoonType === 'ai_tools' && { borderColor: 'rgba(0,255,204,0.3)', backgroundColor: 'rgba(0,255,204,0.08)' }
              ]}>
                <MaterialCommunityIcons 
                  name="calendar-month-outline" 
                  size={14} 
                  color={
                    comingSoonType === 'twin_tv' ? "#00CCFF" : 
                    comingSoonType === 'twin_map' ? "#00FF99" :
                    comingSoonType === 'mytwinai' ? "#7B2FFF" : 
                    comingSoonType === 'ai_tools' ? "#00FFCC" : "#00FFCC"
                  } 
                />
                <Text style={[
                  styles.comingSoonDateText, 
                  comingSoonType === 'twin_tv' && { color: '#00CCFF' },
                  comingSoonType === 'twin_map' && { color: '#00FF99' },
                  comingSoonType === 'mytwinai' && { color: '#7B2FFF' },
                  comingSoonType === 'ai_tools' && { color: '#00FFCC' }
                ]}>
                  {
                    comingSoonType === 'twin_tv' ? "COMING SOON: v2.9.9" : 
                    comingSoonType === 'twin_map' ? "LIVE: TERRITORY CLAIMS v1.1" :
                    comingSoonType === 'map_crews' ? "COMING SOON: CREW WARS" :
                    comingSoonType === 'mytwinai' ? "COMING SOON: v3.0.0" : 
                    comingSoonType === 'ai_tools' ? "UNLOCK: 1,000 FOLLOWERS" : "COMING SOON: 07-26-2026"
                  }
                </Text>
              </View>

              <Text style={styles.comingSoonDescription}>
                {comingSoonType === 'twin_tv' ? (
                  "Cloud Gaming streams high-fidelity interactive PC & Console campaigns directly within Twin World. Coming in version 2.9.9, you can stream 120 FPS high-latency optimized gameplay natively and join massive co-op realms instantly!"
                ) : comingSoonType === 'twin_map' ? (
                  "Creators Territory: claim map blocks painted in your unique color — monetize tiles, defend ground, and stack arena prizes. Artists Territory: broadcast tiles for live sonic wars. Map Crews arrive next so teams can hold multiple blocks and split new revenue streams nobody has shipped at this scale."
                ) : comingSoonType === 'map_crews' ? (
                  "Map Crews let squads claim and defend clusters of blocks, negotiate sponsored territory, and run crew-versus-crew wars on Twin Map. Territory claims are live today; crew charters, revenue splits, and alliance tools drop in the next map update."
                ) : comingSoonType === 'mytwinai' ? (
                  "My Twin AI is currently undergoing full structural development, cognitive mapping, and interactive interface design. Access is secured and limited strictly to Neural Administrators during early validation."
                ) : comingSoonType === 'ai_tools' ? (
                  "AI Tools is live: Twin AI, Manifest Twin, Creator Studio, Story AI, Game Forge, and KidMe. Unlock from Command Center at 1,000 followers (owner bypass). Train photos in MANIFEST, then summon HeyGen from STUDIO or Config."
                ) : (
                  "We are currently forging high-performance WebGL frameworks, peer-to-peer battlegrounds, and procedural synthesizer modules inside the sandbox."
                )}
              </Text>

              <View style={styles.comingSoonProgress}>
                <View style={[
                  styles.comingSoonProgressFill, 
                  comingSoonType === 'twin_tv' && { width: '94%', backgroundColor: '#00CCFF', borderRightColor: '#00CCFF' },
                  comingSoonType === 'twin_map' && { width: `${Math.min(100, twinMapProgress)}%`, backgroundColor: '#00FF99', borderRightColor: '#00FF99' },
                  comingSoonType === 'map_crews' && { width: '22%', backgroundColor: '#FFD700', borderRightColor: '#FFD700' },
                  comingSoonType === 'mytwinai' && { width: `${mytwinProgress ?? 0}%`, backgroundColor: '#7B2FFF', borderRightColor: '#7B2FFF' },
                  comingSoonType === 'ai_tools' && { width: '70%', backgroundColor: '#00FFCC', borderRightColor: '#00FFCC' }
                ]} />
                <Text style={[
                  styles.comingSoonProgressText,
                  comingSoonType === 'twin_map' && { color: '#00FF99' },
                  comingSoonType === 'map_crews' && { color: '#FFD700' },
                  comingSoonType === 'mytwinai' && { color: '#7B2FFF' },
                  comingSoonType === 'ai_tools' && { color: '#00FFCC' }
                ]}>
                  {
                    comingSoonType === 'twin_tv' ? "RIG CONNECTORS: 94% CALIBRATED" : 
                    comingSoonType === 'twin_map' ? `TERRITORY MAP: ${twinMapProgress}% CALIBRATED` :
                    comingSoonType === 'map_crews' ? 'CREW CHARTERS: FORGING' :
                    comingSoonType === 'mytwinai' ? `SYNAPTIC FORGING: ${mytwinProgress}% SECURE` : 
                    comingSoonType === 'ai_tools'
                      ? `AI SUITE LIVE · ${mytwinProgress != null ? mytwinProgress : '—'}% PLATFORM SYNC`
                      : "FORGING SPEED: 87% CALIBRATED"
                  }
                </Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.comingSoonCloseBtn, 
                  comingSoonType === 'twin_tv' && { borderColor: '#00CCFF' },
                  comingSoonType === 'twin_map' && { borderColor: '#00FF99' },
                  comingSoonType === 'map_crews' && { borderColor: '#FFD700' },
                  comingSoonType === 'mytwinai' && { borderColor: '#7B2FFF' },
                  comingSoonType === 'ai_tools' && { borderColor: '#00FFCC' }
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIsComingSoonVisible(false);
                }}
              >
                <Text style={[
                  styles.comingSoonCloseBtnText, 
                  comingSoonType === 'twin_tv' && { color: '#00CCFF' },
                  comingSoonType === 'twin_map' && { color: '#00FF99' },
                  comingSoonType === 'map_crews' && { color: '#FFD700' },
                  comingSoonType === 'mytwinai' && { color: '#7B2FFF' },
                  comingSoonType === 'ai_tools' && { color: '#00FFCC' }
                ]}>
                  {comingSoonType === 'twin_tv' || comingSoonType === 'twin_map' || comingSoonType === 'map_crews' ? "ACKNOWLEDGE" : "STANDBY"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <NeuralRenderingHub
          visible={showAdvancedGfx}
          onClose={() => setShowAdvancedGfx(false)}
        />

        {showSummonModal && heygenHTML && WebView ? (
          <View style={StyleSheet.absoluteFillObject}>
            <LinearGradient colors={['rgba(5, 8, 22, 0.99)', '#030206']} style={StyleSheet.absoluteFillObject} />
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

        <TutorialModal
          visible={showTutorialModal}
          tutorial={activeTutorial}
          onClose={() => setShowTutorialModal(false)}
        />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  auraRingPreviewContainer: { alignItems: 'center', marginVertical: 30, height: 120, justifyContent: 'center' },
  auraRingCore: { width: 100, height: 100, borderRadius: 50, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(255,255,255,0.4)', shadowColor: '#fff', shadowOpacity: 0.5, shadowRadius: 20 },
  particlesOverlay: { ...StyleSheet.absoluteFillObject },

  hologramContainer: { alignItems: 'center', marginBottom: 20 },
  hologramCore: { width: 80, height: 80, borderRadius: 40, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  overloadContainer: { backgroundColor: 'rgba(0,0,0,0.3)', padding: 15, borderRadius: 16, marginBottom: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  overloadHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  overloadLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  overloadStatus: { fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  overloadBarBg: { height: 4, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 2, overflow: 'hidden' },
  overloadBarFill: { height: '100%', borderRadius: 2 },
  circuitBoard: { backgroundColor: 'rgba(255,255,255,0.02)', padding: 20, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', marginBottom: 20 },
  circuitRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  circuitRowCentered: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  circuitNode: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.3)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  circuitNodeActive: { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.2)' },
  circuitText: { fontSize: 9, fontWeight: '800', marginTop: 6, textAlign: 'center' },
  circuitLine: { width: 30, height: 2, backgroundColor: 'rgba(255,255,255,0.05)' },
  circuitLineActive: { backgroundColor: '#00CCFF', shadowColor: '#00CCFF', shadowOpacity: 0.8, shadowRadius: 5 },
  synergyContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.03)', paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  synergyText: { fontSize: 10, fontWeight: '900', letterSpacing: 1.5 },

  hudContainer: { marginBottom: 25, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)', backgroundColor: 'rgba(255,255,255,0.01)' },
  hudBlur: { padding: 20 },
  hudHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  hudProfileLeft: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  hudAvatar: { width: 50, height: 50, borderRadius: 25, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  hudProfileText: { justifyContent: 'center' },
  hudUsername: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  hudBio: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '800', marginTop: 2 },
  hudStatsGrid: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 16, paddingVertical: 12 },
  hudStatBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hudStatLabel: { color: 'rgba(255,255,255,0.3)', fontSize: 8, fontWeight: '900', letterSpacing: 1.5, marginBottom: 4 },
  hudStatValue: { color: '#fff', fontSize: 13, fontWeight: '900' },
  
  pinnedSection: { marginBottom: 30 },
  pinnedRow: { flexDirection: 'row', gap: 12 },
  pinnedCard: { flex: 1, borderRadius: 20, overflow: 'hidden' },
  pinnedBlur: { padding: 15, alignItems: 'center', borderWidth: 1, backgroundColor: 'rgba(255,255,255,0.01)' },
  pinnedLabel: { color: '#fff', fontSize: 8, fontWeight: '900', letterSpacing: 1, textAlign: 'center' },
  gridBlur: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', paddingVertical: 20, borderRadius: 24, borderWidth: 1 },
  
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
  infoBtnGlow: {
    shadowOpacity: 0.85,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  onboardingContainer: { paddingBottom: 32, paddingTop: 12 },
  onboardingTitle: { color: '#fff', fontSize: 22, fontWeight: '900', textAlign: 'center', letterSpacing: 2, marginBottom: 4 },
  onboardingSubtitle: { color: 'rgba(255,255,255,0.5)', fontSize: 12, textAlign: 'center', marginBottom: 8, letterSpacing: 1 },
  onboardingSwipeHint: { color: 'rgba(255,255,255,0.35)', fontSize: 10, textAlign: 'center', marginBottom: 12, letterSpacing: 0.5 },
  onboardingSlideCard: {
    flex: 1,
    marginHorizontal: 4,
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  onboardingDots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 12, marginBottom: 16 },
  onboardingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.2)' },
  onboardingActions: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 },
  onboardingSkipBtn: { paddingVertical: 14, paddingHorizontal: 16 },
  onboardingSkipText: { color: 'rgba(255,255,255,0.45)', fontWeight: '800', fontSize: 12, letterSpacing: 2 },
  onboardingNextText: { color: '#fff', fontWeight: '900', fontSize: 14, letterSpacing: 2 },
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
  gridLockBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#FF3399',
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0a0a19'
  },
  gridSoonBadge: { backgroundColor: '#00FF99', width: 28, height: 14, borderRadius: 7, top: -4, right: -6 },
  gridSoonText: { color: '#030508', fontSize: 6, fontWeight: '900', letterSpacing: 0.5 },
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
  },
  backBtn: {
    padding: 10
  },
  eclipseContainer: {
    marginTop: 15,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  eclipseBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.01)',
  },
  eclipseIcon: {
    textShadowColor: 'rgba(0, 0, 0, 0.4)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  eclipseTextContainer: {
    flex: 1,
  },
  eclipseStatusText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  eclipseDetailsText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 8,
    fontWeight: '800',
    marginTop: 2,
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
  }
});

export default CommandHub;
