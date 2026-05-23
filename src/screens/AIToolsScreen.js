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
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withRepeat, 
  withSequence,
  withSpring
} from 'react-native-reanimated';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { SYSTEM_SETTINGS } from '../config/systemSettings';
import { supabase } from '../utils/supabase';

const { width, height } = Dimensions.get('window');

const FOLLOWER_THRESHOLDS = {
  feature_me: 5000,
  portal_3: 10000,
};

const AI_TOOLS_LIST = [
  {
    id: 'manifest_twin',
    title: 'MANIFEST TWIN',
    subtitle: 'PHOTO AVATAR TRAINING',
    desc: 'Upload training photos to forge your HeyGen photo avatar, Runway motion preview, Sora clip, and OpenAI vision notes.',
    route: 'AISelfCreator',
    icon: 'account-voice',
    color: '#7B2FFF',
    glow: 'rgba(123, 47, 255, 0.4)',
    creatorOnly: true,
  },
  {
    id: 'creator_studio',
    title: 'CREATOR STUDIO',
    subtitle: 'LIVE TWIN COMMAND',
    desc: 'Monitor training logs, summon your live HeyGen portal, and manage neural tasks from the studio deck.',
    route: 'CreatorStudio',
    icon: 'auto-fix',
    color: '#FF3399',
    glow: 'rgba(255, 51, 153, 0.4)',
    creatorOnly: true,
  },
  {
    id: 'twin_ai',
    title: 'TWIN AI',
    subtitle: 'COGNITIVE COMPANION',
    desc: 'Engage with your personal AI consciousness. Map thoughts, brainstorm, and sync memories with your neural core.',
    route: 'TwinAI',
    icon: 'brain',
    color: '#00FFCC',
    glow: 'rgba(0, 255, 204, 0.4)'
  },
  {
    id: 'story_ai',
    title: 'STORY AI',
    subtitle: 'REVENUE MANIFESTATION',
    desc: 'Calibrate and activate intelligent ad-placement frequencies. Earn high-fidelity rewards on your stories automatically.',
    route: 'StoryAI',
    icon: 'molecule',
    color: '#FF3399',
    glow: 'rgba(255, 51, 153, 0.4)'
  },
  {
    id: 'game_forge',
    title: 'AI GAME FORGE',
    subtitle: 'PROCEDURAL REALM BUILDER',
    desc: 'Construct and forge interactive WebGL environments, physics sandboxes, and custom code modules procedurally.',
    route: 'AIGameForge',
    icon: 'gamepad-variant',
    color: '#00CCFF',
    glow: 'rgba(0, 204, 255, 0.4)'
  },
  {
    id: 'kidme_ai_video',
    title: 'KIDME AI VIDEO',
    subtitle: 'TEMPORAL AGE SCALER',
    desc: 'Render your digital twin at any chronological age. Shift vocal cord resonance and structural facial proportions.',
    route: 'KidMeAIVideo',
    icon: 'baby-face-outline',
    color: '#FF9500',
    glow: 'rgba(255, 149, 0, 0.4)'
  },
  {
    id: 'feature_me',
    title: 'FEATURE ME AI',
    subtitle: 'VIRAL EXPOSURE MULTIPLIER',
    desc: 'Amplify your reach by utilizing advanced predictive neural algorithms to guarantee prime positioning across all feeds.',
    action: 'feature_me',
    icon: 'star-shooting',
    color: '#FF3399',
    glow: 'rgba(255, 51, 153, 0.4)'
  },
  {
    id: 'portal_3',
    title: 'PORTAL 3.0',
    subtitle: 'NEURAL GATEWAY',
    desc: 'Step into the next evolution of inter-dimensional social streaming. Immersive environments powered by cutting-edge AI.',
    action: 'portal_3',
    icon: 'hexagon-slice-6',
    color: '#00CCFF',
    glow: 'rgba(0, 204, 255, 0.4)'
  }
];

const pipelineChip = (cfg, key) => {
  if (!cfg) return false;
  if (key === 'heygen') return !!(cfg.heygen_look_id || cfg.avatar_id);
  if (key === 'runway') return !!(cfg.runway_preview_url || cfg.runway_task_id);
  if (key === 'sora') return !!cfg.sora_preview_url;
  if (key === 'vision') return !!(cfg.vision_notes || cfg.training_vision);
  return false;
};

