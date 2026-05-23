import i18n from '../i18n';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Animated, Image, ActivityIndicator } from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { supabase } from '../utils/supabase';
import { useChatStore } from '../store/useChatStore';
import * as Haptics from 'expo-haptics';
import { GAME_HUB_VERSION, SOFTWARE_VERSION } from '../config/softwareVersion';
import { useMainTabBarInset } from '../hooks/useMainTabBarInset';

const GamerDashboard = ({ navigation }) => {
  const tabBarPad = useMainTabBarInset();
  const { vibe, isDark } = useTheme();
  const { profile } = useAuthStore();
  const { subscribeToPresence, presence } = useChatStore();
  
  const [stats, setStats] = useState({
    views: 0,
    likes: 0,
    comments: 0,
    followersHr: 0,
    velocity: 0.0
  });
  
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [activeGame, setActiveGame] = useState(null);
  const GAMES = ['CYBERPUNK 2077', 'ELDEN RING', 'VALORANT', 'WARZONE', 'MINECRAFT'];

  const [earnings, setEarnings] = useState(0);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [activeTournaments, setActiveTournaments] = useState([]);

  const handleCashout = async () => {
    if (earnings < 10) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      alert('Minimum threshold of $10.00 is required for instant settled cashout.');
      return;
    }
    
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowWithdrawModal(true);
  };

  const confirmCashout = async () => {
    try {
      setIsWithdrawing(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

      const { data, error } = await supabase.rpc('withdraw_gamer_earnings', {
        p_user_id: profile.id,
        p_amount: parseFloat(earnings)
      });

      if (error) throw error;

      if (data) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        alert(`Successfully cashed out $${earnings.toFixed(2)} settled balance to Twin World Express Gateway!`);
        setEarnings(0);
      } else {
        throw new Error('Transaction failed in secure ledger handshake.');
      }
    } catch (err) {
      console.warn('[GamerDashboard] Payout failed:', err.message);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      alert('Settlement failed: ' + err.message);
    } finally {
      setIsWithdrawing(false);
      setShowWithdrawModal(false);
    }
  };

  useEffect(() => {
    fetchRealGamerData();
    if (profile?.id) {
      const presenceSub = subscribeToPresence(profile.id);

      // Real-time Postgres changes sync for Gamer Stats
      const statsSubscription = supabase
        .channel(`gamer-stats-sync-${profile.id}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'gamer_stats',
            filter: `user_id=eq.${profile.id}`
          },
          (payload) => {
            console.log('[Gamer Sync] Real-time stats update:', payload.new);
            if (payload.new.current_balance !== undefined) {
              setEarnings(parseFloat(payload.new.current_balance));
            }
            setStats(prev => ({
              ...prev,
              followersHr: payload.new.followers_this_hour || 0,
              velocity: payload.new.follower_velocity || 0.0
            }));
          }
        )
        .subscribe();

      return () => {
        presenceSub.unsubscribe();
        supabase.removeChannel(statsSubscription);
      };
    }
  }, [profile?.id]);

  const fetchRealGamerData = async () => {
    if (!profile?.id) return;
    
    try {
      setLoading(true);

      // 1. Fetch Tournament Data
      const { data: tournaments } = await supabase
        .from('gamer_tournaments')
        .select('*')
        .eq('is_active', true);
      
      if (tournaments) {
        setActiveTournaments(tournaments.map(t => ({
          id: t.id,
          title: t.title,
          prize: t.prize_pool,
          startsIn: new Date(t.start_time) > new Date() 
            ? `${Math.floor((new Date(t.start_time) - new Date()) / 3600000)}h ${Math.floor(((new Date(t.start_time) - new Date()) % 3600000) / 60000)}m`
            : 'Live'
        })));
      }

      // 2. Fetch Interaction Stats (from videos)
      const { data: videosData } = await supabase
        .from('videos')
        .select('views, like_count, comments')
        .eq('user_id', profile.id);

      const totalViews = videosData?.reduce((sum, v) => sum + (v.views || 0), 0) || 0;
      const totalLikes = videosData?.reduce((sum, v) => sum + (v.like_count || 0), 0) || 0;
      const totalComments = videosData?.reduce((sum, v) => sum + (v.comments || 0), 0) || 0;

      // 3. Fetch Gamer Financials/Velocity
      const { data: gamerStats } = await supabase
        .from('gamer_stats')
        .select('*')
        .eq('user_id', profile.id)
        .single();

      setStats({
        views: totalViews > 1000 ? (totalViews / 1000).toFixed(1) + 'K' : totalViews,
        likes: totalLikes > 1000 ? (totalLikes / 1000).toFixed(1) + 'K' : totalLikes,
        comments: totalComments > 1000 ? (totalComments / 1000).toFixed(1) + 'K' : totalComments,
        followersHr: gamerStats?.followers_this_hour || 0,
        velocity: gamerStats?.follower_velocity || 0.0
      });

      setEarnings(parseFloat(gamerStats?.current_balance || (totalViews * 0.005))); // 5% logic if no row exists

    } catch (error) {
      console.error('Error fetching real gamer data:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderStatCard = (label, value, icon, color) => (
    <BlurView intensity={20} tint="light" style={styles.statCard}>
      <View style={[styles.statIconBox, { backgroundColor: color + '22' }]}>
        <MaterialCommunityIcons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      {label === 'FOLLOWERS/HR' && (
        <View style={styles.growthBadge}>
          <Ionicons name="caret-up" size={10} color="#00FF99" />
          <Text style={styles.growthText}>{i18n.t('elite')}</Text>
        </View>
      )}
    </BlurView>
  );

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#050510', '#100c25', '#020208']} style={StyleSheet.absoluteFillObject} />
      
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scrollContent, { paddingBottom: tabBarPad }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View>
            <Text style={styles.headerTitle}>{i18n.t('the_hub')}</Text>
            <Text style={styles.headerSubtitle}>
              GAME HUB v{GAME_HUB_VERSION.version} • APP v{SOFTWARE_VERSION.version} • CYBERLINK ACTIVE
            </Text>
          </View>
          <TouchableOpacity style={styles.profileBtn}>
             <Image source={{ uri: profile?.avatar_url || 'https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/public/system_assets/twin_placeholder.png' }} style={styles.avatar} />
          </TouchableOpacity>
        </View>

        {/* Game Sync Engine */}
        <View style={styles.syncCard}>
          <BlurView intensity={40} tint="dark" style={styles.syncBlur}>
            <View style={styles.syncInfo}>
              <Text style={styles.syncLabel}>{i18n.t('neural_sync_engine')}</Text>
              <Text style={styles.syncStatus}>{isSyncing ? `SYNCHRONIZED: ${activeGame}` : (presence[profile?.id] ? 'NEURAL LINK ACTIVE' : 'NEURAL LINK OFFLINE')}</Text>
            </View>
            <TouchableOpacity 
              style={[styles.syncBtn, { backgroundColor: isSyncing ? '#FF3399' : '#00CCFF' }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                if (!isSyncing) {
                  setIsSyncing(true);
                  setActiveGame(GAMES[Math.floor(Math.random() * GAMES.length)]);
                } else {
                  setIsSyncing(false);
                  setActiveGame(null);
                }
              }}
            >
              <MaterialCommunityIcons name={isSyncing ? "link-variant" : "link-variant-off"} size={20} color="#000" />
            </TouchableOpacity>
          </BlurView>
        </View>

        {/* Neural Metrics */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{i18n.t('the_hub_metrics')}</Text>
          <View style={styles.velocityBadge}>
            <Text style={styles.velocityText}>{stats.velocity} FPM</Text>
          </View>
        </View>
        <View style={styles.statsGrid}>
          {renderStatCard('VIEWS', stats.views, 'eye-outline', '#00CCFF')}
          {renderStatCard('LIKES', stats.likes, 'heart-outline', '#FF3399')}
          {renderStatCard('COMMENTS', stats.comments, 'comment-text-outline', '#00CCFF')}
          {renderStatCard('FOLLOWERS/HR', stats.followersHr, 'account-group-outline', '#FF3399')}
        </View>

        <View style={styles.milestoneCard}>
          <View style={styles.milestoneHeader}>
             <Text style={styles.milestoneTitle}>{i18n.t('hourly_milestone_100_fw_hr')}</Text>
             <Text style={[styles.milestoneStatus, { color: stats.followersHr >= 100 ? '#00FF99' : '#FF3399' }]}>
               {stats.followersHr >= 100 ? 'ELITE BONUS ACTIVE' : 'CALIBRATING'}
             </Text>
          </View>
          <View style={styles.milestoneBarBg}>
             <View style={[styles.milestoneBarFill, { width: `${Math.min(100, (stats.followersHr / 100) * 100)}%`, backgroundColor: stats.followersHr >= 100 ? '#00FF99' : '#FF3399' }]} />
          </View>
        </View>

        {/* Monetization Engine */}
        <View style={styles.monetizationCard}>
          <LinearGradient
            colors={['#FF339933', '#00CCFF33']}
            style={StyleSheet.absoluteFill}
            start={{x: 0, y: 0}}
            end={{x: 1, y: 1}}
          />
          <View style={styles.walletInfo}>
            <Text style={styles.walletLabel}>{i18n.t('net_earnings_5_share')}</Text>
            <Text style={styles.walletBalance}>${earnings.toFixed(2)}</Text>
          </View>
          <TouchableOpacity 
            style={[styles.payoutBtn, { backgroundColor: '#00CCFF' }]}
            onPress={handleCashout}
          >
            <Text style={styles.payoutBtnText}>{i18n.t('instant_payout')}</Text>
            <Ionicons name="flash" size={16} color="#000" />
          </TouchableOpacity>
        </View>

        {/* Gifting Hub */}
        <Text style={styles.sectionTitle}>{i18n.t('gifting_hub')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.giftList}>
          {['Gamer Fuel', 'Neural Crown', 'Cyber-Donut', 'Neon Heart', 'Void Crystal'].map((gift, idx) => (
            <TouchableOpacity key={idx} style={styles.giftCard}>
              <BlurView intensity={25} tint="dark" style={styles.giftBlur}>
                <MaterialCommunityIcons 
                  name={idx === 1 ? 'crown' : (idx === 3 ? 'heart-multiple' : 'star-four-points')} 
                  size={32} 
                  color={idx % 2 === 0 ? '#00CCFF' : '#FF3399'} 
                />
                <Text style={styles.giftName}>{gift.toUpperCase()}</Text>
                <Text style={styles.giftPrice}>+${(idx + 1) * 5}.00</Text>
              </BlurView>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Tournaments */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{i18n.t('the_hub_tournaments')}</Text>
          <TouchableOpacity onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.navigate('GamerTournaments');
          }}><Text style={styles.seeAll}>{i18n.t('see_all')}</Text></TouchableOpacity>
        </View>
        {activeTournaments.map(t => (
          <TouchableOpacity key={t.id} style={styles.tournamentItem} onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.navigate('GamerTournaments');
          }}>
            <BlurView intensity={15} tint="light" style={styles.tournamentBlur}>
               <View style={styles.tournamentInfo}>
                 <Text style={styles.tournamentName}>{t.title}</Text>
                 <Text style={styles.tournamentPrize}>PRIZE POOL: {t.prize}</Text>
               </View>
               <View style={styles.tournamentStatus}>
                 <Text style={styles.startsIn}>{t.startsIn}</Text>
                 <View style={styles.registerBtn}>
                   <Text style={styles.registerText}>{i18n.t('entry')}</Text>
                 </View>
               </View>
            </BlurView>
          </TouchableOpacity>
        ))}

        {/* AI Forge */}
        <TouchableOpacity 
          style={styles.aiForgeCard}
          onPress={() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            navigation.navigate('AIGameForge');
          }}
        >
          <LinearGradient
            colors={['#FF3399', '#00CCFF']}
            style={styles.forgeGradient}
            start={{x: 0, y: 0}}
            end={{x: 1, y: 1}}
          >
            <MaterialCommunityIcons name="robot-industrial" size={40} color="#fff" />
            <View style={styles.forgeTextContainer}>
              <Text style={styles.forgeTitle}>{i18n.t('ai_game_forge')}</Text>
              <Text style={styles.forgeSubtitle}>
                {i18n.t('synthesize_your_own_world_in_10s')} · HUB v{GAME_HUB_VERSION.version}
              </Text>
            </View>
            <Ionicons name="arrow-forward-circle" size={32} color="#fff" />
          </LinearGradient>
        </TouchableOpacity>

      </ScrollView>

      {/* Instant settled cashout confirmation overlay */}
      {showWithdrawModal && (
        <View style={styles.modalOverlay}>
          <TouchableOpacity activeOpacity={1} style={StyleSheet.absoluteFillObject} onPress={() => setShowWithdrawModal(false)} />
          <BlurView intensity={45} tint="dark" style={styles.modalCard}>
            <LinearGradient
              colors={['rgba(255,51,153,0.15)', 'rgba(0,204,255,0.15)']}
              style={StyleSheet.absoluteFillObject}
            />
            
            <MaterialCommunityIcons name="wallet-giftcard" size={48} color="#00CCFF" style={{ marginBottom: 16 }} />
            <Text style={styles.modalTitle}>{i18n.t('twinworld_instant_cashout')}</Text>
            <Text style={styles.modalDesc}>
              You are about to cash out your entire settled balance of <Text style={{ color: '#00FFCC', fontWeight: 'bold' }}>${earnings.toFixed(2)}</Text> directly to your registered bank account via Twin World Express Settlement.
            </Text>

            <View style={styles.modalButtons}>
              <TouchableOpacity 
                style={[styles.modalBtn, { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)' }]} 
                onPress={() => setShowWithdrawModal(false)}
              >
                <Text style={[styles.modalBtnText, { color: '#fff' }]}>{i18n.t('cancel')}</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.modalBtn, { backgroundColor: '#00CCFF', borderColor: '#00CCFF' }]} 
                disabled={isWithdrawing}
                onPress={confirmCashout}
              >
                {isWithdrawing ? (
                  <ActivityIndicator size="small" color="#000" />
                ) : (
                  <Text style={[styles.modalBtnText, { color: '#000' }]}>{i18n.t('confirm_cashout')}</Text>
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
  scrollContent: { paddingBottom: 100 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 60,
    paddingHorizontal: 25,
    marginBottom: 30,
  },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 3 },
  headerSubtitle: { color: '#00CCFF', fontSize: 9, fontWeight: '800', letterSpacing: 2, marginTop: 2 },
  profileBtn: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', borderWidth: 1.5, borderColor: '#00CCFF' },
  avatar: { width: '100%', height: '100%' },
  syncCard: { marginHorizontal: 25, marginBottom: 25, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  syncBlur: { padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  syncLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, fontWeight: '900', letterSpacing: 2, marginBottom: 4 },
  syncStatus: { color: '#fff', fontSize: 12, fontWeight: '900' },
  syncBtn: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 25, marginBottom: 15, marginTop: 10 },
  sectionTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginLeft: 25, marginBottom: 15 },
  liveBadge: { backgroundColor: '#FF3399', color: '#fff', fontSize: 8, fontWeight: '900', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  velocityBadge: { backgroundColor: 'rgba(0, 204, 255, 0.1)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, marginRight: 25 },
  velocityText: { color: '#00CCFF', fontSize: 8, fontWeight: '900' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 25, gap: 12, marginBottom: 30 },
  milestoneCard: { marginHorizontal: 25, marginBottom: 30, padding: 20, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.02)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  milestoneHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  milestoneTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 8, fontWeight: '900' },
  milestoneStatus: { fontSize: 8, fontWeight: '900' },
  milestoneBarBg: { height: 6, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 3, overflow: 'hidden' },
  milestoneBarFill: { height: '100%', borderRadius: 3 },
  statCard: { width: '47.5%', padding: 15, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  statIconBox: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  statValue: { color: '#fff', fontSize: 18, fontWeight: '900' },
  statLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, fontWeight: '800', marginTop: 2 },
  growthBadge: { flexDirection: 'row', alignItems: 'center', position: 'absolute', top: 15, right: 15, backgroundColor: 'rgba(0, 255, 153, 0.1)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  growthText: { color: '#00FF99', fontSize: 7, fontWeight: '900', marginLeft: 2 },
  monetizationCard: { marginHorizontal: 25, padding: 25, borderRadius: 32, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.03)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', marginBottom: 30, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  walletInfo: { flex: 1 },
  walletLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, fontWeight: '900', letterSpacing: 1.5, marginBottom: 5 },
  walletBalance: { color: '#fff', fontSize: 24, fontWeight: '900' },
  payoutBtn: { paddingHorizontal: 15, paddingVertical: 10, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 6 },
  payoutBtnText: { color: '#000', fontSize: 10, fontWeight: '900' },
  giftList: { paddingHorizontal: 25, gap: 15, marginBottom: 30 },
  giftCard: { width: 120, height: 140 },
  giftBlur: { flex: 1, borderRadius: 24, overflow: 'hidden', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  giftName: { color: '#fff', fontSize: 8, fontWeight: '900', marginTop: 10, letterSpacing: 1 },
  giftPrice: { color: '#00FF99', fontSize: 10, fontWeight: '800', marginTop: 4 },
  tournamentItem: { marginHorizontal: 25, marginBottom: 12 },
  tournamentBlur: { flexDirection: 'row', padding: 20, borderRadius: 24, overflow: 'hidden', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  tournamentName: { color: '#fff', fontSize: 14, fontWeight: '900' },
  tournamentPrize: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '800', marginTop: 4 },
  tournamentStatus: { alignItems: 'flex-end' },
  startsIn: { color: '#FF3399', fontSize: 9, fontWeight: '900', marginBottom: 6 },
  registerBtn: { backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  registerText: { color: '#000', fontSize: 8, fontWeight: '900' },
  seeAll: { color: '#00CCFF', fontSize: 9, fontWeight: '900' },
  aiForgeCard: { marginHorizontal: 25, height: 120, borderRadius: 32, overflow: 'hidden', marginTop: 20 },
  forgeGradient: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 25 },
  forgeTextContainer: { marginLeft: 20, flex: 1 },
  forgeTitle: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 2 },
  forgeSubtitle: { color: 'rgba(255,255,255,0.6)', fontSize: 8, fontWeight: '800', marginTop: 4 },
  comingSoonBadge: { backgroundColor: '#000', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  comingSoonText: { color: '#fff', fontSize: 7, fontWeight: '900' },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 30,
    zIndex: 2000,
  },
  modalCard: {
    width: '100%',
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.25)',
    padding: 30,
    alignItems: 'center',
    overflow: 'hidden',
  },
  modalTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 12,
  },
  modalDesc: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 24,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  modalBtn: {
    flex: 1,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBtnText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
});

export default GamerDashboard;
