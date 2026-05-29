import React, { useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import {
  COMMAND_CENTER_TAB_GROUPS,
  commandCenterTabGroupId,
  getCommandCenterTab,
  getVisibleCommandCenterTabs,
} from './commandCenterConfig';
import { commandCenterStyles as styles } from './commandCenterStyles';

const CommandCenterTabBar = ({
  activeTab,
  onSelectTab,
  onBackToHub,
  onOpenTwinEmojis,
  onClose,
  onInfoPress,
  showInfo,
  infoAccentColor,
  isOwner,
  profile,
  onboarded,
  windowWidth,
  guideActive = false,
  visitedGuideTabs,
  guideTabIds = [],
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isCompact = windowWidth < 600;
  const paddingTop = Math.max(insets.top, 10) + (isCompact ? 6 : 10);

  const tabs = useMemo(
    () => getVisibleCommandCenterTabs({ isOwner, onboarded, profile }),
    [
      isOwner,
      onboarded,
      profile?.is_artist,
      profile?.artist_mode_active,
      profile?.is_creator,
      profile?.creator_mode_active,
      profile?.is_blogger,
      profile?.blogger_mode_active,
    ],
  );

  const activeMeta = useMemo(() => getCommandCenterTab(activeTab), [activeTab]);

  const groupedSections = useMemo(() => {
    const byGroup = new Map();
    tabs.forEach((tab) => {
      const gid = commandCenterTabGroupId(tab);
      if (!byGroup.has(gid)) byGroup.set(gid, []);
      byGroup.get(gid).push(tab);
    });
    return COMMAND_CENTER_TAB_GROUPS.map((g) => ({
      ...g,
      tabs: byGroup.get(g.id) ?? [],
    })).filter((s) => s.tabs.length > 0);
  }, [tabs]);

  const openMenu = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setMenuOpen(true);
  }, []);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
  }, []);

  const pickTab = useCallback(
    (tabId) => {
      Haptics.selectionAsync();
      closeMenu();
      onSelectTab(tabId);
    },
    [closeMenu, onSelectTab],
  );

  const sheetMaxHeight = Math.min(windowHeight * 0.72, 520);
  const useInlineTabMenu = Platform.OS === 'android';

  const tabMenuSheet = (
    <>
      <Pressable style={styles.tabDropdownBackdrop} onPress={closeMenu} />
      <View
        style={[
          styles.tabDropdownSheet,
          {
            maxHeight: sheetMaxHeight,
            paddingBottom: Math.max(insets.bottom, 16),
            marginHorizontal: isCompact ? 0 : 24,
          },
        ]}
      >
        <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
        <LinearGradient
          colors={['rgba(0,204,255,0.12)', 'rgba(123,47,255,0.08)', 'rgba(5,5,15,0.98)']}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.tabDropdownHandle} />
        <Text style={styles.tabDropdownSheetTitle}>Switch section</Text>
        <ScrollView
          showsVerticalScrollIndicator={false}
          bounces={false}
          nestedScrollEnabled
          contentContainerStyle={styles.tabDropdownScroll}
        >
          {groupedSections.map((section) => (
            <View key={section.id} style={styles.tabDropdownSection}>
              <Text style={styles.tabDropdownSectionTitle}>{section.title.toUpperCase()}</Text>
              {section.tabs.map((tab) => {
                const active = activeTab === tab.id;
                const guideStop = guideActive && guideTabIds.includes(tab.id);
                const guideDone = guideStop && visitedGuideTabs?.has(tab.id);
                return (
                  <TouchableOpacity
                    key={tab.id}
                    style={[
                      styles.tabDropdownRow,
                      active && {
                        borderColor: tab.color,
                        backgroundColor: tab.color + '1A',
                      },
                      guideDone && styles.tabDropdownRowGuideDone,
                    ]}
                    onPress={() => pickTab(tab.id)}
                    activeOpacity={0.75}
                  >
                    <MaterialCommunityIcons
                      name={tab.icon}
                      size={20}
                      color={active ? tab.color : 'rgba(255,255,255,0.5)'}
                    />
                    <View style={styles.tabDropdownRowText}>
                      <Text style={[styles.tabDropdownRowLabel, active && { color: tab.color }]}>
                        {tab.label}
                        {guideStop && !guideDone ? ' · visit' : ''}
                      </Text>
                      <Text style={styles.tabDropdownRowStatus} numberOfLines={1}>
                        {tab.status}
                      </Text>
                    </View>
                    {guideDone ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color="#39FF14"
                        style={styles.tabDropdownGuideCheck}
                      />
                    ) : active ? (
                      <Ionicons name="checkmark-circle" size={20} color={tab.color} />
                    ) : (
                      <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.2)" />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </ScrollView>
      </View>
    </>
  );

  return (
    <>
    <View style={[styles.tabBarContainer, { paddingTop }, !isCompact && { paddingTop: 15 }]}>
      <View pointerEvents="none" style={styles.tabBarAura}>
        <LinearGradient
          colors={[
            profile?.vibe_color ? `${profile.vibe_color}33` : 'rgba(0, 245, 255, 0.18)',
            profile?.secondary_vibe_color ? `${profile.secondary_vibe_color}22` : 'rgba(123, 47, 255, 0.10)',
            'rgba(255, 51, 153, 0.08)',
            'transparent',
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.tabBarAuraGrad}
        />
      </View>

      <View style={styles.tabBarTopRow}>
        {activeTab !== 'hub' ? (
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onBackToHub();
            }}
            hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
          >
            <BlurView intensity={20} tint="light" style={styles.closeBlur}>
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </BlurView>
          </TouchableOpacity>
        ) : (
          <View style={styles.tabBarLeadingSpacer} />
        )}

        <TouchableOpacity
          style={[
            styles.tabDropdownTrigger,
            {
              borderColor: activeMeta.color + '55',
              backgroundColor: activeMeta.color + '18',
            },
          ]}
          onPress={openMenu}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`Command section: ${activeMeta.label}`}
          accessibilityHint="Opens section menu"
        >
          <View style={[styles.tabDropdownIconWrap, { backgroundColor: activeMeta.color + '22' }]}>
            <MaterialCommunityIcons name={activeMeta.icon} size={18} color={activeMeta.color} />
          </View>
          <View style={styles.tabDropdownLabelCol}>
            <Text style={styles.tabDropdownEyebrow}>COMMAND CENTER</Text>
            <Text style={[styles.tabDropdownLabel, { color: activeMeta.color }]} numberOfLines={1}>
              {activeMeta.label}
            </Text>
          </View>
          <Ionicons
            name={menuOpen ? 'chevron-up' : 'chevron-down'}
            size={18}
            color="rgba(255,255,255,0.65)"
          />
        </TouchableOpacity>

        <View style={styles.tabBarActions}>
          <TouchableOpacity
            style={[
              styles.tabBarActionBtn,
              activeTab === 'twin_emojis' && {
                backgroundColor: 'rgba(255,75,139,0.2)',
                borderRadius: 10,
              },
            ]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onOpenTwinEmojis?.();
            }}
            hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
            accessibilityLabel="Twin Emojis"
            accessibilityHint="Opens Twin Emojis coming soon feature screen"
          >
            <MaterialCommunityIcons
              name="emoticon-excited-outline"
              size={22}
              color={activeTab === 'twin_emojis' ? '#FF4B8B' : 'rgba(255,255,255,0.85)'}
            />
          </TouchableOpacity>
          {showInfo && (
            <TouchableOpacity
              style={[styles.tabBarActionBtn, styles.tabPillActiveGlow, { shadowColor: infoAccentColor }]}
              onPress={onInfoPress}
              hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
            >
              <Ionicons name="information-circle-outline" size={22} color={infoAccentColor} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.tabBarActionBtn}
            onPress={onClose}
            hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
          >
            <Ionicons name="close" size={22} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

    </View>

    {menuOpen && useInlineTabMenu ? (
      <View style={styles.tabDropdownAndroidHost} pointerEvents="box-none">
        <View style={styles.tabDropdownOverlay}>{tabMenuSheet}</View>
      </View>
    ) : null}

    {menuOpen && !useInlineTabMenu ? (
      <Modal
        visible
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeMenu}
      >
        <View style={styles.tabDropdownOverlay}>{tabMenuSheet}</View>
      </Modal>
    ) : null}
    </>
  );
};

export default CommandCenterTabBar;
