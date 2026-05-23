import i18n from '../i18n';
import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Dimensions, Alert, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useWalletStore } from '../store/useWalletStore';
import { NeuralBlur } from '../components/NeuralBlur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useStripe } from '@stripe/stripe-react-native';
import { BlurView } from 'expo-blur';

const { width } = Dimensions.get('window');
const PACK_CARD_WIDTH = width - 48;

const COIN_PACKS = [
  { id: 'pack_1', coins: 100, price: '0.99', popular: false, icon: 'molecule' },
  { id: 'pack_2', coins: 500, price: '4.99', popular: true, icon: 'atom' },
  { id: 'pack_3', coins: 1200, price: '9.99', popular: false, icon: 'infinity' },
  { id: 'pack_4', coins: 3000, price: '24.99', popular: false, icon: 'lightning-bolt' },
  { id: 'pack_5', coins: 10000, price: '79.99', popular: false, icon: 'crown' },
];

const CoinStoreScreen = ({ navigation }) => {
  const { colors, vibe, isDark } = useTheme();
  const { user } = useAuthStore();
  const { coins, purchaseCoins } = useWalletStore();
  const [loading, setLoading] = useState(false);
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  const handlePurchase = async (pack) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);

    try {
      const payMethod = Platform.OS === 'ios' ? 'Apple Pay' : 'Google Pay';
      
      // Simulate Native Sheet Logic
      setTimeout(async () => {
        try {
          await purchaseCoins(user.id, pack.coins, pack.price);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setLoading(false);
          Alert.alert(
            'MANIFESTATION COMPLETE', 
            `${pack.coins} Twin Coins have been successfully integrated into your neural wallet.`,
            [{ text: 'CONTINUE' }]
          );
        } catch (e) {
          setLoading(false);
          if (e.message.includes('FRAUD_SENTRY')) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert(
              'FRAUD SENTRY INTERVENTION', 
              'High-velocity manifestation detected. Your node has been throttled for 300s to maintain economic stability.',
              [{ text: 'STABILIZE NODE' }]
            );
          } else {
            Alert.alert('SYNC FAILED', 'Neural connection lost during transmission.');
          }
        }
      }, 1500);
    } catch (error) {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#050505', isDark ? '#1a001a' : '#f0f0f0']} style={StyleSheet.absoluteFill} />
      
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{i18n.t('twin_bank')}</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <NeuralBlur intensity={40} tint="dark" style={styles.walletCard}>
            <View style={styles.walletInfo}>
              <Text style={styles.walletLabel}>{i18n.t('current_balance')}</Text>
              <View style={styles.coinRow}>
                <MaterialCommunityIcons name="molecule" size={32} color={vibe.primary} />
                <Text style={styles.coinValue}>{coins.toLocaleString()}</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.historyBtn} onPress={() => navigation.navigate('WalletHistory')}>
              <Text style={styles.historyText}>{i18n.t('ledger')}</Text>
              <Ionicons name="receipt-outline" size={16} color="rgba(255,255,255,0.6)" />
            </TouchableOpacity>
          </NeuralBlur>

          <Text style={styles.sectionTitle}>{i18n.t('select_pack')}</Text>
          <Text style={styles.swipeHint}>Swipe to browse coin packs →</Text>

          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={PACK_CARD_WIDTH + 12}
            contentContainerStyle={styles.packSwipeRow}
            style={styles.packSwipe}
          >
            {COIN_PACKS.map((pack) => (
              <TouchableOpacity
                key={pack.id}
                style={[styles.packCard, styles.packSwipeCard, pack.popular && styles.packCardPopular]}
                onPress={() => handlePurchase(pack)}
                disabled={loading}
                activeOpacity={0.85}
              >
                <NeuralBlur intensity={25} tint="dark" style={styles.packInner}>
                  <View style={styles.packLeft}>
                    <View style={[styles.packIconContainer, { backgroundColor: vibe.primary + '15' }]}>
                      <MaterialCommunityIcons name={pack.icon} size={28} color={vibe.primary} />
                    </View>
                    <View>
                      <Text style={styles.packCoins}>{pack.coins.toLocaleString()} Coins</Text>
                      <Text style={styles.packDesc}>Manifestation Grade {pack.id.slice(-1)}</Text>
                    </View>
                  </View>

                  <View style={styles.packRight}>
                    {pack.popular && (
                      <LinearGradient colors={[vibe.primary, vibe.secondary]} style={styles.popularBadge}>
                        <Text style={styles.popularText}>{i18n.t('peak_synergy')}</Text>
                      </LinearGradient>
                    )}
                    <View style={styles.priceContainer}>
                      <Text style={styles.priceLabel}>{i18n.t('manifest_for')}</Text>
                      <Text style={[styles.priceText, { color: vibe.secondary }]}>${pack.price}</Text>
                    </View>
                  </View>
                </NeuralBlur>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.nativePayRow}>
             <TouchableOpacity style={styles.nativePayBtn} onPress={() => Alert.alert('APPLE PAY', 'Ready for manifestation.')}>
                <BlurView intensity={20} tint="light" style={styles.nativePayBlur}>
                   <MaterialCommunityIcons name="apple" size={20} color="#fff" />
                   <Text style={styles.nativePayText}>{i18n.t('apple_pay')}</Text>
                </BlurView>
             </TouchableOpacity>
             <TouchableOpacity style={styles.nativePayBtn} onPress={() => Alert.alert('GOOGLE PAY', 'Ready for manifestation.')}>
                <BlurView intensity={20} tint="light" style={styles.nativePayBlur}>
                   <MaterialCommunityIcons name="google" size={18} color="#fff" />
                   <Text style={styles.nativePayText}>{i18n.t('google_pay')}</Text>
                </BlurView>
             </TouchableOpacity>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>{i18n.t('secure_transaction_authorized_by_neural_')}</Text>
            <View style={styles.stripeRow}>
              <MaterialCommunityIcons name="shield-check" size={14} color="rgba(255,255,255,0.4)" />
              <Text style={styles.stripeText}>{i18n.t('encrypted_via_stripe_gateway')}</Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>

      {loading && (
        <View style={styles.loaderOverlay}>
          <ActivityIndicator size="large" color={vibe.primary} />
          <Text style={styles.loaderText}>{i18n.t('manifesting_credits')}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    height: 60,
  },
  headerTitle: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 4 },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  scrollContent: { padding: 20, paddingBottom: 100 },
  walletCard: {
    padding: 25,
    borderRadius: 30,
    marginBottom: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  walletLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 8 },
  coinRow: { flexDirection: 'row', alignItems: 'center' },
  coinValue: { color: '#fff', fontSize: 36, fontWeight: '900', marginLeft: 12 },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  historyText: { color: 'rgba(255,255,255,0.6)', fontSize: 12, fontWeight: '700', marginRight: 6 },
  sectionTitle: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '900', letterSpacing: 3, marginBottom: 8, marginLeft: 5 },
  swipeHint: {
    color: 'rgba(255,255,255,0.35)',
    fontSize: 9,
    fontWeight: '700',
    marginBottom: 12,
    marginLeft: 5,
  },
  packSwipe: {
    marginBottom: 8,
  },
  packSwipeRow: {
    gap: 12,
    paddingRight: 20,
  },
  packCard: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  packSwipeCard: {
    width: PACK_CARD_WIDTH,
  },
  packCardPopular: {
    borderWidth: 1,
    borderColor: 'rgba(255,51,153,0.5)',
  },
  packInner: {
    padding: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  packLeft: { flexDirection: 'row', alignItems: 'center' },
  packIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  packCoins: { color: '#fff', fontSize: 18, fontWeight: '900' },
  packDesc: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: '600' },
  packRight: { alignItems: 'flex-end' },
  priceTag: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 12,
  },
  priceText: { fontSize: 16, fontWeight: '900' },
  popularBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 6,
  },
  popularText: { color: '#000', fontSize: 7, fontWeight: '900', letterSpacing: 1 },
  priceContainer: { alignItems: 'flex-end' },
  priceLabel: { color: 'rgba(255,255,255,0.3)', fontSize: 8, fontWeight: '900', marginBottom: 2 },
  nativePayRow: { flexDirection: 'row', gap: 12, marginTop: 20 },
  nativePayBtn: { flex: 1, height: 50, borderRadius: 15, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  nativePayBlur: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  nativePayText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  footer: { marginTop: 40, alignItems: 'center', paddingBottom: 40 },
  footerText: { color: 'rgba(255,255,255,0.3)', fontSize: 10, textAlign: 'center', lineHeight: 16, maxWidth: '80%' },
  stripeRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  stripeText: { color: 'rgba(255,255,255,0.2)', fontSize: 9, fontWeight: '700', marginLeft: 4, letterSpacing: 1 },
  loaderOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center', zIndex: 1000 },
  loaderText: { color: '#fff', fontSize: 11, fontWeight: '900', letterSpacing: 4, marginTop: 20 },
});

export default CoinStoreScreen;
