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
  ActivityIndicator,
  FlatList
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useAudioPlayer } from 'expo-audio';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../store/useAuthStore';
import { useVideoStore } from '../store/useVideoStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width, height } = Dimensions.get('window');

/**
 * Camera 2.0: Next Generation Neural Manifestation Node
 * Fully rebuilt for architectural stability and visual parity.
 */
const CameraScreen = ({ navigation, route }) => {
  const { user, profile } = useAuthStore();
  const { postVideo } = useVideoStore();
  const insets = useSafeAreaInsets();
  
  const selectedMusic = route.params?.selectedMusic || null;
  
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraType, setCameraType] = useState('back');
  const [flash, setFlash] = useState('off');
  const [isRecording, setIsRecording] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [activeFilter, setActiveFilter] = useState('NORMAL');
  const [zoom, setZoom] = useState(0);
  
  const FILTERS = [
    { id: 'NORMAL', label: 'NORMAL', icon: 'circle-outline', color: '#fff' },
    { id: 'NEURAL', label: 'NEURAL', icon: 'brain', color: '#00CCFF' },
    { id: 'VIBE', label: 'VIBE', icon: 'heart', color: '#FF3399' },
    { id: 'CYBER', label: 'CYBER', icon: 'flash', color: '#00FF99' },
    { id: 'PRISM', label: 'PRISM', icon: 'camera', color: '#FFD700' },
  ];

  const cameraRef = useRef(null);
  const recordingTimer = useRef(null);
  const progressAnim = useRef(new Animated.Value(0)).current;

  // Sound manifestation for recording handshake
  const startSound = useAudioPlayer(require('../../assets/soundreality-telephone-ring-129620.mp3'));

  useEffect(() => {
    // Feature 5: Startup Silence Guard
    try {
      if (startSound) {
        startSound.pause();
      }
    } catch (err) {
      console.warn('[Camera] Audio Guard bypassed: Native object not ready.');
    }
  }, [startSound]);

  useEffect(() => {
    if (!permission) requestPermission();
  }, []);

  useEffect(() => {
    if (isRecording) {
      recordingTimer.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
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

  const startRecording = async () => {
    if (!cameraRef.current || isRecording || isPreparing) return;
    
    setIsPreparing(true);
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      
      try {
        startSound.play();
      } catch (e) {
        console.warn('[Camera] Audio play bypassed.');
      }
      
      await new Promise(resolve => setTimeout(resolve, 800));
      
      if (!isPreparing) return;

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
      console.error('[Camera] Recording Failed:', err.message);
      setIsRecording(false);
    } finally {
      setIsPreparing(false);
    }
  };

  const stopRecording = async () => {
    setIsPreparing(false);
    if (!cameraRef.current || !isRecording) return;
    
    try {
      cameraRef.current.stopRecording();
      setIsRecording(false);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (err) {
      console.warn('[Camera] Stop recording bypassed:', err.message);
    }
  };

  const handleVideoCaptured = async (uri) => {
    setIsUploading(true);
    try {
      const locationTag = 'NEURAL_NODE_01';
      const caption = selectedMusic 
        ? `Vibe synced with ${selectedMusic.title} by ${selectedMusic.artist} @ ${locationTag} 🍀` 
        : `New Vibe manifested @ ${locationTag} 🍀`;

      await postVideo(uri, caption, user.id, profile?.username, selectedMusic);
      navigation.goBack();
    } catch (err) {
      Alert.alert('Upload Error', 'Neural uplink failed.');
    } finally {
      setIsUploading(false);
    }
  };

  if (!permission || !permission.granted) return <View style={styles.container} />;

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      
      <CameraView 
        ref={cameraRef}
        style={StyleSheet.absoluteFill} 
        facing={cameraType}
        enableTorch={flash === 'on'}
        mode="video"
        zoom={zoom}
      />

      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        
        {/* Top Floating Command Bar */}
        <View style={[styles.topIslandContainer, { top: insets.top + 20 }]}>
          <BlurView intensity={60} tint="dark" style={styles.topIsland}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.islandBtn}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
            
            <View style={styles.islandDivider} />
            
            <View style={styles.telemetryContainer}>
              <Text style={styles.telemetryLabel}>NEURAL_LINK</Text>
              <View style={styles.telemetryRow}>
                <View style={styles.activeDot} />
                <Text style={styles.telemetryValue}>60 FPS</Text>
              </View>
            </View>

            <View style={styles.islandDivider} />

            <View style={styles.topIslandRight}>
              <TouchableOpacity onPress={toggleCameraType} style={styles.islandBtn}>
                <Ionicons name="camera-reverse-outline" size={22} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setFlash(f => f === 'on' ? 'off' : 'on')} style={styles.islandBtn}>
                <Ionicons name={flash === 'on' ? "flash" : "flash-off"} size={20} color={flash === 'on' ? "#00CCFF" : "#fff"} />
              </TouchableOpacity>
            </View>
          </BlurView>
        </View>

        {/* Neural Focus Frame */}
        <View style={styles.focusFrameContainer} pointerEvents="none">
          <View style={[styles.focusCorner, styles.topLeft]} />
          <View style={[styles.focusCorner, styles.topRight]} />
          <View style={[styles.focusCorner, styles.bottomLeft]} />
          <View style={[styles.focusCorner, styles.bottomRight]} />
          {isRecording && <View style={styles.recordingPulse} />}
        </View>

        {/* Bottom Tool Manifest */}
        <View style={[styles.bottomIslandContainer, { bottom: insets.bottom + 40 }]}>
          
          <TouchableOpacity 
            style={styles.manifestToolBtn}
            onPress={() => navigation.navigate('MusicPicker')}
          >
            <BlurView intensity={80} tint="dark" style={styles.manifestToolBlur}>
              {selectedMusic ? (
                <Image source={{ uri: selectedMusic.cover }} style={styles.manifestMusicCover} />
              ) : (
                <Ionicons name="musical-notes" size={22} color="#fff" />
              )}
              {selectedMusic && <View style={styles.musicActiveGlow} />}
            </BlurView>
            <Text style={styles.toolLabel}>VIBE</Text>
          </TouchableOpacity>

          <View style={styles.recordOrbContainer}>
            <TouchableOpacity 
              style={[styles.recordOrbOuter, isRecording && styles.recordOrbActive]}
              onPressIn={startRecording}
              onPressOut={stopRecording}
              activeOpacity={1}
            >
              <View style={[styles.recordOrbInner, isRecording && styles.recordOrbInnerActive]}>
                {isRecording && <View style={styles.recordingSquare} />}
              </View>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.manifestToolBtn} onPress={() => setShowFilters(!showFilters)}>
            <BlurView intensity={80} tint="dark" style={styles.manifestToolBlur}>
              <Ionicons name="sparkles" size={22} color={showFilters ? "#00CCFF" : "#fff"} />
            </BlurView>
            <Text style={styles.toolLabel}>GATES</Text>
          </TouchableOpacity>

        </View>

        {/* Zoom & Filters Overlay */}
        <View style={[styles.hudContainer, { bottom: insets.bottom + 150 }]}>
          {showFilters && (
            <FlatList
              horizontal
              data={FILTERS}
              keyExtractor={item => item.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterList}
              renderItem={({ item }) => (
                <TouchableOpacity 
                  style={[styles.filterItem, activeFilter === item.id && { borderColor: item.color }]}
                  onPress={() => setActiveFilter(item.id)}
                >
                  <BlurView intensity={40} tint="dark" style={styles.filterBlur}>
                    <MaterialCommunityIcons name={item.icon} size={20} color={activeFilter === item.id ? item.color : "#fff"} />
                    <Text style={[styles.filterLabel, activeFilter === item.id && { color: item.color }]}>{item.label}</Text>
                  </BlurView>
                </TouchableOpacity>
              )}
            />
          )}

          <View style={styles.zoomHud}>
            <TouchableOpacity onPress={() => setZoom(prev => Math.max(0, prev - 0.1))} style={styles.zoomControl}>
              <Ionicons name="remove" size={18} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.zoomValue}>{(zoom * 5 + 1).toFixed(1)}X</Text>
            <TouchableOpacity onPress={() => setZoom(prev => Math.min(1, prev + 0.1))} style={styles.zoomControl}>
              <Ionicons name="add" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {isRecording && (
          <View style={[styles.durationHud, { top: insets.top + 100 }]}>
            <Text style={styles.durationHudText}>
              {Math.floor(recordingDuration / 60)}:{(recordingDuration % 60).toString().padStart(2, '0')}
            </Text>
            <Text style={styles.durationHudLabel}>/ 00:30</Text>
          </View>
        )}

        {isUploading && (
          <BlurView intensity={90} tint="dark" style={StyleSheet.absoluteFill}>
            <View style={styles.uploadingContainer}>
              <ActivityIndicator size="large" color="#00CCFF" />
              <Text style={styles.uploadingText}>MANIFESTING NEURAL BUNDLE...</Text>
            </View>
          </BlurView>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  topIslandContainer: { position: 'absolute', left: 20, right: 20, alignItems: 'center', zIndex: 100 },
  topIsland: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: 15, 
    paddingVertical: 10, 
    borderRadius: 30, 
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderWidth: 1, 
    borderColor: 'rgba(255,255,255,0.15)',
    gap: 15
  },
  islandBtn: { padding: 5 },
  islandDivider: { width: 1, height: 20, backgroundColor: 'rgba(255,255,255,0.2)' },
  telemetryContainer: { minWidth: 80 },
  telemetryLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  telemetryRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#00FF99' },
  telemetryValue: { color: '#fff', fontSize: 10, fontWeight: '700' },
  topIslandRight: { flexDirection: 'row', alignItems: 'center', gap: 15 },

  focusFrameContainer: { position: 'absolute', top: height / 2 - 120, left: width / 2 - 120, width: 240, height: 240 },
  focusCorner: { position: 'absolute', width: 20, height: 20, borderColor: 'rgba(255,255,255,0.3)' },
  topLeft: { top: 0, left: 0, borderTopWidth: 2, borderLeftWidth: 2 },
  topRight: { top: 0, right: 0, borderTopWidth: 2, borderRightWidth: 2 },
  bottomLeft: { bottom: 0, left: 0, borderBottomWidth: 2, borderLeftWidth: 2 },
  bottomRight: { bottom: 0, right: 0, borderBottomWidth: 2, borderRightWidth: 2 },
  recordingPulse: { width: '100%', height: '100%', borderWidth: 1, borderColor: 'rgba(255, 51, 153, 0.4)', borderRadius: 10 },

  bottomIslandContainer: { position: 'absolute', left: 40, right: 40, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  manifestToolBtn: { alignItems: 'center', gap: 8 },
  manifestToolBlur: { width: 56, height: 56, borderRadius: 28, overflow: 'hidden', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  manifestMusicCover: { width: '100%', height: '100%' },
  musicActiveGlow: { position: 'absolute', top: -2, right: -2, width: 10, height: 10, borderRadius: 5, backgroundColor: '#00CCFF' },
  toolLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  recordOrbContainer: { width: 100, height: 100, justifyContent: 'center', alignItems: 'center' },
  recordOrbOuter: { width: 88, height: 88, borderRadius: 44, borderWidth: 4, borderColor: '#fff', justifyContent: 'center', alignItems: 'center' },
  recordOrbActive: { borderColor: '#FF3399', transform: [{ scale: 1.1 }] },
  recordOrbInner: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center' },
  recordOrbInnerActive: { backgroundColor: '#FF3399', transform: [{ scale: 0.5 }], borderRadius: 10 },
  recordingSquare: { width: 24, height: 24, backgroundColor: '#fff', borderRadius: 4 },

  hudContainer: { position: 'absolute', left: 0, right: 0, gap: 20 },
  filterList: { paddingHorizontal: 20, gap: 12 },
  filterItem: { width: 70, height: 70, borderRadius: 15, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  filterBlur: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 4 },
  filterLabel: { color: '#fff', fontSize: 8, fontWeight: '900' },
  zoomHud: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.7)', borderRadius: 25, paddingHorizontal: 12, paddingVertical: 6, gap: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  zoomControl: { width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  zoomValue: { color: '#00CCFF', fontSize: 14, fontWeight: '900', minWidth: 40, textAlign: 'center' },

  durationHud: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'baseline', gap: 4, paddingHorizontal: 15, paddingVertical: 8, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.6)' },
  durationHudText: { color: '#fff', fontSize: 26, fontWeight: '200' },
  durationHudLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: '700' },
  uploadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 20 },
  uploadingText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 2 }
});

export default CameraScreen;
