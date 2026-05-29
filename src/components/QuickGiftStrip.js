import React, { useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, Text } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
const { useSharedValue, useAnimatedStyle, withSpring, withTiming, runOnJS } = Reanimated;
import Animated from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';

const QUICK_GIFTS = [
  { id: 'rose', icon: 'flower-tulip-outline', color: '#FF3399', price: 1 },
  { id: 'heart', icon: 'heart-pulse', color: '#FF4444', price: 5 },
  { id: 'fire', icon: 'fire-circle', color: '#FFCC00', price: 10 },
  { id: 'diamond', icon: 'diamond-stone', color: '#00CCFF', price: 50 },
];

const QuickGiftStrip = ({ visible, onSend, onClose, onRecharge }) => {
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);
  const [isReallyVisible, setIsReallyVisible] = React.useState(visible);

  useEffect(() => {
    if (visible) {
      setIsReallyVisible(true);
      scale.value = withSpring(1, { damping: 15, stiffness: 150 });
      opacity.value = withTiming(1, { duration: 200 });
    } else {
      scale.value = withTiming(0, { duration: 150 });
      opacity.value = withTiming(0, { duration: 150 }, (finished) => {
        if (finished) runOnJS(setIsReallyVisible)(false);
      });
    }
  }, [visible]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }]
  }));

  if (!isReallyVisible) return null;

  return (
    <Animated.View style={[styles.container, animatedStyle]}>
      <BlurView intensity={40} tint="dark" style={styles.blur}>
        {QUICK_GIFTS.map((gift) => (
          <TouchableOpacity 
            key={gift.id}
            onPress={() => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              onSend(gift);
            }}
            style={styles.giftBtn}
          >
            <LinearGradient colors={[gift.color + '33', gift.color + '11']} style={styles.iconCircle}>
              <MaterialCommunityIcons name={gift.icon} size={20} color={gift.color} />
            </LinearGradient>
            <Text style={styles.priceText}>${gift.price}</Text>
          </TouchableOpacity>
        ))}
        
        {/* Recharge Button */}
        <View style={styles.divider} />
        <TouchableOpacity 
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            if (onRecharge) onRecharge();
          }}
          style={styles.rechargeBtn}
        >
          <MaterialCommunityIcons name="wallet-plus-outline" size={18} color="#00FF88" />
          <Text style={styles.rechargeText}>Recharge</Text>
        </TouchableOpacity>
      </BlurView>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    right: 70,
    bottom: -10,
    height: 60,
    zIndex: 2000,
  },
  blur: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    gap: 12,
    overflow: 'hidden',
  },
  giftBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
  },
  divider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginHorizontal: 2,
  },
  rechargeBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
  },
  rechargeText: {
    color: '#00FF88',
    fontSize: 8,
    fontWeight: '900',
    marginTop: 2,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 2,
  },
  priceText: {
    color: '#FFCC00',
    fontSize: 8,
    fontWeight: '900',
  },
});

export default QuickGiftStrip;
