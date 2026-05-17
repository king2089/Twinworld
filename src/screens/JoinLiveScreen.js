import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Dimensions,
  Platform,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { supabase } from '../utils/supabase';
import io from 'socket.io-client';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  interpolate,
  Easing,
} from 'react-native-reanimated';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function JoinLiveScreen({ route, navigation }) {
  const { liveRoomId, userId } = route.params;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [liveData, setLiveData] = useState(null);

  // Animated values for visual calibration effects
  const auraScale = useSharedValue(1);
  const gridTranslateY = useSharedValue(0);
  const contentOpacity = useSharedValue(0);

  useEffect(() => {
    // Start calibration loop
    auraScale.value = withRepeat(
      withSequence(
        withTiming(1.2, { duration: 1500, easing: Easing.inOut(Easing.quad) }),
        withTiming(0.9, { duration: 1500, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );

    gridTranslateY.value = withRepeat(
      withTiming(80, { duration: 6000, easing: Easing.linear }),
      -1,
      false
    );

    contentOpacity.value = withTiming(1, { duration: 800 });

    joinLiveRoom();
  }, []);

  const joinLiveRoom = async () => {
    try {
      setLoading(true);
      setError(null);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      // A: Direct Request to the Broadcaster Gateway
      const res = await fetch("https://YOUR_BACKEND_URL/join-live", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          liveRoomId,
          userId,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to join live room");
      }

      setLiveData(data);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      // C: REAL TIME SOCKET JOIN
      console.log(`[Socket.io] Connecting to live room socket at: https://YOUR_BACKEND_URL`);
      const socket = io("https://YOUR_BACKEND_URL", {
        transports: ['websocket'],
        forceNew: true,
      });

      await new Promise((resolve) => {
        let hasNavigated = false;

        const navigateToCall = () => {
          if (hasNavigated) return;
          hasNavigated = true;
          navigation.replace("VideoCall", {
            channelName: data.streamUrl || `live_${liveRoomId}`,
            streamId: liveRoomId,
            isLive: true,
            isHost: false,
            otherUser: data.host,
            viewerCount: data.viewerCount,
          });
        };

        const timeout = setTimeout(() => {
          console.warn("[Socket.io] Connection timeout. Bypassing socket gateway for resilient playback...");
          navigateToCall();
          resolve();
        }, 4000);

        socket.on('connect', () => {
          console.log("[Socket.io] Real-time socket connected successfully!");
          
          // STEP 1: connect to live room socket
          socket.emit("join-live", {
            liveRoomId,
            userId,
          });
        });

        // Server confirms viewer joined successfully
        socket.on('live-joined', () => {
          console.log("[Socket.io] Server confirmed viewer joined.");
          clearTimeout(timeout);
          navigateToCall();
          resolve();
        });

        socket.on('connect_error', (error) => {
          console.warn("[Socket.io] Connection error:", error.message);
          clearTimeout(timeout);
          navigateToCall();
          resolve(); // Bypass for resilient fallback during sandboxed testing
        });
      });
    } catch (err) {
      console.log("[Quantum Link] Direct HTTP tunnel offline. Resolving database frequency via Supabase...");

      // B: Resilient Fallback - Pull direct from real-time database records with host profile
      try {
        const { data: streamData, error: dbError } = await supabase
          .from('live_streams')
          .select('*, profiles:user_id(*)')
          .eq('id', liveRoomId)
          .single();

        if (dbError || !streamData) {
          throw new Error("This live dimension has ended or is unavailable.");
        }

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        // C: REAL TIME SOCKET JOIN (FALLBACK)
        console.log(`[Realtime Socket] Connecting to fallback websocket: live:${liveRoomId}`);
        const fallbackChannel = supabase.channel(`live:${liveRoomId}`, {
          config: {
            presence: { key: `${userId}-${Date.now()}-fallback` },
          },
        });

        await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => {
            console.warn("[Realtime Socket] Fallback timeout. Proceeding...");
            resolve();
          }, 4000);

          fallbackChannel.subscribe(async (status) => {
            if (status === 'SUBSCRIBED') {
              clearTimeout(timeout);
              console.log("[Realtime Socket] Fallback server confirmed viewer joined.");
              try {
                await fallbackChannel.track({
                  user_id: userId,
                  joined_at: new Date().toISOString(),
                });
              } catch (_) {}
              resolve();
            } else if (status === 'CHANNEL_ERROR' || status === 'CLOSED') {
              clearTimeout(timeout);
              reject(new Error("Fallback socket handshake refused."));
            }
          });
        });

        navigation.replace("VideoCall", {
          channelName: streamData.channel_name,
          streamId: liveRoomId,
          isLive: true,
          isHost: false,
          otherUser: streamData.profiles,
          viewerCount: streamData.viewer_count,
        });
      } catch (fallbackErr) {
        setError(fallbackErr.message || "Quantum synchronization failure.");
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    } finally {
      setLoading(false);
    }
  };

  // Reanimated style bindings
  const auraStyle = useAnimatedStyle(() => ({
    transform: [{ scale: auraScale.value }],
  }));

  const gridStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: gridTranslateY.value }],
  }));

  const containerStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
  }));

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Holographic Particle Field Backdrop */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Animated.View style={[styles.holographicGrid, gridStyle]}>
          {[...Array(15)].map((_, i) => (
            <View key={i} style={styles.gridLine} />
          ))}
        </Animated.View>
      </View>

      {/* Futuristic Radial Ambient Glows */}
      <View style={styles.ambientCyan} pointerEvents="none" />
      <View style={styles.ambientPink} pointerEvents="none" />

      <Animated.View style={[styles.mainOverlay, containerStyle]}>
        {loading && (
          <View style={styles.calibrationCard}>
            {/* Holographic Pulse Center */}
            <View style={styles.radarWrapper}>
              <Animated.View style={[styles.radarOuterRing, auraStyle]} />
              <View style={styles.radarInnerRing}>
                <ActivityIndicator size="small" color="#00CCFF" />
              </View>
            </View>

            <Text style={styles.title}>CALIBRATING SYNC</Text>
            <Text style={styles.subtitle}>
              Aligning frequencies with live transmission #{liveRoomId?.slice(0, 8)}...
            </Text>

            <View style={styles.loaderStatusRow}>
              <MaterialCommunityIcons name="transit-connection-variant" size={16} color="#00FFCC" />
              <Text style={styles.loaderStatusText}>Connecting to Twin Network...</Text>
            </View>
          </View>
        )}

        {error && (
          <BlurView intensity={70} tint="dark" style={styles.errorCard}>
            <View style={styles.errorIconBg}>
              <Ionicons name="flash-outline" size={40} color="#FF3366" />
            </View>

            <Text style={styles.errorHeader}>SYNC DISRUPTED</Text>
            <Text style={styles.errorText}>{error}</Text>

            <TouchableOpacity 
              activeOpacity={0.8} 
              style={styles.button} 
              onPress={joinLiveRoom}
            >
              <LinearGradient
                colors={['#FF3366', '#FF9500']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.gradientButton}
              >
                <Ionicons name="refresh" size={18} color="#fff" style={{ marginRight: 6 }} />
                <Text style={styles.buttonText}>RE-SYNC DIMENSION</Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity 
              activeOpacity={0.7} 
              style={styles.cancelBtn} 
              onPress={() => navigation.goBack()}
            >
              <Text style={styles.cancelText}>ABORT手</Text>
            </TouchableOpacity>
          </BlurView>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#05050F',
    justifyContent: 'center',
    alignItems: 'center',
  },
  holographicGrid: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.04,
  },
  gridLine: {
    height: 1,
    width: '100%',
    backgroundColor: '#00CCFF',
    marginBottom: 50,
  },
  ambientCyan: {
    position: 'absolute',
    top: '20%',
    left: '10%',
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: '#00CCFF',
    opacity: 0.15,
    filter: Platform.OS === 'ios' ? 'blur(100px)' : undefined,
  },
  ambientPink: {
    position: 'absolute',
    bottom: '20%',
    right: '10%',
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: '#FF3366',
    opacity: 0.1,
    filter: Platform.OS === 'ios' ? 'blur(100px)' : undefined,
  },
  mainOverlay: {
    width: SCREEN_WIDTH * 0.85,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  calibrationCard: {
    alignItems: 'center',
  },
  radarWrapper: {
    width: 140,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 30,
  },
  radarOuterRing: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 2,
    borderColor: 'rgba(0, 204, 255, 0.3)',
    borderStyle: 'dashed',
  },
  radarInnerRing: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(0, 204, 255, 0.06)',
    borderWidth: 1,
    borderColor: '#00CCFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#00CCFF',
    shadowRadius: 15,
    shadowOpacity: 0.4,
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 3,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 20,
    marginBottom: 40,
  },
  loaderStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,255,204,0.06)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0,255,204,0.15)',
  },
  loaderStatusText: {
    color: '#00FFCC',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginLeft: 6,
  },
  errorCard: {
    width: '100%',
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 102, 0.2)',
    padding: 30,
    alignItems: 'center',
    overflow: 'hidden',
    shadowColor: '#FF3366',
    shadowRadius: 30,
    shadowOpacity: 0.15,
  },
  errorIconBg: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 51, 102, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 102, 0.2)',
  },
  errorHeader: {
    color: '#FF3366',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 10,
    textAlign: 'center',
  },
  errorText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 30,
    paddingHorizontal: 10,
  },
  button: {
    width: '100%',
    height: 52,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 14,
  },
  gradientButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  cancelBtn: {
    paddingVertical: 10,
  },
  cancelText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
});
