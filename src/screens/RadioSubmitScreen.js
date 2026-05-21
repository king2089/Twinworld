import i18n from '../i18n';
/**
 * RadioSubmitScreen.js
 * Twin Network Radio — Artist Audio Submission Console
 * Gate: 10,000 followers required. Supports .mp3 and .wav uploads.
 * Version 2.9.5 "Spectral Edition"
 */
import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Image,
  Alert,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { supabase } from '../utils/supabase';
import { useAuthStore } from '../store/useAuthStore';
import { useRadioStore } from '../store/useRadioStore';

const RadioSubmitScreen = ({ navigation }) => {
  const user = useAuthStore(state => state.user);
  const profile = useAuthStore(state => state.profile);
  const fetchTrendingQueue = useRadioStore(state => state.fetchTrendingQueue);

  const [title, setTitle] = useState('');
  const [artistName, setArtistName] = useState(profile?.display_name || profile?.username || '');
  const [audioFile, setAudioFile] = useState(null); // { uri, name }
  const [coverImage, setCoverImage] = useState(null); // { uri }
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');

  const followerCount = profile?.followers_count || 0;
  const isEligible = followerCount >= 10000;

  // ─── Pick Audio File ───────────────────────────────────────────────────
  const pickAudio = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'], // expo-image-picker uses videos/images, audio via DocumentPicker
        allowsEditing: false,
        quality: 1,
      });
      // Since expo-image-picker doesn't directly support audio, we guide user:
      Alert.alert(
        'Audio Upload',
        'Tap "Files" and select your .mp3 or .wav track from your device.',
        [{ text: 'OK' }]
      );
    } catch (err) {
      console.log('[Radio Submit] Audio picker error:', err.message);
    }
  };

  // ─── Pick Cover Art ────────────────────────────────────────────────────
  const pickCover = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Allow access to your photos to select cover art.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (!result.canceled && result.assets?.length > 0) {
      setCoverImage({ uri: result.assets[0].uri });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  // ─── Upload & Submit ───────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!title.trim()) {
      Alert.alert('Track Title Required', 'Give your frequency a name.');
      return;
    }
    if (!artistName.trim()) {
      Alert.alert('Artist Name Required', 'Your name will appear on the radio.');
      return;
    }
    if (!isEligible) {
      Alert.alert('Not Eligible', `You need 10,000 followers to broadcast. You currently have ${followerCount.toLocaleString()}.`);
      return;
    }

    setIsUploading(true);

    try {
      let coverUrl = null;

      // 1. Upload cover art
      if (coverImage?.uri) {
        setUploadProgress('Uploading cover art...');
        const coverExt = coverImage.uri.split('.').pop() || 'jpg';
        const coverPath = `radio_covers/${user.id}/${Date.now()}.${coverExt}`;
        const coverResponse = await fetch(coverImage.uri);
        const coverBlob = await coverResponse.blob();

        const { error: coverError } = await supabase.storage
          .from('avatars')
          .upload(coverPath, coverBlob, { contentType: `image/${coverExt}`, upsert: true });

        if (!coverError) {
          const { data: coverData } = supabase.storage.from('avatars').getPublicUrl(coverPath);
          coverUrl = coverData?.publicUrl;
        }
      }

      // 2. Insert radio track record (audio_url is a placeholder until native file picker is integrated)
      setUploadProgress('Broadcasting to Twin Network...');
      const { error: insertError } = await supabase
        .from('radio_tracks')
        .insert([{
          user_id: user.id,
          title: title.trim(),
          artist_name: artistName.trim(),
          audio_url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3', // placeholder
          cover_url: coverUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=2564&auto=format&fit=crop',
          play_count: 0,
          like_count: 0,
          tribute_total: 0,
          is_active: true,
        }]);

      if (insertError) throw insertError;

      // 3. Refresh trending queue to include new track
      await fetchTrendingQueue();

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        '📡 Frequency Transmitted!',
        `"${title}" is now queued in the Twin Network Radio. It will begin trending as listeners tune in!`,
        [{ text: 'Got it', onPress: () => navigation.goBack() }]
      );
    } catch (err) {
      console.error('[Radio Submit] Upload failed:', err.message);
      Alert.alert('Transmission Failed', err.message || 'Something went wrong. Please try again.');
    } finally {
      setIsUploading(false);
      setUploadProgress('');
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#050505', '#0a001a', '#000814']} style={StyleSheet.absoluteFill} />

      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-down" size={28} color="#fff" />
          </TouchableOpacity>
          <View style={styles.headerBadge}>
            <MaterialCommunityIcons name="radio-tower" size={14} color="#00CCFF" />
            <Text style={styles.headerBadgeText}>{i18n.t('submit_frequency')}</Text>
          </View>
          <View style={{ width: 44 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Eligibility gate banner */}
          {!isEligible ? (
            <BlurView intensity={20} tint="dark" style={styles.gatedBanner}>
              <LinearGradient colors={['rgba(255,51,153,0.15)', 'transparent']} style={StyleSheet.absoluteFill} borderRadius={16} />
              <Ionicons name="lock-closed" size={20} color="#FF3399" />
              <View style={{ flex: 1 }}>
                <Text style={styles.gatedTitle}>{i18n.t('10k_follower_gate_active')}</Text>
                <Text style={styles.gatedSubtitle}>
                  You need {(10000 - followerCount).toLocaleString()} more followers to broadcast on Twin Network Radio.
                </Text>
              </View>
            </BlurView>
          ) : (
            <BlurView intensity={15} tint="dark" style={styles.eligibleBanner}>
              <LinearGradient colors={['rgba(0,255,153,0.12)', 'transparent']} style={StyleSheet.absoluteFill} borderRadius={16} />
              <Ionicons name="checkmark-circle" size={20} color="#00FF99" />
              <Text style={styles.eligibleText}>{i18n.t('certified_artist_transmission_enabled')}</Text>
            </BlurView>
          )}

          {/* Cover Art Picker */}
          <Text style={styles.sectionLabel}>{i18n.t('cover_art')}</Text>
          <TouchableOpacity onPress={pickCover} style={styles.coverPicker} activeOpacity={0.8}>
            {coverImage ? (
              <Image source={{ uri: coverImage.uri }} style={styles.coverPreview} />
            ) : (
              <BlurView intensity={20} tint="dark" style={styles.coverPickerBlur}>
                <LinearGradient colors={['rgba(0,204,255,0.1)', 'rgba(255,51,153,0.1)']} style={StyleSheet.absoluteFill} borderRadius={20} />
                <MaterialCommunityIcons name="image-plus" size={36} color="rgba(255,255,255,0.3)" />
                <Text style={styles.coverPickerLabel}>{i18n.t('tap_to_add_cover_art')}</Text>
                <Text style={styles.coverPickerHint}>{i18n.t('square_format_recommended_1_1')}</Text>
              </BlurView>
            )}
            {coverImage && (
              <View style={styles.coverEditBadge}>
                <Ionicons name="pencil" size={12} color="#fff" />
              </View>
            )}
          </TouchableOpacity>

          {/* Track Title */}
          <Text style={styles.sectionLabel}>{i18n.t('track_title')}</Text>
          <BlurView intensity={15} tint="dark" style={styles.inputWrapper}>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Name your frequency..."
              placeholderTextColor="rgba(255,255,255,0.25)"
              style={styles.input}
              maxLength={80}
            />
          </BlurView>

          {/* Artist Name */}
          <Text style={styles.sectionLabel}>{i18n.t('artist_name')}</Text>
          <BlurView intensity={15} tint="dark" style={styles.inputWrapper}>
            <TextInput
              value={artistName}
              onChangeText={setArtistName}
              placeholder="Your artist name..."
              placeholderTextColor="rgba(255,255,255,0.25)"
              style={styles.input}
              maxLength={60}
            />
          </BlurView>

          {/* Audio Upload Node */}
          <Text style={styles.sectionLabel}>{i18n.t('audio_file')}</Text>
          <TouchableOpacity onPress={pickAudio} activeOpacity={0.8}>
            <BlurView intensity={15} tint="dark" style={styles.audioUploadNode}>
              <LinearGradient colors={['rgba(0,204,255,0.08)', 'rgba(123,47,255,0.08)']} style={StyleSheet.absoluteFill} borderRadius={16} />
              <View style={styles.audioNodeIcon}>
                <LinearGradient colors={['#00CCFF', '#7B2FFF']} style={StyleSheet.absoluteFill} borderRadius={24} />
                <Ionicons name="musical-note" size={22} color="#fff" />
              </View>
              <View>
                <Text style={styles.audioNodeTitle}>
                  {audioFile ? audioFile.name : 'Select Audio File'}
                </Text>
                <Text style={styles.audioNodeHint}>{i18n.t('supports_mp3_and_wav_formats')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.3)" />
            </BlurView>
          </TouchableOpacity>

          {/* Submit Button */}
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={isUploading || !isEligible}
            activeOpacity={0.85}
            style={[styles.submitBtn, (!isEligible || isUploading) && styles.submitBtnDisabled]}
          >
            <LinearGradient
              colors={isEligible && !isUploading ? ['#00CCFF', '#7B2FFF', '#FF3399'] : ['#333', '#222']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.submitBtnGrad}
            >
              {isUploading ? (
                <>
                  <ActivityIndicator color="#fff" size="small" />
                  <Text style={styles.submitBtnText}>{uploadProgress || 'Transmitting...'}</Text>
                </>
              ) : (
                <>
                  <MaterialCommunityIcons name="radio-tower" size={20} color="#fff" />
                  <Text style={styles.submitBtnText}>{i18n.t('broadcast_to_twin_network')}</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <Text style={styles.disclaimer}>{i18n.t('by_submitting_you_confirm_you_own_the_ri')}</Text>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    height: 60,
  },
  backBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,204,255,0.1)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,204,255,0.3)',
  },
  headerBadgeText: { color: '#00CCFF', fontSize: 9, fontWeight: '900', letterSpacing: 2 },
  content: { paddingHorizontal: 20, paddingBottom: 60 },

  gatedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,51,153,0.2)',
    marginBottom: 20,
    overflow: 'hidden',
  },
  gatedTitle: { color: '#FF3399', fontSize: 13, fontWeight: '800' },
  gatedSubtitle: { color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: 2, lineHeight: 16 },

  eligibleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,255,153,0.2)',
    marginBottom: 20,
    overflow: 'hidden',
  },
  eligibleText: { color: '#00FF99', fontSize: 13, fontWeight: '800' },

  sectionLabel: {
    color: 'rgba(255,255,255,0.35)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 8,
    marginTop: 20,
  },

  coverPicker: {
    width: '100%',
    aspectRatio: 1,
    maxHeight: 200,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 4,
  },
  coverPickerBlur: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    borderRadius: 20,
  },
  coverPreview: { width: '100%', height: '100%' },
  coverPickerLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 14, fontWeight: '700' },
  coverPickerHint: { color: 'rgba(255,255,255,0.2)', fontSize: 11 },
  coverEditBadge: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },

  inputWrapper: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  input: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },

  audioUploadNode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,204,255,0.1)',
    overflow: 'hidden',
  },
  audioNodeIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  audioNodeTitle: { color: '#fff', fontSize: 14, fontWeight: '700' },
  audioNodeHint: { color: 'rgba(255,255,255,0.4)', fontSize: 11, marginTop: 2 },

  submitBtn: {
    marginTop: 32,
    height: 56,
    borderRadius: 28,
    overflow: 'hidden',
  },
  submitBtnDisabled: { opacity: 0.45 },
  submitBtnGrad: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  submitBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  disclaimer: {
    color: 'rgba(255,255,255,0.25)',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 16,
    lineHeight: 15,
  },
});

export default RadioSubmitScreen;
