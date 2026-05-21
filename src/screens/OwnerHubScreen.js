import i18n from '../i18n';
import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  FlatList, 
  ActivityIndicator, 
  Alert, 
  Dimensions, 
  Platform,
  ScrollView
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { supabase } from '../utils/supabase';
import { useThemeStore } from '../store/useThemeStore';

const { width, height } = Dimensions.get('window');

/**
 * OwnerHubScreen - AI-Controlled VIP Tester Evaluator [v1.0]
 * Exclusive command console for Kendall to audit and manage Stage VIP queue entrants.
 */
export default function OwnerHubScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const vibeColor = useThemeStore(state => state?.vibeColor || '#00CCFF');

  const [loading, setLoading] = useState(true);
  const [candidates, setCandidates] = useState([]);
  const [aiAuditing, setAiAuditing] = useState(false);
  const [aiAuditReport, setAiAuditReport] = useState('Standby. Click Scan to audit neural nodes.');

  // Fetch pending VIP stage entrance requests
  const fetchPendingRequests = async () => {
    try {
      setLoading(true);
      // Fetch queue rows
      const { data: requests, error: reqError } = await supabase
        .from('stage_vip_access')
        .select('id, user_id, queue_position, status, resonance_multiplier')
        .eq('status', 'PENDING')
        .order('queue_position', { ascending: true });

      if (reqError) throw reqError;

      if (!requests || requests.length === 0) {
        setCandidates([]);
        setLoading(false);
        return;
      }

      // Fetch corresponding profile and follower data for each request
      const processedCandidates = await Promise.all(
        requests.map(async (req) => {
          // Fetch profile details
          const { data: profile } = await supabase
            .from('profiles')
            .select('username, full_name, is_creator, is_artist, is_gamer, is_blogger')
            .eq('id', req.user_id)
            .maybeSingle();

          // Count actual followers
          const { count: followers } = await supabase
            .from('follows')
            .select('*', { count: 'exact', head: true })
            .eq('following_id', req.user_id);

          return {
            ...req,
            profile: profile || { username: 'Unknown Node' },
            followerCount: followers || 0
          };
        })
      );

      setCandidates(processedCandidates);
    } catch (err) {
      Alert.alert('Consolidation Failed', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPendingRequests();
  }, []);

  // Approve a user request manually
  const handleApprove = async (id, username) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      const { error } = await supabase
        .from('stage_vip_access')
        .update({ status: 'GRANTED' })
        .eq('id', id);

      if (error) throw error;
      Alert.alert('Access Granted', `@${username} has been elevated to VIP Tester.`);
      fetchPendingRequests();
    } catch (err) {
      Alert.alert('Approval Failed', err.message);
    }
  };

  // Decline a user request manually (removes them from queue)
  const handleDecline = async (id, username) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    try {
      const { error } = await supabase
        .from('stage_vip_access')
        .delete()
        .eq('id', id);

      if (error) throw error;
      Alert.alert('Access Declined', `@${username}'s application has been removed.`);
      fetchPendingRequests();
    } catch (err) {
      Alert.alert('Rejection Failed', err.message);
    }
  };

  // AI Sentry evaluation scan & auto-approval trigger
  const runAiSentryAudit = async () => {
    if (candidates.length === 0) {
      Alert.alert('Audit Canceled', 'No pending candidates to evaluate.');
      return;
    }
    
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setAiAuditing(true);
    setAiAuditReport('AI Sentry parsing neural signatures...');

    setTimeout(async () => {
      // Logic: Auto-approve any candidate with >= 2000 followers OR possessing active badges
      const qualified = candidates.filter(
        c => c.followerCount >= 2000 || 
        c.profile.is_creator || 
        c.profile.is_artist || 
        c.profile.is_gamer || 
        c.profile.is_blogger
      );

      if (qualified.length === 0) {
        setAiAuditReport('Scan complete. 0 nodes meet criteria of 2k followers or specialized badges. Reverting control back to Owner.');
        setAiAuditing(false);
        return;
      }

      try {
        // Bulk approve qualified candidates
        const idsToApprove = qualified.map(q => q.id);
        const { error } = await supabase
          .from('stage_vip_access')
          .update({ status: 'GRANTED' })
          .in('id', idsToApprove);

        if (error) throw error;

        const usernamesStr = qualified.map(q => `@${q.profile.username}`).join(', ');
        setAiAuditReport(`AI Auto-Approved ${qualified.length} nodes: ${usernamesStr} (Met follower/badge thresholds).`);
        Alert.alert('AI Auto-Approval Executed', `Sentry approved: ${usernamesStr}`);
        fetchPendingRequests();
      } catch (err) {
        Alert.alert('AI Action Failed', err.message);
      } finally {
        setAiAuditing(false);
      }
    }, 1800);
  };

  const renderCandidateCard = ({ item }) => {
    const isQualified = item.followerCount >= 2000;
    
    return (
      <BlurView intensity={15} style={styles.card}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.cardUsername}>@{item.profile.username}</Text>
            <Text style={styles.cardSubtitle}>
              {item.profile.full_name || 'System Identity Node'}
            </Text>
          </View>
          <View style={[styles.queueBadge, { borderColor: vibeColor + '44' }]}>
            <Text style={[styles.queueText, { color: vibeColor }]}>Q-POS #{item.queue_position}</Text>
          </View>
        </View>

        {/* Dynamic capabilities list */}
        <View style={styles.badgesRow}>
          {item.profile.is_creator && (
            <View style={[styles.badgePill, { backgroundColor: 'rgba(0, 204, 255, 0.1)', borderColor: 'rgba(0, 204, 255, 0.3)' }]}>
              <MaterialCommunityIcons name="videocam" size={10} color="#00CCFF" />
              <Text style={[styles.badgeLabel, { color: '#00CCFF' }]}>{i18n.t('creator_1')}</Text>
            </View>
          )}
          {item.profile.is_artist && (
            <View style={[styles.badgePill, { backgroundColor: 'rgba(255, 51, 153, 0.1)', borderColor: 'rgba(255, 51, 153, 0.3)' }]}>
              <MaterialCommunityIcons name="music-clef-treble" size={10} color="#FF3399" />
              <Text style={[styles.badgeLabel, { color: '#FF3399' }]}>{i18n.t('artist_1')}</Text>
            </View>
          )}
          {item.profile.is_gamer && (
            <View style={[styles.badgePill, { backgroundColor: 'rgba(123, 47, 255, 0.1)', borderColor: 'rgba(123, 47, 255, 0.3)' }]}>
              <MaterialCommunityIcons name="gamepad-variant" size={10} color="#7B2FFF" />
              <Text style={[styles.badgeLabel, { color: '#7B2FFF' }]}>{i18n.t('gamer')}</Text>
            </View>
          )}
          {item.profile.is_blogger && (
            <View style={[styles.badgePill, { backgroundColor: 'rgba(255, 215, 0, 0.1)', borderColor: 'rgba(255, 215, 0, 0.3)' }]}>
              <MaterialCommunityIcons name="book-open-outline" size={10} color="#FFD700" />
              <Text style={[styles.badgeLabel, { color: '#FFD700' }]}>{i18n.t('blogger_1')}</Text>
            </View>
          )}
        </View>

        {/* Follower Metrics Panel */}
        <View style={styles.metricRow}>
          <Text style={styles.metricLabel}>{i18n.t('audit_follower_level')}</Text>
          <View style={styles.metricValueBox}>
            <Text style={[styles.metricValue, { color: isQualified ? '#00FFCC' : '#fff' }]}>
              {item.followerCount.toLocaleString()} / 2,000
            </Text>
            <MaterialCommunityIcons 
              name={isQualified ? "checkbox-marked-circle" : "alert-circle-outline"} 
              size={14} 
              color={isQualified ? "#00FFCC" : "rgba(255,255,255,0.3)"} 
              style={{ marginLeft: 4 }}
            />
          </View>
        </View>

        {/* Action Row */}
        <View style={styles.cardActions}>
          <TouchableOpacity 
            style={[styles.actionBtn, styles.declineBtn]}
            onPress={() => handleDecline(item.id, item.profile.username)}
          >
            <Text style={styles.declineBtnText}>{i18n.t('reject')}</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.actionBtn, styles.approveBtn]}
            onPress={() => handleApprove(item.id, item.profile.username)}
          >
            <LinearGradient colors={['#00FFCC', '#00CCFF']} style={styles.actionGradient}>
              <Text style={styles.approveBtnText}>{i18n.t('approve')}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </BlurView>
    );
  };

  return (
    <View style={styles.container}>
      {/* Background Neon Spotlights */}
      <View style={styles.spotlight1} />
      <View style={styles.spotlight2} />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <MaterialCommunityIcons name="chevron-left" size={28} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerTitleBox}>
          <MaterialCommunityIcons name="crown" size={16} color="#FFD700" style={{ marginRight: 6 }} />
          <Text style={styles.headerTitle}>{i18n.t('owner_panel')}</Text>
        </View>
        <TouchableOpacity onPress={fetchPendingRequests} style={styles.refreshBtn}>
          <MaterialCommunityIcons name="sync" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        
        {/* ─── AI SENTRY HUB BOARD ─── */}
        <BlurView intensity={25} style={styles.aiSentryCard}>
          <LinearGradient colors={['rgba(0, 204, 255, 0.1)', 'transparent']} style={StyleSheet.absoluteFillObject} />
          <View style={styles.aiHeader}>
            <View style={styles.aiIndicator}>
              <View style={styles.aiPing} />
            </View>
            <Text style={styles.aiTitle}>{i18n.t('ai_sentry_v3_active')}</Text>
          </View>
          <Text style={styles.aiLogText}>{aiAuditReport}</Text>

          <TouchableOpacity 
            style={styles.aiButton}
            onPress={runAiSentryAudit}
            disabled={aiAuditing}
          >
            <LinearGradient
              colors={aiAuditing ? ['#1a1a24', '#2d2d3c'] : ['#00CCFF', '#FF3399']}
              style={styles.aiBtnGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              {aiAuditing ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="shield-check" size={18} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.aiBtnText}>{i18n.t('trigger_ai_auto_approve')}</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </BlurView>

        {/* ─── CANDIDATE REGISTRY LIST ─── */}
        <Text style={styles.sectionHeader}>{i18n.t('pending_tester_applications')}</Text>

        {loading ? (
          <ActivityIndicator size="large" color={vibeColor} style={{ marginTop: 50 }} />
        ) : candidates.length === 0 ? (
          <View style={styles.emptyBox}>
            <MaterialCommunityIcons name="checkbox-marked-circle-outline" size={40} color="rgba(255,255,255,0.2)" />
            <Text style={styles.emptyText}>{i18n.t('all_systems_synchrony_no_pending_vip_acc')}</Text>
          </View>
        ) : (
          <FlatList
            data={candidates}
            renderItem={renderCandidateCard}
            keyExtractor={item => item.id}
            scrollEnabled={false}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#030206' },
  spotlight1: { position: 'absolute', top: -150, left: -100, width: width * 0.8, height: width * 0.8, borderRadius: width * 0.4, backgroundColor: 'rgba(255, 215, 0, 0.04)', filter: 'blur(80px)' },
  spotlight2: { position: 'absolute', top: height * 0.3, right: -150, width: width * 0.8, height: width * 0.8, borderRadius: width * 0.4, backgroundColor: 'rgba(0, 204, 255, 0.04)', filter: 'blur(80px)' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 20
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'flex-start' },
  headerTitleBox: { flexDirection: 'row', alignItems: 'center' },
  headerTitle: { color: '#fff', fontSize: 13, fontWeight: '950', letterSpacing: 2 },
  refreshBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'flex-end' },
  
  // AI Sentry styles
  aiSentryCard: {
    marginHorizontal: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.2)',
    overflow: 'hidden',
    padding: 20,
    marginBottom: 25,
    backgroundColor: 'rgba(0, 204, 255, 0.01)'
  },
  aiHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  aiIndicator: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#00FFCC', marginRight: 8, justifyContent: 'center', alignItems: 'center' },
  aiPing: { width: 14, height: 14, borderRadius: 7, backgroundColor: 'rgba(0, 255, 204, 0.4)', position: 'absolute' },
  aiTitle: { color: '#00FFCC', fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  aiLogText: { color: 'rgba(255,255,255,0.6)', fontSize: 12, lineHeight: 18, fontWeight: '500', marginBottom: 18 },
  aiButton: { borderRadius: 20, overflow: 'hidden' },
  aiBtnGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 20 },
  aiBtnText: { color: '#fff', fontSize: 11, fontWeight: '950', letterSpacing: 1 },
  
  // Candidate styles
  sectionHeader: { color: 'rgba(255,255,255,0.35)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginHorizontal: 20, marginBottom: 15 },
  emptyBox: { alignItems: 'center', marginTop: 60, gap: 12, paddingHorizontal: 40 },
  emptyText: { color: 'rgba(255,255,255,0.3)', fontSize: 12, fontWeight: '500', textAlign: 'center', lineHeight: 18 },
  
  card: {
    marginHorizontal: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
    padding: 20,
    marginBottom: 16
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  cardUsername: { color: '#fff', fontSize: 15, fontWeight: '850' },
  cardSubtitle: { color: 'rgba(255,255,255,0.35)', fontSize: 12, fontWeight: '500', marginTop: 2 },
  queueBadge: { borderWidth: 1, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  queueText: { fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
  
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 15 },
  badgePill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  badgeLabel: { fontSize: 9, fontWeight: '800' },
  
  metricRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.04)', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.04)', marginBottom: 16 },
  metricLabel: { color: 'rgba(255,255,255,0.35)', fontSize: 12, fontWeight: '600' },
  metricValueBox: { flexDirection: 'row', alignItems: 'center' },
  metricValue: { fontSize: 12, fontWeight: '800' },
  
  cardActions: { flexDirection: 'row', gap: 10 },
  actionBtn: { flex: 1, borderRadius: 15, overflow: 'hidden' },
  declineBtn: { backgroundColor: 'rgba(255, 51, 153, 0.08)', borderWidth: 1, borderColor: 'rgba(255, 51, 153, 0.2)', justifyContent: 'center', alignItems: 'center', paddingVertical: 12 },
  declineBtnText: { color: '#FF3399', fontSize: 12, fontWeight: '850' },
  approveBtn: { justifyContent: 'center', alignItems: 'stretch' },
  actionGradient: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 12 },
  approveBtnText: { color: '#030206', fontSize: 12, fontWeight: '900' }
});
