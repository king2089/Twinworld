import i18n from '../i18n';
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Share,
  ScrollView,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { supabase } from '../utils/supabase';
import { useAuthStore } from '../store/useAuthStore';
import { fetchLiveRecapStats, resolveLiveStreamStartIso } from '../utils/liveRecapStats';

const { width } = Dimensions.get('window');

function CountUp({ target, duration = 1500, color, prefix = '', suffix = '' }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let start = 0;
    const step = Math.ceil(target / (duration / 16));
    if (target === 0) return;
    const iv = setInterval(() => {
      start += step;
      if (start >= target) { setVal(target); clearInterval(iv); }
      else setVal(start);
    }, 16);
    return () => clearInterval(iv);
  }, [target]);
  return (
    <Text style={[styles.statValue, { color }]}>
      {prefix}{typeof val === 'number' ? val.toLocaleString() : val}{suffix}
    </Text>
  );
}

export default function LiveSummaryScreen({ route, navigation }) {
  const {
    duration = 0,
    viewerCount = 0,
    coinsEarned = 0,
    newFollowers = 0,
    vodHlsUrl = null,
    title = '',
    streamId = null,
  } = route.params || {};

  const user = useAuthStore(s => s?.user);
  const profile = useAuthStore(s => s?.profile);
  const insets = useSafeAreaInsets();

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(60)).current;
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [recapFollowers, setRecapFollowers] = useState(newFollowers);
  const [recapCoins, setRecapCoins] = useState(coinsEarned);

  useEffect(() => {
    setRecapFollowers(newFollowers);
    setRecapCoins(coinsEarned);
  }, [newFollowers, coinsEarned]);

  useEffect(() => {
    if (!streamId || !user?.id) return;
    let cancelled = false;
    (async () => {
      const streamStartIso = await resolveLiveStreamStartIso(streamId, null);
      const recap = await fetchLiveRecapStats({
        streamId,
        hostUserId: user.id,
        streamStartIso,
      });
      if (cancelled) return;
      setRecapFollowers((prev) => Math.max(prev, recap.newFollowers));
      setRecapCoins((prev) => Math.max(prev, recap.coinsEarned));
    })();
    return () => {
      cancelled = true;
    };
  }, [streamId, user?.id]);

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, friction: 7, tension: 40, useNativeDriver: true }),
    ]).start();
  }, []);

  const formatDuration = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m ${s.toString().padStart(2, '0')}s`;
  };

  const handleSaveAsShort = async () => {
    if (!vodHlsUrl) {
      Alert.alert('Not available', 'Your live replay is still processing. Check back shortly!');
      return;
    }
    setSaving(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      // Insert the VOD replay as a Twin Short video post
      const { error } = await supabase.from('videos').insert({
        user_id: user?.id,
        video_url: vodHlsUrl,
        caption: title ? `🔴 Live Replay: ${title}` : '🔴 Twin Live Replay',
        is_twin_short: true,
        is_story: false,
        is_quarantined: false,
        // DB may enforce NOT NULL — default-safe for new posts
        feed_ranking_score: 0,
      });
      if (error) throw error;
      setSaved(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      Alert.alert('Save failed', e.message || 'Could not save replay as Twin Short.');
    } finally {
      setSaving(false);
    }
  };

  const handleGoHome = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    navigation.navigate('MainTabs', { screen: 'Home' });
  };

  const stats = [
    { icon: 'eye-outline', label: 'PEAK VIEWERS', value: viewerCount, color: '#00CCFF' },
    { icon: 'timer-outline', label: 'DURATION', value: formatDuration(duration), color: '#FFD700', isString: true },
    { icon: 'diamond-outline', label: 'COINS EARNED', value: recapCoins, color: '#FF3399', prefix: '+' },
    { icon: 'person-add-outline', label: 'NEW FOLLOWERS', value: recapFollowers, color: '#00FF88', prefix: '+' },
  ];

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#070010', '#110022', '#0a0018', '#000']}
        locations={[0, 0.3, 0.7, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Subtle top accent — not overwhelming */}
      <LinearGradient
        colors={['rgba(255,45,85,0.22)', 'transparent']}
        style={styles.topAccent}
        pointerEvents="none"
      />

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }], width: '100%' }}>

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.broadcastIconWrap}>
              <LinearGradient colors={['#FF2D55', '#FF0088']} style={styles.broadcastIconBg}>
                <Ionicons name="radio" size={30} color="#fff" />
              </LinearGradient>
            </View>
            <Text style={styles.headerTitle}>TWIN LIVE RECAP</Text>
            {title ? <Text style={styles.headerSubtitle} numberOfLines={1}>{title}</Text> : null}
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveBadgeText}>STREAM ENDED</Text>
            </View>
          </View>

          {/* Stats Grid */}
          <View style={styles.statsGrid}>
            {stats.map((stat) => (
              <View key={stat.label} style={styles.statCard}>
                <LinearGradient
                  colors={[stat.color + '18', stat.color + '08', 'transparent']}
                  style={StyleSheet.absoluteFill}
                />
                <View style={[styles.statIconWrap, { backgroundColor: stat.color + '22' }]}>
                  <Ionicons name={stat.icon} size={22} color={stat.color} />
                </View>
                {stat.isString
                  ? <Text style={[styles.statValue, { color: stat.color }]}>{stat.value}</Text>
                  : <CountUp target={stat.value} color={stat.color} prefix={stat.prefix || ''} />
                }
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
            ))}
          </View>

          {/* Earnings breakdown */}
          {recapCoins > 0 && (
            <View style={styles.earningsCard}>
              <LinearGradient
                colors={['rgba(0,255,136,0.12)', 'rgba(0,255,136,0.03)']}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.earningsRow}>
                <MaterialCommunityIcons name="diamond" size={18} color="#00FF88" />
                <Text style={styles.earningsTitle}>LIVE EARNINGS BREAKDOWN</Text>
              </View>
              <View style={styles.earningsBreakRow}>
                <Text style={styles.earningsItemLabel}>💝 Gifts & Likes</Text>
                <Text style={styles.earningsItemValue}>+{Math.round(recapCoins * 0.7)} coins</Text>
              </View>
              <View style={styles.earningsBreakRow}>
                <Text style={styles.earningsItemLabel}>👁 View Payouts</Text>
                <Text style={styles.earningsItemValue}>+{Math.round(recapCoins * 0.3)} coins</Text>
              </View>
              <View style={[styles.earningsBreakRow, { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)', marginTop: 8, paddingTop: 12 }]}>
                <Text style={[styles.earningsItemLabel, { color: '#00FF88', fontWeight: '800' }]}>TOTAL EARNED</Text>
                <Text style={[styles.earningsItemValue, { color: '#00FF88', fontWeight: '900', fontSize: 16 }]}>+{recapCoins} coins</Text>
              </View>
            </View>
          )}

          {/* Save as Twin Short CTA */}
          <View style={styles.saveCard}>
            <LinearGradient
              colors={['rgba(0,204,255,0.12)', 'rgba(123,47,255,0.08)', 'transparent']}
              style={StyleSheet.absoluteFill}
            />
            <MaterialCommunityIcons name="movie-open-play-outline" size={28} color="#00CCFF" style={{ marginBottom: 10 }} />
            <Text style={styles.saveTitle}>SAVE AS TWIN SHORT</Text>
            <Text style={styles.saveSubtitle}>
              {saved
                ? '✅ Saved! Your replay is now a Twin Short and eligible for view payouts.'
                : vodHlsUrl
                ? 'Your replay is ready! Save it as a Twin Short to earn money from views.'
                : 'Your replay is still processing — check back in a few minutes to save it.'}
            </Text>
            {!saved && (
              <TouchableOpacity
                style={[styles.saveBtn, !vodHlsUrl && styles.saveBtnDisabled]}
                onPress={handleSaveAsShort}
                activeOpacity={0.8}
                disabled={saving || !vodHlsUrl}
              >
                <LinearGradient
                  colors={vodHlsUrl ? ['#00CCFF', '#7B2FFF'] : ['#333', '#222']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={styles.saveBtnGradient}
                >
                  {saving
                    ? <MaterialCommunityIcons name="loading" size={18} color="#fff" />
                    : <Ionicons name="cloud-upload-outline" size={18} color="#fff" />
                  }
                  <Text style={styles.saveBtnText}>
                    {saving ? 'Saving...' : 'Save Replay as Twin Short'}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            )}
          </View>

          {/* Share Replay */}
          {vodHlsUrl && (
            <TouchableOpacity
              style={styles.shareBtn}
              onPress={async () => {
                try {
                  await Share.share({ message: `🔴 I just went live on Twin World! ${title}\n${vodHlsUrl}` });
                } catch (_) {}
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="share-social-outline" size={18} color="#00CCFF" />
              <Text style={styles.shareBtnText}>Share Replay</Text>
            </TouchableOpacity>
          )}

        </Animated.View>
      </ScrollView>

      {/* Sticky Go Home Button */}
      <Animated.View style={{
        position: 'absolute',
        bottom: insets.bottom || 20,
        left: 20,
        right: 20,
        opacity: fadeAnim,
        transform: [{ translateY: slideAnim }]
      }}>
        <TouchableOpacity style={styles.homeBtn} onPress={handleGoHome} activeOpacity={0.85}>
          <LinearGradient colors={['#FF2D55', '#FF0088']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.homeBtnGradient}>
            <Ionicons name="home-outline" size={18} color="#fff" />
            <Text style={styles.homeBtnText}>Back to Feed</Text>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  scroll: { paddingHorizontal: 20, alignItems: 'center' },
  topAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 220,
  },
  header: { alignItems: 'center', marginBottom: 20, width: '100%' },
  broadcastIconWrap: { marginBottom: 12 },
  broadcastIconBg: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: '#fff', fontSize: 22, fontWeight: '900', letterSpacing: 3, marginBottom: 6, textAlign: 'center' },
  headerSubtitle: { color: 'rgba(255,255,255,0.6)', fontSize: 13, textAlign: 'center', marginBottom: 10 },
  liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,45,85,0.15)', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,45,85,0.3)' },
  liveDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#FF2D55' },
  liveBadgeText: { color: '#FF2D55', fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', width: '100%', gap: 10, marginBottom: 16 },
  statCard: {
    width: (width - 50) / 2,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 20,
    padding: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  statIconWrap: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  statValue: { fontSize: 24, fontWeight: '900', marginBottom: 4 },
  statLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 10, fontWeight: '700', letterSpacing: 1, textAlign: 'center' },

  earningsCard: { width: '100%', backgroundColor: 'rgba(0,255,136,0.05)', borderRadius: 20, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(0,255,136,0.2)', overflow: 'hidden' },
  earningsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  earningsTitle: { color: '#00FF88', fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  earningsBreakRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  earningsItemLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 14, fontWeight: '600' },
  earningsItemValue: { color: '#fff', fontSize: 14, fontWeight: '700' },

  saveCard: { width: '100%', backgroundColor: 'rgba(0,204,255,0.05)', borderRadius: 20, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(0,204,255,0.2)', alignItems: 'center', overflow: 'hidden' },
  saveTitle: { color: '#00CCFF', fontSize: 14, fontWeight: '900', letterSpacing: 1.5, marginBottom: 8 },
  saveSubtitle: { color: 'rgba(255,255,255,0.6)', fontSize: 13, textAlign: 'center', lineHeight: 20, marginBottom: 16 },
  saveBtn: { width: '100%', borderRadius: 16, overflow: 'hidden' },
  saveBtnDisabled: { opacity: 0.4 },
  saveBtnGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 14 },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '800' },

  shareBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, width: '100%', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(0,204,255,0.3)', paddingVertical: 14, marginBottom: 12 },
  shareBtnText: { color: '#00CCFF', fontSize: 14, fontWeight: '700' },

  homeBtn: { width: '100%', borderRadius: 16, overflow: 'hidden' },
  homeBtnGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 16 },
  homeBtnText: { color: '#fff', fontSize: 15, fontWeight: '800', letterSpacing: 0.5 },
});
