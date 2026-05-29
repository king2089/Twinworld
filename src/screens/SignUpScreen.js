import i18n from '../i18n';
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
  Dimensions,
  StatusBar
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
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import * as Haptics from 'expo-haptics';
import { supabase } from '../utils/supabase';
import { Modal } from 'react-native';

const { width } = Dimensions.get('window');

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
const YEARS = Array.from({ length: 80 }, (_, i) => String(2020 - i)); // 1940 to 2020

const NeuralDatePickerModal = ({ visible, onClose, value, onSelect }) => {
  const parts = value ? value.split('-') : [];
  const initialYear = parts[0] || '2000';
  const initialMonth = parts[1] ? MONTHS[parseInt(parts[1], 10) - 1] : 'JAN';
  const initialDay = parts[2] || '01';

  const [selectedYear, setSelectedYear] = useState(initialYear);
  const [selectedMonth, setSelectedMonth] = useState(initialMonth);
  const [selectedDay, setSelectedDay] = useState(initialDay);

  const monthRef = useRef(null);
  const dayRef = useRef(null);
  const yearRef = useRef(null);

  useEffect(() => {
    if (value) {
      const p = value.split('-');
      if (p.length === 3) {
        setSelectedYear(p[0]);
        setSelectedMonth(MONTHS[parseInt(p[1], 10) - 1] || 'JAN');
        setSelectedDay(p[2]);
      }
    }
  }, [value]);

  useEffect(() => {
    if (visible) {
      setTimeout(() => {
        const mIdx = MONTHS.indexOf(selectedMonth);
        const dIdx = DAYS.indexOf(selectedDay);
        const yIdx = YEARS.indexOf(selectedYear);

        if (mIdx >= 0) monthRef.current?.scrollTo({ y: mIdx * 40, animated: false });
        if (dIdx >= 0) dayRef.current?.scrollTo({ y: dIdx * 40, animated: false });
        if (yIdx >= 0) yearRef.current?.scrollTo({ y: yIdx * 40, animated: false });
      }, 100);
    }
  }, [visible]);

  const handleConfirm = () => {
    const monthIndex = MONTHS.indexOf(selectedMonth) + 1;
    const formattedMonth = String(monthIndex).padStart(2, '0');
    const formattedDay = String(selectedDay).padStart(2, '0');
    const formattedDate = `${selectedYear}-${formattedMonth}-${formattedDay}`;
    onSelect(formattedDate);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={pickerStyles.modalContainer}>
        <BlurView intensity={25} tint="dark" style={StyleSheet.absoluteFill}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} />
        </BlurView>
        
        <View style={pickerStyles.sheetContainer}>
          <LinearGradient colors={['rgba(20,20,30,0.95)', 'rgba(5,5,10,0.98)']} style={pickerStyles.sheetGradient} />
          
          <View style={pickerStyles.header}>
            <Text style={pickerStyles.title}>{i18n.t('identity_synchronization')}</Text>
            <Text style={pickerStyles.subtitle}>{i18n.t('select_date_of_birth')}</Text>
          </View>
          
          <View style={pickerStyles.pickerRow}>
            {/* Highlights selected row */}
            <View style={pickerStyles.selectionBar}>
              <LinearGradient colors={['rgba(0, 204, 255, 0.15)', 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
            </View>

            {/* MONTH WHEEL */}
            <View style={pickerStyles.wheelColumn}>
              <Text style={pickerStyles.columnLabel}>{i18n.t('month')}</Text>
              <ScrollView
                ref={monthRef}
                snapToInterval={40}
                decelerationRate="fast"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingVertical: 60 }}
                onMomentumScrollEnd={(e) => {
                  const idx = Math.min(MONTHS.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / 40)));
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedMonth(MONTHS[idx]);
                }}
              >
                {MONTHS.map((m) => (
                  <View key={m} style={pickerStyles.itemContainer}>
                    <Text style={[pickerStyles.itemText, selectedMonth === m && pickerStyles.itemSelectedText]}>{m}</Text>
                  </View>
                ))}
              </ScrollView>
            </View>

            {/* DAY WHEEL */}
            <View style={pickerStyles.wheelColumn}>
              <Text style={pickerStyles.columnLabel}>{i18n.t('day')}</Text>
              <ScrollView
                ref={dayRef}
                snapToInterval={40}
                decelerationRate="fast"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingVertical: 60 }}
                onMomentumScrollEnd={(e) => {
                  const idx = Math.min(DAYS.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / 40)));
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedDay(DAYS[idx]);
                }}
              >
                {DAYS.map((d) => (
                  <View key={d} style={pickerStyles.itemContainer}>
                    <Text style={[pickerStyles.itemText, selectedDay === d && pickerStyles.itemSelectedText]}>{d}</Text>
                  </View>
                ))}
              </ScrollView>
            </View>

            {/* YEAR WHEEL */}
            <View style={pickerStyles.wheelColumn}>
              <Text style={pickerStyles.columnLabel}>{i18n.t('year')}</Text>
              <ScrollView
                ref={yearRef}
                snapToInterval={40}
                decelerationRate="fast"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingVertical: 60 }}
                onMomentumScrollEnd={(e) => {
                  const idx = Math.min(YEARS.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / 40)));
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedYear(YEARS[idx]);
                }}
              >
                {YEARS.map((y) => (
                  <View key={y} style={pickerStyles.itemContainer}>
                    <Text style={[pickerStyles.itemText, selectedYear === y && pickerStyles.itemSelectedText]}>{y}</Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          </View>

          <View style={pickerStyles.footer}>
            <TouchableOpacity style={pickerStyles.cancelBtn} onPress={onClose}>
              <Text style={pickerStyles.cancelBtnText}>{i18n.t('abort')}</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={pickerStyles.confirmBtn} onPress={handleConfirm}>
              <LinearGradient colors={['#00CCFF', '#FF3399']} style={pickerStyles.confirmGradient}>
                <Text style={pickerStyles.confirmBtnText}>{i18n.t('confirm')}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const pickerStyles = StyleSheet.create({
  modalContainer: { flex: 1, justifyContent: 'flex-end' },
  sheetContainer: { height: 350, borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: 'hidden', padding: 20 },
  sheetGradient: { ...StyleSheet.absoluteFillObject, opacity: 0.95 },
  header: { alignItems: 'center', marginBottom: 15 },
  title: { color: 'rgba(255, 255, 255, 0.4)', fontSize: 9, fontWeight: '900', letterSpacing: 2 },
  subtitle: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 1, marginTop: 4 },
  pickerRow: { flexDirection: 'row', height: 160, marginVertical: 10, justifyContent: 'space-between', position: 'relative' },
  selectionBar: { position: 'absolute', top: 60, left: 0, right: 0, height: 40, borderWidth: 1, borderColor: 'rgba(0, 204, 255, 0.25)', borderRadius: 10, pointerEvents: 'none' },
  wheelColumn: { flex: 1, height: '100%', alignItems: 'center' },
  columnLabel: { color: 'rgba(255, 255, 255, 0.3)', fontSize: 9, fontWeight: '900', letterSpacing: 1, marginBottom: 5 },
  itemContainer: { height: 40, justifyContent: 'center', alignItems: 'center', width: '100%' },
  itemText: { color: 'rgba(255, 255, 255, 0.3)', fontSize: 15, fontWeight: '700' },
  itemSelectedText: { color: '#00CCFF', fontSize: 18, fontWeight: '900', textShadowColor: 'rgba(0, 204, 255, 0.5)', textShadowRadius: 8 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', gap: 15, marginTop: 15 },
  cancelBtn: { flex: 1, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)' },
  cancelBtnText: { color: 'rgba(255, 255, 255, 0.5)', fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  confirmBtn: { flex: 1.5, height: 44, borderRadius: 12, overflow: 'hidden' },
  confirmGradient: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  confirmBtnText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 1 }
});

const SignUpScreen = ({ navigation, route }) => {
  const { referralToken } = route.params || {};
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const signUp = useAuthStore(state => state.signUp);
  const setReferralInfo = useAuthStore(state => state.setReferralInfo);
  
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
    if (!username || !email || !dob || !password) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert('Registration Error', 'Please satisfy all identity specifications (Username, Email, Date of Birth, Password).');
      return;
    }

    if (username.length < 3) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert('Identity Tag Too Short', 'Username must consist of at least 3 characters.');
      return;
    }

    const usernameRegex = /^[a-zA-Z0-9_]+$/;
    if (!usernameRegex.test(username)) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert('Malformed Tag', 'Username can only contain alphanumeric characters and underscores.');
      return;
    }

    const dobRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dobRegex.test(dob)) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert('Malformed Date', 'Please specify Date of Birth in YYYY-MM-DD format (e.g. 1998-05-18) for account security.');
      return;
    }

    if (password.length < 6) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert('Security Protocol Too Weak', 'Access key must consist of at least 6 characters.');
      return;
    }

    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      // 1. Verify username uniqueness FIRST to prevent trigger crash
      const { data: existingUser, error: checkError } = await supabase
        .from('profiles')
        .select('id')
        .eq('username', username)
        .maybeSingle();

      if (existingUser) {
        setLoading(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert('Identity Unavailable', `The username "@${username}" is already registered. Please select another.`);
        return;
      }

      // 2. Proceed with auth creation
      const data = await signUp(email, password, username, false, dob);
      
      if (!data.session) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert(
          'Synchronization Pending',
          'Please verify your core identity via email confirmation, then return to synchronize your gateway.',
          [{ text: 'PROCEED', onPress: () => navigation.navigate('Login') }]
        );
      }
    } catch (error) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Synchronization Terminated', error.message);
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
            {/* Elevated Back Button */}
            <TouchableOpacity 
              style={styles.backButton} 
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.goBack();
              }}
              activeOpacity={0.7}
            >
              <BlurView intensity={20} tint="light" style={styles.backBlur}>
                <Ionicons name="chevron-back" size={22} color="#fff" />
              </BlurView>
            </TouchableOpacity>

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
              <Text style={styles.subtitle}>{i18n.t('create_spatial_identity')}</Text>
              
              {referralToken && (
                <View style={styles.referralBadge}>
                  <Ionicons name="sparkles" size={12} color="#00CCFF" />
                  <Text style={styles.referralText}>INVITED BY {referralToken.toUpperCase()}</Text>
                </View>
              )}
            </View>

            <Animated.View style={[styles.formPanel, animatedFormStyle]}>
              <BlurView intensity={12} tint="light" style={styles.glassCard}>
                
                {/* Username Input */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>{i18n.t('username')}</Text>
                  <BlurView intensity={8} tint="light" style={styles.inputBlur}>
                    <Ionicons name="at" size={20} color="#00CCFF" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="your_unique_vibe"
                      placeholderTextColor="rgba(255,255,255,0.25)"
                      value={username}
                      onChangeText={setUsername}
                      autoCapitalize="none"
                    />
                  </BlurView>
                </View>

                {/* Email Address Node */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>{i18n.t('email_address')}</Text>
                  <BlurView intensity={8} tint="light" style={styles.inputBlur}>
                    <Ionicons name="mail-outline" size={20} color="#FF3399" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="email@dimension.com"
                      placeholderTextColor="rgba(255,255,255,0.25)"
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                  </BlurView>
                </View>

                {/* Date of Birth Node */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>{i18n.t('date_of_birth')}</Text>
                  <TouchableOpacity 
                    activeOpacity={0.8}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      setShowDatePicker(true);
                    }}
                  >
                    <BlurView intensity={8} tint="light" style={styles.inputBlur}>
                      <Ionicons name="calendar-outline" size={20} color="#00CCFF" style={styles.inputIcon} />
                      <Text style={[styles.input, { color: dob ? '#fff' : 'rgba(255,255,255,0.25)', paddingVertical: 12, lineHeight: 20 }]}>
                        {dob || 'Select Date of Birth'}
                      </Text>
                    </BlurView>
                  </TouchableOpacity>
                  <NeuralDatePickerModal 
                    visible={showDatePicker} 
                    onClose={() => setShowDatePicker(false)} 
                    value={dob || '2000-01-01'} 
                    onSelect={setDob} 
                  />
                </View>

                {/* Password Access Codes */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>{i18n.t('password')}</Text>
                  <BlurView intensity={8} tint="light" style={styles.inputBlur}>
                    <Ionicons name="key-outline" size={20} color="#fff" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="security_code"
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

                <Text style={styles.termsText}>
                  By synchronizing with the core database, you agree to comply with our <Text style={styles.linkText}>{i18n.t('protocols')}</Text> and <Text style={styles.linkText}>{i18n.t('identity_shield')}</Text>.
                </Text>

                {/* Cybernetic synchronization action button */}
                <TouchableOpacity 
                  style={styles.actionButton} 
                  onPress={handleSignUp}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={['#FF3399', '#00CCFF']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.actionGradient}
                  >
                    {loading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <View style={styles.actionContent}>
                        <Text style={styles.actionButtonText}>{i18n.t('initiate_sync')}</Text>
                        <Ionicons name="planet-outline" size={18} color="#fff" />
                      </View>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

                {/* Navigation connection to login hub */}
                <View style={styles.footer}>
                  <Text style={styles.footerLabel}>{i18n.t('already_synced')}</Text>
                  <TouchableOpacity 
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      navigation.navigate('Login');
                    }}
                  >
                    <Text style={styles.loginLink}>{i18n.t('login_hub')}</Text>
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
    paddingTop: 10,
    paddingBottom: 40,
    justifyContent: 'center',
    flexGrow: 1,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: 10,
  },
  backBlur: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  header: {
    alignItems: 'center',
    marginBottom: 25,
  },
  logoWrapper: {
    width: 100,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  logoAura: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: '#FF3399',
    opacity: 0.15,
    shadowColor: '#00CCFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 24,
  },
  logo: {
    width: 80,
    height: 80,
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
    marginBottom: 18,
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
  termsText: {
    color: 'rgba(255, 255, 255, 0.3)',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 18,
    marginVertical: 12,
    paddingHorizontal: 10,
  },
  linkText: {
    color: '#00CCFF',
    fontWeight: '700',
  },
  actionButton: {
    height: 60,
    borderRadius: 18,
    overflow: 'hidden',
    shadowColor: '#00CCFF',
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
    gap: 8,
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
  loginLink: {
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

export default SignUpScreen;
