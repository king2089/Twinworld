import i18n from '../i18n';
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Dimensions, 
  TouchableOpacity, 
  TouchableWithoutFeedback,
  ScrollView, 
  Animated, 
  StatusBar,
  ActivityIndicator,
  Platform,
  Alert,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Keyboard,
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
import { useThemeStore } from '../store/useThemeStore';
import { useWalletStore } from '../store/useWalletStore';
import { normalizePayoutRow } from '../utils/walletLedger';
import PayoutPortalCard from '../components/PayoutPortalCard';
import { getPayoutPortalStatus } from '../utils/payoutPortalStatus';
import { isStripeCashOutReady } from '../utils/stripePayoutReady';
import {
  PAYOUT_METHODS,
  calculateWithdrawTotals,
  isInstantPayFree,
  INSTANT_PAY_FEE_USD,
} from '../utils/withdrawPayout';
import StakingModal from '../components/StakingModal';
import { supabase } from '../utils/supabase';
import {
  openStripeConnectOnboarding,
  refreshStripeConnectStatus,
  getStripePayoutBlockReason,
} from '../services/stripeConnectService';
import { SYSTEM_SETTINGS } from '../config/systemSettings';
import { getWalletUsdTotal } from '../utils/walletBalances';
import { canAccessArtistWalletFeatures } from '../utils/walletAccess';
import {
  canClaimInstantPayDaily,
  computeEarlyPayout,
  formatClaimCountdown,
  getInstantPayFollowersRemaining,
  getSecondsUntilDailyClaim,
  isInstantPayUnlocked,
  INSTANT_PAY_UNLOCK_FOLLOWERS,
} from '../utils/instantPayDaily';
import { fetchShortsProgramStats } from '../services/shortsProgramService';

const { width } = Dimensions.get('window');
const COIN_PRESET_CHIP_WIDTH = 92;
const RADIO_GIFT_TC = 100;
const RADIO_GIFT_USD = 1.0;
const RADIO_GIFT_CREATOR_SHARE = 0.8;

const WalletFormModal = ({ visible, onClose, children }) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <KeyboardAvoidingView
      style={styles.modalKeyboardRoot}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <View style={styles.modalOverlayScroll}>
          <ScrollView
            contentContainerStyle={styles.modalScrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator
            bounces={false}
          >
            <TouchableWithoutFeedback accessible={false}>
              <View style={styles.swapContent}>{children}</View>
            </TouchableWithoutFeedback>
          </ScrollView>
        </View>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  </Modal>
);

