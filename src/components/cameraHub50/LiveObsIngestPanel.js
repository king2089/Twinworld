import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, Share } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import i18n from '../../i18n';
import { HUB_50_COLORS } from '../commandCenter/hub50Theme';

export default function LiveObsIngestPanel({
  rtmpUrl,
  streamKey,
  visible,
  onToggle,
  broadcastMode = 'agora',
}) {
  const [expanded, setExpanded] = useState(false);
  if (!visible) return null;
  const hasIngest = Boolean(rtmpUrl || streamKey);

  const modeLabel =
    broadcastMode === 'mux_live'
      ? 'MUX LIVE'
      : broadcastMode === 'mux_waiting'
        ? 'MUX CONNECTING'
        : 'AGORA CAMERA';

  const copy = async (label, value) => {
    if (!value) return;
    try {
      await Share.share({ message: value, title: label });
      Alert.alert('Copied', `${label} ready to paste in OBS.`);
    } catch (_) {
      Alert.alert(label, value);
    }
  };

  return (
    <View style={styles.wrap}>
      <TouchableOpacity style={styles.toggle} onPress={() => setExpanded((e) => !e)}>
        <Ionicons name="desktop-outline" size={14} color={HUB_50_COLORS.phosphorCyan} />
        <Text style={styles.toggleText}>{i18n.t('live_obs_ingest')}</Text>
        <View style={styles.modePill}>
          <Text style={styles.modePillText}>{modeLabel}</Text>
        </View>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={14} color="#fff" />
      </TouchableOpacity>
      {expanded && hasIngest ? (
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
      ) : expanded && !hasIngest ? (
        <View style={styles.body}>
          <Text style={styles.keyValue}>Streaming from in-app camera. Add OBS keys when Mux finishes provisioning.</Text>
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
    borderColor: HUB_50_COLORS.glowBorder,
  },
  toggleText: { color: '#fff', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  modePill: {
    marginLeft: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,204,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(0,204,255,0.35)',
  },
  modePillText: { color: HUB_50_COLORS.phosphorCyan, fontSize: 8, fontWeight: '800' },
  body: {
    marginTop: 8,
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: HUB_50_COLORS.glowBorder,
  },
  keyLabel: { color: HUB_50_COLORS.dimText, fontSize: 9, fontWeight: '800' },
  keyValue: { color: HUB_50_COLORS.phosphorCyan, fontSize: 11, fontWeight: '700', marginTop: 4 },
});
