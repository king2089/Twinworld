import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../store/useAuthStore';
import { twinMapService } from '../services/twinMapService';
import { notificationService } from '../services/notificationService';
import { canParticipateCreatorMap, canParticipateArtistMap } from '../utils/twinMapAccess';
import { supabase } from '../utils/supabase';

const TwinMapArenaScreen = ({ navigation, route }) => {
  const { arenaId } = route.params;
  const user = useAuthStore((s) => s?.user);
  const profile = useAuthStore((s) => s?.profile);

  const [arena, setArena] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [myEntry, setMyEntry] = useState(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);

  const isCreatorArena = arena?.mode === 'creator';
  const canEnter = isCreatorArena
    ? canParticipateCreatorMap(profile)
    : canParticipateArtistMap(profile);

  const load = useCallback(async (refreshScores = false) => {
    try {
      const a = await twinMapService.fetchArena(arenaId);
      const lb = refreshScores
        ? await twinMapService.refreshScoresAndReload(arenaId)
        : await twinMapService.fetchLeaderboard(arenaId);
      const me = user?.id ? await twinMapService.fetchMyEntry(arenaId, user.id) : null;
      setArena(a);
      setLeaderboard(lb);
      setMyEntry(me);
    } catch (e) {
      Alert.alert('Arena', e.message);
    } finally {
      setLoading(false);
    }
  }, [arenaId, user?.id]);

  useEffect(() => {
    load();
    const unsub = twinMapService.subscribeMapUpdates(() => load(true));
    return unsub;
  }, [load]);

  const skipNextFocusRefresh = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (skipNextFocusRefresh.current) {
        skipNextFocusRefresh.current = false;
        return;
      }
      load(true);
    }, [load]),
  );

  const handleEnterCreator = async () => {
    setActing(true);
    try {
      const entryId = await twinMapService.enterCreatorArena(arenaId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await notificationService.sendPushNotification(
        user.id,
        'Twin Map',
        `You entered ${arena.title}. Submit a video to compete.`,
        { type: 'twin_map_enter', arena_id: arenaId },
        user.id
      );
      navigation.navigate('TwinMapSubmit', { arenaId, entryId });
    } catch (e) {
      Alert.alert('Enter arena', e.message);
    } finally {
      setActing(false);
    }
  };

  const handleClaimArtistBroadcast = async () => {
    if (!arena?.region) return;
    setActing(true);
    try {
      const { data: session, error } = await supabase
        .from('live_sessions')
        .insert({
          user_id: user.id,
          title: `Twin Map — ${arena.title}`,
          is_active: true,
          map_arena_id: arenaId,
          map_lat: arena.region.center_lat,
          map_lng: arena.region.center_lng,
        })
        .select('id')
        .single();
      if (error) throw error;

      await twinMapService.claimArtistBroadcast(
        arenaId,
        session.id,
        arena.region.center_lat,
        arena.region.center_lng
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'Broadcast claimed',
        'Your tile is live on the map. Open Camera → LIVE to start transmitting.',
        [
          { text: 'Later', style: 'cancel' },
          {
            text: 'Go Live',
            onPress: () => navigation.navigate('Camera', { initialMode: 'LIVE', mapArenaId: arenaId }),
          },
        ]
      );
      load();
    } catch (e) {
      Alert.alert('Broadcast', e.message);
    } finally {
      setActing(false);
    }
  };

  const accent = useMemo(() => {
    if (isCreatorArena) return '#FF3399';
    return '#FF5F1F';
  }, [isCreatorArena]);

  if (loading || !arena) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color="#00FF99" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <LinearGradient colors={[`${accent}33`, '#050810', '#020205']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>{arena.title}</Text>
          <TouchableOpacity onPress={load}>
            <MaterialCommunityIcons name="refresh" size={22} color="#00FF99" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <BlurView intensity={30} tint="dark" style={styles.prizeCard}>
            <Text style={[styles.prizeLabel, { color: accent }]}>TOP PRIZE</Text>
            <Text style={styles.prizeValue}>
              {arena.prize_tc > 0 ? `${arena.prize_tc} TC` : ''}
              {arena.prize_tc > 0 && arena.prize_usd > 0 ? ' + ' : ''}
              {arena.prize_usd > 0 ? `$${Number(arena.prize_usd).toFixed(2)}` : ''}
            </Text>
            <Text style={styles.prizeNote}>Winner also receives a 14-day monetization boost.</Text>
            {arena.entry_fee_tc > 0 && (
              <Text style={styles.feeNote}>Entry fee: {arena.entry_fee_tc} TC</Text>
            )}
          </BlurView>

          <Text style={styles.desc}>{arena.description}</Text>

          {canEnter ? (
            <TouchableOpacity
              style={[styles.cta, { borderColor: accent }]}
              disabled={acting}
              onPress={isCreatorArena ? handleEnterCreator : handleClaimArtistBroadcast}
            >
              <LinearGradient colors={[accent, `${accent}88`]} style={styles.ctaGradient}>
                {acting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <MaterialCommunityIcons
                      name={isCreatorArena ? 'video-plus' : 'broadcast'}
                      size={22}
                      color="#fff"
                    />
                    <Text style={styles.ctaText}>
                      {isCreatorArena
                        ? myEntry
                          ? 'SUBMIT / CHANGE VIDEO'
                          : 'ENTER CREATOR ARENA'
                        : 'CLAIM BROADCAST TILE'}
                    </Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <View style={styles.viewOnlyBox}>
              <Text style={styles.viewOnlyText}>
                {isCreatorArena
                  ? 'Activate Creator mode in Command Center to enter video arenas.'
                  : 'Activate Artist mode in Command Center to claim broadcast tiles.'}
              </Text>
            </View>
          )}

          {canEnter && isCreatorArena && (
            <TouchableOpacity
              style={styles.recordBtn}
              onPress={() => navigation.navigate('Camera', { initialMode: 'POST' })}
            >
              <MaterialCommunityIcons name="camera-plus" size={18} color="#00FF99" />
              <Text style={styles.recordBtnText}>Record new arena video</Text>
            </TouchableOpacity>
          )}

          {myEntry?.video_id && isCreatorArena && (
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() =>
                navigation.navigate('TwinMapSubmit', { arenaId, entryId: myEntry.id })
              }
            >
              <Text style={styles.secondaryText}>Update submitted video</Text>
            </TouchableOpacity>
          )}

          <Text style={styles.sectionTitle}>LEADERBOARD</Text>
          {leaderboard.length === 0 ? (
            <Text style={styles.empty}>No entries yet — be the first.</Text>
          ) : (
            leaderboard.map((row, idx) => (
              <View key={row.id} style={styles.lbRow}>
                <Text style={[styles.lbRank, idx === 0 && { color: '#FFD700' }]}>#{row.rank ?? idx + 1}</Text>
                <Image
                  source={{ uri: row.profiles?.avatar_url || 'https://via.placeholder.com/80' }}
                  style={styles.lbAvatar}
                />
                <View style={styles.lbMeta}>
                  <Text style={styles.lbUser}>{row.profiles?.username || 'NODE'}</Text>
                  <Text style={styles.lbScore}>{Number(row.score || 0).toFixed(1)} pts</Text>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#050810' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 12 },
  backBtn: { padding: 4 },
  headerTitle: { flex: 1, color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  scroll: { padding: 20, paddingBottom: 40 },
  prizeCard: { padding: 16, borderRadius: 16, overflow: 'hidden', marginBottom: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  prizeLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 6 },
  prizeValue: { color: '#fff', fontSize: 22, fontWeight: '900' },
  prizeNote: { color: 'rgba(255,255,255,0.5)', fontSize: 11, marginTop: 8 },
  feeNote: { color: '#FF3399', fontSize: 10, marginTop: 6, fontWeight: '800' },
  desc: { color: 'rgba(255,255,255,0.7)', fontSize: 13, lineHeight: 19, marginBottom: 20 },
  cta: { borderRadius: 16, overflow: 'hidden', borderWidth: 1, marginBottom: 12 },
  ctaGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 16 },
  ctaText: { color: '#fff', fontWeight: '900', fontSize: 12, letterSpacing: 1.5 },
  secondaryBtn: { alignItems: 'center', marginBottom: 24 },
  secondaryText: { color: '#00FF99', fontSize: 12, fontWeight: '800' },
  viewOnlyBox: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    marginBottom: 16,
  },
  viewOnlyText: { color: 'rgba(255,255,255,0.55)', fontSize: 12, lineHeight: 17, textAlign: 'center' },
  recordBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 20,
  },
  recordBtnText: { color: '#00FF99', fontSize: 12, fontWeight: '800' },
  sectionTitle: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 2, marginBottom: 12 },
  empty: { color: '#666', fontStyle: 'italic', marginBottom: 20 },
  lbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  lbRank: { color: 'rgba(255,255,255,0.4)', fontWeight: '900', width: 28, fontSize: 12 },
  lbAvatar: { width: 36, height: 36, borderRadius: 18 },
  lbMeta: { flex: 1 },
  lbUser: { color: '#fff', fontSize: 13, fontWeight: '800' },
  lbScore: { color: '#00FF99', fontSize: 11, marginTop: 2 },
});

export default TwinMapArenaScreen;
