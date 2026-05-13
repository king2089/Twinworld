import React, { useState } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  ActivityIndicator,
  useWindowDimensions
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { supabase } from '../utils/supabase';
import { notificationService } from '../services/notificationService';
import { useAuthStore } from '../store/useAuthStore';


const GIFTS = [
  { id: 'bloom', name: 'Neural Bloom', amount: 0.99, icon: 'flower-outline', color: '#FF3399' },
  { id: 'pulse', name: 'Stellar Pulse', amount: 4.99, icon: 'flash', color: '#00CCFF' },
  { id: 'heart', name: 'Void Heart', amount: 9.99, icon: 'heart', color: '#7B2FFF' },
  { id: 'diamond', name: 'Elite Diamond', amount: 49.99, icon: 'diamond-outline', color: '#FFD700' },
];

const GiftingSheet = ({ targetUserId, targetUsername, onGiftSent, onClose }) => {
  const { width } = useWindowDimensions();
  const [loading, setLoading] = useState(false);
  const [selectedGift, setSelectedGift] = useState(null);
  const [userBalance, setUserBalance] = useState(0);

  React.useEffect(() => {
    fetchBalance();
  }, []);

  const fetchBalance = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase.rpc('get_wallet_balance', {
        p_user_id: user.id
      });

      if (error) throw error;
      setUserBalance(data || 0);
    } catch (error) {
      console.error('Error fetching balance:', error);
    }
  };

  const handleSendGift = async () => {
    if (!selectedGift) return;
    
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('send_vibe_gift', {
        target_user_id: targetUserId,
        gift_amount: selectedGift.amount,
        gift_type: selectedGift.id
      });

      if (error) throw error;

      // Feature: Off-Screen Notification Signaling
      const { user } = useAuthStore.getState();
      notificationService.sendPushNotification(
        targetUserId,
        'Neural Value Received! 💎',
        `${user?.username || 'A node'} transmitted a ${selectedGift.name} to you.`,
        { type: 'gift_received', gift_id: selectedGift.id, amount: selectedGift.amount }
      );

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      
      // Refresh local balance before closing/callback
      await fetchBalance();
      
      onGiftSent(selectedGift);
      onClose();
    } catch (error) {
      console.error('Error sending gift:', error);
      alert('Dimensional sync failed: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.overlay} onPress={onClose} />
      <BlurView intensity={95} tint="dark" style={styles.sheet}>
        <View style={styles.handle} />
        
        <View style={styles.header}>
          <Text style={styles.headerTitle}>SUPPORT @{targetUsername}</Text>
          <Text style={styles.headerSubtitle}>Transmit neural value to this content node</Text>
          <View style={styles.balanceBadge}>
            <Text style={styles.balanceLabel}>YOUR BALANCE:</Text>
            <Text style={styles.balanceValue}>${Number(userBalance).toFixed(2)}</Text>
          </View>
        </View>

        <View style={styles.giftGrid}>
          {GIFTS.map((gift) => (
            <TouchableOpacity 
              key={gift.id}
              style={[
                styles.giftItem, 
                { width: (width - 75) / 2 },
                selectedGift?.id === gift.id && { borderColor: gift.color, backgroundColor: gift.color + '11' }
              ]}
              onPress={() => {
                setSelectedGift(gift);
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }}
            >
              <View style={[styles.giftIcon, { backgroundColor: gift.color + '22' }]}>
                <MaterialCommunityIcons name={gift.icon} size={32} color={gift.color} />
              </View>
              <Text style={styles.giftName}>{gift.name}</Text>
              <Text style={[styles.giftAmount, { color: gift.color }]}>${gift.amount}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity 
          style={[
            styles.sendBtn, 
            (!selectedGift || loading || userBalance < selectedGift.amount) && styles.disabledBtn
          ]}
          onPress={handleSendGift}
          disabled={!selectedGift || loading || userBalance < selectedGift.amount}
        >
          <LinearGradient
            colors={selectedGift ? [selectedGift.color, '#000'] : ['#333', '#111']}
            style={styles.sendGradient}
            start={{x: 0, y: 0}}
            end={{x: 1, y: 1}}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={styles.sendText}>
                  {selectedGift 
                    ? (userBalance < selectedGift.amount ? 'LOW FREQUENCY' : `TRANSMIT ${selectedGift.name.toUpperCase()}`)
                    : 'SELECT A GIFT'}
                </Text>
                {selectedGift && userBalance >= selectedGift.amount && <Ionicons name="send" size={20} color="#fff" />}
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        <View style={styles.footer}>
          <Ionicons name="shield-checkmark" size={12} color="rgba(255,255,255,0.4)" />
          <Text style={styles.footerText}>Secure dimensional transaction via Twin World Finance</Text>
        </View>
      </BlurView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    zIndex: 1000,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  sheet: {
    padding: 30,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 8,
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 15,
  },
  balanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  balanceLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  balanceValue: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '900',
  },
  giftGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 15,
    marginBottom: 40,
  },
  giftItem: {
    aspectRatio: 0.9,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    backgroundColor: 'rgba(255,255,255,0.02)',
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  giftIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  giftName: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 4,
  },
  giftAmount: {
    fontSize: 14,
    fontWeight: '900',
  },
  sendBtn: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 20,
  },
  disabledBtn: {
    opacity: 0.5,
  },
  sendGradient: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  sendText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    opacity: 0.4,
  },
  footerText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '600',
  }
});

export default GiftingSheet;