const WalletScreen = ({ navigation, route }) => {
  const { vibe } = useTheme();
  const vibeColor = useThemeStore((s) => s.vibeColor);
  const navColor = useThemeStore((s) => s.navColor);
  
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
  const hubPoolUsd = useWalletStore(state => state?.hubPoolUsd ?? 0);
  const pendingInstantPayUsd = useWalletStore(state => state?.pendingInstantPayUsd ?? 0);
  const instantPayStatus = useWalletStore(state => state?.instantPayStatus);
  const artistEarnings = useWalletStore(state => state?.artistEarnings ?? 0);
  const creatorEarnings = useWalletStore(state => state?.creatorEarnings ?? 0);
  const fetchWallet = useWalletStore(state => state?.fetchWallet);
  const refreshWallet = useWalletStore(state => state?.refreshWallet);
  const subscribeToWalletSync = useWalletStore(state => state?.subscribeToWalletSync);
  const ledgerFeed = useWalletStore(state => state?.ledgerFeed ?? []);
  const riskLevel = useWalletStore(state => state?.riskLevel ?? 0);
  const stakedAssets = useWalletStore(state => state?.stakedAssets ?? []);
  const socialCreditScore = useWalletStore(state => state?.socialCreditScore ?? 750);
  
  const swapTwinCredits = useWalletStore(state => state?.swapTwinCredits);
  const boostTwinCredits = useWalletStore(state => state?.boostTwinCredits);
  const withdrawEarnings = useWalletStore(state => state?.withdrawEarnings);
  const claimInstantPay = useWalletStore(state => state?.claimInstantPay);
  const syncProfileData = useAuthStore(state => state?.syncProfileData);
  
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
  const [withdrawMethod, setWithdrawMethod] = useState(PAYOUT_METHODS.STANDARD);
  const [stakingVisible, setStakingVisible] = useState(false);
  const [activeSwapPreset, setActiveSwapPreset] = useState(0);
  const swapPresetScrollRef = useRef(null);
  const walletScrollRef = useRef(null);
  const hubPayoutY = useRef(0);
  const [highlightInstantPay, setHighlightInstantPay] = useState(false);
  const [claimCountdownSec, setClaimCountdownSec] = useState(0);
  const [shortsEarnings, setShortsEarnings] = useState(null);

  const ipUnlocked = isInstantPayUnlocked(instantPayStatus, profile, user?.id);
  const ipFollowersRemaining = getInstantPayFollowersRemaining(instantPayStatus, profile, user?.id);
  const canDailyClaim = canClaimInstantPayDaily(instantPayStatus, hubEarnings, profile, user?.id);
  const earlyPayout = useMemo(() => computeEarlyPayout(hubEarnings), [hubEarnings]);
  const accrualTodayUsd = parseFloat(instantPayStatus?.accrual_today_usd) || 0;

  const heroTotalUsd = useMemo(
    () =>
      getWalletUsdTotal({
        settledUsd: earnings + artistEarnings + creatorEarnings,
        pendingInstantPay: hubEarnings,
      }) + coins * 0.01,
    [earnings, artistEarnings, creatorEarnings, hubEarnings, coins],
  );

  const radioGiftPayoutUsd = useMemo(() => RADIO_GIFT_USD * RADIO_GIFT_CREATOR_SHARE, []);
  const radioGiftPlatformUsd = useMemo(() => RADIO_GIFT_USD * (1 - RADIO_GIFT_CREATOR_SHARE), []);
  const showArtistWallet = useMemo(
    () => canAccessArtistWalletFeatures(profile, user),
    [profile, user],
  );

  useEffect(() => {
    setClaimCountdownSec(getSecondsUntilDailyClaim(instantPayStatus));
    const id = setInterval(() => {
      setClaimCountdownSec(getSecondsUntilDailyClaim(instantPayStatus));
    }, 1000);
    return () => clearInterval(id);
  }, [instantPayStatus]);

  useEffect(() => {
    if (!user?.id) {
      setShortsEarnings(null);
      return;
    }
    let cancelled = false;
    fetchShortsProgramStats(user.id, profile)
      .then((data) => {
        if (!cancelled) setShortsEarnings(data);
      })
      .catch(() => {
        if (!cancelled) setShortsEarnings(null);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, profile?.follower_count, hubEarnings]);

  useEffect(() => {
    if (!route?.params?.focusInstantPay) return;
    let highlightTimer;
    const t = setTimeout(() => {
      if (hubPayoutY.current > 0) {
        walletScrollRef.current?.scrollTo({ y: Math.max(0, hubPayoutY.current - 24), animated: true });
      }
      if (route?.params?.highlightInstantPay) {
        setHighlightInstantPay(true);
        highlightTimer = setTimeout(() => setHighlightInstantPay(false), 3200);
      }
    }, 400);
    return () => {
      clearTimeout(t);
      if (highlightTimer) clearTimeout(highlightTimer);
    };
  }, [route?.params?.focusInstantPay, route?.params?.highlightInstantPay]);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, friction: 8, tension: 40, useNativeDriver: true }),
    ]).start();
  }, []);

  const payoutPortal = useMemo(() => getPayoutPortalStatus(profile), [profile]);
  const isOwner = useMemo(() => {
    return profile?.username?.toLowerCase() === 'kendall' ||
           user?.id === SYSTEM_SETTINGS?.OWNER_ID ||
           user?.id === '6c845bf5-cccf-4f3e-a155-8b8c60cab073';
  }, [profile?.username, user?.id]);
  const ownerInstantPayFree = isInstantPayFree(user?.id) || isOwner;
  const withdrawTotals = useMemo(() => {
    const amt = parseFloat(withdrawAmount);
    if (isNaN(amt) || amt <= 0) return null;
    return calculateWithdrawTotals(amt, withdrawMethod, user?.id);
  }, [withdrawAmount, withdrawMethod, user?.id]);

  const syncWalletData = useCallback(async () => {
    if (!user?.id) return;
    await Promise.all([
      fetchWallet(user.id, profile),
      fetchMonetizationData(user.id),
      refreshStripeConnectStatus(user.id),
    ]);
  }, [user?.id, profile]);

  useEffect(() => {
    if (!user?.id) return;
    syncWalletData();

    const sub = subscribeToWalletSync(user.id, async () => {
      await syncWalletData();
      triggerBalanceToast();
    });

    return () => {
      sub?.unsubscribe?.();
      if (typingTimer.current) clearInterval(typingTimer.current);
    };
  }, [user?.id, syncWalletData]);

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

  const isActionBlocked = riskScore > 7 || riskLevel >= 8;

  const swapPresets = useMemo(() => {
    if (!coins || coins < 500) {
      return [{ label: 'MIN', value: 500 }];
    }
    const unique = new Map();
    [
      { label: '500', value: 500 },
      { label: '25%', value: Math.max(500, Math.floor(coins * 0.25)) },
      { label: '50%', value: Math.max(500, Math.floor(coins / 2)) },
      { label: '75%', value: Math.max(500, Math.floor(coins * 0.75)) },
      { label: 'MAX', value: coins },
    ].forEach((p) => unique.set(p.value, p));
    return Array.from(unique.values());
  }, [coins]);

  const selectSwapPreset = (index, value) => {
    setActiveSwapPreset(index);
    setCustomSwapAmount(String(value));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    swapPresetScrollRef.current?.scrollTo({
      x: index * COIN_PRESET_CHIP_WIDTH,
      animated: true,
    });
  };

  const handleSwap = async () => {
    const amt = parseInt(customSwapAmount, 10);
    if (isNaN(amt) || amt < 500 || amt > coins) return;
    if (isActionBlocked) {
      Alert.alert('SENTINEL LOCK', 'This node is under elevated risk review. Try again shortly.');
      return;
    }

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
      await fetchWallet(user.id);
      setVerifying(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (successPlayer && flags.dimensional_hum) successPlayer.play();
      Alert.alert(
        'SWAP COMPLETE',
        `Converted ${amt.toLocaleString()} TC into $${usdValue.toFixed(2)} USD in your wallet. Check settled earnings above.`
      );
      triggerBalanceToast();
    } catch (err) {
      setVerifying(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("SWAP FAILED", err.message || "Ledger transaction rejected.");
    }
  };

  const alertStripePayoutRequired = (syncResult) => {
    const latestProfile = useAuthStore.getState().profile;
    const block = getStripePayoutBlockReason(latestProfile, syncResult);
    const messages = {
      not_linked: 'Link Stripe Connect to enable cash outs to your bank.',
      onboarding_incomplete: 'Finish bank and identity steps in Stripe, then tap Sync payout status.',
      requirements_due: 'Stripe still needs more information before payouts can go live. Open Stripe to complete the form.',
      pending_verification: 'Stripe is verifying your details. This can take a few minutes — tap Sync payout status to refresh.',
      stripe_review: 'Stripe received your info and is enabling payouts. Tap Sync payout status in a moment.',
    };
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    Alert.alert('STRIPE PAYOUT REQUIRED', messages[block] || messages.onboarding_incomplete, [
      { text: 'CANCEL', style: 'cancel' },
      {
        text: 'SYNC STATUS',
        onPress: async () => {
          const data = await refreshStripeConnectStatus(user?.id);
          const latest = useAuthStore.getState().profile;
          if (isStripeCashOutReady(latest) || data?.stripe_details_submitted || data?.payouts_enabled) {
            Alert.alert('Ready to cash out', 'Your payout status is updated. Try Withdraw again.');
            setWithdrawModalVisible(true);
          } else {
            alertStripePayoutRequired(data);
          }
        },
      },
      {
        text: 'OPEN STRIPE',
        onPress: async () => {
          await openStripeConnectOnboarding();
        },
      },
    ]);
  };

  const openWithdrawFlow = async () => {
    if (isActionBlocked) {
      Alert.alert('SENTINEL LOCK', 'Withdrawals are paused while your node is under risk review.');
      return;
    }
    setVerifying(true);
    const syncResult = await refreshStripeConnectStatus(user?.id);
    setVerifying(false);
    const latestProfile = useAuthStore.getState().profile;
    const canCashOut =
      isStripeCashOutReady(latestProfile) ||
      syncResult?.stripe_details_submitted ||
      syncResult?.payouts_enabled;
    if (!canCashOut) {
      setWithdrawModalVisible(false);
      alertStripePayoutRequired(syncResult);
      return;
    }
    setWithdrawModalVisible(true);
  };

  const handleSyncPayoutStatus = async () => {
    if (!user?.id) return;
    setVerifying(true);
    const data = await refreshStripeConnectStatus(user.id);
    setVerifying(false);
    const latest = useAuthStore.getState().profile;
    if (isStripeCashOutReady(latest)) {
      Alert.alert(
        latest?.payouts_enabled ? 'Payouts active' : 'Ready to cash out',
        latest?.payouts_enabled
          ? 'Stripe payouts are fully enabled.'
          : 'Onboarding is complete. You can use Withdraw and Instant Pay now.'
      );
    } else {
      Alert.alert(
        'Still pending on Stripe',
        data?.currently_due?.length
          ? 'Stripe still needs more info. Tap Complete Stripe setup to finish the form.'
          : 'Open Stripe and finish bank verification, then sync again.'
      );
    }
  };

  // 2. Withdrawal Actions
  const handleWithdraw = async () => {
    if (isActionBlocked) {
      Alert.alert('SENTINEL LOCK', 'Withdrawals are paused while your node is under risk review.');
      return;
    }
    setVerifying(true);
    const syncResult = await refreshStripeConnectStatus(user?.id);
    setVerifying(false);
    const latestProfile = useAuthStore.getState().profile;
    const canCashOut =
      isStripeCashOutReady(latestProfile) ||
      syncResult?.stripe_details_submitted ||
      syncResult?.payouts_enabled;
    if (!canCashOut) {
      setWithdrawModalVisible(false);
      alertStripePayoutRequired(syncResult);
      return;
    }

    if (!bankAccount && !profile?.stripe_connect_id) {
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

    const totals = calculateWithdrawTotals(amt, withdrawMethod, user.id);
    if (totals.totalDebit > earnings) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const feeNote =
        totals.fee > 0 ? ` (includes $${totals.fee.toFixed(2)} instant pay fee)` : '';
      Alert.alert(
        'INSUFFICIENT BALANCE',
        `Available: $${earnings.toFixed(2)}. Total needed: $${totals.totalDebit.toFixed(2)}${feeNote}.`
      );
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
          promptMessage: `AUTHORIZE $${totals.totalDebit.toFixed(2)} CASH OUT`,
          fallbackLabel: 'USE PASSCODE',
          disableDeviceFallback: false,
        });

        if (!auth.success) {
          setVerifying(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          return;
        }
      }

      const result = await withdrawEarnings(user.id, amt, { method: withdrawMethod });
      setVerifying(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (successPlayer && flags.dimensional_hum) successPlayer.play();
      const feeNote =
        result?.fee > 0 ? ` App fee: $${result.fee.toFixed(2)}.` : result?.feeWaived ? ' App fee waived.' : '';
      const successTitle =
        withdrawMethod === PAYOUT_METHODS.INSTANT
          ? 'INSTANT PAY SUBMITTED'
          : 'BANK PAYOUT SUBMITTED';
      const successBody =
        result?.message ||
        (withdrawMethod === PAYOUT_METHODS.INSTANT
          ? `$${amt.toFixed(2)} is processing via Stripe Instant Pay.${feeNote} Bank deposits usually arrive within minutes when supported.`
          : `$${amt.toFixed(2)} is processing via Stripe.${feeNote} Standard payouts typically arrive in 1–3 business days.`);
      Alert.alert(successTitle, successBody);
      setWithdrawAmount('');
      setWithdrawMethod(PAYOUT_METHODS.STANDARD);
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

  const authenticateInstantPayClaim = async (amountUsd, label) => {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    if (!hasHardware || !isEnrolled) return true;
    const auth = await LocalAuthentication.authenticateAsync({
      promptMessage: `${label} $${amountUsd.toFixed(2)}`,
      fallbackLabel: 'USE PASSCODE',
      disableDeviceFallback: false,
    });
    return auth.success;
  };

  const handleClaimInstantPay = async (earlyPay = false) => {
    if (isActionBlocked) {
      Alert.alert('SENTINEL LOCK', 'Claims are paused while your node is under risk review.');
      return;
    }
    if (!ipUnlocked) {
      Alert.alert(
        i18n.t('wallet_instant_pay_locked_title'),
        i18n.t('wallet_instant_pay_locked_body', {
          count: INSTANT_PAY_UNLOCK_FOLLOWERS.toLocaleString(),
        }),
      );
      return;
    }
    if (hubEarnings <= 0) {
      Alert.alert(
        i18n.t('wallet_instant_pay_nothing_title'),
        i18n.t('wallet_instant_pay_nothing_body'),
      );
      return;
    }
    if (!earlyPay && !canDailyClaim) {
      Alert.alert(
        i18n.t('wallet_instant_pay_timer_title'),
        i18n.t('wallet_instant_pay_timer_body', { time: formatClaimCountdown(claimCountdownSec) }),
      );
      return;
    }

    const payout = earlyPay ? earlyPayout.net : hubEarnings;
    const label = earlyPay ? 'EARLY CLAIM' : 'DAILY CLAIM';

    if (earlyPay) {
      const ok = await new Promise((resolve) => {
        Alert.alert(
          i18n.t('wallet_instant_pay_early_title'),
          i18n.t('wallet_instant_pay_early_body', {
            net: earlyPayout.net.toFixed(2),
            fee: earlyPayout.fee.toFixed(2),
            time: formatClaimCountdown(claimCountdownSec),
          }),
          [
            { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
            { text: 'Claim now', onPress: () => resolve(true) },
          ],
        );
      });
      if (!ok) return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setVerifying(true);
    try {
      const authed = await authenticateInstantPayClaim(payout, label);
      if (!authed) {
        setVerifying(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }
      await claimInstantPay(user.id, { earlyPay });
      setVerifying(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (successPlayer && flags.dimensional_hum) successPlayer.play();
      Alert.alert(
        i18n.t('wallet_instant_pay_claimed_title'),
        i18n.t('wallet_instant_pay_claimed_body', { amount: payout.toFixed(2) }),
      );
      triggerBalanceToast();
    } catch (err) {
      setVerifying(false);
      Alert.alert('Claim failed', err?.message || 'Could not claim Instant Pay.');
    }
  };

  const combinedFeed = useMemo(() => {
    const payoutItems = payoutHistory.map(normalizePayoutRow);
    const seen = new Set(ledgerFeed.map((item) => item.id));
    const merged = [
      ...ledgerFeed,
      ...payoutItems.filter((item) => !seen.has(item.id)),
    ];
    return merged.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }, [ledgerFeed, payoutHistory]);

  const renderTxItem = (item, index) => {
    const isUSD = item.isUSD;
    const dateStr = new Date(item.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    
    let iconName = 'plus-circle-outline';
    let iconColor = '#EC4899'; // Pink
    let typeLabel = 'DEPOSIT';

    if (item.type === 'SPEND') {
      iconName = 'minus-circle-outline';
      iconColor = '#FBBF24'; // Yellow
      typeLabel = 'SPEND';
    } else if (item.type === 'WITHDRAWAL') {
      iconName = 'bank-transfer-out';
      iconColor = '#A855F7'; // Purple
      typeLabel = 'WITHDRAWAL';
    } else if (item.type === 'SWAP') {
      iconName = 'swap-horizontal';
      iconColor = '#FBBF24'; // Yellow
      typeLabel = 'CONVERSION';
    } else if (item.type === 'BOOST') {
      iconName = 'rocket-launch';
      iconColor = '#EC4899'; // Pink
      typeLabel = 'BOOST';
    } else if (item.type === 'REWARD') {
      iconName = 'gift-outline';
      iconColor = '#A855F7'; // Purple
      typeLabel = 'REWARD';
    }

    return (
      <BlurView key={index} intensity={25} tint="dark" style={styles.txItem}>
        <View style={[styles.txIcon, { backgroundColor: iconColor + '22' }]}>
          <MaterialCommunityIcons name={iconName} size={20} color={iconColor} />
        </View>
        <View style={styles.txInfo}>
          <Text style={styles.txTitle}>{typeLabel}</Text>
          <Text style={styles.txTime}>{dateStr}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.txAmount, { color: isUSD ? '#A855F7' : '#EC4899' }]}>
            {isUSD
              ? `-$${item.amount.toFixed(2)} USD`
              : item.signedAmount !== undefined
                ? item.signedAmount >= 0
                  ? `+${Math.abs(item.signedAmount).toLocaleString()} TC`
                  : `-${Math.abs(item.signedAmount).toLocaleString()} TC`
                : item.type === 'SPEND'
                  ? `-${Math.abs(item.amount).toLocaleString()} TC`
                  : `+${Math.abs(item.amount).toLocaleString()} TC`}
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
    <View style={[styles.container, { backgroundColor: '#1A0B2E' }]}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#2A0845', '#1A0B2E', '#0D041A']} style={StyleSheet.absoluteFill} />

      <View style={[styles.bgBlob, { backgroundColor: '#EC4899', top: -50, left: -50 }]} />
      <View style={[styles.bgBlob, { backgroundColor: '#A855F7', top: 200, right: -100 }]} />
      <View style={[styles.bgBlob, { backgroundColor: '#FBBF24', bottom: -50, left: 100 }]} />

      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{`NEURAL LEDGER `}<Text style={{ color: '#FBBF24' }}>{i18n.t('v2_0_0', { defaultValue: 'v2.0' })}</Text></Text>
          <View style={styles.headerActions}>
            {isOwner && (
              <TouchableOpacity 
                style={[styles.headerAction, { borderColor: 'rgba(255,0,0,0.3)' }]} 
                onPress={() => {
                  Alert.alert("OWNER MATRIX: RESET WALLET", "Reset all coins and earnings to 0?", [
                    { text: "CANCEL", style: "cancel" },
                    { text: "RESET", onPress: async () => {
                        setVerifying(true);
                        try {
                          await supabase.from('profiles').update({ coins: 0, earnings: 0 }).eq('id', user?.id);
                          await supabase.from('blogger_stats').update({ current_balance: 0 }).eq('user_id', user?.id);
                          await refreshWallet(user?.id);
                          setVerifying(false);
                          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                          Alert.alert("RESET SUCCESS", "Your wallet balance is now $0.");
                        } catch (e) {
                          setVerifying(false);
                          Alert.alert("ERROR", e.message);
                        }
                    }}
                  ])
                }}
              >
                <Ionicons name="warning-outline" size={20} color="#FF453A" />
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.headerAction} onPress={() => navigation.navigate('WalletHistory')}>
              <Ionicons name="list-outline" size={20} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerAction} onPress={() => refreshWallet(user?.id)}>
              <Ionicons name="refresh" size={20} color="#FBBF24" />
            </TouchableOpacity>
          </View>
        </View>

        {showBalanceUpdate && (
          <Animated.View style={[styles.updateToast, { opacity: updateAnim, transform: [{ translateY: updateAnim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }] }]}>
            <BlurView intensity={40} tint="light" style={styles.updateToastBlur}>
              <LinearGradient colors={['#EC4899', '#A855F7']} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.updateToastIcon}>
                <Ionicons name="sparkles" size={14} color="#fff" />
              </LinearGradient>
              <Text style={styles.updateToastText}>{i18n.t('neural_balances_synchronized', { defaultValue: 'Balances Synced' })}</Text>
            </BlurView>
          </Animated.View>
        )}

        <ScrollView
          ref={walletScrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.heroSection}>
            <BlurView intensity={30} tint="dark" style={styles.heroCard}>
               <LinearGradient
                 colors={[`${vibeColor}22`, `${navColor}18`, 'rgba(0,0,0,0)']}
                 style={StyleSheet.absoluteFill}
                 start={{ x: 0, y: 0 }}
                 end={{ x: 1, y: 1 }}
               />
               <View style={styles.heroHeader}>
                 <Text style={styles.heroLabel}>Total Asset Value</Text>
                 <MaterialCommunityIcons name="shield-check" size={16} color="#A855F7" />
               </View>
               <View style={styles.heroBalanceRow}>
                 <Text style={styles.heroValue}>${heroTotalUsd.toFixed(2)}</Text>
                 <Text style={styles.heroCurrency}>USD</Text>
               </View>

               <View style={styles.heroDivider} />

               <View style={styles.subBalances}>
                  <View style={styles.subBalanceItem}>
                     <Text style={styles.subBalanceLabel}>Blogger Earnings</Text>
                     <Text style={styles.subBalanceValue}>${earnings.toFixed(2)}</Text>
                  </View>
                  <View style={styles.subBalanceItem}>
                     <Text style={styles.subBalanceLabel}>Instant Pay (unclaimed)</Text>
                     <Text style={[styles.subBalanceValue, { color: '#FBBF24' }]}>${hubEarnings.toFixed(2)}</Text>
                  </View>
                  {showArtistWallet ? (
                    <View style={styles.subBalanceItem}>
                      <Text style={styles.subBalanceLabel}>Artist Earnings</Text>
                      <Text style={styles.subBalanceValue}>${artistEarnings.toFixed(2)}</Text>
                    </View>
                  ) : null}
                  <View style={styles.subBalanceItem}>
                     <Text style={styles.subBalanceLabel}>Creator Earnings</Text>
                     <Text style={styles.subBalanceValue}>${creatorEarnings.toFixed(2)}</Text>
                  </View>
                  <View style={styles.subBalanceItem}>
                     <Text style={styles.subBalanceLabel}>TwinCredits</Text>
                     <Text style={[styles.subBalanceValue, { color: '#FBBF24' }]}>{coins.toLocaleString()} TC</Text>
                  </View>
               </View>
            </BlurView>
          </View>

          <View style={styles.primaryActionsRow}>
            <TouchableOpacity style={styles.primaryActionBtn} onPress={openWithdrawFlow}>
               <LinearGradient colors={['#A855F7', '#EC4899']} style={StyleSheet.absoluteFill} start={{x:0,y:0}} end={{x:1,y:1}} />
               <MaterialCommunityIcons name="bank-transfer-out" size={20} color="#fff" />
               <Text style={styles.primaryActionText}>{i18n.t('withdraw', { defaultValue: 'Withdraw' })}</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.primaryActionBtn}
              onPress={() => {
                setActiveSwapPreset(0);
                setCustomSwapAmount(String(swapPresets[0]?.value ?? 500));
                setSwapModalVisible(true);
              }}
            >
               <LinearGradient colors={['#FBBF24', '#F59E0B']} style={StyleSheet.absoluteFill} start={{x:0,y:0}} end={{x:1,y:1}} />
               <MaterialCommunityIcons name="swap-horizontal" size={20} color="#000" />
               <Text style={[styles.primaryActionText, { color: '#000' }]}>{i18n.t('swap_tc', { defaultValue: 'Swap TC' })}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.primaryActionBtnTertiary}
              onPress={() => navigation.navigate('CoinStore', { focusPackId: 'pack_99c' })}
            >
               <BlurView intensity={20} tint="light" style={StyleSheet.absoluteFill} />
               <Ionicons name="add-circle" size={20} color="#FBBF24" />
               <Text style={styles.primaryActionTextTertiary}>Buy TC</Text>
            </TouchableOpacity>
          </View>

          {showArtistWallet ? (
          <View style={{ marginBottom: 18 }}>
            <BlurView intensity={24} tint="dark" style={styles.radioEconomyCard}>
              <LinearGradient
                colors={['rgba(0, 204, 255, 0.12)', 'rgba(236, 72, 153, 0.08)', 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.radioEconomyHeader}>
                <View style={styles.radioEconomyBadge}>
                  <MaterialCommunityIcons name="radio" size={16} color="#00CCFF" />
                  <Text style={styles.radioEconomyTitle}>TWIN RADIO ECONOMY</Text>
                </View>
                <TouchableOpacity
                  onPress={() => navigation.navigate('CoinStore', { focusPackId: 'pack_99c' })}
                  style={styles.radioEconomyBuyBtn}
                >
                  <LinearGradient colors={['#FBBF24', '#F59E0B']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
                  <Text style={styles.radioEconomyBuyText}>Buy 100 · $0.99</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.radioEconomyRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.radioEconomyLabel}>Gift pricing</Text>
                  <Text style={styles.radioEconomyValue}>
                    {RADIO_GIFT_TC} TC = ${RADIO_GIFT_USD.toFixed(2)}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.radioEconomyLabel}>Where the money goes</Text>
                  <Text style={styles.radioEconomyMeta}>
                    Artist gets ${radioGiftPayoutUsd.toFixed(2)} · Platform ${radioGiftPlatformUsd.toFixed(2)}
                  </Text>
                </View>
              </View>

              <View style={styles.radioEconomyDivider} />

              <Text style={styles.radioEconomyTodoTitle}>TODO (next implementation)</Text>
              <View style={styles.radioEconomyTodoList}>
                <Text style={styles.radioEconomyTodoItem}>• Buy 100 TC for $0.99 (one-tap from Wallet, then confirm via Stripe)</Text>
                <Text style={styles.radioEconomyTodoItem}>• Send $1 Radio Gift (= 100 TC) from `ArtistRadioScreen` gift tray</Text>
                <Text style={styles.radioEconomyTodoItem}>• Write a ledger row for sender + receiver (so Wallet History shows “Radio Gift Sent/Received”)</Text>
                <Text style={styles.radioEconomyTodoItem}>• Pay artist on every Twin Radio play via `wallet_transactions` type `radio_play` (auditable)</Text>
                <Text style={styles.radioEconomyTodoItem}>• Add “Twin Radio Earnings” breakdown in this Wallet (plays vs gifts)</Text>
              </View>

              <TouchableOpacity
                onPress={() => navigation.navigate('ArtistRadio')}
                style={styles.radioEconomyLinkBtn}
              >
                <BlurView intensity={18} tint="dark" style={styles.radioEconomyLinkBlur}>
                  <MaterialCommunityIcons name="gift-outline" size={18} color="#EC4899" />
                  <Text style={styles.radioEconomyLinkText}>Open Twin Radio → Send Gift</Text>
                </BlurView>
              </TouchableOpacity>
            </BlurView>
          </View>
          ) : null}

          <View style={styles.secondaryActionsRow}>
             <TouchableOpacity style={styles.secondaryActionBtn} onPress={handleBoost}>
               <BlurView intensity={20} tint="dark" style={styles.secondaryActionBlur}>
                 <MaterialCommunityIcons name="rocket-launch" size={22} color="#EC4899" />
                 <Text style={styles.secondaryActionText}>Boost</Text>
               </BlurView>
             </TouchableOpacity>

             <TouchableOpacity style={styles.secondaryActionBtn} onPress={() => setStakingVisible(true)}>
               <BlurView intensity={20} tint="dark" style={styles.secondaryActionBlur}>
                 <MaterialCommunityIcons name="molecule" size={22} color="#A855F7" />
                 <Text style={styles.secondaryActionText}>Stake</Text>
               </BlurView>
             </TouchableOpacity>
          </View>

          <View style={styles.statusRow}>
             <View style={[styles.statusPill, isActionBlocked && styles.statusPillAlert]}>
               <MaterialCommunityIcons
                 name={isActionBlocked ? 'shield-alert' : 'shield-check'}
                 size={16}
                 color={isActionBlocked ? '#FF453A' : '#A855F7'}
               />
               <Text style={[styles.statusText, isActionBlocked && { color: '#FF453A' }]}>
                 {isActionBlocked ? `Sentinel Risk ${Math.max(riskScore, riskLevel)}/10` : 'Sentinel Secured'}
               </Text>
             </View>

             <View style={styles.statusPill}>
               <Text style={styles.statusLabel}>Resonance:</Text>
               <Text style={[styles.statusValue, { color: '#FBBF24' }]}>{socialCreditScore}</Text>
             </View>
          </View>

          <PayoutPortalCard
            balance={earnings.toFixed(2)}
            cardHolder={(profile?.full_name || profile?.username || 'CREATOR').toUpperCase()}
            payoutStatus={payoutPortal}
            onSyncPress={handleSyncPayoutStatus}
            onPrimaryAction={async () => {
              if (payoutPortal?.status === 'ready' || payoutPortal?.canCashOut) {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                await openWithdrawFlow();
                return;
              }
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
              const result = await openStripeConnectOnboarding();
              if (!result.success && !result.cancelled) {
                Alert.alert(
                  'Stripe Connect',
                  result.error || 'Could not open Stripe onboarding.',
                  [{ text: 'OPEN SETUP', onPress: () => navigation.navigate('ConnectBank') }]
                );
              }
            }}
            onViewLedger={() => navigation.navigate('WalletHistory')}
            customTheme={{
              primary: '#A855F7',
              accent: '#FBBF24'
            }}
          />

          <View
            style={[
              styles.hubPayoutContainer,
              highlightInstantPay && styles.hubPayoutContainerHighlight,
            ]}
            onLayout={(e) => {
              hubPayoutY.current = e.nativeEvent.layout.y;
            }}
          >
            <BlurView intensity={30} tint="dark" style={styles.hubPayoutCard}>
              <LinearGradient
                colors={['rgba(236, 72, 153, 0.15)', 'rgba(251, 191, 36, 0.1)']}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.hubPayoutHeader}>
                <View style={styles.hubPayoutBadge}>
                   <MaterialCommunityIcons name="lightning-bolt" size={16} color="#FBBF24" />
                   <Text style={[styles.hubPayoutBadgeText, { color: '#FBBF24' }]}>
                     {i18n.t('wallet_instant_pay_hub_title')}
                   </Text>
                </View>
                {ipUnlocked ? (
                  <Text style={styles.hubPayoutTimer}>
                    {canDailyClaim
                      ? i18n.t('wallet_instant_pay_daily_ready')
                      : i18n.t('wallet_instant_pay_daily_in', { time: formatClaimCountdown(claimCountdownSec) })}
                  </Text>
                ) : (
                  <Text style={styles.hubPayoutTimer}>
                    {i18n.t('wallet_instant_pay_followers_remaining', {
                      count: ipFollowersRemaining.toLocaleString(),
                    })}
                  </Text>
                )}
              </View>

              {!ipUnlocked ? (
                <Text style={styles.hubPayoutLock}>
                  {i18n.t('wallet_instant_pay_lock_hint', {
                    count: INSTANT_PAY_UNLOCK_FOLLOWERS.toLocaleString(),
                  })}
                </Text>
              ) : null}

              <View style={styles.hubPayoutBody}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.hubPayoutLabel}>{i18n.t('wallet_instant_pay_claimable')}</Text>
                  <Text style={styles.hubPayoutValue}>${hubEarnings.toFixed(2)}</Text>
                  <Text style={styles.hubPayoutMeta}>
                    {i18n.t('wallet_instant_pay_pending_hub', {
                      pending: pendingInstantPayUsd.toFixed(2),
                      hub: hubPoolUsd.toFixed(2),
                    })}
                  </Text>
                  {accrualTodayUsd > 0 ? (
                    <Text style={styles.hubPayoutMeta}>
                      {i18n.t('wallet_instant_pay_accrued_today', { amount: accrualTodayUsd.toFixed(2) })}
                    </Text>
                  ) : null}
                  {(shortsEarnings?.shortsAccruedTodayUsd > 0 ||
                    shortsEarnings?.shortsAccruedLifetimeUsd > 0) && (
                    <Text style={[styles.hubPayoutMeta, styles.hubPayoutShorts]}>
                      {i18n.t('wallet_instant_pay_shorts_slice', {
                        today: (shortsEarnings?.shortsAccruedTodayUsd ?? 0).toFixed(2),
                        lifetime: (shortsEarnings?.shortsAccruedLifetimeUsd ?? 0).toFixed(2),
                      })}
                    </Text>
                  )}
                  <TouchableOpacity
                    onPress={() => navigation.navigate('WalletHistory', { filter: 'instant_pay' })}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.hubPayoutHistoryLink}>
                      {i18n.t('wallet_instant_pay_history_link')}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.hubClaimRow}>
                <TouchableOpacity
                  style={[
                    styles.claimInstantPayBtn,
                    styles.hubClaimBtnFlex,
                    (!ipUnlocked || hubEarnings <= 0 || !canDailyClaim) && { opacity: 0.45 },
                  ]}
                  onPress={() => handleClaimInstantPay(false)}
                  disabled={!ipUnlocked || hubEarnings <= 0 || verifying}
                >
                  <LinearGradient colors={['#FBBF24', '#F59E0B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.claimInstantPayGradient}>
                    <Text style={[styles.claimInstantPayBtnText, { color: '#000' }]}>
                      {i18n.t('wallet_instant_pay_daily_btn')}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.claimInstantPayBtn,
                    styles.hubClaimBtnFlex,
                    (!ipUnlocked || hubEarnings <= 0) && { opacity: 0.45 },
                  ]}
                  onPress={() => handleClaimInstantPay(true)}
                  disabled={!ipUnlocked || hubEarnings <= 0 || verifying}
                >
                  <BlurView intensity={24} tint="dark" style={styles.earlyClaimBlur}>
                    <Text style={styles.earlyClaimText}>
                      {i18n.t('wallet_instant_pay_early_btn', { amount: earlyPayout.net.toFixed(2) })}
                    </Text>
                  </BlurView>
                </TouchableOpacity>
              </View>
            </BlurView>
          </View>

          {stakedAssets.length > 0 && (
            <View style={styles.stakingInterface}>
              <Text style={styles.sectionTitle}>Active Neural Stakes</Text>
              {stakedAssets.map((stake, idx) => (
                <BlurView key={idx} intensity={20} tint="dark" style={styles.stakeItem}>
                  <View style={styles.stakeInfo}>
                    <Text style={styles.stakeAmount}>{stake.amount.toLocaleString()} TC</Text>
                    <Text style={styles.stakeStatus}>UNLOCKS: {new Date(stake.unlock_at).toLocaleDateString()}</Text>
                  </View>
                  <View style={styles.stakeYield}>
                    <Text style={[styles.yieldValue, { color: '#A855F7' }]}>+{((stake.apy * 100)).toFixed(0)}% APY</Text>
                  </View>
                </BlurView>
              ))}
            </View>
          )}

          <TouchableOpacity style={styles.oracleCard} onPress={consultOracle}>
            <LinearGradient colors={['rgba(168, 85, 247, 0.15)', 'rgba(236, 72, 153, 0.1)']} style={styles.oracleGradient}>
              <View style={styles.oracleHeader}>
                <MaterialCommunityIcons name="crystal-ball" size={24} color="#EC4899" />
                <Text style={styles.oracleTitle}>Wealth Oracle Insight</Text>
              </View>
              {isOracleLoading ? (
                <ActivityIndicator color="#EC4899" style={{ marginVertical: 10 }} />
              ) : (
                <Text style={styles.oracleText}>
                  {typedInsight || "Manifest the Oracle's wisdom to optimize your dimensional wealth."}
                </Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <Text style={styles.sectionTitle}>Transmission Ledger</Text>
          {loading && combinedFeed.length === 0 ? (
            <ActivityIndicator size="large" color="#A855F7" style={{ marginTop: 40 }} />
          ) : (
            <View style={styles.txList}>
              {combinedFeed.length > 0 ? (
                combinedFeed.map((tx, idx) => renderTxItem(tx, idx))
              ) : (
                <View style={styles.emptyState}>
                  <MaterialCommunityIcons name="molecule" size={48} color="rgba(255,255,255,0.1)" />
                  <Text style={styles.emptyText}>No transmissions detected.</Text>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>

      {verifying && (
        <View style={styles.verifyingOverlay}>
          <BlurView intensity={60} tint="dark" style={styles.verifyingContent}>
             <ActivityIndicator size="large" color="#EC4899" />
             <Text style={styles.verifyingText}>Synchronizing with Ledger Bureau...</Text>
          </BlurView>
        </View>
      )}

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

      <WalletFormModal
        visible={swapModalVisible}
        onClose={() => {
          Keyboard.dismiss();
          setSwapModalVisible(false);
        }}
      >
            <MaterialCommunityIcons name="swap-horizontal" size={48} color="#FBBF24" style={{ marginBottom: 15 }} />
            <Text style={styles.swapTitle}>Neural Conversion</Text>
            <Text style={styles.swapSubtitle}>Convert accumulated TwinCredits into settled cash.</Text>

            <Text style={styles.currentCoinsText}>
              Available Balance: <Text style={{ color: '#FBBF24' }}>{coins.toLocaleString()} TC</Text>
            </Text>

            <View style={styles.withdrawInputContainer}>
              <TextInput
                style={styles.withdrawInput}
                placeholder="500"
                placeholderTextColor="rgba(255,255,255,0.3)"
                keyboardType="number-pad"
                returnKeyType="done"
                blurOnSubmit
                onSubmitEditing={Keyboard.dismiss}
                value={customSwapAmount}
                onChangeText={setCustomSwapAmount}
              />
              <Text style={styles.inputSuffix}>TC</Text>
            </View>

            <Text style={styles.coinSwipeHint}>Swipe coin amounts →</Text>
            <ScrollView
              ref={swapPresetScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={COIN_PRESET_CHIP_WIDTH}
              decelerationRate="fast"
              contentContainerStyle={styles.coinSwipeRow}
              style={styles.coinSwipeScroller}
              onMomentumScrollEnd={(e) => {
                const index = Math.round(e.nativeEvent.contentOffset.x / COIN_PRESET_CHIP_WIDTH);
                const preset = swapPresets[index];
                if (preset) {
                  setActiveSwapPreset(index);
                  setCustomSwapAmount(String(preset.value));
                }
              }}
            >
              {swapPresets.map((preset, index) => (
                <TouchableOpacity
                  key={`${preset.label}-${preset.value}`}
                  style={[
                    styles.coinPresetChip,
                    activeSwapPreset === index && styles.coinPresetChipActive,
                  ]}
                  onPress={() => selectSwapPreset(index, preset.value)}
                >
                  <Text style={styles.coinPresetLabel}>{preset.label}</Text>
                  <Text style={[styles.coinPresetValue, activeSwapPreset === index && { color: '#000' }]}>{preset.value.toLocaleString()} TC</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.valuationBox}>
              <Text style={styles.valuationLabel}>ESTIMATED VALUE</Text>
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
              <LinearGradient colors={getSwapError() ? ['#333', '#222'] : ['#FBBF24', '#F59E0B']} style={StyleSheet.absoluteFill} start={{x:0,y:0}} end={{x:1,y:0}} />
              <Text style={[styles.executeSwapBtnText, getSwapError() && { color: 'rgba(255,255,255,0.2)' }]}>EXECUTE CONVERSION</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.cancelSwapBtn} onPress={() => { Keyboard.dismiss(); setSwapModalVisible(false); }}>
              <Text style={styles.cancelSwapBtnText}>CANCEL</Text>
            </TouchableOpacity>
      </WalletFormModal>

      <WalletFormModal
        visible={withdrawModalVisible}
        onClose={() => {
          Keyboard.dismiss();
          setWithdrawModalVisible(false);
        }}
      >
            <MaterialCommunityIcons name="bank-transfer" size={48} color="#A855F7" style={{ marginBottom: 15 }} />
            <Text style={styles.swapTitle}>Cash Out USD</Text>
            <Text style={styles.swapSubtitle}>Withdraw settled US Dollars to your linked account.</Text>

            <Text style={styles.currentCoinsText}>
              Settled Cash: <Text style={{ color: '#EC4899' }}>${earnings.toFixed(2)}</Text>
            </Text>

            <View style={styles.withdrawInputContainer}>
              <Text style={styles.inputPrefix}>$</Text>
              <TextInput
                style={styles.withdrawInput}
                placeholder="0.00"
                placeholderTextColor="rgba(255,255,255,0.3)"
                keyboardType="decimal-pad"
                returnKeyType="done"
                blurOnSubmit
                onSubmitEditing={Keyboard.dismiss}
                value={withdrawAmount}
                onChangeText={setWithdrawAmount}
              />
              <Text style={styles.inputSuffix}>USD</Text>
            </View>

            <View style={styles.presetContainer}>
              {['10', '50', '100'].map((amt) => (
                <TouchableOpacity key={amt} style={styles.presetBtn} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setWithdrawAmount(amt); }}>
                  <Text style={styles.presetText}>${amt}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity style={styles.presetBtn} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setWithdrawAmount(earnings.toFixed(2)); }}>
                <Text style={styles.presetText}>MAX</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.payoutSpeedSection}>
              <Text style={styles.payoutMethodLabel}>PAYOUT SPEED</Text>
              <TouchableOpacity
                style={[
                  styles.payoutMethodRowStacked,
                  withdrawMethod === PAYOUT_METHODS.STANDARD && styles.payoutMethodRowStackedActive,
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setWithdrawMethod(PAYOUT_METHODS.STANDARD);
                }}
              >
                <MaterialCommunityIcons name="bank" size={22} color={withdrawMethod === PAYOUT_METHODS.STANDARD ? '#fff' : 'rgba(255,255,255,0.5)'} />
                <View style={styles.payoutMethodRowText}>
                  <Text style={[styles.payoutMethodChipTitle, withdrawMethod === PAYOUT_METHODS.STANDARD && styles.payoutMethodChipTitleActive]}>Direct to Bank</Text>
                  <Text style={styles.payoutMethodChipSub}>Usually arrives in 1-3 business days.</Text>
                </View>
                {withdrawMethod === PAYOUT_METHODS.STANDARD ? <Ionicons name="checkmark-circle" size={22} color="#A855F7" /> : null}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.payoutMethodRowStacked,
                  withdrawMethod === PAYOUT_METHODS.INSTANT && styles.payoutMethodRowStackedActive,
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setWithdrawMethod(PAYOUT_METHODS.INSTANT);
                }}
              >
                <MaterialCommunityIcons name="lightning-bolt" size={22} color={withdrawMethod === PAYOUT_METHODS.INSTANT ? '#FBBF24' : 'rgba(255,255,255,0.5)'} />
                <View style={styles.payoutMethodRowText}>
                  <Text style={[styles.payoutMethodChipTitle, withdrawMethod === PAYOUT_METHODS.INSTANT && styles.payoutMethodChipTitleActive]}>Instant Pay</Text>
                  <Text style={styles.payoutMethodChipSub}>
                    {ownerInstantPayFree ? 'Waived owner fee.' : `Fee: ${INSTANT_PAY_FEE_USD} USD`}
                  </Text>
                </View>
                {withdrawMethod === PAYOUT_METHODS.INSTANT ? <Ionicons name="checkmark-circle" size={22} color="#FBBF24" /> : null}
              </TouchableOpacity>
            </View>

            {withdrawTotals ? (
              <View style={styles.withdrawSummaryCard}>
                <Text style={styles.withdrawSummaryLine}>You Receive: <Text style={styles.withdrawSummaryValue}>${withdrawTotals.payoutAmount.toFixed(2)}</Text></Text>
                {withdrawTotals.fee > 0 ? <Text style={styles.withdrawSummaryLine}>Instant Pay Fee: <Text style={styles.withdrawSummaryFee}>${withdrawTotals.fee.toFixed(2)}</Text></Text> : null}
                <Text style={styles.withdrawSummaryTotal}>Total Debited: ${withdrawTotals.totalDebit.toFixed(2)}</Text>
              </View>
            ) : null}

            <View style={styles.destinationCard}>
              <Ionicons name={withdrawMethod === PAYOUT_METHODS.INSTANT ? 'flash' : 'card-outline'} size={20} color={withdrawMethod === PAYOUT_METHODS.INSTANT ? '#FBBF24' : '#A855F7'} />
              <View style={styles.destinationInfo}>
                <Text style={styles.destinationLabel}>PAYOUT DESTINATION</Text>
                <Text style={styles.destinationValue}>
                  {bankAccount ? `${bankAccount.bank_name || 'Verified Link'} ending in ${bankAccount.last4 || 'xxxx'}` : 'No linked bank/Stripe account'}
                </Text>
                <Text style={styles.destinationMethodHint}>
                  {withdrawMethod === PAYOUT_METHODS.INSTANT ? 'Instantly to debit card' : '1-3 days to checking account'}
                </Text>
              </View>
            </View>

            <TouchableOpacity style={styles.executeSwapBtn} onPress={handleWithdraw}>
              <LinearGradient colors={['#A855F7', '#EC4899']} style={StyleSheet.absoluteFill} start={{x:0,y:0}} end={{x:1,y:0}} />
              <Text style={[styles.executeSwapBtnText, { color: '#fff' }]}>
                {withdrawMethod === PAYOUT_METHODS.INSTANT ? 'CONFIRM INSTANT PAY' : 'CONFIRM PAYOUT'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.cancelSwapBtn} onPress={() => { setWithdrawAmount(''); setWithdrawMethod(PAYOUT_METHODS.STANDARD); Keyboard.dismiss(); setWithdrawModalVisible(false); }}>
              <Text style={styles.cancelSwapBtnText}>CANCEL</Text>
            </TouchableOpacity>
      </WalletFormModal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  bgBlob: {
    position: 'absolute',
    width: 250,
    height: 250,
    borderRadius: 125,
    opacity: 0.15,
  },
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
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerAction: { 
    width: 40, 
    height: 40, 
    borderRadius: 14, 
    backgroundColor: 'rgba(255,255,255,0.05)', 
    justifyContent: 'center', 
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  scrollContent: { padding: 20, paddingBottom: 100 },
  
  heroSection: {
    marginBottom: 20,
  },
  heroCard: {
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(236, 72, 153, 0.3)',
    overflow: 'hidden'
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
  },
  heroLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2
  },
  heroBalanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8
  },
  heroValue: {
    color: '#fff',
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: -1
  },
  heroCurrency: {
    color: '#EC4899',
    fontSize: 16,
    fontWeight: '900'
  },
  heroDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginVertical: 16
  },
  subBalances: {
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  subBalanceItem: {
    gap: 4
  },
  subBalanceLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 9,
    fontWeight: '800'
  },
  subBalanceValue: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900'
  },

  primaryActionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16
  },
  primaryActionBtn: {
    flex: 2,
    height: 56,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    overflow: 'hidden'
  },
  primaryActionBtnTertiary: {
    flex: 1,
    height: 56,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.3)'
  },
  primaryActionText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1
  },
  primaryActionTextTertiary: {
    color: '#FBBF24',
    fontSize: 10,
    fontWeight: '900'
  },

  radioEconomyCard: {
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.18)',
    overflow: 'hidden',
  },
  radioEconomyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  radioEconomyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  radioEconomyTitle: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
  },
  radioEconomyBuyBtn: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 12,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  radioEconomyBuyText: {
    color: '#000',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  radioEconomyRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
  },
  radioEconomyLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 9,
    fontWeight: '800',
  },
  radioEconomyValue: {
    color: '#00CCFF',
    fontSize: 12,
    fontWeight: '900',
    marginTop: 4,
  },
  radioEconomyMeta: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 10,
    fontWeight: '800',
    marginTop: 4,
  },
  radioEconomyDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginVertical: 12,
  },
  radioEconomyTodoTitle: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 8,
  },
  radioEconomyTodoList: {
    gap: 6,
  },
  radioEconomyTodoItem: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '600',
  },
  radioEconomyLinkBtn: {
    marginTop: 14,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(236, 72, 153, 0.25)',
  },
  radioEconomyLinkBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  radioEconomyLinkText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },

  secondaryActionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20
  },
  secondaryActionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  secondaryActionBlur: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8
  },
  secondaryActionText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800'
  },

  statusRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24
  },
  statusPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  statusPillAlert: {
    borderColor: 'rgba(255,69,58,0.5)',
    backgroundColor: 'rgba(255,69,58,0.1)'
  },
  statusText: {
    color: '#A855F7',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1
  },
  statusLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 9,
    fontWeight: '800'
  },
  statusValue: {
    fontSize: 10,
    fontWeight: '900'
  },
  
  hubPayoutContainer: {
    marginBottom: 20,
  },
  hubPayoutContainerHighlight: {
    borderRadius: 22,
    borderWidth: 2,
    borderColor: 'rgba(251, 191, 36, 0.85)',
    padding: 2,
  },
  hubPayoutCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.3)',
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
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1
  },
  hubPayoutBody: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  hubPayoutTimer: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  hubPayoutLock: {
    color: 'rgba(251, 191, 36, 0.75)',
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 12,
  },
  hubPayoutMeta: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    marginTop: 6,
    fontWeight: '600',
  },
  hubClaimRow: {
    flexDirection: 'row',
    gap: 10,
  },
  hubClaimBtnFlex: {
    flex: 1,
  },
  earlyClaimBlur: {
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.35)',
    overflow: 'hidden',
  },
  earlyClaimText: {
    color: '#FBBF24',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  hubPayoutShorts: {
    color: 'rgba(0, 245, 255, 0.75)',
    marginTop: 4,
  },
  hubPayoutHistoryLink: {
    color: '#FBBF24',
    fontSize: 10,
    fontWeight: '800',
    marginTop: 10,
    textDecorationLine: 'underline',
  },
  hubPayoutLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 9,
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
    paddingHorizontal: 16,
    paddingVertical: 12
  },
  claimInstantPayBtnText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1
  },
  
  stakingInterface: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.2)'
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
    borderColor: 'rgba(168, 85, 247, 0.1)'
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
    fontSize: 14,
    fontWeight: '900'
  },
  
  oracleCard: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: 'rgba(236, 72, 153, 0.2)'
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
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '500'
  },
  
  sectionTitle: {
    color: 'rgba(255,255,255,0.5)',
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
    fontSize: 11,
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
    borderColor: 'rgba(236, 72, 153, 0.3)'
  },
  verifyingText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2
  },
  
  modalKeyboardRoot: {
    flex: 1,
  },
  modalOverlayScroll: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.88)',
  },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 48,
  },
  swapContent: {
    width: '100%',
    maxWidth: 340,
    alignSelf: 'center',
    marginVertical: 12,
    backgroundColor: 'rgba(26, 11, 46, 0.95)',
    borderRadius: 32,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.3)',
    shadowColor: '#EC4899',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 12,
  },
  swapTitle: {
    color: '#fff',
    fontSize: 14,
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
    backgroundColor: 'rgba(255,255,255,0.05)',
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
  payoutSpeedSection: {
    width: '100%',
    marginBottom: 14,
    gap: 8,
  },
  payoutMethodLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  payoutMethodRowStacked: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.04)',
    gap: 12,
  },
  payoutMethodRowStackedActive: {
    borderColor: '#A855F7',
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
  },
  payoutMethodRowText: {
    flex: 1,
    gap: 2,
  },
  payoutMethodChipTitle: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  payoutMethodChipTitleActive: {
    color: '#fff',
  },
  payoutMethodChipSub: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 8,
    fontWeight: '600',
    lineHeight: 11,
  },
  withdrawSummaryCard: {
    width: '100%',
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(168, 85, 247, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.3)',
    marginBottom: 14,
    gap: 4,
  },
  withdrawSummaryLine: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11,
    fontWeight: '600',
  },
  withdrawSummaryValue: {
    color: '#A855F7',
    fontWeight: '900',
  },
  withdrawSummaryFee: {
    color: '#FBBF24',
    fontWeight: '900',
  },
  withdrawSummaryTotal: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    marginTop: 4,
  },
  destinationMethodHint: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 9,
    fontWeight: '700',
    marginTop: 4,
  },
  coinSwipeHint: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1.5,
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  coinSwipeScroller: {
    width: '100%',
    marginBottom: 16,
  },
  coinSwipeRow: {
    gap: 8,
    paddingRight: 8,
  },
  coinPresetChip: {
    width: 84,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
  },
  coinPresetChipActive: {
    borderColor: '#FBBF24',
    backgroundColor: 'rgba(251, 191, 36, 0.8)',
  },
  coinPresetLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
  },
  coinPresetValue: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '900',
    marginTop: 4,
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
    backgroundColor: 'rgba(255,255,255,0.05)',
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
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    width: '100%',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 20
  },
  valuationLabel: {
    color: 'rgba(255,255,255,0.5)',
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
    color: '#FF453A',
    fontSize: 9,
    fontWeight: '900',
    marginBottom: 16,
    textAlign: 'center'
  },
  executeSwapBtn: {
    width: '100%',
    height: 52,
    borderRadius: 16,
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
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2
  },
  destinationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    padding: 14,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: 20,
    gap: 12
  },
  destinationInfo: {
    flex: 1,
    gap: 2
  },
  destinationLabel: {
    color: 'rgba(255,255,255,0.5)',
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
    backgroundColor: 'rgba(26, 11, 46, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(236, 72, 153, 0.3)'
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
