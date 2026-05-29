import i18n from '../i18n';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  Image,
  Animated,
  StatusBar,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../store/useAuthStore';
import { supabase } from '../utils/supabase';
import { useRadioStore } from '../store/useRadioStore';
import { useWalletStore } from '../store/useWalletStore';
import { economicService } from '../services/economicService';
import GiftParticleBloom from '../components/GiftParticleBloom';
import RadioGiftSheet from '../components/RadioGiftSheet';
import TwinRadioVisualizer from '../components/twinRadio/TwinRadioVisualizer';
import TwinRadioQueue from '../components/twinRadio/TwinRadioQueue';
import { safeGoBack } from '../utils/safeNavigationBack';
import {
  TWIN_RADIO_VERSION,
  TWIN_RADIO_BRAND,
  TWIN_RADIO_COLORS,
} from '../config/twinRadioConfig';
import * as ExpoAudio from 'expo-audio';

const { useAudioPlayer } = ExpoAudio;

const FALLBACK_COVER =
  'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=800&auto=format&fit=crop';

function ActionChip({ icon, label, onPress, accent, active }) {
  return (
    <TouchableOpacity style={styles.actionChip} onPress={onPress} activeOpacity={0.8}>
      <View style={[styles.actionChipIcon, active && { backgroundColor: `${accent}33`, borderColor: accent }]}>
        <MaterialCommunityIcons name={icon} size={20} color={active ? accent : TWIN_RADIO_COLORS.textMuted} />
      </View>
      <Text style={[styles.actionChipLabel, accent && { color: accent }]}>{label}</Text>
    </TouchableOpacity>
  );
}

function RadioNavItem({ icon, label, onPress, isFocused, accent, scale }) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.radioNavItem} activeOpacity={0.85}>
      <Animated.View style={[styles.radioNavCol, { transform: [{ scale }] }]}>
        <MaterialCommunityIcons
          name={icon}
          size={22}
          color={isFocused ? accent : 'rgba(255,255,255,0.45)'}
        />
        <Text style={[styles.radioNavLabel, isFocused && { color: accent }]} numberOfLines={1}>
          {label}
        </Text>
        {isFocused ? <View style={[styles.radioNavDot, { backgroundColor: accent }]} /> : null}
      </Animated.View>
    </TouchableOpacity>
  );
}

