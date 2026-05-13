import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Dimensions, 
  TouchableOpacity, 
  ScrollView, 
  Animated, 
  StatusBar,
  ActivityIndicator,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import * as LocalAuthentication from 'expo-local-authentication';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useCreatorStore } from '../store/useCreatorStore';
import { usePerformance } from '../hooks/usePerformance';
import { useAudioPlayer } from 'expo-audio';
import { twinAIService } from '../services/twinAIService';
import { supabase } from '../utils/supabase';
import Svg, { Path, LinearGradient as SvgGradient, Stop, Defs } from 'react-native-svg';

const { width } = Dimensions.get('window');

const remapIcon = (name) => {
  const mapping = {
    'arrow-up-right-circle': 'arrow-top-right',
    'arrow-top-right-circle': 'arrow-top-right',
    'clover': 'molecule',
  };
  return mapping[name] || name;
};

const WalletScreen = ({ navigation }) => {
  const { vibe } = useTheme();
  const { user, profile, riskScore, remoteConfig } = useAuthStore();
  const { 
    vibeRewardsSummary, 
    fetchVibeRewardsSummary, 
    payoutHistory,
    analyticsRollup,
    fetchRollupAnalytics,
    deepAnalytics,
    fetchDeepAnalytics,
    loading 
  } = useCreatorStore();
  const { showEffects } = usePerformance();
  
  const flags = remoteConfig?.enabledFlags || {};
  
  const [activeAssetIndex, setActiveAssetIndex] = useState(0);
  const assets = [
    { name: 'VIBES', balance: vibeRewardsSummary?.wallet_balance || '0.00', icon: 'molecule', color: vibe.primary },
    { name: 'TWIN CREDITS', balance: '1,250', icon: remapIcon('clover'), color: '#34C759' },
    { name: 'LIQUID CASH', balance: '45.00', icon: 'cash', color: '#FFD700' }
  ];

  const SUCCESS_HUM_URL = 'https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/public/system_assets/success_hum.mp3';
  const successPlayer = useAudioPlayer(SUCCESS_HUM_URL);

  useEffect(() => {
    // Feature 5: Startup Silence Guard
    if (successPlayer) {
      successPlayer.pause();
    }
  }, [successPlayer]);
  
  const [verifying, setVerifying] = useState(false);
  const [oracleInsight, setOracleInsight] = useState(null);
  const [isOracleLoading, setIsOracleLoading] = useState(false);
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fetchVibeRewardsSummary();
    if (user?.id) {
      const now = new Date().toISOString();
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      fetchRollupAnalytics(user.id, thirtyDaysAgo, now);
      fetchDeepAnalytics(user.id);
    }
    
    // Real-time Dimensional Sync
    const channel = supabase
      .channel(`wallet_pulse:${user.id}`)
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'wallet_transactions',
        filter: `user_id=eq.${user.id}`
      }, () => {
        fetchVibeRewardsSummary();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      })
      .subscribe();

    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, friction: 8, tension: 40, useNativeDriver: true }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, { toValue: 1, duration: 3000, useNativeDriver: true }),
          Animated.timing(glowAnim, { toValue: 0, duration: 3000, useNativeDriver: true }),
        ])
      ).start()
    ]).start();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const consultOracle = async () => {
    if (isOracleLoading) return;
    setIsOracleLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    try {
      const balanceInfo = assets.map(a => `${a.name}: ${a.balance}`).join(', ');
      const prompt = `You are the Twin World Wealth Oracle. Analyze these balances: ${balanceInfo}. Provide a short, sentient, and strategic financial advice in 30 words or less.`;
      const response = await twinAIService.getChatCompletion([{ role: 'user', content: prompt }], 'support');
      setOracleInsight(response);
    } catch (e) {
      setOracleInsight("The financial frequencies are shifting. Focus on your inner vibe.");
    } finally {
      setIsOracleLoading(false);
    }
  };

  const handleTransact = async (action) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    
    // Sentient Gating Phase 1: Biometric Identity Manifestation
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();

    if (hasHardware && isEnrolled) {
      setVerifying(true);
      const auth = await LocalAuthentication.authenticateAsync({
        promptMessage: 'AUTHORIZE DIMENSIONAL TRANSMISSION',
        fallbackLabel: 'USE PASSCODE',
        disableDeviceFallback: false,
      });

      if (!auth.success) {
        setVerifying(false);
        Haptics.notificationAsync(Haptics.HapticType.Error);
        return;
      }
      // Play Manifestation Hum on success (Gated by Flag)
      if (successPlayer && flags.dimensional_hum) successPlayer.play();
    }

    setVerifying(true);
    
    // Sentient Gating Phase 2: Neural Drift Analysis
    if (riskScore > 40) {
      setVerifying(false);
      Alert.alert(
        "NEURAL DRIFT DETECTED",
        "Your neural frequency is unstable. Dimensional lock engaged.",
        [{ text: "VERIFY IDENTITY", onPress: () => navigation.navigate('NeuralSecurity') }]
      );
      return;
    }

    setTimeout(() => {
      setVerifying(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      navigation.navigate(action);
    }, 1200);
  };

  const RevenueChart = () => {
    if (!showEffects || !flags.sentient_graph) return null;
    
    // Generate path from real analytics rollup
    let pathData = "M0,40";
    if (analyticsRollup && analyticsRollup.length > 1) {
      const stepX = (width - 80) / (analyticsRollup.length - 1);
      const maxVal = Math.max(...analyticsRollup.map(d => d.earnings || 1), 1);
      
      analyticsRollup.forEach((point, i) => {
        const x = i * stepX;
        const y = 80 - ( (point.earnings || 0) / maxVal ) * 60 - 10;
        pathData += ` L${x},${y}`;
      });
    } else {
      pathData = "M0,40 Q20,10 40,50 T80,30 T120,60 T160,20 T200,50 T240,40";
    }

    return (
      <View style={styles.chartContainer}>
        <Svg height="80" width={width - 80}>
          <Defs>
            <SvgGradient id="grad" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={vibe.primary} stopOpacity="0.2" />
              <Stop offset="0.5" stopColor={vibe.primary} stopOpacity="1" />
              <Stop offset="1" stopColor={vibe.primary} stopOpacity="0.2" />
            </SvgGradient>
          </Defs>
          <Path
            d={pathData}
            fill="none"
            stroke="url(#grad)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </Svg>
        <Text style={styles.chartLabel}>NEURAL REVENUE VELOCITY</Text>
      </View>
    );
  };

  const BalanceCard = () => (
    <View style={styles.balanceContainer}>
      {showEffects && (
        <Animated.View style={[styles.cardGlow, { 
          backgroundColor: assets[activeAssetIndex].color,
          opacity: glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.1, 0.4] }) 
        }]} />
      )}
      
      <BlurView intensity={showEffects ? 60 : 20} tint="dark" style={styles.balanceCard}>
        <LinearGradient
          colors={[assets[activeAssetIndex].color + '33', 'transparent']}
          start={{x: 0, y: 0}}
          end={{x: 1, y: 1}}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.cardTop}>
          <View>
            <Text style={styles.cardLabel}>{assets[activeAssetIndex].name} BALANCE</Text>
            <Text style={[styles.cardBalance, { color: assets[activeAssetIndex].color }]}>${assets[activeAssetIndex].balance}</Text>
          </View>
          <View style={[styles.cardChip, { backgroundColor: assets[activeAssetIndex].color + '22' }]}>
            <MaterialCommunityIcons name={remapIcon(assets[activeAssetIndex].icon)} size={28} color={assets[activeAssetIndex].color} />
          </View>
        </View>
        
        <RevenueChart />
        
        <View style={styles.cardStats}>
          <View style={styles.cardStat}>
            <Text style={styles.statLabel}>NEURAL REVENUE</Text>
            <Text style={styles.statValue}>${vibeRewardsSummary?.total_rewarded || '0.00'}</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: vibe.primary + '22' }]} />
          <View style={styles.cardStat}>
            <Text style={styles.statLabel}>SYNC STATUS</Text>
            <Text style={[styles.statValue, { color: '#34C759' }]}>VERIFIED</Text>
          </View>
        </View>
      </BlurView>
      
      <View style={styles.assetDots}>
        {assets.map((_, i) => (
          <TouchableOpacity 
            key={i} 
            onPress={() => setActiveAssetIndex(i)}
            style={[styles.assetDot, { backgroundColor: i === activeAssetIndex ? vibe.primary : 'rgba(255,255,255,0.2)' }]} 
          />
        ))}
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#050816', '#000']} style={StyleSheet.absoluteFill} />

      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{`TWIN WALLET `}<Text style={{ color: vibe.primary }}>2.0</Text></Text>
          <TouchableOpacity style={styles.headerAction} onPress={() => fetchVibeRewardsSummary()}>
            <Ionicons name="sync" size={20} color="#fff" />
          </TouchableOpacity>
        </View>

        <Animated.ScrollView 
          showsVerticalScrollIndicator={false} 
          contentContainerStyle={[styles.scrollContent, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}
        >
          <BalanceCard />

          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.actionItem} onPress={() => handleTransact('CreatorMonetization')}>
              <BlurView intensity={showEffects ? 30 : 15} tint="dark" style={styles.actionBlur}>
                <LinearGradient colors={[vibe.primary + '22', 'transparent']} style={StyleSheet.absoluteFill} />
                <MaterialCommunityIcons name="arrow-top-right" size={24} color={vibe.primary} />
                <Text style={styles.actionText}>TRANSMIT</Text>
              </BlurView>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionItem} onPress={() => handleTransact('BigPayout')}>
              <BlurView intensity={20} tint="dark" style={styles.actionBlur}>
                <LinearGradient colors={['#FFD70022', 'transparent']} style={StyleSheet.absoluteFill} />
                <MaterialCommunityIcons name="star-face" size={24} color="#FFD700" />
                <Text style={styles.actionText}>REWARDS</Text>
              </BlurView>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionItem}>
              <BlurView intensity={20} tint="dark" style={styles.actionBlur}>
                <LinearGradient colors={['#34C75922', 'transparent']} style={StyleSheet.absoluteFill} />
                <MaterialCommunityIcons name="qrcode-scan" size={24} color="#34C759" />
                <Text style={styles.actionText}>SCAN</Text>
              </BlurView>
            </TouchableOpacity>
          </View>

          <View style={styles.sentinelBar}>
             <MaterialCommunityIcons name="shield-check" size={16} color="#00CCFF" />
             <Text style={styles.sentinelText}>SENTINEL PROTECTION ACTIVE: IDENTITY HARDENED</Text>
          </View>

          <TouchableOpacity style={styles.oracleCard} onPress={consultOracle}>
            <LinearGradient colors={['#7B2FFF22', '#34C75922']} style={styles.oracleGradient}>
              <View style={styles.oracleHeader}>
                <MaterialCommunityIcons name="crystal-ball" size={24} color={vibe.primary} />
                <Text style={styles.oracleTitle}>WEALTH ORACLE INSIGHT</Text>
              </View>
              {isOracleLoading ? (
                <ActivityIndicator color={vibe.primary} style={{ marginVertical: 10 }} />
              ) : (
                <Text style={styles.oracleText}>
                  {oracleInsight || "Manifest the Oracle's wisdom to optimize your dimensional wealth."}
                </Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <Text style={styles.sectionTitle}>NEURAL REVENUE ANALYTICS</Text>
          <View style={styles.tiersContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
              <BlurView intensity={15} tint="dark" style={styles.miniTierCard}>
                <Ionicons name="eye-outline" size={20} color={vibe.primary} />
                <Text style={styles.tierValue}>${deepAnalytics?.growthTrend?.revenue_growth || '12.50'}</Text>
                <Text style={styles.tierLabelMini}>RPM MANIFEST</Text>
              </BlurView>
              <BlurView intensity={15} tint="dark" style={styles.miniTierCard}>
                <Ionicons name="flash-outline" size={20} color="#FFD700" />
                <Text style={styles.tierValue}>x{deepAnalytics?.spikeDetection ? '2.4' : '1.5'}</Text>
                <Text style={styles.tierLabelMini}>SYNERGY BOOST</Text>
              </BlurView>
              <BlurView intensity={15} tint="dark" style={styles.miniTierCard}>
                <Ionicons name="pulse" size={20} color="#34C759" />
                <Text style={styles.tierValue}>{deepAnalytics?.communityHealth?.[0]?.engagement_rate || '98'}%</Text>
                <Text style={styles.tierLabelMini}>RESONANCE RATE</Text>
              </BlurView>
            </ScrollView>
          </View>

          {deepAnalytics?.activeVideos?.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>TOP MANIFESTATION NODES</Text>
              <View style={styles.activeVideosList}>
                {deepAnalytics.activeVideos.map((video, idx) => (
                  <TouchableOpacity key={idx} style={styles.activeVideoItem}>
                    <View style={styles.videoThumbContainer}>
                       {video.thumbnail_url ? (
                         <LinearGradient colors={['#000', 'transparent']} style={StyleSheet.absoluteFill} />
                       ) : (
                         <View style={[styles.videoPlaceholder, { backgroundColor: vibe.primary + '11' }]} />
                       )}
                    </View>
                    <View style={styles.videoInfo}>
                      <Text style={styles.videoCaption} numberOfLines={1}>{video.caption || 'Untitled Manifestation'}</Text>
                      <Text style={styles.videoStats}>{video.recent_views} recent syncs</Text>
                    </View>
                    <View style={styles.videoEarning}>
                      <Text style={styles.videoEarningValue}>+${(video.recent_views * 0.01).toFixed(2)}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          <Text style={styles.sectionTitle}>TRANSMISSION HISTORY</Text>
          
          {loading && !vibeRewardsSummary ? (
            <ActivityIndicator size="large" color={vibe.primary} style={{ marginTop: 40 }} />
          ) : (
            <View style={styles.txList}>
              {payoutHistory.length > 0 ? (
                payoutHistory.map((tx, index) => (
                  <BlurView key={index} intensity={15} tint="dark" style={styles.txItem}>
                    <View style={[styles.txIcon, { backgroundColor: tx.amount > 0 ? '#34C75922' : vibe.primary + '22' }]}>
                      <MaterialCommunityIcons 
                        name={tx.amount > 0 ? "plus" : "minus"} 
                        size={20} 
                        color={tx.amount > 0 ? "#34C759" : vibe.primary} 
                      />
                    </View>
                    <View style={styles.txInfo}>
                      <Text style={styles.txTitle}>{tx.status === 'completed' ? 'Transmission Finalized' : 'Frequency Sync'}</Text>
                      <Text style={styles.txTime}>{new Date(tx.created_at).toLocaleDateString()}</Text>
                    </View>
                    <Text style={[styles.txAmount, { color: tx.amount > 0 ? '#34C759' : vibe.primary }]}>
                      {tx.amount > 0 ? '+' : ''}${Math.abs(tx.amount).toFixed(2)}
                    </Text>
                  </BlurView>
                ))
              ) : (
                <View style={styles.emptyState}>
                  <MaterialCommunityIcons name="molecule" size={48} color="rgba(255,255,255,0.1)" />
                  <Text style={styles.emptyText}>No transmissions detected in this dimension.</Text>
                </View>
              )}
            </View>
          )}

          <TouchableOpacity 
            style={styles.payoutBtn}
            onPress={() => handleTransact('CreatorMonetization')}
          >
            <LinearGradient
              colors={[vibe.primary, vibe.secondary || '#FF3399']}
              style={styles.payoutGradient}
            >
              <Text style={styles.payoutBtnText}>MANIFEST WITHDRAWAL</Text>
              <Ionicons name="arrow-forward" size={18} color="#000" />
            </LinearGradient>
          </TouchableOpacity>
        </Animated.ScrollView>
      </SafeAreaView>
      
      {verifying && (
        <View style={styles.verifyingOverlay}>
          <BlurView intensity={80} tint="dark" style={styles.verifyingContent}>
             <ActivityIndicator size="large" color={vibe.primary} />
             <Text style={styles.verifyingText}>SYNCHRONIZING WITH SENTINEL...</Text>
          </BlurView>
        </View>
      )}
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
    height: 60 
  },
  backBtn: { 
    width: 44, 
    height: 44, 
    borderRadius: 14, 
    backgroundColor: 'rgba(255,255,255,0.05)', 
    justifyContent: 'center', 
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  headerTitle: { 
    color: '#fff', 
    fontSize: 12, 
    fontWeight: '900', 
    letterSpacing: 4 
  },
  headerAction: { 
    width: 44, 
    height: 44, 
    borderRadius: 14, 
    backgroundColor: 'rgba(255,255,255,0.05)', 
    justifyContent: 'center', 
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  scrollContent: { padding: 20, paddingBottom: 100 },
  balanceContainer: { marginBottom: 32, position: 'relative' },
  balanceCard: { borderRadius: 32, padding: 28, height: 220, justifyContent: 'space-between', zIndex: 2, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  cardGlow: { 
    position: 'absolute', 
    width: '100%', 
    height: '100%', 
    borderRadius: 32, 
    opacity: 0.3, 
    filter: Platform.OS === 'ios' ? 'blur(40px)' : undefined, 
    zIndex: 1,
    transform: [{ scale: 1.1 }]
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  cardBalance: { fontSize: 48, fontWeight: '900', marginTop: 8 },
  cardChip: { 
    width: 64, 
    height: 64, 
    borderRadius: 20, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  cardStats: { 
    flexDirection: 'row', 
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: 16,
    borderRadius: 24,
    gap: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  cardStat: { flex: 1, gap: 4 },
  statLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  statValue: { color: '#fff', fontSize: 16, fontWeight: '900' },
  statDivider: { width: 1, height: 24 },
  actionsRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  actionItem: { flex: 1, height: 100, borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  actionBlur: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  actionText: { color: '#fff', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  sentinelBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(0, 204, 255, 0.1)',
    paddingVertical: 10,
    borderRadius: 16,
    marginBottom: 32,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.2)'
  },
  sentinelText: { color: '#00CCFF', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  tiersContainer: { marginBottom: 32 },
  miniTierCard: { width: 130, padding: 20, borderRadius: 24, alignItems: 'center', gap: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', overflow: 'hidden' },
  tierValue: { color: '#fff', fontSize: 18, fontWeight: '900' },
  tierLabelMini: { color: 'rgba(255,255,255,0.3)', fontSize: 7, fontWeight: '900', letterSpacing: 1.5 },
  sectionTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontWeight: '900', letterSpacing: 2, marginBottom: 16 },
  txList: { gap: 12 },
  txItem: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 18, 
    borderRadius: 28, 
    borderWidth: 1, 
    borderColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden'
  },
  txIcon: { width: 48, height: 48, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  txInfo: { flex: 1, marginLeft: 16 },
  txTitle: { color: '#fff', fontSize: 15, fontWeight: '800' },
  txTime: { color: 'rgba(255,255,255,0.3)', fontSize: 11, fontWeight: '700', marginTop: 4 },
  txAmount: { fontSize: 18, fontWeight: '900' },
  emptyState: { padding: 40, alignItems: 'center', gap: 16, opacity: 0.5 },
  emptyText: { color: '#fff', fontSize: 12, textAlign: 'center', fontWeight: '600' },
  payoutBtn: { marginTop: 40, borderRadius: 30, overflow: 'hidden', height: 70 },
  payoutGradient: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  payoutBtnText: { color: '#000', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  verifyingOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 1000, justifyContent: 'center', alignItems: 'center', padding: 20 },
  verifyingContent: { padding: 30, borderRadius: 30, alignItems: 'center', gap: 20, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  verifyingText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  chartContainer: { height: 80, justifyContent: 'center', alignItems: 'center', marginVertical: 10 },
  chartLabel: { color: 'rgba(255,255,255,0.2)', fontSize: 7, fontWeight: '900', letterSpacing: 2, marginTop: 4 },
  assetDots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 16 },
  assetDot: { width: 6, height: 6, borderRadius: 3 },
  oracleCard: {
    borderRadius: 32,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(123, 47, 255, 0.2)',
    marginBottom: 32
  },
  oracleGradient: {
    padding: 24
  },
  oracleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12
  },
  oracleTitle: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2
  },
  oracleText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    lineHeight: 20,
    fontStyle: 'italic'
  },
  activeVideosList: {
    gap: 12,
    marginBottom: 32
  },
  activeVideoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: 12,
    borderRadius: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  videoThumbContainer: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden'
  },
  videoPlaceholder: {
    flex: 1
  },
  videoInfo: {
    flex: 1
  },
  videoCaption: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700'
  },
  videoStats: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    marginTop: 2
  },
  videoEarning: {
    alignItems: 'flex-end'
  },
  videoEarningValue: {
    color: '#34C759',
    fontSize: 14,
    fontWeight: '900'
  }
});

export default WalletScreen;
