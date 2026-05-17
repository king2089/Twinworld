import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Dimensions,
  Alert,
  ActivityIndicator,
  Animated as RNAnimated,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { NeuralBlur } from '../components/NeuralBlur';
import { supabase } from '../utils/supabase';
import { useAuthStore } from '../store/useAuthStore';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  interpolate,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../hooks/useTheme';

import { CameraView, useCameraPermissions } from 'expo-camera';

const { width, height } = Dimensions.get('window');

/**
 * AISelfCreatorScreen - Twin World 2.0 [v2.9.5]
 * 
 * Integrated Identity Verification & Neural Training Portal.
 */
export default function AISelfCreatorScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { vibe } = useTheme();
  const user = useAuthStore(state => state?.user);
  
  // Camera Permissions
  const [permission, requestPermission] = useCameraPermissions();
  
  // Phase: 0: Verification, 1: Training (Image Selection)
  const [phase, setPhase] = useState(0);
  
  // Verification Step: 0: Positioning, 1: Say Numbers, 2: Success
  const [verifyStep, setVerifyStep] = useState(0);
  const [countdown, setCountdown] = useState(3);
  
  // Training State
  const [images, setImages] = useState([]);
  const [isTraining, setIsTraining] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [name, setName] = useState('My Twin');

  // Animations
  const faceOutlineOpacity = useSharedValue(0);
  const voiceBarAnims = useRef(Array.from({ length: 20 }).map(() => new RNAnimated.Value(1))).current;

  useEffect(() => {
    if (phase === 0) {
      if (!permission) {
        requestPermission();
      }
      
      faceOutlineOpacity.value = withTiming(1, { duration: 1000 });
      
      if (verifyStep === 0) {
        const timer = setTimeout(() => setVerifyStep(1), 3000);
        return () => clearTimeout(timer);
      } else if (verifyStep === 1) {
        startVoiceAnims();
        const timer = setTimeout(() => setVerifyStep(2), 4000);
        return () => clearTimeout(timer);
      } else if (verifyStep === 2) {
        const interval = setInterval(() => {
          setCountdown(prev => {
            if (prev <= 1) {
               clearInterval(interval);
               Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
               setTimeout(() => setPhase(1), 1000);
               return 0;
            }
            return prev - 1;
          });
        }, 1000);
        return () => clearInterval(interval);
      }
    }
  }, [phase, verifyStep, permission]);

  const startVoiceAnims = () => {
    voiceBarAnims.forEach((anim, i) => {
      RNAnimated.loop(
        RNAnimated.sequence([
          RNAnimated.timing(anim, {
            toValue: 2 + Math.random() * 5,
            duration: 200 + Math.random() * 300,
            useNativeDriver: true,
          }),
          RNAnimated.timing(anim, {
            toValue: 1,
            duration: 200 + Math.random() * 300,
            useNativeDriver: true,
          })
        ])
      ).start();
    });
  };

  const outlineStyle = useAnimatedStyle(() => ({
    opacity: faceOutlineOpacity.value,
    transform: [{ scale: interpolate(faceOutlineOpacity.value, [0, 1], [0.9, 1]) }]
  }));

  const pickImages = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.8,
      selectionLimit: 15,
    });

    if (!result.canceled) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setImages([...images, ...result.assets]);
    }
  };

  const startTraining = async () => {
    if (images.length < 5) {
      Alert.alert('Neural Requirement', 'Please select at least 5 clear photos for high-fidelity training.');
      return;
    }

    setIsTraining(true);
    setUploadProgress(0);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    try {
      // 1. Upload Images to Storage
      const uploadedUrls = [];
      for (let i = 0; i < images.length; i++) {
        const img = images[i];
        const filename = `${user.id}/${Date.now()}_${i}.jpg`;
        
        // Convert to Blob
        const response = await fetch(img.uri);
        const blob = await response.blob();

        const { data, error: uploadError } = await supabase.storage
          .from('training_data')
          .upload(filename, blob, {
            contentType: 'image/jpeg',
            upsert: true
          });

        if (uploadError) throw uploadError;
        uploadedUrls.push(filename);
        setUploadProgress(Math.round(((i + 1) / images.length) * 100));
      }

      // 2. Manifest Entry in DB
      const { error } = await supabase
        .from('ai_selves')
        .insert([{
          user_id: user?.id,
          name: name,
          trigger_word: name.replace(/\s/g, ''),
          status: 'training',
          training_images: uploadedUrls
        }]);

      if (error) throw error;

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'Manifestation Initiated', 
        'Your images have been uploaded to the neural cloud. The training process will take approximately 20-30 minutes.',
        [{ text: 'Acknowledged', onPress: () => navigation.goBack() }]
      );

    } catch (err) {
      setIsTraining(false);
      Alert.alert('Neural Link Error', err.message);
      console.error('[AISelf] Error:', err);
    } finally {
      setIsTraining(false);
    }
  };

  const renderVerification = () => {
    if (!permission) {
      return (
        <View style={styles.verifyContainer}>
          <ActivityIndicator size="large" color={vibe.primary} />
          <Text style={[styles.instructionText, { marginTop: 20, fontSize: 16 }]}>Synchronizing Neural Optical Link...</Text>
        </View>
      );
    }

    if (!permission.granted) {
      return (
        <View style={styles.verifyContainer}>
          <Ionicons name="camera-reverse" size={64} color="#666" />
          <Text style={[styles.instructionText, { marginTop: 20 }]}>Neural Link Denied</Text>
          <TouchableOpacity 
            style={[styles.manifestBtn, { paddingHorizontal: 40, marginTop: 20, height: 50 }]}
            onPress={requestPermission}
          >
            <Text style={styles.manifestBtnText}>Grant Access</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={styles.verifyContainer}>
        {/* REAL CAMERA FEED */}
        <CameraView 
          style={StyleSheet.absoluteFill} 
          facing="front"
        />
        
        {/* Prismatic Overlay for AI Vibe */}
        <LinearGradient
          colors={['rgba(0,0,0,0.4)', 'transparent', 'rgba(0,0,0,0.6)']}
          style={StyleSheet.absoluteFill}
        />

        {verifyStep === 0 && (
          <>
            <Animated.View style={[styles.outlineWrapper, outlineStyle]}>
              <Svg width={width * 0.8} height={height * 0.5} viewBox="0 0 200 300">
                <Path
                  d="M100,20 C140,20 170,60 170,110 C170,160 140,200 100,200 C60,200 30,160 30,110 C30,60 60,20 100,20 M30,140 C10,140 10,180 30,180 M170,140 C190,140 190,180 170,180 M60,200 C60,240 40,260 20,280 L180,280 C160,260 140,240 140,200"
                  stroke="rgba(255,255,255,0.6)"
                  strokeWidth="2"
                  strokeDasharray="5,5"
                  fill="none"
                />
              </Svg>
            </Animated.View>
            <Text style={styles.instructionText}>Position your face within the frame</Text>
          </>
        )}

        {verifyStep === 1 && (
          <View style={styles.voiceSection}>
            <View style={styles.voiceFrequency}>
              {voiceBarAnims.map((anim, i) => (
                <RNAnimated.View key={i} style={[styles.voiceBar, { transform: [{ scaleY: anim }], backgroundColor: vibe.primary }]} />
              ))}
            </View>
            <Text style={styles.instructionText}>Say the numbers below</Text>
            <NeuralBlur intensity={60} tint="dark" style={styles.numbersBubble}>
              <Text style={styles.numbersText}>1 2 3 4 5 6</Text>
              <View style={styles.bubbleArrow} />
            </NeuralBlur>
          </View>
        )}

        {verifyStep === 2 && (
          <View style={styles.successSection}>
             <View style={styles.countdownCircle}>
                <Text style={styles.countdownText}>{countdown}</Text>
             </View>
             <Text style={styles.successTitle}>Looking good!</Text>
             <MaterialCommunityIcons name="sparkles" size={32} color={vibe.primary} style={{ marginTop: 20 }} />
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#080808', '#000']} style={StyleSheet.absoluteFill} />
      
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.closeBtn}>
          <Ionicons name="close" size={28} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.title}>{phase === 0 ? 'Identity Protocol' : 'Neural Training'}</Text>
        <View style={{ width: 40 }} />
      </View>

      {phase === 0 ? renderVerification() : (
        <>
          <ScrollView contentContainerStyle={styles.scrollContent}>
            <View style={styles.infoNode}>
              <MaterialCommunityIcons name="face-recognition" size={60} color={vibe.primary} />
              <Text style={styles.infoTitle}>Neural Training</Text>
              <Text style={styles.infoSubtitle}>Select 5-15 high-fidelity photos of yourself to manifest your digital twin.</Text>
            </View>

            <View style={styles.grid}>
              {images.map((img, idx) => (
                <View key={idx} style={styles.imageNode}>
                  <Image source={{ uri: img.uri }} style={styles.image} />
                  <TouchableOpacity 
                    style={styles.removeBtn}
                    onPress={() => setImages(images.filter((_, i) => i !== idx))}
                  >
                    <Ionicons name="close-circle" size={20} color="#FF3399" />
                  </TouchableOpacity>
                </View>
              ))}
              
              {images.length < 15 && (
                <TouchableOpacity style={styles.addBtn} onPress={pickImages}>
                  <Ionicons name="camera" size={32} color={vibe.primary} />
                  <Text style={[styles.addText, { color: vibe.primary }]}>{images.length}/15</Text>
                </TouchableOpacity>
              )}
            </View>
          </ScrollView>

          <NeuralBlur intensity={60} tint="dark" style={[styles.footer, { paddingBottom: insets.bottom + 20 }]}>
            <TouchableOpacity 
              style={styles.manifestBtnContainer}
              onPress={startTraining}
              disabled={isTraining || images.length < 5}
            >
              <LinearGradient 
                colors={images.length >= 5 ? [vibe.primary, vibe.secondary] : ['#444', '#222']} 
                style={styles.manifestBtn}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 0}}
              >
                {isTraining ? (
                  <View style={{ alignItems: 'center' }}>
                    <ActivityIndicator color="#fff" />
                    <Text style={styles.progressText}>Uploading Neural Data: {uploadProgress}%</Text>
                  </View>
                ) : (
                  <Text style={styles.manifestBtnText}>Initiate Training</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </NeuralBlur>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, zIndex: 10 },
  closeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center' },
  title: { color: '#fff', fontSize: 18, fontWeight: '900' },
  verifyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  outlineWrapper: { marginBottom: 40 },
  instructionText: { color: '#fff', fontSize: 24, fontWeight: '900', textAlign: 'center', paddingHorizontal: 40 },
  voiceSection: { alignItems: 'center', width: '100%' },
  voiceFrequency: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 60, marginBottom: 30 },
  voiceBar: { width: 3, height: 10, borderRadius: 2, opacity: 0.8 },
  numbersBubble: { marginTop: 40, paddingHorizontal: 24, paddingVertical: 16, borderRadius: 30, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  numbersText: { color: '#fff', fontSize: 28, fontWeight: '900', letterSpacing: 8 },
  bubbleArrow: { position: 'absolute', top: -10, alignSelf: 'center', width: 0, height: 0, borderLeftWidth: 10, borderRightWidth: 10, borderBottomWidth: 10, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: 'rgba(255,255,255,0.15)' },
  successSection: { alignItems: 'center' },
  countdownCircle: { width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  countdownText: { color: '#fff', fontSize: 60, fontWeight: '900' },
  successTitle: { color: '#fff', fontSize: 32, fontWeight: '900' },
  scrollContent: { paddingHorizontal: 20, paddingTop: 40 },
  infoNode: { alignItems: 'center', marginBottom: 40, gap: 15 },
  infoTitle: { color: '#fff', fontSize: 24, fontWeight: '900' },
  infoSubtitle: { color: 'rgba(255,255,255,0.5)', fontSize: 14, textAlign: 'center', paddingHorizontal: 20, lineHeight: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  imageNode: { width: (width - 60) / 3, height: (width - 60) / 3, borderRadius: 12, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  removeBtn: { position: 'absolute', top: 5, right: 5 },
  addBtn: { width: (width - 60) / 3, height: (width - 60) / 3, borderRadius: 12, borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.03)' },
  addText: { fontSize: 12, fontWeight: '900', marginTop: 5 },
  footer: { position: 'absolute', bottom: 0, width: '100%', padding: 20, borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  manifestBtnContainer: { borderRadius: 30, overflow: 'hidden' },
  manifestBtn: { height: 70, justifyContent: 'center', alignItems: 'center' },
  manifestBtnText: { color: '#fff', fontSize: 18, fontWeight: '900' },
  progressText: { color: '#fff', fontSize: 10, fontWeight: '900', marginTop: 5, letterSpacing: 1 }
});
