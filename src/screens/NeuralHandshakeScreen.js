import i18n from '../i18n';
import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  TextInput, 
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ScrollView,
  Dimensions
} from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withRepeat, 
  withDelay, 
  withSequence,
  Easing,
  interpolate,
  FadeInDown
} from 'react-native-reanimated';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';

const { width, height } = Dimensions.get('window');

const Particle = ({ delay, color }) => {
  const anim = useSharedValue(0);
  const angle = Math.random() * Math.PI * 2;
  const dist = 100 + Math.random() * 200;

  useEffect(() => {
    anim.value = withDelay(delay, withTiming(1, { duration: 1000 }));
  }, [delay]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { translateX: interpolate(anim.value, [0, 1], [0, dist * Math.cos(angle)]) },
        { translateY: interpolate(anim.value, [0, 1], [0, dist * Math.sin(angle)]) },
        { scale: interpolate(anim.value, [0, 1], [1, 0.2]) }
      ],
      opacity: interpolate(anim.value, [0, 0.7, 1], [1, 1, 0])
    };
  });

  return (
    <Animated.View style={[
      styles.particle, 
      { backgroundColor: color },
      animatedStyle
    ]} />
  );
};

const NeuralHandshakeScreen = ({ navigation }) => {
  const { vibe } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const [mode, setMode] = useState('choice'); // 'choice', 'generate', 'enter', 'success'
  const [showParticles, setShowParticles] = useState(false);
  const [inputCode, setInputCode] = useState('');
  const [loading, setLoading] = useState(false);

  // Animation Shared Values
  const leftNodePos = useSharedValue(-200);
  const rightNodePos = useSharedValue(width + 200);
  const pulseAnim = useSharedValue(0);
  const textOpacity = useSharedValue(0);
  const flashOpacity = useSharedValue(0);

  const triggerHandshakeAnimation = () => {
    setMode('success');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    
    // Dimensional Transition Flash
    flashOpacity.value = withSequence(
      withTiming(0.6, { duration: 150 }),
      withTiming(0, { duration: 800 })
    );

    leftNodePos.value = withTiming(width / 2 - 40, { duration: 800, easing: Easing.out(Easing.back(1.5)) });
    rightNodePos.value = withTiming(width / 2 - 40, { duration: 800, easing: Easing.out(Easing.back(1.5)) });
    
    setTimeout(() => {
      pulseAnim.value = withTiming(1, { duration: 600 });
      textOpacity.value = withTiming(1, { duration: 400 });
      setShowParticles(true);
      setTimeout(() => navigation.goBack(), 3500);
    }, 800);
  };

  const handleHandshake = async () => {
    if (inputCode.length !== 6) return;
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      triggerHandshakeAnimation();
    }, 1000);
  };

  const leftNodeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: leftNodePos.value }] }));
  const rightNodeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: rightNodePos.value }] }));
  const rippleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pulseAnim.value, [0, 1], [0, 8]) }],
    opacity: interpolate(pulseAnim.value, [0, 0.5, 1], [0, 0.5, 0])
  }));
  const textStyle = useAnimatedStyle(() => ({ opacity: textOpacity.value }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: flashOpacity.value }));

  const SuccessView = () => (
    <View style={styles.successContainer}>
      <Animated.View style={[styles.ripple, rippleStyle]} />
      
      <View style={styles.nodesContainer}>
        {showParticles && [...Array(16)].map((_, i) => (
          <Particle key={i} delay={i * 30} color={i % 2 === 0 ? '#FF3399' : '#00CCFF'} />
        ))}
        <Animated.View style={[styles.node, { backgroundColor: '#FF3399' }, leftNodeStyle]} />
        <Animated.View style={[styles.node, { backgroundColor: '#00CCFF' }, rightNodeStyle]} />
      </View>

      <Animated.View style={[{ alignItems: 'center', marginTop: 100 }, textStyle]}>
        <Text style={styles.successTitle}>{i18n.t('synchronization_complete')}</Text>
        <Text style={styles.successAmount}>{i18n.t('500_twinworld')}</Text>
      </Animated.View>
    </View>
  );

  const ChoiceView = () => (
    <Animated.View entering={FadeInDown} style={styles.choiceContainer}>
       <TouchableOpacity style={styles.choiceCard} onPress={() => {
         Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
         setMode('generate');
       }}>
          <LinearGradient colors={['#FF3399', '#7B2FFF']} style={styles.choiceGradient}>
             <MaterialCommunityIcons name="qrcode" size={40} color="#fff" />
             <Text style={styles.choiceLabel}>{i18n.t('generate_code')}</Text>
             <Text style={styles.choiceSub}>{i18n.t('receive_a_handshake')}</Text>
          </LinearGradient>
       </TouchableOpacity>

       <TouchableOpacity style={styles.choiceCard} onPress={() => {
         Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
         setMode('enter');
       }}>
          <LinearGradient colors={['#00CCFF', '#7B2FFF']} style={styles.choiceGradient}>
             <MaterialCommunityIcons name="keypad" size={40} color="#fff" />
             <Text style={styles.choiceLabel}>{i18n.t('enter_code')}</Text>
             <Text style={styles.choiceSub}>{i18n.t('initiate_synchronization')}</Text>
          </LinearGradient>
       </TouchableOpacity>
    </Animated.View>
  );

  const GenerateView = () => (
    <Animated.View entering={FadeInDown} style={styles.generateContainer}>
       <BlurView intensity={30} tint="dark" style={styles.codePill}>
          <Text style={styles.codeText}>{i18n.t('829_441')}</Text>
       </BlurView>
       <Text style={styles.timerText}>{i18n.t('expires_in_04_59')}</Text>
       <ActivityIndicator size="small" color="#FF3399" style={{ marginTop: 20 }} />
       <Text style={styles.waitingText}>{i18n.t('waiting_for_synchronization')}</Text>
    </Animated.View>
  );

  const EnterView = () => (
    <Animated.View entering={FadeInDown} style={styles.enterContainer}>
       <TextInput
          style={styles.input}
          placeholder="ENTER 6-DIGIT CODE"
          placeholderTextColor="rgba(255,255,255,0.2)"
          keyboardType="numeric"
          maxLength={6}
          value={inputCode}
          onChangeText={setInputCode}
          autoFocus
       />
       <TouchableOpacity 
         style={[styles.syncBtn, inputCode.length === 6 ? styles.syncBtnActive : {}]} 
         onPress={handleHandshake}
         disabled={inputCode.length !== 6 || loading}
       >
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.syncBtnText}>{i18n.t('initiate_sync')}</Text>}
       </TouchableOpacity>
    </Animated.View>
  );
  
  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      <LinearGradient colors={['#0a0a0a', '#000']} style={StyleSheet.absoluteFill} />
      
      {mode !== 'success' && (
        <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>NEURAL <Text style={{ color: vibe.primary }}>{i18n.t('handshake')}</Text></Text>
          <View style={{ width: 40 }} />
        </View>
      )}

      <View style={styles.mainContent}>
        {mode === 'choice' && <ChoiceView />}
        {mode === 'generate' && <GenerateView />}
        {mode === 'enter' && <EnterView />}
        {mode === 'success' && <SuccessView />}
      </View>

      <Animated.View style={[styles.dimensionalFlash, flashStyle]} pointerEvents="none" />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 3 },
  mainContent: { flex: 1, justifyContent: 'center', padding: 24 },
  choiceContainer: { gap: 20 },
  choiceCard: { height: 180, borderRadius: 32, overflow: 'hidden' },
  choiceGradient: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  choiceLabel: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 2, marginTop: 15 },
  choiceSub: { color: 'rgba(255,255,255,0.6)', fontSize: 12, marginTop: 5 },
  generateContainer: { alignItems: 'center' },
  codePill: { paddingHorizontal: 40, paddingVertical: 20, borderRadius: 40, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  codeText: { color: '#fff', fontSize: 48, fontWeight: '900', letterSpacing: 10 },
  timerText: { color: '#FF3399', fontSize: 12, fontWeight: 'bold', marginTop: 20, letterSpacing: 2 },
  waitingText: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', marginTop: 10, letterSpacing: 1 },
  enterContainer: { alignItems: 'center' },
  input: { width: '100%', height: 80, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 24, textAlign: 'center', fontSize: 32, color: '#fff', fontWeight: '900', letterSpacing: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  syncBtn: { width: '100%', height: 60, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 30, justifyContent: 'center', alignItems: 'center', marginTop: 20 },
  syncBtnActive: { backgroundColor: '#34C759' },
  syncBtnText: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  successContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  ripple: { position: 'absolute', width: 100, height: 100, borderRadius: 50, borderWidth: 2, borderColor: '#fff' },
  nodesContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', width: '100%', height: 100 },
  node: { width: 80, height: 80, borderRadius: 40, position: 'absolute', shadowColor: '#fff', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 1, shadowRadius: 20 },
  particle: { width: 6, height: 6, borderRadius: 3, position: 'absolute' },
  successTitle: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 4 },
  successAmount: { color: '#34C759', fontSize: 24, fontWeight: '900', marginTop: 10 },
  dimensionalFlash: { ...StyleSheet.absoluteFillObject, backgroundColor: '#fff', zIndex: 1000 }
});

export default NeuralHandshakeScreen;
