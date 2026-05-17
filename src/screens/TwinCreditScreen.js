import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions, FlatList, ActivityIndicator, Alert, Modal } from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useWalletStore } from '../store/useWalletStore';
import * as Haptics from 'expo-haptics';
import { useRadioStore } from '../store/useRadioStore';
import { supabase } from '../utils/supabase';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const TwinCreditScreen = ({ navigation }) => {
  const { vibe, isDark } = useTheme();
  const { profile } = useAuthStore();
  const { coins, transactions, fetchWallet, generateWealthReport, loading, spendCoins, addCoins } = useWalletStore();
  const isMiniPlayerVisible = useRadioStore(state => state.isMiniPlayerVisible);

  const [activeTab, setActiveTab] = useState('history');
  const [insightText, setInsightText] = useState('Analyzing neural resonance...');
  const [isInsightLoading, setIsInsightLoading] = useState(false);
  const [actionModal, setActionModal] = useState({ visible: false, config: null });
  const [isActionLoading, setIsActionLoading] = useState(false);

  const statsAnim = useRef(new Animated.Value(0)).current;
  const modalAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(statsAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 50,
      friction: 7
    }).start();

    if (profile?.id) {
      fetchWallet(profile.id);

      // Real-time Postgres Profile Sync
      const profileSubscription = supabase
        .channel(`profile-wallet-${profile.id}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'profiles',
            filter: `id=eq.${profile.id}`
          },
          (payload) => {
            console.log('[Wallet Sync] Real-time profile update detected:', payload.new);
            useWalletStore.setState({
              coins: payload.new.coins || 0,
              earnings: payload.new.earnings || 0,
              storyAiEarnings: payload.new.story_ai_earnings || 0,
              adManifestCount: payload.new.ad_manifest_count || 0
            });
            fetchWallet(profile.id);
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(profileSubscription);
      };
    }
  }, [profile?.id]);

  useEffect(() => {
    if (activeTab === 'insights') {
      loadInsights();
    }
  }, [activeTab]);

  useEffect(() => {
    if (actionModal.visible) {
      Animated.spring(modalAnim, { toValue: 1, useNativeDriver: true, tension: 60, friction: 8 }).start();
    } else {
      modalAnim.setValue(0);
    }
  }, [actionModal.visible]);

  const loadInsights = async () => {
    if (!profile?.id) return;
    setIsInsightLoading(true);
    const report = await generateWealthReport(profile.id);
    setInsightText(report || "The Neural Oracle is currently calibrating in the void.");
    setIsInsightLoading(false);
  };

  const formatCurrency = (val) => `$${val.toFixed(2)}`;

  // Dynamic USD Value (mock exchange rate)
  const usdBalance = coins * 0.01;

  // Dynamic Velocity (Mock calculation based on transactions)
  const recentTxCount = transactions.slice(0, 10).length;
  const velocityRate = recentTxCount > 0 ? `+${(recentTxCount * 1.2).toFixed(1)}% / HR` : '0.0% / HR';
  const velocityWidth = `${Math.min(100, Math.max(5, recentTxCount * 10))}%`;

  const triggerAction = async () => {
    if (!actionModal.config) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsActionLoading(true);
    try {
      await actionModal.config.action();
      setActionModal({ visible: false, config: null });
    } catch (err) {
      Alert.alert("Error", err.message);
    } finally {
      setIsActionLoading(false);
    }
  };


  const handleCashout = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (coins < 1000) {
      Alert.alert("Insufficient Balance", "Minimum 1,000 TC required for dimensional withdrawal.");
      return;
    }
    setActionModal({
      visible: true,
      config: {
        title: 'DIMENSIONAL WITHDRAWAL',
        description: 'Are you sure you want to withdraw 1,000 TC to USD?',
        icon: 'bank-transfer',
        color: '#FF3399',
        buttonText: 'CONFIRM WITHDRAWAL',
        action: async () => {
          await spendCoins(profile.id, 1000, 'Withdrawal to USD');
        }
      }
    });
  };

  const handleBoost = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (coins < 100) {
      Alert.alert("Insufficient Balance", "Minimum 100 TC required for Neural Boost.");
      return;
    }
    setActionModal({
      visible: true,
      config: {
        title: 'NEURAL BOOST',
        description: 'Spend 100 TC to temporarily amplify your content velocity?',
        icon: 'rocket-launch',
        color: '#FFD700',
        buttonText: 'ACTIVATE BOOST',
        action: async () => {
          await spendCoins(profile.id, 100, 'Neural Velocity Boost');
        }
      }
    });
  };

  const handleSwap = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (coins < 500) {
      Alert.alert("Insufficient Balance", "Minimum 500 TC required to perform a swap.");
      return;
    }
    setActionModal({
      visible: true,
      config: {
        title: 'NEURAL CONVERSION',
        description: 'Convert 500 TC into 5.00 USDC in your dimensional wallet?',
        icon: 'swap-horizontal',
        color: '#00FFCC',
        buttonText: 'EXECUTE SWAP',
        action: async () => {
          await spendCoins(profile.id, 500, 'Swap: 500 TC -> 5.00 USDC');
        }
      }
    });
  };

  const renderTransaction = ({ item }) => {
    const isCredit = item.amount > 0;
    const dateStr = new Date(item.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

    return (
      <View style={styles.transactionCard}>
        <View style={[styles.iconBox, { backgroundColor: isCredit ? '#00FFCC22' : '#FF339922' }]}>
          <MaterialCommunityIcons name={isCredit ? 'plus-circle-outline' : 'minus-circle-outline'} size={20} color={isCredit ? '#00FFCC' : '#FF3399'} />
        </View>
        <View style={styles.txInfo}>
          <Text style={styles.txType} numberOfLines={1}>{item.description || (isCredit ? 'Neural Manifestation' : 'Dimensional Withdrawal')}</Text>
          <Text style={styles.txDate}>{dateStr}</Text>
        </View>
        <View style={styles.txAmount}>
          <Text style={[styles.amountText, { color: isCredit ? '#00FFCC' : '#fff' }]}>{isCredit ? '+' : ''}{item.amount}</Text>
          <Text style={styles.statusText}>{item.status?.toUpperCase() || 'COMPLETED'}</Text>
        </View>
      </View>
    );
  };

  const renderEmptyTransactions = () => (
    <View style={styles.emptyState}>
      {loading ? (
        <ActivityIndicator size="large" color="#00CCFF" />
      ) : (
        <>
          <MaterialCommunityIcons name="history" size={48} color="rgba(255,255,255,0.2)" />
          <Text style={styles.emptyText}>No manifestations recorded yet.</Text>
        </>
      )}
    </View>
  );

  const ListHeader = (
    <>
      {/* Master Balance Node */}
      <Animated.View style={[styles.balanceCard, { transform: [{ scale: statsAnim }] }]}>
        <LinearGradient colors={['#7B2FFF', '#00CCFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.balanceGradient}>
          <Text style={styles.balanceLabel}>NEURAL BALANCE</Text>
          <View style={styles.balanceRow}>
            <Text style={styles.balanceValue}>{coins.toLocaleString()}</Text>
            <Text style={styles.currencySymbol}> TC</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.usdRow}>
            <MaterialCommunityIcons name="currency-usd" size={16} color="#fff" />
            <Text style={styles.usdValue}>{formatCurrency(usdBalance)} EST. VALUE</Text>
          </View>
        </LinearGradient>
        <BlurView intensity={20} tint="light" style={styles.cardAura} />
      </Animated.View>

      {/* Live Velocity Meter */}
      <View style={styles.velocitySection}>
        <View style={styles.velocityHeader}>
          <Text style={styles.velocityLabel}>MANIFESTATION VELOCITY</Text>
          <Text style={styles.velocityRate}>{velocityRate}</Text>
        </View>
        <View style={styles.velocityTrack}>
          <LinearGradient colors={['#00FFCC', '#00CCFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.velocityFill, { width: velocityWidth }]} />
        </View>
        <Text style={styles.velocitySub}>Updating live based on Views, Likes, and Resonance.</Text>
      </View>

      {/* Action Grid */}
      <View style={styles.actionGrid}>
        <TouchableOpacity style={styles.actionItem} onPress={handleCashout}>
          <BlurView intensity={30} tint="dark" style={styles.actionBlur}>
            <MaterialCommunityIcons name="bank-transfer" size={24} color="#FF3399" />
            <Text style={styles.actionLabel}>CASHOUT</Text>
          </BlurView>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionItem} onPress={handleSwap}>
          <BlurView intensity={30} tint="dark" style={styles.actionBlur}>
            <MaterialCommunityIcons name="swap-horizontal" size={24} color="#00FFCC" />
            <Text style={styles.actionLabel}>SWAP</Text>
          </BlurView>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionItem} onPress={handleBoost}>
          <BlurView intensity={30} tint="dark" style={styles.actionBlur}>
            <MaterialCommunityIcons name="rocket-launch" size={24} color="#FFD700" />
            <Text style={styles.actionLabel}>BOOST</Text>
          </BlurView>
        </TouchableOpacity>
      </View>

      {/* Tab Bar */}
      <View style={styles.historySection}>
        <View style={styles.tabBar}>
          {['HISTORY', 'INSIGHTS'].map(tab => (
            <TouchableOpacity key={tab} onPress={() => setActiveTab(tab.toLowerCase())} style={[styles.tab, activeTab === tab.toLowerCase() && styles.activeTab]}>
              <Text style={[styles.tabText, activeTab === tab.toLowerCase() && { color: '#fff' }]}>{tab}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {activeTab === 'insights' && (
          <View style={styles.insightsCard}>
            <Text style={styles.insightTitle}>Neural Resonance Insight</Text>
            {isInsightLoading ? (
              <ActivityIndicator size="small" color="#00CCFF" style={{ marginVertical: 10 }} />
            ) : (
              <Text style={styles.insightText}>{insightText}</Text>
            )}
            <TouchableOpacity style={styles.insightBtn} onPress={loadInsights}>
              <Text style={styles.insightBtnText}>REFRESH ORACLE</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </>
  );

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#050515', '#0a0a25']} style={StyleSheet.absoluteFill} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>TWIN CREDIT</Text>
        <TouchableOpacity style={styles.infoBtn} onPress={() => fetchWallet(profile?.id)}>
          <Ionicons name="refresh" size={24} color={loading ? "#00CCFF" : "rgba(255,255,255,0.4)"} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={activeTab === 'history' ? transactions : []}
        keyExtractor={item => item.id?.toString() || Math.random().toString()}
        renderItem={renderTransaction}
        ListHeaderComponent={ListHeader}
        ListEmptyComponent={activeTab === 'history' ? renderEmptyTransactions : null}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: isMiniPlayerVisible ? 220 : 100 }]}
        showsVerticalScrollIndicator={false}
        refreshing={loading}
        onRefresh={() => fetchWallet(profile?.id)}
      />

      <Modal transparent visible={actionModal.visible} animationType="fade">
        <BlurView intensity={70} tint="dark" style={styles.modalOverlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => !isActionLoading && setActionModal({ visible: false, config: null })} />
          <Animated.View style={[styles.modalContent, { transform: [{ scale: modalAnim }] }]}>
            {actionModal.config && (
              <>
                <View style={[styles.modalIconBox, { backgroundColor: `${actionModal.config.color}22` }]}>
                  <MaterialCommunityIcons name={actionModal.config.icon} size={40} color={actionModal.config.color} />
                </View>
                <Text style={styles.modalTitle}>{actionModal.config.title}</Text>
                <Text style={styles.modalDescription}>{actionModal.config.description}</Text>
                
                <TouchableOpacity style={[styles.modalBtn, { backgroundColor: actionModal.config.color }]} onPress={triggerAction} disabled={isActionLoading}>
                  {isActionLoading ? (
                    <ActivityIndicator size="small" color="#000" />
                  ) : (
                    <Text style={styles.modalBtnText}>{actionModal.config.buttonText}</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setActionModal({ visible: false, config: null })} disabled={isActionLoading}>
                  <Text style={styles.modalCancelText}>CANCEL</Text>
                </TouchableOpacity>
              </>
            )}
          </Animated.View>
        </BlurView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 60,
    paddingHorizontal: 20,
    marginBottom: 20
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 2 },
  infoBtn: { width: 40, height: 40, alignItems: 'flex-end', justifyContent: 'center' },
  scrollContent: { paddingBottom: 100 },
  balanceCard: {
    marginHorizontal: 20,
    borderRadius: 24,
    overflow: 'hidden',
    height: 180,
    elevation: 10,
    shadowColor: '#7B2FFF',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20
  },
  balanceGradient: { flex: 1, padding: 25, justifyContent: 'center' },
  balanceLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '900', letterSpacing: 2, marginBottom: 10 },
  balanceRow: { flexDirection: 'row', alignItems: 'flex-end' },
  balanceValue: { color: '#fff', fontSize: 42, fontWeight: '900', letterSpacing: -1 },
  currencySymbol: { color: 'rgba(255,255,255,0.6)', fontSize: 18, fontWeight: '900', marginBottom: 8, marginLeft: 4 },
  divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginVertical: 15 },
  usdRow: { flexDirection: 'row', alignItems: 'center' },
  usdValue: { color: '#fff', fontSize: 14, fontWeight: '700', marginLeft: 4 },
  velocitySection: { marginHorizontal: 20, marginTop: 30 },
  velocityHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  velocityLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  velocityRate: { color: '#00FFCC', fontSize: 10, fontWeight: '900' },
  velocityTrack: { height: 6, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 3, overflow: 'hidden' },
  velocityFill: { height: '100%', borderRadius: 3 },
  velocitySub: { color: 'rgba(255,255,255,0.3)', fontSize: 10, marginTop: 8 },
  actionGrid: { flexDirection: 'row', paddingHorizontal: 20, marginTop: 30, gap: 12 },
  actionItem: { flex: 1, height: 80, borderRadius: 20, overflow: 'hidden' },
  actionBlur: { flex: 1, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  actionLabel: { color: '#fff', fontSize: 10, fontWeight: '900', marginTop: 8, letterSpacing: 1 },
  historySection: { marginTop: 40, paddingHorizontal: 20 },
  tabBar: { flexDirection: 'row', marginBottom: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  tab: { marginRight: 25, paddingBottom: 10 },
  activeTab: { borderBottomWidth: 2, borderBottomColor: '#00CCFF' },
  tabText: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  transactionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: 15,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginHorizontal: 20,
    marginBottom: 15
  },
  iconBox: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  txInfo: { flex: 1, marginLeft: 15 },
  txType: { color: '#fff', fontSize: 14, fontWeight: '700' },
  txDate: { color: 'rgba(255,255,255,0.3)', fontSize: 10, marginTop: 2 },
  txAmount: { alignItems: 'flex-end' },
  amountText: { fontSize: 16, fontWeight: '900' },
  statusText: { color: 'rgba(255,255,255,0.3)', fontSize: 8, marginTop: 2, fontWeight: '700' },
  insightsCard: { backgroundColor: 'rgba(0,204,255,0.05)', padding: 20, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(0,204,255,0.1)' },
  insightTitle: { color: '#00CCFF', fontSize: 16, fontWeight: '900', marginBottom: 10 },
  insightText: { color: 'rgba(255,255,255,0.6)', fontSize: 14, lineHeight: 20, marginBottom: 20 },
  insightBtn: { backgroundColor: '#00CCFF', paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  insightBtnText: { color: '#000', fontSize: 12, fontWeight: '900' },
  emptyState: { padding: 40, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: 'rgba(255,255,255,0.4)', fontSize: 14, marginTop: 15, fontWeight: '600' },
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { backgroundColor: 'rgba(10,10,30,0.9)', borderRadius: 32, padding: 30, width: '100%', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', shadowColor: '#000', shadowOffset: { width: 0, height: 20 }, shadowOpacity: 0.5, shadowRadius: 30, elevation: 20 },
  modalIconBox: { width: 80, height: 80, borderRadius: 40, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  modalTitle: { color: '#fff', fontSize: 20, fontWeight: '900', letterSpacing: 1, marginBottom: 10, textAlign: 'center' },
  modalDescription: { color: 'rgba(255,255,255,0.6)', fontSize: 14, lineHeight: 20, textAlign: 'center', marginBottom: 30 },
  modalBtn: { width: '100%', paddingVertical: 18, borderRadius: 16, alignItems: 'center', marginBottom: 15 },
  modalBtnText: { color: '#000', fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  modalCancelBtn: { paddingVertical: 10 },
  modalCancelText: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: '700', letterSpacing: 1 }
});

export default TwinCreditScreen;

