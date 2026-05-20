import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  TextInput,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  ActivityIndicator,
  Alert,
  ScrollView
} from 'react-native';
import Slider from '@react-native-community/slider';
import * as ExpoVideo from 'expo-video';
const { useVideoPlayer, VideoView } = ExpoVideo;
import * as ExpoAudio from 'expo-audio';
const { useAudioPlayer } = ExpoAudio;
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../store/useAuthStore';
import { useVideoStore } from '../store/useVideoStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHapticStore } from '../services/hapticService';
import { useTheme } from '../hooks/useTheme';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withRepeat,
  withSequence,
  interpolate,
  Extrapolate,
  runOnJS
} from 'react-native-reanimated';

const { width, height } = Dimensions.get('window');

/**
 * PostEditScreen v2.0: Next-Gen Neural Manifestation
 * A high-fidelity editing suite inspired by CapCut & TikTok.
 */
const PostEditScreen = ({ navigation, route }) => {
  const { videoUri, selectedMusic, isStory, activeFilter } = route.params;
  const insets = useSafeAreaInsets();
  const user = useAuthStore(state => state?.user);
  const profile = useAuthStore(state => state?.profile);
  const postVideo = useVideoStore(state => state?.postVideo);
  const postStory = useVideoStore(state => state?.postStory);
  const stats = useVideoStore(state => state?.profileStats);
  const fetchProfileStats = useVideoStore(state => state?.fetchProfileStats);
  const triggerHaptic = useHapticStore.getState().trigger;

  const { vibe } = useTheme();

  const [caption, setCaption] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [showVolumeMixer, setShowVolumeMixer] = useState(false);

  const uploadProgress = useVideoStore(state => state?.uploadProgress || 0);

  const glintAnim = useSharedValue(0);
  const apertureRotation = useSharedValue(0);

  useEffect(() => {
    if (isSyncing) {
      glintAnim.value = withRepeat(
        withTiming(1, { duration: 1500 }),
        -1,
        false
      );
      apertureRotation.value = withRepeat(
        withTiming(360, { duration: 2500 }),
        -1,
        false
      );
    } else {
      glintAnim.value = 0;
      apertureRotation.value = 0;
    }
  }, [isSyncing]);

  const animatedApertureStyle = useAnimatedStyle(() => {
    return {
      transform: [{ rotate: `${apertureRotation.value}deg` }]
    };
  });

  const animatedGlintStyle = useAnimatedStyle(() => {
    const translateX = interpolate(glintAnim.value, [0, 1], [-80, 80]);
    return {
      transform: [{ translateX }]
    };
  });

  // Volume State
  const [originalVolume, setOriginalVolume] = useState(1.0);
  const [musicVolume, setMusicVolume] = useState(selectedMusic ? 0.8 : 0);

  // Sync Video & Audio Manifest
  const videoPlayer = useVideoPlayer(videoUri, (p) => {
    p.loop = true;
    p.play();
  });

  const audioPlayer = useAudioPlayer(selectedMusic?.url || null);

  useEffect(() => {
    if (audioPlayer) {
      audioPlayer.loop = true;
      audioPlayer.volume = musicVolume;
      audioPlayer.play();
    }
    return () => {
      try {
        audioPlayer?.pause();
      } catch (e) { }
    };
  }, [audioPlayer]);

  // Synchronize playback & play/pause state
  useEffect(() => {
    if (audioPlayer && videoPlayer) {
      const interval = setInterval(() => {
        try {
          // Keep audio in sync with video timeline
          if (Math.abs(audioPlayer.currentTime - videoPlayer.currentTime) > 0.2) {
            audioPlayer.seekTo(videoPlayer.currentTime);
          }

          // Match play/pause state
          if (videoPlayer.playing && !audioPlayer.playing) {
            audioPlayer.play();
          } else if (!videoPlayer.playing && audioPlayer.playing) {
            audioPlayer.pause();
          }
        } catch (e) { }
      }, 100); // Faster sync for next-gen feel
      return () => clearInterval(interval);
    }
  }, [audioPlayer, videoPlayer]);

  const handleSync = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    triggerHaptic('success');

    try {
      // Auto-trim, strip non-printable ASCII control characters, and enforce max length to match new Supabase policies
      let cleanedCaption = caption.trim().replace(/[\x00-\x1F\x7F-\x9F]/g, "");
      if (cleanedCaption.length > 2200) {
        cleanedCaption = cleanedCaption.substring(0, 2200);
      }

      const finalCaption = cleanedCaption || (selectedMusic
        ? `Vibe synced with ${selectedMusic.title} 🍀`
        : `New Vibe manifested 🍀`);

      if (isStory) {
        await postStory(videoUri, finalCaption, user?.id, selectedMusic, null, false);
      } else {
        await postVideo(videoUri, finalCaption, user?.id, profile?.username, selectedMusic);
      }

      navigation.reset({
        index: 0,
        routes: [{ name: 'MainTabs' }],
      });
    } catch (err) {
      console.error('[Sync Error]', err);
      Alert.alert('Neural Uplink Failed', 'The manifest could not be synchronized.');
      setIsSyncing(false);
    }
  };

  // UI Animations
  const railX = useSharedValue(50);
  const footerY = useSharedValue(100);
  const keyboardHeight = useSharedValue(0);

  useEffect(() => {
    railX.value = withSpring(0, { damping: 15 });
    footerY.value = withSpring(0, { damping: 12 });
  }, []);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        keyboardHeight.value = withTiming(e.endCoordinates.height - 20, { duration: 250 });
      }
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        keyboardHeight.value = withTiming(0, { duration: 250 });
      }
    );

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const railStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: railX.value }],
    opacity: interpolate(railX.value, [50, 0], [0, 1])
  }));

  const footerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: footerY.value - keyboardHeight.value }],
  }));

  const EditAction = ({ icon, label, onPress, active = false }) => (
    <TouchableOpacity onPress={onPress} style={styles.railAction}>
      <BlurView intensity={25} tint="dark" style={[styles.railBlur, active && { borderColor: '#00CCFF', borderWidth: 1 }]}>
        <MaterialCommunityIcons name={icon} size={24} color={active ? '#00CCFF' : "#fff"} />
      </BlurView>
      <Text style={styles.railLabel}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <VideoView
        player={videoPlayer}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />

      <LinearGradient
        colors={['rgba(0,0,0,0.4)', 'transparent', 'rgba(0,0,0,0.6)']}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* Top Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
          <Ionicons name="chevron-back" size={28} color="#fff" />
        </TouchableOpacity>

        {selectedMusic && (
          <View style={styles.musicTag}>
            <BlurView intensity={30} tint="dark" style={styles.musicTagBlur}>
              <MaterialCommunityIcons name="music-note" size={14} color="#00CCFF" />
              <Text style={styles.musicTagName} numberOfLines={1}>{selectedMusic.title}</Text>
            </BlurView>
          </View>
        )}

        <View style={styles.headerBtn} />
      </View>

      {/* Right Edit Rail */}
      <Animated.View style={[styles.rightRail, railStyle]}>
        <EditAction icon="music" label="Music" onPress={() => navigation.navigate('MusicPicker')} active={!!selectedMusic} />
        <EditAction icon="tune" label="Volume" onPress={() => setShowVolumeMixer(!showVolumeMixer)} active={showVolumeMixer} />
        <EditAction icon="format-text" label="Text" onPress={() => triggerHaptic('impactLight')} />
        <EditAction icon="sticker-emoji" label="Stickers" onPress={() => triggerHaptic('impactLight')} />
        <EditAction icon="auto-fix" label="Filters" onPress={() => triggerHaptic('impactLight')} active={!!activeFilter} />
      </Animated.View>

      {/* Volume Mixer Overlay */}
      {showVolumeMixer && (
        <View style={styles.mixerContainer}>
          <BlurView intensity={80} tint="dark" style={styles.mixerBlur}>
            <View style={styles.mixerHeader}>
              <Text style={styles.mixerTitle}>AUDIO LEVELS</Text>
              <TouchableOpacity onPress={() => setShowVolumeMixer(false)}>
                <Ionicons name="close" size={20} color="rgba(255,255,255,0.4)" />
              </TouchableOpacity>
            </View>

            <View style={styles.sliderRow}>
              <View style={styles.sliderHeader}>
                <Text style={styles.sliderLabel}>ORIGINAL SOUND</Text>
                <Text style={styles.sliderValue}>{Math.round(originalVolume * 100)}%</Text>
              </View>
              <Slider
                style={styles.slider}
                minimumValue={0}
                maximumValue={1}
                value={originalVolume}
                onValueChange={(v) => {
                  setOriginalVolume(v);
                  if (videoPlayer) videoPlayer.volume = v;
                }}
                minimumTrackTintColor="#00CCFF"
                maximumTrackTintColor="rgba(255,255,255,0.1)"
                thumbTintColor="#fff"
              />
            </View>

            <View style={styles.sliderRow}>
              <View style={styles.sliderHeader}>
                <Text style={styles.sliderLabel}>ADDED MUSIC</Text>
                <Text style={styles.sliderValue}>{Math.round(musicVolume * 100)}%</Text>
              </View>
              <Slider
                style={styles.slider}
                minimumValue={0}
                maximumValue={2} // Allow boost up to 200%
                value={musicVolume}
                onValueChange={(v) => {
                  setMusicVolume(v);
                  if (audioPlayer) audioPlayer.volume = v;
                }}
                minimumTrackTintColor="#FF3399"
                maximumTrackTintColor="rgba(255,255,255,0.1)"
                thumbTintColor="#fff"
                disabled={!selectedMusic}
              />
            </View>
          </BlurView>
        </View>
      )}

      {/* Bottom Interface */}
      <Animated.View style={[styles.footer, footerStyle, { paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.inputWrapper}>
          <BlurView intensity={40} tint="dark" style={styles.inputBlur}>
            <TextInput
              style={styles.captionInput}
              placeholder="Manifest a caption..."
              placeholderTextColor="rgba(255,255,255,0.4)"
              multiline
              maxLength={2200}
              value={caption}
              onChangeText={setCaption}
            />
          </BlurView>
        </View>

        <View style={styles.buttonRow}>
          <TouchableOpacity style={styles.draftBtn}>
            <BlurView intensity={30} tint="dark" style={styles.draftBlur}>
              <Ionicons name="folder-outline" size={20} color="#fff" />
              <Text style={styles.draftText}>DRAFTS</Text>
            </BlurView>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.syncBtn}
            onPress={handleSync}
            disabled={isSyncing}
          >
            <LinearGradient
              colors={['#00CCFF', '#FF3399']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.syncGradient}
            >
              {isSyncing ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={styles.syncText}>MANIFEST</Text>
                  <Ionicons name="chevron-forward" size={20} color="#fff" />
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </Animated.View>

      {isSyncing && (
        <BlurView intensity={90} tint="dark" style={StyleSheet.absoluteFill}>
          <View style={styles.manifestingHUD}>
            <View style={styles.hudCard}>
              <LinearGradient
                colors={['rgba(0, 204, 255, 0.15)', 'rgba(255, 51, 153, 0.15)']}
                style={styles.glowAura}
              />
              
              <View style={styles.cameraIconContainer}>
                <Animated.View style={[styles.apertureWrapper, animatedApertureStyle]}>
                  <Ionicons name="aperture" size={48} color="#00CCFF" />
                </Animated.View>
                
                <View style={styles.lensShineContainer}>
                  <Animated.View style={[styles.lensShine, animatedGlintStyle]}>
                    <LinearGradient
                      colors={['transparent', 'rgba(255,255,255,0.4)', 'transparent']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={StyleSheet.absoluteFill}
                    />
                  </Animated.View>
                </View>
              </View>

              <Text style={styles.manifestingTitle}>
                {uploadProgress < 20 ? "INITIATING NEURAL HANDSHAKE..."
                 : uploadProgress < 50 ? "STABILIZING LIGHT FIELD CORE..."
                 : uploadProgress < 80 ? "SYNCHRONIZING AUDIO-VISUAL WAVE..."
                 : uploadProgress < 100 ? "MANIFESTING TIMELINE PORTAL..."
                 : "UPLINK COMPLETE! 🍀"}
              </Text>
              
              <View style={styles.progressTrack}>
                <LinearGradient
                  colors={['#00CCFF', '#FF3399']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.progressFill, { width: `${uploadProgress}%` }]}
                />
                {uploadProgress > 0 && uploadProgress < 100 && (
                  <View style={[styles.progressGlowDot, { left: `${uploadProgress}%` }]} />
                )}
              </View>

              <Text style={styles.manifestingSubtitle}>{uploadProgress}% SYNCED WITH CLOVER</Text>
            </View>
          </View>
        </BlurView>
      )}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  header: {
    position: 'absolute', top: 0, left: 0, right: 0,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, zIndex: 100
  },
  headerBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  musicTag: { flex: 1, alignItems: 'center', marginHorizontal: 20 },
  musicTagBlur: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, gap: 8, maxWidth: '100%' },
  musicTagName: { color: '#00CCFF', fontSize: 12, fontWeight: '900', letterSpacing: 1 },

  rightRail: { position: 'absolute', right: 15, top: height * 0.2, gap: 15, zIndex: 100 },
  railAction: { alignItems: 'center', gap: 4 },
  railBlur: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  railLabel: { color: '#fff', fontSize: 9, fontWeight: '900', textShadowColor: '#000', textShadowRadius: 4 },

  mixerContainer: { position: 'absolute', right: 75, top: height * 0.25, width: 200, zIndex: 100 },
  mixerBlur: { padding: 20, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  mixerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  mixerTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  sliderRow: { marginBottom: 20 },
  sliderHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
  sliderLabel: { color: '#fff', fontSize: 10, fontWeight: '800' },
  slider: { width: '100%', height: 40 },
  sliderValue: { color: '#00CCFF', fontSize: 12, fontWeight: '900' },

  footer: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 20, gap: 15 },
  inputWrapper: { borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  inputBlur: { padding: 15 },
  captionInput: { color: '#fff', fontSize: 15, fontWeight: '600', maxHeight: 80 },

  buttonRow: { flexDirection: 'row', gap: 12 },
  draftBtn: { height: 60, flex: 0.4, borderRadius: 30, overflow: 'hidden' },
  draftBlur: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  draftText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 1 },

  syncBtn: { height: 60, flex: 0.6, borderRadius: 30, overflow: 'hidden' },
  syncGradient: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  syncText: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2 },

  manifestingHUD: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 25 },
  hudCard: {
    width: width * 0.8,
    padding: 30,
    borderRadius: 32,
    backgroundColor: 'rgba(20,20,30,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 15 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 8,
  },
  glowAura: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 32,
  },
  cameraIconContainer: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 25,
    overflow: 'hidden',
    position: 'relative',
  },
  apertureWrapper: {
    width: 60,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lensShineContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  lensShine: {
    width: 80,
    height: '150%',
    opacity: 0.65,
    transform: [{ rotate: '25deg' }],
  },
  manifestingTitle: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
    marginBottom: 20,
    height: 18,
  },
  progressTrack: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginBottom: 15,
    position: 'relative',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressGlowDot: {
    position: 'absolute',
    top: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#fff',
    marginLeft: -5,
    shadowColor: '#00CCFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 5,
    elevation: 4,
  },
  manifestingSubtitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
  }
});

export default PostEditScreen;
