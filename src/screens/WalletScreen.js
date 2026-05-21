import i18n from '../i18n';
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
import StakingModal from '../components/StakingModal';

const { width } = Dimensions.get('window');

const WalletScreen = ({ navigation }) => {
  const { vibe } = useTheme();
  
  // Auth & Store bindings
  const user = useAuthStore(state => state?.user);
  const profile = useAuthStore(state => state?.profile);
  const riskScore = useAuthStore(state => state?.riskScore ?? 0);
  const remoteConfig = useAuthStore(state => state?.remoteConfig);

  const payoutHistory = useCreatorStore(state => state?.payoutHistory ?? []);
  const bankAccount = useCreatorStore(state => state?.bankAccount);
  const fetchMonetizationData = useCreatorStore(state => state?.fetchMonetizationData);
  const creatorLoading = useCreatorStore(state => state?.loading ?? false);

  const coins = useWalletStore(state => state?.coins ?? 0);
  const earnings = useWalletStore(state => state?.earnings ?? 0);
  const hubEarnings = useWalletStore(state => state?.hubEarnings ?? 0);
  const twinCard = useWalletStore(state => state?.twinCard);
  
  const fetchWallet = useWalletStore(state => state?.fetchWallet);
  const transactions = useWalletStore(state => state?.transactions ?? []);
  const stakedAssets = useWalletStore(state => state?.stakedAssets ?? []);
  const socialCreditScore = useWalletStore(state => state?.socialCreditScore ?? 750);
  
  const swapTwinCredits = useWalletStore(state => state?.swapTwinCredits);
  const withdrawTwinCredits = useWalletStore(state => state?.withdrawTwinCredits);
  const boostTwinCredits = useWalletStore(state => state?.boostTwinCredits);
  const withdrawEarnings = useWalletStore(state => state?.withdrawEarnings);
  const claimHubEarnings = useWalletStore(state => state?.claimHubEarnings);
  const applyForTwinCard = useWalletStore(state => state?.applyForTwinCard);
  const toggleCardFreezeState = useWalletStore(state => state?.toggleCardFreezeState);
  
  const walletLoading = useWalletStore(state => state?.loading ?? false);
  const loading = creatorLoading || walletLoading;
  const { showEffects } = usePerformance();
  
  const flags = remoteConfig?.enabledFlags || {};

  // Audio configuration
  const SUCCESS_HUM_URL = 'https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/public/system_assets/success_hum.mp3';
  const successPlayer = useAudioPlayer(SUCCESS_HUM_URL);

  useEffect(() => {
    if (successPlayer) {
      successPlayer.pause();
    }
  }, [successPlayer]);

  // Terminal & UI Animations
  const typingTimer = useRef(null);
  const [typedInsight, setTypedInsight] = useState('');
  const [isOracleLoading, setIsOracleLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const [showBalanceUpdate, setShowBalanceUpdate] = useState(false);
  const updateAnim = useRef(new Animated.Value(0)).current;
  
  // Modals visibility controls
  const [swapModalVisible, setSwapModalVisible] = useState(false);
  const [customSwapAmount, setCustomSwapAmount] = useState('500');
  
  const [withdrawModalVisible, setWithdrawModalVisible] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [stakingVisible, setStakingVisible] = useState(false);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, friction: 8, tension: 40, useNativeDriver: true }),
    ]).start();
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    fetchWallet(user.id);
    fetchMonetizationData(user.id);
    
    // Postgres sync listener for wallet updates
    const channelName = `wallet_sync_v2:${user.id}:${Math.random().toString(36).substring(2, 10)}`;
    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'wallet_transactions',
        filter: `user_id=eq.${user.id}`
      }, () => {
        fetchWallet(user.id);
        fetchMonetizationData(user.id);
        triggerBalanceToast();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      if (typingTimer.current) clearInterval(typingTimer.current);
    };
  }, [user?.id]);

  const typeText = (text) => {
    if (typingTimer.current) clearInterval(typingTimer.current);
    let index = 0;
    setTypedInsight('');
    typingTimer.current = setInterval(() => {
      if (index < text.length) {
        setTypedInsight(text.substring(0, index + 1));
        index++;
      } else {
        clearInterval(typingTimer.current);
      }
    }, 15);
  };

  const consultOracle = async () => {
    if (isOracleLoading) return;
    setIsOracleLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    try {
      const prompt = `You are the Twinworld Sentient Wealth Oracle. Analyze this node metrics: Coins balance: ${coins} TC, Settled Earnings: $${earnings.toFixed(2)} USD. Provide strategic financial advice in 30 words or less.`;
      const response = await twinAIService.getChatCompletion([{ role: 'user', content: prompt }], 'support');
      setIsOracleLoading(false);
      typeText(response || "Align your frequencies to manifest abundance.");
    } catch (e) {
      setIsOracleLoading(false);
      typeText("Sentinel interference detected. Calibrate your neural nodes.");
    }
  };

  const triggerBalanceToast = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setShowBalanceUpdate(true);
    updateAnim.setValue(0);
    Animated.sequence([
      Animated.timing(updateAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.delay(3000),
      Animated.timing(updateAnim, { toValue: 0, duration: 400, useNativeDriver: true })
    ]).start(() => setShowBalanceUpdate(false));
  };

  // 1. Swap Math & Actions
  const getSwapError = () => {
    const amt = parseInt(customSwapAmount, 10);
    if (customSwapAmount === '') return 'Please enter an amount';
    if (isNaN(amt) || amt < 500) return 'Minimum 500 TC required for conversion';
    if (amt > coins) return `Exceeds available balance of ${coins.toLocaleString()} TC`;
    return null;
  };

  const handleSwap = async () => {
    const amt = parseInt(customSwapAmount, 10);
    if (isNaN(amt) || amt < 500 || amt > coins) return;

    setSwapModalVisible(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setVerifying(true);

    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (hasHardware && isEnrolled) {
        const auth = await LocalAuthentication.authenticateAsync({
          promptMessage: `AUTHORIZE SWAP OF ${amt.toLocaleString()} TC`,
          fallbackLabel: 'USE PASSCODE',
          disableDeviceFallback: false,
        });

        if (!auth.success) {
          setVerifying(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          return;
        }
      }

      const usdValue = amt * 0.01;
      await swapTwinCredits(user.id, amt, usdValue);
      setVerifying(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (successPlayer && flags.dimensional_hum) successPlayer.play();
      Alert.alert("SWAP COMPLETE", `Successfully converted ${amt.toLocaleString()} TC into $${usdValue.toFixed(2)} USD.`);
      triggerBalanceToast();
    } catch (err) {
      setVerifying(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("SWAP FAILED", err.message || "Ledger transaction rejected.");
    }
  };

  // 2. Withdrawal Actions
  const handleWithdraw = async () => {
    if (twinCard && twinCard.status === 'FROZEN') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("TRANSMISSION LOCKED", "Your virtual card is frozen. Please unfreeze it to cash out.");
      return;
    }

    if (!bankAccount) {
      setWithdrawModalVisible(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        "NEURAL LINK REQUIRED",
        "To cash out USD, you must link an external bank account or onboard with Stripe first.",
        [
          { text: "CANCEL", style: "cancel" },
          { text: "LINK BANK / STRIPE", onPress: () => navigation.navigate("ConnectBank") }
        ]
      );
      return;
    }

    const amt = parseFloat(withdrawAmount);
    if (isNaN(amt) || amt <= 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("INVALID AMOUNT", "Please enter a valid amount to withdraw.");
      return;
    }

    if (amt > earnings) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("INSUFFICIENT BALANCE", `Available cash: $${earnings.toFixed(2)}.`);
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
      Alert.alert("WITHDRAWAL INITIATED", `Successfully initiated withdrawal of $${amt.toFixed(2)} to linked bank account.`);
      setWithdrawAmount('');
      triggerBalanceToast();
    } catch (err) {
      setVerifying(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("WITHDRAWAL FAILED", err.message || "Failed to process withdrawal.");
    }
  };

  // 3. Boost Actions
  const handleBoost = async () => {
    if (coins < 100) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("INSUFFICIENT BALANCE", "Minimum 100 TC required for Neural Boost.");
      return;
    }

    Alert.alert(
      "ACTIVATE NEURAL BOOST",
      "Spend 100 TC to temporarily amplify your manifest reach and content views?",
      [
        { text: "CANCEL", style: "cancel" },
        { 
          text: "BOOST", 
          onPress: async () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            setVerifying(true);
            try {
              await boostTwinCredits(user.id, 100);
              setVerifying(false);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              Alert.alert("BOOST ACTIVE", "Neural Boost successfully deployed! Reach velocity increased.");
              triggerBalanceToast();
            } catch (err) {
              setVerifying(false);
              Alert.alert("BOOST FAILED", err.message);
            }
          } 
        }
      ]
    );
  };

  // 4. Claim Hub Instant Pay
  const handleClaimHubInstantPay = async () => {
    if (twinCard && twinCard.status === 'FROZEN') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("TRANSMISSION LOCKED", "Your card is frozen. Please unfreeze it to sweep earnings.");
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setVerifying(true);

    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (hasHardware && isEnrolled) {
        const auth = await LocalAuthentication.authenticateAsync({
          promptMessage: `CLAIM $${hubEarnings.toFixed(2)} HUB EARNINGS`,
          fallbackLabel: 'USE PASSCODE',
          disableDeviceFallback: false,
        });

        if (!auth.success) {
          setVerifying(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          return;
        }
      }

      await claimHubEarnings(user.id);
      setVerifying(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (successPlayer && flags.dimensional_hum) successPlayer.play();
      Alert.alert("INSTANT PAY CLAIMED", `Swept $${hubEarnings.toFixed(2)} into settled cash balance.`);
      triggerBalanceToast();
    } catch (err) {
      setVerifying(false);
      Alert.alert("CLAIM FAILED", err.message);
    }
  };

  // Map and unify transaction feeds
  const combinedFeed = [
    ...transactions.map(tx => ({
      id: tx.id,
      type: tx.type,
      amount: tx.amount,
      description: tx.description || 'Ledger Synced',
      created_at: tx.created_at,
      isUSD: false
    })),
    ...payoutHistory.map(py => ({
      id: py.id,
      type: 'WITHDRAWAL',
      amount: py.amount,
      description: `Direct payout to destination`,
      created_at: py.created_at,
      isUSD: true,
      status: py.status
    }))
  ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const renderTxItem = (item, index) => {
    const isUSD = item.isUSD;
    const dateStr = new Date(item.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    
    let iconName = 'plus-circle-outline';
    let iconColor = '#00FFCC';
    let typeLabel = 'DEPOSIT';

    if (item.type === 'SPEND') {
      iconName = 'minus-circle-outline';
      iconColor = '#FF8800';
      typeLabel = 'SPEND';
    } else if (item.type === 'WITHDRAWAL') {
      iconName = 'bank-transfer-out';
      iconColor = '#FF3399';
      typeLabel = 'WITHDRAWAL';
    } else if (item.type === 'SWAP') {
      iconName = 'swap-horizontal';
      iconColor = '#00CCFF';
      typeLabel = 'CONVERSION';
    } else if (item.type === 'BOOST') {
      iconName = 'rocket-launch';
      iconColor = '#FFD700';
      typeLabel = 'BOOST';
    } else if (item.type === 'REWARD') {
      iconName = 'gift-outline';
      iconColor = '#8B5CF6';
      typeLabel = 'REWARD';
    }

    return (
      <BlurView key={index} intensity={15} tint="dark" style={styles.txItem}>
        <View style={[styles.txIcon, { backgroundColor: iconColor + '22' }]}>
          <MaterialCommunityIcons name={iconName} size={20} color={iconColor} />
        </View>
        <View style={styles.txInfo}>
          <Text style={styles.txTitle}>{typeLabel}</Text>
          <Text style={styles.txTime}>{dateStr}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.txAmount, { color: isUSD ? '#FF3399' : '#00FFCC' }]}>
            {isUSD 
              ? `-$${item.amount.toFixed(2)} USD` 
              : item.amount > 0 
                ? `+${item.amount.toLocaleString()} TC` 
                : `${item.amount.toLocaleString()} TC`
            }
          </Text>
          {isUSD && (
            <Text style={styles.txStatusText}>
              {item.status?.toUpperCase() || 'COMPLETED'}
            </Text>
          )}
        </View>
      </BlurView>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#090514', '#040209']} style={StyleSheet.absoluteFill} />

      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{`NEURAL LEDGER `}<Text style={{ color: '#FF3399' }}>{i18n.t('v2_0_0')}</Text></Text>
          <TouchableOpacity style={styles.headerAction} onPress={() => fetchWallet(user?.id)}>
            <Ionicons name="refresh" size={20} color="#FF3399" />
          </TouchableOpacity>
        </View>

        {showBalanceUpdate && (
          <Animated.View style={[styles.updateToast, { opacity: updateAnim, transform: [{ translateY: updateAnim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }] }]}>
            <BlurView intensity={80} tint="light" style={styles.updateToastBlur}>
              <LinearGradient colors={['#FF3399', '#00CCFF']} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.updateToastIcon}>
                <Ionicons name="sparkles" size={14} color="#fff" />
              </LinearGradient>
              <Text style={styles.updateToastText}>{i18n.t('neural_balances_synchronized')}</Text>
            </BlurView>
          </Animated.View>
        )}

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          
          {/* Credit Card Portal */}
          <VirtualDebitCard 
            balance={earnings.toFixed(2)}
            cardHolder={profile?.username || 'NEURAL CITIZEN'}
            twinCard={twinCard}
            onFreezeToggle={async (nextState) => {
              if (twinCard) {
                await toggleCardFreezeState(user.id, twinCard.id, nextState);
              }
            }}
            onApply={async (holder, limit) => {
              await applyForTwinCard(user.id, holder, limit);
            }}
          />

          <TouchableOpacity 
            style={styles.connectBankLink}
            onPress={() => navigation.navigate('ConnectBank')}
          >
            <LinearGradient
              colors={['rgba(255, 51, 153, 0.1)', 'rgba(59, 130, 246, 0.1)']}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 0}}
              style={styles.connectBankGradient}
            >
              <MaterialCommunityIcons name="bank-plus" size={18} color="#FF3399" />
              <Text style={styles.connectBankLinkText}>{i18n.t('link_external_bank_stripe')}</Text>
              <Ionicons name="chevron-forward" size={14} color="rgba(255,255,255,0.3)" />
            </LinearGradient>
          </TouchableOpacity>

          {/* Social Credit bar */}
          <View style={styles.creditRow}>
             <View style={styles.creditInfo}>
                <Text style={styles.creditLabel}>{i18n.t('financial_resonance')}</Text>
                <Text style={[styles.creditValue, { color: '#FF3399' }]}>{socialCreditScore}</Text>
             </View>
             <View style={styles.creditBarContainer}>
                <View style={[styles.creditBar, { width: `${(socialCreditScore / 1000) * 100}%`, backgroundColor: '#FF3399' }]} />
             </View>
          </View>

          {/* Dual Balance Card Display Grid */}
          <View style={styles.dualBalancesGrid}>
            <BlurView intensity={20} tint="dark" style={styles.balanceNodeCard}>
              <LinearGradient colors={['rgba(0, 229, 255, 0.1)', 'transparent']} style={StyleSheet.absoluteFill} />
              <Text style={styles.nodeLabel}>{i18n.t('usd_earnings')}</Text>
              <Text style={styles.nodeValue}>${earnings.toFixed(2)}</Text>
              <Text style={styles.nodeSubText}>{i18n.t('settled_cashout_ready')}</Text>
            </BlurView>

            <BlurView intensity={20} tint="dark" style={[styles.balanceNodeCard, { borderColor: '#FF3399' }]}>
              <LinearGradient colors={['rgba(255, 51, 153, 0.1)', 'transparent']} style={StyleSheet.absoluteFill} />
              <Text style={styles.nodeLabel}>{i18n.t('twincredits')}</Text>
              <Text style={[styles.nodeValue, { color: '#FF3399' }]}>{coins.toLocaleString()} TC</Text>
              <Text style={[styles.nodeSubText, { color: 'rgba(255,255,255,0.4)' }]}>
                Est. <Text style={{ color: '#FF3399', fontWeight: '800' }}>${(coins * 0.01).toFixed(2)}</Text> USD
              </Text>
            </BlurView>
          </View>

          {/* Unclaimed Hub Earnings Portal */}
          {hubEarnings > 0 && (
            <View style={styles.hubPayoutContainer}>
              <BlurView intensity={30} tint="dark" style={styles.hubPayoutCard}>
                <LinearGradient
                  colors={['rgba(255, 51, 153, 0.15)', 'rgba(0, 204, 255, 0.15)']}
                  start={{x: 0, y: 0}}
                  end={{x: 1, y: 1}}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.hubPayoutHeader}>
                  <View style={styles.hubPayoutBadge}>
                    <MaterialCommunityIcons name="lightning-bolt" size={16} color="#FF3399" />
                    <Text style={styles.hubPayoutBadgeText}>{i18n.t('hub_instant_pay_active')}</Text>
                  </View>
                  <Text style={styles.hubPayoutPercent}>{i18n.t('5_ad_revenue_tips')}</Text>
                </View>
                <View style={styles.hubPayoutBody}>
                  <View>
                    <Text style={styles.hubPayoutLabel}>{i18n.t('unclaimed_hub_earnings')}</Text>
                    <Text style={styles.hubPayoutValue}>${hubEarnings.toFixed(2)}</Text>
                  </View>
                  <TouchableOpacity 
                    style={styles.claimInstantPayBtn}
                    onPress={handleClaimHubInstantPay}
                  >
                    <LinearGradient
                      colors={['#FF3399', '#00CCFF']}
                      start={{x: 0, y: 0}}
                      end={{x: 1, y: 0}}
                      style={styles.claimInstantPayGradient}
                    >
                      <Text style={styles.claimInstantPayBtnText}>{i18n.t('claim_instant_pay')}</Text>
                      <Ionicons name="sparkles" size={14} color="#000" />
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </BlurView>
            </View>
          )}

          {/* Unified Actions Grid */}
          <View style={styles.actionsGrid}>
            <TouchableOpacity style={styles.actionBtn} onPress={() => setWithdrawModalVisible(true)}>
              <BlurView intensity={25} tint="dark" style={styles.actionBtnBlur}>
                <LinearGradient colors={['rgba(255, 51, 153, 0.15)', 'transparent']} style={StyleSheet.absoluteFill} />
                <MaterialCommunityIcons name="bank-transfer-out" size={24} color="#FF3399" />
                <Text style={styles.actionBtnLabel}>{i18n.t('withdraw')}</Text>
              </BlurView>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionBtn} onPress={() => setSwapModalVisible(true)}>
              <BlurView intensity={25} tint="dark" style={styles.actionBtnBlur}>
                <LinearGradient colors={['rgba(0, 204, 255, 0.15)', 'transparent']} style={StyleSheet.absoluteFill} />
                <MaterialCommunityIcons name="swap-horizontal" size={24} color="#00CCFF" />
                <Text style={styles.actionBtnLabel}>{i18n.t('swap_tc')}</Text>
              </BlurView>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionBtn} onPress={handleBoost}>
              <BlurView intensity={25} tint="dark" style={styles.actionBtnBlur}>
                <LinearGradient colors={['rgba(255, 215, 0, 0.15)', 'transparent']} style={StyleSheet.absoluteFill} />
                <MaterialCommunityIcons name="rocket-launch" size={24} color="#FFD700" />
                <Text style={styles.actionBtnLabel}>{i18n.t('neural_boost')}</Text>
              </BlurView>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionBtn} onPress={() => setStakingVisible(true)}>
              <BlurView intensity={25} tint="dark" style={styles.actionBtnBlur}>
                <LinearGradient colors={['rgba(139, 92, 246, 0.15)', 'transparent']} style={StyleSheet.absoluteFill} />
                <MaterialCommunityIcons name="molecule" size={24} color="#8B5CF6" />
                <Text style={styles.actionBtnLabel}>{i18n.t('neural_stake')}</Text>
              </BlurView>
            </TouchableOpacity>
          </View>

          {/* Active Staked Assets Summary */}
          {stakedAssets.length > 0 && (
            <View style={styles.stakingInterface}>
              <Text style={styles.sectionTitle}>{i18n.t('active_stakes')}</Text>
              {stakedAssets.map((stake, idx) => (
                <BlurView key={idx} intensity={20} tint="dark" style={styles.stakeItem}>
                  <View style={styles.stakeInfo}>
                    <Text style={styles.stakeAmount}>{stake.amount.toLocaleString()} TC</Text>
                    <Text style={styles.stakeStatus}>UNLOCKS: {new Date(stake.unlock_at).toLocaleDateString()}</Text>
                  </View>
                  <View style={styles.stakeYield}>
                    <Text style={styles.yieldValue}>+{((stake.apy * 100)).toFixed(0)}% APY</Text>
                  </View>
                </BlurView>
              ))}
            </View>
          )}

          {/* Sentinel Badge */}
          <View style={styles.sentinelBar}>
             <MaterialCommunityIcons name="shield-check" size={16} color="#FF3399" />
             <Text style={styles.sentinelText}>{i18n.t('sentinel_shield_integrity_secured')}</Text>
          </View>

          {/* Oracle Typewriter card */}
          <TouchableOpacity style={styles.oracleCard} onPress={consultOracle}>
            <LinearGradient colors={['rgba(255, 51, 153, 0.1)', 'rgba(59, 130, 246, 0.1)']} style={styles.oracleGradient}>
              <View style={styles.oracleHeader}>
                <MaterialCommunityIcons name="crystal-ball" size={24} color="#FF3399" />
                <Text style={styles.oracleTitle}>{i18n.t('wealth_oracle_insight')}</Text>
              </View>
              {isOracleLoading ? (
                <ActivityIndicator color="#FF3399" style={{ marginVertical: 10 }} />
              ) : (
                <Text style={styles.oracleText}>
                  {typedInsight || "Manifest the Oracle's wisdom to optimize your dimensional wealth."}
                </Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {/* Unified chronological ledger feed */}
          <Text style={styles.sectionTitle}>{i18n.t('transmission_history')}</Text>
          {loading && combinedFeed.length === 0 ? (
            <ActivityIndicator size="large" color="#FF3399" style={{ marginTop: 40 }} />
          ) : (
            <View style={styles.txList}>
              {combinedFeed.length > 0 ? (
                combinedFeed.map((tx, idx) => renderTxItem(tx, idx))
              ) : (
                <View style={styles.emptyState}>
                  <MaterialCommunityIcons name="molecule" size={48} color="rgba(255,255,255,0.1)" />
                  <Text style={styles.emptyText}>{i18n.t('no_transmissions_detected_in_this_dimens')}</Text>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>

      {verifying && (
        <View style={styles.verifyingOverlay}>
          <BlurView intensity={80} tint="dark" style={styles.verifyingContent}>
             <ActivityIndicator size="large" color="#FF3399" />
             <Text style={styles.verifyingText}>{i18n.t('synchronizing_with_ledger_bureau')}</Text>
          </BlurView>
        </View>
      )}

      {/* Neural Stake Modal */}
      <StakingModal 
        visible={stakingVisible}
        onClose={() => setStakingVisible(false)}
        currentCoins={coins}
        onStake={async (amt, days) => {
          const { lockCoins } = useWalletStore.getState();
          await lockCoins(user?.id, amt, days);
          setStakingVisible(false);
          fetchWallet(user?.id);
        }}
      />

      {/* Upgraded Custom Amount Swap Modal */}
      <Modal
        visible={swapModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setSwapModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <BlurView intensity={Platform.OS === 'ios' ? 90 : 60} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={styles.swapContent}>
            <MaterialCommunityIcons name="swap-horizontal" size={48} color="#00CCFF" style={{ marginBottom: 15 }} />
            <Text style={styles.swapTitle}>{i18n.t('neural_conversion')}</Text>
            <Text style={styles.swapSubtitle}>{i18n.t('convert_accumulated_twin_credits_into_se')}</Text>

            <Text style={styles.currentCoinsText}>
              Available Balance: <Text style={{ color: '#FF3399' }}>{coins.toLocaleString()} TC</Text>
            </Text>

            <View style={styles.withdrawInputContainer}>
              <TextInput
                style={styles.withdrawInput}
                placeholder="500"
                placeholderTextColor="rgba(255,255,255,0.3)"
                keyboardType="numeric"
                value={customSwapAmount}
                onChangeText={setCustomSwapAmount}
              />
              <Text style={styles.inputSuffix}>{i18n.t('tc')}</Text>
            </View>

            {/* Presets Grid */}
            <View style={styles.presetContainer}>
              <TouchableOpacity
                style={styles.presetBtn}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setCustomSwapAmount('500');
                }}
              >
                <Text style={styles.presetText}>{i18n.t('min_500')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.presetBtn}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setCustomSwapAmount(Math.max(500, Math.floor(coins / 2)).toString());
                }}
              >
                <Text style={styles.presetText}>{i18n.t('50')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.presetBtn}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setCustomSwapAmount(coins.toString());
                }}
              >
                <Text style={styles.presetText}>{i18n.t('max')}</Text>
              </TouchableOpacity>
            </View>

            {/* Dynamic USD ticker */}
            <View style={styles.valuationBox}>
              <Text style={styles.valuationLabel}>{i18n.t('estimated_value')}</Text>
              <Text style={styles.valuationValue}>
                ${(parseInt(customSwapAmount, 10) ? (parseInt(customSwapAmount, 10) * 0.01) : 0.0).toFixed(2)} USD
              </Text>
            </View>

            {getSwapError() ? (
              <Text style={styles.errorMessageText}>{getSwapError()}</Text>
            ) : null}

            <TouchableOpacity 
              style={[styles.executeSwapBtn, getSwapError() && styles.disabledAppBtn]}
              disabled={getSwapError() !== null}
              onPress={handleSwap}
            >
              <LinearGradient colors={getSwapError() ? ['#333', '#222'] : ['#00CCFF', '#007FFF']} style={StyleSheet.absoluteFill} start={{x:0,y:0}} end={{x:1,y:0}} />
              <Text style={[styles.executeSwapBtnText, getSwapError() && { color: 'rgba(255,255,255,0.2)' }]}>{i18n.t('execute_conversion')}</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.cancelSwapBtn}
              onPress={() => setSwapModalVisible(false)}
            >
              <Text style={styles.cancelSwapBtnText}>{i18n.t('cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Upgraded Custom USD Withdrawal Modal */}
      <Modal
        visible={withdrawModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setWithdrawModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <BlurView intensity={Platform.OS === 'ios' ? 90 : 60} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={styles.swapContent}>
            <MaterialCommunityIcons name="bank-transfer" size={48} color="#FF3399" style={{ marginBottom: 15 }} />
            <Text style={styles.swapTitle}>{i18n.t('cash_out_usd')}</Text>
            <Text style={styles.swapSubtitle}>{i18n.t('withdraw_settled_us_dollars_to_your_link')}</Text>

            <Text style={styles.currentCoinsText}>
              Settled Cash: <Text style={{ color: '#00CCFF' }}>${earnings.toFixed(2)}</Text>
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
              <Text style={styles.inputSuffix}>{i18n.t('usd')}</Text>
            </View>

            <View style={styles.presetContainer}>
              {['10', '50', '100'].map((amt) => (
                <TouchableOpacity
                  key={amt}
                  style={styles.presetBtn}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setWithdrawAmount(amt);
                  }}
                >
                  <Text style={styles.presetText}>${amt}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={styles.presetBtn}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setWithdrawAmount(earnings.toFixed(2));
                }}
              >
                <Text style={styles.presetText}>{i18n.t('max')}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.destinationCard}>
              <Ionicons name="card-outline" size={20} color="#FF3399" />
              <View style={styles.destinationInfo}>
                <Text style={styles.destinationLabel}>{i18n.t('payout_destination')}</Text>
                <Text style={styles.destinationValue}>
                  {bankAccount ? `${bankAccount.bank_name || 'Verified Link'} ending in ${bankAccount.last4 || 'xxxx'}` : 'No linked bank/Stripe account'}
                </Text>
              </View>
            </View>

            <TouchableOpacity 
              style={styles.executeSwapBtn}
              onPress={handleWithdraw}
            >
              <LinearGradient colors={['#FF3399', '#8B5CF6']} style={StyleSheet.absoluteFill} start={{x:0,y:0}} end={{x:1,y:0}} />
              <Text style={styles.executeSwapBtnText}>{i18n.t('confirm_payout')}</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.cancelSwapBtn}
              onPress={() => {
                setWithdrawAmount('');
                setWithdrawModalVisible(false);
              }}
            >
              <Text style={styles.cancelSwapBtnText}>{i18n.t('cancel')}</Text>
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
  
  connectBankLink: {
    marginVertical: 12,
  },
  connectBankGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 14,
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  connectBankLinkText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
    flex: 1,
    marginLeft: 12
  },
  
  creditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  creditInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '40%',
    paddingRight: 12
  },
  creditLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1
  },
  creditValue: {
    fontSize: 10,
    fontWeight: '900'
  },
  creditBarContainer: {
    flex: 1,
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 3,
    overflow: 'hidden'
  },
  creditBar: {
    height: '100%',
    borderRadius: 3
  },
  
  dualBalancesGrid: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 20
  },
  balanceNodeCard: {
    flex: 1,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'space-between',
    height: 110,
    overflow: 'hidden'
  },
  nodeLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.5
  },
  nodeValue: {
    color: '#00CCFF',
    fontSize: 20,
    fontWeight: '900',
    marginVertical: 4
  },
  nodeSubText: {
    fontSize: 9,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.5)'
  },
  
  hubPayoutContainer: {
    marginBottom: 20,
  },
  hubPayoutCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden'
  },
  hubPayoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },
  hubPayoutBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  hubPayoutBadgeText: {
    color: '#FF3399',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1
  },
  hubPayoutPercent: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 8,
    fontWeight: '900'
  },
  hubPayoutBody: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  hubPayoutLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 4
  },
  hubPayoutValue: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '900'
  },
  claimInstantPayBtn: {
    borderRadius: 12,
    overflow: 'hidden'
  },
  claimInstantPayGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  claimInstantPayBtnText: {
    color: '#000',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1
  },
  
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24
  },
  actionBtn: {
    width: (width - 52) / 2,
    height: 80,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  actionBtnBlur: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8
  },
  actionBtnLabel: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5
  },
  
  stakingInterface: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  stakeItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    marginBottom: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  stakeInfo: {
    gap: 4
  },
  stakeAmount: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900'
  },
  stakeStatus: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 8,
    fontWeight: '800'
  },
  stakeYield: {
    alignItems: 'flex-end'
  },
  yieldValue: {
    color: '#8B5CF6',
    fontSize: 14,
    fontWeight: '900'
  },
  
  sentinelBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,51,153,0.05)',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,51,153,0.1)',
    marginBottom: 20
  },
  sentinelText: {
    color: '#FF3399',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1
  },
  
  oracleCard: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  oracleGradient: {
    padding: 18,
  },
  oracleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10
  },
  oracleTitle: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2
  },
  oracleText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '500'
  },
  
  sectionTitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 3,
    marginBottom: 12,
    marginLeft: 4
  },
  txList: {
    gap: 10
  },
  txItem: {
    flexDirection: 'row',
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  txIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center'
  },
  txInfo: {
    flex: 1,
    marginLeft: 14,
    gap: 4
  },
  txTitle: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900'
  },
  txTime: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 8,
    fontWeight: '800'
  },
  txAmount: {
    fontSize: 12,
    fontWeight: '900'
  },
  txStatusText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 7,
    fontWeight: '900',
    marginTop: 2
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 12
  },
  emptyText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 10,
    fontWeight: '700'
  },
  
  verifyingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.85)',
    zIndex: 100
  },
  verifyingContent: {
    padding: 30,
    borderRadius: 24,
    alignItems: 'center',
    gap: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  verifyingText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2
  },
  
  // Modals Styling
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
    borderColor: 'rgba(255,255,255,0.1)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.6,
    shadowRadius: 24,
    elevation: 12,
  },
  swapTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 6
  },
  swapSubtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 9,
    textAlign: 'center',
    lineHeight: 14,
    marginBottom: 16,
    paddingHorizontal: 12
  },
  currentCoinsText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 10,
    fontWeight: '800',
    marginBottom: 16
  },
  withdrawInputContainer: {
    flexDirection: 'row',
    width: '100%',
    height: 54,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 16
  },
  inputPrefix: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
    marginRight: 8
  },
  withdrawInput: {
    flex: 1,
    color: '#fff',
    fontSize: 18,
    fontWeight: '900'
  },
  inputSuffix: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 12,
    fontWeight: '900',
    marginLeft: 8
  },
  presetContainer: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
    marginBottom: 16
  },
  presetBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  presetText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900'
  },
  valuationBox: {
    backgroundColor: 'rgba(0,204,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(0,204,255,0.1)',
    width: '100%',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 20
  },
  valuationLabel: {
    color: '#00CCFF',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 4
  },
  valuationValue: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900'
  },
  errorMessageText: {
    color: '#FF3399',
    fontSize: 9,
    fontWeight: '900',
    marginBottom: 16,
    textAlign: 'center'
  },
  executeSwapBtn: {
    width: '100%',
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden'
  },
  disabledAppBtn: {
    opacity: 0.5
  },
  executeSwapBtnText: {
    color: '#000',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2
  },
  cancelSwapBtn: {
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8
  },
  cancelSwapBtnText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2
  },
  destinationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    padding: 14,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 20,
    gap: 12
  },
  destinationInfo: {
    flex: 1,
    gap: 2
  },
  destinationLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 7,
    fontWeight: '900',
    letterSpacing: 1
  },
  destinationValue: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800'
  },
  
  updateToast: { 
    position: 'absolute', 
    top: 70, 
    left: 20, 
    right: 20, 
    zIndex: 10, 
    alignItems: 'center' 
  },
  updateToastBlur: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 10, 
    paddingHorizontal: 16, 
    borderRadius: 24, 
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  updateToastIcon: { 
    width: 24, 
    height: 24, 
    borderRadius: 12, 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginRight: 10 
  },
  updateToastText: { 
    color: '#fff', 
    fontSize: 9, 
    fontWeight: '900', 
    letterSpacing: 1 
  }
});

export default WalletScreen;
