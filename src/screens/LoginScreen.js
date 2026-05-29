import i18n from '../i18n';
import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  KeyboardAvoidingView, 
  Platform,
  Alert,
  ActivityIndicator,
  Image,
  Dimensions,
  StatusBar,
  ScrollView
} from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withRepeat, 
  withSequence,
  withSpring
} from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import { useAuthStore } from '../store/useAuthStore';
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import * as Haptics from 'expo-haptics';

const { width, height } = Dimensions.get('window');

const LoginScreen = ({ navigation }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const signIn = useAuthStore(state => state.signIn);
  
  const logoScale = useSharedValue(1);
  const formTranslateY = useSharedValue(30);
  const formOpacity = useSharedValue(0);

  useEffect(() => {
    // Logo Pulse Animation
    logoScale.value = withRepeat(
      withSequence(
        withTiming(1.04, { duration: 2200 }),
        withTiming(1, { duration: 2200 })
      ),
      -1,
      true
    );

    // Form Entrance
    formOpacity.value = withTiming(1, { duration: 900 });
    formTranslateY.value = withSpring(0, { damping: 14, stiffness: 70 });

    // Load credentials
    const loadCredentials = async () => {
      try {
        const savedEmail = await AsyncStorage.getItem('@twin_remember_email');
        const savedPass = await AsyncStorage.getItem('@twin_remember_pass');
        if (savedEmail && savedPass) {
          setEmail(savedEmail);
          setPassword(savedPass);
          setRememberMe(true);
        }
      } catch (e) {
        console.warn('Failed to load remembered credentials', e);
      }
    };
    loadCredentials();
  }, []);

  const animatedLogoStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }]
  }));

  const animatedFormStyle = useAnimatedStyle(() => ({
    opacity: formOpacity.value,
    transform: [{ translateY: formTranslateY.value }]
  }));

  const handleLogin = async () => {
    if (!email || !password) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert('Authentication Error', 'Please specify all security credentials.');
      return;
    }

    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      if (rememberMe) {
        await AsyncStorage.setItem('@twin_remember_email', email);
        await AsyncStorage.setItem('@twin_remember_pass', password);
      } else {
        await AsyncStorage.removeItem('@twin_remember_email');
        await AsyncStorage.removeItem('@twin_remember_pass');
      }

      await signIn(email, password);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Connection Severed', error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient 
        colors={['#000', '#050816', '#000']} 
        style={StyleSheet.absoluteFillObject}
      />

      {/* Cybernetic Ambient Glow Spheres */}
      <View style={[styles.ambientGlow, { top: -100, left: -100, backgroundColor: '#00CCFF', opacity: 0.15 }]} />
      <View style={[styles.ambientGlow, { bottom: -100, right: -100, backgroundColor: '#FF3399', opacity: 0.15 }]} />

      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <ScrollView 
            contentContainerStyle={styles.scrollContent} 
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.header}>
              <View style={styles.logoWrapper}>
                <Animated.View style={[styles.logoAura, animatedLogoStyle]} />
                <Animated.Image 
                  source={require('../assets/twinworld_logo_new.png')} 
                  style={[styles.logo, animatedLogoStyle]} 
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.title}>{i18n.t('twin_world')}</Text>
              <Text style={styles.subtitle}>{i18n.t('authorized_identity_gateway')}</Text>
            </View>

            <Animated.View style={[styles.formPanel, animatedFormStyle]}>
              <BlurView intensity={12} tint="light" style={styles.glassCard}>
                
                {/* Email Address Node */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>{i18n.t('email_address')}</Text>
                  <BlurView intensity={8} tint="light" style={styles.inputBlur}>
                    <Ionicons name="mail-outline" size={20} color="#00CCFF" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="node@dimension.com"
                      placeholderTextColor="rgba(255,255,255,0.25)"
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                  </BlurView>
                </View>

                {/* Password Access Codes */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>{i18n.t('password')}</Text>
                  <BlurView intensity={8} tint="light" style={styles.inputBlur}>
                    <Ionicons name="key-outline" size={20} color="#FF3399" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="security_protocol_code"
                      placeholderTextColor="rgba(255,255,255,0.25)"
                      secureTextEntry={!showPassword}
                      value={password}
                      onChangeText={setPassword}
                      autoCapitalize="none"
                    />
                    <TouchableOpacity 
                      style={styles.eyeButton} 
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setShowPassword(!showPassword);
                      }}
                    >
                      <Ionicons 
                        name={showPassword ? "eye-off-outline" : "eye-outline"} 
                        size={20} 
                        color="rgba(255,255,255,0.4)" 
                      />
                    </TouchableOpacity>
                  </BlurView>
                </View>

                <View style={styles.optionsRow}>
                  <TouchableOpacity 
                    style={styles.rememberAction}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setRememberMe(!rememberMe);
                    }}
                  >
                    <Ionicons 
                      name={rememberMe ? "checkbox" : "square-outline"} 
                      size={18} 
                      color={rememberMe ? "#00CCFF" : "rgba(255,255,255,0.4)"} 
                    />
                    <Text style={styles.rememberText}>Remember Node</Text>
                  </TouchableOpacity>

                  <TouchableOpacity 
                    style={styles.forgotAction}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      navigation.navigate('TwinAI', { initialMessage: "I forgot my password. Can you help me reset it?" });
                    }}
                  >
                    <Text style={styles.forgotText}>{i18n.t('restore_access_key')}</Text>
                  </TouchableOpacity>
                </View>

                {/* Cybernetic synchronization action button */}
                <TouchableOpacity 
                  style={styles.actionButton} 
                  onPress={handleLogin}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={['#00CCFF', '#FF3399']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.actionGradient}
                  >
                    {loading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <View style={styles.actionContent}>
                        <Text style={styles.actionButtonText}>{i18n.t('initiate_sync')}</Text>
                        <Ionicons name="chevron-forward" size={18} color="#fff" />
                      </View>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

                {/* Navigation connection to registration hub */}
                <View style={styles.footer}>
                  <Text style={styles.footerLabel}>{i18n.t('new_identity_node')}</Text>
                  <TouchableOpacity 
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      navigation.navigate('SignUp');
                    }}
                  >
                    <Text style={styles.registerLink}>{i18n.t('register_badge')}</Text>
                  </TouchableOpacity>
                </View>

                {/* Neural core status print */}
                <View style={styles.versionPanel}>
                  <Text style={styles.versionText}>IDENTITY SHIELD V{SOFTWARE_VERSION.version}</Text>
                  <View style={styles.versionStatusDot} />
                </View>

              </BlurView>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  ambientGlow: {
    position: 'absolute',
    width: 350,
    height: 350,
    borderRadius: 175,
    filter: Platform.OS === 'ios' ? 'blur(80px)' : undefined,
  },
  safeArea: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 40,
    justifyContent: 'center',
    flexGrow: 1,
  },
  header: {
    alignItems: 'center',
    marginBottom: 35,
  },
  logoWrapper: {
    width: 110,
    height: 110,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },
  logoAura: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#00CCFF',
    opacity: 0.15,
    shadowColor: '#FF3399',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 24,
  },
  logo: {
    width: 90,
    height: 90,
  },
  title: {
    color: '#fff',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
  },
  subtitle: {
    color: 'rgba(255, 255, 255, 0.45)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 4,
    marginTop: 8,
    textAlign: 'center',
  },
  formPanel: {
    width: '100%',
  },
  glassCard: {
    padding: 24,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.01)',
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 8,
    marginLeft: 4,
  },
  inputBlur: {
    height: 56,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  eyeButton: {
    padding: 8,
  },
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 28,
  },
  rememberAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rememberText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  forgotAction: {
    alignSelf: 'center',
  },
  forgotText: {
    color: '#00CCFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  actionButton: {
    height: 60,
    borderRadius: 18,
    overflow: 'hidden',
    shadowColor: '#FF3399',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  actionGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
  },
  footerLabel: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 13,
    fontWeight: '500',
  },
  registerLink: {
    color: '#FF3399',
    fontSize: 13,
    fontWeight: '800',
  },
  versionPanel: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 30,
    opacity: 0.2,
  },
  versionText: {
    color: '#fff',
    fontSize: 7,
    fontWeight: '900',
    letterSpacing: 2,
  },
  versionStatusDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#00FF99',
  },
});

export default LoginScreen;
