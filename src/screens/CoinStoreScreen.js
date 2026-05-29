import i18n from '../i18n';
import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Dimensions, 
  Alert, 
  ActivityIndicator, 
  Animated 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useWalletStore } from '../store/useWalletStore';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useStripe } from '@stripe/stripe-react-native';
import { BlurView } from 'expo-blur';
import { COIN_PACKS, estimateBoostReachFromPack } from '../config/coinPacks';
import { REACH_FORMULA_LABEL } from '../config/visibilityBoostConfig';
import { economicService } from '../services/economicService';
import { canAccessCoinsHub } from '../utils/walletAccess';

const { width, height } = Dimensions.get('window');

const AnimatedBlurView = Animated.createAnimatedComponent(BlurView);

const CoinStoreScreen = ({ navigation, route }) => {
  const { vibe, isDark } = useTheme();
  const { user, profile } = useAuthStore();
  const { coins, purchaseCoins, fetchWallet } = useWalletStore();
  const [loading, setLoading] = useState(false);
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const bgAnim1 = useRef(new Animated.Value(0)).current;
  const bgAnim2 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!canAccessCoinsHub(profile, user)) {
      navigation.replace('Wallet');
      return;
    }
    if (user?.id) fetchWallet(user.id);
    
    // Entrance animation
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 50, friction: 8, useNativeDriver: true })
    ]).start();

    // Background floating animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(bgAnim1, { toValue: 1, duration: 10000, useNativeDriver: true }),
        Animated.timing(bgAnim1, { toValue: 0, duration: 10000, useNativeDriver: true })
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(bgAnim2, { toValue: 1, duration: 12000, useNativeDriver: true }),
        Animated.timing(bgAnim2, { toValue: 0, duration: 12000, useNativeDriver: true })
      ])
    ).start();
  }, [user?.id, profile, navigation]);

  useEffect(() => {
    const focusPackId = route?.params?.focusPackId;
    if (!focusPackId) return;
    const pack = COIN_PACKS.find((p) => p.id === focusPackId);
    if (!pack) return;
    // Lightweight one-tap flow: show a confirm prompt and let Stripe handle payment sheet.
    const t = setTimeout(() => {
      Alert.alert(
        'Quick Recharge',
        `Buy ${pack.coins.toLocaleString()} TC for $${pack.price}?`,
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Buy', onPress: () => handlePurchase(pack) },
        ],
      );
    }, 350);
    return () => clearTimeout(t);
  }, [route?.params?.focusPackId]);

  const handlePurchase = async (pack) => {
    if (!user?.id) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);

    try {
      const result = await economicService.recharge({
        userId: user.id,
        pack,
        purchaseCoins,
        stripe: { initPaymentSheet, presentPaymentSheet },
      });

      if (result.canceled) {
        setLoading(false);
        return;
      }

      await fetchWallet(user.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'MANIFESTATION COMPLETE',
        `${pack.coins.toLocaleString()} Twin Coins are in your wallet.${result.paidViaStripe ? '' : ' (Dev ledger credit)'}`,
        [{ text: 'CONTINUE' }],
      );
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      if (economicService.isFraudError(e)) {
        Alert.alert(
          'FRAUD SENTRY INTERVENTION',
          e.message || 'High-velocity recharge blocked. Try again shortly.',
          [{ text: 'OK' }],
        );
      } else {
        Alert.alert('SYNC FAILED', e.message || 'Could not complete recharge.');
      }
    } finally {
      setLoading(false);
    }
  };

  const bgStyle1 = {
    transform: [
      { translateX: bgAnim1.interpolate({ inputRange: [0, 1], outputRange: [0, 50] }) },
      { translateY: bgAnim1.interpolate({ inputRange: [0, 1], outputRange: [0, 100] }) },
    ]
  };

  const bgStyle2 = {
    transform: [
      { translateX: bgAnim2.interpolate({ inputRange: [0, 1], outputRange: [0, -70] }) },
      { translateY: bgAnim2.interpolate({ inputRange: [0, 1], outputRange: [0, -50] }) },
    ]
  };

  return (
    <View style={styles.container}>
      {/* Animated Abstract Background */}
      <View style={StyleSheet.absoluteFill}>
        <LinearGradient colors={['#050505', '#11001c']} style={StyleSheet.absoluteFill} />
        <Animated.View style={[styles.glowOrb, { top: -100, left: -50, backgroundColor: vibe.primary }, bgStyle1]} />
        <Animated.View style={[styles.glowOrb, { bottom: -150, right: -100, backgroundColor: vibe.secondary }, bgStyle2]} />
        <BlurView intensity={100} tint="dark" style={StyleSheet.absoluteFill} />
      </View>

      <SafeAreaView style={{ flex: 1 }}>
        {/* Floating Glass Header */}
        <AnimatedBlurView 
          intensity={50} 
          tint="dark" 
          style={[
            styles.header, 
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }
          ]}
        >
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <View style={styles.iconCircle}>
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </View>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{i18n.t('twin_bank')}</Text>
          <View style={{ width: 44 }} />
        </AnimatedBlurView>

        <ScrollView 
          showsVerticalScrollIndicator={false} 
          contentContainerStyle={styles.scrollContent}
        >
          {/* Main Wallet Card */}
          <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
            <LinearGradient
              colors={['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.02)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.walletCard}
            >
              <View style={styles.walletInfo}>
                <Text style={styles.walletLabel}>{i18n.t('current_balance')}</Text>
                <View style={styles.coinRow}>
                  <LinearGradient colors={[vibe.primary, vibe.secondary]} style={styles.iconMask}>
                    <MaterialCommunityIcons name="molecule" size={36} color="#fff" />
                  </LinearGradient>
                  <Text style={styles.coinValue}>{coins.toLocaleString()}</Text>
                </View>
              </View>
              <TouchableOpacity style={styles.historyBtn} onPress={() => navigation.navigate('WalletHistory')}>
                <BlurView intensity={40} tint="dark" style={styles.historyBlur}>
                  <Text style={styles.historyText}>{i18n.t('ledger')}</Text>
                  <Ionicons name="receipt-outline" size={16} color="#fff" />
                </BlurView>
              </TouchableOpacity>
            </LinearGradient>
          </Animated.View>

          <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
            <Text style={styles.sectionTitle}>SELECT PACKAGE</Text>
            <Text style={styles.sectionHint}>{REACH_FORMULA_LABEL}</Text>
          </Animated.View>

          {/* Vertical Pack List */}
          <View style={styles.packsContainer}>
            {COIN_PACKS.map((pack, index) => {
              const isPopular = pack.popular || pack.bestValue;
              const showBonus = pack.bonusMultiplier > 1;
              return (
                <Animated.View 
                  key={pack.id} 
                  style={{ 
                    opacity: fadeAnim, 
                    transform: [{ translateY: slideAnim }] 
                  }}
                >
                  <TouchableOpacity
                    onPress={() => handlePurchase(pack)}
                    disabled={loading}
                    activeOpacity={0.7}
                    style={styles.packWrapper}
                  >
                    {isPopular && (
                      <LinearGradient
                        colors={[vibe.primary, vibe.secondary, vibe.primary]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.popularBorder}
                      />
                    )}
                    
                    <BlurView 
                      intensity={isPopular ? 60 : 40} 
                      tint="dark" 
                      style={[styles.packCard, isPopular && styles.packCardPopular]}
                    >
                      {isPopular && (
                        <View style={styles.popularBadge}>
                          <LinearGradient colors={[vibe.primary, vibe.secondary]} style={StyleSheet.absoluteFill} />
                          <Text style={styles.popularText}>{pack.bestValue ? '2X · MAX PACK' : 'BEST VALUE'}</Text>
                        </View>
                      )}
                      {showBonus && !pack.bestValue && (
                        <View style={[styles.popularBadge, { right: 8, left: undefined, top: 8 }]}>
                          <Text style={styles.popularText}>{pack.tag}</Text>
                        </View>
                      )}
                      
                      <View style={styles.packLeft}>
                        <LinearGradient 
                          colors={isPopular ? [vibe.primary + '40', vibe.secondary + '20'] : ['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.02)']}
                          style={styles.packIconContainer}
                        >
                          <MaterialCommunityIcons name={pack.icon} size={30} color={isPopular ? '#fff' : vibe.primary} />
                        </LinearGradient>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.packCoins}>{pack.coins.toLocaleString()} TC</Text>
                          {showBonus ? (
                            <Text style={styles.packDesc}>
                              was {pack.baseCoins.toLocaleString()} · {pack.tag}
                            </Text>
                          ) : (
                            <Text style={styles.packDesc}>~{estimateBoostReachFromPack(pack)} reach @ PULSE boost</Text>
                          )}
                        </View>
                      </View>

                      <View style={styles.packRight}>
                        <LinearGradient 
                          colors={isPopular ? [vibe.primary, vibe.secondary] : ['rgba(255,255,255,0.15)', 'rgba(255,255,255,0.05)']}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={styles.pricePill}
                        >
                          <Text style={[styles.priceText, isPopular && { color: '#fff' }]}>${pack.price}</Text>
                        </LinearGradient>
                      </View>
                    </BlurView>
                  </TouchableOpacity>
                </Animated.View>
              );
            })}
          </View>

          <Animated.View style={[styles.footer, { opacity: fadeAnim }]}>
            <View style={styles.stripeBadge}>
              <MaterialCommunityIcons name="shield-lock-outline" size={16} color="rgba(255,255,255,0.6)" />
              <Text style={styles.footerText}>Encrypted & Secured by Stripe</Text>
            </View>
            <Text style={styles.disclaimerText}>
              Neural network transactions are final and bind immediately to your Twin Wallet.
            </Text>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>

      {loading && (
        <AnimatedBlurView intensity={100} tint="dark" style={styles.loaderOverlay}>
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color={vibe.primary} />
            <Text style={styles.loaderText}>MANIFESTING</Text>
          </View>
        </AnimatedBlurView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  glowOrb: {
    position: 'absolute',
    width: width * 1.5,
    height: width * 1.5,
    borderRadius: width,
    opacity: 0.15,
    filter: 'blur(100px)',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 60,
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 30,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  headerTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 4 },
  backBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: { padding: 20, paddingBottom: 100 },
  walletCard: {
    padding: 30,
    borderRadius: 32,
    marginBottom: 40,
    flexDirection: 'column',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  walletInfo: { alignItems: 'center', marginBottom: 24 },
  walletLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '900', letterSpacing: 3, marginBottom: 12 },
  coinRow: { flexDirection: 'row', alignItems: 'center' },
  iconMask: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  coinValue: { color: '#fff', fontSize: 52, fontWeight: '900', letterSpacing: -1 },
  historyBtn: { alignSelf: 'center', overflow: 'hidden', borderRadius: 20 },
  historyBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  historyText: { color: '#fff', fontSize: 12, fontWeight: '800', marginRight: 8, letterSpacing: 1 },
  sectionTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontWeight: '900', letterSpacing: 4, marginBottom: 8, marginLeft: 8 },
  sectionHint: { color: 'rgba(255,255,255,0.28)', fontSize: 9, fontWeight: '600', marginBottom: 16, marginLeft: 8, lineHeight: 14 },
  packsContainer: { gap: 16 },
  packWrapper: { position: 'relative', borderRadius: 24 },
  popularBorder: {
    position: 'absolute',
    top: -2, left: -2, right: -2, bottom: -2,
    borderRadius: 26,
    opacity: 0.8,
  },
  packCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  packCardPopular: {
    borderColor: 'transparent',
    paddingTop: 28,
  },
  popularBadge: {
    position: 'absolute',
    top: 0, right: 24,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  popularText: { color: '#fff', fontSize: 9, fontWeight: '900', letterSpacing: 1, zIndex: 1 },
  packLeft: { flexDirection: 'row', alignItems: 'center' },
  packIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  packCoins: { color: '#fff', fontSize: 20, fontWeight: '900', marginBottom: 4 },
  packDesc: { color: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: '600' },
  packRight: { alignItems: 'flex-end' },
  pricePill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  priceText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  footer: { marginTop: 40, alignItems: 'center' },
  stripeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 16,
  },
  footerText: { color: 'rgba(255,255,255,0.6)', fontSize: 11, fontWeight: '700', marginLeft: 8 },
  disclaimerText: { color: 'rgba(255,255,255,0.3)', fontSize: 10, textAlign: 'center', lineHeight: 16, maxWidth: '80%' },
  loaderOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', zIndex: 1000 },
  loaderContainer: {
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 30,
    borderRadius: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  loaderText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 4, marginTop: 20 },
});

export default CoinStoreScreen;
