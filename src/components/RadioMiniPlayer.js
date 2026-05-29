/**
 * RadioMiniPlayer.js
 * Twin Network Radio — Persistent Floating Mini-Player HUD
 * Visible across all app screens when a track is active.
 * Twin Radio v2.0.0 — persistent mini player HUD
 */
import { TWIN_RADIO_VERSION, TWIN_RADIO_COLORS } from '../config/twinRadioConfig';
import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Image,
  Platform,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useRadioStore } from '../store/useRadioStore';

import {
  getMainTabBarBottom,
  MAIN_TAB_BAR_HEIGHT,
} from '../constants/mainTabBar';

const TAB_BAR_HEIGHT = MAIN_TAB_BAR_HEIGHT;
// Mini-player height
const PLAYER_HEIGHT = 62;
// Gap between tab bar and player
const PLAYER_GAP = 8;

const RadioMiniPlayer = ({ navigation }) => {
  const insets = useSafeAreaInsets();

  const {
    playlist,
    currentIndex,
    isPlaying,
    isMiniPlayerVisible,
    listenerCount,
    togglePlay,
    nextTrack,
    hideMiniPlayer,
  } = useRadioStore();

  const activeTrack = playlist[currentIndex] || null;

  // Slide-in / slide-out animation
  const slideAnim = useRef(new Animated.Value(PLAYER_HEIGHT + TAB_BAR_HEIGHT + 40)).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: isMiniPlayerVisible ? 0 : PLAYER_HEIGHT + TAB_BAR_HEIGHT + 40,
      friction: 9,
      tension: 55,
      useNativeDriver: true,
    }).start();
  }, [isMiniPlayerVisible]);

  // Visualizer bar animations — use height, not scaleY (no transformOrigin in RN)
  const bar1H = useRef(new Animated.Value(8)).current;
  const bar2H = useRef(new Animated.Value(14)).current;
  const bar3H = useRef(new Animated.Value(10)).current;
  const bars = [bar1H, bar2H, bar3H];

  useEffect(() => {
    if (!isPlaying) {
      bars.forEach(b =>
        Animated.timing(b, { toValue: 6, duration: 400, useNativeDriver: false }).start()
      );
      return;
    }

    const loopBar = (anim, min, max) => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(anim, {
            toValue: max,
            duration: 250 + Math.random() * 200,
            useNativeDriver: false,
          }),
          Animated.timing(anim, {
            toValue: min,
            duration: 250 + Math.random() * 200,
            useNativeDriver: false,
          }),
        ])
      ).start();
    };

    loopBar(bar1H, 4, 20);
    loopBar(bar2H, 6, 26);
    loopBar(bar3H, 4, 18);
  }, [isPlaying]);

  if (!activeTrack) return null;

  // Position: sit just above the tab bar, accounting for safe area bottom
  const bottomPosition = getMainTabBarBottom(insets) + TAB_BAR_HEIGHT + PLAYER_GAP;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          bottom: bottomPosition,
          transform: [{ translateY: slideAnim }],
        },
      ]}
      pointerEvents="box-none"
    >
      <BlurView intensity={70} tint="dark" style={styles.blur}>
        {/* Gradient accent */}
        <LinearGradient
          colors={[`${TWIN_RADIO_COLORS.orange}18`, 'rgba(0,0,0,0)']}
          style={StyleSheet.absoluteFill}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        />

        {/* Album Art — tapping opens full player */}
        <TouchableOpacity
          onPress={() => navigation?.navigate?.('ArtistRadio')}
          activeOpacity={0.8}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 0 }}
        >
          <View style={styles.coverWrapper}>
            <Image source={{ uri: activeTrack.cover }} style={styles.cover} />
            {isPlaying && (
              <View style={styles.coverGlow} />
            )}
          </View>
        </TouchableOpacity>

        {/* Track Info */}
        <TouchableOpacity
          style={styles.infoContainer}
          onPress={() => navigation?.navigate?.('ArtistRadio')}
          activeOpacity={0.8}
        >
          <Text style={styles.trackTitle} numberOfLines={1}>
            {activeTrack.title}
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.trackArtist} numberOfLines={1}>
              {activeTrack.artist}
            </Text>
            {listenerCount > 0 && (
              <>
                <Text style={styles.metaDivider}>·</Text>
                <Ionicons name="people" size={9} color="#FF3399" />
                <Text style={styles.listenerCount}>{listenerCount}</Text>
              </>
            )}
          </View>
        </TouchableOpacity>

        {/* Mini Visualizer — animated height bars */}
        <View style={styles.visualizer} pointerEvents="none">
          {bars.map((barH, i) => (
            <Animated.View
              key={i}
              style={[
                styles.vizBar,
                {
                  height: barH,
                  backgroundColor:
                    i === 0 ? TWIN_RADIO_COLORS.orange : 'rgba(255,255,255,0.35)',
                  opacity: isPlaying ? 0.9 : 0.35,
                },
              ]}
            />
          ))}
        </View>

        {/* Play / Pause */}
        <TouchableOpacity
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            togglePlay();
          }}
          style={styles.playBtn}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
        >
          <LinearGradient
            colors={[TWIN_RADIO_COLORS.orange, '#FF3399']}
            style={styles.playBtnGrad}
          >
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={15}
              color="#fff"
              style={{ marginLeft: isPlaying ? 0 : 2 }}
            />
          </LinearGradient>
        </TouchableOpacity>

        {/* Skip Next */}
        <TouchableOpacity
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            nextTrack();
          }}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
        >
          <Ionicons name="play-forward" size={18} color="rgba(255,255,255,0.65)" />
        </TouchableOpacity>

        {/* Dismiss */}
        <TouchableOpacity
          style={styles.closeBtn}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            hideMiniPlayer();
          }}
          hitSlop={{ top: 10, bottom: 10, left: 6, right: 10 }}
        >
          <Ionicons name="close" size={13} color="rgba(255,255,255,0.3)" />
        </TouchableOpacity>
      </BlurView>
    </Animated.View>
  );
};

