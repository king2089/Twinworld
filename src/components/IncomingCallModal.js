import i18n from '../i18n';
import React, { useEffect, useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Image,
  Dimensions,
  Platform
} from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withRepeat, 
  withTiming,
  Easing,
  interpolate,
  withSequence
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallStore } from '../store/useCallStore';
import { useAuthStore } from '../store/useAuthStore';
import * as Haptics from 'expo-haptics';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const IncomingCallModal = () => {
  const { incomingCall, clearCall, declineCall, acceptCall } = useCallStore();
  const { user } = useAuthStore();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  
  const slideY = useSharedValue(-200);
  const pulse = useSharedValue(1);
  const opacity = useSharedValue(0);
  const auraScale = useSharedValue(1);

  useEffect(() => {
    let hapticInterval;

    if (incomingCall) {
      // Manifestation sequence
      slideY.value = withSpring(insets.top + 10, { damping: 15, stiffness: 100 });
      opacity.value = withTiming(1, { duration: 500 });
      
      hapticInterval = setInterval(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }, 1500);

      pulse.value = withRepeat(
        withTiming(1.05, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      );
      
      auraScale.value = withRepeat(
        withTiming(1.4, { duration: 2000, easing: Easing.out(Easing.quad) }),
        -1,
        false
      );
    } else {
      slideY.value = withTiming(-200, { duration: 400, easing: Easing.in(Easing.quad) });
      opacity.value = withTiming(0, { duration: 300 });
      pulse.value = withTiming(1);
    }

    return () => {
      if (hapticInterval) clearInterval(hapticInterval);
    };
  }, [incomingCall, insets.top]);

  const animatedContainerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: slideY.value }],
    opacity: opacity.value,
  }));

  const animatedAvatarStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }]
  }));

  const auraStyle = useAnimatedStyle(() => ({
    transform: [{ scale: auraScale.value }],
    opacity: interpolate(auraScale.value, [1, 1.4], [0.6, 0])
  }));

  if (!incomingCall) return null;

  const handleAccept = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const callData = { ...incomingCall };
    const isAudio = callData.call_type === 'audio';
    
    // Smooth exit before navigation
    slideY.value = withTiming(-200, { duration: 300 });
    opacity.value = withTiming(0, { duration: 200 });
    
    setTimeout(async () => {
      await acceptCall(user, callData.sender_id, callData.call_type);
      clearCall();
      navigation.navigate('VideoCall', {
        otherUser: {
          id: callData.sender_id,
          username: callData.caller_name,
          avatar: callData.caller_avatar,
        },
        channelName: callData.channel_name,
        mode: isAudio ? 'audio' : 'video',
        signalingComplete: true,
      });
    }, 300);
  };

  const handleDecline = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    declineCall(user, incomingCall.sender_id, incomingCall.call_type);
    clearCall();
  };

  return (
    <Animated.View style={[styles.container, animatedContainerStyle]}>
      <BlurView intensity={Platform.OS === 'ios' ? 80 : 100} tint="dark" style={styles.blur}>
        <LinearGradient
          colors={['rgba(0,204,255,0.1)', 'transparent']}
          style={styles.absoluteFill}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
        
        <View style={styles.content}>
          <View style={styles.avatarWrapper}>
            <Animated.View style={[styles.aura, auraStyle]} />
            <Animated.View style={[styles.avatarGlow, animatedAvatarStyle]}>
              <Image 
                source={{ uri: incomingCall.caller_avatar || 'https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/public/assets/default-avatar.png' }} 
                style={styles.avatar} 
              />
            </Animated.View>
          </View>
          
          <View style={styles.info}>
            <View style={styles.badge}>
              <View style={styles.liveDot} />
              <Text style={styles.badgeText}>{i18n.t('neural_link')}</Text>
            </View>
            <Text style={styles.name} numberOfLines={1}>@{incomingCall.caller_name}</Text>
            <Text style={styles.status}>
              {incomingCall.call_type === 'audio' ? 'Voice call' : i18n.t('is_calling')}
            </Text>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity onPress={handleDecline} style={[styles.btn, styles.declineBtn]} activeOpacity={0.7}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
            
            <TouchableOpacity onPress={handleAccept} style={[styles.btn, styles.acceptBtn]} activeOpacity={0.7}>
              <LinearGradient
                colors={['#00CCFF', '#0066FF']}
                style={StyleSheet.absoluteFill}
              />
              <Ionicons
                name={incomingCall.call_type === 'audio' ? 'call' : 'videocam'}
                size={24}
                color="#fff"
              />
            </TouchableOpacity>
          </View>
        </View>
      </BlurView>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  absoluteFill: {
    ...StyleSheet.absoluteFillObject
  },
  container: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 10000,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.5,
        shadowRadius: 20,
      },
      android: {
        elevation: 20,
      }
    })
  },
  blur: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(0,204,255,0.3)',
    padding: 12,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 64,
    height: 64,
  },
  aura: {
    position: 'absolute',
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: '#00CCFF',
  },
  avatarGlow: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: '#00CCFF',
    backgroundColor: '#05050F',
    overflow: 'hidden',
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  info: {
    flex: 1,
    marginLeft: 14,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#00CCFF',
    marginRight: 6,
  },
  badgeText: {
    color: '#00CCFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  name: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    fontFamily: Platform.OS === 'ios' ? 'System' : 'sans-serif-condensed',
  },
  status: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
    marginTop: -2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  btn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
    overflow: 'hidden',
  },
  declineBtn: {
    backgroundColor: 'rgba(255, 59, 48, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 59, 48, 0.5)',
  },
  acceptBtn: {
    backgroundColor: '#00CCFF',
  },
});

export default IncomingCallModal;
