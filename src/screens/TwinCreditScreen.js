import i18n from '../i18n';
import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions, FlatList, ActivityIndicator, Alert, Modal, TextInput } from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useWalletStore } from '../store/useWalletStore';
import { useCreatorStore } from '../store/useCreatorStore';
import * as Haptics from 'expo-haptics';
import { useRadioStore } from '../store/useRadioStore';
import { supabase } from '../utils/supabase';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const TwinCreditScreen = ({ navigation }) => {
  const { vibe, isDark } = useTheme();
  const { profile } = useAuthStore();
  const { 
    coins, 
    transactions, 
    fetchWallet, 
    generateWealthReport, 
    loading, 
    swapTwinCredits, 
    withdrawTwinCredits, 
    boostTwinCredits 
  } = useWalletStore();
  const { bankAccount, fetchMonetizationData } = useCreatorStore();
  const isMiniPlayerVisible = useRadioStore(state => state.isMiniPlayerVisible);

  const [activeTab, setActiveTab] = useState('history');
  const [insightText, setInsightText] = useState('Analyzing neural resonance...');
  const [typedInsight, setTypedInsight] = useState('');
  const [isInsightLoading, setIsInsightLoading] = useState(false);
  const [actionModal, setActionModal] = useState({ visible: false, config: null });
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [customAmount, setCustomAmount] = useState('');

  const statsAnim = useRef(new Animated.Value(0)).current;
  const modalAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0.4)).current;
  const typingTimer = useRef(null);

  // Background drift positions
  const orb1Anim = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const orb2Anim = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const orb3Anim = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;

  // Pulse & Orb animations
  useEffect(() => {
    // Pulse indicator loop
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.4, duration: 1000, useNativeDriver: true })
      ])
    ).start();

    // Background orbs drift loops
    const createDrift = (anim, targetX, targetY, duration) => {
      return Animated.loop(
        Animated.sequence([
          Animated.timing(anim, {
            toValue: { x: targetX, y: targetY },
            duration: duration,
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: { x: 0, y: 0 },
            duration: duration,
            useNativeDriver: true,
          })
        ])
      );
    };

    const drift1 = createDrift(orb1Anim, 40, -60, 18000);
    const drift2 = createDrift(orb2Anim, -50, 30, 22000);
    const drift3 = createDrift(orb3Anim, 30, 60, 25000);

    drift1.start();
    drift2.start();
    drift3.start();

    return () => {
      drift1.stop();
      drift2.stop();
      drift3.stop();
      if (typingTimer.current) clearInterval(typingTimer.current);
    };
  }, []);

  // Fetch Wallet & Real-time updates
  useEffect(() => {
    Animated.spring(statsAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 50,
      friction: 7
    }).start();

    if (profile?.id) {
      fetchWallet(profile.id);
      fetchMonetizationData(profile.id);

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

  // Terminal Typing Simulation
  const typeText = (text) => {
    if (typingTimer.current) {
      clearInterval(typingTimer.current);
    }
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

  const loadInsights = async () => {
    if (!profile?.id) return;
    setIsInsightLoading(true);
    const report = await generateWealthReport(profile.id);
    const text = report || "The Neural Oracle is currently calibrating in the void.";
    setIsInsightLoading(false);
    typeText(text);
  };

  const formatCurrency = (val) => `$${val.toFixed(2)}`;

  // Dynamic USD Value (mock exchange rate)
  const usdBalance = coins * 0.01;

  // Dynamic Velocity (Mock calculation based on transactions)
  const recentTxCount = transactions.slice(0, 10).length;
  const velocityRate = recentTxCount > 0 ? `+${(recentTxCount * 1.2).toFixed(1)}% / HR` : '0.0% / HR';
  const velocityWidth = `${Math.min(100, Math.max(5, recentTxCount * 10))}%`;

  const getAmountError = () => {
    if (!actionModal.config || (actionModal.config.type !== 'withdraw' && actionModal.config.type !== 'swap')) return null;
    const amt = parseInt(customAmount, 10);
    if (customAmount === '') return 'Please enter an amount';
    if (isNaN(amt) || amt < actionModal.config.minAmount) {
      return `Minimum ${actionModal.config.minAmount.toLocaleString()} TC required`;
    }
    if (amt > coins) {
      return `Exceeds available balance of ${coins.toLocaleString()} TC`;
    }
    return null;
  };

  const isAmountInvalid = () => {
    return getAmountError() !== null;
  };

  const triggerAction = async () => {
    if (!actionModal.config) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsActionLoading(true);
    try {
      if (actionModal.config.type === 'withdraw' || actionModal.config.type === 'swap') {
        const amt = parseInt(customAmount, 10);
        if (isNaN(amt) || amt < actionModal.config.minAmount) {
          throw new Error(`Minimum ${actionModal.config.minAmount.toLocaleString()} TC required.`);
        }
        if (amt > coins) {
          throw new Error(`Cannot exceed available balance of ${coins.toLocaleString()} TC.`);
        }
        await actionModal.config.action(amt);
      } else {
        await actionModal.config.action();
      }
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

    if (!bankAccount) {
      setActionModal({
        visible: true,
        config: {
          title: 'NEURAL LINK REQUIRED',
          description: 'To cash out your TwinCredits, you must establish an external bank link or Stripe onboarding connection.',
          icon: 'bank-off-outline',
          color: '#FF3399',
          buttonText: 'LINK BANK / STRIPE',
          action: async () => {
            setActionModal({ visible: false, config: null });
            navigation.navigate('ConnectBank');
          }
        }
      });
      return;
    }

    setCustomAmount('1000');
    setActionModal({
      visible: true,
      config: {
        type: 'withdraw',
        title: 'DIMENSIONAL WITHDRAWAL',
        description: 'Specify the amount of TC you want to withdraw as USD.',
        icon: 'bank-transfer',
        color: '#FF3399',
        buttonText: 'CONFIRM WITHDRAWAL',
        minAmount: 1000,
        action: async (amount) => {
          const { profile } = useAuthStore.getState();
          const usdVal = amount * 0.01;
          await withdrawTwinCredits(profile.id, amount, usdVal);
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
          const { profile } = useAuthStore.getState();
          await boostTwinCredits(profile.id, 100);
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
    setCustomAmount('500');
    setActionModal({
      visible: true,
      config: {
        type: 'swap',
        title: 'NEURAL CONVERSION',
        description: 'Convert TC into USDC in your dimensional wallet.',
        icon: 'swap-horizontal',
        color: '#00FFCC',
        buttonText: 'EXECUTE SWAP',
        minAmount: 500,
        action: async (amount) => {
          const { profile } = useAuthStore.getState();
          const usdVal = amount * 0.01;
          await swapTwinCredits(profile.id, amount, usdVal);
        }
      }
    });
  };

  const renderTransaction = ({ item }) => {
    const isCredit = item.amount > 0;
    const dateStr = new Date(item.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

    let iconName = 'plus-circle-outline';
    let typeColor = '#00FFCC';
    let typeLabel = 'DEPOSIT';

    if (item.type === 'SPEND') {
      iconName = 'minus-circle-outline';
      typeColor = '#FF8800';
      typeLabel = 'SPEND';
    } else if (item.type === 'WITHDRAWAL') {
      iconName = 'bank-transfer-out';
      typeColor = '#FF3399';
      typeLabel = 'PAYOUT';
    } else if (item.type === 'SWAP') {
      iconName = 'swap-horizontal';
      typeColor = '#00CCFF';
      typeLabel = 'CONVERSION';
    } else if (item.type === 'BOOST') {
      iconName = 'rocket-launch';
      typeColor = '#FFD700';
      typeLabel = 'BOOST';
    } else if (item.type === 'REWARD') {
      iconName = 'gift-outline';
      typeColor = '#A020F0';
      typeLabel = 'REWARD';
    }

    return (
      <View style={styles.transactionCardV2}>
        <BlurView intensity={10} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={[styles.iconBoxV2, { backgroundColor: `${typeColor}15`, borderColor: `${typeColor}33` }]}>
          <MaterialCommunityIcons name={iconName} size={20} color={typeColor} />
        </View>
        <View style={styles.txInfo}>
          <Text style={styles.txTypeV2} numberOfLines={1}>{item.description || 'Neural Manifestation'}</Text>
          <Text style={styles.txDate}>{dateStr}</Text>
        </View>
        <View style={styles.txAmount}>
          <Text style={[styles.amountTextV2, { color: isCredit ? '#00FFCC' : '#fff' }]}>
            {isCredit ? '+' : ''}{item.amount.toLocaleString()} TC
          </Text>
          <View style={[styles.txChip, { backgroundColor: `${typeColor}22` }]}>
            <Text style={[styles.txChipText, { color: typeColor }]}>{typeLabel}</Text>
          </View>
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
          <Text style={styles.emptyText}>{i18n.t('no_manifestations_recorded_yet')}</Text>
        </>
      )}
    </View>
  );

  const ListHeader = (
    <>
      {/* Master Balance Node */}
      <Animated.View style={[styles.balanceCard, { transform: [{ scale: statsAnim }] }]}>
        <LinearGradient colors={['rgba(123, 47, 255, 0.45)', 'rgba(0, 204, 255, 0.3)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.balanceGradient}>
          <BlurView intensity={25} tint="dark" style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['rgba(255,255,255,0.15)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          
          <View style={styles.cardHeader}>
            <Text style={styles.balanceLabel}>{i18n.t('neural_ledger_node')}</Text>
            <View style={styles.chipV2}>
              <Animated.View style={[styles.pulseDot, { opacity: pulseAnim }]} />
              <Text style={styles.chipText}>{i18n.t('synced')}</Text>
            </View>
          </View>
          
          <View style={styles.balanceRow}>
            <Text style={styles.balanceValue}>{coins.toLocaleString()}</Text>
            <Text style={styles.currencySymbol}>{i18n.t('tc')}</Text>
          </View>
          
          <View style={styles.dividerV2} />
          
          <View style={styles.footerRow}>
            <View style={styles.usdRow}>
              <MaterialCommunityIcons name="currency-usd" size={16} color="#00FFCC" />
              <Text style={styles.usdValue}>{formatCurrency(usdBalance)} EST. VALUE</Text>
            </View>
            <MaterialCommunityIcons name="integrated-circuit-chip" size={24} color="rgba(255,255,255,0.5)" />
          </View>
        </LinearGradient>
      </Animated.View>

      {/* Live Velocity Meter */}
      <View style={styles.velocitySection}>
        <View style={styles.velocityHeader}>
          <Text style={styles.velocityLabel}>{i18n.t('manifestation_velocity')}</Text>
          <Text style={styles.velocityRate}>{velocityRate}</Text>
        </View>
        <View style={styles.velocityTrack}>
          <LinearGradient colors={['#00FFCC', '#00CCFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.velocityFill, { width: velocityWidth }]} />
        </View>
        <Text style={styles.velocitySub}>{i18n.t('updating_live_based_on_views_likes_and_r')}</Text>
      </View>

      {/* Action Grid */}
      <View style={styles.actionGrid}>
        <TouchableOpacity style={styles.actionCardV2} onPress={handleCashout} activeOpacity={0.7}>
          <LinearGradient colors={['rgba(255, 51, 153, 0.15)', 'rgba(255, 51, 153, 0.03)']} style={styles.actionGradV2}>
            <View style={[styles.actionIconOuter, { borderColor: '#FF339933' }]}>
              <View style={[styles.actionIconInner, { backgroundColor: '#FF339922' }]}>
                <MaterialCommunityIcons name="bank-transfer" size={22} color="#FF3399" />
              </View>
            </View>
            <Text style={styles.actionTitleV2}>{i18n.t('cashout')}</Text>
            <Text style={styles.actionDescV2}>{i18n.t('1_000_tc_10_00')}</Text>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionCardV2} onPress={handleSwap} activeOpacity={0.7}>
          <LinearGradient colors={['rgba(0, 255, 204, 0.15)', 'rgba(0, 255, 204, 0.03)']} style={styles.actionGradV2}>
            <View style={[styles.actionIconOuter, { borderColor: '#00FFCC33' }]}>
              <View style={[styles.actionIconInner, { backgroundColor: '#00FFCC22' }]}>
                <MaterialCommunityIcons name="swap-horizontal" size={22} color="#00FFCC" />
              </View>
            </View>
            <Text style={styles.actionTitleV2}>{i18n.t('swap')}</Text>
            <Text style={styles.actionDescV2}>{i18n.t('500_tc_5_00')}</Text>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionCardV2} onPress={handleBoost} activeOpacity={0.7}>
          <LinearGradient colors={['rgba(255, 215, 0, 0.15)', 'rgba(255, 215, 0, 0.03)']} style={styles.actionGradV2}>
            <View style={[styles.actionIconOuter, { borderColor: '#FFD70033' }]}>
              <View style={[styles.actionIconInner, { backgroundColor: '#FFD70022' }]}>
                <MaterialCommunityIcons name="rocket-launch" size={22} color="#FFD700" />
              </View>
            </View>
            <Text style={styles.actionTitleV2}>{i18n.t('boost')}</Text>
            <Text style={styles.actionDescV2}>{i18n.t('spend_100_tc')}</Text>
          </LinearGradient>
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
          <View style={styles.insightsCardV2}>
            <BlurView intensity={15} tint="dark" style={StyleSheet.absoluteFill} />
            <View style={styles.insightHeaderV2}>
              <MaterialCommunityIcons name="orbit" size={22} color="#00CCFF" style={styles.oracleIcon} />
              <Text style={styles.insightTitleV2}>{i18n.t('neural_oracle_insights')}</Text>
            </View>
            
            <View style={styles.terminalContainer}>
              {isInsightLoading ? (
                <View style={styles.loaderContainer}>
                  <ActivityIndicator size="small" color="#00CCFF" />
                  <Text style={styles.loadingText}>{i18n.t('tapping_the_quantum_nexus')}</Text>
                </View>
              ) : (
                <Text style={styles.insightTextV2}>
                  {typedInsight || 'Click below to sync with the Neural Oracle.'}
                  <Text style={styles.cursorText}>_</Text>
                </Text>
              )}
            </View>

            <TouchableOpacity style={styles.insightBtnV2} onPress={loadInsights} disabled={isInsightLoading}>
              <LinearGradient colors={['#00CCFF', '#7B2FFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.insightBtnGrad}>
                <Text style={styles.insightBtnTextV2}>{i18n.t('refresh_oracle_protocol')}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </>
  );

  return (
    <View style={styles.container}>
      {/* Background with floating orbs and glass layer */}
      <View style={styles.backgroundContainer}>
        <LinearGradient colors={['#020208', '#070718', '#0e0b24']} style={StyleSheet.absoluteFill} />
        <Animated.View style={[styles.glowOrb, { backgroundColor: '#7B2FFF22', top: '10%', left: '5%', transform: orb1Anim.getTranslateTransform() }]} />
        <Animated.View style={[styles.glowOrb, { backgroundColor: '#00CCFF22', bottom: '20%', right: '10%', transform: orb2Anim.getTranslateTransform() }]} />
        <Animated.View style={[styles.glowOrb, { backgroundColor: '#FF339911', top: '40%', right: '20%', transform: orb3Anim.getTranslateTransform() }]} />
        <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
      </View>

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{i18n.t('twin_credit')}</Text>
        <TouchableOpacity style={styles.infoBtn} onPress={() => { fetchWallet(profile?.id); fetchMonetizationData(profile?.id); }}>
          <Ionicons name="refresh" size={22} color={loading ? "#00CCFF" : "rgba(255,255,255,0.4)"} />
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
        onRefresh={() => { fetchWallet(profile?.id); fetchMonetizationData(profile?.id); }}
      />

      {/* Upgraded Action Modals */}
      <Modal transparent visible={actionModal.visible} animationType="fade" onRequestClose={() => !isActionLoading && setActionModal({ visible: false, config: null })}>
        <BlurView intensity={90} tint="dark" style={styles.modalOverlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => !isActionLoading && setActionModal({ visible: false, config: null })} />
          <Animated.View style={[styles.modalContentV2, { transform: [{ scale: modalAnim }] }]}>
            {actionModal.config && (
              <>
                <View style={[styles.modalIconBoxV2, { backgroundColor: `${actionModal.config.color}15`, borderColor: `${actionModal.config.color}33` }]}>
                  <MaterialCommunityIcons name={actionModal.config.icon} size={36} color={actionModal.config.color} />
                </View>
                              <Text style={styles.modalTitleV2}>{actionModal.config.title}</Text>
                <Text style={styles.modalDescriptionV2}>{actionModal.config.description}</Text>
                
                {(actionModal.config.type === 'withdraw' || actionModal.config.type === 'swap') && (
                  <>
                    <View style={styles.modalInputContainer}>
                      <TextInput
                        style={styles.modalTextInput}
                        keyboardType="numeric"
                        placeholder={`${actionModal.config.minAmount}`}
                        placeholderTextColor="rgba(255,255,255,0.2)"
                        value={customAmount}
                        onChangeText={(val) => setCustomAmount(val.replace(/[^0-9]/g, ''))}
                      />
                      <Text style={styles.modalInputUnit}>{i18n.t('tc')}</Text>
                    </View>

                    <View style={styles.presetContainer}>
                      <TouchableOpacity 
                        style={styles.presetBtn} 
                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setCustomAmount(actionModal.config.minAmount.toString()); }}
                      >
                        <Text style={styles.presetBtnText}>{i18n.t('min')}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={styles.presetBtn} 
                        onPress={() => { 
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          const half = Math.max(actionModal.config.minAmount, Math.floor(coins / 2));
                          setCustomAmount(half.toString()); 
                        }}
                      >
                        <Text style={styles.presetBtnText}>{i18n.t('50')}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={styles.presetBtn} 
                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setCustomAmount(coins.toString()); }}
                      >
                        <Text style={styles.presetBtnText}>{i18n.t('max')}</Text>
                      </TouchableOpacity>
                    </View>

                    {getAmountError() ? (
                      <Text style={styles.errorText}>{getAmountError()}</Text>
                    ) : null}
                  </>
                )}

                <View style={styles.modalMetaCard}>
                  <Text style={styles.modalMetaLabel}>
                    {(actionModal.config.type === 'withdraw' || actionModal.config.type === 'swap') ? 'ESTIMATED VALUE' : 'GAS COST'}
                  </Text>
                  <Text style={styles.modalMetaValue}>
                    {(actionModal.config.type === 'withdraw' || actionModal.config.type === 'swap') 
                      ? `$${(parseInt(customAmount, 10) * 0.01 || 0.00).toFixed(2)} USD`
                      : '0.0000 TC (FREE)'
                    }
                  </Text>
                </View>
                
                <TouchableOpacity 
                  style={[styles.modalBtnV2, { backgroundColor: actionModal.config.color, opacity: isAmountInvalid() ? 0.4 : 1 }]} 
                  onPress={triggerAction} 
                  disabled={isActionLoading || isAmountInvalid()}
                  activeOpacity={0.8}
                >
                  {isActionLoading ? (
                    <ActivityIndicator size="small" color="#000" />
                  ) : (
                    <Text style={styles.modalBtnTextV2}>{actionModal.config.buttonText}</Text>
                  )}
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={styles.modalCancelBtnV2} 
                  onPress={() => setActionModal({ visible: false, config: null })} 
                  disabled={isActionLoading}
                >
                  <Text style={styles.modalCancelTextV2}>{i18n.t('abort_transaction')}</Text>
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
  container: { flex: 1, backgroundColor: '#020208' },
  backgroundContainer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  glowOrb: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    opacity: 0.45,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 60,
    paddingHorizontal: 20,
    marginBottom: 20,
    zIndex: 10,
  },
  backBtn: { 
    width: 42, 
    height: 42, 
    borderRadius: 21, 
    backgroundColor: 'rgba(255,255,255,0.05)', 
    justifyContent: 'center', 
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  headerTitle: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 3 },
  infoBtn: { 
    width: 42, 
    height: 42, 
    borderRadius: 21, 
    backgroundColor: 'rgba(255,255,255,0.05)', 
    justifyContent: 'center', 
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  scrollContent: { paddingBottom: 100 },
  
  // Balance Card
  balanceCard: {
    marginHorizontal: 20,
    borderRadius: 28,
    overflow: 'hidden',
    height: 190,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#7B2FFF',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
    elevation: 10,
  },
  balanceGradient: { flex: 1, padding: 25, justifyContent: 'space-between' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  balanceLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  chipV2: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 255, 204, 0.15)',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 204, 0.2)'
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#00FFCC',
    marginRight: 6
  },
  chipText: { color: '#00FFCC', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  balanceRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 10 },
  balanceValue: { color: '#fff', fontSize: 46, fontWeight: '900', letterSpacing: -1.5 },
  currencySymbol: { color: '#00CCFF', fontSize: 20, fontWeight: '900', marginBottom: 8, marginLeft: 4 },
  dividerV2: { height: 1, backgroundColor: 'rgba(255,255,255,0.08)', marginVertical: 10 },
  footerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  usdRow: { flexDirection: 'row', alignItems: 'center' },
  usdValue: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '800', marginLeft: 4, letterSpacing: 0.5 },
  
  // Velocity Section
  velocitySection: { marginHorizontal: 20, marginTop: 32 },
  velocityHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10, alignItems: 'center' },
  velocityLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 1.5 },
  velocityRate: { color: '#00FFCC', fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
  velocityTrack: { height: 8, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 4, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.03)' },
  velocityFill: { height: '100%', borderRadius: 4 },
  velocitySub: { color: 'rgba(255,255,255,0.3)', fontSize: 9, marginTop: 8, letterSpacing: 0.2 },
  
  // Action Grid
  actionGrid: { flexDirection: 'row', paddingHorizontal: 20, marginTop: 32, gap: 12 },
  actionCardV2: { flex: 1, height: 115, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
  actionGradV2: { flex: 1, padding: 12, justifyContent: 'space-between', alignItems: 'center' },
  actionIconOuter: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  actionIconInner: { width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' },
  actionTitleV2: { color: '#fff', fontSize: 11, fontWeight: '900', letterSpacing: 1, marginTop: 4 },
  actionDescV2: { color: 'rgba(255,255,255,0.35)', fontSize: 8, fontWeight: '700' },
  
  // Tab Bar
  historySection: { marginTop: 36, paddingHorizontal: 20 },
  tabBar: { flexDirection: 'row', marginBottom: 22, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)', gap: 20 },
  tab: { paddingBottom: 12 },
  activeTab: { borderBottomWidth: 2, borderBottomColor: '#00CCFF' },
  tabText: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: '900', letterSpacing: 1.5 },
  
  // Transaction Cards
  transactionCardV2: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.02)',
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginHorizontal: 20,
    marginBottom: 14,
    overflow: 'hidden'
  },
  iconBoxV2: { width: 46, height: 46, borderRadius: 16, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
  txInfo: { flex: 1, marginLeft: 16 },
  txTypeV2: { color: '#fff', fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  txDate: { color: 'rgba(255,255,255,0.35)', fontSize: 10, marginTop: 4 },
  txAmount: { alignItems: 'flex-end', justifyContent: 'center' },
  amountTextV2: { fontSize: 14, fontWeight: '900', letterSpacing: -0.2 },
  txChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, marginTop: 5 },
  txChipText: { fontSize: 8, fontWeight: '900', letterSpacing: 0.5 },
  
  // Empty State
  emptyState: { padding: 40, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: 'rgba(255,255,255,0.35)', fontSize: 13, marginTop: 15, fontWeight: '600' },
  
  // Insights Section
  insightsCardV2: { 
    backgroundColor: 'rgba(255,255,255,0.02)', 
    padding: 24, 
    borderRadius: 28, 
    borderWidth: 1, 
    borderColor: 'rgba(0, 204, 255, 0.15)',
    overflow: 'hidden',
    marginBottom: 20
  },
  insightHeaderV2: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  oracleIcon: { marginRight: 10, textShadowColor: '#00CCFF', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 10 },
  insightTitleV2: { color: '#00CCFF', fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  terminalContainer: { 
    backgroundColor: 'rgba(0,0,0,0.4)', 
    borderRadius: 16, 
    padding: 16, 
    minHeight: 120, 
    borderWidth: 1, 
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 20,
    justifyContent: 'center'
  },
  loaderContainer: { alignItems: 'center', gap: 10 },
  loadingText: { color: 'rgba(0, 204, 255, 0.7)', fontSize: 9, fontWeight: '900', letterSpacing: 1.5 },
  insightTextV2: { color: '#00FFCC', fontSize: 13, fontWeight: '700', lineHeight: 22, fontFamily: 'Courier New' },
  cursorText: { color: '#00FFCC', fontWeight: '900' },
  insightBtnV2: { borderRadius: 16, overflow: 'hidden' },
  insightBtnGrad: { paddingVertical: 15, alignItems: 'center', justifyContent: 'center' },
  insightBtnTextV2: { color: '#fff', fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  
  // Modals
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalContentV2: { 
    backgroundColor: 'rgba(10,10,25,0.92)', 
    borderRadius: 36, 
    padding: 30, 
    width: '100%', 
    alignItems: 'center', 
    borderWidth: 1, 
    borderColor: 'rgba(255,255,255,0.08)', 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 24 }, 
    shadowOpacity: 0.6, 
    shadowRadius: 36, 
    elevation: 24 
  },
  modalIconBoxV2: { width: 88, height: 88, borderRadius: 44, justifyContent: 'center', alignItems: 'center', marginBottom: 20, borderWidth: 1 },
  modalTitleV2: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 2, marginBottom: 12, textAlign: 'center' },
  modalDescriptionV2: { color: 'rgba(255,255,255,0.5)', fontSize: 13, lineHeight: 22, textAlign: 'center', marginBottom: 20, paddingHorizontal: 10 },
  modalMetaCard: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24
  },
  modalMetaLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '900', letterSpacing: 1.5 },
  modalMetaValue: { color: '#00FFCC', fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
  modalBtnV2: { width: '100%', paddingVertical: 18, borderRadius: 18, alignItems: 'center', marginBottom: 15 },
  modalBtnTextV2: { color: '#000', fontSize: 13, fontWeight: '900', letterSpacing: 2 },
  modalCancelBtnV2: { paddingVertical: 12 },
  modalCancelTextV2: { color: 'rgba(255,255,255,0.35)', fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  
  // Modal Input Styles
  modalInputContainer: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 16,
  },
  modalTextInput: {
    flex: 1,
    color: '#fff',
    fontSize: 22,
    fontWeight: '900',
    padding: 0,
    letterSpacing: 0.5,
  },
  modalInputUnit: {
    color: '#00CCFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
    marginLeft: 10,
  },
  presetContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 20,
    gap: 8,
  },
  presetBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    backgroundColor: 'rgba(255,255,255,0.02)',
    alignItems: 'center',
  },
  presetBtnText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  errorText: {
    color: '#FF3366',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 16,
    textAlign: 'center',
  },
});

export default TwinCreditScreen;
