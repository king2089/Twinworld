import i18n from '../i18n';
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
  Alert,
  Modal
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../store/useAuthStore';
import { useCreatorStore } from '../store/useCreatorStore';
import { supabase } from '../utils/supabase';
import { useTheme } from '../hooks/useTheme';

const BloggerDashboardScreen = ({ navigation }) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const user = useAuthStore(state => state?.user);
  const { bankAccount, fetchMonetizationData } = useCreatorStore();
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

  const [synergyModalVisible, setSynergyModalVisible] = useState(false);
  const [synergyStep, setSynergyStep] = useState(0);
  const [bloggerModeActive, setBloggerModeActive] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);

  const handleCashout = async () => {
    if (stats.balance < 10) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Minimum Threshold', 'Minimum threshold of $10.00 is required for instant settled cashout.');
      return;
    }

    if (!bankAccount) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        "NEURAL LINK REQUIRED",
        "To authorize cashouts, you must link an external bank account or onboard with Stripe.",
        [
          { text: "CANCEL", style: "cancel" },
          { text: "LINK BANK / STRIPE", onPress: () => navigation.navigate("ConnectBank") }
        ]
      );
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowWithdrawModal(true);
  };

  const confirmCashout = async () => {
    try {
      setIsWithdrawing(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

      const { data, error } = await supabase.rpc('withdraw_blogger_earnings', {
        p_user_id: user.id,
        p_amount: parseFloat(stats.balance)
      });

      if (error) throw error;

      if (data) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert('Cashout Successful', `Successfully cashed out $${stats.balance.toFixed(2)} settled balance to Twin World Express Gateway!`);
        setStats(prev => ({ ...prev, balance: 0 }));
      } else {
        throw new Error('Transaction failed in secure ledger handshake.');
      }
    } catch (err) {
      console.warn('[BloggerDashboard] Payout failed:', err.message);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Settlement failed', err.message);
    } finally {
      setIsWithdrawing(false);
      setShowWithdrawModal(false);
    }
  };

  const handleInitializeSynergy = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      setSynergyModalVisible(true);
      setSynergyStep(1);

      // Step 1 animation
      setTimeout(() => {
        setSynergyStep(2);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }, 1500);

      // Step 2 animation
      setTimeout(() => {
        setSynergyStep(3);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }, 3000);

      // Step 3 animation -> Commit to DB!
      setTimeout(async () => {
        try {
          const nextActive = !bloggerModeActive;
          const { error } = await supabase
            .from('profiles')
            .update({ blogger_mode_active: nextActive })
            .eq('id', user.id);

          if (error) throw error;

          setBloggerModeActive(nextActive);
          setSynergyStep(4);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (err) {
          console.error('[Synergy Init Error]:', err);
          Alert.alert('Synergy Calibration Failure', err.message);
          setSynergyModalVisible(false);
        }
      }, 4500);

    } catch (e) {
      console.error(e);
    }
  };

  const [campaigns, setCampaigns] = useState([
    {
      id: 'audio_boost_1',
      title: 'AURA FLUX (EDM SYNCLINK)',
      artist: 'DJ HYPERION',
      type: 'Audio Synclink',
      rate: '1.8 TC per 1k views',
      status: 'AVAILABLE',
      icon: 'music-box-outline',
      color: '#00CCFF',
      details: 'Earn extra Twin Credits by adding DJ Hyperion\'s viral track "Aura Flux" to your dynamic video stories.'
    },
    {
      id: 'brand_placement_1',
      title: 'NEURAL WEAR: THE GATEWAY',
      artist: 'AETHER APPAREL',
      type: 'Brand Placement',
      rate: '500 TC Flat Payout',
      status: 'APPLY',
      icon: 'tag-outline',
      color: '#FF3399',
      details: 'Showcase the official Aether Apparel avatar filter in a 15-second high-resonance story clip.'
    },
    {
      id: 'ad_injection_1',
      title: 'DYNAMIC INTERSTITIAL SYNCLINK',
      artist: 'SYSTEM PORTAL ADS',
      type: 'End-roll Ad Stream',
      rate: '4.2 TC per hour active',
      status: 'ACTIVE',
      icon: 'play-network-outline',
      color: '#00FF99',
      details: 'Inject minimal dynamic glassmorphic end-roll overlays onto your trending posts.'
    }
  ]);

  const handleCampaignPress = (campaign) => {
    Alert.alert(
      campaign.title,
      `${campaign.details}\n\nType: ${campaign.type}\nRate: ${campaign.rate}\n\nWould you like to initiate this campaign?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: campaign.status === 'ACTIVE' ? 'Pause Sync' : 'Sync Campaign', 
          onPress: () => {
            setCampaigns(prev => prev.map(c => {
              if (c.id === campaign.id) {
                const nextStatus = c.status === 'ACTIVE' ? 'AVAILABLE' : 'ACTIVE';
                return { ...c, status: nextStatus };
              }
              return c;
            }));
          } 
        }
      ]
    );
  };

  useEffect(() => {
    fetchBloggerData();
    fetchRealStats();
    if (user?.id) {
      fetchMonetizationData(user.id);
    }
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
      setFollowerCount((followers || 0) + (user.id === '6c845bf5-cccf-4f3e-a155-8b8c60cab073' ? 500000 : 0));

      // Fetch profile for strikes & blogger mode status
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('strikes, blogger_mode_active')
        .eq('id', user.id)
        .single();

      if (profileError) throw profileError;
      setHasStrikes((profile.strikes || 0) > 0);
      setBloggerModeActive(profile.blogger_mode_active || false);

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
            <Text style={styles.headerTitle}>{i18n.t('blogger_engine')}</Text>
            <Text style={{ color: '#FFCC00', fontSize: 9, fontWeight: '900', letterSpacing: 2 }}>{i18n.t('v2_7_8_synced')}</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.balanceCard}>
          <LinearGradient colors={['#FFCC00', '#FF3399']} start={{x:0, y:0}} end={{x:1, y:1}} style={styles.balanceGradient} />
          <Text style={styles.balanceLabel}>{i18n.t('neural_earnings')}</Text>
          <Text style={styles.balanceValue}>${stats.balance.toFixed(2)}</Text>
          <View style={styles.pendingRow}>
            <MaterialCommunityIcons name="clock-outline" size={14} color="rgba(255,255,255,0.6)" />
            <Text style={styles.pendingText}>PENDING: ${stats.pending.toFixed(2)}</Text>
          </View>

          <TouchableOpacity 
            style={styles.balancePayoutBtn}
            onPress={handleCashout}
          >
            <Text style={styles.balancePayoutBtnText}>{i18n.t('instant_cashout')}</Text>
            <Ionicons name="flash" size={12} color="#FF3399" />
          </TouchableOpacity>
        </View>

        <View style={styles.statsGrid}>
          <StatCard icon="eye-outline" label="Views" value={stats.views} color="#00CCFF" />
          <StatCard icon="heart-pulse" label="Likes" value={stats.likes} color="#FF3399" />
          <StatCard icon="share-variant" label="Shares" value={stats.shares} color="#00FF99" />
          <StatCard icon="comment-text-multiple-outline" label="Comments" value={stats.comments} color="#7B2FFF" />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{i18n.t('synergy_protocol')}</Text>
        </View>

        <BlurView intensity={30} tint="dark" style={styles.eligibilityCard}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressTitle}>{i18n.t('neural_bridge_progress')}</Text>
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
              <Text style={styles.lockText}>{i18n.t('reach_5_000_followers_to_unlock_synergy')}</Text>
            </View>
          ) : (
            <TouchableOpacity style={styles.applyButton} onPress={handleInitializeSynergy}>
              <LinearGradient 
                colors={bloggerModeActive ? ['#FF3399', '#FF00CC'] : ['#00FF99', '#00CCFF']} 
                start={{x:0, y:0}} end={{x:1, y:1}} 
                style={styles.applyGradient}
              >
                <Text style={styles.applyText}>
                  {bloggerModeActive ? 'DISENGAGE SYNERGY' : 'INITIALIZE SYNERGY'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </BlurView>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{i18n.t('active_monetization_protocols')}</Text>
        </View>

        <View style={styles.campaignList}>
          {campaigns.map((camp) => (
            <TouchableOpacity 
              key={camp.id} 
              style={[styles.campaignCard, { borderColor: camp.color + '33' }]}
              onPress={() => handleCampaignPress(camp)}
              activeOpacity={0.7}
            >
              <BlurView intensity={20} tint="light" style={styles.campaignBlur}>
                <LinearGradient colors={[camp.color + '15', 'transparent']} style={styles.campaignGradient} />
                <View style={styles.campaignHeaderRow}>
                  <View style={[styles.campaignIconWrapper, { backgroundColor: camp.color + '22' }]}>
                    <MaterialCommunityIcons name={camp.icon} size={22} color={camp.color} />
                  </View>
                  <View style={styles.campaignInfo}>
                    <Text style={styles.campaignTitle}>{camp.title}</Text>
                    <Text style={styles.campaignArtist}>{camp.artist.toUpperCase()}</Text>
                  </View>
                  <View style={[styles.campaignStatusBadge, { backgroundColor: camp.status === 'ACTIVE' ? '#00FF9922' : 'rgba(255,255,255,0.05)' }]}>
                    <Text style={[styles.campaignStatusText, { color: camp.status === 'ACTIVE' ? '#00FF99' : '#fff' }]}>
                      {camp.status}
                    </Text>
                  </View>
                </View>
                <Text style={styles.campaignDesc}>{camp.details}</Text>
                <View style={styles.campaignFooter}>
                  <Text style={styles.campaignRateLabel}>{i18n.t('estimated_payout')}</Text>
                  <Text style={[styles.campaignRateVal, { color: camp.color }]}>{camp.rate}</Text>
                </View>
              </BlurView>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <Modal
        visible={synergyModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSynergyModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <BlurView intensity={90} tint="dark" style={styles.modalBlur}>
            <View style={styles.modalContent}>
              <LinearGradient colors={['rgba(0, 255, 153, 0.1)', 'transparent']} style={styles.modalGradient} />
              
              {synergyStep < 4 ? (
                <View style={{ alignItems: 'center', padding: 30, width: '100%' }}>
                  <ActivityIndicator size="large" color="#00FF99" style={{ marginBottom: 25 }} />
                  <Text style={styles.modalTitle}>{i18n.t('calibrating_synergy_bridge')}</Text>
                  
                  <View style={styles.stepsContainer}>
                    <View style={styles.stepItem}>
                      <MaterialCommunityIcons 
                        name={synergyStep >= 1 ? "check-circle" : "circle-outline"} 
                        size={18} 
                        color={synergyStep >= 1 ? "#00FF99" : "rgba(255,255,255,0.2)"} 
                      />
                      <Text style={[styles.stepText, synergyStep === 1 && { color: '#fff', fontWeight: '800' }]}>{i18n.t('authenticating_creator_node')}</Text>
                    </View>

                    <View style={styles.stepItem}>
                      <MaterialCommunityIcons 
                        name={synergyStep >= 2 ? "check-circle" : "circle-outline"} 
                        size={18} 
                        color={synergyStep >= 2 ? "#00FF99" : "rgba(255,255,255,0.2)"} 
                      />
                      <Text style={[styles.stepText, synergyStep === 2 && { color: '#fff', fontWeight: '800' }]}>{i18n.t('analyzing_social_resonance')}</Text>
                    </View>

                    <View style={styles.stepItem}>
                      <MaterialCommunityIcons 
                        name={synergyStep >= 3 ? "check-circle" : "circle-outline"} 
                        size={18} 
                        color={synergyStep >= 3 ? "#00FF99" : "rgba(255,255,255,0.2)"} 
                      />
                      <Text style={[styles.stepText, synergyStep === 3 && { color: '#fff', fontWeight: '800' }]}>{i18n.t('calibrating_quantum_synergy_link')}</Text>
                    </View>
                  </View>
                </View>
              ) : (
                <View style={{ alignItems: 'center', padding: 30, width: '100%' }}>
                  <MaterialCommunityIcons name="shield-check" size={60} color="#00FF99" style={{ marginBottom: 20 }} />
                  <Text style={styles.successTitle}>
                    {bloggerModeActive ? 'SYNERGY ONLINE' : 'SYNERGY OFFLINE'}
                  </Text>
                  <Text style={styles.successSub}>
                    {bloggerModeActive 
                      ? 'Monetization streams are now fully active across all dynamic layers.' 
                      : 'Monetization channels have been safely put into stasis.'}
                  </Text>
                  <TouchableOpacity 
                    style={styles.closeModalBtn} 
                    onPress={() => setSynergyModalVisible(false)}
                  >
                    <Text style={styles.closeModalText}>{i18n.t('dismiss_matrix')}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </BlurView>
        </View>
      </Modal>

      {/* Instant settled cashout confirmation overlay */}
      {showWithdrawModal && (
        <View style={styles.withdrawModalOverlay} zIndex={2000}>
          <TouchableOpacity activeOpacity={1} style={StyleSheet.absoluteFillObject} onPress={() => setShowWithdrawModal(false)} />
          <BlurView intensity={45} tint="dark" style={styles.withdrawModalCard}>
            <LinearGradient
              colors={['rgba(255,204,0,0.15)', 'rgba(255,51,153,0.15)']}
              style={StyleSheet.absoluteFillObject}
            />
            
            <MaterialCommunityIcons name="wallet-giftcard" size={48} color="#FFCC00" style={{ marginBottom: 16 }} />
            <Text style={styles.withdrawModalTitle}>{i18n.t('twinworld_instant_cashout')}</Text>
            <Text style={styles.withdrawModalDesc}>
              You are about to cash out your entire settled balance of <Text style={{ color: '#00FFCC', fontWeight: 'bold' }}>${stats.balance.toFixed(2)}</Text> directly to your registered bank account via Twin World Express Settlement.
            </Text>

            <View style={styles.withdrawModalButtons}>
              <TouchableOpacity 
                style={[styles.withdrawModalBtn, { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)' }]} 
                onPress={() => setShowWithdrawModal(false)}
              >
                <Text style={[styles.withdrawModalBtnText, { color: '#fff' }]}>{i18n.t('cancel')}</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.withdrawModalBtn, { backgroundColor: '#FFCC00', borderColor: '#FFCC00' }]} 
                disabled={isWithdrawing}
                onPress={confirmCashout}
              >
                {isWithdrawing ? (
                  <ActivityIndicator size="small" color="#000" />
                ) : (
                  <Text style={[styles.withdrawModalBtnText, { color: '#000' }]}>{i18n.t('confirm_cashout')}</Text>
                )}
              </TouchableOpacity>
            </View>
          </BlurView>
        </View>
      )}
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
  sectionHeader: { paddingHorizontal: 25, marginBottom: 15, marginTop: 15 },
  sectionTitle: { color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: '900', letterSpacing: 3 },
  eligibilityCard: { marginHorizontal: 20, padding: 25, borderRadius: 28, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', marginBottom: 20 },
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
  
  campaignList: { paddingHorizontal: 20, gap: 15 },
  campaignCard: { borderRadius: 24, overflow: 'hidden', borderWidth: 1, marginBottom: 15 },
  campaignBlur: { padding: 20 },
  campaignGradient: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  campaignHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  campaignIconWrapper: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  campaignInfo: { flex: 1 },
  campaignTitle: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 0.5 },
  campaignArtist: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '800', marginTop: 2 },
  campaignStatusBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  campaignStatusText: { fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  campaignDesc: { color: 'rgba(255,255,255,0.6)', fontSize: 11, lineHeight: 16, marginBottom: 15 },
  campaignFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)', paddingTop: 12 },
  campaignRateLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  campaignRateVal: { fontSize: 12, fontWeight: '900' },
  
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.85)' },
  modalBlur: { width: '85%', borderRadius: 32, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  modalContent: { padding: 10, alignItems: 'center', width: '100%' },
  modalGradient: { ...StyleSheet.absoluteFillObject },
  modalTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2, marginBottom: 30 },
  stepsContainer: { width: '100%', gap: 15, paddingHorizontal: 10 },
  stepItem: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepText: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontWeight: '600' },
  successTitle: { color: '#00FF99', fontSize: 20, fontWeight: '900', letterSpacing: 2, marginBottom: 10 },
  successSub: { color: 'rgba(255,255,255,0.6)', fontSize: 11, lineHeight: 18, textAlign: 'center', marginBottom: 25, paddingHorizontal: 10 },
  closeModalBtn: { height: 50, paddingHorizontal: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  closeModalText: { color: '#fff', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  balancePayoutBtn: {
    marginTop: 15,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 }
  },
  balancePayoutBtnText: {
    color: '#FF3399',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1
  },
  withdrawModalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  withdrawModalCard: {
    width: '100%',
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(255, 204, 0, 0.25)',
    padding: 30,
    alignItems: 'center',
    overflow: 'hidden',
  },
  withdrawModalTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 12,
  },
  withdrawModalDesc: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 24,
  },
  withdrawModalButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  withdrawModalBtn: {
    flex: 1,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  withdrawModalBtnText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
  }
});

export default BloggerDashboardScreen;
