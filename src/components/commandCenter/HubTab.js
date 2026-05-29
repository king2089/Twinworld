import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, Image } from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeIn } from 'react-native-reanimated';
import { HUB_CATEGORIES, HUB_ITEMS } from './commandCenterConfig';
import { commandCenterStyles as styles } from './commandCenterStyles';

const GLOW_PIN = {
  id: 'glow',
  label: 'GLOW',
  icon: 'weather-night-partly-cloudy',
  color: '#00FFCC',
  isGlow: true,
};

function resolvePinnedItem(id, menuItems) {
  if (id === 'glow') return GLOW_PIN;
  return menuItems.find((m) => m.id === id) || HUB_ITEMS.find((h) => h.id === id) || null;
}

const HubTab = ({
  authProfile,
  vibe,
  coins,
  earnings,
  showCoinsHub,
  isEcoMode,
  menuItems,
  pinnedTools = [],
  containerWidth,
  onItemPress,
  onLongPress,
  onOpenGlowTab,
  checkIsItemLocked,
}) => {
  const columnCount = containerWidth > 800 ? 4 : containerWidth > 500 ? 3 : 2;
  const itemWidth = (containerWidth - 70 - (columnCount - 1) * 15) / columnCount;

  const pinnedItems = useMemo(
    () => pinnedTools.map((id) => resolvePinnedItem(id, menuItems)).filter(Boolean),
    [pinnedTools, menuItems],
  );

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

  const renderPinnedCard = (item) => {
    const isLocked = item.isGlow ? false : checkIsItemLocked(item);
    return (
      <TouchableOpacity
        key={item.id}
        style={styles.pinnedCard}
        onLongPress={() => onLongPress(item)}
        onPress={() => {
          if (item.isGlow) {
            onOpenGlowTab?.();
            return;
          }
          onItemPress(item);
        }}
        activeOpacity={0.8}
      >
        <BlurView
          intensity={isEcoMode ? 0 : 18}
          tint="light"
          style={[styles.pinnedBlur, { borderColor: isLocked ? 'rgba(255,255,255,0.06)' : `${item.color}44` }]}
        >
          <MaterialCommunityIcons
            name={item.icon}
            size={26}
            color={isLocked ? 'rgba(255,255,255,0.25)' : item.color}
          />
          <Text style={[styles.pinnedLabel, isLocked && { opacity: 0.35 }]} numberOfLines={2}>
            {item.label}
          </Text>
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

      {pinnedItems.length > 0 ? (
        <View style={styles.pinnedSection}>
          <View style={styles.pinnedSectionHeader}>
            <Text style={styles.pinnedSectionTitle}>QUICK ACCESS</Text>
            <Text style={styles.pinnedSectionHint}>Tap · long-press to unpin</Text>
          </View>
          <View style={styles.pinnedRow}>{pinnedItems.map(renderPinnedCard)}</View>
        </View>
      ) : null}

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
