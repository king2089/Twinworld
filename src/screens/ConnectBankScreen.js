import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  TextInput, 
  ScrollView, 
  Dimensions,
  ActivityIndicator,
  Alert
} from 'react-native';
import { Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons, FontAwesome } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useCreatorStore } from '../store/useCreatorStore';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');

const ConnectBankScreen = ({ navigation }) => {
  const { colors, isDark } = useTheme();
  const { user } = useAuthStore();
  const { bankAccount, saveBankAccount, getStripeOnboardingUrl } = useCreatorStore();
  
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    account_name: '',
    routing_number: '',
    account_number: '',
    bank_name: ''
  });

  useEffect(() => {
    if (bankAccount) {
      setFormData({
        account_name: bankAccount.account_name || '',
        routing_number: bankAccount.routing_number || '',
        account_number: bankAccount.account_number || '',
        bank_name: bankAccount.bank_name || ''
      });
    }
  }, [bankAccount]);

  const handleConnect = async () => {
    if (!formData.account_name || !formData.routing_number || !formData.account_number) {
      Alert.alert('Incomplete Data', 'Please fill in all neural banking coordinates.');
      return;
    }

    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const result = await saveBankAccount(user.id, formData);

    setLoading(false);
    if (result.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'Neural Link Established', 
        'Your bank account has been securely synchronized with Twin World Finance.',
        [{ text: 'CONTINUE', onPress: () => navigation.goBack() }]
      );
    } else {
      Alert.alert('Error', result.error);
    }
  };

  const handleStripeConnect = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setLoading(true);
    
    const result = await getStripeOnboardingUrl();
    setLoading(false);
    
    if (result.success && result.url) {
      Linking.openURL(result.url);
    } else {
      Alert.alert('Stripe Handshake Error', result.error || 'Could not establish dimensional link with Stripe.');
    }
  };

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
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>BANK CONNECT</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <View style={styles.heroSection}>
            <LinearGradient
              colors={['#00CCFF', '#7B2FFF']}
              style={styles.heroGradient}
            >
              <MaterialCommunityIcons name="bank" size={48} color="#fff" />
              <Text style={styles.heroTitle}>NEURAL FINANCE</Text>
              <Text style={styles.heroSubtitle}>Securely link your account for global payouts</Text>
            </LinearGradient>
          </View>

          <View style={styles.formContainer}>
            {!bankAccount?.stripe_payment_method_id && (
              <TouchableOpacity 
                style={styles.stripeLinkBtn}
                onPress={handleStripeConnect}
                disabled={loading}
              >
                <LinearGradient
                  colors={['#635BFF', '#5433FF']}
                  style={styles.stripeLinkGradient}
                >
                  <FontAwesome name="cc-stripe" size={24} color="#fff" />
                  <Text style={styles.stripeLinkText}>NEURAL HANDSHAKE (STRIPE)</Text>
                </LinearGradient>
              </TouchableOpacity>
            )}

            {bankAccount?.last4 && (
              <View style={styles.linkedBadge}>
                <Ionicons name="checkmark-circle" size={16} color="#34C759" />
                <Text style={styles.linkedText}>ESTABLISHED NEURAL LINK (****{bankAccount.last4})</Text>
              </View>
            )}
            
            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>OR MANUAL COORDINATES</Text>
              <View style={styles.dividerLine} />
            </View>

            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>ACCOUNT HOLDER NAME</Text>
            <BlurView intensity={20} tint={isDark ? "dark" : "light"} style={styles.inputWrapper}>
              <TextInput
                style={[styles.input, { color: colors.textPrimary }]}
                placeholder="Full Name"
                placeholderTextColor="rgba(255,255,255,0.2)"
                value={formData.account_name}
                onChangeText={(text) => setFormData({...formData, account_name: text})}
              />
            </BlurView>

            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>ROUTING NUMBER</Text>
            <BlurView intensity={20} tint={isDark ? "dark" : "light"} style={styles.inputWrapper}>
              <TextInput
                style={[styles.input, { color: colors.textPrimary }]}
                placeholder="9-digit number"
                placeholderTextColor="rgba(255,255,255,0.2)"
                keyboardType="numeric"
                maxLength={9}
                value={formData.routing_number}
                onChangeText={(text) => setFormData({...formData, routing_number: text})}
              />
            </BlurView>

            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>ACCOUNT NUMBER</Text>
            <BlurView intensity={20} tint={isDark ? "dark" : "light"} style={styles.inputWrapper}>
              <TextInput
                style={[styles.input, { color: colors.textPrimary }]}
                placeholder={bankAccount?.last4 ? `**** **** ${bankAccount.last4}` : "Variable length"}
                placeholderTextColor="rgba(255,255,255,0.2)"
                keyboardType="numeric"
                secureTextEntry={true}
                value={formData.account_number}
                onChangeText={(text) => setFormData({...formData, account_number: text})}
              />
            </BlurView>

            <Text style={[styles.inputLabel, { color: colors.textMuted }]}>BANK NAME (OPTIONAL)</Text>
            <BlurView intensity={20} tint={isDark ? "dark" : "light"} style={styles.inputWrapper}>
              <TextInput
                style={[styles.input, { color: colors.textPrimary }]}
                placeholder="e.g. Chase, Wells Fargo"
                placeholderTextColor="rgba(255,255,255,0.2)"
                value={formData.bank_name}
                onChangeText={(text) => setFormData({...formData, bank_name: text})}
              />
            </BlurView>
          </View>

          <View style={styles.securityInfo}>
            <Ionicons name="lock-closed" size={16} color="#34C759" />
            <Text style={styles.securityText}>
              Your data is encrypted using Quantum Neural Security (QNS). Twin World never stores your full account credentials.
            </Text>
          </View>

          <TouchableOpacity 
            style={styles.connectBtn}
            onPress={handleConnect}
            disabled={loading}
          >
            <LinearGradient
              colors={['#00CCFF', '#0099FF']}
              style={styles.connectGradient}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={styles.connectText}>ESTABLISH NEURAL LINK</Text>
                  <Ionicons name="flash" size={18} color="#fff" />
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <Text style={styles.disclaimer}>
            By establishing this link, you agree to our Neural Payout Terms of Service and Financial Integrity Protocol.
          </Text>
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
    marginBottom: 32,
  },
  heroGradient: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#fff',
    marginTop: 16,
    letterSpacing: 2,
  },
  heroSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 4,
    fontWeight: '600',
    textAlign: 'center'
  },
  formContainer: {
    gap: 16,
    marginBottom: 24,
  },
  stripeLinkBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 8,
  },
  stripeLinkGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    gap: 12,
  },
  stripeLinkText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 16,
    opacity: 0.5,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  dividerText: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
    color: 'rgba(255,255,255,0.6)',
  },
  linkedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  linkedText: {
    color: '#34C759',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginLeft: 4,
  },
  inputWrapper: {
    height: 60,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  input: {
    fontSize: 16,
    fontWeight: '600',
  },
  securityInfo: {
    flexDirection: 'row',
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    padding: 16,
    borderRadius: 16,
    gap: 12,
    alignItems: 'flex-start',
    marginBottom: 32,
  },
  securityText: {
    flex: 1,
    color: '#34C759',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },
  connectBtn: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  connectGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 12,
  },
  connectText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  disclaimer: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 24,
    lineHeight: 16,
  }
});

export default ConnectBankScreen;
