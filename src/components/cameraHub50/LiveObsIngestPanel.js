import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, Share } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import i18n from '../../i18n';
import { HUB_60_COLORS } from '../commandCenter/hub60Theme';

export default function LiveObsIngestPanel({ rtmpUrl, streamKey, visible, onToggle }) {
  const [expanded, setExpanded] = useState(false);
  if (!visible || (!rtmpUrl && !streamKey)) return null;

  const copy = async (label, value) => {
    if (!value) return;
    try {
      await Share.share({ message: value, title: label });
    } catch (_) {
      Alert.alert(label, value);
    }
  };

  return (
    <View style={styles.wrap}>
      <TouchableOpacity style={styles.toggle} onPress={() => setExpanded((e) => !e)}>
        <Ionicons name="desktop-outline" size={14} color={HUB_60_COLORS.phosphorCyan} />
        <Text style={styles.toggleText}>{i18n.t('live_obs_ingest')}</Text>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={14} color="#fff" />
      </TouchableOpacity>
      {expanded ? (
        <View style={styles.body}>
          {rtmpUrl ? (
            <TouchableOpacity onPress={() => copy('RTMP URL', rtmpUrl)}>
              <Text style={styles.keyLabel}>RTMP URL</Text>
              <Text style={styles.keyValue} numberOfLines={2}>{rtmpUrl}</Text>
            </TouchableOpacity>
          ) : null}
          {streamKey ? (
            <TouchableOpacity onPress={() => copy(i18n.t('live_stream_key'), streamKey)} style={{ marginTop: 8 }}>
              <Text style={styles.keyLabel}>{i18n.t('live_stream_key')}</Text>
              <Text style={styles.keyValue} numberOfLines={1}>{streamKey}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: 170,
    zIndex: 110,
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: HUB_60_COLORS.glowBorder,
  },
  toggleText: { color: '#fff', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  body: {
    marginTop: 8,
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: HUB_60_COLORS.glowBorder,
  },
  keyLabel: { color: HUB_60_COLORS.dimText, fontSize: 9, fontWeight: '800' },
  keyValue: { color: HUB_60_COLORS.phosphorCyan, fontSize: 11, fontWeight: '700', marginTop: 4 },
});
