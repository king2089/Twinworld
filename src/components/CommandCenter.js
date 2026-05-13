import React, { useEffect, useRef, useState, useMemo } from 'react';
import { 
  View, 
  StyleSheet, 
  Text, 
  TouchableOpacity, 
  Dimensions,
  Modal,
  TouchableWithoutFeedback,
  Alert,
  Image,
  useWindowDimensions,
  ScrollView,
  Platform,
  Share,
  InteractionManager
} from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withTiming,
  withRepeat,
  useAnimatedGestureHandler,
  interpolate,
  Easing as ReEasing,
  runOnJS,
  Extrapolate,
  withSequence
} from 'react-native-reanimated';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/useThemeStore';
import { supabase } from '../utils/supabase';
import { SYSTEM_SETTINGS } from '../config/systemSettings';
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import * as Updates from 'expo-updates';
import { useQuantumSync } from '../updates/useQuantumSync';
import { compareVersions } from '../store/useAuthStore';

const { width, height } = Dimensions.get('window');
const RAW_MENU_ITEMS = [
  { id: 'profile', icon: 'identifier', label: 'IDENTITY', screen: 'Profile', version: '1.0.0' },
  { id: 'studio', icon: 'auto-fix', label: 'STUDIO', screen: 'CreatorStudio', trigger: 'creator_mode_active', version: '1.0.0' },
  { id: 'artist', icon: 'palette-swatch-outline', label: 'ARTIST', screen: 'ArtistPortal', trigger: 'artist_mode_active', version: '1.0.0' },
  { id: 'twin_ai', icon: 'brain', label: 'TWIN AI', screen: 'TwinAI', version: '1.0.0' },
  { id: 'frequency', icon: 'sine-wave', label: 'FREQUENCY', screen: 'FrequencyPulse', version: '1.0.0' },
  { id: 'bloggers', icon: 'text-box-search-outline', label: 'BLOGGERS', screen: 'BloggerDashboard', trigger: 'blogger_mode_active', version: '1.0.0' },
  { id: 'dimension_grid', icon: 'grid-large', label: 'DIMENSIONS', screen: 'Discover', version: '1.0.0' },
  { id: 'global_nodes', icon: 'map-marker-radius-outline', label: 'NODES', screen: 'Discover', version: '1.0.0' },
  { id: 'revenue', icon: 'currency-usd', label: 'REVENUE', screen: 'Wallet', version: '1.7.0' },
  { id: 'labs', label: 'NEURAL LAB', icon: 'flask-outline', screen: 'NeuralLab', version: '2.7.0' },
  { id: 'story_ai', label: 'STORY AI', icon: 'auto-fix', screen: 'StoryAI', version: '2.7.0' },
  { id: 'sentient_radio', icon: 'radio-tower', label: 'RADIO', screen: 'ArtistRadio', version: '2.5.0' },
  { id: 'systems', icon: 'gauge-full', label: 'SYSTEMS', screen: 'SystemsStatus', isAdmin: true, version: '1.0.0' },
  { id: 'owner_hub', icon: 'shield-star-outline', label: 'OWNER HUB', screen: 'Owner', isAdmin: true, version: '1.0.0' },
  { id: 'security', icon: 'security', label: 'SECURITY', screen: 'PrivacySettings', isAdmin: true, version: '1.0.0' },
  { id: 'broadcast', icon: 'antenna', label: 'BROADCAST', screen: 'HelpCenter', isAdmin: true, version: '1.0.0' },
  { id: 'ota_gate', icon: 'cloud-refresh', label: 'OTA GATE', screen: 'SoftwareUpdate', isAdmin: true, version: '1.0.0' },
  { id: 'sentinel', icon: 'shield-lock-outline', label: 'SENTINEL', screen: 'NeuralSecurity', version: '2.7.9' },
  { id: 'settings', icon: 'dots-hexagon', label: 'CONFIG', screen: 'Profile', params: { openSettings: true }, version: '1.0.0' },
  { id: 'gamer', icon: 'gamepad-variant-outline', label: 'GAMER', screen: 'GamerDashboard', trigger: 'gamer_mode_active', version: '1.6.0' },
  { id: 'ota_update', icon: 'rocket-outline', label: 'OTA UPDATE', isAction: true, action: 'ota_update', version: '1.0.0' },
];

