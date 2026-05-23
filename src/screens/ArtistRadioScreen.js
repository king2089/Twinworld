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
  FlatList,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useTheme } from '../hooks/useTheme';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../store/useAuthStore';
import { supabase } from '../utils/supabase';
import { useRadioStore } from '../store/useRadioStore';
import { useWalletStore } from '../store/useWalletStore';
import { economicService } from '../services/economicService';
import GiftParticleBloom from '../components/GiftParticleBloom';
import QuickGiftStrip from '../components/QuickGiftStrip';
import * as ExpoAudio from 'expo-audio';
const { useAudioPlayer } = ExpoAudio;

// Premium default backup tracks in case registry is empty
const FALLBACK_TRACKS = [
  {
    id: 'res-432',
    title: 'Neural Resonance',
    artist: 'Twin World AI',
    cover: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=2564&auto=format&fit=crop',
    url: 'https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/public/system_assets/resonance.mp3',
    frequency: '432Hz'
  },
  {
    id: 'vibe-528',
    title: 'Aura Alignment',
    artist: 'Aura Nexus',
    cover: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?q=80&w=2564&auto=format&fit=crop',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    frequency: '528Hz'
  },
  {
    id: 'cyber-963',
    title: 'Cybernetic Gaze',
    artist: 'Neo Kyoto',
    cover: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?q=80&w=2564&auto=format&fit=crop',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    frequency: '963Hz'
  }
];

const FrequencyVisualizer = ({ isPlaying }) => {
  const bars = Array.from({ length: 22 });
  const animations = useRef(bars.map(() => new Animated.Value(15))).current;

  useEffect(() => {
    let isMounted = true;

    const animate = () => {
      if (!isMounted) return;

      if (!isPlaying) {
        // Decay visualizer smoothly to a low static line
        const decayers = animations.map(anim => 
          Animated.timing(anim, {
            toValue: 8,
            duration: 600,
            useNativeDriver: false
          })
        );
        Animated.parallel(decayers).start();
        return;
      }

      const animationsList = animations.map((anim) => {
        return Animated.sequence([
          Animated.timing(anim, {
            toValue: Math.random() * 85 + 25,
            duration: 250 + Math.random() * 250,
            useNativeDriver: false,
          }),
          Animated.timing(anim, {
            toValue: Math.random() * 20 + 8,
            duration: 250 + Math.random() * 250,
            useNativeDriver: false,
          })
        ]);
      });

      Animated.parallel(animationsList).start(() => {
        if (isPlaying && isMounted) {
          animate();
        }
      });
    };

    animate();

    return () => {
      isMounted = false;
    };
  }, [isPlaying]);

  return (
    <View style={styles.visualizerContainer}>
      {animations.map((anim, i) => (
        <Animated.View 
          key={i} 
          style={[
            styles.visualizerBar, 
            { 
              height: anim, 
              backgroundColor: i % 3 === 0 ? '#FF3399' : i % 3 === 1 ? '#7B2FFF' : '#00CCFF',
              opacity: isPlaying ? 0.9 : 0.4
            }
          ]} 
        />
      ))}
    </View>
  );
};

