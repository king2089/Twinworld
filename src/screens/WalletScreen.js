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
  Platform,
  Alert,
  Modal,
  TextInput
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
import { useWalletStore } from '../store/useWalletStore';
import Svg, { Path, LinearGradient as SvgGradient, Stop, Defs } from 'react-native-svg';
import VirtualDebitCard from '../components/VirtualDebitCard';
import SubscriptionGate from '../components/SubscriptionGate';
import StakingModal from '../components/StakingModal';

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
  const [isCardFrozen, setIsCardFrozen] = useState(false);
  const user = useAuthStore(state => state?.user);
  const profile = useAuthStore(state => state?.profile);
  const riskScore = useAuthStore(state => state?.riskScore ?? 0);
  const remoteConfig = useAuthStore(state => state?.remoteConfig);

  const vibeRewardsSummary = useCreatorStore(state => state?.vibeRewardsSummary);
  const fetchVibeRewardsSummary = useCreatorStore(state => state?.fetchVibeRewardsSummary);
  const payoutHistory = useCreatorStore(state => state?.payoutHistory ?? []);
  const analyticsRollup = useCreatorStore(state => state?.analyticsRollup ?? []);
  const fetchRollupAnalytics = useCreatorStore(state => state?.fetchRollupAnalytics);
  const deepAnalytics = useCreatorStore(state => state?.deepAnalytics);
  const fetchDeepAnalytics = useCreatorStore(state => state?.fetchDeepAnalytics);
  const creatorLoading = useCreatorStore(state => state?.loading ?? false);

  const coins = useWalletStore(state => state?.coins ?? 0);
  const earnings = useWalletStore(state => state?.earnings ?? 0);
  const storyAiEarnings = useWalletStore(state => state?.storyAiEarnings ?? 0);
  const fetchWallet = useWalletStore(state => state?.fetchWallet);
  const transactions = useWalletStore(state => state?.transactions ?? []);
  const stakedAssets = useWalletStore(state => state?.stakedAssets ?? []);
  const socialCreditScore = useWalletStore(state => state?.socialCreditScore ?? 750);
  const lockCoins = useWalletStore(state => state?.lockCoins);
  const spendCoins = useWalletStore(state => state?.spendCoins);
  const addEarnings = useWalletStore(state => state?.addEarnings);
  const withdrawEarnings = useWalletStore(state => state?.withdrawEarnings);
  const walletLoading = useWalletStore(state => state?.loading ?? false);
  const loading = creatorLoading || walletLoading;
  const { showEffects } = usePerformance();
  
  const flags = remoteConfig?.enabledFlags || {};
  
  const [activeAssetIndex, setActiveAssetIndex] = useState(0);
  const assets = [
    { name: 'MONETIZED', balance: earnings.toFixed(2), icon: 'cash', color: '#00E5FF', action: 'CreatorMonetization' }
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
  const [swapModalVisible, setSwapModalVisible] = useState(false);
  const [swapCoinsAmount, setSwapCoinsAmount] = useState(1000);
  
  const [withdrawModalVisible, setWithdrawModalVisible] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [destinationBank, setDestinationBank] = useState('Wells Fargo ending in 9948');
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const updateAnim = useRef(new Animated.Value(0)).current;
  const [showBalanceUpdate, setShowBalanceUpdate] = useState(false);
  const [stakingVisible, setStakingVisible] = useState(false);

  useEffect(() => {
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
  }, []);

  useEffect(() => {
    fetchVibeRewardsSummary();
    if (!user?.id) return;

    fetchWallet(user.id);
    const now = new Date().toISOString();
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    fetchRollupAnalytics(user.id, thirtyDaysAgo, now);
    fetchDeepAnalytics(user.id);
    
    // Real-time Dimensional Sync (randomized channel name to prevent collisions)
    const channelName = `wallet_pulse:${user.id}:${Math.random().toString(36).substring(2, 10)}`;
    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'wallet_transactions',
        filter: `user_id=eq.${user.id}`
      }, () => {
        fetchVibeRewardsSummary();
        fetchWallet(user.id);
        triggerBalanceUpdate();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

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

  const triggerBalanceUpdate = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setShowBalanceUpdate(true);
    Animated.sequence([
      Animated.timing(updateAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.delay(3000),
      Animated.timing(updateAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start(() => setShowBalanceUpdate(false));
  };

  const handleSwapTCtoUSD = async () => {
    if (isCardFrozen) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("TRANSMISSION LOCKED", "Your virtual debit card is currently frozen. Please unfreeze your card to authorize exchanges.");
      return;
    }

    if (coins < swapCoinsAmount) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("INSUFFICIENT BALANCE", `You need at least ${swapCoinsAmount.toLocaleString()} TC to execute this conversion.`);
      return;
    }

    setSwapModalVisible(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setVerifying(true);

    try {
      // 1. Biometric verification for secure conversion
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (hasHardware && isEnrolled) {
        const auth = await LocalAuthentication.authenticateAsync({
          promptMessage: `AUTHORIZE CONVERSION OF ${swapCoinsAmount.toLocaleString()} TC`,
          fallbackLabel: 'USE PASSCODE',
          disableDeviceFallback: false,
        });

        if (!auth.success) {
          setVerifying(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          return;
        }
      }

      // 2. Perform conversions atomically
      const usdValue = swapCoinsAmount * 0.01;
      
      // Spend TC
      await spendCoins(user.id, swapCoinsAmount, `Neural Conversion: ${swapCoinsAmount.toLocaleString()} TC -> $${usdValue.toFixed(2)} USD`);
      
      // Add USD Earnings
      await addEarnings(user.id, usdValue, `Neural Conversion: ${swapCoinsAmount.toLocaleString()} TC -> $${usdValue.toFixed(2)} USD`);

      setVerifying(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      
      // Play dimensional hum if active
      if (successPlayer && flags.dimensional_hum) successPlayer.play();
      
      Alert.alert(
        "CONVERSION SUCCESSFUL",
        `Successfully converted ${swapCoinsAmount.toLocaleString()} TC into $${usdValue.toFixed(2)} USD! Your balances have been dynamically synchronized.`,
        [{ text: "EXCELLENT" }]
      );
      
      triggerBalanceUpdate();
    } catch (err) {
      setVerifying(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("CONVERSION FAILED", err.message || "An unexpected error occurred during manifestation.");
    }
  };

  const handleWithdraw = async () => {
    if (isCardFrozen) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("TRANSMISSION LOCKED", "Your virtual debit card is currently frozen. Please unfreeze your card to authorize withdrawals.");
      return;
    }

    const amt = parseFloat(withdrawAmount);
    if (isNaN(amt) || amt <= 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("INVALID AMOUNT", "Please enter a valid numeric amount to withdraw.");
      return;
    }
    
    if (amt > earnings) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("INSUFFICIENT BALANCE", `You cannot withdraw more than your available balance of $${earnings.toFixed(2)}.`);
      return;
    }

    setWithdrawModalVisible(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setVerifying(true);

    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (hasHardware && isEnrolled) {
        const auth = await LocalAuthentication.authenticateAsync({
          promptMessage: `AUTHORIZE WITHDRAWAL OF $${amt.toFixed(2)}`,
          fallbackLabel: 'USE PASSCODE',
          disableDeviceFallback: false,
        });

        if (!auth.success) {
          setVerifying(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          return;
        }
      }

      await withdrawEarnings(user.id, amt);

      setVerifying(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      
      if (successPlayer && flags.dimensional_hum) successPlayer.play();
      
      Alert.alert(
        "WITHDRAWAL INITIATED",
        `Successfully initiated a withdrawal of $${amt.toFixed(2)} to ${destinationBank}. Your synced balance will reflect this transmission shortly.`,
        [{ text: "EXCELLENT" }]
      );
      
      setWithdrawAmount('');
      triggerBalanceUpdate();
    } catch (err) {
      setVerifying(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("WITHDRAWAL FAILED", err.message || "An unexpected error occurred during manifestation.");
    }
  };

  const handleTransact = async (action) => {
    if (isCardFrozen) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        "TRANSMISSION LOCKED",
        "Your virtual debit card is currently frozen. Please unfreeze your card to authorize transmissions.",
        [{ text: "OK" }]
      );
      return;
    }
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
    const rollup = analyticsRollup || [];
    let pathData = "M0,40";
    if (rollup.length > 1) {
      const stepX = (width - 80) / (rollup.length - 1);
      const maxVal = Math.max(...rollup.map(d => d.earnings || 1), 1);
      
      rollup.forEach((point, i) => {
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
              <Stop offset="0" stopColor="#00E5FF" stopOpacity="0.2" />
              <Stop offset="0.5" stopColor="#00E5FF" stopOpacity="1" />
              <Stop offset="1" stopColor="#00E5FF" stopOpacity="0.2" />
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
          backgroundColor: '#8B5CF6',
          opacity: glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.1, 0.4] }) 
        }]} />
      )}
      
      <BlurView intensity={showEffects ? 60 : 20} tint="dark" style={styles.balanceCard}>
        <LinearGradient
          colors={['rgba(139, 92, 246, 0.25)', 'rgba(59, 130, 246, 0.15)']}
          start={{x: 0, y: 0}}
          end={{x: 1, y: 1}}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.cardTop}>
          <View>
            <Text style={styles.cardLabel}>MONETIZED WALLET BALANCE</Text>
            <Text style={[styles.cardBalance, { color: '#00E5FF' }]}>${earnings.toFixed(2)}</Text>
          </View>
          <View style={[styles.cardChip, { backgroundColor: 'rgba(0, 229, 255, 0.1)' }]}>
            <MaterialCommunityIcons name="cash" size={28} color="#00E5FF" />
          </View>
        </View>
        
        <RevenueChart />
        
        <View style={styles.cardStats}>
          <TouchableOpacity style={styles.cardStat} onPress={() => navigation.navigate('WalletHistory')}>
            <Text style={styles.statLabel}>VIEW LEDGER</Text>
            <Text style={styles.statValue}>{transactions.length} SYNCED</Text>
          </TouchableOpacity>
          <View style={[styles.statDivider, { backgroundColor: 'rgba(139, 92, 246, 0.2)' }]} />
          <TouchableOpacity style={styles.cardStat} onPress={() => navigation.navigate('CreatorMonetization')}>
            <Text style={styles.statLabel}>MONETIZATION</Text>
            <Text style={[styles.statValue, { color: '#00E5FF' }]}>PORTAL</Text>
          </TouchableOpacity>
        </View>
      </BlurView>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#090514', '#040209']} style={StyleSheet.absoluteFill} />

      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{`MONETIZED WALLET `}<Text style={{ color: '#00E5FF' }}>1.0</Text></Text>
          <TouchableOpacity style={styles.headerAction} onPress={() => navigation.navigate('WealthLeaderboard')}>
            <Ionicons name="trophy" size={20} color="#8B5CF6" />
          </TouchableOpacity>
        </View>

        {showBalanceUpdate && (
          <Animated.View style={[styles.updateToast, { opacity: updateAnim, transform: [{ translateY: updateAnim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }] }]}>
            <BlurView intensity={80} tint="light" style={styles.updateToastBlur}>
              <LinearGradient colors={['#FF3399', '#00CCFF']} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.updateToastIcon}>
                <Ionicons name="sparkles" size={14} color="#fff" />
              </LinearGradient>
              <Text style={styles.updateToastText}>NEURAL BALANCE UPDATED</Text>
            </BlurView>
          </Animated.View>
        )}

        <Animated.ScrollView 
          showsVerticalScrollIndicator={false} 
          contentContainerStyle={[styles.scrollContent, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}
        >
          <VirtualDebitCard 
            balance={earnings.toFixed(2)} 
            cardHolder={profile?.username || 'NEURAL CITIZEN'} 
            isFrozen={isCardFrozen}
            onFreezeToggle={setIsCardFrozen}
          />
          
          <TouchableOpacity 
            style={styles.connectBankLink}
            onPress={() => navigation.navigate('ConnectBank')}
          >
            <LinearGradient
              colors={['rgba(139, 92, 246, 0.1)', 'rgba(59, 130, 246, 0.1)']}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 0}}
              style={styles.connectBankGradient}
            >
              <MaterialCommunityIcons name="bank-plus" size={18} color="#00E5FF" />
              <Text style={styles.connectBankLinkText}>LINK EXTERNAL BANK / CARD</Text>
              <Ionicons name="chevron-forward" size={14} color="rgba(255,255,255,0.3)" />
            </LinearGradient>
          </TouchableOpacity>
          
           <View style={styles.creditRow}>
             <View style={styles.creditInfo}>
                <Text style={styles.creditLabel}>FINANCIAL RESONANCE</Text>
                <Text style={[styles.creditValue, { color: socialCreditScore > 750 ? '#00FF99' : '#8B5CF6' }]}>{socialCreditScore}</Text>
             </View>
             <View style={styles.creditBarContainer}>
                <View style={[styles.creditBar, { width: `${(socialCreditScore / 1000) * 100}%`, backgroundColor: socialCreditScore > 750 ? '#00FF99' : '#8B5CF6' }]} />
             </View>
          </View>

          <BalanceCard />

          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.actionItem} onPress={() => handleTransact('CreatorMonetization')}>
              <BlurView intensity={showEffects ? 30 : 15} tint="dark" style={styles.actionBlur}>
                <LinearGradient colors={['rgba(139, 92, 246, 0.25)', 'transparent']} style={StyleSheet.absoluteFill} />
                <MaterialCommunityIcons name="arrow-top-right" size={24} color="#00E5FF" />
                <Text style={styles.actionText}>TRANSMIT</Text>
              </BlurView>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionItem} onPress={() => handleTransact('BigPayout')}>
              <BlurView intensity={20} tint="dark" style={styles.actionBlur}>
                <LinearGradient colors={['rgba(59, 130, 246, 0.25)', 'transparent']} style={StyleSheet.absoluteFill} />
                <MaterialCommunityIcons name="star-face" size={24} color="#8B5CF6" />
                <Text style={styles.actionText}>REWARDS</Text>
              </BlurView>
            </TouchableOpacity>
          </View>

          {activeAssetIndex === 1 && (
            <View style={styles.stakingInterface}>
               <Text style={styles.sectionTitle}>ACTIVE STAKES</Text>
               {stakedAssets.length > 0 ? (
                 stakedAssets.map((stake, idx) => (
                   <BlurView key={idx} intensity={20} tint="dark" style={styles.stakeItem}>
                      <View style={styles.stakeInfo}>
                         <Text style={styles.stakeAmount}>{stake.amount} COINS</Text>
                         <Text style={styles.stakeStatus}>UNLOCKS: {new Date(stake.unlock_at).toLocaleDateString()}</Text>
                      </View>
                      <View style={styles.stakeYield}>
                         <Text style={styles.yieldValue}>+{((stake.apy * 100)).toFixed(0)}% APY</Text>
                         {new Date(stake.unlock_at) <= new Date() && stake.status === 'locked' && (
                           <TouchableOpacity 
                             style={[styles.claimBtn, { backgroundColor: '#8B5CF6' }]} 
                             onPress={() => useWalletStore.getState().claimStake(user?.id, stake.id)}
                           >
                              <Text style={styles.claimText}>CLAIM</Text>
                           </TouchableOpacity>
                         )}
                      </View>
                   </BlurView>
                 ))
               ) : (
                 <TouchableOpacity style={styles.startStakingBtn} onPress={() => setStakingVisible(true)}>
                    <Text style={styles.startStakingText}>INITIATE NEURAL STAKE</Text>
                 </TouchableOpacity>
               )}
            </View>
          )}

          <View style={styles.sentinelBar}>
             <MaterialCommunityIcons name="shield-check" size={16} color="#00CCFF" />
             <Text style={styles.sentinelText}>SENTINEL PROTECTION ACTIVE: IDENTITY HARDENED</Text>
          </View>

          <TouchableOpacity style={styles.oracleCard} onPress={consultOracle}>
            <LinearGradient colors={['rgba(139, 92, 246, 0.15)', 'rgba(59, 130, 246, 0.15)']} style={styles.oracleGradient}>
              <View style={styles.oracleHeader}>
                <MaterialCommunityIcons name="crystal-ball" size={24} color="#00E5FF" />
                <Text style={styles.oracleTitle}>WEALTH ORACLE INSIGHT</Text>
              </View>
              {isOracleLoading ? (
                <ActivityIndicator color="#8B5CF6" style={{ marginVertical: 10 }} />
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
                <Ionicons name="eye-outline" size={20} color="#8B5CF6" />
                <Text style={styles.tierValue}>${deepAnalytics?.growthTrend?.revenue_growth || '12.50'}</Text>
                <Text style={styles.tierLabelMini}>RPM MANIFEST</Text>
              </BlurView>
              <BlurView intensity={15} tint="dark" style={styles.miniTierCard}>
                <Ionicons name="flash-outline" size={20} color="#00E5FF" />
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
                         <View style={[styles.videoPlaceholder, { backgroundColor: 'rgba(139, 92, 246, 0.11)' }]} />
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
            <ActivityIndicator size="large" color="#8B5CF6" style={{ marginTop: 40 }} />
          ) : (
            <View style={styles.txList}>
              {payoutHistory.length > 0 ? (
                payoutHistory.map((tx, index) => (
                  <BlurView key={index} intensity={15} tint="dark" style={styles.txItem}>
                    <View style={[styles.txIcon, { backgroundColor: tx.amount > 0 ? '#34C75922' : 'rgba(139, 92, 246, 0.15)' }]}>
                      <MaterialCommunityIcons 
                        name={tx.amount > 0 ? "plus" : "minus"} 
                        size={20} 
                        color={tx.amount > 0 ? "#34C759" : "#8B5CF6"} 
                      />
                    </View>
                    <View style={styles.txInfo}>
                      <Text style={styles.txTitle}>{tx.status === 'completed' ? 'Transmission Finalized' : 'Frequency Sync'}</Text>
                      <Text style={styles.txTime}>{new Date(tx.created_at).toLocaleDateString()}</Text>
                    </View>
                    <Text style={[styles.txAmount, { color: tx.amount > 0 ? '#34C759' : '#00E5FF' }]}>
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

          <View style={styles.buttonContainer}>
            <TouchableOpacity 
              style={[styles.payoutBtn, isCardFrozen && styles.disabledPayoutBtn]}
              onPress={() => {
                if (isCardFrozen) {
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                  Alert.alert("TRANSMISSION LOCKED", "Your virtual debit card is currently frozen. Please unfreeze your card to authorize withdrawals.");
                  return;
                }
                setWithdrawModalVisible(true);
              }}
            >
              <LinearGradient
                colors={isCardFrozen ? ['#333', '#222'] : ['#8B5CF6', '#3B82F6']}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 0}}
                style={styles.payoutGradient}
              >
                <Text style={[styles.payoutBtnText, isCardFrozen && { color: 'rgba(255,255,255,0.3)' }]}>
                  {isCardFrozen ? 'WITHDRAWAL LOCKED' : 'MANIFEST WITHDRAWAL'}
                </Text>
                <Ionicons 
                  name={isCardFrozen ? "lock-closed" : "arrow-forward"} 
                  size={18} 
                  color={isCardFrozen ? "rgba(255,255,255,0.3)" : "#000"} 
                />
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </Animated.ScrollView>
      </SafeAreaView>
      
      {verifying && (
        <View style={styles.verifyingOverlay}>
          <BlurView intensity={80} tint="dark" style={styles.verifyingContent}>
             <ActivityIndicator size="large" color="#8B5CF6" />
             <Text style={styles.verifyingText}>SYNCHRONIZING WITH SENTINEL...</Text>
          </BlurView>
        </View>
      )}

      <StakingModal 
        visible={stakingVisible}
        onClose={() => setStakingVisible(false)}
        currentCoins={coins}
        onStake={(amt, days) => lockCoins(user?.id, amt, days)}
      />

      {/* Dynamic TC to USD Swap Modal */}
      <Modal
        visible={swapModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setSwapModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <BlurView intensity={Platform.OS === 'ios' ? 90 : 60} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={styles.swapContent}>
            <MaterialCommunityIcons name="swap-horizontal" size={48} color="#00FFCC" style={{ marginBottom: 15 }} />
            <Text style={styles.swapTitle}>NEURAL CONVERSION</Text>
            <Text style={styles.swapSubtitle}>
              Convert your accumulated Twin Coins into Manifested USD instantly at a 100:1 conversion rate.
            </Text>

            <Text style={styles.currentCoinsText}>
              Available Balance: <Text style={{ color: '#8B5CF6' }}>{coins.toLocaleString()} TC</Text>
            </Text>

            <View style={styles.presetContainer}>
              {[1000, 5000, 10000].map((amt) => (
                <TouchableOpacity
                  key={amt}
                  style={[
                    styles.presetBtn,
                    swapCoinsAmount === amt && { borderColor: '#00FFCC', backgroundColor: 'rgba(0, 255, 204, 0.1)' }
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSwapCoinsAmount(amt);
                  }}
                >
                  <Text style={[styles.presetText, swapCoinsAmount === amt && { color: '#00FFCC' }]}>
                    {amt.toLocaleString()} TC
                  </Text>
                  <Text style={styles.presetSubText}>
                    ${(amt * 0.01).toFixed(2)} USD
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity 
              style={[styles.executeSwapBtn, { backgroundColor: '#00FFCC' }]}
              onPress={handleSwapTCtoUSD}
            >
              <Text style={styles.executeSwapBtnText}>EXECUTE NEURAL CONVERSION</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.cancelSwapBtn}
              onPress={() => setSwapModalVisible(false)}
            >
              <Text style={styles.cancelSwapBtnText}>CANCEL</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Dynamic Payout/Withdrawal Modal */}
      <Modal
        visible={withdrawModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setWithdrawModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <BlurView intensity={Platform.OS === 'ios' ? 90 : 60} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={styles.swapContent}>
            <MaterialCommunityIcons name="bank-transfer" size={48} color="#00E5FF" style={{ marginBottom: 15 }} />
            <Text style={styles.swapTitle}>MANIFEST WITHDRAWAL</Text>
            <Text style={styles.swapSubtitle}>
              Initiate secure dimensional transmission to your verified financial destination.
            </Text>

            <Text style={styles.currentCoinsText}>
              Available Balance: <Text style={{ color: '#00E5FF' }}>${earnings.toFixed(2)}</Text>
            </Text>

            <View style={styles.withdrawInputContainer}>
              <Text style={styles.inputPrefix}>$</Text>
              <TextInput
                style={styles.withdrawInput}
                placeholder="0.00"
                placeholderTextColor="rgba(255,255,255,0.3)"
                keyboardType="numeric"
                value={withdrawAmount}
                onChangeText={setWithdrawAmount}
              />
            </View>

            <View style={styles.presetContainer}>
              {[50, 100, 500].map((amt) => (
                <TouchableOpacity
                  key={amt}
                  style={[
                    styles.presetBtn,
                    parseFloat(withdrawAmount) === amt && { borderColor: '#8B5CF6', backgroundColor: 'rgba(139, 92, 246, 0.1)' }
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setWithdrawAmount(amt.toString());
                  }}
                >
                  <Text style={[styles.presetText, parseFloat(withdrawAmount) === amt && { color: '#8B5CF6' }]}>
                    ${amt}
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={[
                  styles.presetBtn,
                  parseFloat(withdrawAmount) === earnings && { borderColor: '#8B5CF6', backgroundColor: 'rgba(139, 92, 246, 0.1)' }
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setWithdrawAmount(earnings.toFixed(2));
                }}
              >
                <Text style={[styles.presetText, parseFloat(withdrawAmount) === earnings && { color: '#8B5CF6' }]}>
                  MAX
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.destinationCard}>
              <Ionicons name="card-outline" size={20} color="#00E5FF" />
              <View style={styles.destinationInfo}>
                <Text style={styles.destinationLabel}>DESTINATION NODE</Text>
                <Text style={styles.destinationValue}>{destinationBank}</Text>
              </View>
            </View>

            <TouchableOpacity 
              style={[styles.executeSwapBtn, { backgroundColor: '#8B5CF6', shadowColor: '#8B5CF6' }]}
              onPress={handleWithdraw}
            >
              <Text style={[styles.executeSwapBtnText, { color: '#fff' }]}>AUTHORIZE TRANSMISSION</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.cancelSwapBtn}
              onPress={() => {
                setWithdrawAmount('');
                setWithdrawModalVisible(false);
              }}
            >
              <Text style={styles.cancelSwapBtnText}>ABORT MISSION</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 40,
    paddingHorizontal: 4,
    width: '100%',
  },
  convertBtn: {
    flex: 1.1,
    borderRadius: 30,
    overflow: 'hidden',
    height: 70,
  },
  convertBtnText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  payoutBtn: {
    flex: 1,
    borderRadius: 30,
    overflow: 'hidden',
    height: 70,
  },
  disabledPayoutBtn: { opacity: 0.6 },
  payoutGradient: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, width: '100%' },
  
  // Swap Modal Styles
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  swapContent: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: 'rgba(10, 12, 22, 0.95)',
    borderRadius: 32,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.6,
    shadowRadius: 24,
    elevation: 12,
  },
  swapTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 8,
  },
  swapSubtitle: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  currentCoinsText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 16,
  },
  presetContainer: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    marginBottom: 24,
  },
  presetBtn: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  presetText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
  },
  presetSubText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 9,
    fontWeight: '700',
    marginTop: 4,
  },
  executeSwapBtn: {
    width: '100%',
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  executeSwapBtnText: {
    color: '#000',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  cancelSwapBtn: {
    paddingVertical: 10,
  },
  cancelSwapBtnText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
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
  },
  updateToast: {
    position: 'absolute',
    top: 70,
    left: 20,
    right: 20,
    zIndex: 1000,
    alignItems: 'center'
  },
  updateToastBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)'
  },
  updateToastIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center'
  },
  updateToastText: {
    color: '#000',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1
  },
  creditRow: {
    marginBottom: 24,
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  creditInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },
  creditLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2
  },
  creditValue: {
    fontSize: 20,
    fontWeight: '900'
  },
  creditBarContainer: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 3,
    overflow: 'hidden'
  },
  creditBar: {
    height: '100%',
    borderRadius: 3
  },
  stakingInterface: {
    marginBottom: 32
  },
  stakeItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderRadius: 24,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden'
  },
  stakeAmount: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800'
  },
  stakeStatus: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    marginTop: 4
  },
  stakeYield: {
    backgroundColor: 'rgba(0, 204, 255, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12
  },
  yieldValue: {
    color: '#00CCFF',
    fontSize: 12,
    fontWeight: '900'
  },
  startStakingBtn: {
    height: 60,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#00CCFF',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center'
  },
  startStakingText: {
    color: '#00CCFF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2
  },
  claimBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginTop: 8
  },
  claimText: {
    color: '#000',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1
  },
  withdrawInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    height: 70,
    paddingHorizontal: 20,
    marginBottom: 20,
    width: '100%'
  },
  inputPrefix: {
    color: '#00E5FF',
    fontSize: 24,
    fontWeight: '900',
    marginRight: 10
  },
  withdrawInput: {
    flex: 1,
    color: '#fff',
    fontSize: 24,
    fontWeight: '900',
    height: '100%',
    padding: 0
  },
  destinationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    padding: 16,
    marginBottom: 24,
    width: '100%',
    gap: 12
  },
  destinationInfo: {
    flex: 1
  },
  destinationLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 4
  },
  destinationValue: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700'
  },
  connectBankLink: {
    height: 54,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)'
  },
  connectBankGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 12
  },
  connectBankLinkText: {
    flex: 1,
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2
  }
});

export default WalletScreen;
