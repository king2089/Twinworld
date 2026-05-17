import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Dimensions, 
  TouchableOpacity, 
  ScrollView, 
  Image, 
  StatusBar 
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withSpring,
  interpolate,
  Extrapolate
} from 'react-native-reanimated';
import { useTheme } from '../hooks/useTheme';
import { supabase } from '../utils/supabase';
import { useAuthStore } from '../store/useAuthStore';
import { useCreatorStore } from '../store/useCreatorStore';
import { useVideoStore } from '../store/useVideoStore';
import { SYSTEM_SETTINGS } from '../config/systemSettings';
import { SOFTWARE_VERSION } from '../config/softwareVersion';

const { width, height } = Dimensions.get('window');

const StudioScreen = ({ navigation }) => {
  const { vibe } = useTheme();
  const { user, profile } = useAuthStore();
  const insets = useSafeAreaInsets();
  
  const { 
    analyticsSummary, 
    fetchRollupAnalytics, 
    monetizationStats, 
    fetchMonetizationData 
  } = useCreatorStore();
  const { profileVideos, fetchProfileVideos } = useVideoStore();

  const [loading, setLoading] = useState(true);
  const [aiSelves, setAiSelves] = useState([]);

  const scrollY = useSharedValue(0);
  const interfaceOpacity = useSharedValue(0);

  useEffect(() => {
    const initStudio = async () => {
      if (user?.id) {
        const lastMonth = new Date();
        lastMonth.setMonth(lastMonth.getMonth() - 1);
        
        await Promise.all([
          fetchRollupAnalytics(user.id, lastMonth.toISOString(), new Date().toISOString()),
          fetchMonetizationData(user.id),
          fetchProfileVideos(user.id, 0),
          fetchStudioManifest()
        ]);
      }
      interfaceOpacity.value = withTiming(1, { duration: 800 });
    };
    initStudio();
  }, [user?.id]);

  // Dynamic Neural Frequency Calculation (Engagement Resonance)
  const neuralFrequency = useMemo(() => {
    if (!analyticsSummary) return 88; // Baseline sentience
    const engagement = parseFloat(analyticsSummary.engagement_rate || 0);
    const views = parseInt(analyticsSummary.total_views || 0);
    // Algorithm: Base 85% + engagement bonus + scale factor
    const score = 85 + (engagement * 1.5) + Math.min(10, views / 100000);
    return Math.min(99.9, score).toFixed(1);
  }, [analyticsSummary]);

  const fetchStudioManifest = async () => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase
        .from('ai_selves')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      
      if (!error && data) setAiSelves(data);
    } catch (err) {
      console.error('[Studio Hub] Manifest fetch failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const headerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, 50], [1, 0], Extrapolate.CLAMP),
    transform: [{ translateY: interpolate(scrollY.value, [0, 50], [0, -10], Extrapolate.CLAMP) }]
  }));

  const InsightCard = ({ label, value, icon, color }) => (
    <View style={styles.insightCard}>
      <BlurView intensity={20} tint="dark" style={styles.insightBlur}>
        <View style={[styles.insightIcon, { backgroundColor: color + '22' }]}>
          <MaterialCommunityIcons name={icon} size={20} color={color} />
        </View>
        <Text style={styles.insightValue}>{value}</Text>
        <Text style={styles.insightLabel}>{label}</Text>
      </BlurView>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#000', '#0a0a0a']} style={StyleSheet.absoluteFill} />
      
      {/* Sentient Background Glow */}
      <View style={[styles.bgGlow, { backgroundColor: '#00CCFF', top: -100, left: -100, opacity: 0.1 }]} />
      <View style={[styles.bgGlow, { backgroundColor: '#FF3399', bottom: -100, right: -100, opacity: 0.1 }]} />

      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <Animated.View style={[styles.header, headerStyle]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerSubtitle}>CREATOR STUDIO</Text>
            <Text style={styles.headerTitle}>HUB 2.0</Text>
          </View>
          <TouchableOpacity 
            style={styles.profileBtn}
            onPress={() => navigation.navigate('UserProfile')}
          >
            <Image source={{ uri: profile?.avatar_url }} style={styles.profileImg} />
            <View style={[styles.statusDot, { backgroundColor: '#00CCFF' }]} />
          </TouchableOpacity>
        </Animated.View>

        <Animated.ScrollView 
          onScroll={(e) => { scrollY.value = e.nativeEvent.contentOffset.y; }}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* NEURAL FREQUENCY DASHBOARD */}
          <View style={styles.dashContainer}>
            <LinearGradient 
              colors={['#00CCFF', '#FF3399']} 
              style={styles.dashGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            />
            <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
            
            <View style={styles.dashHeader}>
              <View>
                <Text style={styles.dashLabel}>NEURAL FREQUENCY</Text>
                <Text style={styles.dashValue}>{neuralFrequency}% <Text style={styles.dashSubValue}>SYNC</Text></Text>
              </View>
              <MaterialCommunityIcons name="sine-wave" size={42} color="#00CCFF" />
            </View>
            <View style={styles.insightsGrid}>
              <InsightCard 
                label="TOTAL VIEWS" 
                value={analyticsSummary?.total_views ? (parseInt(analyticsSummary.total_views) / 1000).toFixed(1) + 'K' : '0'} 
                icon="eye-outline" 
                color="#00CCFF" 
              />
              <InsightCard 
                label="AI CASTS" 
                value={aiSelves.length} 
                icon="auto-fix" 
                color="#FF3399" 
              />
              <InsightCard 
                label="EARNINGS" 
                value={monetizationStats?.total_earned ? `$${parseFloat(monetizationStats.total_earned).toFixed(1)}` : '$0'} 
                icon="currency-usd" 
                color="#00FFCC" 
              />
            </View>
          </View>

          {/* IDENTITY HUB: AI SELVES */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>MY NEURAL IDENTITIES</Text>
            <TouchableOpacity onPress={() => navigation.navigate('AISelfCreator')}>
              <Text style={styles.sectionAction}>CREATE NEW</Text>
            </TouchableOpacity>
          </View>
          
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.selvesScroll}>
            <TouchableOpacity 
              style={styles.addSelfBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                navigation.navigate('AISelfCreator');
              }}
            >
              <BlurView intensity={20} tint="dark" style={styles.addSelfBlur}>
                <Ionicons name="add" size={32} color="#fff" />
              </BlurView>
              <Text style={styles.selfLabel}>MANIFEST</Text>
            </TouchableOpacity>

            {aiSelves.map((self) => (
              <View key={self.id} style={styles.selfNode}>
                <View style={styles.selfAvatarContainer}>
                  <Image source={require('../../assets/twinai.webp')} style={styles.selfAvatar} />
                  <View style={[styles.selfStatus, { backgroundColor: self.status === 'ready' ? '#00FFCC' : '#FFE600' }]} />
                </View>
                <Text style={styles.selfLabel} numberOfLines={1}>{self.name || 'AI Self'}</Text>
              </View>
            ))}
          </ScrollView>

          {/* CREATIVE NODES */}
          <Text style={styles.sectionTitle}>CREATIVE NODES</Text>
          <View style={styles.nodesGrid}>
            {[
              { id: 'stage', label: 'THE STAGE', icon: 'movie-open-play', color: '#FF3399', screen: 'Stage' },
              { id: 'lab', label: 'NEURAL LAB', icon: 'flask-outline', color: '#00CCFF', screen: 'NeuralLab' },
              { id: 'assets', label: 'ASSET VAULT', icon: 'folder-outline', color: '#FFE600', screen: 'Wallet' },
              { id: 'monetize', label: 'REVENUE', icon: 'bank-outline', color: '#00FFCC', screen: 'Wallet' }
            ].map(node => (
              <TouchableOpacity 
                key={node.id} 
                style={styles.nodeItem}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  navigation.navigate(node.screen);
                }}
              >
                <BlurView intensity={20} tint="dark" style={styles.nodeBlur}>
                  <MaterialCommunityIcons name={node.icon} size={28} color={node.color} />
                  <Text style={[styles.nodeLabel, { color: node.color }]}>{node.label}</Text>
                </BlurView>
              </TouchableOpacity>
            ))}
          </View>

          {/* RECENT CASTS */}
          <Text style={styles.sectionTitle}>RECENT CASTS</Text>
          <View style={styles.recentCasts}>
            {profileVideos.slice(0, 3).map(video => (
              <TouchableOpacity 
                key={video.id} 
                style={styles.castItem}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  navigation.navigate('VideoDetail', { videoId: video.id, initialVideos: profileVideos });
                }}
              >
                <Image 
                  source={{ uri: video.thumbnail_url || video.thumbnail }} 
                  style={styles.castThumb} 
                />
                <View style={styles.castInfo}>
                  <Text style={styles.castTitle} numberOfLines={1}>{video.caption?.toUpperCase() || 'UNTITLED_MANIFEST'}</Text>
                  <Text style={styles.castMeta}>
                    Processed {new Date(video.created_at).toLocaleDateString()} • {video.views >= 1000 ? (video.views/1000).toFixed(1) + 'K' : video.views} Views
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.3)" />
              </TouchableOpacity>
            ))}
            {profileVideos.length === 0 && !loading && (
              <View style={styles.emptyCasts}>
                <MaterialCommunityIcons name="movie-open-outline" size={32} color="rgba(255,255,255,0.1)" />
                <Text style={styles.emptyText}>NO NEURAL CASTS RECORDED</Text>
              </View>
            )}
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>NEURAL STUDIO HUB V{SOFTWARE_VERSION.version}</Text>
            <View style={[styles.footerDot, { backgroundColor: '#00CCFF' }]} />
            <Text style={styles.footerStatus}>STABLE REALITY ACTIVE</Text>
          </View>

        </Animated.ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  bgGlow: { position: 'absolute', width: 300, height: 300, borderRadius: 150, blurRadius: 100 },
  safeArea: { flex: 1 },
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 20, 
    paddingVertical: 10,
    zIndex: 10 
  },
  backBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerTitleContainer: { alignItems: 'center' },
  headerSubtitle: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 4 },
  profileBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: '#00CCFF', padding: 2 },
  profileImg: { width: '100%', height: '100%', borderRadius: 20 },
  statusDot: { position: 'absolute', bottom: 0, right: 0, width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: '#000' },
  
  scrollContent: { padding: 20, paddingBottom: 100 },
  
  dashContainer: { 
    borderRadius: 32, 
    overflow: 'hidden', 
    padding: 24, 
    marginBottom: 32,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  dashGradient: { ...StyleSheet.absoluteFillObject },
  dashHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  dashLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  dashValue: { color: '#fff', fontSize: 32, fontWeight: '900' },
  dashSubValue: { color: '#00CCFF', fontSize: 14 },
  insightsGrid: { flexDirection: 'row', gap: 12 },
  insightCard: { flex: 1, height: 100, borderRadius: 20, overflow: 'hidden' },
  insightBlur: { flex: 1, padding: 12, justifyContent: 'center' },
  insightIcon: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  insightValue: { color: '#fff', fontSize: 16, fontWeight: '900' },
  insightLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, fontWeight: '800' },

  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  sectionTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontWeight: '900', letterSpacing: 2, marginBottom: 15 },
  sectionAction: { color: '#00CCFF', fontSize: 11, fontWeight: '900' },

  selvesScroll: { marginHorizontal: -20, paddingHorizontal: 20, marginBottom: 32 },
  addSelfBtn: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', gap: 8 },
  addSelfBlur: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.3)' },
  selfNode: { width: 80, alignItems: 'center', gap: 8 },
  selfAvatarContainer: { width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderColor: '#FF3399', padding: 2 },
  selfAvatar: { width: '100%', height: '100%', borderRadius: 30 },
  selfStatus: { position: 'absolute', bottom: 0, right: 0, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#000' },
  selfLabel: { color: '#fff', fontSize: 10, fontWeight: '900', textAlign: 'center' },

  nodesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 32 },
  nodeItem: { width: (width - 52) / 2, height: 100, borderRadius: 24, overflow: 'hidden' },
  nodeBlur: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  nodeLabel: { fontSize: 12, fontWeight: '900', letterSpacing: 1 },

  recentCasts: { gap: 12, marginBottom: 40 },
  castItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 20, padding: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  castThumb: { width: 60, height: 80, borderRadius: 12, backgroundColor: '#111' },
  castInfo: { flex: 1, marginLeft: 15 },
  castTitle: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 1 },
  castMeta: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '800', marginTop: 4 },
  emptyCasts: { padding: 40, alignItems: 'center', gap: 10 },
  emptyText: { color: 'rgba(255,255,255,0.15)', fontSize: 10, fontWeight: '900', letterSpacing: 2 },

  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: 0.3, paddingVertical: 20 },
  footerText: { color: '#fff', fontSize: 8, fontWeight: '900', letterSpacing: 2 },
  footerDot: { width: 4, height: 4, borderRadius: 2 },
  footerStatus: { color: '#fff', fontSize: 8, fontWeight: '800' }
});

export default StudioScreen;
