import i18n from '../i18n';
import { formatSmartTime } from '../utils/timeFormatter';
import React, { useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  ScrollView, 
  Dimensions,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useTheme } from '../hooks/useTheme';
import { useCreatorStore } from '../store/useCreatorStore';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');

const VibeRewardsScreen = ({ navigation }) => {
  const { colors, isDark } = useTheme();
  const vibeRewardsSummary = useCreatorStore(state => state?.vibeRewardsSummary);
  const vibeRewardTransactions = useCreatorStore(state => state?.vibeRewardTransactions ?? []);
  const fetchVibeRewardsSummary = useCreatorStore(state => state?.fetchVibeRewardsSummary);
  const fetchVibeRewardTransactions = useCreatorStore(state => state?.fetchVibeRewardTransactions);
  const loading = useCreatorStore(state => state?.loading ?? false);

  useEffect(() => {
    fetchVibeRewardsSummary();
    fetchVibeRewardTransactions();
  }, []);

  const renderTransaction = (tx) => {
    const amount = tx.metadata?.amount || 0;
    const isPositive = amount >= 0;
    
    return (
      <BlurView key={tx.id} intensity={10} tint={isDark ? "dark" : "light"} style={styles.txItem}>
        <View style={[styles.txIcon, { backgroundColor: isPositive ? '#34C75922' : '#FF3B3022' }]}>
          <MaterialCommunityIcons 
            name={isPositive ? "arrow-up-right" : "arrow-down-left"} 
            size={18} 
            color={isPositive ? "#34C759" : "#FF3B30"} 
          />
        </View>
        <View style={styles.txInfo}>
          <Text style={[styles.txMessage, { color: colors.textPrimary }]} numberOfLines={1}>
            {tx.message}
          </Text>
          <Text style={[styles.txDate, { color: colors.textMuted }]}>
            {formatSmartTime(tx.created_at).toLocaleDateString()} at {new Date(tx.created_at)}
          </Text>
        </View>
        <Text style={[styles.txAmount, { color: isPositive ? "#34C759" : colors.textPrimary }]}>
          {isPositive ? '+' : ''}${Math.abs(amount).toFixed(2)}
        </Text>
      </BlurView>
    );
  };

  const stats = [
    { label: 'Total Rewarded', value: `$${vibeRewardsSummary?.total_rewarded || '0.00'}`, reward: 'Lifetime Earned', color: '#FFD700' },
    { label: 'Wallet Balance', value: `$${vibeRewardsSummary?.wallet_balance || '0.00'}`, reward: 'Available Now', color: '#34C759' }
  ];

  if (loading && !vibeRewardsSummary) {
    return (
      <View style={[styles.container, styles.loadingCenter, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textMuted }]}>{i18n.t('syncing_neural_rewards')}</Text>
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
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>{i18n.t('vibe_rewards_1')}</Text>
          <TouchableOpacity onPress={() => {
            fetchVibeRewardsSummary();
            fetchVibeRewardTransactions();
          }}>
            <Ionicons name="refresh-outline" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <View style={styles.heroSection}>
            <LinearGradient
              colors={['#FFD700', '#FFA500']}
              style={styles.heroGradient}
            >
              <MaterialCommunityIcons name="flash" size={48} color="#000" />
              <Text style={styles.heroTitle}>{i18n.t('engagement_revenue')}</Text>
              <Text style={styles.heroSubtitle}>{i18n.t('your_neural_frequency_is_converting_to_v')}</Text>
            </LinearGradient>
          </View>

          <View style={styles.statsRow}>
            {stats.map((stat, index) => (
              <BlurView key={index} intensity={20} tint={isDark ? "dark" : "light"} style={styles.statCard}>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>{stat.label}</Text>
                <Text style={[styles.statValue, { color: colors.textPrimary }]}>{stat.value}</Text>
                <View style={[styles.rewardBadge, { backgroundColor: stat.color + '22' }]}>
                  <Text style={[styles.rewardText, { color: stat.color }]}>{stat.reward}</Text>
                </View>
              </BlurView>
            ))}
          </View>

          <View style={styles.ledgerSection}>
            <View style={styles.ledgerHeader}>
              <Text style={[styles.ledgerTitle, { color: colors.textPrimary }]}>{i18n.t('dimensional_ledger')}</Text>
              <TouchableOpacity>
                <Text style={{ color: colors.primary, fontSize: 10, fontWeight: '900' }}>{i18n.t('view_all')}</Text>
              </TouchableOpacity>
            </View>
            
            {vibeRewardTransactions.length > 0 ? (
              vibeRewardTransactions.map(renderTransaction)
            ) : (
              <View style={styles.emptyLedger}>
                <Ionicons name="receipt-outline" size={32} color={colors.textMuted} />
                <Text style={[styles.emptyText, { color: colors.textMuted }]}>{i18n.t('no_transactions_detected_in_the_current_')}</Text>
              </View>
            )}
          </View>

          <View style={styles.infoCard}>
            <Text style={[styles.infoTitle, { color: colors.textPrimary }]}>{i18n.t('how_it_works_1')}</Text>
            <Text style={[styles.infoDesc, { color: colors.textSecondary }]}>{i18n.t('every_view_and_like_on_your_content_gene')}</Text>
            <View style={styles.rateRow}>
              <View style={styles.rateItem}>
                <Text style={styles.rateValue}>{i18n.t('0_005')}</Text>
                <Text style={styles.rateLabel}>{i18n.t('per_view')}</Text>
              </View>
              <View style={styles.rateDivider} />
              <View style={styles.rateItem}>
                <Text style={styles.rateValue}>{i18n.t('0_01')}</Text>
                <Text style={styles.rateLabel}>{i18n.t('per_like')}</Text>
              </View>
            </View>
          </View>

          <TouchableOpacity 
            style={styles.boostBtn}
            onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)}
          >
            <LinearGradient
              colors={['#7B2FFF', '#FF3399']}
              style={styles.boostGradient}
            >
              <Text style={styles.boostText}>{i18n.t('boost_engagement')}</Text>
              <Ionicons name="rocket" size={20} color="#fff" />
            </LinearGradient>
          </TouchableOpacity>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
  },
  content: { padding: 20 },
  heroSection: {
    borderRadius: 32,
    overflow: 'hidden',
    marginBottom: 24,
  },
  heroGradient: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#000',
    marginTop: 16,
    letterSpacing: 2,
  },
  heroSubtitle: {
    fontSize: 12,
    color: 'rgba(0,0,0,0.6)',
    marginTop: 4,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 12,
  },
  rewardBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  rewardText: {
    fontSize: 12,
    fontWeight: '800',
  },
  infoCard: {
    backgroundColor: 'rgba(255,255,255,0.02)',
    padding: 24,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 32,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 12,
  },
  infoDesc: {
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 20,
  },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 16,
    padding: 16,
  },
  rateItem: {
    flex: 1,
    alignItems: 'center',
  },
  rateValue: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '900',
  },
  rateLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  rateDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  boostBtn: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  boostGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    gap: 12,
  },
  boostText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  ledgerSection: {
    marginBottom: 32,
  },
  ledgerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  ledgerTitle: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
  },
  txItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    gap: 12,
    overflow: 'hidden',
  },
  txIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  txInfo: {
    flex: 1,
  },
  txMessage: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
  },
  txDate: {
    fontSize: 10,
    fontWeight: '600',
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '900',
  },
  emptyLedger: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderRadius: 24,
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  emptyText: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 12,
    textAlign: 'center',
    lineHeight: 18,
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
  }
});

export default VibeRewardsScreen;
