import i18n from '../i18n';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Alert,
  ActivityIndicator,
  Platform,
  TextInput,
  Modal,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import * as LocalAuthentication from 'expo-local-authentication';
import { useAuthStore } from '../store/useAuthStore';
import { useWalletStore } from '../store/useWalletStore';
import { SYSTEM_SETTINGS } from '../config/systemSettings';

const { width } = Dimensions.get('window');
const PACK_CARD_WIDTH = width - 48;
const CHIP_WIDTH = 88;

const PALETTE = {
  yellow: '#FFD54F',
  yellowDeep: '#FFC107',
  blue: '#00B4FF',
  blueDeep: '#0091EA',
  pink: '#FF3399',
  pinkDeep: '#FF6EC7',
  bg: '#0a0612',
};

const COIN_PACKS = [
  { id: 'pack_1', coins: 100, price: '0.99', popular: false, icon: 'molecule', accent: PALETTE.blue },
  { id: 'pack_2', coins: 500, price: '4.99', popular: true, icon: 'atom', accent: PALETTE.pink },
  { id: 'pack_3', coins: 1200, price: '9.99', popular: false, icon: 'infinity', accent: PALETTE.yellow },
  { id: 'pack_4', coins: 3000, price: '24.99', popular: false, icon: 'lightning-bolt', accent: PALETTE.blue },
  { id: 'pack_5', coins: 10000, price: '79.99', popular: false, icon: 'crown', accent: PALETTE.pink },
];

const isCreatorEconomyProfile = (profile) => !!(
  profile?.is_creator || profile?.creator_mode_active ||
  profile?.is_artist || profile?.artist_mode_active ||
  profile?.is_blogger || profile?.blogger_mode_active
);

const isHubCoinsEligible = (profile, user) => {
  if (!profile && !user) return false;
  const isOwner = profile?.id === SYSTEM_SETTINGS.OWNER_ID
    || user?.id === SYSTEM_SETTINGS.OWNER_ID
    || profile?.username?.toLowerCase() === 'kendall';
  return isCreatorEconomyProfile(profile) || isOwner;
};

