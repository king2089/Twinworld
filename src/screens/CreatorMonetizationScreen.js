import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  ScrollView, 
  Dimensions,
  ActivityIndicator,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons, FontAwesome } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useCreatorStore } from '../store/useCreatorStore';
import { twinAIService } from '../services/twinAIService';
import { supabase } from '../utils/supabase';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');

const CreatorMonetizationScreen = ({ navigation }) => {
  const { colors, isDark } = useTheme();
  const { user } = useAuthStore();
  const { 
    monetizationStats, 
    payoutHistory, 
    fetchMonetizationData, 
    requestVibePayout,
    vibeRewardsSummary,
    vibeRewardTransactions,
    fetchVibeRewardTransactions,
    fetchVibeRewardsSummary,
    achievements,
    fetchAchievements,
    academyProgress,
    fetchAcademyProgress,
    bankAccount,
    loading 
  } = useCreatorStore();
  
  const [aiInsight, setAiInsight] = useState(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('insights'); // insights, history
  
  useEffect(() => {
    if (user?.id) {
      fetchMonetizationData(user.id);
      fetchVibeRewardsSummary();
      fetchVibeRewardTransactions();
      fetchAchievements(user.id);
      fetchAcademyProgress(user.id);
      
      // Real-time Neural Balance Sync
      const channel = supabase
        .channel(`wallet_sync:${user.id}`)
        .on('postgres_changes', { 
          event: '*', 
          schema: 'public', 
          table: 'wallet_transactions',
          filter: `user_id=eq.${user.id}`
        }, () => {
          fetchVibeRewardsSummary();
          fetchMonetizationData(user.id);
        })
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [user?.id]);

  const generateNeuralInsight = async () => {
    if (isAiLoading) return;
    setIsAiLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    try {
      const stats = `Total Earned: $${monetizationStats?.total_earned || 0}, Pending: $${monetizationStats?.pending_balance || 0}`;
      const activitySummary = vibeRewardTransactions.length > 0 
        ? "Neural activity detected in recent cycles." 
        : "Low resonance detected.";
        
      const prompt = `
        Analyze these creator monetization stats: ${stats}.
        Context: ${activitySummary}
        Provide a short, sentient, and poetic summary of their earnings potential.
        Focus on "Vibe Density" and "Temporal Sync".
        Max 50 words.
      `;
      const response = await twinAIService.getChatCompletion([{ role: 'user', content: prompt }], 'support');
      setAiInsight(response);
    } catch (e) {
      setAiInsight("Dimensional drift detected. Your revenue frequencies are stabilizing.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleWithdraw = async () => {
    if (!bankAccount) {
      Alert.alert('Bank Account Required', 'Please connect your bank coordinates first to establish a neural payout link.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'CONNECT BANK', onPress: () => navigation.navigate('ConnectBank') }
      ]);
      return;
    }

    const availableBalance = vibeRewardsSummary?.wallet_balance || 0;
    const heldBalance = vibeRewardsSummary?.held_balance || 0;
    const withdrawable = availableBalance - heldBalance;

    if (withdrawable < 10) {
      Alert.alert('Minimum Not Met', 'The minimum dimensional payout is $10.00. Continue creating to reach this milestone.');
      return;
    }

    Alert.alert(
      'Request Payout',
      `Establish neural link to transfer $${withdrawable.toFixed(2)} to your bank?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'ESTABLISH LINK', 
          onPress: async () => {
            const result = await requestVibePayout(withdrawable, bankAccount.id, false);
            if (result.success) {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              Alert.alert('Neural Link Active', 'Your payout request has been queued in the dimensional pipeline.');
            } else {
              console.error('Monetization Sync Error:', result.error);
              if (result.error?.includes('has_verified_mfa') || result.error?.includes('permission denied')) {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                Alert.alert('Neural Link Restricted', 'The security manifest is still synchronizing. Please retry in a few moments or refresh your session. 🌌');
              } else {
                Alert.alert('Sync Error', result.error);
              }
            }
          } 
        }
      ]
    );
  };

  const renderEarningCard = (label, value, subtitle, type = 'default') => (
    <BlurView intensity={20} tint={isDark ? "dark" : "light"} style={styles.earningCard}>
      <Text style={[styles.earningLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.earningValue, { color: colors.textPrimary }]}>${value || '0.00'}</Text>
      <Text style={[styles.earningSubtitle, { color: type === 'pending' ? colors.textMuted : '#34C759' }]}>{subtitle}</Text>
    </BlurView>
  );

  const calculateDimensionTier = () => {
    const total = monetizationStats?.total_earned || 0;
    if (total > 5000) return { name: 'MASTER MANIFEST', color: '#FF3399', icon: 'auto-fix' };
    if (total > 1000) return { name: 'DIMENSION WEAVER', color: '#7B2FFF', icon: 'blur-circular' };
    if (total > 100) return { name: 'SYNERGY ARCHITECT', color: '#00CCFF', icon: 'architecture' };
    return { name: 'NEURAL SEED', color: '#FFD700', icon: 'seed-outline' };
  };

  const tier = calculateDimensionTier();

  const renderActivityMatrix = () => {
    // Neural Activity Logic: Map transactions to 7x4 grid
    const matrix = Array(28).fill(0);
    vibeRewardTransactions.forEach(tx => {
      const date = new Date(tx.created_at);
      const day = date.getDay(); // 0-6
      const hour = date.getHours(); // 0-23
      const block = Math.floor(hour / 6); // 0-3
      matrix[day * 4 + block] += 1;
    });

    const maxDensity = Math.max(...matrix, 1);

    return (
      <View style={styles.activityMatrix}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>NEURAL ACTIVITY MAP</Text>
        <View style={styles.matrixGrid}>
          {matrix.map((density, i) => (
            <View 
              key={i} 
              style={[
                styles.matrixNode, 
                { 
                  backgroundColor: tier.color, 
                  opacity: 0.1 + (density / maxDensity) * 0.9 
                }
              ]} 
            />
          ))}
        </View>
        <View style={styles.matrixFooter}>
          <Text style={styles.matrixFooterText}>LOW RESONANCE</Text>
          <Text style={styles.matrixFooterText}>PEAK SYNERGY</Text>
        </View>
      </View>
    );
  };

  const milestones = [
    { 
      id: '1', 
      title: 'NEURAL ARCHITECT', 
      progress: Math.min(100, (achievements.length / 10) * 100), 
      goal: 'Manifest 10 Achievements', 
      icon: 'star-circle', 
      color: '#FFD700',
      description: 'Your dimensional presence is solidifying.'
    },
    { 
      id: '2', 
      title: 'SYNERGY VOYAGER', 
      progress: Math.min(100, ((monetizationStats?.total_earned || 0) / 500) * 100), 
      goal: 'Manifest $500.00 Revenue', 
      icon: 'lightning-bolt', 
      color: '#00CCFF',
      description: 'Transmitting high-frequency value nodes.'
    },
    { 
      id: '3', 
      title: 'ACADEMY SCHOLAR', 
      progress: Math.min(100, ((academyProgress?.length || 0) / 5) * 100), 
      goal: 'Complete 5 Academy Modules', 
      icon: 'school', 
      color: '#7B2FFF',
      description: 'Synchronizing with the Great Registry.'
    },
    { 
      id: '4', 
      title: 'CONTENT MANIFEST', 
      progress: Math.min(100, (vibeRewardTransactions.length / 50) * 100), 
      goal: 'Receive 50 Neural Rewards', 
      icon: 'pulse', 
      color: '#FF3399',
      description: 'Your content resonates through the void.'
    }
  ];

  const renderMilestone = (milestone) => {
    const isCompleted = milestone.progress >= 100;
    
    return (
      <View key={milestone.id} style={[styles.milestoneRow, { backgroundColor: colors.surface, borderColor: isCompleted ? milestone.color : colors.border }]}>
        <View style={[styles.milestoneIcon, { backgroundColor: milestone.color + '22' }]}>
          <MaterialCommunityIcons name={milestone.icon} size={24} color={milestone.color} />
          {isCompleted && (
            <View style={styles.completedBadge}>
              <Ionicons name="checkmark-circle" size={12} color={milestone.color} />
            </View>
          )}
        </View>
        <View style={styles.milestoneInfo}>
          <View style={styles.milestoneHeader}>
            <Text style={[styles.milestoneTitle, { color: colors.textPrimary }]}>{milestone.title}</Text>
            <Text style={[styles.milestoneProgressText, { color: isCompleted ? milestone.color : colors.textMuted }]}>
              {isCompleted ? 'SYNCED' : `${Math.round(milestone.progress)}%`}
            </Text>
          </View>
          <Text style={[styles.milestoneDesc, { color: colors.textMuted }]}>{milestone.description}</Text>
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${milestone.progress}%`, backgroundColor: milestone.color }]} />
          </View>
          <Text style={[styles.milestoneGoal, { color: colors.textSecondary }]}>{milestone.goal}</Text>
        </View>
      </View>
    );
  };

  const renderYieldSimulator = () => (
    <TouchableOpacity style={styles.yieldCard} onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}>
      <BlurView intensity={20} tint="dark" style={styles.yieldContent}>
        <View style={styles.yieldHeader}>
          <MaterialCommunityIcons name="auto-fix" size={24} color="#00CCFF" />
          <Text style={styles.yieldTitle}>PREDICTIVE YIELD SIMULATOR</Text>
        </View>
        <Text style={styles.yieldDesc}>Simulate your next manifest to optimize neural resonance.</Text>
        
        <View style={styles.gaugeContainer}>
          <Svg height="100" width="100" viewBox="0 0 100 100">
            <Path
              d="M20,80 A40,40 0 1,1 80,80"
              fill="none"
              stroke="rgba(255,255,255,0.05)"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <Path
              d="M20,80 A40,40 0 1,1 80,80"
              fill="none"
              stroke="#00CCFF"
              strokeWidth="8"
              strokeDasharray="188"
              strokeDashoffset={188 - (188 * 0.75)}
              strokeLinecap="round"
            />
          </Svg>
          <View style={styles.gaugeCenter}>
            <Text style={styles.gaugeValue}>94%</Text>
            <Text style={styles.gaugeLabel}>YIELD</Text>
          </View>
        </View>
        
        <View style={styles.yieldStats}>
          <View style={styles.yieldStat}>
            <Text style={styles.yieldStatLabel}>EST. SYNC</Text>
            <Text style={styles.yieldStatValue}>+$42.50</Text>
          </View>
          <View style={styles.yieldStatDivider} />
          <View style={styles.yieldStat}>
            <Text style={styles.yieldStatLabel}>RESONANCE</Text>
            <Text style={[styles.yieldStatValue, { color: '#FF3399' }]}>HIGH</Text>
          </View>
        </View>
      </BlurView>
    </TouchableOpacity>
  );

  if (loading && !monetizationStats) {
    return (
      <View style={[styles.container, styles.loadingCenter, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textMuted }]}>FETCHING NEURAL REVENUE...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={isDark ? ['#0f0f0f', '#000'] : ['#FDFDFF', '#F5F7FA']}
        style={StyleSheet.absoluteFill}
      />
      
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color={colors.textPrimary} />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>MONETIZATION</Text>
            <BlurView intensity={20} tint="dark" style={[styles.tierBadge, { borderColor: tier.color }]}>
              <MaterialCommunityIcons name={tier.icon} size={10} color={tier.color} />
              <Text style={[styles.tierText, { color: tier.color }]}>{tier.name}</Text>
            </BlurView>
          </View>
          <TouchableOpacity style={styles.headerAction} onPress={() => fetchMonetizationData(user.id)}>
            <Ionicons name="refresh-outline" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <View style={styles.balanceSection}>
            <View style={styles.nodeStatusContainer}>
              <View style={[styles.statusDot, { backgroundColor: useAuthStore.getState().profile?.payouts_enabled ? '#34C759' : '#FFD700' }]} />
              <Text style={[styles.statusText, { color: useAuthStore.getState().profile?.payouts_enabled ? '#34C759' : '#FFD700' }]}>
                {useAuthStore.getState().profile?.payouts_enabled ? 'NEURAL PAYOUT NODE ACTIVE' : 'PAYOUT NODE INITIALIZING'}
              </Text>
            </View>
            <Text style={[styles.balanceLabel, { color: colors.textMuted }]}>AVAILABLE FREQUENCY</Text>
            <Text style={[styles.balanceAmount, { color: colors.textPrimary }]}>
              ${((vibeRewardsSummary?.wallet_balance || 0) - (vibeRewardsSummary?.held_balance || 0)).toFixed(2)}
            </Text>

            <View style={styles.velocityMeterContainer}>
              <View style={styles.velocityHeader}>
                <Text style={styles.velocityLabel}>PAYOUT VELOCITY</Text>
                <Text style={styles.velocityValue}>{Math.round(((vibeRewardsSummary?.wallet_balance || 0) % 100))} / 100</Text>
              </View>
              <View style={styles.velocityBarBg}>
                <LinearGradient
                  colors={['#00CCFF', '#7B2FFF']}
                  start={{x: 0, y: 0}}
                  end={{x: 1, y: 0}}
                  style={[styles.velocityBarFill, { width: `${(vibeRewardsSummary?.wallet_balance || 0) % 100}%` }]}
                />
              </View>
              <Text style={styles.velocitySubtext}>Reaching 100 manifestations triggers an instant sync.</Text>
            </View>

            <TouchableOpacity 
              style={styles.withdrawBtn}
              onPress={handleWithdraw}
              disabled={loading}
            >
              <LinearGradient
                colors={['#FFD700', '#FFA500']}
                style={styles.withdrawGradient}
              >
                {loading ? (
                  <ActivityIndicator color="#000" />
                ) : (
                  <Text style={styles.withdrawText}>WITHDRAW TO BANK</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
            
            {useAuthStore.getState().profile?.stripe_connect_id && (
              <View style={styles.stripeBadge}>
                <FontAwesome name="cc-stripe" size={14} color="#635BFF" />
                <Text style={styles.stripeBadgeText}>STRIPE VERIFIED</Text>
              </View>
            )}
          </View>
          <View style={styles.earningsGrid}>
            {renderEarningCard('TOTAL EARNED', monetizationStats?.total_earned, 'Lifetime sync revenue')}
            {renderEarningCard('PENDING', monetizationStats?.pending_balance, 'Available in 3-5 days', 'pending')}
          </View>

          {renderYieldSimulator()}

          {renderActivityMatrix()}

          <TouchableOpacity style={styles.aiInsightCard} onPress={generateNeuralInsight}>
            <LinearGradient colors={['#7B2FFF22', '#FF339922']} style={styles.aiInsightGradient}>
              <View style={styles.aiInsightHeader}>
                <MaterialCommunityIcons name="brain" size={24} color="#00CCFF" />
                <Text style={styles.aiInsightTitle}>SENTIENT FINANCIAL AUDIT</Text>
              </View>
              {isAiLoading ? (
                <ActivityIndicator color="#00CCFF" style={{ marginVertical: 10 }} />
              ) : (
                <Text style={styles.aiInsightText}>
                  {aiInsight || "Tap to analyze your neural revenue streams and manifest higher synergy."}
                </Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <View style={styles.tabHeader}>
            <TouchableOpacity onPress={() => setActiveTab('insights')} style={[styles.tabBtn, activeTab === 'insights' && styles.activeTab]}>
              <Text style={[styles.tabText, activeTab === 'insights' && styles.activeTabText]}>LIVE FEED</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setActiveTab('history')} style={[styles.tabBtn, activeTab === 'history' && styles.activeTab]}>
              <Text style={[styles.tabText, activeTab === 'history' && styles.activeTabText]}>HISTORY</Text>
            </TouchableOpacity>
          </View>

          {activeTab === 'insights' ? (
            <View style={styles.liveFeedContainer}>
              {vibeRewardTransactions.length > 0 ? (
                vibeRewardTransactions.map((tx) => (
                  <View key={tx.id} style={styles.txRow}>
                    <View style={styles.txIconContainer}>
                       <LinearGradient colors={['#FF3399', '#7B2FFF']} style={styles.txIcon}>
                          <Ionicons name="flash" size={14} color="#fff" />
                       </LinearGradient>
                    </View>
                    <View style={styles.txInfo}>
                      <Text style={styles.txMessage}>{tx.message}</Text>
                      <Text style={styles.txTime}>{new Date(tx.created_at).toLocaleTimeString()}</Text>
                    </View>
                    <View style={styles.txAmountContainer}>
                      <Text style={styles.txAmount}>+${tx.metadata?.amount || '0.00'}</Text>
                    </View>
                  </View>
                ))
              ) : (
                <View style={styles.emptyFeed}>
                   <Ionicons name="pulse" size={32} color="rgba(255,255,255,0.1)" />
                   <Text style={styles.emptyFeedText}>WAITING FOR NEURAL RESONANCE...</Text>
                </View>
              )}
            </View>
          ) : (
            <View style={styles.payoutHistoryContainer}>
               {payoutHistory.length > 0 ? (
                payoutHistory.map((payout) => (
                  <View key={payout.id} style={[styles.payoutItem, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={styles.payoutLeft}>
                      <Text style={[styles.payoutDate, { color: colors.textMuted }]}>
                        {new Date(payout.created_at).toLocaleDateString()}
                      </Text>
                      <Text style={[styles.payoutStatus, { color: payout.status === 'completed' ? '#34C759' : '#FFA500' }]}>
                        {payout.status.toUpperCase()}
                      </Text>
                    </View>
                    <Text style={[styles.payoutAmount, { color: colors.textPrimary }]}>
                      ${payout.amount}
                    </Text>
                  </View>
                ))
              ) : (
                <View style={styles.emptyPayouts}>
                  <Text style={{ color: colors.textMuted }}>No payout history detected.</Text>
                </View>
              )}
            </View>
          )}

          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>MILESTONES</Text>
          {milestones.map(renderMilestone)}

          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>BANKING SETTINGS</Text>
          <TouchableOpacity 
            style={[styles.streamItem, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              navigation.navigate('ConnectBank');
            }}
          >
             <View style={[styles.streamIcon, { backgroundColor: '#34C75922' }]}>
               <Ionicons name="business" size={20} color="#34C759" />
             </View>
             <View style={styles.streamInfo}>
               <Text style={[styles.streamName, { color: colors.textPrimary }]}>Bank Account</Text>
               <View style={styles.bankStatusRow}>
                 <Text style={[styles.streamDesc, { color: colors.textMuted }]}>Link your coordinates for payouts</Text>
                 {bankAccount && (
                   <View style={styles.secureBadge}>
                      <Ionicons name="shield-checkmark" size={10} color="#34C759" />
                      <Text style={styles.secureBadgeText}>ZERO-DRIFT SECURE</Text>
                   </View>
                 )}
               </View>
             </View>
             <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.footer}>
             <Ionicons name="shield-checkmark-outline" size={16} color="#34C759" />
             <Text style={styles.footerText}>Secure payouts powered by Twin World Finance</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    height: 60,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  headerAction: { width: 40, height: 40, justifyContent: 'center', alignItems: 'flex-end' },
  content: { padding: 20, paddingBottom: 100 },
  balanceSection: {
    alignItems: 'center',
    marginVertical: 32,
  },
  nodeStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginBottom: 16,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  stripeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(99, 91, 255, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 16,
  },
  stripeBadgeText: {
    color: '#635BFF',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
  },
  balanceLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 8 },
  balanceAmount: { fontSize: 48, fontWeight: '900', letterSpacing: -1 },
  withdrawBtn: { marginTop: 24, borderRadius: 16, overflow: 'hidden', width: '100%' },
  withdrawGradient: { height: 56, justifyContent: 'center', alignItems: 'center' },
  withdrawText: { color: '#000', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  earningsGrid: { flexDirection: 'row', gap: 12, marginBottom: 32 },
  earningCard: { flex: 1, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  earningLabel: { fontSize: 8, fontWeight: '900', letterSpacing: 1, marginBottom: 8 },
  earningValue: { fontSize: 18, fontWeight: '800', marginBottom: 4 },
  earningSubtitle: { fontSize: 10, fontWeight: '600' },
  sectionTitle: { fontSize: 12, fontWeight: '900', letterSpacing: 2, marginBottom: 16, marginTop: 16 },
  streamList: { gap: 10, marginBottom: 24 },
  streamItem: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 16, 
    borderRadius: 20, 
    borderWidth: 1,
    gap: 12,
    marginBottom: 8
  },
  streamIcon: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  streamInfo: { flex: 1 },
  streamName: { fontSize: 14, fontWeight: '700' },
  streamDesc: { fontSize: 11, marginTop: 2 },
  promoCard: { borderRadius: 24, overflow: 'hidden', marginVertical: 16, borderWidth: 1, borderColor: 'rgba(0, 204, 255, 0.2)' },
  promoGradient: { padding: 24 },
  promoHeader: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 20 },
  promoTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  promoSubtitle: { color: 'rgba(255,255,255,0.6)', fontSize: 12 },
  exploreBtn: { 
    backgroundColor: '#fff', 
    height: 44, 
    borderRadius: 12, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  exploreBtnText: { color: '#000', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  rewardsScroll: { flexDirection: 'row', paddingVertical: 8, marginBottom: 16 },
  rewardPill: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 8, 
    paddingHorizontal: 16, 
    paddingVertical: 10, 
    borderRadius: 20, 
    marginRight: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  rewardPillText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  milestoneRow: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 12,
    alignItems: 'center',
    gap: 16
  },
  milestoneIcon: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  milestoneInfo: { flex: 1 },
  milestoneHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  milestoneTitle: { fontSize: 14, fontWeight: '700' },
  milestoneProgressText: { fontSize: 12, fontWeight: '600' },
  progressBarBg: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.05)', overflow: 'hidden' },
  progressBarFill: { height: '100%', borderRadius: 3 },
  milestoneGoal: { fontSize: 10, marginTop: 8 },
  milestoneDesc: { fontSize: 10, marginBottom: 8, fontStyle: 'italic', opacity: 0.7 },
  completedBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    backgroundColor: '#000',
    borderRadius: 10,
    padding: 2
  },
  loadingCenter: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 20
  },
  payoutItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 8
  },
  payoutLeft: {
    gap: 4
  },
  payoutDate: {
    fontSize: 12,
    fontWeight: '600'
  },
  payoutStatus: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1
  },
  payoutAmount: {
    fontSize: 16,
    fontWeight: '700'
  },
  emptyPayouts: {
    padding: 24,
    alignItems: 'center',
    opacity: 0.5
  },
  comingSoonCard: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.2)',
    marginBottom: 24
  },
  comingSoonGradient: {
    padding: 20
  },
  comingSoonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12
  },
  comingSoonTitle: {
    color: '#FFD700',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2
  },
  comingSoonDesc: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 20
  },
  miniStats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderRadius: 16,
    padding: 12,
    justifyContent: 'space-around'
  },
  miniStat: {
    alignItems: 'center'
  },
  miniStatValue: {
    color: '#FFD700',
    fontSize: 16,
    fontWeight: '900'
  },
  miniStatLabel: {
    color: 'rgba(255, 215, 0, 0.6)',
    fontSize: 8,
    fontWeight: '900',
    marginTop: 2
  },
  miniStatDivider: {
    width: 1,
    height: 20,
    backgroundColor: 'rgba(255, 215, 0, 0.2)'
  },
  footer: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'center', 
    gap: 8, 
    marginTop: 40,
    opacity: 0.6
  },
  footerText: { fontSize: 10, color: '#8E8E93' },
  aiInsightCard: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.2)',
    marginBottom: 24
  },
  aiInsightGradient: {
    padding: 20
  },
  aiInsightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10
  },
  aiInsightTitle: {
    color: '#00CCFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2
  },
  aiInsightText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    lineHeight: 18,
    fontStyle: 'italic'
  },
  tabHeader: {
    flexDirection: 'row',
    gap: 20,
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)'
  },
  tabBtn: {
    paddingBottom: 10
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#00CCFF'
  },
  tabText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2
  },
  activeTabText: {
    color: '#fff'
  },
  liveFeedContainer: {
    gap: 12,
    marginBottom: 32
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: 12,
    borderRadius: 16,
    gap: 12
  },
  txIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 8,
    overflow: 'hidden'
  },
  txIcon: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  txInfo: {
    flex: 1
  },
  txMessage: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600'
  },
  txTime: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 9,
    fontWeight: '700',
    marginTop: 2
  },
  txAmountContainer: {
    alignItems: 'flex-end'
  },
  txAmount: {
    color: '#34C759',
    fontSize: 14,
    fontWeight: '900'
  },
  emptyFeed: {
    padding: 40,
    alignItems: 'center',
    gap: 15
  },
  emptyFeedText: {
    color: 'rgba(255,255,255,0.2)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2
  },
  headerTitleContainer: {
    alignItems: 'center',
    gap: 4,
  },
  tierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
  },
  tierText: {
    fontSize: 7,
    fontWeight: '900',
    letterSpacing: 1,
  },
  activityMatrix: {
    marginVertical: 24,
  },
  matrixGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 8,
  },
  matrixNode: {
    width: (width - 40 - 24) / 7,
    height: (width - 40 - 24) / 7,
    borderRadius: 4,
  },
  matrixFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  matrixFooterText: {
    color: 'rgba(255,255,255,0.2)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
  },
  bankStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  secureBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  secureBadgeText: {
    color: '#34C759',
    fontSize: 7,
    fontWeight: '900',
  },
  velocityMeterContainer: {
    width: '80%',
    marginTop: 20,
    gap: 8,
    alignSelf: 'center'
  },
  velocityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  velocityLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1
  },
  velocityValue: {
    color: '#00CCFF',
    fontSize: 10,
    fontWeight: '900'
  },
  velocityBarBg: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 2,
    overflow: 'hidden'
  },
  velocityBarFill: {
    height: '100%',
    borderRadius: 2
  },
  velocitySubtext: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 8,
    textAlign: 'center',
    fontStyle: 'italic'
  },
  yieldCard: {
    marginBottom: 32,
    borderRadius: 32,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.2)'
  },
  yieldContent: {
    padding: 24,
    alignItems: 'center'
  },
  yieldHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8
  },
  yieldTitle: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2
  },
  yieldDesc: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    textAlign: 'center',
    marginBottom: 20
  },
  gaugeContainer: {
    width: 100,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20
  },
  gaugeCenter: {
    position: 'absolute',
    alignItems: 'center'
  },
  gaugeValue: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '900'
  },
  gaugeLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1
  },
  yieldStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20
  },
  yieldStat: {
    alignItems: 'center',
    gap: 4
  },
  yieldStatLabel: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 8,
    fontWeight: '900'
  },
  yieldStatValue: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900'
  },
  yieldStatDivider: {
    width: 1,
    height: 20,
    backgroundColor: 'rgba(255,255,255,0.1)'
  },
});

export default CreatorMonetizationScreen;