const ArtistRadioMainScreen = ({ navigation }) => {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const walletCoins = useWalletStore((state) => state?.coins ?? 0);

  const {
    playlist,
    currentIndex,
    isPlaying,
    listenerCount,
    isLoadingPlaylist,
    fetchTrendingQueue,
    togglePlay: storeTogglePlay,
    nextTrack: storeNext,
    prevTrack: storePrev,
    setListenerCount,
    recordPlay,
    showMiniPlayer,
    jumpTo,
  } = useRadioStore();

  const activeTrack = playlist[currentIndex] || playlist[0];
  const coverUri = activeTrack?.cover || FALLBACK_COVER;
  const audioPlayer = useAudioPlayer(activeTrack?.url);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const playTimerRef = useRef(null);

  const [showGiftTray, setShowGiftTray] = useState(false);
  const [giftBlooms, setGiftBlooms] = useState([]);
  const [lastGiftName, setLastGiftName] = useState(null);
  const giftNotifAnim = useRef(new Animated.Value(0)).current;

  // Next-gen radio dock active indicator
  const [dockIndex, setDockIndex] = useState(1); // default: Gift
  const dockTranslateX = useRef(new Animated.Value(0)).current;
  const tabScales = useRef(Array.from({ length: 5 }, () => new Animated.Value(1))).current;

  const DOCK_MARGIN = 16;
  const dockWidth = width - DOCK_MARGIN * 2;
  const tabWidth = dockWidth / 5;

  useEffect(() => {
    Animated.spring(dockTranslateX, {
      toValue: dockIndex * tabWidth,
      useNativeDriver: true,
      friction: 8,
      tension: 70,
    }).start();
  }, [dockIndex, tabWidth, dockTranslateX]);

  const pressDock = (index, scale, fn) => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.86, duration: 95, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
    setDockIndex(index);
    fn?.();
  };

  const isUuid = (value) =>
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

  useEffect(() => {
    fetchTrendingQueue();
  }, [fetchTrendingQueue]);

  useEffect(() => {
    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
  }, [currentIndex, fadeAnim]);

  useEffect(() => {
    if (!audioPlayer || !activeTrack?.url) return;
    audioPlayer.loop = false;

    if (isPlaying) {
      try {
        audioPlayer.play();
        playTimerRef.current = setTimeout(() => recordPlay(), 3000);
      } catch (err) {
        console.warn('[Twin Radio] Playback:', err?.message);
      }
    } else {
      try {
        audioPlayer.pause();
      } catch (_) {}
      clearTimeout(playTimerRef.current);
    }

    return () => {
      try {
        audioPlayer.pause();
      } catch (_) {}
      clearTimeout(playTimerRef.current);
    };
  }, [isPlaying, audioPlayer, currentIndex, activeTrack?.url, recordPlay]);

  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase.channel('twin-radio-global', {
      config: { presence: { key: user.id } },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        setListenerCount(Object.keys(channel.presenceState()).length);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, setListenerCount]);

  const flashGiftNotif = (name, color) => {
    setLastGiftName({ name, color });
    giftNotifAnim.setValue(0);
    Animated.sequence([
      Animated.timing(giftNotifAnim, { toValue: 1, duration: 280, useNativeDriver: true }),
      Animated.delay(1600),
      Animated.timing(giftNotifAnim, { toValue: 0, duration: 350, useNativeDriver: true }),
    ]).start();
  };

  const spawnBloom = useCallback(
    (color) => {
      const id = Date.now() + Math.random();
      setGiftBlooms((prev) => [
        ...prev,
        {
          id,
          x: Math.random() * (width - 80) + 40,
          y: Math.random() * 200 + 120,
          color,
        },
      ]);
    },
    [width],
  );

  const handleSendGift = async (gift) => {
    if (!user) return;
    if (!activeTrack?.id) {
      Alert.alert(i18n.t('twin_radio_gift_failed'), 'No active track selected.');
      return;
    }
    const creatorId = activeTrack?.artist_id;
    if (!creatorId) {
      Alert.alert(i18n.t('twin_radio_gift_no_artist'));
      return;
    }

    const { coins, refreshWallet } = useWalletStore.getState();
    try {
      // Twin Radio gifts are audited + update tribute_total via DB RPC.
      // Gift amount is in Twin Coins (TC).
      const { error } = await supabase.rpc('send_radio_gift', {
        p_track_id: isUuid(activeTrack.id) ? activeTrack.id : null,
        p_artist_id: creatorId,
        p_gift_amount: gift.tcAmount ?? gift.price,
        p_gift_name: gift.name || gift.id,
      });
      const result = error
        ? { success: false, error: error.message, needsRecharge: error.message?.toLowerCase?.().includes('insufficient') }
        : { success: true };

      if (result.needsRecharge) {
        Alert.alert(i18n.t('twin_radio_gift_insufficient_title'), i18n.t('twin_radio_gift_insufficient_body'), [
          { text: i18n.t('cancel'), style: 'cancel' },
          { text: i18n.t('recharge_wallet_1'), onPress: () => navigation?.navigate?.('CoinStore', { focusPackId: 'pack_99c' }) },
        ]);
        return;
      }
      if (!result.success) throw new Error(result.error || 'Gift failed');

      await refreshWallet?.(user.id);

      try {
        await supabase.channel('twin-radio-global').send({
          type: 'broadcast',
          event: 'vibe_gift',
          payload: { name: gift.id, color: gift.color, sender: user.id },
        });
      } catch (_) {}

      spawnBloom(gift.color);
      flashGiftNotif(gift.id, gift.color);
      setShowGiftTray(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      Alert.alert(i18n.t('twin_radio_gift_failed'), e?.message);
    }
  };

  useEffect(() => {
    if (!user?.id) return;
    const giftChannel = supabase.channel('twin-radio-global');
    giftChannel
      .on('broadcast', { event: 'vibe_gift' }, ({ payload }) => {
        if (payload.sender === user.id) return;
        spawnBloom(payload.color || TWIN_RADIO_COLORS.pink);
        flashGiftNotif(payload.name, payload.color || TWIN_RADIO_COLORS.pink);
      })
      .subscribe();
  }, [user?.id, spawnBloom]);

  const artSize = Math.min(width * 0.28, 112);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <Image source={{ uri: coverUri }} style={styles.backdrop} blurRadius={48} />
      <LinearGradient colors={['#0a0a0e', '#060608ee', TWIN_RADIO_COLORS.bg]} style={StyleSheet.absoluteFill} />

      <SafeAreaView style={styles.safe} edges={['top']}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => safeGoBack(navigation)}
            style={styles.headerBtn}
            accessibilityLabel="Close"
          >
            <Ionicons name="chevron-down" size={28} color="#fff" />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <View style={styles.brandRow}>
              <MaterialCommunityIcons name="radio" size={16} color={TWIN_RADIO_COLORS.orange} />
              <Text style={styles.brandText}>{TWIN_RADIO_BRAND}</Text>
              <View style={styles.versionPill}>
                <Text style={styles.versionText}>v{TWIN_RADIO_VERSION}</Text>
              </View>
            </View>
            <View style={styles.liveRow}>
              <View style={styles.liveDot} />
              <Text style={styles.liveLabel}>{i18n.t('twin_radio_live_247')}</Text>
              <Text style={styles.listenerDot}>·</Text>
              <Text style={styles.listenerLabel}>
                {listenerCount > 0
                  ? i18n.t('twin_radio_listeners', { count: listenerCount.toLocaleString() })
                  : i18n.t('twin_radio_tuning_in')}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.headerBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              fetchTrendingQueue();
            }}
          >
            <MaterialCommunityIcons name="refresh" size={22} color={TWIN_RADIO_COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Now playing card */}
          <Animated.View style={[styles.nowCard, { opacity: fadeAnim }]}>
            <Image source={{ uri: coverUri }} style={[styles.nowArt, { width: artSize, height: artSize }]} />
            <View style={styles.nowMeta}>
              <Text style={styles.nowLabel}>{i18n.t('twin_radio_now_playing')}</Text>
              <Text style={styles.nowTitle} numberOfLines={2}>
                {activeTrack?.title || '—'}
              </Text>
              <Text style={styles.nowArtist} numberOfLines={1}>
                {activeTrack?.artist || '—'}
              </Text>
              {activeTrack?.frequency ? (
                <View style={styles.statPill}>
                  <Text style={styles.statPillText}>{activeTrack.frequency}</Text>
                </View>
              ) : null}
            </View>
          </Animated.View>

          <TwinRadioVisualizer isPlaying={isPlaying} accent={TWIN_RADIO_COLORS.orange} />

          {/* Transport */}
          <View style={styles.transport}>
            <TouchableOpacity style={styles.transportBtn} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); storePrev(); }}>
              <Ionicons name="play-skip-back" size={26} color="#fff" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.playBtn}
              onPress={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                storeTogglePlay();
              }}
            >
              <LinearGradient colors={[TWIN_RADIO_COLORS.orange, '#FF3399']} style={styles.playBtnGrad}>
                <Ionicons
                  name={isPlaying ? 'pause' : 'play'}
                  size={32}
                  color="#fff"
                  style={{ marginLeft: isPlaying ? 0 : 3 }}
                />
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity style={styles.transportBtn} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); storeNext(); }}>
              <Ionicons name="play-skip-forward" size={26} color="#fff" />
            </TouchableOpacity>
          </View>

          <TwinRadioQueue
            playlist={playlist}
            currentIndex={currentIndex}
            isLoading={isLoadingPlaylist}
            onSelectTrack={jumpTo}
            onRefresh={fetchTrendingQueue}
          />
        </ScrollView>

        {/* Next-gen Radio dock */}
        <Animated.View
          style={[
            styles.radioDockWrapper,
            {
              left: DOCK_MARGIN,
              right: DOCK_MARGIN,
              width: dockWidth,
              bottom: Math.max(12, insets.bottom + 10),
            },
          ]}
          pointerEvents="box-none"
        >
          <View style={styles.radioDockGlass}>
            <View style={styles.radioDockBlur} />

            <Animated.View
              style={[
                styles.radioDockIndicator,
                { width: tabWidth, transform: [{ translateX: dockTranslateX }] },
              ]}
            >
              <LinearGradient
                colors={[`${TWIN_RADIO_COLORS.orange}33`, `${TWIN_RADIO_COLORS.pink}14`]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.radioDockIndicatorGrad}
              />
            </Animated.View>

            <RadioNavItem
              icon="heart-outline"
              label={activeTrack?.likes > 0 ? String(activeTrack.likes) : 'Like'}
              accent={TWIN_RADIO_COLORS.text}
              isFocused={dockIndex === 0}
              scale={tabScales[0]}
              onPress={() =>
                pressDock(0, tabScales[0], async () => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  if (!user?.id) return;
                  if (!activeTrack?.id || !isUuid(activeTrack.id)) return;
                  try {
                    const { data, error } = await supabase.rpc('toggle_radio_track_like', { p_track_id: activeTrack.id });
                    if (error) throw error;
                    const nextLikes = data?.like_count;
                    if (typeof nextLikes === 'number') {
                      useRadioStore.setState((state) => {
                        const playlist = [...(state.playlist || [])];
                        const idx = state.currentIndex ?? 0;
                        if (playlist[idx]) playlist[idx] = { ...playlist[idx], likes: nextLikes };
                        return { playlist };
                      });
                    }
                  } catch (e) {
                    Alert.alert('Like failed', e?.message || 'Could not like this track.');
                  }
                })
              }
            />
            <RadioNavItem
              icon={showGiftTray ? 'gift' : 'gift-outline'}
              label={i18n.t('gift')}
              accent={TWIN_RADIO_COLORS.pink}
              isFocused={dockIndex === 1 || showGiftTray}
              scale={tabScales[1]}
              onPress={() =>
                pressDock(1, tabScales[1], () => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  setShowGiftTray((v) => !v);
                })
              }
            />
            <RadioNavItem
              icon="upload-outline"
              label={i18n.t('submit')}
              accent={TWIN_RADIO_COLORS.violet}
              isFocused={dockIndex === 2}
              scale={tabScales[2]}
              onPress={() => pressDock(2, tabScales[2], () => navigation.navigate('RadioSubmit'))}
            />
            <RadioNavItem
              icon="music-circle-outline"
              label={i18n.t('twin_radio_program')}
              accent={TWIN_RADIO_COLORS.orange}
              isFocused={dockIndex === 3}
              scale={tabScales[3]}
              onPress={() => pressDock(3, tabScales[3], () => navigation.navigate('ArtistProgram'))}
            />
            <RadioNavItem
              icon="picture-in-picture-bottom-right"
              label={i18n.t('mini')}
              accent={TWIN_RADIO_COLORS.cyan}
              isFocused={dockIndex === 4}
              scale={tabScales[4]}
              onPress={() =>
                pressDock(4, tabScales[4], () => {
                  showMiniPlayer();
                  safeGoBack(navigation);
                })
              }
            />
          </View>
        </Animated.View>

        <View style={styles.giftTrayAnchor} pointerEvents="box-none">
          <RadioGiftSheet
            visible={showGiftTray}
            coins={walletCoins}
            onSend={handleSendGift}
            onRecharge={() => navigation?.navigate?.('CoinStore', { focusPackId: 'pack_99c' })}
            onClose={() => setShowGiftTray(false)}
          />
        </View>
      </SafeAreaView>

      {giftBlooms.map((bloom) => (
        <GiftParticleBloom
          key={bloom.id}
          x={bloom.x}
          y={bloom.y}
          color={bloom.color}
          onComplete={() => setGiftBlooms((prev) => prev.filter((b) => b.id !== bloom.id))}
        />
      ))}

      {lastGiftName ? (
        <Animated.View
          style={[
            styles.giftToast,
            {
              opacity: giftNotifAnim,
              transform: [
                {
                  translateY: giftNotifAnim.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }),
                },
              ],
            },
          ]}
          pointerEvents="none"
        >
          <MaterialCommunityIcons name="gift" size={14} color={lastGiftName.color} />
          <Text style={[styles.giftToastText, { color: lastGiftName.color }]}>
            {i18n.t('twin_radio_gift_received', { name: String(lastGiftName.name).toUpperCase() })}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: TWIN_RADIO_COLORS.bg },
  backdrop: { ...StyleSheet.absoluteFillObject, opacity: 0.22 },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: TWIN_RADIO_COLORS.surfaceBorder,
  },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerCenter: { flex: 1, alignItems: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brandText: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 1.2 },
  versionPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(255,95,31,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,95,31,0.35)',
  },
  versionText: { color: TWIN_RADIO_COLORS.orange, fontSize: 9, fontWeight: '800' },
  liveRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 4 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: TWIN_RADIO_COLORS.live },
  liveLabel: { color: TWIN_RADIO_COLORS.live, fontSize: 10, fontWeight: '800' },
  listenerDot: { color: TWIN_RADIO_COLORS.textDim, fontSize: 10 },
  listenerLabel: { color: TWIN_RADIO_COLORS.textMuted, fontSize: 10, fontWeight: '600' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 },
  nowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 16,
    backgroundColor: TWIN_RADIO_COLORS.surface,
    borderWidth: 1,
    borderColor: TWIN_RADIO_COLORS.surfaceBorder,
    marginBottom: 16,
  },
  nowArt: { borderRadius: 12, backgroundColor: '#111' },
  nowMeta: { flex: 1 },
  nowLabel: {
    color: TWIN_RADIO_COLORS.orange,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  nowTitle: { color: '#fff', fontSize: 17, fontWeight: '800', lineHeight: 22 },
  nowArtist: { color: TWIN_RADIO_COLORS.textMuted, fontSize: 13, fontWeight: '600', marginTop: 4 },
  statPill: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  statPillText: { color: TWIN_RADIO_COLORS.textMuted, fontSize: 10, fontWeight: '700' },
  transport: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    marginVertical: 20,
  },
  transportBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  playBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    padding: 2,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  playBtnGrad: { flex: 1, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  radioDockWrapper: {
    position: 'absolute',
    height: 72,
    borderRadius: 28,
    zIndex: 1200,
  },
  radioDockGlass: {
    flex: 1,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    backgroundColor: 'rgba(10,10,12,0.62)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  radioDockBlur: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  radioDockIndicator: {
    position: 'absolute',
    top: 8,
    bottom: 8,
    left: 6,
    borderRadius: 22,
    padding: 4,
    zIndex: 1,
  },
  radioDockIndicatorGrad: { flex: 1, borderRadius: 18 },
  radioNavItem: { flex: 1, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  radioNavCol: { alignItems: 'center', justifyContent: 'center', gap: 3 },
  radioNavLabel: { color: 'rgba(255,255,255,0.45)', fontSize: 9, fontWeight: '900', letterSpacing: 0.7 },
  radioNavDot: { width: 6, height: 6, borderRadius: 3, marginTop: 2 },

  // legacy chip styles kept (used in other places / safe to retain)
  actionChip: { alignItems: 'center', gap: 4, minWidth: 56 },
  actionChipIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: TWIN_RADIO_COLORS.surface,
    borderWidth: 1,
    borderColor: TWIN_RADIO_COLORS.surfaceBorder,
  },
  actionChipLabel: { color: TWIN_RADIO_COLORS.textDim, fontSize: 9, fontWeight: '800' },
  giftTrayAnchor: { ...StyleSheet.absoluteFillObject, zIndex: 2500 },
  giftToast: {
    position: 'absolute',
    top: 100,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.75)',
    borderWidth: 1,
    borderColor: TWIN_RADIO_COLORS.surfaceBorder,
  },
  giftToastText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
});

export default ArtistRadioMainScreen;
