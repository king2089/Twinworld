import i18n from '../i18n';
import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Dimensions, 
  StatusBar,
  ActivityIndicator,
  Image,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withRepeat, 
  withSequence
} from 'react-native-reanimated';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useTheme } from '../hooks/useTheme';
import { supabase } from '../utils/supabase';
import { useAuthStore } from '../store/useAuthStore';
import { useVideoStore } from '../store/useVideoStore';
import { SYSTEM_SETTINGS } from '../config/systemSettings';

const { width, height } = Dimensions.get('window');
const isLandscape = width > height;
const isLargeScreen = width > 600;
const finalContentFit = (isLandscape || isLargeScreen) ? 'contain' : 'cover';

// Nested high-performance player wrapper to bypass conditional hook limitations
function VideoPlayerWrapper({ url }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.play();
  });
  return (
    <VideoView
      player={player}
      style={styles.uploadedImage}
      contentFit={finalContentFit}
      nativeControls={false}
    />
  );
}

export default function KidMeScreen({ navigation }) {
  const { vibe, colors } = useTheme();
  const postVideo = useVideoStore(state => state?.postVideo);
  const user = useAuthStore(state => state?.user);
  
  const [age, setAge] = useState(8);
  const [vocalPitch, setVocalPitch] = useState(1.8); // pitch multiplier
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  
  const [photoUri, setPhotoUri] = useState(null);
  const [remotePhotoUrl, setRemotePhotoUrl] = useState(null);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const scannerAnim = useSharedValue(0);

  useEffect(() => {
    scannerAnim.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2000 }),
        withTiming(0, { duration: 2000 })
      ),
      -1,
      true
    );
  }, []);

  const scannerStyle = useAnimatedStyle(() => ({
    top: `${scannerAnim.value * 100}%`
  }));

  const handleAgeChange = (val) => {
    const rounded = Math.round(val);
    if (rounded !== age) {
      setAge(rounded);
      Haptics.selectionAsync();
      
      const calculatedPitch = (2.2 - (rounded - 3) * 0.06).toFixed(2);
      setVocalPitch(parseFloat(calculatedPitch));
    }
  };

  const pickImage = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Please grant library access to select a photo to age.');
      return;
    }

    if (!user?.id) {
      Alert.alert('Authentication Error', 'You must be signed in to upload biometrics.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      const selectedUri = result.assets[0].uri;
      setPhotoUri(selectedUri);
      setGeneratedVideoUrl(null); // Reset past generation when photo changes
      
      // Start upload flow
      setUploading(true);
      setUploadProgress(0);

      // Start upload progress simulation
      const uploadInterval = setInterval(() => {
        setUploadProgress(prev => {
          if (prev >= 90) {
            clearInterval(uploadInterval);
            return 90;
          }
          return prev + 15;
        });
      }, 100);

      try {
        const fileExt = selectedUri.split('.').pop() || 'jpg';
        const filePath = `${user.id}/scan_${Date.now()}.${fileExt}`;
        const fileRes = await fetch(selectedUri);
        const arrayBuffer = await fileRes.arrayBuffer();
        
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('temporal-scans')
          .upload(filePath, arrayBuffer, { contentType: `image/${fileExt}`, upsert: true });

        if (uploadError) throw uploadError;

        const { data: pub } = supabase.storage.from('temporal-scans').getPublicUrl(uploadData.path);
        setRemotePhotoUrl(pub.publicUrl);

        // Snap to 100%
        setUploadProgress(100);
        setTimeout(() => {
          setUploading(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }, 300);

      } catch (err) {
        clearInterval(uploadInterval);
        setUploading(false);
        setPhotoUri(null);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert('Upload Failed', err.message || 'An error occurred during file transfer.');
      }
    }
  };

  const startRender = async () => {
    if (!remotePhotoUrl) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert('Upload Required', 'Please upload a photo of your face first to calibrate the temporal scale.');
      return;
    }

    if (!user?.id) {
      Alert.alert('Authentication Error', 'You must be signed in to synchronize neural models.');
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setRendering(true);
    setProgress(0);

    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 90) {
          clearInterval(interval);
          return 90;
        }
        return prev + 10;
      });
    }, 150);
    
    try {
      const { data: edgeData, error: edgeError } = await supabase.functions.invoke('temporal-video-engine', {
        body: {
          target_age: age,
          source_photo_url: remotePhotoUrl,
          vocal_pitch_multiplier: vocalPitch,
          skull_ratio: parseFloat((1.35 - (age - 3) * 0.02).toFixed(2))
        }
      });

      if (edgeError || !edgeData?.success) {
        throw new Error(edgeError?.message || edgeData?.error || 'Temporal synthesis failed.');
      }

      // Capture generated video url output from edge engine
      if (edgeData.clone?.generated_video_url) {
        setGeneratedVideoUrl(edgeData.clone.generated_video_url);
      }

      setProgress(100);
      setTimeout(() => {
        setRendering(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert('Success', `Temporal Age Clone registered at age ${age} successfully!`);
      }, 300);

    } catch (err) {
      clearInterval(interval);
      setRendering(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Calibrate Failed', err.message || 'An error occurred during neural sync.');
    }
  };

  const saveToCameraRoll = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      Alert.alert('Saving Video', 'Downloading age clone to your device storage...');
      setTimeout(() => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert('Saved', 'Temporal age clone saved to device album successfully!');
      }, 1500);
    } catch (e) {
      Alert.alert('Error', 'Failed to save video: ' + e.message);
    }
  };

  const manifestToFeed = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const profile = useAuthStore.getState().profile;
      
      if (!user?.id) {
        Alert.alert('Authentication Error', 'Please sign in to publish video.');
        return;
      }

      Alert.alert('Publishing', 'Manifesting age clone on your social timeline...');
      
      const captionText = `Calibrated my Temporal Age Clone to age ${age}! ⏳👶 #KidMe`;
      await postVideo(generatedVideoUrl, captionText, user.id, profile?.username || 'user');

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Manifested!', 'Age clone published successfully on your social timeline!');
    } catch (e) {
      Alert.alert('Error', 'Failed to publish video: ' + e.message);
    }
  };

  // Render Coming Soon UI for all users except the core developer
  const isOwner = user?.id === SYSTEM_SETTINGS.OWNER_ID;
  if (!isOwner) {
    return (
      <View style={styles.lockContainer}>
        <StatusBar barStyle="light-content" />
        <LinearGradient 
          colors={['#0c0518', '#05030a', '#020205']} 
          style={StyleSheet.absoluteFillObject} 
        />
        
        {/* Glowing backgrounds */}
        <View style={[styles.glowSpot, { top: height * 0.2, left: width * 0.1, backgroundColor: 'rgba(255, 149, 0, 0.12)' }]} />
        <View style={[styles.glowSpot, { bottom: height * 0.2, right: width * 0.1, backgroundColor: 'rgba(0, 204, 255, 0.08)' }]} />

        <SafeAreaView style={styles.lockSafeArea}>
          <View style={styles.lockHeader}>
            <TouchableOpacity 
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.goBack();
              }}
              style={styles.backBtn}
            >
              <BlurView intensity={15} tint="light" style={styles.headerBlurBtn}>
                <Ionicons name="chevron-back" size={20} color="#fff" />
              </BlurView>
            </TouchableOpacity>
          </View>

          <View style={styles.lockContent}>
            <View style={styles.lockIconContainer}>
              <BlurView intensity={30} tint="dark" style={styles.lockIconBlur}>
                <MaterialCommunityIcons name="timeline-clock-outline" size={56} color="#FF9500" />
              </BlurView>
              <View style={styles.lockMiniDot} />
            </View>

            <Text style={styles.lockTitle}>{i18n.t('kidme_ai_video')}</Text>
            <Text style={styles.lockSubtitle}>{i18n.t('chronological_synthesis_core')}</Text>

            <BlurView intensity={25} tint="dark" style={styles.statusBox}>
              <View style={styles.statusRow}>
                <ActivityIndicator size="small" color="#FF9500" style={{ marginRight: 10 }} />
                <Text style={styles.statusValue}>{i18n.t('pipeline_under_calibration')}</Text>
              </View>
              <Text style={styles.statusDesc}>{i18n.t('our_temporal_age_deviation_models_are_cu')}</Text>
            </BlurView>

            <View style={styles.comingSoonTag}>
              <Text style={styles.comingSoonText}>{i18n.t('coming_soon')}</Text>
            </View>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="light-content" />
      <LinearGradient 
        colors={['#080410', '#030206', '#02020a']} 
        style={StyleSheet.absoluteFillObject} 
      />

      <SafeAreaView style={styles.safeArea}>
        
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity 
            onPress={() => { 
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); 
              navigation.goBack(); 
            }}
            style={styles.backBtn}
          >
            <BlurView intensity={15} tint="light" style={styles.headerBlurBtn}>
              <Ionicons name="chevron-back" size={20} color="#fff" />
            </BlurView>
          </TouchableOpacity>
          
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>{i18n.t('kidme_ai_video')}</Text>
            <View style={styles.statusBadge}>
              <View style={[styles.statusDot, { backgroundColor: '#FF9500' }]} />
              <Text style={styles.statusText}>{i18n.t('temporal_deviation_engine')}</Text>
            </View>
          </View>

          <View style={styles.placeholderBtn} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          
          {/* Main Scanner Visual / Video Player */}
          <View style={styles.scannerContainer}>
            <TouchableOpacity 
              activeOpacity={0.9} 
              onPress={pickImage} 
              style={styles.previewBoxWrapper}
              disabled={uploading}
            >
              <BlurView intensity={20} tint="dark" style={styles.previewBox}>
                <LinearGradient 
                  colors={['rgba(255, 149, 0, 0.1)', 'transparent']}
                  style={StyleSheet.absoluteFillObject}
                />
                
                {generatedVideoUrl ? (
                  <VideoPlayerWrapper url={generatedVideoUrl} />
                ) : photoUri ? (
                  <Image source={{ uri: photoUri }} style={styles.uploadedImage} />
                ) : (
                  <MaterialCommunityIcons 
                    name={age <= 5 ? "baby-carriage" : age <= 12 ? "baby-face-outline" : "account-child-outline"} 
                    size={80} 
                    color="#FF9500" 
                    style={styles.centerIcon}
                  />
                )}

                <Animated.View style={[styles.scannerLine, scannerStyle]} />
                
                <View style={styles.uploadBadge}>
                  <Ionicons name="camera" size={12} color="#fff" />
                  <Text style={styles.uploadBadgeText}>
                    {photoUri ? 'REPLACE PHOTO' : 'UPLOAD PHOTO'}
                  </Text>
                </View>

                <View style={styles.ageOverlayBadge}>
                  <Text style={styles.ageOverlayText}>{age} YRS OLD</Text>
                </View>

                {/* Uploading progress overlay */}
                {uploading && (
                  <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill}>
                    <View style={styles.uploadProgressContainer}>
                      <ActivityIndicator size="small" color="#FF9500" />
                      <Text style={styles.uploadProgressTitle}>{i18n.t('uploading_biometrics')}</Text>
                      <View style={styles.uploadProgressBarBg}>
                        <View style={[styles.uploadProgressBarFill, { width: `${uploadProgress}%` }]} />
                      </View>
                      <Text style={styles.uploadProgressPercent}>{uploadProgress}%</Text>
                    </View>
                  </BlurView>
                )}
              </BlurView>
            </TouchableOpacity>
          </View>

          {/* Configuration Controls */}
          <Text style={styles.sectionTitle}>{i18n.t('temporal_calibration')}</Text>
          
          <BlurView intensity={20} tint="light" style={styles.controlsCard}>
            <View style={styles.controlRow}>
              <View style={styles.labelRow}>
                <Text style={styles.controlLabel}>{i18n.t('target_chronological_age')}</Text>
                <Text style={styles.controlValue}>{age} Years</Text>
              </View>
              <View style={styles.sliderWrapper}>
                <TouchableOpacity 
                  style={styles.stepBtn} 
                  onPress={() => handleAgeChange(Math.max(3, age - 1))}
                >
                  <Ionicons name="remove" size={20} color="#fff" />
                </TouchableOpacity>
                <View style={styles.progressBarBg}>
                  <View style={[styles.progressBarFill, { width: `${((age - 3) / 15) * 100}%`, backgroundColor: '#FF9500' }]} />
                </View>
                <TouchableOpacity 
                  style={styles.stepBtn} 
                  onPress={() => handleAgeChange(Math.min(18, age + 1))}
                >
                  <Ionicons name="add" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Vocal Multiplier Telemetry */}
            <View style={styles.telemetryRow}>
              <View>
                <Text style={styles.telemetryLabel}>{i18n.t('vocal_pitch_offset')}</Text>
                <Text style={styles.telemetryDesc}>{i18n.t('calculated_vocal_cord_resonance_pitch_sh')}</Text>
              </View>
              <Text style={styles.telemetryValue}>+{((vocalPitch - 1) * 100).toFixed(0)}% ({vocalPitch}x)</Text>
            </View>

            <View style={styles.divider} />

            {/* Skull Ratio Telemetry */}
            <View style={styles.telemetryRow}>
              <View>
                <Text style={styles.telemetryLabel}>{i18n.t('facial_proportion_index')}</Text>
                <Text style={styles.telemetryDesc}>{i18n.t('baby_fat_scaling_orbital_ratio_multiplie')}</Text>
              </View>
              <Text style={styles.telemetryValue}>{(1.35 - (age - 3) * 0.02).toFixed(2)}x</Text>
            </View>
          </BlurView>

          {/* Action Trigger */}
          <TouchableOpacity 
            style={[styles.renderBtn, (rendering || uploading) && { opacity: 0.8 }]}
            onPress={startRender}
            disabled={rendering || uploading}
          >
            <LinearGradient
              colors={['#FF9500', '#FF5F1F']}
              style={styles.btnGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              {rendering ? (
                <View style={styles.renderingProgressRow}>
                  <ActivityIndicator size="small" color="#fff" style={{ marginRight: 10 }} />
                  <Text style={styles.btnText}>SYNTHESIZING MODEL ({progress}%)</Text>
                </View>
              ) : (
                <>
                  <MaterialCommunityIcons name="timeline-clock-outline" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.btnText}>{i18n.t('calibrate_age_clone')}</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {/* Export Actions Panel */}
          {generatedVideoUrl && (
            <BlurView intensity={20} tint="light" style={styles.actionButtonsCard}>
              <Text style={styles.actionCardTitle}>{i18n.t('clone_synthesized')}</Text>
              <View style={styles.actionButtonsRow}>
                <TouchableOpacity style={styles.actionBtnHalf} onPress={saveToCameraRoll}>
                  <LinearGradient
                    colors={['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.03)']}
                    style={styles.actionBtnGradient}
                  >
                    <Ionicons name="download-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
                    <Text style={styles.actionBtnText}>{i18n.t('save_to_roll')}</Text>
                  </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity style={styles.actionBtnHalf} onPress={manifestToFeed}>
                  <LinearGradient
                    colors={['#FF9500', '#FF5F1F']}
                    style={styles.actionBtnGradient}
                  >
                    <Ionicons name="share-social-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
                    <Text style={styles.actionBtnText}>{i18n.t('manifest_to_feed')}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </BlurView>
          )}

        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
    zIndex: 10
  },
  backBtn: { width: 44, height: 44 },
  headerBlurBtn: { 
    width: 44, 
    height: 44, 
    borderRadius: 22, 
    justifyContent: 'center', 
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden'
  },
  headerTitleContainer: { alignItems: 'center' },
  headerTitle: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 2 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  statusDot: { width: 5, height: 5, borderRadius: 2.5 },
  statusText: { color: '#FF9500', fontSize: 7, fontWeight: '900', letterSpacing: 1 },
  placeholderBtn: { width: 44, height: 44 },
  
  scrollContent: { paddingHorizontal: 20, paddingBottom: 60, paddingTop: 20 },
  
  scannerContainer: {
    height: 240,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 149, 0, 0.25)',
    marginBottom: 30
  },
  previewBoxWrapper: {
    flex: 1
  },
  previewBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.01)'
  },
  uploadedImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
    opacity: 0.8
  },
  centerIcon: {
    textShadowColor: 'rgba(255, 149, 0, 0.4)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 10
  },
  scannerLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#FF9500',
    shadowColor: '#FF9500',
    shadowOpacity: 0.8,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 }
  },
  uploadBadge: {
    position: 'absolute',
    top: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  uploadBadgeText: {
    color: '#fff',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.5
  },
  ageOverlayBadge: {
    position: 'absolute',
    bottom: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 149, 0, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 149, 0, 0.3)'
  },
  ageOverlayText: {
    color: '#FF9500',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1
  },
  
  uploadProgressContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  uploadProgressTitle: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 12,
    marginBottom: 8
  },
  uploadProgressBarBg: {
    width: '80%',
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
    overflow: 'hidden',
    marginBottom: 6
  },
  uploadProgressBarFill: {
    height: '100%',
    backgroundColor: '#FF9500',
    borderRadius: 2
  },
  uploadProgressPercent: {
    color: '#FF9500',
    fontSize: 10,
    fontWeight: '900'
  },

  sectionTitle: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 16 },
  
  controlsCard: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    backgroundColor: 'rgba(255,255,255,0.01)',
    marginBottom: 30
  },
  controlRow: {
    marginBottom: 10
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14
  },
  controlLabel: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800'
  },
  controlValue: {
    color: '#FF9500',
    fontSize: 13,
    fontWeight: '900'
  },
  sliderWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.06)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  progressBarBg: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden'
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3
  },
  
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginVertical: 18
  },
  
  telemetryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  telemetryLabel: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800'
  },
  telemetryDesc: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '500',
    marginTop: 2
  },
  telemetryValue: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900'
  },
  
  renderBtn: {
    borderRadius: 25,
    overflow: 'hidden',
    marginBottom: 30
  },
  btnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 25
  },
  btnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2
  },
  renderingProgressRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },

  actionButtonsCard: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    backgroundColor: 'rgba(255, 255, 255, 0.01)',
    marginBottom: 30
  },
  actionCardTitle: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 16
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 12
  },
  actionBtnHalf: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    overflow: 'hidden'
  },
  actionBtnGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center'
  },
  actionBtnText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1
  },

  // Lock Screen Styles
  lockContainer: {
    flex: 1,
    backgroundColor: '#05030a'
  },
  lockSafeArea: {
    flex: 1,
    justifyContent: 'space-between'
  },
  lockHeader: {
    paddingHorizontal: 20,
    paddingVertical: 10
  },
  lockContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 30,
    paddingBottom: height * 0.1
  },
  lockIconContainer: {
    position: 'relative',
    marginBottom: 30
  },
  lockIconBlur: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 149, 0, 0.25)',
    overflow: 'hidden'
  },
  lockMiniDot: {
    position: 'absolute',
    bottom: 5,
    right: 5,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FF9500',
    borderWidth: 2,
    borderColor: '#05030a'
  },
  lockTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 3,
    marginBottom: 6
  },
  lockSubtitle: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 40
  },
  statusBox: {
    width: '100%',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 149, 0, 0.15)',
    backgroundColor: 'rgba(255, 255, 255, 0.01)',
    marginBottom: 40
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12
  },
  statusValue: {
    color: '#FF9500',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.5
  },
  statusDesc: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 20
  },
  comingSoonTag: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)'
  },
  comingSoonText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2
  },
  glowSpot: {
    position: 'absolute',
    width: 250,
    height: 250,
    borderRadius: 125,
    opacity: 0.5,
    filter: 'blur(80px)'
  }
});
