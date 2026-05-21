import i18n from '../i18n';
import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  ScrollView, 
  Dimensions,
  Image,
  Animated,
  useWindowDimensions,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useCreatorStore } from '../store/useCreatorStore';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '../utils/supabase';

// width moved to dynamic hook inside component

const MODULES = [
  {
    id: '1',
    title: 'Mastering the Spatial Vibe',
    duration: '12 min',
    difficulty: 'Beginner',
    icon: 'cube-outline',
    color: '#00CCFF',
    description: 'Learn how to use spatial depth and lighting to create immersive vibrations.',
    video_url: 'https://app.heygen.com/embeds/b6dca0d243da41f1835c9175207c4b28'
  },
  {
    id: '2',
    title: 'Neural Engagement Protocols',
    duration: '18 min',
    difficulty: 'Intermediate',
    icon: 'pulse-outline',
    color: '#FF3399',
    description: 'Optimize your content for the neural recommendation engine and boost your reach.',
    video_url: 'https://app.heygen.com/embeds/b8e787c530204218a73d5cbba53b1898'
  },
  {
    id: '3',
    title: 'Monetization Mastery',
    duration: '25 min',
    difficulty: 'Advanced',
    icon: 'diamond-outline',
    color: '#FFD700',
    description: 'Turn your frequency into currency. A guide to digital rewards and sponsorships.',
    video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
  },
  {
    id: '4',
    title: 'The Art of the Story Sync',
    duration: '10 min',
    difficulty: 'Beginner',
    icon: 'sync-outline',
    color: '#7B2FFF',
    description: 'How to use ephemeral stories to build a loyal dimensional following.',
    video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4'
  },
  {
    id: '5',
    title: 'How We Make Them: Production Secrets',
    duration: '15 min',
    difficulty: 'Creator',
    icon: 'videocam-outline',
    color: '#34C759',
    description: 'A behind-the-scenes look at the Twin World production pipeline. Gear, lighting, and editing.',
    video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4'
  },
  {
    id: '6',
    title: 'AI & Neural Synthesis',
    duration: '20 min',
    difficulty: 'Intermediate',
    icon: 'sparkles-outline',
    color: '#FF3399',
    description: 'Harness the power of AI to generate scripts and neural voices for your vibrations.',
    video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4'
  }
];

