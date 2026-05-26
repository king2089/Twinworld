import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

/**
 * TikTok-style strip above the Live feed — go live + refresh + count.
 */
export default function LiveTabStrip({
  liveCount = 0,
  liveRailFilter = 'all',
  onRailFilterChange,
  onGoLive,
  onRefresh,
  loading = false,
  showGoLive = true,
}) {
  return (
    <View style={styles.wrap}>
      <LinearGradient
        colors={['rgba(255,51,153,0.35)', 'rgba(123,47,255,0.2)', 'transparent']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.row}>
        <View style={styles.leftCol}>
          <View style={styles.filterRow}>
            {['all', 'following'].map((f) => {
              const on = liveRailFilter === f;
              return (
                <TouchableOpacity
                  key={f}
                  style={[styles.filterChip, on && styles.filterChipOn]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    onRailFilterChange?.(f);
                  }}
                >
                  <Text style={[styles.filterText, on && styles.filterTextOn]}>
                    {f === 'following' ? 'FOLLOWING' : 'ALL'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {showGoLive ? (
            <TouchableOpacity
              style={styles.goLiveBtn}
              activeOpacity={0.85}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                onGoLive?.();
              }}
            >
              <LinearGradient colors={['#FF2D55', '#FF3399']} style={styles.goLiveGrad}>
                <MaterialCommunityIcons name="broadcast" size={20} color="#fff" />
                <Text style={styles.goLiveText}>GO LIVE</Text>
              </LinearGradient>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.meta}>
          <View style={styles.livePill}>
            <View style={styles.dot} />
            <Text style={styles.livePillText}>{liveCount} LIVE NOW</Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync();
              onRefresh?.();
            }}
            style={styles.refreshBtn}
            disabled={loading}
          >
            <Ionicons name="refresh" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>
      <Text style={styles.hint}>Swipe up on a live card to join · Full-screen room</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: 12,
    marginBottom: 8,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,45,85,0.25)',
    backgroundColor: 'rgba(10,10,18,0.85)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
  },
  leftCol: { gap: 10 },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  filterChipOn: {
    backgroundColor: 'rgba(0,204,255,0.18)',
    borderColor: 'rgba(0,204,255,0.35)',
  },
  filterText: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  filterTextOn: { color: '#fff' },
  goLiveBtn: { borderRadius: 22, overflow: 'hidden' },
  goLiveGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  goLiveText: { color: '#fff', fontWeight: '900', fontSize: 13, letterSpacing: 1.2 },
  meta: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.35)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FF2D55' },
  livePillText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 10,
    fontWeight: '600',
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
});
