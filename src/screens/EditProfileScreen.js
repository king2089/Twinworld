import i18n from '../i18n';
import React, { useState, useEffect, useRef } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  Image, 
  ActivityIndicator, 
  Alert,
  ScrollView,
  StatusBar,
  Animated,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
  Modal
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuthStore } from '../store/useAuthStore';
import { supabase } from '../utils/supabase';
import { neuralSecurityService } from '../services/neuralSecurityService';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
const YEARS = Array.from({ length: 80 }, (_, i) => String(2020 - i)); // 1940 to 2020

const NeuralDatePickerModal = ({ visible, onClose, value, onSelect }) => {
  const parts = value ? value.split('-') : [];
  const initialYear = parts[0] || '2000';
  const initialMonth = parts[1] ? MONTHS[parseInt(parts[1], 10) - 1] : 'JAN';
  const initialDay = parts[2] || '01';

  const [selectedYear, setSelectedYear] = useState(initialYear);
  const [selectedMonth, setSelectedMonth] = useState(initialMonth);
  const [selectedDay, setSelectedDay] = useState(initialDay);

  const monthRef = useRef(null);
  const dayRef = useRef(null);
  const yearRef = useRef(null);

  useEffect(() => {
    if (value) {
      const p = value.split('-');
      if (p.length === 3) {
        setSelectedYear(p[0]);
        setSelectedMonth(MONTHS[parseInt(p[1], 10) - 1] || 'JAN');
        setSelectedDay(p[2]);
      }
    }
  }, [value]);

  useEffect(() => {
    if (visible) {
      setTimeout(() => {
        const mIdx = MONTHS.indexOf(selectedMonth);
        const dIdx = DAYS.indexOf(selectedDay);
        const yIdx = YEARS.indexOf(selectedYear);

        if (mIdx >= 0) monthRef.current?.scrollTo({ y: mIdx * 40, animated: false });
        if (dIdx >= 0) dayRef.current?.scrollTo({ y: dIdx * 40, animated: false });
        if (yIdx >= 0) yearRef.current?.scrollTo({ y: yIdx * 40, animated: false });
      }, 100);
    }
  }, [visible]);

  const handleConfirm = () => {
    const monthIndex = MONTHS.indexOf(selectedMonth) + 1;
    const formattedMonth = String(monthIndex).padStart(2, '0');
    const formattedDay = String(selectedDay).padStart(2, '0');
    const formattedDate = `${selectedYear}-${formattedMonth}-${formattedDay}`;
    onSelect(formattedDate);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={pickerStyles.modalContainer}>
        <BlurView intensity={25} tint="dark" style={StyleSheet.absoluteFill}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} />
        </BlurView>
        
        <View style={pickerStyles.sheetContainer}>
          <LinearGradient colors={['rgba(20,20,30,0.95)', 'rgba(5,5,10,0.98)']} style={pickerStyles.sheetGradient} />
          
          <View style={pickerStyles.header}>
            <Text style={pickerStyles.title}>{i18n.t('identity_synchronization')}</Text>
            <Text style={pickerStyles.subtitle}>{i18n.t('select_date_of_birth')}</Text>
          </View>
          
          <View style={pickerStyles.pickerRow}>
            {/* Highlights selected row */}
            <View style={pickerStyles.selectionBar}>
              <LinearGradient colors={['rgba(0, 204, 255, 0.15)', 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
            </View>

            {/* MONTH WHEEL */}
            <View style={pickerStyles.wheelColumn}>
              <Text style={pickerStyles.columnLabel}>{i18n.t('month')}</Text>
              <ScrollView
                ref={monthRef}
                snapToInterval={40}
                decelerationRate="fast"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingVertical: 60 }}
                onMomentumScrollEnd={(e) => {
                  const idx = Math.min(MONTHS.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / 40)));
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedMonth(MONTHS[idx]);
                }}
              >
                {MONTHS.map((m) => (
                  <View key={m} style={pickerStyles.itemContainer}>
                    <Text style={[pickerStyles.itemText, selectedMonth === m && pickerStyles.itemSelectedText]}>{m}</Text>
                  </View>
                ))}
              </ScrollView>
            </View>

            {/* DAY WHEEL */}
            <View style={pickerStyles.wheelColumn}>
              <Text style={pickerStyles.columnLabel}>{i18n.t('day')}</Text>
              <ScrollView
                ref={dayRef}
                snapToInterval={40}
                decelerationRate="fast"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingVertical: 60 }}
                onMomentumScrollEnd={(e) => {
                  const idx = Math.min(DAYS.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / 40)));
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedDay(DAYS[idx]);
                }}
              >
                {DAYS.map((d) => (
                  <View key={d} style={pickerStyles.itemContainer}>
                    <Text style={[pickerStyles.itemText, selectedDay === d && pickerStyles.itemSelectedText]}>{d}</Text>
                  </View>
                ))}
              </ScrollView>
            </View>

            {/* YEAR WHEEL */}
            <View style={pickerStyles.wheelColumn}>
              <Text style={pickerStyles.columnLabel}>{i18n.t('year')}</Text>
              <ScrollView
                ref={yearRef}
                snapToInterval={40}
                decelerationRate="fast"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingVertical: 60 }}
                onMomentumScrollEnd={(e) => {
                  const idx = Math.min(YEARS.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / 40)));
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedYear(YEARS[idx]);
                }}
              >
                {YEARS.map((y) => (
                  <View key={y} style={pickerStyles.itemContainer}>
                    <Text style={[pickerStyles.itemText, selectedYear === y && pickerStyles.itemSelectedText]}>{y}</Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          </View>

          <View style={pickerStyles.footer}>
            <TouchableOpacity style={pickerStyles.cancelBtn} onPress={onClose}>
              <Text style={pickerStyles.cancelBtnText}>{i18n.t('abort')}</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={pickerStyles.confirmBtn} onPress={handleConfirm}>
              <LinearGradient colors={['#00CCFF', '#FF3399']} style={pickerStyles.confirmGradient}>
                <Text style={pickerStyles.confirmBtnText}>{i18n.t('confirm')}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const pickerStyles = StyleSheet.create({
  modalContainer: { flex: 1, justifyContent: 'flex-end' },
  sheetContainer: { height: 350, borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: 'hidden', padding: 20 },
  sheetGradient: { ...StyleSheet.absoluteFillObject, opacity: 0.95 },
  header: { alignItems: 'center', marginBottom: 15 },
  title: { color: 'rgba(255, 255, 255, 0.4)', fontSize: 9, fontWeight: '900', letterSpacing: 2 },
  subtitle: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 1, marginTop: 4 },
  pickerRow: { flexDirection: 'row', height: 160, marginVertical: 10, justifyContent: 'space-between', position: 'relative' },
  selectionBar: { position: 'absolute', top: 60, left: 0, right: 0, height: 40, borderWidth: 1, borderColor: 'rgba(0, 204, 255, 0.25)', borderRadius: 10, pointerEvents: 'none' },
  wheelColumn: { flex: 1, height: '100%', alignItems: 'center' },
  columnLabel: { color: 'rgba(255, 255, 255, 0.3)', fontSize: 9, fontWeight: '900', letterSpacing: 1, marginBottom: 5 },
  itemContainer: { height: 40, justifyContent: 'center', alignItems: 'center', width: '100%' },
  itemText: { color: 'rgba(255, 255, 255, 0.3)', fontSize: 15, fontWeight: '700' },
  itemSelectedText: { color: '#00CCFF', fontSize: 18, fontWeight: '900', textShadowColor: 'rgba(0, 204, 255, 0.5)', textShadowRadius: 8 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', gap: 15, marginTop: 15 },
  cancelBtn: { flex: 1, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)' },
  cancelBtnText: { color: 'rgba(255, 255, 255, 0.5)', fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  confirmBtn: { flex: 1.5, height: 44, borderRadius: 12, overflow: 'hidden' },
  confirmGradient: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  confirmBtnText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 1 }
});

// v2.9.1 "NEURAL_OVERHAUL" Edit Manifest
const EditProfileScreen = ({ navigation }) => {
  const { width } = useWindowDimensions();
  const { user, updateProfile } = useAuthStore();
  const insets = useSafeAreaInsets();
  
  const [username, setUsername] = useState('');
  const [avatar, setAvatar] = useState(null);
  const [avatarExt, setAvatarExt] = useState('jpg');
  const [cover, setCover] = useState(null);
  const [coverExt, setCoverExt] = useState('mp4');
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [vibeColor, setVibeColor] = useState('#00CCFF');
  
  const [isArtist, setIsArtist] = useState(false);
  const [isCreator, setIsCreator] = useState(false);
  const [isGamer, setIsGamer] = useState(false);
  const [isBlogger, setIsBlogger] = useState(false);
  const [isTwinShortCreator, setIsTwinShortCreator] = useState(false);
  const [detectedDeviceTier, setDetectedDeviceTier] = useState('mid-range');
  const [modeUpdatedAt, setModeUpdatedAt] = useState(null);
  const [originalMode, setOriginalMode] = useState('none');
  const [followerCount, setFollowerCount] = useState(0);
  const [pinnedTrackName, setPinnedTrackName] = useState('');
  const [pinnedTrackArtist, setPinnedTrackArtist] = useState('');

  const FOLLOWER_THRESHOLDS = {
    ai_tools: { label: 'AI Tools', req: 1000 },
    feature_me: { label: 'Feature Me AI', req: 5000 },
    portal_3: { label: 'Portal 3.0', req: 10000 }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  async function fetchProfile() {
    setLoading(true);
    try {
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (data) {
        const tier =
          data.detected_device_tier === 'low-end' ||
          data.detected_device_tier === 'mid-range' ||
          data.detected_device_tier === 'high-end'
            ? data.detected_device_tier
            : 'mid-range';
        setDetectedDeviceTier(tier);
        setUsername(data.username || '');
        setFullName(data.full_name || '');
        setDob(data.dob || '');
        setBio(data.bio || '');
        setAvatar(data.avatar_url || null);
        setCover(data.cover_url || null);
        setVibeColor(data.vibe_color || '#00CCFF');
        setIsArtist(data.is_artist || false);
        setIsCreator(data.is_creator || false);
        setIsGamer(data.is_gamer || false);
        setIsBlogger(data.is_blogger || data.blogger_mode_active || false);
        setIsTwinShortCreator(data.is_twin_short_creator || false);
        setModeUpdatedAt(data.mode_updated_at || null);
        
        let initialMode = 'none';
        if (data.is_artist) initialMode = 'artist';
        else if (data.is_creator) initialMode = 'creator';
        else if (data.is_gamer) initialMode = 'gamer';
        else if (data.is_blogger || data.blogger_mode_active) initialMode = 'blogger';
        setOriginalMode(initialMode);
        
        setFollowerCount(data.follower_count || 0);
        setPinnedTrackName(data.pinned_track_name || '');
        setPinnedTrackArtist(data.pinned_track_artist || '');
      }
    } catch (e) {
      console.error('Profile fetch failed:', e);
    } finally {
      setLoading(false);
    }
  }

  const pickImage = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
    });

    if (!result.canceled) {
      setAvatar(result.assets[0].uri);
      setAvatarExt(result.assets[0].uri.split('.').pop() || 'jpg');
    }
  };

  const pickCover = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsEditing: true,
      quality: 0.6,
    });

    if (!result.canceled) {
      const uri = result.assets[0].uri;
      const ext = uri.split('.').pop() || 'mp4';
      const isVideo = ext.toLowerCase() === 'mp4' || ext.toLowerCase() === 'mov';

      // Perform NeuralShield visual moderation check
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const modResult = await neuralSecurityService.moderateMedia(uri, isVideo);
      
      if (!modResult.safe) {
        Alert.alert('Neural Shield', 'This cover visual was blocked due to explicit content violations. Please select a different visual.');
        return;
      }

      setCover(uri);
      setCoverExt(ext);
    }
  };

  async function handleSave() {
    if (dob) {
      const dobRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dobRegex.test(dob)) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        Alert.alert('Malformed Date', 'Please specify Date of Birth in YYYY-MM-DD format (e.g. 1998-05-18).');
        return;
      }
    }

    setSaving(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      let avatarUrl = avatar;
      if (avatar && !avatar.startsWith('http')) {
        const filePath = `${user.id}/avatar_${Date.now()}.${avatarExt}`;
        const formData = new FormData();
        formData.append('file', {
          uri: avatar,
          name: `avatar.${avatarExt}`,
          type: `image/${avatarExt}`
        });
        const { data: uploadData, error: uploadError } = await supabase.storage.from('avatars').upload(filePath, formData, { upsert: true });
        if (uploadError) throw uploadError;
        const { data: pub } = supabase.storage.from('avatars').getPublicUrl(uploadData.path);
        avatarUrl = pub.publicUrl;
      }

      let finalCoverUrl = cover;
      if (cover && !cover.startsWith('http')) {
        const isVideo = coverExt.toLowerCase() === 'mp4' || coverExt.toLowerCase() === 'mov';
        const coverPath = `${user.id}/cover_${Date.now()}.${coverExt}`;
        const contentType = isVideo ? `video/${coverExt}` : `image/${coverExt}`;
        const formData = new FormData();
        formData.append('file', {
          uri: cover,
          name: `cover.${coverExt}`,
          type: contentType
        });
        const { data: uploadData, error: uploadError } = await supabase.storage.from('avatars').upload(coverPath, formData, { upsert: true });
        if (uploadError) throw uploadError;
        const { data: pub } = supabase.storage.from('avatars').getPublicUrl(uploadData.path);
        finalCoverUrl = pub.publicUrl;
      }

      const isFanVal = !isArtist && !isCreator && !isGamer && !isBlogger;
      let currentMode = 'none';
      if (isArtist) currentMode = 'artist';
      else if (isCreator) currentMode = 'creator';
      else if (isGamer) currentMode = 'gamer';
      else if (isBlogger) currentMode = 'blogger';

      const isModeChanged = currentMode !== originalMode && currentMode !== 'none';

      const profileData = {
        id: user.id,
        username,
        full_name: fullName,
        dob: dob || null,
        bio,
        avatar_url: avatarUrl,
        cover_url: finalCoverUrl,
        vibe_color: vibeColor,
        detected_device_tier: detectedDeviceTier || 'mid-range',
        is_artist: isArtist,
        artist_mode_active: isArtist,
        is_creator: isCreator,
        creator_mode_active: isCreator,
        is_gamer: isGamer,
        gamer_mode_active: isGamer,
        is_blogger: isBlogger,
        blogger_mode_active: isBlogger,
        is_twin_short_creator: isTwinShortCreator,
        is_fan: isFanVal,
        fan_mode_active: isFanVal,
        pinned_track_name: pinnedTrackName,
        pinned_track_artist: pinnedTrackArtist,
        updated_at: new Date().toISOString(),
      };
      
      if (isModeChanged) {
        profileData.mode_updated_at = new Date().toISOString();
      }

      const { error } = await supabase.from('profiles').upsert(profileData);
      if (error) throw error;
      await updateProfile(profileData);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      navigation.goBack();
    } catch (e) {
      Alert.alert('Sync Failure', e.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color="#00CCFF" />
    </View>
  );

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar barStyle="light-content" />
      
      {/* Background Ambience */}
      <View style={StyleSheet.absoluteFill}>
        <LinearGradient colors={['#000', '#111']} style={StyleSheet.absoluteFill} />
        <View style={[styles.glowPulse, { backgroundColor: vibeColor, top: -100, left: -100 }]} />
      </View>

      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={28} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{i18n.t('identity_core')}</Text>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator size="small" color="#fff" /> : (
            <LinearGradient colors={['#00CCFF', '#FF3399']} style={styles.saveGradient}>
              <Text style={styles.saveText}>{i18n.t('sync')}</Text>
            </LinearGradient>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.avatarHub}>
          <TouchableOpacity onPress={pickImage} activeOpacity={0.8}>
            <LinearGradient colors={[vibeColor, '#FF3399']} style={styles.avatarAura}>
              <Image 
                source={{ uri: avatar || 'https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/public/system_assets/twin_placeholder.png' }} 
                style={styles.avatar} 
              />
              <View style={styles.editBadge}>
                <Ionicons name="camera" size={14} color="#000" />
              </View>
            </LinearGradient>
          </TouchableOpacity>
          <Text style={styles.manifestTag}>{i18n.t('manifesting_identity')}</Text>
        </View>

        <View style={styles.coverHub}>
          <Text style={[styles.sectionLabel, { color: '#00CCFF', marginBottom: 10 }]}>COVER BACKGROUND (IMAGE/VIDEO)</Text>
          <TouchableOpacity onPress={pickCover} style={styles.coverUploadBtn} activeOpacity={0.8}>
            {cover ? (
              cover.match(/\.(mp4|mov)$/i) ? (
                <View style={styles.coverPlaceholder}>
                  <Ionicons name="videocam" size={32} color="#00CCFF" />
                  <Text style={[styles.coverPlaceholderText, { color: '#00CCFF', marginTop: 8 }]}>Video Ready to Sync</Text>
                </View>
              ) : (
                <Image source={{ uri: cover }} style={styles.coverPreview} />
              )
            ) : (
              <View style={styles.coverPlaceholder}>
                <Ionicons name="image-outline" size={32} color="rgba(255,255,255,0.4)" />
                <Text style={styles.coverPlaceholderText}>Tap to upload cover visual</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.form}>
          <Text style={[styles.sectionLabel, { color: '#00CCFF' }]}>{i18n.t('neural_parameters')}</Text>
          <BlurView intensity={20} tint="light" style={styles.glassCard}>
            <View style={styles.inputRow}>
              <Ionicons name="person-outline" size={18} color="#00CCFF" />
              <TextInput 
                style={[styles.input, { color: '#00CCFF' }]} 
                value={fullName} 
                onChangeText={setFullName} 
                placeholder="Core Name" 
                placeholderTextColor="rgba(255,255,255,0.3)" 
              />
            </View>
            <View style={styles.divider} />
            <View style={styles.inputRow}>
              <Ionicons name="at-outline" size={18} color="#FF3399" />
              <TextInput 
                style={[styles.input, { color: '#FF3399' }]} 
                value={username} 
                onChangeText={setUsername} 
                placeholder="Neural Handle" 
                placeholderTextColor="rgba(255,255,255,0.3)" 
                autoCapitalize="none"
              />
            </View>
            <View style={styles.divider} />
            <TouchableOpacity 
              activeOpacity={0.8}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setShowDatePicker(true);
              }}
              style={styles.inputRow}
            >
              <Ionicons name="calendar-outline" size={18} color="#00CCFF" />
              <Text style={[styles.input, { color: dob ? '#00CCFF' : 'rgba(255,255,255,0.3)', paddingVertical: 8 }]}>
                {dob || 'Date of Birth (YYYY-MM-DD)'}
              </Text>
            </TouchableOpacity>
            <NeuralDatePickerModal 
              visible={showDatePicker} 
              onClose={() => setShowDatePicker(false)} 
              value={dob || '2000-01-01'} 
              onSelect={setDob} 
            />
          </BlurView>

          <Text style={[styles.sectionLabel, { color: '#FF3399' }]}>{i18n.t('node_capabilities')}</Text>
          <View style={styles.nodeRow}>
            {[
              { id: 'artist', icon: 'musical-notes', color: '#FF3399', active: isArtist, set: setIsArtist, label: 'ARTIST' },
              { id: 'creator', icon: 'videocam', color: '#00CCFF', active: isCreator, set: setIsCreator, label: 'CREATOR' },
              { id: 'gamer', icon: 'game-controller', color: '#7B2FFF', active: isGamer, set: setIsGamer, label: 'GAMER' },
              { id: 'blogger', icon: 'reader', color: '#FFD700', active: isBlogger, set: setIsBlogger, label: 'BLOGGER' }
            ].map(node => (
              <TouchableOpacity 
                key={node.id}
                style={[styles.nodePill, node.active && { backgroundColor: node.color + '33', borderColor: node.color }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  
                  if (modeUpdatedAt) {
                    const daysSinceUpdate = (Date.now() - new Date(modeUpdatedAt).getTime()) / (1000 * 60 * 60 * 24);
                    if (daysSinceUpdate < 30 && originalMode !== 'none' && originalMode !== node.id) {
                      Alert.alert('MODE LOCKED', `You recently changed your mode. You must wait ${Math.ceil(30 - daysSinceUpdate)} more days before changing it again.`);
                      return;
                    }
                  }
                  
                  setIsArtist(node.id === 'artist');
                  setIsCreator(node.id === 'creator');
                  setIsGamer(node.id === 'gamer');
                  setIsBlogger(node.id === 'blogger');
                }}
              >
                <Ionicons name={node.icon} size={20} color={node.active ? node.color : 'rgba(255,255,255,0.2)'} />
                <Text style={[styles.nodeLabel, { color: node.active ? node.color : 'rgba(255,255,255,0.4)' }]}>{node.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.sectionLabel, { color: '#FBBF24', marginTop: 10 }]}>COMMAND CENTER TRIGGERS</Text>
          <BlurView intensity={20} tint="light" style={[styles.glassCard, { marginBottom: 20 }]}>
            <Text style={{ color: '#fff', fontSize: 12, fontWeight: '900', marginBottom: 12 }}>Current Followers: {followerCount.toLocaleString()}</Text>
            {Object.entries(FOLLOWER_THRESHOLDS).map(([key, item]) => {
              const progress = Math.min(100, (followerCount / item.req) * 100);
              const isUnlocked = followerCount >= item.req;
              return (
                <View key={key} style={{ marginBottom: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text style={{ color: isUnlocked ? '#10B981' : 'rgba(255,255,255,0.7)', fontSize: 10, fontWeight: '800' }}>{item.label}</Text>
                    <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 9, fontWeight: '800' }}>{item.req.toLocaleString()} req.</Text>
                  </View>
                  <View style={{ width: '100%', height: 6, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 3, overflow: 'hidden' }}>
                    <View style={{ width: `${progress}%`, height: '100%', backgroundColor: isUnlocked ? '#10B981' : '#FBBF24' }} />
                  </View>
                </View>
              );
            })}
          </BlurView>

          <Text style={[styles.sectionLabel, { color: '#00CCFF' }]}>{i18n.t('transmission_bio')}</Text>
          <BlurView intensity={20} tint="light" style={styles.glassCard}>
            <TextInput 
              style={[styles.input, { height: 100, textAlignVertical: 'top', color: '#FF3399' }]} 
              value={bio} 
              onChangeText={setBio} 
              placeholder="Broadcast your frequency..." 
              placeholderTextColor="rgba(255,255,255,0.3)" 
              multiline 
            />
          </BlurView>

          <Text style={[styles.sectionLabel, { color: '#00FF99', marginTop: 10 }]}>VIBE TRACK (PINNED)</Text>
          <BlurView intensity={20} tint="light" style={styles.glassCard}>
            <View style={styles.inputRow}>
              <Ionicons name="musical-notes-outline" size={18} color="#00FF99" />
              <TextInput 
                style={[styles.input, { color: '#00FF99' }]} 
                value={pinnedTrackName} 
                onChangeText={setPinnedTrackName} 
                placeholder="Track Name" 
                placeholderTextColor="rgba(255,255,255,0.3)" 
              />
            </View>
            <View style={styles.divider} />
            <View style={styles.inputRow}>
              <Ionicons name="person-outline" size={18} color="#00FF99" />
              <TextInput 
                style={[styles.input, { color: '#00FF99' }]} 
                value={pinnedTrackArtist} 
                onChangeText={setPinnedTrackArtist} 
                placeholder="Artist" 
                placeholderTextColor="rgba(255,255,255,0.3)" 
              />
            </View>
          </BlurView>

          <Text style={[styles.sectionLabel, { color: '#FF3399' }]}>{i18n.t('aura_frequency')}</Text>
          <View style={styles.vibeRow}>
            {['#00CCFF', '#FF3399', '#00FF99', '#7B2FFF', '#FFD700'].map(color => (
              <TouchableOpacity 
                key={color}
                style={[styles.vibeCircle, { backgroundColor: color }, vibeColor === color && styles.vibeCircleActive]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setVibeColor(color);
                }}
              />
            ))}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' },
  glowPulse: { position: 'absolute', width: 300, height: 300, borderRadius: 150, opacity: 0.15, filter: 'blur(100px)' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 15 },
  backBtn: { width: 44, height: 44, justifyContent: 'center' },
  headerTitle: { color: '#00CCFF', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  saveBtn: { borderRadius: 12, overflow: 'hidden' },
  saveGradient: { paddingHorizontal: 16, paddingVertical: 8 },
  saveText: { color: '#fff', fontSize: 12, fontWeight: '900' },
  scrollContent: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 60 },
  avatarHub: { alignItems: 'center', marginBottom: 40 },
  avatarAura: { width: 124, height: 124, borderRadius: 62, padding: 4, justifyContent: 'center', alignItems: 'center' },
  avatar: { width: 116, height: 116, borderRadius: 58, backgroundColor: '#111' },
  editBadge: { position: 'absolute', bottom: 5, right: 5, backgroundColor: '#fff', width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: '#000' },
  manifestTag: { color: '#FF3399', fontSize: 10, fontWeight: '900', marginTop: 15, letterSpacing: 1 },
  coverHub: { marginBottom: 30 },
  coverUploadBtn: { height: 120, width: '100%', borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(255,255,255,0.03)' },
  coverPreview: { width: '100%', height: '100%', resizeMode: 'cover' },
  coverPlaceholder: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  coverPlaceholderText: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: '700', marginTop: 10 },
  form: { gap: 20 },
  sectionLabel: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginLeft: 10 },
  glassCard: { borderRadius: 24, overflow: 'hidden', padding: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(255,255,255,0.02)' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 5 },
  input: { flex: 1, color: '#fff', fontSize: 16, fontWeight: '600' },
  divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.05)', marginVertical: 12 },
  nodeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  nodePill: { flex: 1, marginHorizontal: 4, height: 80, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.03)' },
  nodeLabel: { fontSize: 10, fontWeight: '900' },
  vibeRow: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 10 },
  vibeCircle: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: 'transparent' },
  vibeCircleActive: { borderColor: '#fff', transform: [{ scale: 1.2 }] }
});

export default EditProfileScreen;
