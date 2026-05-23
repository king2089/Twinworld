import React from 'react';
import { View, Text, TouchableOpacity, Image } from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeIn } from 'react-native-reanimated';
import { HUB_CATEGORIES } from './commandCenterConfig';
import { commandCenterStyles as styles } from './commandCenterStyles';

const HubTab = ({
  authProfile,
  vibe,
  coins,
  earnings,
  showCoinsHub,
  isEcoMode,
  pinnedTools,
  menuItems,
  containerWidth,
  onItemPress,
  onLongPress,
  checkIsItemLocked,
}) => {
  const columnCount = containerWidth > 800 ? 4 : containerWidth > 500 ? 3 : 2;
  const itemWidth = (containerWidth - 70 - (columnCount - 1) * 15) / columnCount;

  const renderGridItem = (item) => {
    const isLocked = checkIsItemLocked(item);
    return (
      <TouchableOpacity
        key={item.id}
        style={[styles.gridItem, { width: itemWidth }]}
        onLongPress={() => onLongPress(item)}
        onPress={() => onItemPress(item)}
        activeOpacity={0.7}
      >
        <BlurView
          intensity={isEcoMode ? 0 : 15}
          tint="light"
          style={[styles.gridBlur, { borderColor: isLocked ? 'rgba(255,255,255,0.05)' : item.color + '33' }]}
        >
          <View style={[styles.iconContainer, { backgroundColor: isLocked ? 'rgba(255,255,255,0.02)' : item.color + '15' }]}>
            <MaterialCommunityIcons
              name={item.icon}
              size={28}
              color={isLocked ? 'rgba(255,255,255,0.2)' : item.color}
            />
            {isLocked && (
              <View style={styles.gridLockBadge}>
                <Ionicons name="lock-closed" size={10} color="#fff" />
              </View>
            )}
          </View>
          <Text style={[styles.itemLabel, isLocked && { color: 'rgba(255,255,255,0.2)' }]}>{item.label}</Text>
        </BlurView>
      </TouchableOpacity>
    );
  };

  return (
    <Animated.View entering={FadeIn}>
      <View style={styles.hudContainer}>
        <BlurView intensity={isEcoMode ? 0 : 20} tint="light" style={styles.hudBlur}>
          <View style={styles.hudHeaderRow}>
            <View style={styles.hudProfileLeft}>
              <Image
                source={{ uri: authProfile?.avatar_url || 'https://via.placeholder.com/150' }}
                style={styles.hudAvatar}
              />
              <View style={styles.hudProfileText}>
                <Text style={styles.hudUsername}>{authProfile?.username?.toUpperCase() || 'NEURAL_NODE'}</Text>
                <Text style={styles.hudBio}>{authProfile?.bio || 'MANIFESTING TWIN WORLD...'}</Text>
              </View>
            </View>
            <MaterialCommunityIcons name="shield-check" size={24} color={vibe.primary} />
          </View>

          <View style={styles.hudStatsGrid}>
            <View style={styles.hudStatBox}>
              <Text style={styles.hudStatLabel}>FOLLOWERS</Text>
              <Text style={styles.hudStatValue}>{(authProfile?.follower_count || 0).toLocaleString()}</Text>
            </View>
            {showCoinsHub && (
              <View style={[styles.hudStatBox, styles.hudStatDivider]}>
                <Text style={styles.hudStatLabel}>TWIN COINS</Text>
                <Text style={[styles.hudStatValue, { color: '#FF3399' }]}>{coins.toLocaleString()}</Text>
              </View>
            )}
            <View style={styles.hudStatBox}>
              <Text style={styles.hudStatLabel}>EARNINGS</Text>
              <Text style={[styles.hudStatValue, { color: '#10B981' }]}>${earnings.toFixed(2)}</Text>
            </View>
          </View>
        </BlurView>
      </View>

      {pinnedTools.length > 0 && (
        <View style={styles.pinnedSection}>
          <Text style={styles.sectionTitle}>QUICK ACCESS</Text>
          <View style={styles.pinnedRow}>
            {pinnedTools.map((pinId) => {
              const item = menuItems.find((m) => m.id === pinId);
              if (!item) return null;
              return (
                <TouchableOpacity
                  key={`pin-${item.id}`}
                  activeOpacity={0.8}
                  onLongPress={() => onLongPress(item)}
                  onPress={() => onItemPress(item)}
                  style={styles.pinnedCard}
                >
                  <BlurView
                    intensity={isEcoMode ? 0 : 25}
                    tint="light"
                    style={[styles.pinnedBlur, { borderColor: item.color + '44' }]}
                  >
                    <MaterialCommunityIcons name={item.icon} size={28} color={item.color} style={{ marginBottom: 8 }} />
                    <Text style={styles.pinnedLabel}>{item.label}</Text>
                  </BlurView>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {HUB_CATEGORIES.map((category) => {
        const items = menuItems.filter(
          (m) => m.category === category.id && !pinnedTools.includes(m.id),
        );
        if (!items.length) return null;
        return (
          <View key={category.id} style={styles.hubCategoryBlock}>
            <View style={styles.hubCategoryHeader}>
              <View style={[styles.hubCategoryDot, { backgroundColor: category.accent }]} />
              <Text style={[styles.hubCategoryTitle, { color: category.accent }]}>{category.title}</Text>
            </View>
            <View style={styles.grid}>{items.map(renderGridItem)}</View>
          </View>
        );
      })}
    </Animated.View>
  );
};

export default HubTab;
