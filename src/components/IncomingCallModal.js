import React, { useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Animated, 
  Image 
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useCallStore } from '../store/useCallStore';
import { useAuthStore } from '../store/useAuthStore';
import * as Haptics from 'expo-haptics';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useAudioPlayer } from 'expo-audio';

const IncomingCallModal = () => {
  const { incomingCall, clearCall, declineCall } = useCallStore();
  const { user } = useAuthStore();
  const navigation = useNavigation();
  const slideAnim = useRef(new Animated.Value(-300)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  
  const ringtone = useAudioPlayer(require('../../assets/soundreality-telephone-ring-129620.mp3'));

  useEffect(() => {
    // Feature 5: Startup Silence Guard
    // Prevents the "telephone sound" from manifesting during cold boots.
    try {
      if (ringtone) {
        ringtone.pause();
      }
    } catch (err) {
      console.warn('[Call] Audio Guard bypassed: Native object not ready.');
    }
  }, [ringtone]);

  useEffect(() => {
    if (incomingCall) {
      // Slide in
      Animated.spring(slideAnim, {
        toValue: 40,
        useNativeDriver: true,
        friction: 8
      }).start();

      // Neural Sync: Ringing manifestation
      try {
        if (ringtone) {
          ringtone.loop = true;
          ringtone.play();
        }
      } catch (err) {
        console.warn('[Call] Ringtone play bypassed.');
      }

      // Start ringing haptics
      const hapticInterval = setInterval(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      }, 1000);

      // Pulse animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.1, duration: 1000, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true })
        ])
      ).start();

      return () => {
        clearInterval(hapticInterval);
        try {
          if (ringtone) ringtone.pause();
        } catch (err) {}
      };
    } else {
      // Slide out
      Animated.timing(slideAnim, {
        toValue: -300,
        duration: 300,
        useNativeDriver: true
      }).start();
      
      // Feature 5: Explicit Startup Silence
      try {
        if (ringtone) ringtone.pause();
      } catch (err) {}
    }
  }, [incomingCall, ringtone]);

  if (!incomingCall) return null;

  const handleAccept = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const callData = { ...incomingCall };
    clearCall();
    navigation.navigate('VideoCall', { 
      otherUser: {
        id: callData.sender_id,
        username: callData.caller_name,
        avatar: callData.caller_avatar
      },
      channelName: callData.channel_name
    });
  };

  const handleDecline = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    declineCall(user, incomingCall.sender_id);
    clearCall();
  };

  return (
    <Animated.View style={[
      styles.container, 
      { transform: [{ translateY: slideAnim }] }
    ]}>
      <BlurView intensity={95} tint="dark" style={styles.blur}>
        <View style={styles.content}>
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <Image source={{ uri: incomingCall.caller_avatar }} style={styles.avatar} />
          </Animated.View>
          
          <View style={styles.info}>
            <Text style={styles.title}>Incoming Call</Text>
            <Text style={styles.name}>{incomingCall.caller_name}</Text>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity onPress={handleDecline} style={[styles.btn, styles.declineBtn]}>
              <Ionicons name="close" size={28} color="#fff" />
            </TouchableOpacity>
            
            <TouchableOpacity onPress={handleAccept} style={[styles.btn, styles.acceptBtn]}>
              <LinearGradient
                colors={['#34C759', '#248A3D']}
                style={StyleSheet.absoluteFill}
              />
              <Ionicons name="videocam" size={28} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </BlurView>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 20,
    right: 20,
    zIndex: 9999,
  },
  blur: {
    borderRadius: 30,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    padding: 15,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: '#FF3399',
  },
  info: {
    flex: 1,
    marginLeft: 15,
  },
  title: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  name: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  btn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
    overflow: 'hidden',
  },
  declineBtn: {
    backgroundColor: '#FF3B30',
  },
  acceptBtn: {
    backgroundColor: '#34C759',
  },
});

export default IncomingCallModal;
