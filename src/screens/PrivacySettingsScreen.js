import i18n from '../i18n';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Slider from '@react-native-community/slider';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import { useTheme } from '../hooks/useTheme';
import { supabase } from '../utils/supabase';
import { useAuthStore } from '../store/useAuthStore';

const SettingItem = ({ icon, title, subtitle, value, onToggle, type = 'toggle', onPress, color }) => {
  const { colors } = useTheme();
  
  return (
    <TouchableOpacity 
      style={[styles.item, { backgroundColor: 'rgba(255,255,255,0.03)', borderColor: 'rgba(255,255,255,0.05)', borderWidth: 1 }]} 
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={[styles.itemIconContainer, { backgroundColor: (color || colors.primary) + '11' }]}>
        <Ionicons name={icon} size={20} color={color || colors.primary} />
      </View>
      <View style={styles.itemContent}>
        <Text style={[styles.itemTitle, { color: '#fff' }]}>{title}</Text>
        {subtitle && <Text style={[styles.itemSubtitle, { color: 'rgba(255,255,255,0.4)' }]}>{subtitle}</Text>}
      </View>
      {type === 'toggle' ? (
        <Switch 
          value={value} 
          onValueChange={onToggle}
          trackColor={{ false: '#333', true: '#FF3399' }}
          thumbColor="#fff"
        />
      ) : (
        <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.2)" />
      )}
    </TouchableOpacity>
  );
};