export default function AIToolsScreen({ navigation }) {
  const { vibe, colors } = useTheme();
  const [isLoading, setIsLoading] = useState(true);
  const [aiSelf, setAiSelf] = useState(null);
  const authProfile = useAuthStore(state => state?.profile);
  const user = useAuthStore(state => state?.user);
  const isCreator = !!(authProfile?.is_creator || authProfile?.creator_mode_active);
  
  const isOwner = React.useMemo(() => {
    return authProfile?.username?.toLowerCase() === 'kendall' ||
           user?.id === SYSTEM_SETTINGS?.OWNER_ID ||
           user?.id === '6c845bf5-cccf-4f3e-a155-8b8c60cab073';
  }, [authProfile?.username, user?.id]);

  const orbScale = useSharedValue(1);
  const orbRotate = useSharedValue(0);

  useEffect(() => {
    let cancelled = false;
    const loadAiSelf = async () => {
      if (!user?.id) {
        if (!cancelled) setAiSelf(null);
        return;
      }
      try {
        const { data } = await supabase
          .from('ai_selves')
          .select('id, name, status, config, training_progress')
          .eq('user_id', user.id)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!cancelled) setAiSelf(data || null);
      } catch (e) {
        if (!cancelled) setAiSelf(null);
      }
    };
    loadAiSelf();

    const timer = setTimeout(() => setIsLoading(false), 900);

    orbScale.value = withRepeat(
      withSequence(
        withTiming(1.05, { duration: 2500 }),
        withTiming(0.95, { duration: 2500 })
      ),
      -1,
      true
    );

    orbRotate.value = withRepeat(
      withTiming(360, { duration: 20000 }),
      -1,
      false
    );

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [user?.id]);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: orbScale.value },
      { rotate: `${orbRotate.value}deg` }
    ]
  }));

  const visibleTools = AI_TOOLS_LIST.filter(
    (tool) => !tool.creatorOnly || isCreator || isOwner,
  );

  const handleToolPress = (tool) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    if (tool.creatorOnly && !isCreator && !isOwner) {
      Alert.alert('Creator Mode Required', 'Enable Creator mode in Command Center to access twin training and studio tools.');
      return;
    }

    if (!isOwner) {
      if (['feature_me', 'portal_3'].includes(tool.id)) {
        let required = FOLLOWER_THRESHOLDS[tool.id] || 0;
        if ((authProfile?.follower_count || 0) < required) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          Alert.alert('Follower Threshold Locked', `Access to ${tool.title} requires ${required.toLocaleString()} followers. You currently have ${(authProfile?.follower_count || 0).toLocaleString()}.`);
          return;
        }
      }
    }

    if (tool.action === 'feature_me') {
      Alert.alert("FEATURE ME AI", "Feature Me AI Portal initializing... (Coming Soon)");
      return;
    }
    if (tool.action === 'portal_3') {
      Alert.alert("PORTAL 3.0", "Portal 3.0 Neural Gateway initializing... (Coming Soon)");
      return;
    }

    if (tool.route) {
      navigation.navigate(tool.route);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="light-content" />
      
      {/* ─── ATMOSPHERIC BACKGROUND ─── */}
      <LinearGradient 
        colors={['#030206', '#080812', '#020005']} 
        style={StyleSheet.absoluteFillObject} 
      />
      
      {/* Dynamic Background Blurs */}
      <Animated.View style={[styles.glowOrb, orbStyle, { top: -50, right: -50, backgroundColor: vibe.primary + '15' }]} />
      <View style={[styles.glowOrb, { bottom: -100, left: -100, backgroundColor: vibe.secondary + '15' }]} />

      <SafeAreaView style={styles.safeArea}>
        
        {/* ─── HEADER BAR ─── */}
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
            <Text style={styles.headerTitle}>{i18n.t('ai_cognitive_hub')}</Text>
            <View style={styles.statusBadge}>
              <View style={[styles.statusDot, { backgroundColor: '#00FFCC' }]} />
              <Text style={styles.statusText}>{i18n.t('all_systems_nominal')}</Text>
            </View>
          </View>

          <View style={styles.placeholderBtn} />
        </View>

        {/* ─── DASHBOARD CONTENT ─── */}
        <ScrollView 
          showsVerticalScrollIndicator={false} 
          contentContainerStyle={styles.scrollContent}
        >
          {/* Main Visual Banner */}
          <BlurView intensity={10} tint="dark" style={styles.bannerCard}>
            <LinearGradient 
              colors={['rgba(255,255,255,0.02)', 'transparent']}
              style={StyleSheet.absoluteFillObject}
            />
            <View style={styles.bannerIconWrapper}>
              <MaterialCommunityIcons name="orbit" size={32} color="#00FFCC" />
            </View>
            <Text style={styles.bannerTitle}>{i18n.t('multiply_cognition')}</Text>
            <Text style={styles.bannerDesc}>{i18n.t('select_a_specialized_ai_agent_to_extend_')}</Text>
            {aiSelf ? (
              <View style={styles.twinStatusRow}>
                <Text style={styles.twinStatusLabel}>
                  {(aiSelf.name || 'TWIN').toUpperCase()} · {(aiSelf.status || 'pending').toUpperCase()}
                  {aiSelf.training_progress != null ? ` · ${aiSelf.training_progress}%` : ''}
                </Text>
                <View style={styles.pipelineRow}>
                  {[
                    { key: 'heygen', label: 'HEYGEN' },
                    { key: 'runway', label: 'RUNWAY' },
                    { key: 'sora', label: 'SORA' },
                    { key: 'vision', label: 'VISION' },
                  ].map((chip) => {
                    const on = pipelineChip(aiSelf.config, chip.key);
                    return (
                      <View
                        key={chip.key}
                        style={[styles.pipelineChip, on && styles.pipelineChipOn]}
                      >
                        <Text style={[styles.pipelineChipText, on && { color: '#00FFCC' }]}>{chip.label}</Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </BlurView>

          {/* Tools Grid/List */}
          <Text style={styles.sectionTitle}>{i18n.t('available_neural_cores')}</Text>
          
          {visibleTools.map((tool) => (
            <TouchableOpacity
              key={tool.id}
              activeOpacity={0.8}
              onPress={() => handleToolPress(tool)}
              style={styles.toolCardWrapper}
            >
              <BlurView intensity={20} tint="light" style={styles.toolCard}>
                <LinearGradient 
                  colors={[tool.color + '15', 'transparent']}
                  style={StyleSheet.absoluteFillObject}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                />
                
                <View style={styles.toolCardHeader}>
                  <View style={[styles.iconBox, { borderColor: tool.color + '33', backgroundColor: tool.color + '0a' }]}>
                    <MaterialCommunityIcons name={tool.icon} size={24} color={tool.color} />
                  </View>
                  
                  <View style={styles.toolCardTitleBlock}>
                    <Text style={styles.toolTitle}>{tool.title}</Text>
                    <Text style={[styles.toolSubtitle, { color: tool.color }]}>{tool.subtitle}</Text>
                  </View>

                  <View style={styles.arrowIcon}>
                    <Ionicons name="arrow-forward" size={16} color="rgba(255,255,255,0.3)" />
                  </View>
                </View>

                <Text style={styles.toolDesc}>{tool.desc}</Text>
                
                {/* Aura shadow effect inside card */}
                <View style={[styles.cardGlowEffect, { shadowColor: tool.color }]} />
              </BlurView>
            </TouchableOpacity>
          ))}
        </ScrollView>

      </SafeAreaView>

      {/* Loading Overlay */}
      {isLoading && (
        <BlurView intensity={100} tint="dark" style={StyleSheet.absoluteFill}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#00FFCC" />
            <Text style={styles.loadingText}>{i18n.t('calibrating_cognitive_sync')}</Text>
          </View>
        </BlurView>
      )}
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
  statusText: { color: 'rgba(255,255,255,0.4)', fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  placeholderBtn: { width: 44, height: 44 },
  
  scrollContent: { paddingHorizontal: 20, paddingBottom: 60, paddingTop: 20 },
  
  glowOrb: { position: 'absolute', width: 300, height: 300, borderRadius: 150, zIndex: 0 },
  
  bannerCard: {
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
    alignItems: 'center',
    marginBottom: 30
  },
  bannerIconWrapper: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(0, 255, 204, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 204, 0.2)'
  },
  bannerTitle: { color: '#fff', fontSize: 16, fontWeight: '950', letterSpacing: 3, marginBottom: 8 },
  bannerDesc: { color: 'rgba(255,255,255,0.5)', fontSize: 12, lineHeight: 18, fontWeight: '500', textAlign: 'center' },
  twinStatusRow: { marginTop: 16, width: '100%', alignItems: 'center', gap: 8 },
  twinStatusLabel: { color: 'rgba(255,255,255,0.55)', fontSize: 9, fontWeight: '900', letterSpacing: 1.5 },
  pipelineRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  pipelineChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  pipelineChipOn: { borderColor: 'rgba(0,255,204,0.35)', backgroundColor: 'rgba(0,255,204,0.08)' },
  pipelineChipText: { color: 'rgba(255,255,255,0.35)', fontSize: 7, fontWeight: '900', letterSpacing: 1 },
  
  sectionTitle: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 16 },
  
  toolCardWrapper: { marginBottom: 20 },
  toolCard: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.01)'
  },
  toolCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    marginRight: 14
  },
  toolCardTitleBlock: { flex: 1 },
  toolTitle: { color: '#fff', fontSize: 15, fontWeight: '900', letterSpacing: 1 },
  toolSubtitle: { fontSize: 8, fontWeight: '900', letterSpacing: 1.5, marginTop: 2 },
  arrowIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  toolDesc: { color: 'rgba(255,255,255,0.45)', fontSize: 12, lineHeight: 18, fontWeight: '500' },
  
  cardGlowEffect: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 40,
    height: 40,
    borderRadius: 20,
    opacity: 0.15,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 30,
    zIndex: -1
  },
  
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 20 },
  loadingText: { color: '#fff', fontSize: 11, fontWeight: '900', letterSpacing: 3 }
});
