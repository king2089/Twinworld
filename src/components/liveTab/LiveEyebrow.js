import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LIVE_50_TAGLINE, liveTab50Type } from './liveTab50Theme';
import { HUB_60_COLORS } from '../commandCenter/hub60Theme';

/** Hub 5.0 micro-brand line — LIVE · NEXUS */
export default function LiveEyebrow({ label = LIVE_50_TAGLINE }) {
  return (
    <View style={styles.row}>
      <View style={styles.mark} />
      <Text style={liveTab50Type.eyebrow}>{label}</Text>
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
    backgroundColor: HUB_60_COLORS.phosphorCyan,
  },
});