const CreatorAcademyScreen = ({ navigation }) => {
  const { width } = useWindowDimensions();
  const { colors, isDark } = useTheme();
  const user = useAuthStore(state => state?.user);
  const academyProgress = useCreatorStore(state => state?.academyProgress ?? []);
  const fetchAcademyProgress = useCreatorStore(state => state?.fetchAcademyProgress);
  const completeModule = useCreatorStore(state => state?.completeModule);
  
  const [activeTab, setActiveTab] = useState('courses');
  const [academyVideos, setAcademyVideos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAcademyVideos();
    if (user?.id) {
      fetchAcademyProgress(user.id);
    }
  }, [user?.id]);

  const fetchAcademyVideos = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('creator_academy_videos')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) throw error;
      
      if (data && data.length > 0) {
        setAcademyVideos(data);
      } else {
        setAcademyVideos(MODULES);
      }
    } catch (err) {
      console.error('Error fetching academy videos:', err);
      setAcademyVideos(MODULES);
    } finally {
      setLoading(false);
    }
  };

  const isModuleCompleted = (moduleId) => {
    return academyProgress.some(p => p.module_id === moduleId && p.status === 'completed');
  };

  const calculateTotalProgress = () => {
    if (academyVideos.length === 0) return 0;
    const completed = academyVideos.filter(m => isModuleCompleted(m.id)).length;
    return Math.round((completed / academyVideos.length) * 100);
  };

  const renderModule = (module) => (
    <TouchableOpacity 
      key={module.id}
      style={[
        styles.moduleCard, 
        { 
          backgroundColor: colors.surface, 
          borderColor: isModuleCompleted(module.id) ? '#34C75944' : colors.border 
        }
      ]}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        const url = module.video_url || '';
        const isHeyGen = url.includes('heygen.com');
        const isDirectVideo = url.toLowerCase().endsWith('.mp4') || url.toLowerCase().endsWith('.mov');

        if (isHeyGen) {
           console.log('Opening HeyGen education node:', url);
           WebBrowser.openBrowserAsync(url);
           if (user?.id) completeModule(user.id, module.id);
        } else if (url && isDirectVideo) {
           navigation.navigate('CoursePlayer', { module });
        } else if (url) {
           // Fallback for other educational links
           WebBrowser.openBrowserAsync(url);
           if (user?.id) completeModule(user.id, module.id);
        } else {
           console.warn('No video source found for module:', module.id, module.title);
        }
      }}
    >
      <View style={[styles.moduleIconContainer, { backgroundColor: (isModuleCompleted(module.id) ? '#34C759' : (module.color || '#7B2FFF')) + '22' }]}>
        <Ionicons 
          name={isModuleCompleted(module.id) ? 'checkmark-circle' : (module.icon || 'play-outline')} 
          size={24} 
          color={isModuleCompleted(module.id) ? '#34C759' : (module.color || '#7B2FFF')} 
        />
      </View>
      <View style={styles.moduleInfo}>
        <View style={styles.moduleHeader}>
          <Text style={[styles.moduleDifficulty, { color: isModuleCompleted(module.id) ? '#34C759' : (module.color || colors.primary) }]}>
            {isModuleCompleted(module.id) ? 'COMPLETED' : (module.difficulty || 'BEGINNER').toUpperCase()}
          </Text>
          <Text style={[styles.moduleDuration, { color: colors.textMuted }]}>{module.duration || '5 min'}</Text>
        </View>
        <Text style={[styles.moduleTitle, { color: colors.textPrimary }]}>{module.title || 'Untitled Lesson'}</Text>
        <Text style={[styles.moduleDesc, { color: colors.textSecondary }]} numberOfLines={2}>
          {module.description || 'No description provided.'}
        </Text>
      </View>
      <View style={styles.moduleAction}>
        <Ionicons 
          name={isModuleCompleted(module.id) ? 'checkmark-done-circle' : 'play-circle'} 
          size={32} 
          color={isModuleCompleted(module.id) ? '#34C759' : (module.color || colors.primary)} 
        />
      </View>
    </TouchableOpacity>
  );

  const [showGraduation, setShowGraduation] = useState(false);

  useEffect(() => {
    if (calculateTotalProgress() === 100 && academyProgress.length > 0) {
      handleGraduation();
    }
  }, [academyProgress]);

  const handleGraduation = async () => {
    try {
      // Check if already graduated
      const { data } = await supabase
        .from('creator_achievements')
        .select('*')
        .eq('user_id', user?.id)
        .eq('type', 'vibe_architect')
        .single();
      
      if (!data) {
        // Unlock achievement
        await supabase.from('creator_achievements').insert({
          user_id: user?.id,
          type: 'vibe_architect',
          metadata: { graduate_date: new Date().toISOString() }
        });
        
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setShowGraduation(true);
      }
    } catch (err) {
      console.error('Graduation error:', err);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={isDark ? ['#0f0f0f', '#000'] : ['#FDFDFF', '#F5F7FA']}
        style={StyleSheet.absoluteFill}
      />
      
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <BlurView intensity={20} tint={isDark ? "dark" : "light"} style={styles.backBlur}>
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </BlurView>
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>{i18n.t('creator_academy')}</Text>
          <TouchableOpacity style={styles.backButton}>
            <BlurView intensity={20} tint={isDark ? "dark" : "light"} style={styles.backBlur}>
              <Ionicons name="bookmark-outline" size={20} color={colors.textPrimary} />
            </BlurView>
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          {/* ... existing hero and tabs ... */}
          
          <View style={styles.heroSection}>
            <LinearGradient
              colors={['#7B2FFF', '#FF3399']}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 1}}
              style={styles.heroCard}
            >
              <View style={styles.heroTextContent}>
                <Text style={styles.heroTitle}>{i18n.t('master_the_art_of_the_vibe')}</Text>
                <Text style={styles.heroSubtitle}>{i18n.t('your_guide_to_becoming_a_top_architect_i')}</Text>
                <TouchableOpacity 
                  style={styles.continueButton}
                  onPress={() => {
                    const firstModule = academyVideos.find(m => !isModuleCompleted(m.id)) || academyVideos[0];
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    if (firstModule.video_url?.includes('heygen.com')) {
                      WebBrowser.openBrowserAsync(firstModule.video_url);
                    } else {
                      navigation.navigate('CoursePlayer', { module: firstModule });
                    }
                  }}
                >
                  <Text style={styles.continueButtonText}>
                    {calculateTotalProgress() === 100 ? 'Review Lessons' : 'Continue Learning'}
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={styles.heroGraphic}>
                 <Ionicons name="school" size={80} color="rgba(255,255,255,0.2)" />
              </View>
            </LinearGradient>
          </View>

          <View style={styles.tabContainer}>
            <TouchableOpacity 
              style={[styles.tab, activeTab === 'courses' && { borderBottomColor: colors.primary }]}
              onPress={() => setActiveTab('courses')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'courses' ? colors.textPrimary : colors.textMuted }]}>{i18n.t('courses')}</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.tab, activeTab === 'guides' && { borderBottomColor: colors.primary }]}
              onPress={() => setActiveTab('guides')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'guides' ? colors.textPrimary : colors.textMuted }]}>{i18n.t('guides')}</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.tab, activeTab === 'events' && { borderBottomColor: colors.primary }]}
              onPress={() => setActiveTab('events')}
            >
              <Text style={[styles.tabText, { color: activeTab === 'events' ? colors.textPrimary : colors.textMuted }]}>{i18n.t('events')}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.moduleList}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>{i18n.t('featured_modules')}</Text>
            {loading ? (
              <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} />
            ) : (
              academyVideos.map(renderModule)
            )}
          </View>

          <View style={styles.certificationCard}>
            <BlurView intensity={30} tint="dark" style={styles.certBlur}>
               <View style={styles.certIcon}>
                  <Ionicons name={calculateTotalProgress() === 100 ? "ribbon" : "ribbon-outline"} size={40} color="#FFD700" />
               </View>
               <View style={styles.certTextContent}>
                  <Text style={styles.certTitle}>{i18n.t('vibe_architect_certification')}</Text>
                  <Text style={styles.certDesc}>
                    {calculateTotalProgress() === 100 
                      ? "Congratulations! You are a certified Vibe Architect." 
                      : "Complete all core modules to earn your verified creator badge."}
                  </Text>
                  <View style={styles.certProgress}>
                     <View style={styles.certProgressBarBg}>
                        <View style={[styles.certProgressBarFill, { width: `${calculateTotalProgress()}%` }]} />
                     </View>
                     <Text style={styles.certProgressText}>{calculateTotalProgress()}% Complete</Text>
                  </View>
               </View>
            </BlurView>
          </View>
        </ScrollView>
      </SafeAreaView>

      {/* Graduation Modal */}
      {showGraduation && (
        <View style={styles.gradOverlay}>
          <BlurView intensity={90} tint="dark" style={StyleSheet.absoluteFill}>
            <View style={styles.gradContent}>
              <LinearGradient
                colors={['#FFD700', '#FFA500']}
                style={styles.gradBadge}
              >
                <Ionicons name="ribbon" size={80} color="#fff" />
              </LinearGradient>
              <Text style={styles.gradTitle}>{i18n.t('graduation_complete')}</Text>
              <Text style={styles.gradSubtitle}>{i18n.t('you_are_now_a_certified_vibe_architect')}</Text>
              <Text style={styles.gradDesc}>{i18n.t('advanced_creative_nodes_have_been_unlock')}</Text>
              <TouchableOpacity 
                style={styles.gradBtn}
                onPress={() => setShowGraduation(false)}
              >
                <Text style={styles.gradBtnText}>{i18n.t('enter_the_studio')}</Text>
              </TouchableOpacity>
            </View>
          </BlurView>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
  },
  backBlur: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  heroSection: {
    marginBottom: 32,
  },
  heroCard: {
    borderRadius: 24,
    padding: 24,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  heroTextContent: {
    flex: 1,
    zIndex: 2,
  },
  heroTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
  },
  continueButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  continueButtonText: {
    color: '#000',
    fontSize: 12,
    fontWeight: 'bold',
  },
  heroGraphic: {
    position: 'absolute',
    right: -10,
    bottom: -10,
    opacity: 0.5,
  },
  tabContainer: {
    flexDirection: 'row',
    marginBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  tab: {
    paddingBottom: 12,
    marginRight: 24,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginBottom: 16,
    opacity: 0.6,
  },
  moduleList: {
    marginBottom: 32,
  },
  moduleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 16,
  },
  moduleIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  moduleInfo: {
    flex: 1,
  },
  moduleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  moduleDifficulty: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  moduleDuration: {
    fontSize: 10,
    fontWeight: '600',
  },
  moduleTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  moduleDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
  moduleAction: {
    marginLeft: 12,
  },
  certificationCard: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.3)',
  },
  certBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
  },
  certIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 20,
  },
  certTextContent: {
    flex: 1,
  },
  certTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  certDesc: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 12,
  },
  certProgress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  certProgressBarBg: {
    flex: 1,
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 3,
  },
  certProgressBarFill: {
    height: '100%',
    backgroundColor: '#FFD700',
    borderRadius: 3,
  },
  certProgressText: {
    color: '#FFD700',
    fontSize: 10,
    fontWeight: 'bold',
  },
  gradOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
  },
  gradContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  gradBadge: {
    width: 140,
    height: 140,
    borderRadius: 70,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
  },
  gradTitle: {
    color: '#FFD700',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 4,
    textAlign: 'center',
    marginBottom: 12,
  },
  gradSubtitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 24,
  },
  gradDesc: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 40,
  },
  gradBtn: {
    width: '100%',
    height: 60,
    borderRadius: 20,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  gradBtnText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
});

export default CreatorAcademyScreen;
