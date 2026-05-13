import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  ScrollView, 
  TouchableOpacity, 
  useWindowDimensions, 
  Animated,
  ActivityIndicator,
  Alert
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../store/useAuthStore';
import { supabase } from '../utils/supabase';
import { useTheme } from '../hooks/useTheme';

const BloggerDashboardScreen = ({ navigation }) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const { vibe } = useTheme();
  
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    views: 124500,
    likes: 42300,
    shares: 8900,
    comments: 2100,
    balance: 540.25,
    pending: 120.00
  });

  const [followerCount, setFollowerCount] = useState(0);
  const [hasStrikes, setHasStrikes] = useState(false);
  const [isEligible, setIsEligible] = useState(false);

  useEffect(() => {
    fetchBloggerData();
    fetchRealStats();
  }, []);

  const fetchRealStats = async () => {
    try {
      // 1. Fetch dynamic stats directly from videos for 100% accuracy
      const { data: videosData } = await supabase
        .from('videos')
        .select('views, likes, like_count, shares_count, comments')
        .eq('user_id', user.id);

      const totalViews = videosData?.reduce((sum, v) => sum + Number(v.views || 0), 0) || 0;
      const totalLikes = videosData?.reduce((sum, v) => sum + Number(v.likes ?? v.like_count ?? 0), 0) || 0;
      const totalShares = videosData?.reduce((sum, v) => sum + Number(v.shares_count || 0), 0) || 0;
      const totalComments = videosData?.reduce((sum, v) => sum + Number(v.comments || 0), 0) || 0;

      // 2. Fetch blogger_stats for financial balances
      const { data, error } = await supabase
        .from('blogger_stats')
        .select('*')
        .eq('user_id', user.id)
        .single();
      
      if (error && error.code !== 'PGRST116') throw error;
      
      setStats({
        views: totalViews,
        likes: totalLikes,
        shares: totalShares,
        comments: totalComments,
        balance: data ? parseFloat(data.current_balance || 0) : (totalViews * 0.005), // Dynamic fallback
        pending: data ? parseFloat(data.pending_payouts || 0) : 0
      });
    } catch (error) {
      console.error('Error fetching real stats:', error);
    }
  };

  const fetchBloggerData = async () => {
    try {
      setLoading(true);
      
      // Fetch follower count
      const { count: followers, error: followerError } = await supabase
        .from('follows')
        .select('*', { count: 'exact', head: true })
        .eq('following_id', user.id);
        
      if (followerError) throw followerError;
      setFollowerCount(followers || 0);

      // Fetch profile for strikes
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('strikes')
        .eq('id', user.id)
        .single();

      if (profileError) throw profileError;
      setHasStrikes((profile.strikes || 0) > 0);

      // Eligibility check: 5000+ followers and 0 strikes (Bypassed for Master Creator)
      const isOwner = user.id === '6c845bf5-cccf-4f3e-a155-8b8c60cab073';
      setIsEligible(isOwner || ((followers || 0) >= 5000 && (profile.strikes || 0) === 0));

    } catch (error) {
      console.error('Error fetching blogger data:', error);
    } finally {
      setLoading(false);
    }
  };

  const StatCard = ({ icon, label, value, color }) => (
    <BlurView intensity={20} tint="light" style={[styles.statCard, { width: (width - 40) / 2 }]}>
      <LinearGradient colors={[color + '22', 'transparent']} style={styles.statGradient} />
      <MaterialCommunityIcons name={icon} size={24} color={color} />
      <Text style={[styles.statValue, { color }]}>{value.toLocaleString()}</Text>
      <Text style={styles.statLabel}>{label.toUpperCase()}</Text>
    </BlurView>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FFCC00" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#000', '#0a0a0a']} style={StyleSheet.absoluteFill} />
      
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={styles.headerTitle}>BLOGGER ENGINE</Text>
            <Text style={{ color: '#FFCC00', fontSize: 9, fontWeight: '900', letterSpacing: 2 }}>v2.7.8 • SYNCED</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.balanceCard}>
          <LinearGradient colors={['#FFCC00', '#FF3399']} start={{x:0, y:0}} end={{x:1, y:1}} style={styles.balanceGradient} />
          <Text style={styles.balanceLabel}>NEURAL EARNINGS</Text>
          <Text style={styles.balanceValue}>${stats.balance.toFixed(2)}</Text>
          <View style={styles.pendingRow}>
            <MaterialCommunityIcons name="clock-outline" size={14} color="rgba(255,255,255,0.6)" />
            <Text style={styles.pendingText}>PENDING: ${stats.pending.toFixed(2)}</Text>
          </View>
        </View>

        <View style={styles.statsGrid}>
          <StatCard icon="eye-outline" label="Views" value={stats.views} color="#00CCFF" />
          <StatCard icon="heart-pulse" label="Likes" value={stats.likes} color="#FF3399" />
          <StatCard icon="share-variant" label="Shares" value={stats.shares} color="#00FF99" />
          <StatCard icon="comment-text-multiple-outline" label="Comments" value={stats.comments} color="#7B2FFF" />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>SYNERGY PROTOCOL</Text>
        </View>

        <BlurView intensity={30} tint="dark" style={styles.eligibilityCard}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressTitle}>NEURAL BRIDGE PROGRESS</Text>
            <Text style={styles.progressValue}>{Math.min(100, (followerCount / 5000) * 100).toFixed(1)}%</Text>
          </View>
          <View style={styles.progressBarBg}>
            <LinearGradient 
              colors={['#FFCC00', '#00FF99']} 
              start={{x:0, y:0}} end={{x:1, y:0}} 
              style={[styles.progressBarFill, { width: `${Math.min(100, (followerCount / 5000) * 100)}%` }]} 
            />
          </View>
          <Text style={styles.multiplierText}>
            CURRENT MULTIPLIER: {followerCount >= 5000 ? '100% (FULL SYNC)' : '1% (CALIBRATING)'}
          </Text>

          <View style={[styles.eligibilityRow, { marginTop: 20 }]}>
            <MaterialCommunityIcons 
              name={followerCount >= 5000 ? "check-circle" : "close-circle"} 
              size={20} 
              color={followerCount >= 5000 ? "#00FF99" : "#FF4444"} 
            />
            <Text style={styles.eligibilityText}>Followers: {followerCount.toLocaleString()} / 5,000</Text>
          </View>
          <View style={styles.eligibilityRow}>
            <MaterialCommunityIcons 
              name={!hasStrikes ? "check-circle" : "alert-circle"} 
              size={20} 
              color={!hasStrikes ? "#00FF99" : "#FF4444"} 
            />
            <Text style={styles.eligibilityText}>Account Integrity: {hasStrikes ? "Violations Detected" : "Clear"}</Text>
          </View>

          {!isEligible ? (
            <View style={styles.lockMessage}>
              <MaterialCommunityIcons name="lock" size={16} color="rgba(255,255,255,0.4)" />
              <Text style={styles.lockText}>REACH 5,000 FOLLOWERS TO UNLOCK SYNERGY</Text>
            </View>
          ) : (
            <TouchableOpacity style={styles.applyButton}>
              <LinearGradient colors={['#00FF99', '#00CCFF']} start={{x:0, y:0}} end={{x:1, y:1}} style={styles.applyGradient}>
                <Text style={styles.applyText}>INITIALIZE SYNERGY</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </BlurView>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>ARTIST CAMPAIGNS</Text>
        </View>

        <View style={styles.emptyCampaigns}>
          <MaterialCommunityIcons name="broadcast-off" size={40} color="rgba(255,255,255,0.1)" />
          <Text style={styles.emptyText}>No active campaigns in your dimension yet.</Text>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 30 },
  backButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 2 },
  balanceCard: { marginHorizontal: 20, padding: 30, borderRadius: 32, overflow: 'hidden', alignItems: 'center', marginBottom: 25 },
  balanceGradient: { ...StyleSheet.absoluteFillObject, opacity: 0.9 },
  balanceLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 10 },
  balanceValue: { color: '#fff', fontSize: 48, fontWeight: '900' },
  pendingRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 },
  pendingText: { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '800' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 15, gap: 10, marginBottom: 30 },
  statCard: { padding: 20, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  statGradient: { position: 'absolute', top: 0, left: 0, right: 0, height: 80 },
  statValue: { fontSize: 24, fontWeight: '900', marginTop: 15 },
  statLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '800', letterSpacing: 1, marginTop: 4 },
  sectionHeader: { paddingHorizontal: 25, marginBottom: 15 },
  sectionTitle: { color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: '900', letterSpacing: 3 },
  eligibilityCard: { marginHorizontal: 20, padding: 25, borderRadius: 28, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  eligibilityRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  eligibilityText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  progressTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  progressValue: { color: '#00FF99', fontSize: 12, fontWeight: '900' },
  progressBarBg: { height: 8, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 4, overflow: 'hidden', marginBottom: 10 },
  progressBarFill: { height: '100%', borderRadius: 4 },
  multiplierText: { color: 'rgba(255,255,255,0.3)', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  lockMessage: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 15, justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 12 },
  lockText: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900' },
  applyButton: { marginTop: 20 },
  applyGradient: { height: 56, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  applyText: { color: '#000', fontWeight: '900', letterSpacing: 1 },
  emptyCampaigns: { alignItems: 'center', marginTop: 40, opacity: 0.5 },
  emptyText: { color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: 15 }
});

export default BloggerDashboardScreen;
