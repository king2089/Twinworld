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
  NativeModules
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
  isFrozen: propIsFrozen,
  onFreezeToggle
}) => {
  const { vibe } = useTheme();
  const [localIsFrozen, setLocalIsFrozen] = useState(false);
  const [isRevealed, setIsRevealed] = useState(false);
  
  // Apple Wallet Simulation States
  const [isProvisioning, setIsProvisioning] = useState(false);
  const [provisionStep, setProvisionStep] = useState(0);
  const [isAddedToWallet, setIsAddedToWallet] = useState(false);

  // Animated values
  const cardScale = useRef(new Animated.Value(1)).current;
  const cardRotate = useRef(new Animated.Value(0)).current;
  const successScale = useRef(new Animated.Value(0)).current;

  const isFrozen = propIsFrozen !== undefined ? propIsFrozen : localIsFrozen;

  const toggleFreeze = () => {
    const nextState = !isFrozen;
    Haptics.notificationAsync(
      nextState 
        ? Haptics.NotificationFeedbackType.Warning 
        : Haptics.NotificationFeedbackType.Success
    );
    
    if (onFreezeToggle) {
      onFreezeToggle(nextState);
    } else {
      setLocalIsFrozen(nextState);
    }

    if (nextState) {
      setIsRevealed(false); // Hide the card number when freezing
    }
  };

  const toggleReveal = () => {
    if (isFrozen) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsRevealed(!isRevealed);
  };

  const startSimulationFlow = async () => {
    // 1. Biometric Pass Verification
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

    // 2. Open loading provision state
    setIsProvisioning(true);
    setProvisionStep(0);
    cardScale.setValue(0.5);
    cardRotate.setValue(0);
    successScale.setValue(0);

    // Continuous card flip animation during download
    Animated.loop(
      Animated.timing(cardRotate, {
        toValue: 1,
        duration: 2000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();

    // Scale up the card on entry
    Animated.spring(cardScale, {
      toValue: 1,
      friction: 8,
      tension: 40,
      useNativeDriver: true,
    }).start();

    // Steps countdown Simulation
    const delays = [800, 1000, 1000, 800, 600];
    for (let i = 0; i < delays.length; i++) {
      await new Promise(resolve => setTimeout(resolve, delays[i]));
      setProvisionStep(i + 1);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    // Stop rotation when finalized and snap card upright
    cardRotate.stopAnimation(() => {
      Animated.spring(cardRotate, {
        toValue: 0,
        useNativeDriver: true,
      }).start();
    });

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setIsAddedToWallet(true);

    // Bounce in the success visual checkmark
    Animated.spring(successScale, {
      toValue: 1,
      friction: 5,
      useNativeDriver: true,
    }).start();
  };

  const handleAddToAppleWallet = async () => {
    if (isFrozen || isAddedToWallet) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Check if native PassKit is compiled into this build
    let passKitLoaded = false;
    let PassKitModule = null;
    
    try {
      if (Platform.OS === 'ios' && NativeModules.RNPassKit) {
        PassKitModule = require('react-native-passkit-wallet').default;
        if (PassKitModule) passKitLoaded = true;
      }
    } catch (e) {
      console.warn("PassKit native module failed to load dynamically:", e);
    }

    if (passKitLoaded && PassKitModule) {
      // Real Native Apple Wallet Presentation Gate!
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

        Alert.alert(
          "NATIVE WALLET GATEWAY",
          "PassKit native module successfully identified! To provision live payment cards, configure your Apple Developer Team ID and server-side signed .pkpass bundle.",
          [
            { 
              text: "TEST SIMULATION", 
              onPress: () => startSimulationFlow() 
            },
            { 
              text: "OK", 
              style: "cancel" 
            }
          ]
        );
      } catch (err) {
        console.error("Native PassKit execution failed, falling back:", err);
        startSimulationFlow();
      }
    } else {
      // Fallback: Simulated high-fidelity onboarding
      startSimulationFlow();
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity activeOpacity={isFrozen ? 0.95 : 0.9} onPress={toggleReveal}>
        <BlurView intensity={Platform.OS === 'ios' ? 80 : 40} tint="dark" style={styles.card}>
          <LinearGradient
            colors={
              isFrozen 
                ? ['rgba(0, 204, 255, 0.1)', 'rgba(0, 50, 100, 0.3)', 'rgba(0, 204, 255, 0.05)']
                : ['rgba(139, 92, 246, 0.35)', 'rgba(0, 0, 0, 0.4)', 'rgba(59, 130, 246, 0.35)']
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          
          <View style={styles.cardHeader}>
            <View style={styles.chipContainer}>
               <LinearGradient colors={isFrozen ? ['#708090', '#a9a9a9'] : ['#8B5CF6', '#3B82F6']} style={styles.chip} />
               <MaterialCommunityIcons name="contactless-payment" size={24} color={isFrozen ? "rgba(255,255,255,0.15)" : "rgba(255,255,255,0.4)"} />
            </View>
            <Text style={[styles.cardType, isFrozen && { color: 'rgba(0,204,255,0.3)' }]}>NEURAL DEBIT</Text>
          </View>

          <View style={styles.balanceSection}>
            <Text style={styles.balanceLabel}>AVAILABLE MANIFESTATION</Text>
            <Text style={[styles.balanceValue, isFrozen && { color: 'rgba(255,255,255,0.4)' }]}>${balance}</Text>
          </View>

          <View style={styles.cardNumberContainer}>
            <Text style={[styles.cardNumber, isFrozen && { color: 'rgba(255,255,255,0.2)' }]}>
              {isRevealed ? '4242 7839 0012 9948' : '•••• •••• •••• 9948'}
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
              <Text style={[styles.footerValue, isFrozen && { color: 'rgba(255,255,255,0.4)' }]}>{cardHolder.toUpperCase()}</Text>
            </View>
            <View style={logoContainerStyle => styles.logoContainer}>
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
                    : [vibe.primary + '88', vibe.secondary ? vibe.secondary + '88' : '#FF339988']
                }
                style={StyleSheet.absoluteFill}
              />
              
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.miniCardText}>NEURAL DEBIT</Text>
                <MaterialCommunityIcons name="contactless-payment" size={16} color="rgba(255,255,255,0.3)" />
              </View>
              
              <Text style={styles.miniCardNumber}>•••• •••• •••• 9948</Text>
            </Animated.View>

            {provisionStep < 5 ? (
              <View style={styles.loadingSection}>
                <ActivityIndicator size="small" color={vibe.primary} style={{ marginBottom: 16 }} />
                <Text style={styles.provisionTitle}>ADDING TO APPLE WALLET</Text>
                
                {/* Console Log Tracker */}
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
                  style={[styles.closeModalBtn, { backgroundColor: vibe.primary }]}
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
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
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
  
  // Apple Wallet Modal Simulation Styles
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
  },
  closeModalBtnText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
  }
});

export default VirtualDebitCard;

