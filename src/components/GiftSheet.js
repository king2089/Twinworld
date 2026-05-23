import i18n from '../i18n';
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions, Animated, Alert } from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useNavigation } from '@react-navigation/native';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import { useWalletStore } from '../store/useWalletStore';
import { useAuthStore } from '../store/useAuthStore';
import { GIFT_TIERS } from '../config/coinPacks';
import { economicService } from '../services/economicService';

const { width } = Dimensions.get('window');

import { useStripe } from '@stripe/stripe-react-native';
import { COIN_PACKS } from '../config/coinPacks';

const GiftSheet = ({ isVisible, onClose, receiverId, receiverName }) => {
  const navigation = useNavigation();
  const { coins, sendGift, purchaseCoins } = useWalletStore();
  const { user } = useAuthStore();
  const translateY = React.useRef(new Animated.Value(height)).current;
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  const [animationGift, setAnimationGift] = React.useState(null);
  const scaleAnim = React.useRef(new Animated.Value(0.3)).current;
  const pulseAnim = React.useRef(new Animated.Value(0.8)).current;
  const fadeAnim = React.useRef(new Animated.Value(1)).current;
  const floatAnim = React.useRef(new Animated.Value(0)).current;
  const textFadeAnim = React.useRef(new Animated.Value(0)).current;
  const textTranslateAnim = React.useRef(new Animated.Value(10)).current;

  const triggerSentAnimation = (gift) => {
    setAnimationGift(gift);
    scaleAnim.setValue(0.3);
    pulseAnim.setValue(0.8);
    fadeAnim.setValue(1);
    floatAnim.setValue(0);
    textFadeAnim.setValue(0);
    textTranslateAnim.setValue(10);

    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
      Animated.timing(pulseAnim, {
        toValue: 1.6,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.timing(floatAnim, {
        toValue: -50,
        duration: 1200,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(300),
        Animated.parallel([
          Animated.timing(textFadeAnim, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(textTranslateAnim, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
        ])
      ])
    ]).start(() => {
      setTimeout(() => {
        setAnimationGift(null);
        onClose();
      }, 800);
    });
  };

  React.useEffect(() => {
    Animated.spring(translateY, {
      toValue: isVisible ? 0 : height,
      useNativeDriver: true,
      friction: 8,
      tension: 40,
    }).start();
  }, [isVisible]);

  const goRecharge = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      'Quick Recharge',
      'Select a Twin Coin pack to recharge instantly without leaving the feed.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: `100 TC ($0.99)`, onPress: () => attemptRecharge(COIN_PACKS[0]) },
        { text: `500 TC ($4.99)`, onPress: () => attemptRecharge(COIN_PACKS[1]) },
      ]
    );
  };

  const attemptRechargeAndSend = async (gift) => {
    // Pick the smallest pack that covers the gift, or default to Pack 1
    const pack = COIN_PACKS.find(p => p.coins >= gift.price) || COIN_PACKS[0];

    try {
      const rechargeResult = await economicService.recharge({
        userId: user.id,
        pack,
        purchaseCoins,
        stripe: { initPaymentSheet, presentPaymentSheet },
      });

      if (rechargeResult.canceled) return;

      if (rechargeResult.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        // Automatically retry sending the gift now that wallet is funded
        handleSend(gift, true);
      }
    } catch (e) {
      Alert.alert('Recharge Failed', e.message || 'Could not process payment inline.');
    }
  };

  const attemptRecharge = async (pack) => {
    try {
      const rechargeResult = await economicService.recharge({
        userId: user.id,
        pack,
        purchaseCoins,
        stripe: { initPaymentSheet, presentPaymentSheet },
      });

      if (rechargeResult.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert('Recharge Successful', `You manifested ${pack.coins} Twin Coins!`);
      }
    } catch (e) {
      Alert.alert('Recharge Failed', e.message || 'Could not process payment inline.');
    }
  };

  const handleSend = async (gift, isRetry = false) => {
    if (!user?.id) return;

    const result = await economicService.sendGift({
      senderId: user.id,
      receiverId,
      coinAmount: gift.price,
      giftName: gift.name,
      sendGiftFn: sendGift,
      currentCoins: useWalletStore.getState().coins,
    });

    if (result.needsRecharge) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      
      const suggestedPack = COIN_PACKS.find(p => p.coins >= gift.price) || COIN_PACKS[0];
      
      Alert.alert(
        'Neural Balance Low',
        `You need Twin Coins to send this vibration. Quick recharge ${suggestedPack.coins} Coins for $${suggestedPack.price}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: `Buy for $${suggestedPack.price}`, onPress: () => attemptRechargeAndSend(gift) },
        ],
      );
      return;
    }

    if (!result.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        result.fraud ? 'Fraud Sentry' : 'Gift Failed',
        result.error || 'Could not send gift.',
      );
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (!isRetry) {
      triggerSentAnimation(gift);
    } else {
      onClose();
    }
  };

  if (!isVisible && translateY._value === height) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={isVisible ? 'auto' : 'none'}>
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose} />
      <Animated.View style={[styles.sheet, { transform: [{ translateY }] }]}>
        <BlurView intensity={90} tint="dark" style={styles.blur}>
          <View style={styles.header}>
            <View style={styles.handle} />
            <Text style={styles.title}>Send Vibration to {receiverName}</Text>
            <View style={styles.balanceRow}>
              <Ionicons name="wallet" size={16} color="#FFD700" />
              <Text style={styles.balanceText}>{coins.toLocaleString()} Twin Coins</Text>
            </View>
          </View>

          <View style={styles.giftGrid}>
            {GIFT_TIERS.map((gift) => (
              <TouchableOpacity key={gift.id} style={styles.giftItem} onPress={() => handleSend(gift)}>
                <LinearGradient colors={[gift.color + '33', gift.color + '11']} style={styles.giftIconBox}>
                  <Ionicons name={gift.icon} size={32} color={gift.color} />
                </LinearGradient>
                <Text style={styles.giftName}>{gift.name}</Text>
                <View style={styles.priceTag}>
                  <Text style={styles.priceText}>{gift.price} TC</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={styles.rechargeBtn} onPress={goRecharge}>
            <LinearGradient
              colors={['#00CCFF', '#FF3399']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.rechargeGradient}
            >
              <Text style={styles.rechargeText}>{i18n.t('recharge_wallet_1')}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </BlurView>
      </Animated.View>

      {animationGift && (
        <View style={styles.animationOverlay}>
          <BlurView intensity={90} tint="dark" style={styles.animationBlur}>
            <View style={styles.animationContent}>
              <Animated.View style={[styles.glowRing, { transform: [{ scale: pulseAnim }], opacity: fadeAnim }]} />
              
              <Animated.View style={[styles.animatedIconBox, { transform: [{ translateY: floatAnim }, { scale: scaleAnim }] }]}>
                <LinearGradient colors={[animationGift.color + '55', animationGift.color + '22']} style={styles.animatedIconGradient}>
                  <Ionicons name={animationGift.icon} size={64} color={animationGift.color} />
                </LinearGradient>
              </Animated.View>

              <Animated.View style={{ opacity: textFadeAnim, transform: [{ translateY: textTranslateAnim }] }}>
                <Text style={styles.successTitle}>TRANSMITTED!</Text>
                <Text style={styles.successSubtitle}>
                  {animationGift.name} ({animationGift.price} TC)
                </Text>
              </Animated.View>
            </View>
          </BlurView>
        </View>
      )}
    </View>
  );
};

const height = Dimensions.get('window').height;

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    borderTopLeftRadius: BorderRadius?.xl ?? 24,
    borderTopRightRadius: BorderRadius?.xl ?? 24,
    overflow: 'hidden',
  },
  blur: { padding: Spacing.xl, paddingBottom: Spacing.xxl + 20 },
  header: { alignItems: 'center', marginBottom: Spacing.xl },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 2,
    marginBottom: Spacing.md,
  },
  title: { color: '#fff', fontSize: Typography.lg, fontWeight: '700', marginBottom: Spacing.xs },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,215,0,0.1)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  balanceText: { color: '#FFD700', fontSize: Typography.sm, fontWeight: '600', marginLeft: 4 },
  giftGrid: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.xxl },
  giftItem: { alignItems: 'center', width: (width - Spacing.xl * 2 - Spacing.md * 2) / 3 },
  giftIconBox: {
    width: 80,
    height: 80,
    borderRadius: BorderRadius?.lg || 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  giftName: { color: '#fff', fontSize: Typography.sm, fontWeight: '600', marginBottom: 4 },
  priceTag: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius?.sm || 8,
  },
  priceText: { color: 'rgba(255,255,255,0.6)', fontSize: Typography.xs, fontWeight: '700' },
  rechargeBtn: { width: '100%', height: 56, borderRadius: BorderRadius?.lg || 16, overflow: 'hidden' },
  rechargeGradient: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  rechargeText: { color: '#fff', fontSize: Typography.md, fontWeight: '700' },
  animationOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  animationBlur: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  animationContent: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  glowRing: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  animatedIconBox: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xl,
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 8,
  },
  animatedIconGradient: {
    width: '100%',
    height: '100%',
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  successTitle: {
    color: '#fff',
    fontSize: Typography.xl || 24,
    fontWeight: '900',
    letterSpacing: 3,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  successSubtitle: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: Typography.md || 16,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
});

export default GiftSheet;
