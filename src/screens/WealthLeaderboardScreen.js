import i18n from '../i18n';
import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  TouchableOpacity, 
  Dimensions, 
  ActivityIndicator 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';
import { supabase } from '../utils/supabase';

const { width } = Dimensions.get('window');

const WealthLeaderboardScreen = ({ navigation }) => {
  const { vibe, isDark } = useTheme();
  const [loading, setLoading] = useState(true);
  const [topNodes, setTopNodes] = useState([]);

  useEffect(() => {
    fetchLeaderboard();
  }, []);

  const fetchLeaderboard = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, earnings, coins, vibe_color')
        .order('earnings', { ascending: false })
        .limit(20);

      if (error) throw error;
      setTopNodes(data || []);
    } catch (err) {
      console.error('Leaderboard Fetch Error:', err.message);
    } finally {
      setLoading(false);
    }
  };

  const renderItem = ({ item, index }) => (
    <BlurView intensity={20} tint={isDark ? "dark" : "light"} style={styles.leaderboardItem}>
      <View style={styles.rankContainer}>
         <Text style={[styles.rankText, index < 3 && { color: index === 0 ? '#FFD700' : (index === 1 ? '#C0C0C0' : '#CD7F32') }]}>
           #{index + 1}
         </Text>
      </View>
      
      <View style={[styles.avatar, { backgroundColor: item.vibe_color || vibe.primary }]}>
         <Text style={styles.avatarText}>{item.username[0].toUpperCase()}</Text>
      </View>

      <View style={styles.nodeInfo}>
         <Text style={styles.username}>@{item.username}</Text>
         <View style={styles.wealthRow}>
            <MaterialCommunityIcons name="molecule" size={12} color="#FFD700" />
            <Text style={styles.wealthText}>{item.coins?.toLocaleString()} Coins</Text>
         </View>
      </View>

      <View style={styles.earningContainer}>
         <Text style={styles.earningValue}>${item.earnings?.toLocaleString()}</Text>
         <Text style={styles.earningLabel}>{i18n.t('lifetime')}</Text>
      </View>
    </BlurView>
  );

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#000' : '#F5F7FA' }]}>
      <LinearGradient colors={isDark ? ['#050816', '#000'] : ['#FFFFFF', '#F5F7FA']} style={StyleSheet.absoluteFill} />
      
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
           <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <Ionicons name="chevron-back" size={28} color={isDark ? "#fff" : "#000"} />
           </TouchableOpacity>
           <Text style={[styles.headerTitle, { color: isDark ? "#fff" : "#000" }]}>WEALTH <Text style={{ color: vibe.primary }}>{i18n.t('resonance')}</Text></Text>
           <TouchableOpacity onPress={fetchLeaderboard}>
              <Ionicons name="sync" size={24} color={vibe.primary} />
           </TouchableOpacity>
        </View>

        <View style={styles.topBanner}>
           <LinearGradient colors={[vibe.primary, vibe.secondary || '#FF3399']} style={styles.bannerGradient}>
              <MaterialCommunityIcons name="trophy-variant" size={48} color="#fff" />
              <Text style={styles.bannerTitle}>{i18n.t('the_financial_elite')}</Text>
              <Text style={styles.bannerSubtitle}>{i18n.t('nodes_with_the_highest_dimensional_reson')}</Text>
           </LinearGradient>
        </View>

        {loading ? (
          <ActivityIndicator color={vibe.primary} size="large" style={{ marginTop: 50 }} />
        ) : (
          <FlatList
            data={topNodes}
            renderItem={renderItem}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    height: 60,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 3,
  },
  backBtn: { width: 40 },
  topBanner: {
    margin: 20,
    borderRadius: 24,
    overflow: 'hidden',
  },
  bannerGradient: {
    padding: 32,
    alignItems: 'center',
  },
  bannerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 4,
    marginTop: 12,
  },
  bannerSubtitle: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 4,
  },
  listContent: {
    padding: 20,
    paddingTop: 0,
  },
  leaderboardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden',
  },
  rankContainer: {
    width: 40,
    alignItems: 'center',
  },
  rankText: {
    fontSize: 16,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.3)',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 12,
  },
  avatarText: {
    color: '#000',
    fontSize: 18,
    fontWeight: '900',
  },
  nodeInfo: {
    flex: 1,
  },
  username: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
  },
  wealthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  wealthText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    fontWeight: '600',
  },
  earningContainer: {
    alignItems: 'flex-end',
  },
  earningValue: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
  },
  earningLabel: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 8,
    fontWeight: '900',
    marginTop: 2,
  }
});

export default WealthLeaderboardScreen;
