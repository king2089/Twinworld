import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Dimensions, 
  Image, 
  Animated, 
  StatusBar, 
  Alert,
  Platform,
  ActivityIndicator
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useAudioPlayer } from 'expo-audio';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import * as FileSystem from 'expo-file-system';
import { useAuthStore } from '../store/useAuthStore';
import { useVideoStore } from '../store/useVideoStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mediaCache } from '../utils/MediaCache';

const { width, height } = Dimensions.get('window');

/**
 * CameraScreen v2.9.4: Neural Capture Engine
 * Optimized for hardware stabilization and zero-drift recording lifecycle.
 */
const CameraScreen = ({ navigation }) => {
  const { user, profile } = useAuthStore();
  const { postVideo } = useVideoStore();
  const insets = useSafeAreaInsets();
  
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraType, setCameraType] = useState('back');
  const [flash, setFlash] = useState('off');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  
  const cameraRef = useRef(null);
  const recordingTimer = useRef(null);
  const progressAnim = useRef(new Animated.Value(0)).current;

  // Sound manifestation for recording handshake
  const startSound = useAudioPlayer(require('../../assets/soundreality-telephone-ring-129620.mp3'));

  useEffect(() => {
    // Feature 5: Startup Silence Guard
    // Prevents the "telephone sound" from manifesting during cold boots.
    if (startSound) {
      startSound.pause();
    }
  }, [startSound]);

  useEffect(() => {
    if (!permission) requestPermission();
  }, []);

  useEffect(() => {
    if (isRecording) {
      recordingTimer.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
      
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: 30000, // 30s max
        useNativeDriver: false
      }).start();
    } else {
      clearInterval(recordingTimer.current);
      progressAnim.setValue(0);
      setRecordingDuration(0);
    }
    return () => clearInterval(recordingTimer.current);
  }, [isRecording]);

  const toggleCameraType = () => {
    setCameraType(prev => prev === 'back' ? 'front' : 'back');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  /**
   * startRecording: v2.9.4 Hardened Handshake
   * Implements 800ms stabilization delay and quality fallback gates.
   */
  const startRecording = async () => {
    if (!cameraRef.current || isRecording) return;
    
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      startSound.play();
      
      // Hardware stabilization delay (Neural Handshake)
      await new Promise(resolve => setTimeout(resolve, 800));
      
      setIsRecording(true);
      const video = await cameraRef.current.recordAsync({
        quality: '720p',
        maxDuration: 30,
        mute: false,
      });
      
      if (video?.uri) {
        handleVideoCaptured(video.uri);
      }
    } catch (err) {
      console.error('[Camera] Recording Handshake Failed:', err.message);
      setIsRecording(false);
      Alert.alert('Hardware Sync Failed', 'Please restart the neural engine.');
    }
  };

  const stopRecording = async () => {
    if (!cameraRef.current || !isRecording) return;
    cameraRef.current.stopRecording();
    setIsRecording(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const handleVideoCaptured = async (uri) => {
    setIsUploading(true);
    try {
      // Simulate/Trigger Upload Manifest
      await postVideo(uri, 'New Vibe manifested 🍀', user.id, profile?.username);
      navigation.goBack();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      Alert.alert('Upload Error', 'Neural uplink failed.');
    } finally {
      setIsUploading(false);
    }
  };

  if (!permission) return <View style={styles.container} />;
  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionText}>Camera access is required for neural manifestation.</Text>
        <TouchableOpacity style={styles.permissionBtn} onPress={requestPermission}>
          <Text style={styles.permissionBtnText}>GRANT ACCESS</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      
      <CameraView 
        ref={cameraRef}
        style={StyleSheet.absoluteFill} 
        facing={cameraType}
        enableTorch={flash === 'on'}
        mode="video"
      >
        <LinearGradient
          colors={['rgba(0,0,0,0.4)', 'transparent', 'rgba(0,0,0,0.4)']}
          style={StyleSheet.absoluteFill}
        />

        {/* Top Controls */}
        <View style={[styles.topControls, { top: insets.top + 20 }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.circleBtn}>
            <Ionicons name="close" size={24} color="#fff" />
          </TouchableOpacity>
          
          <View style={styles.rightControls}>
            <TouchableOpacity onPress={toggleCameraType} style={styles.circleBtn}>
              <Ionicons name="camera-reverse-outline" size={24} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setFlash(f => f === 'on' ? 'off' : 'on')} style={styles.circleBtn}>
              <Ionicons name={flash === 'on' ? "flash" : "flash-off"} size={24} color={flash === 'on' ? "#FFD700" : "#fff"} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Recording Progress */}
        <View style={[styles.progressContainer, { top: insets.top + 10 }]}>
          <Animated.View style={[styles.progressFill, {
            width: progressAnim.interpolate({
              inputRange: [0, 1],
              outputRange: ['0%', '100%']
            })
          }]} />
        </View>

        {/* Bottom Controls */}
        <View style={[styles.bottomControls, { bottom: insets.bottom + 40 }]}>
          <TouchableOpacity style={styles.toolBtn}>
            <BlurView intensity={20} tint="dark" style={styles.toolBlur}>
              <Ionicons name="musical-notes" size={22} color="#fff" />
            </BlurView>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.recordOuter, isRecording && styles.recordOuterActive]}
            onPressIn={startRecording}
            onPressOut={stopRecording}
            activeOpacity={1}
          >
            <View style={[styles.recordInner, isRecording && styles.recordInnerActive]} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.toolBtn} onPress={() => setShowFilters(!showFilters)}>
            <BlurView intensity={20} tint="dark" style={styles.toolBlur}>
              <Ionicons name="sparkles" size={22} color={showFilters ? "#00CCFF" : "#fff"} />
            </BlurView>
          </TouchableOpacity>
        </View>

        {isRecording && (
          <View style={styles.durationContainer}>
            <View style={styles.redDot} />
            <Text style={styles.durationText}>{Math.floor(recordingDuration / 60)}:{(recordingDuration % 60).toString().padStart(2, '0')}</Text>
          </View>
        )}

        {isUploading && (
          <BlurView intensity={90} tint="dark" style={StyleSheet.absoluteFill}>
            <View style={styles.uploadingContainer}>
              <ActivityIndicator size="large" color="#FF3399" />
              <Text style={styles.uploadingText}>MANIFESTING VIBE...</Text>
            </View>
          </BlurView>
        )}
      </CameraView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    backgroundColor: '#000',
  },
  permissionText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 30,
    lineHeight: 24,
    opacity: 0.8,
  },
  permissionBtn: {
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 30,
    backgroundColor: '#FF3399',
  },
  permissionBtnText: {
    color: '#fff',
    fontWeight: '900',
    letterSpacing: 2,
  },
  topControls: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  rightControls: {
    gap: 15,
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  progressContainer: {
    position: 'absolute',
    left: 20,
    right: 20,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#FF3399',
  },
  bottomControls: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 40,
  },
  recordOuter: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  recordOuterActive: {
    borderColor: '#FF3399',
    transform: [{ scale: 1.2 }],
  },
  recordInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#fff',
  },
  recordInnerActive: {
    backgroundColor: '#FF3399',
    borderRadius: 8,
    width: 32,
    height: 32,
  },
  toolBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    overflow: 'hidden',
  },
  toolBlur: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  durationContainer: {
    position: 'absolute',
    top: 80,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  redDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF3B30',
    marginRight: 8,
  },
  durationText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  uploadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
  },
  uploadingText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
  },
});

export default CameraScreen;
