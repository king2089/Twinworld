import i18n from '../i18n';
import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Dimensions, 
  ActivityIndicator,
  Alert
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../hooks/useTheme';
import { useWalletStore } from '../store/useWalletStore';
import { supabase } from '../utils/supabase';

const { width } = Dimensions.get('window');

const SubscriptionGate = ({ creatorId, creatorName, onSubscribe }) => {
  const { vibe } = useTheme();
  const { coins, purchaseSubscription } = useWalletStore();
  const [loading, setLoading] = useState(false);
  const [tiers, setTiers] = useState([
    { id: 'seed-node', name: 'Seed', price: 1000, icon: 'leaf', benefits: ['Exclusive Badge', 'Early Content'] },
    { id: 'bloom-node', name: 'Bloom', price: 5000, icon: 'flower', benefits: ['Priority Chat', 'Direct Manifestation', 'Seed Benefits'] },
    { id: 'galaxy-node', name: 'Galaxy', price: 25000, icon: 'creation', benefits: ['Custom AI Filter', 'Neural Mentorship', 'All Benefits'] }
  ]);
  const [selectedTierIndex, setSelectedTierIndex] = useState(1);

  React.useEffect(() => {
    const fetchTiers = async () => {
      const { data, error } = await supabase
        .from('creator_subscription_tiers')
        .select('*')
        .eq('creator_id', creatorId)
        .order('price_coins', { ascending: true });
      
      if (!error && data?.length > 0) {
        const mapped = data.map(t => ({
          id: t.id,
          name: t.name,
          price: t.price_coins,
          icon: t.name === 'Galaxy' ? 'creation' : (t.name === 'Bloom' ? 'flower' : 'leaf'),
          benefits: t.description ? [t.description] : []
        }));
        setTiers(mapped);
      }
    };
    fetchTiers();
  }, [creatorId]);

  const handleTribute = async () => {
    const tier = tiers[selectedTierIndex];
    if (coins < tier.price) {
      Alert.alert('Low Neural Credits', 'You need more Twin Coins to manifest this tribute.');
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setLoading(true);

    try {
      const result = await purchaseSubscription(creatorId, tier.id);
      if (result.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert(
          'Tribute Manifested', 
          `You have established a ${tier.name} resonance with @${creatorName}.`,
          [{ text: 'PROCEED', onPress: onSubscribe }]
        );
      } else {
        throw new Error(result.error);
      }
    } catch (err) {
      Alert.alert('Sync Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <BlurView intensity={80} tint="dark" style={styles.container}>
      <LinearGradient colors={['#7B2FFF22', 'transparent']} style={StyleSheet.absoluteFill} />
      
      <View style={styles.header}>
        <MaterialCommunityIcons name="star-shooting" size={40} color={vibe.primary} />
        <Text style={styles.title}>{i18n.t('establish_neural_tribute')}</Text>
        <Text style={styles.subtitle}>Support @{creatorName} and unlock dimensional perks.</Text>
      </View>

      <View style={styles.tierContainer}>
        {tiers.map((tier, idx) => (
          <TouchableOpacity 
            key={tier.id || tier.name}
            style={[
              styles.tierCard, 
              selectedTierIndex === idx && { borderColor: vibe.primary, backgroundColor: vibe.primary + '15' }
            ]}
            onPress={() => { setSelectedTierIndex(idx); Haptics.selectionAsync(); }}
          >
            <MaterialCommunityIcons 
              name={tier.icon} 
              size={24} 
              color={selectedTierIndex === idx ? vibe.primary : 'rgba(255,255,255,0.4)'} 
            />
            <Text style={[styles.tierName, selectedTierIndex === idx && { color: vibe.primary }]}>{tier.name}</Text>
            <View style={styles.priceTag}>
               <MaterialCommunityIcons name="molecule" size={12} color="#FFD700" />
               <Text style={styles.tierPrice}>{tier.price.toLocaleString()}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.benefitsBox}>
        <Text style={styles.benefitsTitle}>{i18n.t('active_perks')}</Text>
        {tiers[selectedTierIndex].benefits.map((benefit, idx) => (
          <View key={idx} style={styles.benefitItem}>
             <Ionicons name="checkmark-circle" size={16} color={vibe.primary} />
             <Text style={styles.benefitText}>{benefit}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity 
        style={styles.manifestBtn}
        onPress={handleTribute}
        disabled={loading}
      >
        <LinearGradient
          colors={[vibe.primary, vibe.secondary || '#FF3399']}
          style={styles.manifestGradient}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Text style={styles.manifestText}>MANIFEST {tiers[selectedTierIndex].name.toUpperCase()} TRIBUTE</Text>
              <Ionicons name="flash" size={18} color="#fff" />
            </>
          )}
        </LinearGradient>
      </TouchableOpacity>
    </BlurView>
  );
};

const styles = StyleSheet.create({
  container: {
    width: width - 40,
    borderRadius: 32,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden'
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  title: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 3,
    marginTop: 16,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
  },
  tierContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 32,
  },
  tierCard: {
    flex: 1,
    padding: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent'
  },
  tierName: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    fontWeight: '900',
    marginTop: 8,
  },
  priceTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  tierPrice: {
    color: '#FFD700',
    fontSize: 12,
    fontWeight: '900',
  },
  benefitsBox: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 20,
    padding: 20,
    marginBottom: 32,
  },
  benefitsTitle: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 12,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  benefitText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    fontWeight: '600',
  },
  manifestBtn: {
    borderRadius: 20,
    overflow: 'hidden',
    height: 60,
  },
  manifestGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  manifestText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
  }
});

export default SubscriptionGate;
