import React, { useState, useEffect, useRef } from 'react';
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
  ScrollView,
  Image,
  Easing,
  StatusBar,
  Dimensions
} from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withRepeat, 
  withSequence,
  withSpring
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import { useAuthStore } from '../store/useAuthStore';

const SignUpScreen = ({ navigation, route }) => {
  const { referralToken } = route.params || {};
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const signUp = useAuthStore(state => state.signUp);
  const setReferralInfo = useAuthStore(state => state.setReferralInfo);
  
  const logoScale = useSharedValue(1);
  const formTranslateY = useSharedValue(20);
  const formOpacity = useSharedValue(0);

  useEffect(() => {
    // Logo Pulse Animation
    logoScale.value = withRepeat(
      withSequence(
        withTiming(1.05, { duration: 2000 }),
        withTiming(1, { duration: 2000 })
      ),
      -1,
      true
    );

    // Form Entrance
    formOpacity.value = withTiming(1, { duration: 800 });
    formTranslateY.value = withSpring(0, { damping: 15 });

    // Handle Referral Token manifestation
    if (referralToken) {
      console.log(`[Neural Link] Referral Token Detected: ${referralToken}`);
      setReferralInfo({ referrerId: referralToken, source: 'dimensional_invite' });
    }
  }, [referralToken]);

  const animatedLogoStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }]
  }));

  const animatedFormStyle = useAnimatedStyle(() => ({
    opacity: formOpacity.value,
    transform: [{ translateY: formTranslateY.value }]
  }));

  const handleSignUp = async () => {
    if (!username || !email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    if (username.length < 3) {
      Alert.alert('Error', 'Username must be at least 3 characters');
      return;
    }

    // Basic username format check (alphanumeric and underscores)
    const usernameRegex = /^[a-zA-Z0-9_]+$/;
    if (!usernameRegex.test(username)) {
      Alert.alert('Error', 'Username can only contain letters, numbers, and underscores');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    try {
      const data = await signUp(email, password, username);
      
      if (!data.session) {
        Alert.alert(
          'Almost there!',
          'Please check your email to confirm your account, then you can sign in and set up your profile.'
        );
        navigation.navigate('Login');
      }
      // If data.session exists, AppNavigator will automatically show Onboarding
    } catch (error) {
      Alert.alert('Sign Up Failed', error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient 
      colors={['#00CCFF', '#FF3399']} 
      style={styles.container}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
    >
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.flex}
        >
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <TouchableOpacity 
              style={styles.backButtonV2} 
              onPress={() => navigation.goBack()}
              activeOpacity={0.7}
            >
              <BlurView intensity={20} tint="light" style={styles.backBlurV2}>
                <Ionicons name="chevron-back" size={24} color="#fff" />
              </BlurView>
            </TouchableOpacity>

            <View style={styles.headerV2}>
              <View style={styles.logoWrapperV2}>
                <Animated.View style={[styles.logoAuraV2, animatedLogoStyle]} />
                <Animated.Image 
                  source={require('../assets/twinworld_logo_new.png')} 
                  style={[styles.logoV2, animatedLogoStyle]} 
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.titleV2}>Twin World Identity</Text>
              <Text style={styles.subtitleV2}>Initiate your presence in the spatial social network</Text>
              {referralToken && (
                <View style={styles.referralBadge}>
                  <Ionicons name="sparkles" size={12} color="#00CCFF" />
                  <Text style={styles.referralText}>INVITED BY {referralToken.toUpperCase()}</Text>
                </View>
              )}
            </View>

            <Animated.View style={[styles.formV2, animatedFormStyle]}>
              {/* Username Input */}
              <View style={styles.inputGroupV2}>
                <Text style={styles.inputLabelV2}>IDENTITY TAG</Text>
                <BlurView intensity={15} tint="light" style={styles.inputBlurV2}>
                  <Ionicons name="at" size={20} color="#00CCFF" style={styles.inputIconV2} />
                  <TextInput
                    style={styles.inputV2}
                    placeholder="unique_tag"
                    placeholderTextColor="rgba(255,255,255,0.3)"
                    value={username}
                    onChangeText={setUsername}
                    autoCapitalize="none"
                  />
                </BlurView>
              </View>

              {/* Email Input */}
              <View style={styles.inputGroupV2}>
                <Text style={styles.inputLabelV2}>COMMUNICATION FREQUENCY</Text>
                <BlurView intensity={15} tint="light" style={styles.inputBlurV2}>
                  <Ionicons name="mail-outline" size={20} color="#FF3399" style={styles.inputIconV2} />
                  <TextInput
                    style={styles.inputV2}
                    placeholder="email@dimension.com"
                    placeholderTextColor="rgba(255,255,255,0.3)"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                </BlurView>
              </View>

              {/* Password Input */}
              <View style={styles.inputGroupV2}>
                <Text style={styles.inputLabelV2}>ACCESS PROTOCOL</Text>
                <BlurView intensity={15} tint="light" style={styles.inputBlurV2}>
                  <Ionicons name="key-outline" size={20} color="#fff" style={styles.inputIconV2} />
                  <TextInput
                    style={styles.inputV2}
                    placeholder="security_code"
                    placeholderTextColor="rgba(255,255,255,0.3)"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                  />
                  <TouchableOpacity 
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.eyeButtonV2}
                  >
                    <Ionicons 
                      name={showPassword ? "eye-off" : "eye"} 
                      size={20} 
                      color="rgba(255,255,255,0.4)" 
                    />
                  </TouchableOpacity>
                </BlurView>
              </View>

              <Text style={styles.termsTextV2}>
                By initiating synchronization, you agree to our <Text style={styles.linkV2}>Protocols</Text> and <Text style={styles.linkV2}>Privacy Shield</Text>.
              </Text>

              <TouchableOpacity 
                style={styles.initiateButtonV2} 
                onPress={handleSignUp}
                disabled={loading}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={['#FF3399', '#00CCFF']}
                  start={{x: 0, y: 0}}
                  end={{x: 1, y: 1}}
                  style={styles.buttonGradientV2}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <Text style={styles.initiateButtonTextV2}>Initiate Synchronization</Text>
                      <Ionicons name="planet-outline" size={20} color="#fff" style={{ marginLeft: 8 }} />
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              <View style={styles.footerV2}>
                <Text style={styles.footerTextV2}>Already synchronized? </Text>
                <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                  <Text style={styles.loginTextV2}>Login Hub</Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 30,
    paddingTop: 20,
    paddingBottom: 40,
  },
  backButtonV2: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    marginBottom: 20,
  },
  backBlurV2: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  headerV2: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logoWrapperV2: {
    width: 120,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  logoAuraV2: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#FF3399',
    opacity: 0.2,
    shadowColor: '#00CCFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 30,
  },
  logoV2: {
    width: 100,
    height: 100,
  },
  titleV2: {
    color: '#fff',
    fontSize: 32,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: -1,
  },
  subtitleV2: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 20,
  },
  referralBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 204, 255, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginTop: 15,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.2)',
  },
  referralText: {
    color: '#00CCFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  formV2: {
    width: '100%',
  },
  inputGroupV2: {
    marginBottom: 24,
  },
  inputLabelV2: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 8,
    marginLeft: 4,
  },
  inputBlurV2: {
    height: 60,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  inputIconV2: {
    marginRight: 15,
  },
  inputV2: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  eyeButtonV2: {
    padding: 10,
  },
  termsTextV2: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    marginVertical: 10,
    paddingHorizontal: 20,
  },
  linkV2: {
    color: '#00CCFF',
    fontWeight: '700',
  },
  initiateButtonV2: {
    height: 64,
    borderRadius: 20,
    overflow: 'hidden',
    marginTop: 20,
    shadowColor: '#FF3399',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 10,
  },
  buttonGradientV2: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  initiateButtonTextV2: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  footerV2: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 30,
    paddingBottom: 20,
  },
  footerTextV2: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 14,
  },
  loginTextV2: {
    color: '#FF3399',
    fontSize: 14,
    fontWeight: '800',
  },
});

export default SignUpScreen;