const CommandCenter = ({ visible, onClose, navigation }) => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const width = windowWidth || Dimensions.get('window').width;
  const height = windowHeight || Dimensions.get('window').height;
  const { vibe, isDark, colors } = useTheme();
  const { user, profile: authProfile, updateProfile, syncProfileData, targetBranch, setTargetBranch } = useAuthStore();
  const { theme, setTheme, vibeColor, setVibeColor, navColor, setNavColor } = useThemeStore();
  
  const [profileData, setProfileData] = useState(null);
  const [followerCount, setFollowerCount] = useState(0);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [customTab, setCustomTab] = useState('vibe'); // 'vibe', 'nodes', or 'performance'
  
  const { updateAvailable, latestUpdate } = useQuantumSync(authProfile);
  const isVersionPremium = compareVersions(authProfile?.software_version || '0.0.0', "2.7.0") >= 0;

  const animValue = useSharedValue(0);
  const bgRotation = useSharedValue(0);
  const pulseAnim = useSharedValue(1);

  const IS_WIDE = width > 500;
  // Adaptive Orbital Physics: Scale radius and item size based on node density
  const itemCount = MENU_ITEMS?.length || 0;
  const RADIUS = IS_WIDE ? 260 : width * (itemCount > 12 ? 0.38 : 0.42);
  const ITEM_SIZE = itemCount > 15 ? 44 : itemCount > 12 ? 50 : 56;
  const LABEL_SIZE = itemCount > 15 ? 6 : itemCount > 12 ? 7 : 8;

  const orbitalOffset = useSharedValue(0);

  const flashOpacity = useSharedValue(0);
  const flashStyle = useAnimatedStyle(() => ({
    opacity: flashOpacity.value
  }));

  const panGesture = Gesture.Pan()
    .onStart((_) => {
      orbitalOffset.value = orbitalOffset.value;
    })
    .onUpdate((event) => {
      orbitalOffset.value = orbitalOffset.value + event.changeX / 50;
    })
    .onEnd((event) => {
      orbitalOffset.value = withSpring(orbitalOffset.value + event.velocityX / 1000, {
        damping: 15,
        stiffness: 100,
      });
    });

  // Filter items based on user preferences & permissions
  const MENU_ITEMS = useMemo(() => {
    const userVersion = authProfile?.software_version || SOFTWARE_VERSION.version;
    const isOwner = authProfile?.id === SYSTEM_SETTINGS.OWNER_ID || authProfile?.username === 'kendall';
    const twinAiEnabled = authProfile?.twin_ai_enabled !== false;
    const customConfig = authProfile?.custom_menu_config || [];

    return RAW_MENU_ITEMS.filter(item => {
      if (item.isAdmin && !isOwner) return false;
      if (compareVersions(item.version, userVersion) > 0) return false;
      if (item.id === 'twin_ai' && !twinAiEnabled) return false;
      if (customConfig.length > 0 && !customConfig.includes(item.id) && !['settings', 'ota_update', 'sentinel'].includes(item.id)) return false;
      return true;
    });
  }, [authProfile?.software_version, authProfile?.id, authProfile?.twin_ai_enabled, authProfile?.custom_menu_config]);

  const neuralCoreStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseAnim.value }]
  }));

  const backgroundIdentityStyle = useAnimatedStyle(() => ({
    opacity: interpolate(pulseAnim.value, [1, 1.05], [0.1, 0.2]),
    transform: [{ scale: interpolate(pulseAnim.value, [1, 1.05], [1, 1.05]) }]
  }));

  const coreCircleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: animValue.value }],
    borderColor: vibe.primary + '66',
    shadowColor: vibe.primary
  }));

  const nodePresenceStyle = useAnimatedStyle(() => ({
    transform: [{ scale: animValue.value }],
    opacity: animValue.value
  }));

  const footerStyle = useAnimatedStyle(() => ({
    opacity: animValue.value
  }));

  const atmosGlowStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(animValue.value, [0, 1], [0.5, 1.2]) },
      { rotate: `${bgRotation.value}deg` }
    ],
    opacity: interpolate(animValue.value, [0, 1], [0, 0.4])
  }));

  useEffect(() => {
    if (visible) {
      // Defer data fetch to prioritize animation smoothness
      InteractionManager.runAfterInteractions(() => {
        fetchNeuralData();
      });
      checkOnboarding();
      
      animValue.value = withSpring(1, { damping: 15, stiffness: 100 });
      bgRotation.value = withRepeat(
        withTiming(1, { duration: 25000, easing: ReEasing.linear }),
        -1,
        false
      );
      pulseAnim.value = withRepeat(
        withTiming(1.05, { duration: 2500, easing: ReEasing.inOut(ReEasing.ease) }),
        -1,
        true
      );
      
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    } else {
      animValue.value = withTiming(0, { duration: 300 });
      bgRotation.value = 0;
    }
  }, [visible]);

  const fetchNeuralData = async () => {
    if (!user?.id) return;
    try {
      // Feature 1: Sequential Neural Sync via RPC
      const { data, error } = await supabase.rpc('get_neural_stats', {
        p_user_id: user.id
      });
      
      if (error) throw error;

      if (data) {
        setProfileData({
          artist_mode_active: data.artist_mode_active,
          creator_mode_active: data.creator_mode_active,
          blogger_mode_active: data.blogger_mode_active
        });
        setFollowerCount(data.follower_count || 0);
        
        // Feature 2: Global Identity Synchronization
        syncProfileData({
          avatar_url: data.avatar_url,
          username: data.username,
          full_name: data.full_name,
          artist_verified: data.is_verified,
          vibe_color: data.vibe_color
        });

        // Dynamic Vibe Sync
        if (data.vibe_color && data.vibe_color !== vibeColor) {
          setVibeColor(data.vibe_color);
        }
      }
    } catch (e) {
      console.error('Neural data fetch failed:', e.message);
    }
  };

  const checkOnboarding = () => {
    if (authProfile && !authProfile.command_center_onboarded) {
      setShowOnboarding(true);
    }
  };

  const handleFinishOnboarding = async () => {
    setShowOnboarding(false);
    await updateProfile({ command_center_onboarded: true }).catch(err => {
      console.warn('Onboarding sync delayed:', err.message);
    });
  };

  const handleShareDimension = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const shareUrl = `https://twinmobile.tech/@${authProfile?.username || 'user'}`;
      await Share.share({
        message: `SYNC WITH ME IN THE TWIN WORLD: ${shareUrl}`,
        url: shareUrl,
        title: 'NEURAL HANDSHAKE'
      });
    } catch (error) {
      console.warn('Share manifestation failed:', error.message);
    }
  };

  const toggleMenuItem = async (itemId) => {
    let currentConfig = authProfile?.custom_menu_config || [];
    // If empty, initialize with all IDs except the one we toggle
    if (currentConfig.length === 0) {
      currentConfig = RAW_MENU_ITEMS.map(i => i.id);
    }

    let newConfig;
    if (currentConfig.includes(itemId)) {
      newConfig = currentConfig.filter(id => id !== itemId);
    } else {
      newConfig = [...currentConfig, itemId];
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await updateProfile({ custom_menu_config: newConfig }).catch(err => {
      console.warn('Menu sync delayed:', err.message);
    });
  };

  const MenuItem = ({ item, index }) => {
    const triggerActive = item.trigger ? profileData?.[item.trigger] : true;
    const isModeLocked = !triggerActive;
    const isBloggerGated = item.id === 'bloggers' && followerCount < 5000;
    
    // Story AI Gating: 10k Followers + 18+ Age + Guidelines
    const isStoryAiGated = item.id === 'story_ai' && (
      followerCount < 10000 || 
      !authProfile?.is_eighteen_plus || 
      !authProfile?.follows_guidelines
    );

    const isOwner = authProfile?.id === SYSTEM_SETTINGS.OWNER_ID;
    const isLocked = !isOwner && (isModeLocked || isBloggerGated || isStoryAiGated);

    const baseAngle = (index / MENU_ITEMS.length) * 2 * Math.PI - Math.PI / 2;
    
    const animatedStyle = useAnimatedStyle(() => {
      const currentAngle = baseAngle + orbitalOffset.value;
      return {
        transform: [
          { translateX: interpolate(animValue.value, [0, 1], [0, RADIUS * Math.cos(currentAngle)]) },
          { translateY: interpolate(animValue.value, [0, 1], [0, RADIUS * Math.sin(currentAngle)]) },
          { scale: animValue.value },
          { rotate: `${interpolate(animValue.value, [0, 1], [180, 0])}deg` }
        ],
        opacity: animValue.value
      };
    });

    return (
      <Animated.View style={[styles.menuItemWrapper, animatedStyle]}>
        <TouchableOpacity 
          style={styles.menuItem}
          onPress={async () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            if (isLocked) {
              let message = 'Initialize this mode in CONFIG to unlock this node.';
              if (item.id === 'story_ai') {
                if (followerCount < 10000) {
                  message = '10,000+ Followers required to manifest Story AI.';
                } else if (!authProfile?.is_eighteen_plus) {
                  message = 'Age verification (18+) required for AI manifestation.';
                } else if (!authProfile?.follows_guidelines) {
                  message = 'Community Guideline compliance required for AI access.';
                }
              }
              Alert.alert('Protocol Gated', message);
              return;
            }
            if (item.action === 'ota_update') {
              onClose();
              const parent = navigation.getParent();
              if (parent && parent.navigate) {
                parent.navigate('SoftwareUpdate');
              } else {
                navigation.navigate('SoftwareUpdate');
              }
              return;
            }
            onClose();
            // Resilient Gateway Navigation
            const parent = navigation.getParent();
            const targetNavigator = parent || navigation;
            
            // Forced CONFIG Gateway
            if (item.id === 'settings') {
              targetNavigator.navigate('MainTabs', {
                screen: 'Profile',
                params: { openSettings: true }
              });
              return;
            }

            // Tab-specific routing bridge
            const TAB_SCREENS = ['Home', 'Discover', 'Inbox', 'Profile'];
            if (TAB_SCREENS.includes(item.screen)) {
              targetNavigator.navigate('MainTabs', {
                screen: item.screen,
                params: item.params
              });
            } else {
              targetNavigator.navigate(item.screen, item.params);
            }
          }}
        >
          <BlurView intensity={25} tint="dark" style={[styles.itemBlur, { 
            width: ITEM_SIZE, 
            height: ITEM_SIZE, 
            borderRadius: ITEM_SIZE / 2,
            borderColor: isLocked ? 'rgba(255,255,255,0.05)' : vibe.primary + '33' 
          }]}>
            <LinearGradient
              colors={isLocked ? ['#222', '#111'] : [vibe.primary + '22', 'transparent']}
              style={styles.itemGradient}
            />
            {item.id === 'twin_ai' && !isLocked ? (
              <View style={styles.aiAvatarWrapper}>
                  <Image source={require('../../assets/twinai.webp')} style={styles.aiAvatar} />
                <View style={[styles.aiPulse, { borderColor: vibe.primary }]} />
              </View>
            ) : (
            <MaterialCommunityIcons 
              name={isLocked ? "lock-outline" : item.icon} 
              size={20} 
              color={isLocked ? "rgba(255,255,255,0.2)" : vibe.primary} 
            />
            )}
            {item.id === 'ota_update' && updateAvailable && (
              <View style={[styles.updateBadge, { backgroundColor: vibe.primary }]} />
            )}
          </BlurView>
          <Text style={[styles.itemLabel, { 
            fontSize: LABEL_SIZE,
            color: isLocked ? 'rgba(255,255,255,0.3)' : '#fff' 
          }]}>{item.label}</Text>
          {item.id === 'ota_update' && updateAvailable && (
            <Animated.View style={[styles.updatePulse, { borderColor: vibe.primary }]} />
          )}
        </TouchableOpacity>
      </Animated.View>
    );
  };

  return (
    <Modal 
      visible={visible} 
      transparent 
      animationType="fade"
      statusBarTranslucent
    >
      <View style={styles.container}>
        <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
        
        {/* Dynamic Identity Background */}
        {authProfile?.avatar_url && (
          <Animated.Image 
            source={{ uri: authProfile.avatar_url }} 
            style={[StyleSheet.absoluteFill, backgroundIdentityStyle]} 
            blurRadius={50}
          />
        )}
        
        <Animated.View style={[styles.backgroundGlow, { backgroundColor: vibe.primary }, atmosGlowStyle]} />

        {/* Share Button */}
        <TouchableOpacity 
          style={[styles.customizeBtn, { top: 60, left: 20 }]} 
          onPress={handleShareDimension}
        >
          <BlurView intensity={20} tint="light" style={styles.miniBlur}>
            <Ionicons name="share-social-outline" size={24} color="#fff" />
          </BlurView>
        </TouchableOpacity>

        {/* Customize Button */}
        <TouchableOpacity 
          style={[styles.customizeBtn, { top: 60, right: 20 }]} 
          onPress={() => setShowCustomizer(true)}
        >
          <BlurView intensity={20} tint="light" style={styles.miniBlur}>
            <Ionicons name="ellipsis-horizontal" size={24} color="#fff" />
          </BlurView>
        </TouchableOpacity>

        {/* Central Core */}
        <View style={styles.centerCoreContainer}>
          <Animated.View style={[styles.coreGlow, { backgroundColor: vibe.primary }, neuralCoreStyle]} />

          <GestureDetector gesture={panGesture}>
            <Animated.View style={{ width: RADIUS * 2.5, height: RADIUS * 2.5, justifyContent: 'center', alignItems: 'center' }}>
              <TouchableOpacity 
                activeOpacity={0.8}
                onLongPress={() => {
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  Alert.alert(
                    'Neural Core Diagnostic',
                    `Manifest: v${SOFTWARE_VERSION.version}\nCodename: ${SOFTWARE_VERSION.codename}\nRegistry: SYNCED\n\nAll neural nodes are operational and synchronized.`,
                    [{ text: 'Dismiss', style: 'cancel' }]
                  );
                }}
                onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
              >
                <Animated.View style={[styles.coreCircle, coreCircleStyle]}>
                  <LinearGradient colors={[vibe.primary, vibe.secondary]} style={styles.coreGradient} start={{x: 0, y: 0}} end={{x: 1, y: 1}} />
                  {authProfile?.avatar_url ? (
                    <Image 
                      source={{ uri: authProfile.avatar_url }} 
                      style={styles.coreAvatar} 
                      resizeMode="cover"
                      onError={(e) => console.warn('[Neural Core] Avatar manifestation failed:', e.nativeEvent.error)}
                    />
                  ) : (
                    <Image source={require('../assets/twinworld_logo_new.png')} style={styles.coreAvatar} resizeMode="contain" />
                  )}
                  
                  {/* Neural Telemetry Overlays */}
                  <View style={styles.telemetryOverlay}>
                    <View style={[styles.telemetryDot, { backgroundColor: '#10B981' }]} />
                  </View>
                  <View style={[styles.telemetryOverlay, { bottom: 8, top: undefined }]}>
                    <Text style={styles.telemetryText}>{followerCount}</Text>
                    <Ionicons name="people" size={8} color="rgba(255,255,255,0.6)" />
                  </View>
                </Animated.View>
              </TouchableOpacity>

              {MENU_ITEMS.map((item, index) => (
                <MenuItem key={item.id} item={item} index={index} />
              ))}
            </Animated.View>
          </GestureDetector>
        </View>

        {/* Footer */}
        {/* Dimension Brancher */}
        <Animated.View style={[styles.dimensionBar, footerStyle]}>
          {['production', 'beta', 'canary'].map(b => (
            <TouchableOpacity 
              key={b} 
              onPress={() => {
                if (targetBranch === b) return;
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                
                // Dimensional Flash Effect
                flashOpacity.value = withSequence(
                  withTiming(0.4, { duration: 100 }),
                  withTiming(0, { duration: 500 })
                );

                setTargetBranch(b);
              }}
              style={[styles.dimensionBtn, targetBranch === b && { borderColor: vibe.primary, backgroundColor: vibe.primary + '22' }]}
            >
              <Text style={[styles.dimensionBtnText, targetBranch === b && { color: vibe.primary }]}>{b.toUpperCase()}</Text>
              {targetBranch === b && <View style={[styles.dimensionDot, { backgroundColor: vibe.primary }]} />}
            </TouchableOpacity>
          ))}
        </Animated.View>

        <Animated.View style={[styles.footer, footerStyle]}>
          <Text style={styles.footerText}>NEURAL COMMAND CENTER V{SOFTWARE_VERSION.version}</Text>
          <View style={[styles.statusDot, { backgroundColor: vibe.primary }]} />
          <Text style={styles.footerSubText}>{targetBranch === 'production' ? 'STABLE REALITY' : 'NEURAL DRIFT ACTIVE'}</Text>
        </Animated.View>

        <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
          <Ionicons name="close-outline" size={32} color="#fff" />
        </TouchableOpacity>

        <Animated.View style={[styles.dimensionalFlash, flashStyle]} pointerEvents="none" />

        {/* Customizer Modal - NextGen Redesign */}
        <Modal visible={showCustomizer} transparent animationType="slide">
          <View style={{ flex: 1 }}>
            <BlurView 
              intensity={Platform.OS === 'android' ? 50 : 98} 
              tint="dark" 
              style={StyleSheet.absoluteFill} 
            />
            <LinearGradient 
              colors={['rgba(255, 51, 153, 0.1)', 'rgba(0, 204, 255, 0.1)', 'transparent']} 
              style={StyleSheet.absoluteFill} 
            />
            
            <View style={styles.customizerContainer}>
              <View style={styles.customizerHeader}>
                <View>
                  <Text style={styles.customizerTitle}>CUSTOMIZE HUB</Text>
                  <Text style={styles.customizerSubtitle}>RECONFIGURE NEURAL NODES</Text>
                </View>
                <TouchableOpacity 
                  onPress={() => {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    setShowCustomizer(false);
                  }}
                  style={styles.customizerDoneBtn}
                >
                  <LinearGradient
                    colors={['#FF3399', '#00CCFF']}
                    style={styles.doneGradient}
                    start={{x: 0, y: 0}}
                    end={{x: 1, y: 1}}
                  >
                    <Ionicons name="checkmark" size={24} color="#fff" />
                  </LinearGradient>
                </TouchableOpacity>
              </View>

              {isVersionPremium && (
                <View style={styles.tabContainer}>
                  <TouchableOpacity 
                    style={[styles.tab, customTab === 'vibe' && styles.tabActive]} 
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setCustomTab('vibe');
                    }}
                  >
                    <Text style={[styles.tabText, customTab === 'vibe' && styles.tabTextActive]}>VIBE</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={[styles.tab, customTab === 'nodes' && styles.tabActive]} 
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setCustomTab('nodes');
                    }}
                  >
                    <Text style={[styles.tabText, customTab === 'nodes' && styles.tabTextActive]}>NODES</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={[styles.tab, customTab === 'performance' && styles.tabActive]} 
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setCustomTab('performance');
                    }}
                  >
                    <Text style={[styles.tabText, customTab === 'performance' && styles.tabTextActive]}>PERFORMANCE</Text>
                  </TouchableOpacity>
                </View>
              )}

              <ScrollView 
                showsVerticalScrollIndicator={false} 
                contentContainerStyle={{ paddingBottom: 100, gap: 12 }}
                removeClippedSubviews={Platform.OS === 'android'}
              >
                {(!isVersionPremium || customTab === 'vibe') ? (
                  <View style={styles.colorPickerContainer}>
                    <Text style={styles.colorPickerLabel}>SYSTEM VIBE</Text>
                    <Text style={styles.colorPickerDesc}>Calibrate your primary neural frequency</Text>
                    <View style={styles.colorOptions}>
                      {['#FF3399', '#00CCFF', '#FFD700', '#00FF99', '#7B2FFF'].map((color) => (
                        <TouchableOpacity
                          key={color}
                          style={[
                            styles.colorDot,
                            { backgroundColor: color },
                            vibeColor === color && styles.colorDotActive
                          ]}
                          onPress={() => {
                            Haptics.selectionAsync();
                            setVibeColor(color);
                          }}
                        >
                          {vibeColor === color && <Ionicons name="checkmark" size={12} color="#000" />}
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                ) : null}

                {customTab === 'performance' && (
                  <View style={styles.colorPickerContainer}>
                    <Text style={styles.colorPickerLabel}>ADAPTIVE PERFORMANCE</Text>
                    <Text style={styles.colorPickerDesc}>Calibrate neural refresh rate for your hardware</Text>
                    <View style={styles.colorOptions}>
                      {['60 FPS', '120 FPS'].map((fps) => (
                        <TouchableOpacity
                          key={fps}
                          style={[
                            styles.performancePill,
                            authProfile?.performance_mode === fps && { borderColor: vibe.primary, backgroundColor: vibe.primary + '22' }
                          ]}
                          onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                            updateProfile({ performance_mode: fps });
                          }}
                        >
                          <Text style={[styles.performanceText, authProfile?.performance_mode === fps && { color: vibe.primary }]}>{fps}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}

                {(!isVersionPremium || customTab === 'nodes') && RAW_MENU_ITEMS.map((item) => {
                  if (item.id === 'settings' || item.id === 'ota_update') return null;
                  const isActive = (authProfile?.custom_menu_config || []).length === 0 || authProfile.custom_menu_config.includes(item.id);
                  return (
                    <TouchableOpacity 
                      key={item.id} 
                      activeOpacity={0.8}
                      style={[styles.customItem, isActive && styles.customItemActive]}
                      onPress={() => toggleMenuItem(item.id)}
                      renderToHardwareTextureAndroid={true}
                    >
                      {isActive && (
                        <LinearGradient
                          colors={['rgba(255, 51, 153, 0.1)', 'rgba(0, 204, 255, 0.1)']}
                          style={StyleSheet.absoluteFill}
                          start={{x: 0, y: 0}}
                          end={{x: 1, y: 1}}
                        />
                      )}
                      <View style={[styles.customIconContainer, { backgroundColor: isActive ? vibe.primary + '22' : 'rgba(255,255,255,0.03)' }]}>
                        <MaterialCommunityIcons 
                          name={item.icon} 
                          size={24} 
                          color={isActive ? vibe.primary : 'rgba(255,255,255,0.2)'} 
                        />
                      </View>
                      <View style={styles.customTextContainer}>
                        <Text style={[styles.customLabel, { color: isActive ? '#fff' : 'rgba(255,255,255,0.3)' }]}>{item.label}</Text>
                        <Text style={styles.customDesc}>{isActive ? 'NODE ACTIVE' : 'NODE OFFLINE'}</Text>
                      </View>
                      <View style={[styles.customToggle, { borderColor: isActive ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                        {isActive && <View style={[styles.customToggleInner, { backgroundColor: vibe.primary }]} />}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Onboarding Overlay - Sentient Redesign */}
        {showOnboarding && (
          <Animated.View 
            entering={withTiming(1, { duration: 500 })}
            style={[StyleSheet.absoluteFill, styles.onboardingOverlay]}
          >
            <BlurView intensity={95} tint="dark" style={styles.onboardingContent}>
              <LinearGradient 
                colors={[vibe.primary + '33', 'transparent', vibe.secondary + '11']} 
                style={StyleSheet.absoluteFill} 
              />
              
              <Animated.View style={neuralCoreStyle}>
                <MaterialCommunityIcons name="brain" size={80} color={vibe.primary} />
                <View style={[styles.scanLine, { backgroundColor: vibe.primary }]} />
              </Animated.View>

              <Text style={styles.onboardingTitle}>NEURAL HUB INITIALIZED</Text>
              
              <View style={styles.onboardingTextContainer}>
                <Text style={styles.onboardingText}>
                  Welcome to your Command Center. Tap the icons to access different dimensions of your Twin World.
                </Text>
                <Text style={[styles.onboardingText, { marginTop: 10, opacity: 0.6 }]}>
                  You can customize this layout anytime using the config menu.
                </Text>
              </View>

              <TouchableOpacity 
                activeOpacity={0.8}
                style={styles.onboardingBtnWrapper} 
                onPress={handleFinishOnboarding}
              >
                <LinearGradient
                  colors={[vibe.primary, vibe.secondary]}
                  start={{x: 0, y: 0}}
                  end={{x: 1, y: 1}}
                  style={styles.onboardingBtn}
                >
                  <Text style={styles.onboardingBtnText}>SYNCHRONIZE NOW</Text>
                  <MaterialCommunityIcons name="sync" size={16} color="#fff" style={styles.btnIcon} />
                </LinearGradient>
              </TouchableOpacity>
              
              <View style={styles.integrityFooter}>
                <View style={[styles.integrityDot, { backgroundColor: '#10B981' }]} />
                <Text style={styles.integrityText}>SYSTEM INTEGRITY: 100%</Text>
              </View>
            </BlurView>
          </Animated.View>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  centerCoreContainer: { width: 120, height: 120, justifyContent: 'center', alignItems: 'center' },
  coreAura: { position: 'absolute', zIndex: -1 },
  coreCircle: { width: 100, height: 100, borderRadius: 50, borderWidth: 2, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', elevation: 20, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.6, shadowRadius: 20 },
  coreGradient: { ...StyleSheet.absoluteFillObject, opacity: 0.8 },
  coreAvatar: { width: '100%', height: '100%', borderRadius: 50 },
  menuItemWrapper: { position: 'absolute', width: 80, height: 80, justifyContent: 'center', alignItems: 'center' },
  menuItem: { alignItems: 'center' },
  itemBlur: { overflow: 'hidden', justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, backgroundColor: 'rgba(255,255,255,0.03)' },
  itemGradient: { ...StyleSheet.absoluteFillObject },
  aiAvatarWrapper: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  aiAvatar: { width: 38, height: 38, borderRadius: 19 },
  aiPulse: { position: 'absolute', width: 48, height: 48, borderRadius: 24, borderWidth: 1, opacity: 0.3 },
  itemLabel: { fontSize: 8, fontWeight: '900', letterSpacing: 1, marginTop: 8, position: 'absolute', bottom: -20, textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  footer: { position: 'absolute', bottom: 140, alignItems: 'center', flexDirection: 'row', gap: 8 },
  footerText: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2, fontFamily: 'Inter_700Bold' },
  statusDot: { width: 4, height: 4, borderRadius: 2 },
  footerSubText: { color: 'rgba(255,255,255,0.2)', fontSize: 8, fontWeight: '800', letterSpacing: 1 },
  closeBtn: { position: 'absolute', bottom: 50, width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(255,255,255,0.08)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  customizeBtn: { position: 'absolute', zIndex: 100 },
  miniBlur: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  customizerContainer: { flex: 1, paddingHorizontal: 25, paddingTop: 70 },
  customizerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30 },
  customizerTitle: { color: '#fff', fontSize: 24, fontWeight: '900', letterSpacing: 3, fontFamily: 'Outfit_700Bold' },
  customizerSubtitle: { color: '#00CCFF', fontSize: 10, fontWeight: '800', letterSpacing: 2, marginTop: 4 },
  customizerDoneBtn: { width: 50, height: 50, borderRadius: 25, overflow: 'hidden' },
  doneGradient: { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
  tabContainer: { flexDirection: 'row', gap: 20, marginBottom: 25, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  tab: { paddingVertical: 8, paddingHorizontal: 4 },
  tabActive: { borderBottomWidth: 2, borderBottomColor: '#00CCFF' },
  tabText: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  tabTextActive: { color: '#fff' },
  colorPickerContainer: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 20,
  },
  colorPickerLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 15 },
  colorPickerDesc: { color: 'rgba(255,255,255,0.15)', fontSize: 8, fontWeight: '700', marginBottom: 20 },
  colorOptions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  colorDot: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: 'transparent', justifyContent: 'center', alignItems: 'center' },
  colorDotActive: { borderColor: '#fff' },
  customItem: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 16, 
    borderRadius: 24, 
    backgroundColor: 'rgba(255,255,255,0.03)', 
    borderWidth: 1, 
    borderColor: 'rgba(255,255,255,0.05)', 
    gap: 15,
    overflow: 'hidden',
    marginBottom: 10
  },
  customItemActive: { borderColor: 'rgba(255, 255, 255, 0.1)' },
  customIconContainer: { width: 48, height: 48, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  customTextContainer: { flex: 1 },
  customLabel: { fontSize: 15, fontWeight: '800', letterSpacing: 1 },
  customDesc: { color: 'rgba(255,255,255,0.3)', fontSize: 9, fontWeight: '700', letterSpacing: 1, marginTop: 2 },
  customToggle: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },
  customToggleInner: { width: 10, height: 10, borderRadius: 5 },
  onboardingOverlay: { zIndex: 1000, padding: 25, justifyContent: 'center', alignItems: 'center' },
  onboardingContent: { width: '100%', paddingVertical: 50, paddingHorizontal: 30, borderRadius: 40, alignItems: 'center', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  onboardingTitle: { color: '#fff', fontSize: 24, fontWeight: '900', letterSpacing: 3, marginVertical: 25, textAlign: 'center', fontFamily: 'Outfit_700Bold' },
  onboardingTextContainer: { marginBottom: 35 },
  onboardingText: { color: 'rgba(255,255,255,0.7)', fontSize: 14, textAlign: 'center', lineHeight: 22, fontFamily: 'Inter_400Regular' },
  onboardingBtnWrapper: { width: '100%', height: 60, borderRadius: 30, overflow: 'hidden', elevation: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
  onboardingBtn: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 },
  onboardingBtnText: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  btnIcon: { opacity: 0.8 },
  scanLine: { position: 'absolute', bottom: -10, width: 80, height: 2, borderRadius: 1, opacity: 0.5 },
  integrityFooter: { marginTop: 30, flexDirection: 'row', alignItems: 'center', gap: 8 },
  integrityDot: { width: 6, height: 6, borderRadius: 3 },
  integrityText: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '900', letterSpacing: 1.5 },
  updateBadge: { position: 'absolute', top: 0, right: 0, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: '#111' },
  updatePulse: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 28, borderWidth: 1, opacity: 0.4 },
  performancePill: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  performanceText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  dimensionBar: {
    position: 'absolute',
    bottom: 200,
    flexDirection: 'row',
    gap: 10,
    width: width - 80,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  dimensionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    backgroundColor: 'rgba(255,255,255,0.02)',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6
  },
  dimensionBtnText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1
  },
  dimensionDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  dimensionalFlash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#fff',
    zIndex: 1000,
  }
});

export default CommandCenter;