const PrivacySettingsScreen = ({ navigation }) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  
  // Privacy State
  const [incognito, setIncognito] = useState(false);
  const [neuralGuard, setNeuralGuard] = useState(true);
  const [hapticIntensity, setHapticIntensity] = useState(0.8);
  const [autoSync, setAutoSync] = useState(true);
  const [loading, setLoading] = useState(true);
  const [dmPermission, setDmPermission] = useState('everyone');
  const [showDmModal, setShowDmModal] = useState(false);

  useEffect(() => {
    if (user) {
      fetchSettings();
    }
  }, [user]);

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('incognito_mode, neural_guard_active, haptic_intensity, auto_sync_enabled, dm_permissions')
        .eq('id', user.id)
        .maybeSingle();
      
      if (error) throw error;
      
      if (data) {
        setIncognito(data.incognito_mode);
        setNeuralGuard(data.neural_guard_active);
        setHapticIntensity(data.haptic_intensity);
        setAutoSync(data.auto_sync_enabled);
        
        // Resilient fetch for new columns
        if ('dm_permissions' in data) {
          setDmPermission(data.dm_permissions || 'everyone');
        }
      }
    } catch (err) {
      console.error('Error fetching settings:', err);
    } finally {
      setLoading(false);
    }
  };

  const updateSetting = async (key, value) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ [key]: value })
        .eq('id', user.id);
      
      if (error) throw error;
    } catch (err) {
      console.error(`Error updating ${key}:`, err);
    }
  };

  const handleToggle = (setter, key, val) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setter(val);
    updateSetting(key, val);
  };

  const handleDmSelect = (option) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setDmPermission(option);
    updateSetting('dm_permissions', option);
    setShowDmModal(false);
  };

  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      <LinearGradient colors={['#0a0a0a', '#000']} style={StyleSheet.absoluteFill} />
      
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={28} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>PRIVACY <Text style={{ color: '#00CCFF' }}>{i18n.t('shield')}</Text></Text>
        <TouchableOpacity style={styles.headerAction}>
          <Ionicons name="shield-checkmark" size={24} color="#00CCFF" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Shield Visualizer */}
        <View style={styles.shieldNode}>
          <LinearGradient
            colors={['rgba(0, 204, 255, 0.1)', 'rgba(255, 51, 153, 0.05)']}
            style={styles.shieldGradient}
          />
          <View style={styles.shieldIconContainer}>
            <Ionicons name="finger-print" size={40} color="#FF3399" />
            <View style={styles.shieldPulse} />
          </View>
          <View style={styles.shieldInfo}>
            <Text style={styles.shieldStatus}>PROTECTION: <Text style={{ color: '#00CCFF' }}>{i18n.t('calibrated')}</Text></Text>
            <View style={styles.shieldBarBg}>
              <LinearGradient 
                colors={['#FF3399', '#00CCFF']} 
                style={[styles.shieldBarFill, { width: '92%' }]}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
              />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{i18n.t('neural_guard')}</Text>
          <SettingItem 
            icon="shield-checkmark-outline" 
            title="Active Shield" 
            subtitle="AI protection against external sync attempts."
            value={neuralGuard}
            onToggle={(v) => handleToggle(setNeuralGuard, 'neural_guard_active', v)}
            color="#00CCFF"
          />
          <SettingItem 
            icon="eye-off-outline" 
            title="Incognito Node" 
            subtitle="Explore the network without leaving a trace."
            value={incognito}
            onToggle={(v) => handleToggle(setIncognito, 'incognito_mode', v)}
            color="#FF3399"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{i18n.t('system_calibration')}</Text>
          <View style={styles.sliderCard}>
            <View style={styles.sliderHeader}>
              <View style={styles.sliderTitleRow}>
                <Ionicons name="pulse" size={20} color="#00CCFF" />
                <Text style={styles.sliderLabel}>{i18n.t('haptic_intensity')}</Text>
              </View>
              <Text style={styles.sliderValue}>{Math.round(hapticIntensity * 100)}%</Text>
            </View>
            <Slider
              style={{ width: '100%', height: 40 }}
              minimumValue={0}
              maximumValue={1}
              value={hapticIntensity}
              onValueChange={(v) => {
                setHapticIntensity(v);
                if (Math.round(v * 10) % 2 === 0) {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }
              }}
              onSlidingComplete={(v) => updateSetting('haptic_intensity', v)}
              minimumTrackTintColor="#00CCFF"
              maximumTrackTintColor="rgba(255,255,255,0.1)"
              thumbTintColor="#fff"
            />
          </View>
          <SettingItem 
            icon="sync-outline" 
            title="Auto-Sync" 
            subtitle="Keep your dimensional data updated in real-time."
            value={autoSync}
            onToggle={(v) => handleToggle(setAutoSync, 'auto_sync_enabled', v)}
            color="#7B2FFF"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{i18n.t('connections')}</Text>
          <SettingItem 
            icon="ban" 
            title="Blocked Nodes" 
            subtitle="Isolate specific entities from your frequency."
            type="link"
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              navigation.navigate('BlockedNodes');
            }}
          />
          <SettingItem 
            icon="mail-unread-outline" 
            title="DM Pulse Permissions" 
            subtitle={`Filtered to: ${dmPermission.toUpperCase()}`}
            type="link"
            onPress={() => setShowDmModal(true)}
          />
          <SettingItem 
            icon="laptop-outline" 
            title="Active Frequency Nodes" 
            subtitle="Manage devices currently synced to your node."
            type="link"
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              navigation.navigate('FrequencyNodes');
            }}
            color="#FFCC00"
          />
          <SettingItem 
            icon="key-outline" 
            title="Neural Handshake" 
            subtitle="Pair a new device via frequency code."
            type="link"
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              navigation.navigate('NeuralHandshake');
            }}
            color="#34C759"
          />
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>{i18n.t('twin_world_security_protocols_are_active')}</Text>
        </View>
      </ScrollView>

      {/* DM Permission Modal */}
      {showDmModal && (
        <View style={styles.modalOverlay}>
          <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setShowDmModal(false)} />
          <View style={[styles.modalContent, { backgroundColor: '#111' }]}>
            <Text style={styles.modalTitle}>{i18n.t('dm_permissions')}</Text>
            <Text style={styles.modalSubtitle}>{i18n.t('calibrate_your_messaging_frequency')}</Text>
            
            <TouchableOpacity 
              style={[styles.modalOption, dmPermission === 'everyone' && styles.modalOptionActive]}
              onPress={() => handleDmSelect('everyone')}
            >
              <Text style={[styles.modalOptionText, dmPermission === 'everyone' && { color: '#00CCFF' }]}>{i18n.t('open_frequency_everyone')}</Text>
              {dmPermission === 'everyone' && <Ionicons name="checkmark-circle" size={20} color="#00CCFF" />}
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.modalOption, dmPermission === 'followers' && styles.modalOptionActive]}
              onPress={() => handleDmSelect('followers')}
            >
              <Text style={[styles.modalOptionText, dmPermission === 'followers' && { color: '#00CCFF' }]}>{i18n.t('followers_only')}</Text>
              {dmPermission === 'followers' && <Ionicons name="checkmark-circle" size={20} color="#00CCFF" />}
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.modalOption, dmPermission === 'mutuals' && styles.modalOptionActive]}
              onPress={() => handleDmSelect('mutuals')}
            >
              <Text style={[styles.modalOptionText, dmPermission === 'mutuals' && { color: '#00CCFF' }]}>{i18n.t('mutual_nodes_only')}</Text>
              {dmPermission === 'mutuals' && <Ionicons name="checkmark-circle" size={20} color="#00CCFF" />}
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setShowDmModal(false)}>
              <Text style={styles.modalCloseText}>{i18n.t('dismiss')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 3,
  },
  headerAction: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 100,
  },
  shieldNode: {
    height: 120,
    borderRadius: 24,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    marginBottom: 32,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  shieldGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  shieldIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 51, 153, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  shieldPulse: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 153, 0.2)',
  },
  shieldInfo: {
    flex: 1,
    marginLeft: 20,
  },
  shieldStatus: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
    color: '#fff',
    marginBottom: 12,
  },
  shieldBarBg: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  shieldBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginBottom: 16,
    marginLeft: 4,
    textTransform: 'uppercase',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    marginBottom: 8,
  },
  itemIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  itemContent: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  itemSubtitle: {
    fontSize: 11,
    marginTop: 2,
  },
  sliderCard: {
    padding: 20,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 12,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sliderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sliderLabel: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    color: '#fff',
  },
  sliderValue: {
    fontSize: 12,
    fontWeight: '900',
    color: '#00CCFF',
  },
  footer: {
    marginTop: 40,
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  footerText: {
    color: 'rgba(255,255,255,0.2)',
    fontSize: 10,
    textAlign: 'center',
    lineHeight: 18,
    fontStyle: 'italic',
    marginBottom: 20,
  },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 1000,
  },
  modalContent: {
    width: '100%',
    borderRadius: 32,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  modalTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
  },
  modalSubtitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.03)',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  modalOptionActive: {
    borderColor: 'rgba(0, 204, 255, 0.3)',
    backgroundColor: 'rgba(0, 204, 255, 0.05)',
  },
  modalOptionText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  modalCloseBtn: {
    marginTop: 12,
    padding: 16,
    alignItems: 'center',
  },
  modalCloseText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
  },
});

export default PrivacySettingsScreen;
