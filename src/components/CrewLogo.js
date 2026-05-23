import React from 'react';
import { View, Image, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const CrewLogo = ({
  logoUrl,
  fallbackColor = '#FFD700',
  size = 44,
  onPress,
  showEditHint,
}) => {
  const radius = size * 0.22;
  const inner = (
    <View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: fallbackColor + '33',
          borderColor: fallbackColor,
        },
      ]}
    >
      {logoUrl ? (
        <Image source={{ uri: logoUrl }} style={{ width: size, height: size, borderRadius: radius }} />
      ) : (
        <MaterialCommunityIcons name="shield-star" size={size * 0.5} color={fallbackColor} />
      )}
      {showEditHint && (
        <View style={[styles.editBadge, { backgroundColor: fallbackColor }]}>
          <MaterialCommunityIcons name="camera" size={10} color="#0a0612" />
        </View>
      )}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
        {inner}
      </TouchableOpacity>
    );
  }
  return inner;
};

const styles = StyleSheet.create({
  wrap: {
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#0a0612',
  },
});

export default CrewLogo;
