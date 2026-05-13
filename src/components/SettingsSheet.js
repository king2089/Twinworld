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
  useWindowDimensions
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useHapticStore } from '../services/hapticService';
import * as LocalAuthentication from 'expo-local-authentication';
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import { supabase } from '../utils/supabase';
import { notificationService } from '../services/notificationService';

const SETTING_CATEGORIES = [
  { id: 'identity', icon: 'person-outline', label: 'IDENTITY', color: '#00CCFF' },
  { id: 'artist', icon: 'mic-outline', label: 'ARTIST', color: '#FF3399' },
  { id: 'blogger', icon: 'newspaper-outline', label: 'BLOGGER', color: '#FFCC00' },
  { id: 'haptic', icon: 'finger-print-outline', label: 'SECURITY', color: '#00FFCC' },
  { id: 'privacy', icon: 'eye-off-outline', label: 'PRIVACY', color: '#FFCC00' },
  { id: 'system', icon: 'settings-outline', label: 'SYSTEM', color: '#7B2FFF' },
  { id: 'legal', icon: 'document-text-outline', label: 'LEGAL', color: '#00FF99' },
  { id: 'access', icon: 'power-outline', label: 'ACCESS', color: '#FF453a' },
];

const SettingItem = ({ icon, label, action, color, colors, rightElement = null }) => (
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
      <Ionicons name={icon} size={22} color={color || colors.textPrimary} />
      <Text style={[styles.optionLabel, { color: color || colors.textPrimary }]}>{label}</Text>
    </View>
    {rightElement || <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.3)" />}
  </TouchableOpacity>
);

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
  onSystemsStatus,
  onUpdateCommandCenter,
  onTestSync,
  navigation
}) => {
  const { width, height } = useWindowDimensions();
  const { colors, isDark, setTheme, vibe } = useTheme();
  const { user, profile, updateProfile } = useAuthStore();
  const { profile: hapticProfile, setProfile: setHapticProfile } = useHapticStore();
  const insets = useSafeAreaInsets();
  
  const RADIUS = width * 0.38;
  const [activeCategory, setActiveCategory] = useState(null); 
  const animValue = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(height)).current;

  useEffect(() => {
    if (visible) {
      setActiveCategory(null);
      Animated.parallel([
        Animated.spring(slideAnim, { toValue: 0, friction: 8, useNativeDriver: true }),
        Animated.spring(animValue, { toValue: 1, friction: 8, useNativeDriver: true })
      ]).start();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    } else {
      Animated.timing(slideAnim, { toValue: height, duration: 300, useNativeDriver: true }).start();
    }
  }, [visible, height]);

  const handleCategorySelect = (catId) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setActiveCategory(catId);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      "TERMINATE IDENTITY",
      "This protocol will permanently erase your neural footprint from the Twin World. This cannot be undone.",
      [
        { text: "ABORT", style: "cancel" },
        { text: "TERMINATE", style: "destructive", onPress: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }}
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
          <BlurView intensity={25} tint="dark" style={styles.nodeBlur}>
            <LinearGradient colors={[activeColor + '22', 'transparent']} style={StyleSheet.absoluteFill} />
            <Ionicons name={item.icon} size={28} color={activeColor} />
          </BlurView>
          <Animated.Text style={[styles.nodeLabel, { color: activeColor, opacity: animValue }]}>
            {item.label}
          </Animated.Text>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  const RadialView = () => (
    <View style={styles.radialContainer}>
      <View style={styles.neuralWebOverlay}>
        <View style={[styles.webRing, { width: RADIUS * 2, height: RADIUS * 2, borderColor: vibe.primary + '11' }]} />
        <View style={[styles.webRing, { width: RADIUS * 1.2, height: RADIUS * 1.2, borderColor: vibe.secondary + '08' }]} />
      </View>
      <View style={styles.centerCore}>
        <Animated.View style={[styles.corePulse, { 
          transform: [{ scale: animValue.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.2] }) }],
          opacity: animValue.interpolate({ inputRange: [0, 1], outputRange: [0, 0.4] }),
          backgroundColor: vibe.primary 
        }]} />
        <LinearGradient colors={[vibe.primary, vibe.secondary]} style={styles.coreCircle} start={{x: 0, y: 0}} end={{x: 1, y: 1}}>
          <View style={styles.coreInnerGlow} />
          <MaterialCommunityIcons name="molecule" size={60} color="#fff" />
        </LinearGradient>
      </View>
      {SETTING_CATEGORIES.map((item, index) => <CategoryNode key={item.id} item={item} index={index} />)}
      <Animated.Text style={[styles.radialHint, { opacity: animValue }]}>SYNCHRONIZING CONFIGURATION NODES</Animated.Text>
    </View>
  );

  const SubMenuView = () => (
    <View style={styles.subMenuContainer}>
      <BlurView intensity={40} tint="dark" style={styles.subMenuHeaderBlur}>
        <TouchableOpacity style={styles.backToOrbit} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setActiveCategory(null); }}>
          <Ionicons name="apps-outline" size={20} color={vibe.primary} />
          <Text style={[styles.backToOrbitText, { color: vibe.primary }]}>RETURN TO HUB</Text>
        </TouchableOpacity>
        <Text style={styles.categoryTitle}>{activeCategory?.toUpperCase()}</Text>
      </BlurView>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scrollContent, { paddingTop: 20 }]}>
        <View style={styles.holographicList}>
          {activeCategory === 'identity' && (
            <>
              <Text style={[styles.sectionHeader, { color: colors.textMuted }]}>Profile Identity</Text>
              <SettingItem icon="person-outline" label="Edit Profile" action={onEditProfile} colors={colors} />
              <SettingItem icon="cube-outline" label="Creator Portal" action={onCreatorPortal} colors={colors} />
              <SettingItem icon="stats-chart-outline" label="Neural Analytics" action={onCreatorAnalytics} colors={colors} />
              <SettingItem icon="pulse-outline" label="Frequency Pulse" action={onFrequencyPulse} colors={colors} />
            </>
          )}
          {activeCategory === 'artist' && (
            <>
              <Text style={[styles.sectionHeader, { color: colors.textMuted }]}>Artist Protocols</Text>
              <SettingItem icon="radio-outline" label="Artist Mode" action={async () => {
                const newState = !profile?.artist_mode_active;
                await updateProfile({ ...profile, artist_mode_active: newState });
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: profile?.artist_mode_active ? '#FF3399' : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: profile?.artist_mode_active ? 20 : 0 }] }]} />
                </View>
              } />
              <SettingItem icon="mic-outline" label="Artist Portal" action={onArtistPortal} colors={colors} />
            </>
          )}
          {activeCategory === 'blogger' && (
            <>
              <Text style={[styles.sectionHeader, { color: colors.textMuted }]}>Blogger Protocols</Text>
              <SettingItem icon="grid-outline" label="Blogger Dashboard" action={() => navigation.navigate('BloggerDashboard')} colors={colors} />
              <SettingItem icon="flash-outline" label="Synergy Optimization" action={() => {}} colors={colors} />
              <SettingItem icon="reader-outline" label="Content Guidelines" action={onGuidelines} colors={colors} />
            </>
          )}
          {activeCategory === 'haptic' && (
            <>
              <Text style={[styles.sectionHeader, { color: colors.textMuted }]}>Neural Security</Text>
              <SettingItem 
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

              <Text style={[styles.sectionHeader, { color: colors.textMuted, marginTop: 20 }]}>Spatial Haptics</Text>
              <View style={styles.hapticProfileGrid}>
                {['serene', 'kinetic', 'aggressive'].map(p => (
                  <TouchableOpacity key={p} style={[styles.hapticPill, hapticProfile === p && { backgroundColor: vibe.primary }]} onPress={() => { setHapticProfile(p); setTimeout(() => useHapticStore.getState().trigger('success'), 100); }}>
                    <Text style={[styles.hapticPillText, hapticProfile === p && { color: '#000' }]}>{p.toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <SettingItem icon="pulse-outline" label="Intensity Calibration" action={() => {}} colors={colors} />
            </>
          )}
          {activeCategory === 'system' && (
            <>
              <Text style={[styles.sectionHeader, { color: colors.textMuted }]}>Dimensional Core</Text>
              <SettingItem icon="sync-outline" label="Registry Audit" action={onUpdateCommandCenter} colors={colors} />
              {user?.id === '6c845bf5-9005-4f40-a193-471241951551' && (
                <TouchableOpacity onLongPress={() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); Alert.alert('GOD MODE ACTIVE', 'Dimensional terminal unlocked.'); }} delayLongPress={2000}>
                  <SettingItem icon="terminal-outline" label="System Terminal" action={() => {}} colors={colors} />
                </TouchableOpacity>
              )}
              <SettingItem icon="flask-outline" label="Neural Lab (Experimental)" action={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy); navigation.navigate('NeuralLab'); }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: vibe.primary }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: 20 }] }]} />
                </View>
              } />
              <SettingItem icon="notifications-outline" label="Push Notifications" action={async () => {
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
              <SettingItem icon="flash-outline" label="Test Neural Sync" action={onTestSync} colors={colors} />
              <SettingItem icon="help-circle-outline" label="Help Center" action={onHelpCenter} colors={colors} />
            </>
          )}
          {activeCategory === 'privacy' && (
            <>
              <Text style={[styles.sectionHeader, { color: colors.textMuted }]}>Neural Stealth</Text>
              <SettingItem icon="eye-off-outline" label="Incognito Mode" action={async () => {
                const newState = !profile?.incognito_mode;
                await updateProfile({ ...profile, incognito_mode: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: profile?.incognito_mode ? '#FFCC00' : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: profile?.incognito_mode ? 20 : 0 }] }]} />
                </View>
              } />
              <SettingItem icon="shield-outline" label="Private Profile" action={async () => {
                const newState = !profile?.is_private_profile;
                await updateProfile({ ...profile, is_private_profile: newState });
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }} colors={colors} rightElement={
                <View style={[styles.toggleTrack, { backgroundColor: profile?.is_private_profile ? vibe.primary : 'rgba(255,255,255,0.1)' }]}>
                  <Animated.View style={[styles.toggleThumb, { transform: [{ translateX: profile?.is_private_profile ? 20 : 0 }] }]} />
                </View>
              } />
              <SettingItem icon="ban-outline" label="Blocked Nodes" action={() => navigation.navigate('BlockedNodes')} colors={colors} />
              <SettingItem icon="text-outline" label="Muted Neural Keywords" action={() => {}} colors={colors} />
              <SettingItem icon="lock-closed-outline" label="Privacy Settings" action={onPrivacySettings} colors={colors} />
            </>
          )}
          {activeCategory === 'legal' && (
            <>
              <Text style={[styles.sectionHeader, { color: colors.textMuted }]}>Legal Artifacts</Text>
              <SettingItem icon="document-text-outline" label="Terms of Service" action={onTOS} colors={colors} />
              <SettingItem icon="shield-checkmark-outline" label="Privacy Policy" action={onPrivacy} colors={colors} />
              <SettingItem icon="people-outline" label="Community Guidelines" action={onGuidelines} colors={colors} />
            </>
          )}
          {activeCategory === 'access' && (
            <>
              <Text style={[styles.sectionHeader, { color: colors.textMuted }]}>Access Terminal</Text>
              <TouchableOpacity style={styles.signOutBtn} onPress={onSignOut}>
                <LinearGradient colors={['rgba(255,69,58,0.2)', 'rgba(255,69,58,0.05)']} style={styles.signOutGradient}>
                  <Text style={styles.signOutText}>TERMINATE SESSION</Text>
                </LinearGradient>
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteAccountLink} onPress={handleDeleteAccount}>
                <Text style={styles.deleteAccountText}>Delete Account Protocol</Text>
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
        <BlurView intensity={95} tint="dark" style={StyleSheet.absoluteFill}>
          <View style={[styles.ambientGlow, { top: -100, left: -100, backgroundColor: vibe.primary + '15' }]} />
          <View style={[styles.ambientGlow, { bottom: -100, right: -100, backgroundColor: vibe.secondary + '15' }]} />
          <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
            <View style={styles.headerTitleWrapper}>
               <View style={[styles.headerStatusDot, { backgroundColor: vibe.accent }]} />
               <Text style={styles.headerTitle}>NEURAL CONFIG V2.1</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <BlurView intensity={20} tint="light" style={styles.closeBlur}><Ionicons name="close" size={24} color="#fff" /></BlurView>
            </TouchableOpacity>
          </View>
          {activeCategory ? <SubMenuView /> : <RadialView />}
          <View style={[styles.footerStatus, { paddingBottom: insets.bottom + 10 }]}>
             <Text style={styles.footerStatusText}>STABLE SYNC • {user?.email?.toUpperCase()}</Text>
          </View>
        </BlurView>
      </Animated.View>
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
  centerCore: { width: 140, height: 140, justifyContent: 'center', alignItems: 'center' },
  corePulse: { ...StyleSheet.absoluteFillObject, borderRadius: 70 },
  coreCircle: { width: 110, height: 110, borderRadius: 55, justifyContent: 'center', alignItems: 'center', elevation: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.5, shadowRadius: 15 },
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
});

export default SettingsSheet;
