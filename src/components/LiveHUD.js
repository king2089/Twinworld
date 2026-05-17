import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, Dimensions, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatNumber } from '../data/mockData';
import { NeuralBlur } from './NeuralBlur';
import { useTheme } from '../hooks/useTheme';

const { width, height } = Dimensions.get('window');

function pad(n) {
  return n.toString().padStart(2, '0');
}

function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${pad(m)}:${pad(s)}`;
}

/**
 * LiveHUD — Prismatic Social Overlay
 * 
 * A high-fidelity HUD for live broadcasts integrating:
 * - Real-time duration & viewer count
 * - Inverted chat feed
 * - Floating emoji reaction rail
 * - Prismatic glassmorphism using NeuralBlur
 */
export function LiveHUD({
  viewerCount,
  connected,
  elapsedSeconds,
  comments = [],
  reactions = [],
  onReaction,
  onClose,
  onFlipCamera,
}) {
  const { vibe } = useTheme();
  
  // Tick used to force re-render for timer sync if elapsedSeconds is stale
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const time = useMemo(() => formatDuration(elapsedSeconds), [elapsedSeconds, tick]);

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      {/* ─── TOP STATUS BAR ─── */}
      <View style={styles.topRow}>
        <View style={styles.topLeft}>
          <NeuralBlur intensity={40} tint="dark" style={styles.badge}>
            <View style={[styles.dot, { 
              backgroundColor: connected ? '#FF2D55' : 'rgba(255,255,255,0.4)',
              shadowColor: '#FF2D55',
              shadowOpacity: connected ? 0.8 : 0,
              shadowRadius: 4
            }]} />
            <Text style={styles.liveText}>{connected ? 'LIVE' : 'SYNCING'}</Text>
            <View style={styles.sep} />
            <Text style={styles.time}>{time}</Text>
            <View style={styles.sep} />
            <Ionicons name="eye" size={14} color="#fff" style={{ opacity: 0.8 }} />
            <Text style={styles.count}>{formatNumber(viewerCount)}</Text>
          </NeuralBlur>
        </View>

        <TouchableOpacity style={styles.topRight} onPress={onClose} activeOpacity={0.8}>
          <NeuralBlur intensity={30} tint="dark" style={styles.endBadge}>
            <View style={styles.endDot} />
            <Text style={styles.endLabel}>END LIVE</Text>
          </NeuralBlur>
        </TouchableOpacity>
      </View>

      {/* ─── REACTION RAIL ─── */}
      <View style={styles.rightRail}>
        {/* Flip Camera Action */}
        <TouchableOpacity 
          style={[styles.reactBtnWrapper, { marginBottom: 8 }]} 
          onPress={onFlipCamera}
          activeOpacity={0.7}
        >
          <NeuralBlur intensity={30} tint="dark" style={styles.reactBtn}>
            <Ionicons name="camera-reverse" size={22} color="#00CCFF" />
          </NeuralBlur>
        </TouchableOpacity>

        {['❤️', '🔥', '👏'].map((emoji) => (
          <TouchableOpacity 
            key={emoji}
            style={styles.reactBtnWrapper} 
            onPress={() => onReaction(emoji)}
            activeOpacity={0.7}
          >
            <NeuralBlur intensity={30} tint="dark" style={styles.reactBtn}>
              <Text style={styles.emojiText}>{emoji}</Text>
            </NeuralBlur>
          </TouchableOpacity>
        ))}
      </View>

      {/* ─── CHAT FEED ─── */}
      <View style={styles.commentsBox}>
        <FlatList
          data={comments}
          keyExtractor={(i) => i.id}
          inverted
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.commentList}
          renderItem={({ item }) => (
            <View style={styles.commentItem}>
               <NeuralBlur intensity={15} tint="dark" style={styles.commentBlur}>
                <Text style={styles.commentText}>
                  <Text style={[styles.commentUser, { color: vibe.primary }]}>{item.username} </Text>
                  {item.text}
                </Text>
              </NeuralBlur>
            </View>
          )}
        />
      </View>

      {/* ─── NEURAL FX LAYER (Floating Reactions) ─── */}
      <View style={styles.fxLayer} pointerEvents="none">
        {reactions.slice(0, 12).map((r, i) => (
          <Text 
            key={r.id} 
            style={[
              styles.fx, 
              { 
                bottom: 160 + i * 25, 
                right: 25 + (i % 3) * 15,
                opacity: 1 - (i * 0.05)
              }
            ]}
          >
            {r.emoji}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { 
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    paddingHorizontal: 15, 
    paddingVertical: 10 
  },
  topRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginTop: Platform.select({ ios: 60, default: 40 }),
    width: '100%'
  },
  topLeft: { flexDirection: 'row' },
  topRight: { flexDirection: 'row' },
  badge: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: 12, 
    paddingVertical: 8, 
    borderRadius: 20, 
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  aiBadge: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: 10, 
    paddingVertical: 6, 
    borderRadius: 20, 
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  aiLabel: { color: '#fff', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  liveText: { 
    color: '#fff', 
    fontSize: 10, 
    fontWeight: '900',
    letterSpacing: 1,
  },
  sep: { 
    width: 1,
    height: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  time: { 
    color: '#fff', 
    fontSize: 12, 
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'Courier', default: 'monospace' }),
  },
  count: { 
    color: '#fff', 
    fontSize: 12, 
    fontWeight: '700',
  },

  rightRail: { 
    position: 'absolute', 
    right: 16, 
    bottom: 180, 
    gap: 12,
  },
  reactBtnWrapper: {
    borderRadius: 25,
    overflow: 'hidden',
  },
  reactBtn: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  emojiText: {
    fontSize: 22,
  },

  commentsBox: {
    position: 'absolute',
    left: 16,
    right: 80,
    bottom: 120,
    maxHeight: 240,
  },
  commentList: {
    paddingBottom: 10,
  },
  commentItem: {
    marginBottom: 6,
    alignSelf: 'flex-start',
    borderRadius: 12,
    overflow: 'hidden',
  },
  commentBlur: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  commentText: { 
    color: '#fff', 
    fontSize: 13,
    lineHeight: 18,
  },
  commentUser: { 
    fontWeight: '900',
  },

  fxLayer: { 
    ...StyleSheet.absoluteFillObject,
  },
  fx: { 
    position: 'absolute', 
    fontSize: 28,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  endBadge: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: 12, 
    paddingVertical: 8, 
    borderRadius: 20, 
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 45, 85, 0.4)',
    backgroundColor: 'rgba(255, 45, 85, 0.1)',
  },
  endLabel: { color: '#FF2D55', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  endDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FF2D55' },
});
