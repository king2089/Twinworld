import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Image,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { NeuralBlur } from '../components/NeuralBlur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withRepeat, 
  withSequence,
  withSpring,
  interpolate,
} from 'react-native-reanimated';
import { useTheme } from '../hooks/useTheme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../utils/supabase';
import { useAuthStore } from '../store/useAuthStore';

const { width, height } = Dimensions.get('window');

/**
 * StageScreen - Twin World 2.0 [v2.9.5]
 * 
 * High-fidelity AI video generation portal.
 * Restored and redesigned for premium "Spectral" experience.
 */
export default function StageScreen({ navigation }) {
  const { vibe, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const user = useAuthStore(state => state?.user);
  
  const [prompt, setPrompt] = useState('');
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isViralBoost, setIsViralBoost] = useState(false);
  const [aiSelves, setAiSelves] = useState([]);
  const [friends, setFriends] = useState([
    { id: 'f1', username: 'nyla', img: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100' },
  ]);

  const pulseAnim = useSharedValue(1);

  useEffect(() => {
    if (isGenerating) {
      pulseAnim.value = withRepeat(
        withSequence(
          withTiming(1.1, { duration: 600 }),
          withTiming(1, { duration: 600 })
        ),
        -1,
        true
      );
    } else {
      pulseAnim.value = withSpring(1);
    }
  }, [isGenerating]);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseAnim.value }],
    opacity: interpolate(pulseAnim.value, [1, 1.1], [0.8, 1])
  }));

  useEffect(() => {
    fetchAiSelves();
  }, []);

  const fetchAiSelves = async () => {
    try {
      const { data, error } = await supabase
        .from('ai_selves')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAiSelves(data || []);
    } catch (err) {
      console.error('[Stage] Fetch Error:', err.message);
    }
  };

  const toggleMember = (member) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (selectedMembers.find(m => m.id === member.id)) {
      setSelectedMembers(selectedMembers.filter(m => m.id !== member.id));
    } else {
      setSelectedMembers([...selectedMembers, member]);
      const mention = member.trigger_word || member.username;
      setPrompt(prev => prev + `@${mention} `);
    }
  };

  const handleAction = async () => {
    if (!prompt.trim() || isGenerating) return;
    
    setIsGenerating(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    try {
      const { error } = await supabase
        .from('ai_casts')
        .insert([{
          user_id: user?.id,
          prompt: prompt,
          cast_members: selectedMembers.map(m => m.id),
          status: 'processing',
          is_viral: isViralBoost
        }]);

      if (error) throw error;

      setTimeout(() => {
        setIsGenerating(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert(
          'Manifestation Complete', 
          'Your AI Cast has entered the viral frequency.',
          [{ text: 'Witness Manifest', onPress: () => navigation.goBack() }]
        );
      }, 3500);

    } catch (err) {
      setIsGenerating(false);
      Alert.alert('Neural Link Error', err.message);
    }
  };

  return (
    <View style={styles.container}>
      {/* ─── ATMOSPHERIC BACKGROUND ─── */}
      <View style={styles.background}>
        <LinearGradient
          colors={['#050505', '#000']}
          style={StyleSheet.absoluteFill}
        />
        {/* Prismatic Spotlight */}
        <LinearGradient
          colors={[vibe.primary + '33', 'transparent']}
          style={[styles.spotlight, { transform: [{ scaleX: 0.8 }, { translateY: -height * 0.05 }] }]}
          pointerEvents="none"
        />
        {/* Dynamic Edge Glow */}
        <LinearGradient
          colors={['rgba(255, 51, 153, 0.1)', 'transparent']}
          style={[StyleSheet.absoluteFill, { height: height * 0.3 }]}
          pointerEvents="none"
        />
      </View>

      {/* ─── TOP HUD ─── */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.closeBtn}>
          <Ionicons name="close" size={28} color="#fff" />
        </TouchableOpacity>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Stage</Text>
          <Text style={styles.subtitle}>Dreamina Seedance 2.0</Text>
        </View>
        <TouchableOpacity style={styles.menuBtn}>
          <MaterialCommunityIcons name="dots-horizontal" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* ─── CENTRAL MANIFESTATION HUB ─── */}
        <View style={styles.centerStage}>
          <Animated.View style={[styles.manifestOrb, orbStyle]}>
            <LinearGradient
              colors={[vibe.primary, vibe.secondary]}
              style={StyleSheet.absoluteFill}
              opacity={0.15}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            />
            <MaterialCommunityIcons 
              name={isGenerating ? "brain" : "face-recognition"} 
              size={64} 
              color={vibe.primary} 
            />
            <View style={[styles.holographicRing, { borderColor: vibe.primary + '33' }]} />
          </Animated.View>
          <View style={[styles.auraGlow, { shadowColor: vibe.primary }]} />
          <Text style={styles.manifestText}>
            {isGenerating ? 'Synthesizing Neural Frequency...' : 'Cast yourself and your friends in AI videos'}
          </Text>
        </View>

        {/* ─── CASTING RAIL ─── */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Neural Cast</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.castingRail}>
          <TouchableOpacity 
            style={styles.castNode}
            onPress={() => navigation.navigate('AISelfCreator')}
          >
            <View style={styles.createBtn}>
              <Ionicons name="add" size={24} color={vibe.primary} />
            </View>
            <Text style={styles.castLabel}>Add Self</Text>
          </TouchableOpacity>

          {aiSelves.map(s => {
            const isSelected = selectedMembers.find(m => m.id === s.id);
            return (
              <TouchableOpacity key={s.id} style={styles.castNode} onPress={() => toggleMember(s)}>
                <View style={[styles.avatarWrapper, isSelected && { borderColor: vibe.primary, borderWidth: 2 }]}>
                  <Image source={{ uri: s.avatar_url || 'https://via.placeholder.com/100' }} style={styles.avatar} />
                  {isSelected && (
                    <View style={[styles.badge, { backgroundColor: vibe.primary }]}>
                       <Ionicons name="checkmark" size={10} color="#fff" />
                    </View>
                  )}
                </View>
                <Text style={styles.castLabel} numberOfLines={1}>{s.name}</Text>
              </TouchableOpacity>
            );
          })}
          
          {friends.map(f => {
            const isSelected = selectedMembers.find(m => m.id === f.id);
            return (
              <TouchableOpacity key={f.id} style={styles.castNode} onPress={() => toggleMember(f)}>
                <View style={[styles.avatarWrapper, isSelected && { borderColor: vibe.primary, borderWidth: 2 }]}>
                  <Image source={{ uri: f.img }} style={styles.avatar} />
                  {isSelected && (
                    <View style={[styles.badge, { backgroundColor: vibe.primary }]}>
                       <Ionicons name="notifications" size={10} color="#fff" />
                    </View>
                  )}
                </View>
                <Text style={styles.castLabel} numberOfLines={1}>{f.username}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </ScrollView>

      {/* ─── PROMPT INPUT ─── */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.promptContainer, { paddingBottom: insets.bottom + 20 }]}
      >
        <NeuralBlur intensity={80} tint="dark" style={styles.promptBlur}>
          <TextInput
            style={styles.input}
            placeholder="@username cooks while everyone watches"
            placeholderTextColor="rgba(255,255,255,0.25)"
            multiline
            value={prompt}
            onChangeText={setPrompt}
          />
          <View style={styles.promptActions}>
            <View style={styles.leftActions}>
              <TouchableOpacity style={styles.iconBtn}><Ionicons name="at" size={20} color="rgba(255,255,255,0.4)" /></TouchableOpacity>
              <TouchableOpacity style={styles.iconBtn}><MaterialCommunityIcons name="image-plus" size={20} color="rgba(255,255,255,0.4)" /></TouchableOpacity>
            </View>
            <TouchableOpacity onPress={handleAction} disabled={!prompt.trim() || isGenerating}>
              <LinearGradient 
                colors={[vibe.primary, vibe.secondary]} 
                start={{x: 0, y: 0}} 
                end={{x: 1, y: 0}} 
                style={styles.actionBtn}
              >
                {isGenerating ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.actionText}>Action!</Text>}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </NeuralBlur>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  background: { ...StyleSheet.absoluteFillObject },
  spotlight: { position: 'absolute', top: 0, left: 0, right: 0, height: height * 0.7, opacity: 0.5 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20 },
  closeBtn: { width: 40 },
  titleContainer: { alignItems: 'center' },
  title: { color: '#fff', fontSize: 18, fontWeight: '900' },
  subtitle: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: '700' },
  menuBtn: { width: 40, alignItems: 'flex-end' },
  scrollContent: { paddingHorizontal: 20, paddingTop: 40 },
  centerStage: { alignItems: 'center', marginBottom: 40 },
  manifestOrb: { width: 140, height: 140, borderRadius: 70, justifyContent: 'center', alignItems: 'center', marginBottom: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  holographicRing: { ...StyleSheet.absoluteFillObject, borderRadius: 70, borderWidth: 1, margin: 10 },
  auraGlow: { position: 'absolute', width: 100, height: 100, borderRadius: 50, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.5, shadowRadius: 30, zIndex: -1 },
  manifestText: { color: 'rgba(255,255,255,0.4)', fontSize: 16, fontWeight: '600', textAlign: 'center', paddingHorizontal: 40 },
  sectionHeader: { marginBottom: 15 },
  sectionTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 13, fontWeight: '900', letterSpacing: 1.5 },
  castingRail: { flexDirection: 'row', gap: 15, marginBottom: 30 },
  castNode: { alignItems: 'center', gap: 8, width: 70 },
  createBtn: { width: 56, height: 56, borderRadius: 28, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  avatarWrapper: { width: 56, height: 56, borderRadius: 28, padding: 2 },
  avatar: { width: '100%', height: '100%', borderRadius: 28 },
  badge: { position: 'absolute', bottom: 0, right: 0, width: 18, height: 18, borderRadius: 9, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#000' },
  castLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: '700', textAlign: 'center' },
  promptContainer: { paddingHorizontal: 15 },
  promptBlur: { borderRadius: 25, padding: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  input: { color: '#fff', fontSize: 16, minHeight: 60, textAlignVertical: 'top' },
  promptActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  leftActions: { flexDirection: 'row', gap: 12 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center' },
  actionBtn: { paddingHorizontal: 24, paddingVertical: 10, borderRadius: 20 },
  actionText: { color: '#fff', fontSize: 15, fontWeight: '900' }
});