/**
 * Export the mini-player's total height contribution so screens can add
 * matching bottom padding when the mini-player is visible.
 * Usage: import { MINI_PLAYER_OFFSET } from '../components/RadioMiniPlayer';
 *        contentContainerStyle={{ paddingBottom: isMiniPlayerVisible ? MINI_PLAYER_OFFSET : 0 }}
 */
export const MINI_PLAYER_OFFSET = PLAYER_HEIGHT + PLAYER_GAP + TAB_BAR_HEIGHT;

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 12,
    right: 12,
    height: PLAYER_HEIGHT,
    zIndex: 9990,
    borderRadius: 18,
    overflow: 'hidden',
    // Shadow
    shadowColor: '#00CCFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  blur: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 8,
  },
  coverWrapper: {
    width: 42,
    height: 42,
    borderRadius: 10,
    overflow: 'hidden',
  },
  cover: {
    width: '100%',
    height: '100%',
  },
  coverGlow: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#00CCFF',
    opacity: 0.65,
  },
  infoContainer: {
    flex: 1,
    justifyContent: 'center',
    minWidth: 0, // prevents text overflow pushing controls off-screen
  },
  trackTitle: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  trackArtist: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 10,
    fontWeight: '600',
    flexShrink: 1,
  },
  metaDivider: {
    color: 'rgba(255,255,255,0.2)',
    fontSize: 10,
  },
  listenerCount: {
    color: '#FF3399',
    fontSize: 9,
    fontWeight: '800',
  },
  visualizer: {
    flexDirection: 'row',
    alignItems: 'flex-end', // bars grow from bottom
    gap: 2,
    height: 28,
    paddingBottom: 2,
  },
  vizBar: {
    width: 3,
    borderRadius: 1.5,
    // no transformOrigin needed — using animated height
  },
  playBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    overflow: 'hidden',
  },
  playBtnGrad: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtn: {
    width: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default RadioMiniPlayer;
