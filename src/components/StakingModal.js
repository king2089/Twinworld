import i18n from '../i18n';
import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Modal, 
  Dimensions, 
  TextInput,
  ActivityIndicator,
  Platform
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../hooks/useTheme';

const { width, height } = Dimensions.get('window');

const StakingModal = ({ visible, onClose, onStake, currentCoins }) => {
  const { vibe } = useTheme();
  const [amount, setAmount] = useState('');
  const [duration, setDuration] = useState(30);
  const [loading, setLoading] = useState(false);

  const options = [
    { label: '7 DAYS', days: 7, apy: '5%', color: '#00CCFF' },
    { label: '30 DAYS', days: 30, apy: '12%', color: vibe.primary },
    { label: '90 DAYS', days: 90, apy: '25%', color: '#FFD700' }
  ];

  const handleStake = async () => {
    const numAmount = parseInt(amount);
    if (!numAmount || numAmount <= 0) return;
    if (numAmount > currentCoins) return;

    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    
    try {
      await onStake(numAmount, duration);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onClose();
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
        
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} activeOpacity={1} />
        
        <View style={styles.container}>
          <LinearGradient
            colors={[vibe.primary + '22', '#000']}
            style={styles.modalGradient}
          >
            <View style={styles.header}>
              <Text style={styles.title}>{i18n.t('initiate_neural_stake')}</Text>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color="rgba(255,255,255,0.4)" />
              </TouchableOpacity>
            </View>

            <View style={styles.inputSection}>
              <Text style={styles.label}>{i18n.t('staking_amount')}</Text>
              <View style={styles.inputWrapper}>
                <MaterialCommunityIcons name="molecule" size={24} color={vibe.primary} />
                <TextInput
                  style={styles.input}
                  placeholder="0"
                  placeholderTextColor="rgba(255,255,255,0.2)"
                  keyboardType="numeric"
                  value={amount}
                  onChangeText={setAmount}
                  autoFocus
                />
                <TouchableOpacity onPress={() => setAmount(currentCoins.toString())}>
                  <Text style={[styles.maxBtn, { color: vibe.primary }]}>{i18n.t('max')}</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.balanceText}>AVAILABLE: {currentCoins} COINS</Text>
            </View>

            <View style={styles.durationSection}>
              <Text style={styles.label}>{i18n.t('choose_dimensional_duration')}</Text>
              <View style={styles.optionsRow}>
                {options.map((opt) => (
                  <TouchableOpacity 
                    key={opt.days}
                    style={[
                      styles.option,
                      duration === opt.days && { borderColor: opt.color, backgroundColor: opt.color + '22' }
                    ]}
                    onPress={() => {
                      setDuration(opt.days);
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    }}
                  >
                    <Text style={[styles.optionLabel, duration === opt.days && { color: opt.color }]}>{opt.label}</Text>
                    <Text style={styles.optionApy}>{opt.apy} APY</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.summaryBox}>
              <BlurView intensity={20} tint="light" style={styles.summaryBlur}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>{i18n.t('expected_yield')}</Text>
                  <Text style={[styles.summaryValue, { color: '#00FF99' }]}>
                    +{( (parseInt(amount) || 0) * (options.find(o => o.days === duration).apy.replace('%','') / 100) * (duration / 365) ).toFixed(2)} COINS
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>{i18n.t('unlock_date')}</Text>
                  <Text style={styles.summaryValue}>
                    {new Date(Date.now() + duration * 24 * 60 * 60 * 1000).toLocaleDateString()}
                  </Text>
                </View>
              </BlurView>
            </View>

            <TouchableOpacity 
              style={[styles.stakeBtn, (loading || !amount) && { opacity: 0.5 }]} 
              onPress={handleStake}
              disabled={loading || !amount}
            >
              <LinearGradient
                colors={[vibe.primary, '#FF3399']}
                start={{x:0,y:0}} end={{x:1,y:1}}
                style={styles.stakeGradient}
              >
                {loading ? (
                  <ActivityIndicator color="#000" />
                ) : (
                  <>
                    <Text style={styles.stakeBtnText}>{i18n.t('lock_assets')}</Text>
                    <MaterialCommunityIcons name="lock-plus" size={18} color="#000" />
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.footer}>
              <MaterialCommunityIcons name="shield-lock" size={14} color="rgba(255,255,255,0.3)" />
              <Text style={styles.footerText}>{i18n.t('assets_are_held_in_the_neural_vault_unti')}</Text>
            </View>
          </LinearGradient>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  container: {
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  modalGradient: { padding: 24, paddingBottom: Platform.OS === 'ios' ? 40 : 24 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 },
  title: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 4 },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  label: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '900', letterSpacing: 2, marginBottom: 12 },
  inputSection: { marginBottom: 32 },
  inputWrapper: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: 'rgba(255,255,255,0.05)', 
    borderRadius: 20, 
    paddingHorizontal: 20,
    height: 70,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  input: { flex: 1, color: '#fff', fontSize: 24, fontWeight: '900', marginLeft: 12 },
  maxBtn: { fontWeight: '900', fontSize: 12, letterSpacing: 1 },
  balanceText: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '700', marginTop: 8, textAlign: 'right' },
  durationSection: { marginBottom: 32 },
  optionsRow: { flexDirection: 'row', gap: 12 },
  option: { 
    flex: 1, 
    height: 80, 
    borderRadius: 20, 
    backgroundColor: 'rgba(255,255,255,0.05)', 
    borderWidth: 2, 
    borderColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4
  },
  optionLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900' },
  optionApy: { color: '#fff', fontSize: 16, fontWeight: '900' },
  summaryBox: { marginBottom: 32, borderRadius: 24, overflow: 'hidden' },
  summaryBlur: { padding: 20, gap: 12 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '800' },
  summaryValue: { color: '#fff', fontSize: 12, fontWeight: '900' },
  stakeBtn: { height: 70, borderRadius: 24, overflow: 'hidden' },
  stakeGradient: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  stakeBtnText: { color: '#000', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 24, opacity: 0.5 },
  footerText: { color: 'rgba(255,255,255,0.6)', fontSize: 8, fontWeight: '800', letterSpacing: 1 }
});

export default StakingModal;
