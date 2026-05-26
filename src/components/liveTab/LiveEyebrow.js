import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LIVE_50_TAGLINE, liveTab50Type } from './liveTab50Theme';
import { HUB_50_COLORS } from '../commandCenter/hub50Theme';

/** Hub 5.0 micro-brand line — LIVE · NEXUS */
export default function LiveEyebrow({ label = LIVE_50_TAGLINE, liveCount = 0 }) {
  return (
    <View style={styles.row}>
      <View style={styles.mark} />
      <Text style={liveTab50Type.eyebrow}>{label}</Text>
      {liveCount > 0 ? (
        <View style={styles.countPill}>
          <View style={styles.liveDot} />
          <Text style={styles.countText}>{liveCount} LIVE</Text>
        </View>
      ) : null}
      <View style={styles.mark} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 6,
  },
  mark: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: HUB_50_COLORS.phosphorCyan,
  },
  countPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginLeft: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: 'rgba(255,45,85,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,45,85,0.35)',
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF2D55',
  },
  countText: {
    color: '#FF2D55',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
});
