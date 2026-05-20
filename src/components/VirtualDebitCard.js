import React, { useState, useRef, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Dimensions, 
  TouchableOpacity, 
  Platform,
  Modal,
  ActivityIndicator,
  Animated,
  Easing,
  Alert,
  NativeModules,
  TextInput
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as LocalAuthentication from 'expo-local-authentication';
import { useTheme } from '../hooks/useTheme';

const { width } = Dimensions.get('window');

const VirtualDebitCard = ({ 
  balance = '0.00', 
  cardHolder = 'NEURAL CITIZEN',
  twinCard = null,
  onFreezeToggle,
  onApply
}) => {
  const { vibe } = useTheme();
  const [isRevealed, setIsRevealed] = useState(false);
  
  // Apple Wallet Simulation States
  const [isProvisioning, setIsProvisioning] = useState(false);
  const [provisionStep, setProvisionStep] = useState(0);
  const [isAddedToWallet, setIsAddedToWallet] = useState(false);

  // Application Modal States
  const [appModalVisible, setAppModalVisible] = useState(false);
  const [applicantName, setApplicantName] = useState(cardHolder);
  const [requestedLimit, setRequestedLimit] = useState('$5,000');
  const [incomeRange, setIncomeRange] = useState('$50,000 - $100,000');
  const [agreementChecked, setAgreementChecked] = useState(false);
  
  // Audit Simulation States
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditStep, setAuditStep] = useState(0);
  const [auditLogs, setAuditLogs] = useState([]);
  
  // Animated values
  const cardScale = useRef(new Animated.Value(1)).current;
  const cardRotate = useRef(new Animated.Value(0)).current;
  const successScale = useRef(new Animated.Value(0)).current;

  // Persistent Card Status Resolution
  const isFrozen = twinCard ? (twinCard.status === 'FROZEN') : false;

  const toggleFreeze = async () => {
    if (!twinCard) return;
    const nextState = !isFrozen;
    Haptics.notificationAsync(
      nextState 
        ? Haptics.NotificationFeedbackType.Warning 
        : Haptics.NotificationFeedbackType.Success
    );
    
    if (onFreezeToggle) {
      await onFreezeToggle(nextState);
    }
    
    if (nextState) {
      setIsRevealed(false);
    }
  };

  const toggleReveal = () => {
    if (!twinCard) return;
    if (isFrozen) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsRevealed(!isRevealed);
  };

  const startSimulationFlow = async () => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (hasHardware && isEnrolled) {
        const auth = await LocalAuthentication.authenticateAsync({
          promptMessage: 'AUTHORIZE APPLE WALLET PROVISIONING',
          fallbackLabel: 'USE PASSCODE',
          disableDeviceFallback: false,
        });

        if (!auth.success) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          return;
        }
      }
    } catch (e) {
      console.warn("Biometrics error: ", e);
    }

    setIsProvisioning(true);
    setProvisionStep(0);
    cardScale.setValue(0.5);
    cardRotate.setValue(0);
    successScale.setValue(0);

    Animated.loop(
      Animated.timing(cardRotate, {
        toValue: 1,
        duration: 2000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();

    Animated.spring(cardScale, {
      toValue: 1,
      friction: 8,
      tension: 40,
      useNativeDriver: true,
    }).start();

    const delays = [800, 1000, 1000, 800, 600];
    for (let i = 0; i < delays.length; i++) {
      await new Promise(resolve => setTimeout(resolve, delays[i]));
      setProvisionStep(i + 1);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    cardRotate.stopAnimation(() => {
      Animated.spring(cardRotate, {
        toValue: 0,
        useNativeDriver: true,
      }).start();
    });

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setIsAddedToWallet(true);

    Animated.spring(successScale, {
      toValue: 1,
      friction: 5,
      useNativeDriver: true,
    }).start();
  };

  const handleAddToAppleWallet = async () => {
    if (!twinCard || isFrozen || isAddedToWallet) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    startSimulationFlow();
  };

  const handleCreditApplication = async () => {
    if (!agreementChecked) {
      Alert.alert("Agreement Required", "Please review and agree to the Neural Credit Terms before applying.");
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsAuditing(true);
    setAuditStep(0);
    setAuditLogs([]);

    const audits = [
      { text: "⚡ Establishing quantum link to Sentinel Registry...", delay: 800 },
      { text: "⚡ Extracting profile aura frequency...", delay: 1000 },
      { text: "✓ Social credit score validated: 785 (Excellent)", delay: 800 },
      { text: "⚡ Auditing velocity risk and ledger history...", delay: 1200 },
      { text: "✓ Risk analysis clean. Manifesting credit limit...", delay: 900 },
      { text: "✓ Approval sequence complete. Issuing Twinworld Credit Card...", delay: 700 }
    ];

    for (let i = 0; i < audits.length; i++) {
      setAuditLogs(prev => [...prev, audits[i].text]);
      setAuditStep(i + 1);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await new Promise(resolve => setTimeout(resolve, audits[i].delay));
    }

    try {
      if (onApply) {
        await onApply(applicantName, requestedLimit);
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setIsAuditing(false);
      setAppModalVisible(false);
    } catch (err) {
      setIsAuditing(false);
      Alert.alert("Application Error", err.message || "Failed to provision card.");
    }
  };

  return (
    <View style={styles.container}>
      {twinCard ? (
        // RENDER THE ACTIVE CARD
        <TouchableOpacity activeOpacity={isFrozen ? 0.95 : 0.9} onPress={toggleReveal}>
          <BlurView intensity={Platform.OS === 'ios' ? 80 : 40} tint="dark" style={styles.card}>
            <LinearGradient
              colors={
                isFrozen 
                  ? ['rgba(0, 204, 255, 0.1)', 'rgba(0, 50, 100, 0.3)', 'rgba(0, 204, 255, 0.05)']
                  : twinCard.card_type === 'TWINWORLD CREDIT'
                    ? ['rgba(255, 51, 153, 0.35)', 'rgba(0, 0, 0, 0.5)', 'rgba(139, 92, 246, 0.35)']
                    : ['rgba(0, 229, 255, 0.35)', 'rgba(0, 0, 0, 0.5)', 'rgba(59, 130, 246, 0.35)']
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            
            <View style={styles.cardHeader}>
              <View style={styles.chipContainer}>
                 <LinearGradient 
                   colors={
                     isFrozen 
                       ? ['#708090', '#a9a9a9'] 
                       : twinCard.card_type === 'TWINWORLD CREDIT' 
                         ? ['#FF3399', '#8B5CF6'] 
                         : ['#00E5FF', '#3B82F6']
                   } 
                   style={styles.chip} 
                 />
                 <MaterialCommunityIcons name="contactless-payment" size={24} color={isFrozen ? "rgba(255,255,255,0.15)" : "rgba(255,255,255,0.4)"} />
              </View>
              <Text style={[styles.cardType, isFrozen && { color: 'rgba(0,204,255,0.3)' }, twinCard.card_type === 'TWINWORLD CREDIT' && { color: '#FF3399' }]}>
                {twinCard.card_type}
              </Text>
            </View>

            <View style={styles.balanceSection}>
              <Text style={styles.balanceLabel}>AVAILABLE BALANCE</Text>
              <Text style={[styles.balanceValue, isFrozen && { color: 'rgba(255,255,255,0.4)' }]}>${balance}</Text>
            </View>

            <View style={styles.cardNumberContainer}>
              <Text style={[styles.cardNumber, isFrozen && { color: 'rgba(255,255,255,0.2)' }]}>
                {isRevealed ? twinCard.card_number : `•••• •••• •••• ${twinCard.card_number.slice(-4)}`}
              </Text>
              {!isFrozen && (
                <Ionicons 
                  name={isRevealed ? "eye-off" : "eye"} 
                  size={18} 
                  color="rgba(255,255,255,0.3)" 
                  style={styles.revealIcon}
                />
              )}
            </View>

            <View style={styles.cardFooter}>
              <View>
                <Text style={styles.footerLabel}>CARD HOLDER</Text>
                <Text style={[styles.footerValue, isFrozen && { color: 'rgba(255,255,255,0.4)' }]}>
                  {twinCard.card_holder.toUpperCase()}
                </Text>
              </View>
              
              {isRevealed && !isFrozen && (
                <View style={styles.credentialsRow}>
                  <View style={{ marginRight: 16 }}>
                    <Text style={styles.footerLabel}>EXPIRY</Text>
                    <Text style={styles.footerValue}>{twinCard.expiration_date}</Text>
                  </View>
                  <View>
                    <Text style={styles.footerLabel}>CVV</Text>
                    <Text style={styles.footerValue}>{twinCard.cvv}</Text>
                  </View>
                </View>
              )}

              <View style={styles.logoContainer}>
                 <View style={[styles.circle, { backgroundColor: isFrozen ? '#555' : '#8B5CF6', opacity: isFrozen ? 0.4 : 0.8 }]} />
                 <View style={[styles.circle, { backgroundColor: isFrozen ? '#333' : '#3B82F6', opacity: isFrozen ? 0.4 : 0.8, marginLeft: -12 }]} />
              </View>
            </View>

            {isFrozen && (
              <View style={styles.frozenOverlay}>
                <BlurView intensity={Platform.OS === 'ios' ? 50 : 30} tint="dark" style={StyleSheet.absoluteFill} />
                <View style={styles.frozenBadge}>
                  <MaterialCommunityIcons name="snowflake" size={20} color="#00CCFF" />
                  <Text style={styles.frozenBadgeText}>CARD FROZEN</Text>
                </View>
              </View>
            )}
          </BlurView>
        </TouchableOpacity>
      ) : (
        // RENDER CARD APPLICATION PROMO
        <TouchableOpacity activeOpacity={0.8} onPress={() => setAppModalVisible(true)}>
          <BlurView intensity={Platform.OS === 'ios' ? 80 : 40} tint="dark" style={[styles.card, styles.promoCard]}>
            <LinearGradient
              colors={['rgba(255, 51, 153, 0.15)', 'rgba(139, 92, 246, 0.05)', 'rgba(0, 229, 255, 0.15)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.promoHeader}>
              <MaterialCommunityIcons name="wallet-giftcard" size={36} color="#FF3399" />
              <Text style={styles.promoTitle}>TWINWORLD FINANCIAL</Text>
            </View>
            <View style={styles.promoBody}>
              <Text style={styles.promoHeading}>GET YOUR TWINWORLD CREDIT CARD</Text>
              <Text style={styles.promoText}>
                Unlock credit lines, stake rewards, and fund neural boosts. Free virtual cards are automatically provisioned when you become a creator node.
              </Text>
            </View>
            <View style={styles.promoFooter}>
              <LinearGradient
                colors={['#FF3399', '#8B5CF6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.applyBtn}
              >
                <Text style={styles.applyBtnText}>APPLY FOR CREDIT CARD</Text>
                <Ionicons name="sparkles" size={14} color="#000" />
              </LinearGradient>
            </View>
          </BlurView>
        </TouchableOpacity>
      )}
      
      {twinCard && (
        <View style={styles.actionRow}>
          <TouchableOpacity 
            style={[
              styles.cardAction, 
              isFrozen && styles.disabledAction,
              isAddedToWallet && styles.addedAction
            ]}
            disabled={isFrozen || isAddedToWallet}
            onPress={handleAddToAppleWallet}
          >
             <Ionicons 
               name={isAddedToWallet ? "checkmark-done-circle" : "add-circle"} 
               size={20} 
               color={isFrozen ? "rgba(255,255,255,0.2)" : isAddedToWallet ? "#34C759" : "#3B82F6"} 
             />
             <Text style={[
               styles.actionText, 
               isFrozen && styles.disabledText,
               isAddedToWallet && { color: '#34C759' }
             ]}>
               {isAddedToWallet ? 'ADDED TO WALLET' : 'ADD TO APPLE WALLET'}
             </Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.cardAction, isFrozen && styles.frozenAction]}
            onPress={toggleFreeze}
          >
             <MaterialCommunityIcons 
               name={isFrozen ? "lock-open-outline" : "snowflake"} 
               size={20} 
               color={isFrozen ? "#00CCFF" : "rgba(255,255,255,0.5)"} 
             />
             <Text style={[styles.actionText, isFrozen && { color: '#00CCFF' }]}>
               {isFrozen ? 'UNFREEZE' : 'FREEZE'}
             </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Credit Card Application Modal */}
      <Modal
        visible={appModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => {
          if (!isAuditing) setAppModalVisible(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <BlurView intensity={Platform.OS === 'ios' ? 90 : 60} tint="dark" style={StyleSheet.absoluteFill} />
          
          <View style={styles.provisionContent}>
            {!isAuditing ? (
              <View style={{ width: '100%' }}>
                <View style={{ alignItems: 'center', marginBottom: 20 }}>
                  <LinearGradient colors={['#FF3399', '#8B5CF6']} style={styles.appIconContainer}>
                    <MaterialCommunityIcons name="credit-card-plus" size={32} color="#000" />
                  </LinearGradient>
                  <Text style={styles.appTitle}>CREDIT CARD APPLICATION</Text>
                  <Text style={styles.appSubtitle}>Apply for a Twinworld Credit Line. Auditing and approval executes instantly.</Text>
                </View>

                <Text style={styles.fieldLabel}>APPLICANT NAME</Text>
                <TextInput
                  style={styles.appInput}
                  value={applicantName}
                  onChangeText={setApplicantName}
                  placeholder="Enter Full Name"
                  placeholderTextColor="rgba(255,255,255,0.3)"
                />

                <Text style={styles.fieldLabel}>REQUESTED CREDIT LIMIT</Text>
                <View style={styles.presetLimitRow}>
                  {['$1,000', '$5,000', '$10,000'].map(lim => (
                    <TouchableOpacity
                      key={lim}
                      style={[styles.limitPreset, requestedLimit === lim && styles.activeLimitPreset]}
                      onPress={() => setRequestedLimit(lim)}
                    >
                      <Text style={[styles.limitText, requestedLimit === lim && { color: '#000' }]}>{lim}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.fieldLabel}>ANNUAL HOUSEHOLD INCOME</Text>
                <View style={styles.presetLimitRow}>
                  {['Under $50k', '$50k-$100k', '$100k+'].map(inc => (
                    <TouchableOpacity
                      key={inc}
                      style={[styles.limitPreset, incomeRange === inc && styles.activeLimitPreset]}
                      onPress={() => setIncomeRange(inc)}
                    >
                      <Text style={[styles.limitText, incomeRange === inc && { color: '#000' }]}>{inc}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity 
                  style={styles.agreeRow}
                  activeOpacity={0.8}
                  onPress={() => setAgreementChecked(!agreementChecked)}
                >
                  <View style={[styles.checkbox, agreementChecked && { backgroundColor: '#FF3399', borderColor: '#FF3399' }]}>
                    {agreementChecked && <Ionicons name="checkmark" size={14} color="#000" />}
                  </View>
                  <Text style={styles.agreeText}>
                    I agree to link my neural profile registry with the Twinworld credit bureau and verify my income.
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={styles.closeModalBtn}
                  onPress={handleCreditApplication}
                >
                  <LinearGradient colors={['#FF3399', '#8B5CF6']} start={{x:0,y:0}} end={{x:1,y:0}} style={StyleSheet.absoluteFill} />
                  <Text style={styles.closeModalBtnText}>SUBMIT APPLICATION</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={styles.cancelAppBtn}
                  onPress={() => setAppModalVisible(false)}
                >
                  <Text style={styles.cancelAppText}>CANCEL</Text>
                </TouchableOpacity>
              </View>
            ) : (
              // Cyber Audit Simulation
              <View style={styles.auditSection}>
                <ActivityIndicator size="large" color="#FF3399" style={{ marginBottom: 20 }} />
                <Text style={styles.provisionTitle}>AUDITING APPLICATION...</Text>
                
                <View style={styles.consoleContainer}>
                  {auditLogs.map((log, index) => (
                    <Text key={index} style={[styles.consoleText, log.startsWith('✓') && { color: '#34C759' }]}>
                      {log}
                    </Text>
                  ))}
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Simulated Apple Wallet Provisioning Modal */}
      <Modal
        visible={isProvisioning}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          if (provisionStep === 5) setIsProvisioning(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <BlurView intensity={Platform.OS === 'ios' ? 90 : 60} tint="dark" style={StyleSheet.absoluteFill} />
          
          <View style={styles.provisionContent}>
            {/* Spinning/floating mini card */}
            <Animated.View style={[
              styles.miniCard,
              {
                transform: [
                  { scale: cardScale },
                  { rotateY: cardRotate.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', '360deg']
                    })
                  }
                ]
              }
            ]}>
              <LinearGradient
                colors={
                  isFrozen 
                    ? ['#333', '#222'] 
                    : ['#FF339988', '#8B5CF688']
                }
                style={StyleSheet.absoluteFill}
              />
              
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.miniCardText}>NEURAL DEBIT</Text>
                <MaterialCommunityIcons name="contactless-payment" size={16} color="rgba(255,255,255,0.3)" />
              </View>
              
              <Text style={styles.miniCardNumber}>
                •••• •••• •••• {twinCard ? twinCard.card_number.slice(-4) : '9948'}
              </Text>
            </Animated.View>

            {provisionStep < 5 ? (
              <View style={styles.loadingSection}>
                <ActivityIndicator size="small" color="#FF3399" style={{ marginBottom: 16 }} />
                <Text style={styles.provisionTitle}>ADDING TO APPLE WALLET</Text>
                
                <View style={styles.consoleContainer}>
                  <Text style={[styles.consoleText, provisionStep >= 1 && { color: '#00CCFF' }]}>
                    {provisionStep >= 1 ? `✓ Handshake secure` : `• Initiating secure handshake...`}
                  </Text>
                  <Text style={[styles.consoleText, provisionStep >= 2 && { color: '#00CCFF' }]}>
                    {provisionStep >= 2 ? `✓ Cryptographics signed` : provisionStep === 1 ? `⚡ Signing pass tokens...` : `• Awaiting keys...`}
                  </Text>
                  <Text style={[styles.consoleText, provisionStep >= 3 && { color: '#00CCFF' }]}>
                    {provisionStep >= 3 ? `✓ Remote server synced` : provisionStep === 2 ? `⚡ Contacting Apple Provisioner...` : `• Connecting...`}
                  </Text>
                  <Text style={[styles.consoleText, provisionStep >= 4 && { color: '#00CCFF' }]}>
                    {provisionStep >= 4 ? `✓ Card synchronized` : provisionStep === 3 ? `⚡ Syncing Ledger...` : `• Syncing...`}
                  </Text>
                </View>
              </View>
            ) : (
              <Animated.View style={[styles.successSection, { transform: [{ scale: successScale }] }]}>
                <Ionicons name="checkmark-circle" size={64} color="#34C759" style={{ marginBottom: 12 }} />
                <Text style={styles.successTitle}>SYNCHRONIZED</Text>
                <Text style={styles.successSubtitle}>
                  Your card is now provisioned and active within your Apple Wallet for contactless transmission.
                </Text>
                
                <TouchableOpacity 
                  style={[styles.closeModalBtn, { backgroundColor: '#FF3399' }]}
                  onPress={() => setIsProvisioning(false)}
                >
                  <Text style={styles.closeModalBtnText}>DONE</Text>
                </TouchableOpacity>
              </Animated.View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: width - 40,
    alignSelf: 'center',
    marginVertical: 20,
  },
  card: {
    height: 200,
    borderRadius: 24,
    padding: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'space-between',
  },
  promoCard: {
    justifyContent: 'space-between',
    paddingBottom: 16
  },
  promoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  promoTitle: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2
  },
  promoBody: {
    marginVertical: 8
  },
  promoHeading: {
    color: '#FF3399',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 4
  },
  promoText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 9,
    lineHeight: 14,
    fontWeight: '600'
  },
  promoFooter: {
    width: '100%',
  },
  applyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 38,
    borderRadius: 12
  },
  applyBtnText: {
    color: '#000',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chipContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  chip: {
    width: 44,
    height: 32,
    borderRadius: 6,
  },
  cardType: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
  },
  balanceSection: {
    marginTop: 10,
  },
  balanceLabel: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
  },
  balanceValue: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '900',
    marginTop: 4,
  },
  cardNumberContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardNumber: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 3,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  revealIcon: {
    marginTop: 2,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  footerLabel: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 7,
    fontWeight: '900',
    letterSpacing: 1,
  },
  footerValue: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
    marginTop: 2,
  },
  credentialsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  logoContainer: {
    flexDirection: 'row',
  },
  circle: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingHorizontal: 10,
  },
  cardAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  actionText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
  },
  frozenOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    backgroundColor: 'rgba(0, 204, 255, 0.05)',
  },
  frozenBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.3)',
  },
  frozenBadgeText: {
    color: '#00CCFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
  },
  disabledAction: {
    opacity: 0.4,
  },
  disabledText: {
    color: 'rgba(255,255,255,0.3)',
  },
  frozenAction: {
    borderColor: 'rgba(0, 204, 255, 0.4)',
    backgroundColor: 'rgba(0, 204, 255, 0.1)',
  },
  addedAction: {
    borderColor: 'rgba(52, 199, 89, 0.4)',
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
  },
  
  // Modals Overlay Styles
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  provisionContent: {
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
  
  // Application Modal Styles
  appIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16
  },
  appTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 6
  },
  appSubtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 9,
    textAlign: 'center',
    lineHeight: 14,
    paddingHorizontal: 12
  },
  fieldLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginTop: 16,
    marginBottom: 6
  },
  appInput: {
    width: '100%',
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    color: '#fff',
    paddingHorizontal: 16,
    fontSize: 12,
    fontWeight: '700'
  },
  presetLimitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: 8
  },
  limitPreset: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  activeLimitPreset: {
    backgroundColor: '#FF3399',
    borderColor: '#FF3399'
  },
  limitText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800'
  },
  agreeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 20,
    paddingHorizontal: 4
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  agreeText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 9,
    flex: 1,
    lineHeight: 14,
    fontWeight: '600'
  },
  cancelAppBtn: {
    width: '100%',
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8
  },
  cancelAppText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2
  },
  
  // Audit Simulation styles
  auditSection: {
    alignItems: 'center',
    width: '100%'
  },
  
  miniCard: {
    width: 220,
    height: 135,
    borderRadius: 18,
    padding: 18,
    justifyContent: 'space-between',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    overflow: 'hidden',
  },
  miniCardText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
  },
  miniCardNumber: {
    color: '#fff',
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    letterSpacing: 2.5,
  },
  loadingSection: {
    alignItems: 'center',
    width: '100%',
  },
  provisionTitle: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 20,
  },
  consoleContainer: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 20,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  consoleText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  successSection: {
    alignItems: 'center',
    width: '100%',
  },
  successTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 3,
    marginBottom: 8,
  },
  successSubtitle: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 8,
    marginBottom: 24,
  },
  closeModalBtn: {
    width: '100%',
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden'
  },
  closeModalBtnText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
  }
});

export default VirtualDebitCard;
