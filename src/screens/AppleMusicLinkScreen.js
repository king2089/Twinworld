import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Easing, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as Device from 'expo-device';
import { appleMusicService } from '../services/appleMusicService';
import { useAuthStore } from '../store/useAuthStore';

const AppleMusicLinkScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const profile = useAuthStore(state => state?.profile);
  const updateProfile = useAuthStore(state => state?.updateProfile);
  const [isLinking, setIsLinking] = useState(false);
  
  const pulseAnim = React.useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.05,
          duration: 2500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 2500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const handleLink = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsLinking(true);

    if (!Device.isDevice) {
      Alert.alert(
        "NEURAL SIMULATION",
        "Apple Music Kit requires a physical device for secure handshake. Simulation successful for UI parity.",
        [{ text: "PROCEED", onPress: () => completeHandshake("SIM_TOKEN") }]
      );
      return;
    }

    try {
      // In a real implementation, this would call a native module for SKCloudServiceController
      // For now, we simulate the handshake
      console.log('--- Apple Music Handshake Initiated ---');
      setTimeout(() => {
        completeHandshake("placeholder_apple_user_token");
      }, 2000);
    } catch (err) {
      console.error('Apple Music Handshake Failed:', err);
      setIsLinking(false);
    }
  };

  const completeHandshake = async (userToken) => {
    try {
      if (profile) {
        await updateProfile({
          ...profile,
          apple_music_connected: true,
          apple_music_user_token: userToken,
          neural_sync_level: Math.min(100, (profile.neural_sync_level || 0) + 15),
        });
      }
      
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setIsLinking(false);
      navigation.goBack();
    } catch (err) {
      console.error('Registry Update Failed:', err);
      setIsLinking(false);
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#FF2D55', '#121212', '#000']}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />

      <SafeAreaView style={styles.safeArea}>
        <TouchableOpacity 
          style={styles.closeButton} 
          onPress={() => navigation.goBack()}
        >
          <BlurView intensity={20} tint="dark" style={styles.closeBlur}>
            <Ionicons name="close" size={24} color="#fff" />
          </BlurView>
        </TouchableOpacity>

        <View style={styles.content}>
          <Animated.View style={[styles.iconContainer, { transform: [{ scale: pulseAnim }] }]}>
            <View style={styles.glow} />
            <MaterialCommunityIcons name="apple" size={100} color="#fff" />
          </Animated.View>

          <Text style={styles.title}>APPLE MUSIC SYNC</Text>
          <Text style={styles.subtitle}>
            Synchronize your digital twin with the global Apple Music catalog and your personal library.
          </Text>

          <BlurView intensity={30} tint="dark" style={styles.featuresPill}>
            <View style={styles.featureRow}>
              <Ionicons name="musical-notes" size={20} color="#FF2D55" />
              <Text style={styles.featureText}>Full MusicKit Integration</Text>
            </View>
            <View style={styles.featureRow}>
              <Ionicons name="library" size={20} color="#FF2D55" />
              <Text style={styles.featureText}>Personal Library Access</Text>
            </View>
            <View style={styles.featureRow}>
              <Ionicons name="pulse" size={20} color="#FF2D55" />
              <Text style={styles.featureText}>Neural Vibe Calibration</Text>
            </View>
          </BlurView>

          <TouchableOpacity 
            style={styles.linkButton} 
            onPress={handleLink}
            disabled={isLinking}
          >
            <LinearGradient
              colors={['#FF2D55', '#D1002C']}
              style={styles.buttonGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              {isLinking ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="apple" size={24} color="#fff" style={{ marginRight: 10 }} />
                  <Text style={styles.buttonText}>CONNECT APPLE MUSIC</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <Text style={styles.disclaimer}>
            Twin World uses MusicKit to analyze your vibe and enhance your neural experience.
          </Text>
        </View>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  safeArea: { flex: 1 },
  closeButton: { position: 'absolute', top: 50, right: 20, zIndex: 10 },
  closeBlur: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 30 },
  iconContainer: { marginBottom: 40, justifyContent: 'center', alignItems: 'center' },
  glow: { position: 'absolute', width: 140, height: 140, borderRadius: 70, backgroundColor: '#FF2D55', opacity: 0.2, shadowColor: '#FF2D55', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 1, shadowRadius: 40 },
  title: { color: '#fff', fontSize: 24, fontWeight: '900', letterSpacing: 4, marginBottom: 15, textAlign: 'center' },
  subtitle: { color: 'rgba(255,255,255,0.6)', fontSize: 16, textAlign: 'center', lineHeight: 24, marginBottom: 40 },
  featuresPill: { width: '100%', padding: 20, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', marginBottom: 50, overflow: 'hidden' },
  featureRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15, gap: 12 },
  featureText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  linkButton: { width: '100%', height: 60, borderRadius: 30, overflow: 'hidden', marginBottom: 20 },
  buttonGradient: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  disclaimer: { color: 'rgba(255,255,255,0.3)', fontSize: 12, textAlign: 'center', paddingHorizontal: 20 }
});

export default AppleMusicLinkScreen;