const ArtistRadioMainScreen = ({ navigation }) => {
  const { width, height } = useWindowDimensions();
  const { vibe } = useTheme();
  const user = useAuthStore(state => state.user);

  // ─── Radio Store ───────────────────────────────────────────────────────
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
  } = useRadioStore();

  const activeTrack = playlist[currentIndex] || FALLBACK_TRACKS[0];

  // ─── Audio Player ─────────────────────────────────────────────────────
  const audioPlayer = useAudioPlayer(activeTrack.url);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const albumPulse = useRef(new Animated.Value(1)).current;
  const playTimerRef = useRef(null);

  // 1. Fetch trending queue on mount
  useEffect(() => {
    fetchTrendingQueue();
  }, []);

  // 2. Slide-in animation on track change
  useEffect(() => {
    fadeAnim.setValue(0);
    scaleAnim.setValue(0.95);
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 9, useNativeDriver: true })
    ]).start();
  }, [currentIndex]);

  // 3. Audio playback sync
  useEffect(() => {
    if (!audioPlayer) return;
    audioPlayer.loop = false; // auto-advance via crossfade

    if (isPlaying) {
      try {
        audioPlayer.play();
        Animated.loop(
          Animated.sequence([
            Animated.timing(albumPulse, { toValue: 1.03, duration: 900, useNativeDriver: true }),
            Animated.timing(albumPulse, { toValue: 1.0, duration: 900, useNativeDriver: true })
          ])
        ).start();

        // Record a play after 3 seconds to prevent fraud
        playTimerRef.current = setTimeout(() => recordPlay(), 3000);
      } catch (err) {
        console.warn('[Twin Radio] Playback sync failed:', err.message);
      }
    } else {
      try {
        audioPlayer.pause();
        albumPulse.setValue(1);
        clearTimeout(playTimerRef.current);
      } catch (err) {}
    }

    return () => {
      try { audioPlayer.pause(); } catch (e) {}
      clearTimeout(playTimerRef.current);
    };
  }, [isPlaying, audioPlayer, currentIndex]);

  // 4. Real-time listener count via Supabase Presence WebSocket
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase.channel('twin-radio-global', {
      config: { presence: { key: user.id } }
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const count = Object.keys(state).length;
        setListenerCount(count);
        console.log(`[Twin Radio] Live listeners tuned in: ${count}`);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const togglePlay = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    storeTogglePlay();
  };

  const handleNext = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    storeNext();
  };

  const handlePrev = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    storePrev();
  };

  // ─── Vibe Gift State ──────────────────────────────────────────────────────
  const [showGiftTray, setShowGiftTray] = useState(false);
  const [giftBlooms, setGiftBlooms] = useState([]);
  const [lastGiftName, setLastGiftName] = useState(null);
  const giftNotifAnim = useRef(new Animated.Value(0)).current;

  // Show a floating gift notification banner
  const flashGiftNotif = (name, color) => {
    setLastGiftName({ name, color });
    giftNotifAnim.setValue(0);
    Animated.sequence([
      Animated.timing(giftNotifAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.delay(1800),
      Animated.timing(giftNotifAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start();
  };

  // Trigger a bloom at a random position on screen
  const spawnBloom = (color) => {
    const id = Date.now() + Math.random();
    setGiftBlooms(prev => [...prev, {
      id,
      x: Math.random() * (width - 80) + 40,
      y: Math.random() * (height * 0.5) + height * 0.1,
      color,
    }]);
  };

  // Handle sending a gift from the tray
  const handleSendGift = async (gift) => {
    if (!user) return;
    const creatorId = activeTrack?.artist_id;
    if (!creatorId) return;

    const { sendGift, coins } = useWalletStore.getState();
    try {
      const result = await economicService.sendGift({
        senderId: user.id,
        receiverId: creatorId,
        coinAmount: gift.price,
        giftName: gift.name || gift.id,
        sendGiftFn: sendGift,
        currentCoins: coins,
      });

      if (result.needsRecharge) {
        Alert.alert('Insufficient Twin Coins', 'Recharge to tip this artist.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Recharge', onPress: () => navigation?.navigate?.('CoinStore') },
        ]);
        return;
      }

      if (!result.success) {
        throw new Error(result.error || 'Gift failed');
      }

      try {
        await supabase.channel('twin-radio-global').send({
          type: 'broadcast',
          event: 'vibe_gift',
          payload: { name: gift.id, color: gift.color, sender: user.id },
        });
      } catch (wsErr) {
        console.log('[Twin Radio] Gift broadcast skipped:', wsErr.message);
      }

      spawnBloom(gift.color);
      flashGiftNotif(gift.id, gift.color);
      setShowGiftTray(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      console.log('[Twin Radio] Gift send error:', e.message);
      Alert.alert('Gift failed', e.message);
    }
  };

  // Receive gifts from other listeners via WS broadcast
  useEffect(() => {
    if (!user?.id) return;

    const giftChannel = supabase.channel('twin-radio-global');

    giftChannel
      .on('broadcast', { event: 'vibe_gift' }, ({ payload }) => {
        if (payload.sender === user.id) return; // don't double-bloom own gifts
        console.log('[Twin Radio] 🎁 Incoming Vibe Gift:', payload.name);
        spawnBloom(payload.color || '#FF3399');
        flashGiftNotif(payload.name, payload.color || '#FF3399');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      })
      .subscribe();

    return () => {
      // Don't remove — shared with presence channel. Twin Radio global channel persists.
    };
  }, [user?.id]);

  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      <StatusBar barStyle="light-content" />
      
      {/* Immersive blurred ambient backdrop */}
      <Image 
        source={{ uri: activeTrack.cover }} 
        style={[StyleSheet.absoluteFill, { opacity: 0.35 }]} 
        blurRadius={60}
      />
      <LinearGradient
        colors={['rgba(0,0,0,0.4)', 'rgba(0,0,0,0.85)', '#000']}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={styles.safeArea}>
        {/* Header HUD */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-down" size={32} color="#fff" />
          </TouchableOpacity>
          
          <View style={styles.liveBadge}>
             <View style={styles.liveDot} />
              <Text style={styles.liveText}>{i18n.t('twin_radio_v2_0_0')}</Text>
          </View>

          {/* Live listener count */}
          <View style={styles.listenerBadge}>
            <Ionicons name="people" size={12} color="#FF3399" />
            <Text style={styles.listenerText}>{listenerCount > 0 ? listenerCount.toLocaleString() : '--'}</Text>
          </View>
        </View>

        {/* Core Audio Player Layout */}
        <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}>
          
          {/* Glowing Glassmorphic Art Ring */}
          <Animated.View style={[
            styles.coverWrapper, 
            { 
              width: width * 0.72, 
              height: width * 0.72,
              transform: [{ scale: albumPulse }]
            }
          ]}>
            <Image source={{ uri: activeTrack.cover }} style={styles.coverImage} />
            <LinearGradient
              colors={['transparent', 'rgba(0, 0, 0, 0.4)']}
              style={styles.coverOverlay}
            />
            {isPlaying && (
              <View style={styles.glowRing} pointerEvents="none" />
            )}
          </Animated.View>

          {/* Interactive Meta Indicators */}
          <View style={styles.trackInfo}>
            <Text style={styles.trackTitle} numberOfLines={1}>{activeTrack.title}</Text>
            <Text style={styles.trackArtist}>{activeTrack.artist}</Text>
            <View style={styles.frequencyBadge}>
               <Text style={styles.frequencyText}>{activeTrack.frequency}</Text>
            </View>
          </View>

          {/* Active Audio Rhythm Visualizer */}
          <FrequencyVisualizer isPlaying={isPlaying} />

          {/* Player Navigation controls */}
          <View style={styles.controls}>
            <TouchableOpacity style={styles.secondaryControl}>
              <Ionicons name="shuffle-outline" size={24} color="rgba(255,255,255,0.4)" />
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.primaryControl} onPress={handlePrev}>
               <Ionicons name="play-back" size={32} color="#fff" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.playButton} onPress={togglePlay}>
              <LinearGradient
                colors={['#FF3399', '#7B2FFF']}
                style={styles.playGradient}
              >
                <Ionicons name={isPlaying ? "pause" : "play"} size={40} color="#fff" style={{ marginLeft: isPlaying ? 0 : 4 }} />
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity style={styles.primaryControl} onPress={handleNext}>
               <Ionicons name="play-forward" size={32} color="#fff" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryControl}>
              <Ionicons name="repeat-outline" size={24} color="rgba(255,255,255,0.4)" />
            </TouchableOpacity>
          </View>

          {/* Broadcast Telemetry */}
          <View style={styles.footer}>
             <TouchableOpacity style={styles.footerAction}>
                <Ionicons name="heart-outline" size={24} color="#fff" />
                <Text style={styles.footerLabel}>{activeTrack.likes > 0 ? activeTrack.likes.toLocaleString() : '--'}</Text>
             </TouchableOpacity>
             <TouchableOpacity style={styles.footerAction}>
                <Ionicons name="people-outline" size={24} color="#fff" />
                <Text style={styles.footerLabel}>{listenerCount > 0 ? `${listenerCount} live` : '--'}</Text>
             </TouchableOpacity>

             {/* Vibe Gift Button */}
             <TouchableOpacity
               style={[styles.footerAction, styles.giftFooterBtn]}
               onPress={() => {
                 Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                 setShowGiftTray(!showGiftTray);
               }}
             >
               <LinearGradient
                 colors={showGiftTray ? ['#FF3399', '#7B2FFF'] : ['rgba(255,51,153,0.15)', 'rgba(123,47,255,0.15)']}
                 style={styles.giftBtnGrad}
               >
                 <MaterialCommunityIcons name="gift" size={20} color={showGiftTray ? '#fff' : '#FF3399'} />
               </LinearGradient>
               <Text style={[styles.footerLabel, { color: '#FF3399' }]}>{i18n.t('gift')}</Text>
             </TouchableOpacity>

             <TouchableOpacity
               style={styles.footerAction}
               onPress={() => navigation.navigate('RadioSubmit')}
             >
                <MaterialCommunityIcons name="upload" size={24} color="#7B2FFF" />
                <Text style={[styles.footerLabel, { color: '#7B2FFF' }]}>{i18n.t('submit')}</Text>
             </TouchableOpacity>
             <TouchableOpacity 
               style={styles.footerAction} 
               onPress={() => {
                 Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                 showMiniPlayer();
                 navigation.goBack();
               }}
             >
                <MaterialCommunityIcons name="radio" size={24} color="#00CCFF" />
                <Text style={[styles.footerLabel, { color: '#00CCFF' }]}>{i18n.t('mini')}</Text>
             </TouchableOpacity>
          </View>
        </Animated.View>

        {/* Vibe Gift Tray */}
        <View style={styles.giftTrayAnchor}>
          <QuickGiftStrip
            visible={showGiftTray}
            onSend={handleSendGift}
            onClose={() => setShowGiftTray(false)}
          />
        </View>

      </SafeAreaView>

      {/* Gift Particle Blooms — render above everything */}
      {giftBlooms.map(bloom => (
        <GiftParticleBloom
          key={bloom.id}
          x={bloom.x}
          y={bloom.y}
          color={bloom.color}
          onComplete={() => setGiftBlooms(prev => prev.filter(b => b.id !== bloom.id))}
        />
      ))}

      {/* Floating Gift Notification Banner */}
      {lastGiftName && (
        <Animated.View style={[
          styles.giftNotifBanner,
          {
            opacity: giftNotifAnim,
            transform: [{
              translateY: giftNotifAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [-20, 0]
              })
            }]
          }
        ]} pointerEvents="none">
          <LinearGradient
            colors={[lastGiftName.color + '33', 'rgba(0,0,0,0.6)']}
            style={StyleSheet.absoluteFill}
            borderRadius={16}
          />
          <MaterialCommunityIcons name="gift" size={16} color={lastGiftName.color} />
          <Text style={[styles.giftNotifText, { color: lastGiftName.color }]}>
            Vibe Gift • {lastGiftName.name.toUpperCase()}
          </Text>
        </Animated.View>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    height: 60,
  },
  backBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 204, 255, 0.12)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#00CCFF',
    shadowColor: '#00CCFF',
    shadowRadius: 10,
    shadowOpacity: 0.3
  },
  listenerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 51, 153, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 153, 0.3)',
    gap: 5,
  },
  listenerText: {
    color: '#FF3399',
    fontSize: 11,
    fontWeight: '800',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#00CCFF',
    marginRight: 9,
  },
  liveText: {
    color: '#00CCFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
  },
  coverWrapper: {
    borderRadius: 40,
    overflow: 'hidden',
    shadowColor: '#FF3399',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 12,
    marginBottom: 35,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  glowRing: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 3,
    borderColor: '#00CCFF',
    borderRadius: 40,
    opacity: 0.6
  },
  trackInfo: {
    alignItems: 'center',
    marginBottom: 35,
    paddingHorizontal: 10
  },
  trackTitle: {
    color: '#fff',
    fontSize: 26,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: 1
  },
  trackArtist: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 12,
  },
  frequencyBadge: {
    backgroundColor: 'rgba(0, 204, 255, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.2)'
  },
  frequencyText: {
    color: '#00CCFF',
    fontSize: 10,
    fontWeight: '900',
  },
  visualizerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 100,
    gap: 5,
    marginBottom: 35,
    width: '100%'
  },
  visualizerBar: {
    width: 4,
    borderRadius: 2,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 45,
  },
  playButton: {
    width: 84,
    height: 84,
    borderRadius: 42,
    padding: 3,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  playGradient: {
    flex: 1,
    borderRadius: 39,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryControl: {
    width: 50,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryControl: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    opacity: 0.7
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  footerAction: {
    alignItems: 'center',
    gap: 4,
  },
  footerLabel: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
  },
  giftFooterBtn: {
    alignItems: 'center',
    gap: 4,
  },
  giftBtnGrad: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,51,153,0.3)',
  },
  giftTrayAnchor: {
    position: 'absolute',
    bottom: 90,
    right: 20,
    zIndex: 2500,
  },
  giftNotifBanner: {
    position: 'absolute',
    top: 110,
    left: 30,
    right: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
    zIndex: 5000,
  },
  giftNotifText: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
});

export default ArtistRadioMainScreen;
