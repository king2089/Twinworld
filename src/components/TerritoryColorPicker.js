import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { renderingService } from '../services/renderingService';

const TerritoryColorPicker = ({
  value,
  onSelect,
  accent = '#00FF99',
  compact = false,
  label = 'TERRITORY COLOR',
}) => {
  const palette = renderingService.getVibePalette();
  const selected = (value || '').toUpperCase();

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: accent }]}>{label}</Text>
      <ScrollView
        horizontal={compact}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.row, compact && styles.rowCompact]}
      >
        {palette.map((color) => {
          const hex = color.hex.toUpperCase();
          const active = selected === hex;
          return (
            <TouchableOpacity
              key={color.id}
              style={[
                styles.chip,
                compact && styles.chipCompact,
                { borderColor: hex },
                active && { backgroundColor: hex + '44', borderWidth: 2 },
              ]}
              onPress={() => onSelect(hex)}
              activeOpacity={0.85}
            >
              <View style={[styles.dot, { backgroundColor: hex }]} />
              {!compact && (
                <Text style={[styles.chipText, { color: hex }]} numberOfLines={1}>
                  {color.label}
                </Text>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { marginVertical: 8 },
  label: { fontSize: 9, fontWeight: '900', letterSpacing: 1.2, marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rowCompact: { flexWrap: 'nowrap', paddingRight: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(0,0,0,0.25)',
    minWidth: '30%',
    maxWidth: '48%',
  },
  chipCompact: { minWidth: 44, maxWidth: 44, paddingHorizontal: 8, justifyContent: 'center' },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  chipText: { fontSize: 8, fontWeight: '800', flexShrink: 1 },
});

export default TerritoryColorPicker;
