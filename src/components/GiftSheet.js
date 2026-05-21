import i18n from '../i18n';
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions, Animated, Image } from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import { useWalletStore } from '../store/useWalletStore';
import { useAuthStore } from '../store/useAuthStore';

const { width } = Dimensions.get('window');

const GIFT_TIERS = [
  { id: 'pulse', name: 'Neural Pulse', price: 10, icon: 'flash', color: '#00CCFF' },
  { id: 'flash', name: 'Vibe Flash', price: 50, icon: 'sparkles', color: '#FF3399' },
  { id: 'supernova', name: 'Supernova', price: 100, icon: 'sunny', color: '#FFD700' },
];

const GiftSheet = ({ isVisible, onClose, receiverId, receiverName }) => {
  const { coins, sendGift } = useWalletStore();
  const { user } = useAuthStore();
  const translateY = React.useRef(new Animated.Value(height)).current;

  React.useEffect(() => {
    Animated.spring(translateY, {
      toValue: isVisible ? 0 : height,
      useNativeDriver: true,
      friction: 8,
      tension: 40,
    }).start();
  }, [isVisible]);

  const handleSend = async (gift) => {
    if (coins < gift.price) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      alert('Insufficient Twin Coins. Synchronize your wallet to continue.');
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const success = await sendGift(user.id, receiverId, gift.price);
    if (success) {
      onClose();
      // Optional: Trigger global celebration animation here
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
              <Text style={styles.balanceText}>{coins} Twin Coins</Text>
            </View>
          </View>

          <View style={styles.giftGrid}>
            {GIFT_TIERS.map((gift) => (
              <TouchableOpacity 
                key={gift.id} 
                style={styles.giftItem}
                onPress={() => handleSend(gift)}
              >
                <LinearGradient
                  colors={[gift.color + '33', gift.color + '11']}
                  style={styles.giftIconBox}
                >
                  <Ionicons name={gift.icon} size={32} color={gift.color} />
                </LinearGradient>
                <Text style={styles.giftName}>{gift.name}</Text>
                <View style={styles.priceTag}>
                  <Text style={styles.priceText}>{gift.price}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={styles.rechargeBtn}>
            <LinearGradient
              colors={['#00CCFF', '#FF3399']}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 1}}
              style={styles.rechargeGradient}
            >
              <Text style={styles.rechargeText}>{i18n.t('recharge_wallet_1')}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </BlurView>
      </Animated.View>
    </View>
  );
};

const height = Dimensions.get('window').height;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    borderTopLeftRadius: BorderRadius?.xl ?? 24,
    borderTopRightRadius: BorderRadius?.xl ?? 24,
    overflow: 'hidden',
  },
  blur: {
    padding: Spacing.xl,
    paddingBottom: Spacing.xxl + 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 2,
    marginBottom: Spacing.md,
  },
  title: {
    color: '#fff',
    fontSize: Typography.lg,
    fontWeight: '700',
    marginBottom: Spacing.xs,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,215,0,0.1)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  balanceText: {
    color: '#FFD700',
    fontSize: Typography.sm,
    fontWeight: '600',
    marginLeft: 4,
  },
  giftGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.xxl,
  },
  giftItem: {
    alignItems: 'center',
    width: (width - Spacing.xl * 2 - Spacing.md * 2) / 3,
  },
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
  giftName: {
    color: '#fff',
    fontSize: Typography.sm,
    fontWeight: '600',
    marginBottom: 4,
  },
  priceTag: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius?.sm || 8,
  },
  priceText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: Typography.xs,
    fontWeight: '700',
  },
  rechargeBtn: {
    width: '100%',
    height: 56,
    borderRadius: BorderRadius?.lg || 16,
    overflow: 'hidden',
  },
  rechargeGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rechargeText: {
    color: '#fff',
    fontSize: Typography.md,
    fontWeight: '700',
  }
});

export default GiftSheet;
