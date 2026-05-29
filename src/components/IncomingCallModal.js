import i18n from '../i18n';
import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Platform,
  Dimensions,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withRepeat,
  withTiming,
  Easing,
  interpolate,
  FadeIn,
  FadeOut,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useCallStore } from '../store/useCallStore';
import { normalizeAgoraChannelName, peerUserForVideoCall } from '../utils/callChannel';
import { ensureCallPermissions } from '../utils/peerCallFlow';
import { useAuthStore } from '../store/useAuthStore';
import * as Haptics from 'expo-haptics';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COMMS_V2, COMMS_UI_VERSION } from '../config/communicationsUiV2';

const { height: SCREEN_H } = Dimensions.get('window');

const IncomingCallModal = () => {
  const { incomingCall, clearCall, declineCall, acceptCall } = useCallStore();
  const { user } = useAuthStore();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const sheetY = useSharedValue(SCREEN_H);
  const pulse = useSharedValue(1);
  const ringScale = useSharedValue(1);

  useEffect(() => {
    let hapticInterval;

    if (incomingCall) {
      sheetY.value = withSpring(0, { damping: 22, stiffness: 180 });
      hapticInterval = setInterval(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }, 1800);
      pulse.value = withRepeat(
        withTiming(1.04, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      );
      ringScale.value = withRepeat(
        withTiming(1.35, { duration: 1600, easing: Easing.out(Easing.quad) }),
        -1,
        false
      );
    } else {
      sheetY.value = withTiming(SCREEN_H, { duration: 320 });
      pulse.value = withTiming(1);
    }

    return () => {
      if (hapticInterval) clearInterval(hapticInterval);
    };
  }, [incomingCall, insets.bottom]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetY.value }],
  }));

  const avatarStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ringScale.value }],
    opacity: interpolate(ringScale.value, [1, 1.35], [0.55, 0]),
  }));

  if (!incomingCall) return null;

  const isAudio = incomingCall.call_type === 'audio';
  const avatarUri =
    incomingCall.caller_avatar ||
    'https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/public/assets/default-avatar.png';

  const handleAccept = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const callData = { ...incomingCall };
    sheetY.value = withTiming(SCREEN_H, { duration: 280 });

    setTimeout(async () => {
      const permitted = await ensureCallPermissions(callData.call_type);
      if (!permitted) return;
      await acceptCall(user, callData.sender_id, callData.call_type);
      clearCall();
      useCallStore.getState().setPeerCallActive(true);
      navigation.navigate('VideoCall', {
        otherUser: peerUserForVideoCall({
          id: callData.sender_id,
          username: callData.caller_name,
          avatar: callData.caller_avatar,
        }),
        channelName: normalizeAgoraChannelName(callData.channel_name),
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
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(200)}
      style={styles.overlay}
      pointerEvents="box-none"
    >
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={handleDecline} />
      <Animated.View style={[styles.sheet, sheetStyle, { paddingBottom: insets.bottom + 16 }]}>
        <BlurView intensity={Platform.OS === 'ios' ? 90 : 100} tint="dark" style={styles.sheetBlur}>
          <LinearGradient
            colors={['rgba(0,212,255,0.12)', 'transparent', 'rgba(255,61,154,0.08)']}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.handle} />
          <View style={styles.versionRow}>
            <Text style={styles.versionText}>Incoming · v{COMMS_UI_VERSION}</Text>
          </View>

          <View style={styles.avatarBlock}>
            <Animated.View style={[styles.ring, ringStyle]} />
            <Animated.View style={[styles.avatarWrap, avatarStyle]}>
              <LinearGradient colors={COMMS_V2.gradient} style={styles.avatarRing}>
                <Image source={{ uri: avatarUri }} style={styles.avatar} />
              </LinearGradient>
            </Animated.View>
          </View>

          <Text style={styles.name} numberOfLines={1}>
            @{incomingCall.caller_name}
          </Text>
          <Text style={styles.subtitle}>
            {isAudio ? 'Voice call' : 'Video call'}
          </Text>

          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.declineCol}
              onPress={handleDecline}
              activeOpacity={0.85}
            >
              <View style={styles.declineCircle}>
                <Ionicons name="close" size={28} color="#fff" />
              </View>
              <Text style={styles.actionLabel}>Decline</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.acceptCol}
              onPress={handleAccept}
              activeOpacity={0.85}
            >
              <LinearGradient colors={COMMS_V2.gradient} style={styles.acceptCircle}>
                <Ionicons name={isAudio ? 'call' : 'videocam'} size={28} color="#fff" />
              </LinearGradient>
              <Text style={[styles.actionLabel, styles.acceptLabel]}>Accept</Text>
            </TouchableOpacity>
          </View>
        </BlurView>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10000,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    marginHorizontal: 10,
    borderRadius: COMMS_V2.radiusLg,
    overflow: 'hidden',
    maxHeight: SCREEN_H * 0.52,
  },
  sheetBlur: {
    paddingTop: 10,
    paddingHorizontal: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COMMS_V2.glassBorder,
    borderRadius: COMMS_V2.radiusLg,
    overflow: 'hidden',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.25)',
    marginBottom: 12,
  },
  versionRow: { marginBottom: 8 },
  versionText: {
    color: COMMS_V2.pink,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  avatarBlock: {
    width: 120,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  ring: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 2,
    borderColor: COMMS_V2.pink,
  },
  avatarWrap: { zIndex: 2 },
  avatarRing: {
    padding: 3,
    borderRadius: 56,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#111',
  },
  name: {
    color: COMMS_V2.textPrimary,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subtitle: {
    color: COMMS_V2.textSecondary,
    fontSize: 15,
    fontWeight: '500',
    marginTop: 4,
    marginBottom: 28,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 48,
    width: '100%',
    paddingBottom: 8,
  },
  declineCol: { alignItems: 'center' },
  acceptCol: { alignItems: 'center' },
  declineCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(255,69,58,0.22)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,69,58,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  acceptCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  actionLabel: {
    color: COMMS_V2.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  acceptLabel: { color: COMMS_V2.pink },
});

export default IncomingCallModal;
