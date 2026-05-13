import React, { useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Animated, 
  Dimensions,
  Image
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../hooks/useTheme';

const { width, height } = Dimensions.get('window');

const ReferralGateScreen = ({ route, navigation }) => {
  const { token } = route.params || {};
  const { vibe } = useTheme();
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, friction: 8, tension: 40, useNativeDriver: true }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.1, duration: 2000, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
        ])
      ).start()
    ]).start();
  }, []);

  const handleJoin = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    navigation.navigate('SignUp', { referralToken: token });
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#050816', '#000']} style={StyleSheet.absoluteFill} />
      
      <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
        <View style={styles.logoContainer}>
          <Animated.View style={[styles.glow, { backgroundColor: vibe.primary, transform: [{ scale: pulseAnim }] }]} />
          <MaterialCommunityIcons name="molecule" size={80} color="#fff" />
        </View>

        <Text style={styles.title}>DIMENSIONAL INVITATION</Text>
        <BlurView intensity={30} tint="dark" style={styles.inviteCard}>
          <Text style={styles.inviteText}>
            A neural node has manifested an invitation for you. 
            Join the Twin World to claim your dimensional identity.
          </Text>
          <View style={styles.tokenBadge}>
            <Text style={styles.tokenText}>REFERRAL TOKEN: {token?.toUpperCase() || 'MASTER'}</Text>
          </View>
        </BlurView>

        <TouchableOpacity style={styles.joinBtn} onPress={handleJoin}>
          <LinearGradient
            colors={[vibe.primary, vibe.secondary || '#FF3399']}
            style={styles.joinGradient}
          >
            <Text style={styles.joinBtnText}>ENTER THE GRID</Text>
            <Ionicons name="arrow-forward" size={20} color="#000" />
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity style={styles.skipBtn} onPress={() => navigation.navigate('Login')}>
          <Text style={styles.skipText}>ALREADY MANIFESTED? SIGN IN</Text>
        </TouchableOpacity>
      </Animated.View>
      
      <View style={styles.footer}>
         <Text style={styles.footerText}>SENTINEL PROTECTION ACTIVE • v2.8.4</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  logoContainer: { width: 120, height: 120, justifyContent: 'center', alignItems: 'center', marginBottom: 40 },
  glow: { position: 'absolute', width: 100, height: 100, borderRadius: 50, opacity: 0.4, filter: 'blur(30px)' },
  title: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 6, marginBottom: 30 },
  inviteCard: { width: '100%', padding: 30, borderRadius: 32, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  inviteText: { color: 'rgba(255,255,255,0.7)', fontSize: 16, textAlign: 'center', lineHeight: 26, fontWeight: '600' },
  tokenBadge: { marginTop: 20, backgroundColor: 'rgba(255,255,255,0.05)', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 12, alignSelf: 'center' },
  tokenText: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  joinBtn: { marginTop: 50, width: '100%', height: 60, borderRadius: 30, overflow: 'hidden' },
  joinGradient: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  joinBtnText: { color: '#000', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  skipBtn: { marginTop: 20 },
  skipText: { color: 'rgba(255,255,255,0.3)', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  footer: { position: 'absolute', bottom: 40, width: '100%', alignItems: 'center' },
  footerText: { color: 'rgba(255,255,255,0.15)', fontSize: 9, fontWeight: '900', letterSpacing: 2 }
});

export default ReferralGateScreen;
