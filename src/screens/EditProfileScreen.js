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
  useWindowDimensions
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuthStore } from '../store/useAuthStore';
import { supabase } from '../utils/supabase';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

// v2.9.1 "NEURAL_OVERHAUL" Edit Manifest
const EditProfileScreen = ({ navigation }) => {
  const { width } = useWindowDimensions();
  const { user, updateProfile } = useAuthStore();
  const insets = useSafeAreaInsets();
  
  const [username, setUsername] = useState('');
  const [avatar, setAvatar] = useState(null);
  const [avatarExt, setAvatarExt] = useState('jpg');
  const [fullName, setFullName] = useState('');
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [vibeColor, setVibeColor] = useState('#00CCFF');
  
  const [isArtist, setIsArtist] = useState(false);
  const [isCreator, setIsCreator] = useState(false);
  const [isGamer, setIsGamer] = useState(false);

  useEffect(() => {
    fetchProfile();
  }, []);

  async function fetchProfile() {
    setLoading(true);
    try {
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (data) {
        setUsername(data.username || '');
        setFullName(data.full_name || '');
        setBio(data.bio || '');
        setAvatar(data.avatar_url || null);
        setVibeColor(data.vibe_color || '#00CCFF');
        setIsArtist(data.is_artist || false);
        setIsCreator(data.is_creator || false);
        setIsGamer(data.is_gamer || false);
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
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
    });

    if (!result.canceled) {
      setAvatar(result.assets[0].uri);
      setAvatarExt(result.assets[0].uri.split('.').pop());
    }
  };

  async function handleSave() {
    setSaving(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      let avatarUrl = avatar;
      if (avatar && !avatar.startsWith('http')) {
        const filePath = `${user.id}/avatar_${Date.now()}.${avatarExt}`;
        const fileRes = await fetch(avatar);
        const arrayBuffer = await fileRes.arrayBuffer();
        const { data: uploadData, error: uploadError } = await supabase.storage.from('avatars').upload(filePath, arrayBuffer, { contentType: `image/${avatarExt}`, upsert: true });
        if (uploadError) throw uploadError;
        const { data: pub } = supabase.storage.from('avatars').getPublicUrl(uploadData.path);
        avatarUrl = pub.publicUrl;
      }

      const profileData = {
        id: user.id,
        username,
        full_name: fullName,
        bio,
        avatar_url: avatarUrl,
        vibe_color: vibeColor,
        is_artist: isArtist,
        is_creator: isCreator,
        is_gamer: isGamer,
        updated_at: new Date(),
      };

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
        <Text style={styles.headerTitle}>IDENTITY CORE</Text>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator size="small" color="#fff" /> : (
            <LinearGradient colors={['#00CCFF', '#FF3399']} style={styles.saveGradient}>
              <Text style={styles.saveText}>SYNC</Text>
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
          <Text style={styles.manifestTag}>MANIFESTING IDENTITY</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.sectionLabel}>NEURAL PARAMETERS</Text>
          <BlurView intensity={20} tint="light" style={styles.glassCard}>
            <View style={styles.inputRow}>
              <Ionicons name="person-outline" size={18} color="#00CCFF" />
              <TextInput 
                style={styles.input} 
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
                style={styles.input} 
                value={username} 
                onChangeText={setUsername} 
                placeholder="Neural Handle" 
                placeholderTextColor="rgba(255,255,255,0.3)" 
                autoCapitalize="none"
              />
            </View>
          </BlurView>

          <Text style={styles.sectionLabel}>NODE CAPABILITIES</Text>
          <View style={styles.nodeRow}>
            {[
              { id: 'artist', icon: 'musical-notes', color: '#FF3399', active: isArtist, set: setIsArtist, label: 'ARTIST' },
              { id: 'creator', icon: 'videocam', color: '#00CCFF', active: isCreator, set: setIsCreator, label: 'CREATOR' },
              { id: 'gamer', icon: 'game-controller', color: '#7B2FFF', active: isGamer, set: setIsGamer, label: 'GAMER' }
            ].map(node => (
              <TouchableOpacity 
                key={node.id}
                style={[styles.nodePill, node.active && { backgroundColor: node.color + '33', borderColor: node.color }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  node.set(!node.active);
                }}
              >
                <Ionicons name={node.icon} size={20} color={node.active ? node.color : 'rgba(255,255,255,0.2)'} />
                <Text style={[styles.nodeLabel, { color: node.active ? node.color : 'rgba(255,255,255,0.4)' }]}>{node.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.sectionLabel}>TRANSMISSION BIO</Text>
          <BlurView intensity={20} tint="light" style={styles.glassCard}>
            <TextInput 
              style={[styles.input, { height: 100, textAlignVertical: 'top' }]} 
              value={bio} 
              onChangeText={setBio} 
              placeholder="Broadcast your frequency..." 
              placeholderTextColor="rgba(255,255,255,0.3)" 
              multiline 
            />
          </BlurView>

          <Text style={styles.sectionLabel}>AURA FREQUENCY</Text>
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
  headerTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  saveBtn: { borderRadius: 12, overflow: 'hidden' },
  saveGradient: { paddingHorizontal: 16, paddingVertical: 8 },
  saveText: { color: '#fff', fontSize: 12, fontWeight: '900' },
  scrollContent: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 60 },
  avatarHub: { alignItems: 'center', marginBottom: 40 },
  avatarAura: { width: 124, height: 124, borderRadius: 62, padding: 4, justifyContent: 'center', alignItems: 'center' },
  avatar: { width: 116, height: 116, borderRadius: 58, backgroundColor: '#111' },
  editBadge: { position: 'absolute', bottom: 5, right: 5, backgroundColor: '#fff', width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: '#000' },
  manifestTag: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', marginTop: 15, letterSpacing: 1 },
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