const CoinsScreen = ({ navigation }) => {
  const user = useAuthStore(state => state?.user);
  const profile = useAuthStore(state => state?.profile);
  const coins = useWalletStore(state => state?.coins ?? 0);
  const earnings = useWalletStore(state => state?.earnings ?? 0);
  const fetchWallet = useWalletStore(state => state?.fetchWallet);
  const purchaseCoins = useWalletStore(state => state?.purchaseCoins);
  const swapTwinCredits = useWalletStore(state => state?.swapTwinCredits);

  const [loading, setLoading] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);
  const [convertAmount, setConvertAmount] = useState('');
  const [activePreset, setActivePreset] = useState(0);

  const eligible = isHubCoinsEligible(profile, user);

  useEffect(() => {
    if (!eligible) {
      navigation.replace('Wallet');
      return;
    }
    if (user?.id) fetchWallet?.(user.id);
  }, [eligible, user?.id, fetchWallet, navigation]);

  const usdEstimate = useMemo(() => (coins * 0.01).toFixed(2), [coins]);

  const convertPresets = useMemo(() => {
    if (!coins || coins < 500) return [{ label: 'MIN', value: 500 }];
    const unique = new Map();
    [
      { label: '500', value: 500 },
      { label: '25%', value: Math.max(500, Math.floor(coins * 0.25)) },
      { label: '50%', value: Math.max(500, Math.floor(coins / 2)) },
      { label: 'MAX', value: coins },
    ].forEach((p) => unique.set(p.value, p));
    return Array.from(unique.values());
  }, [coins]);

  const convertError = useCallback(() => {
    const amt = parseInt(convertAmount, 10);
    if (convertAmount === '') return 'Enter an amount';
    if (isNaN(amt) || amt < 500) return 'Minimum 500 coins to convert';
    if (amt > coins) return `Exceeds balance (${coins.toLocaleString()})`;
    return null;
  }, [convertAmount, coins]);

  const handlePurchase = async (pack) => {
    if (!user?.id) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);
    try {
      await new Promise((r) => setTimeout(r, 1200));
      await purchaseCoins(user.id, pack.coins, pack.price);
      await fetchWallet(user.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'COINS ADDED',
        `${pack.coins.toLocaleString()} coins are now in your balance.`,
        [{ text: 'OK' }]
      );
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('PURCHASE FAILED', e.message || 'Could not complete purchase.');
    } finally {
      setLoading(false);
    }
  };

  const handleConvert = async () => {
    const err = convertError();
    if (err) {
      Alert.alert('CONVERT', err);
      return;
    }
    const amt = parseInt(convertAmount, 10);
    if (!user?.id) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setLoading(true);
    setConvertOpen(false);

    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (hasHardware && isEnrolled) {
        const auth = await LocalAuthentication.authenticateAsync({
          promptMessage: `Convert ${amt.toLocaleString()} coins`,
          fallbackLabel: 'Use passcode',
        });
        if (!auth.success) {
          setLoading(false);
          return;
        }
      }

      const usdValue = amt * 0.01;
      await swapTwinCredits(user.id, amt, usdValue);
      await fetchWallet(user.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'CONVERTED',
        `${amt.toLocaleString()} coins → $${usdValue.toFixed(2)} USD. Settled earnings: $${(earnings + usdValue).toFixed(2)}`
      );
    } catch (e) {
      Alert.alert('CONVERT FAILED', e.message || 'Ledger rejected this swap.');
    } finally {
      setLoading(false);
    }
  };

  if (!eligible) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator color={PALETTE.pink} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[PALETTE.bg, '#12081f', '#0d1028', PALETTE.bg]}
        locations={[0, 0.35, 0.7, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.orb, styles.orbYellow]} />
      <View style={[styles.orb, styles.orbBlue]} />
      <View style={[styles.orb, styles.orbPink]} />

      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={12}>
            <Ionicons name="chevron-back" size={26} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>COINS</Text>
          <TouchableOpacity onPress={() => navigation.navigate('WalletHistory')} style={styles.ledgerBtn}>
            <Ionicons name="receipt-outline" size={22} color={PALETTE.yellow} />
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <LinearGradient
            colors={[PALETTE.yellow + '44', PALETTE.pink + '33', PALETTE.blue + '44']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.balanceShell}
          >
            <BlurView intensity={35} tint="dark" style={styles.balanceCard}>
              <View style={styles.balanceTop}>
                <MaterialCommunityIcons name="circle-multiple" size={36} color={PALETTE.yellow} />
                <View style={styles.balanceTextCol}>
                  <Text style={styles.balanceLabel}>{i18n.t('current_balance')}</Text>
                  <Text style={styles.balanceValue}>{coins.toLocaleString()}</Text>
                </View>
              </View>
              <View style={styles.balanceMeta}>
                <View style={[styles.metaPill, { borderColor: PALETTE.blue + '88' }]}>
                  <Text style={[styles.metaPillText, { color: PALETTE.blue }]}>≈ ${usdEstimate} USD</Text>
                </View>
                <View style={[styles.metaPill, { borderColor: PALETTE.pink + '88' }]}>
                  <Text style={[styles.metaPillText, { color: PALETTE.pink }]}>
                    ${earnings.toFixed(2)} settled
                  </Text>
                </View>
              </View>
            </BlurView>
          </LinearGradient>

          <Text style={styles.sectionLabel}>QUICK ACTIONS</Text>
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.actionTile} onPress={() => setConvertOpen(true)} activeOpacity={0.85}>
              <LinearGradient colors={[PALETTE.blue, PALETTE.blueDeep]} style={styles.actionGrad}>
                <MaterialCommunityIcons name="swap-horizontal" size={22} color="#fff" />
                <Text style={styles.actionText}>CONVERT</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionTile}
              onPress={() => navigation.navigate('FanTipping')}
              activeOpacity={0.85}
            >
              <LinearGradient colors={[PALETTE.pink, PALETTE.pinkDeep]} style={styles.actionGrad}>
                <MaterialCommunityIcons name="gift-outline" size={22} color="#fff" />
                <Text style={styles.actionText}>GIFT</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionTile}
              onPress={() => navigation.navigate('Wallet')}
              activeOpacity={0.85}
            >
              <LinearGradient colors={[PALETTE.yellow, PALETTE.yellowDeep]} style={styles.actionGrad}>
                <MaterialCommunityIcons name="wallet-outline" size={22} color="#1a0a14" />
                <Text style={[styles.actionText, { color: '#1a0a14' }]}>WALLET</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionLabel}>{i18n.t('select_pack')}</Text>
          <Text style={styles.hint}>Buy coins to gift fans, creators, and artists →</Text>

          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={PACK_CARD_WIDTH + 12}
            contentContainerStyle={styles.packRow}
          >
            {COIN_PACKS.map((pack) => (
              <TouchableOpacity
                key={pack.id}
                style={[styles.packCard, pack.popular && { borderColor: PALETTE.pink }]}
                onPress={() => handlePurchase(pack)}
                disabled={loading}
                activeOpacity={0.88}
              >
                <BlurView intensity={28} tint="dark" style={styles.packInner}>
                  <View style={[styles.packIconWrap, { backgroundColor: pack.accent + '22' }]}>
                    <MaterialCommunityIcons name={pack.icon} size={28} color={pack.accent} />
                  </View>
                  <View style={styles.packBody}>
                    <Text style={styles.packCoins}>{pack.coins.toLocaleString()} coins</Text>
                    {pack.popular && (
                      <LinearGradient colors={[PALETTE.pink, PALETTE.yellow]} style={styles.popularBadge}>
                        <Text style={styles.popularText}>{i18n.t('peak_synergy')}</Text>
                      </LinearGradient>
                    )}
                  </View>
                  <Text style={[styles.packPrice, { color: pack.accent }]}>${pack.price}</Text>
                </BlurView>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <BlurView intensity={20} tint="dark" style={styles.giftNote}>
            <MaterialCommunityIcons name="information-outline" size={18} color={PALETTE.yellow} />
            <Text style={styles.giftNoteText}>
              Send gifts during live streams, video calls, and stories. Creators receive 80% of gifted coins.
            </Text>
          </BlurView>

          <View style={styles.footer}>
            <MaterialCommunityIcons name="shield-check" size={14} color="rgba(255,255,255,0.35)" />
            <Text style={styles.footerText}>{i18n.t('encrypted_via_stripe_gateway')}</Text>
          </View>
        </ScrollView>
      </SafeAreaView>

      <Modal visible={convertOpen} transparent animationType="slide" onRequestClose={() => setConvertOpen(false)}>
        <KeyboardAvoidingView
          style={styles.modalRoot}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setConvertOpen(false)} />
          <BlurView intensity={60} tint="dark" style={styles.convertSheet}>
            <LinearGradient
              colors={[PALETTE.blue + '55', PALETTE.pink + '44', PALETTE.yellow + '33']}
              style={StyleSheet.absoluteFill}
            />
            <Text style={styles.convertTitle}>CONVERT COINS</Text>
            <Text style={styles.convertSub}>
              {i18n.t('convert_accumulated_twin_credits_into_se')}
            </Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetRow}>
              {convertPresets.map((p, i) => (
                <TouchableOpacity
                  key={`${p.label}-${p.value}`}
                  style={[styles.presetChip, activePreset === i && styles.presetChipActive]}
                  onPress={() => {
                    setActivePreset(i);
                    setConvertAmount(String(p.value));
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <Text style={[styles.presetChipText, activePreset === i && styles.presetChipTextActive]}>
                    {p.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TextInput
              style={styles.convertInput}
              value={convertAmount}
              onChangeText={setConvertAmount}
              keyboardType="number-pad"
              placeholder="Amount (min 500)"
              placeholderTextColor="rgba(255,255,255,0.35)"
            />
            {convertAmount ? (
              <Text style={styles.convertPreview}>
                → ${(parseInt(convertAmount, 10) * 0.01 || 0).toFixed(2)} USD
              </Text>
            ) : null}

            <TouchableOpacity
              style={[styles.convertBtn, convertError() && styles.convertBtnDisabled]}
              onPress={handleConvert}
              disabled={!!convertError() || loading}
            >
              <LinearGradient colors={[PALETTE.pink, PALETTE.blue]} style={styles.convertBtnGrad}>
                <Text style={styles.convertBtnText}>CONFIRM CONVERT</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setConvertOpen(false)} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>CANCEL</Text>
            </TouchableOpacity>
          </BlurView>
        </KeyboardAvoidingView>
      </Modal>

      {loading && (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={PALETTE.pink} />
          <Text style={styles.loaderText}>{i18n.t('manifesting_credits')}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PALETTE.bg },
  centered: { justifyContent: 'center', alignItems: 'center' },
  safe: { flex: 1 },
  orb: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 0.35,
  },
  orbYellow: {
    width: 220,
    height: 220,
    backgroundColor: PALETTE.yellow,
    top: -40,
    right: -60,
  },
  orbBlue: {
    width: 180,
    height: 180,
    backgroundColor: PALETTE.blue,
    bottom: 120,
    left: -50,
  },
  orbPink: {
    width: 160,
    height: 160,
    backgroundColor: PALETTE.pink,
    top: '42%',
    right: -30,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 56,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 6,
  },
  ledgerBtn: { width: 40, height: 40, alignItems: 'flex-end', justifyContent: 'center' },
  scroll: { paddingHorizontal: 20, paddingBottom: 48 },
  balanceShell: {
    borderRadius: 28,
    padding: 2,
    marginBottom: 28,
    overflow: 'hidden',
  },
  balanceCard: {
    borderRadius: 26,
    padding: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  balanceTop: { flexDirection: 'row', alignItems: 'center' },
  balanceTextCol: { marginLeft: 14, flex: 1 },
  balanceLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
  },
  balanceValue: {
    color: '#fff',
    fontSize: 40,
    fontWeight: '900',
    marginTop: 4,
  },
  balanceMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  metaPill: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  metaPillText: { fontSize: 11, fontWeight: '800' },
  sectionLabel: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 3,
    marginBottom: 12,
  },
  actionRow: { flexDirection: 'row', gap: 10, marginBottom: 28 },
  actionTile: { flex: 1, borderRadius: 16, overflow: 'hidden' },
  actionGrad: {
    paddingVertical: 16,
    alignItems: 'center',
    borderRadius: 16,
    gap: 6,
  },
  actionText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  hint: {
    color: 'rgba(255,255,255,0.35)',
    fontSize: 9,
    fontWeight: '700',
    marginBottom: 12,
  },
  packRow: { gap: 12, paddingRight: 20, marginBottom: 20 },
  packCard: {
    width: PACK_CARD_WIDTH,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  packInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  packIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  packBody: { flex: 1 },
  packCoins: { color: '#fff', fontSize: 17, fontWeight: '900' },
  popularBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 6,
  },
  popularText: { color: '#1a0a14', fontSize: 7, fontWeight: '900', letterSpacing: 1 },
  packPrice: { fontSize: 18, fontWeight: '900' },
  giftNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 16,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: PALETTE.yellow + '33',
    marginTop: 8,
  },
  giftNoteText: {
    flex: 1,
    color: 'rgba(255,255,255,0.65)',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 24,
  },
  footerText: {
    color: 'rgba(255,255,255,0.25)',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.55)' },
  convertSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingBottom: 36,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  convertTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 3,
    marginBottom: 8,
  },
  convertSub: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 16,
  },
  presetRow: { gap: 8, marginBottom: 14 },
  presetChip: {
    width: CHIP_WIDTH,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  presetChipActive: {
    borderColor: PALETTE.pink,
    backgroundColor: PALETTE.pink + '22',
  },
  presetChipText: { color: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: '800' },
  presetChipTextActive: { color: PALETTE.yellow },
  convertInput: {
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 14,
    padding: 16,
    color: '#fff',
    fontSize: 22,
    fontWeight: '900',
    borderWidth: 1,
    borderColor: PALETTE.blue + '55',
    marginBottom: 8,
  },
  convertPreview: {
    color: PALETTE.yellow,
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 16,
  },
  convertBtn: { borderRadius: 16, overflow: 'hidden', marginTop: 8 },
  convertBtnDisabled: { opacity: 0.45 },
  convertBtnGrad: { paddingVertical: 16, alignItems: 'center' },
  convertBtnText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  cancelBtn: { alignItems: 'center', marginTop: 14, padding: 8 },
  cancelText: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontWeight: '800' },
  loader: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(10,6,18,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  loaderText: {
    color: PALETTE.yellow,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 3,
    marginTop: 16,
  },
});

export default CoinsScreen;
