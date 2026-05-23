import React, { useMemo, useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { COMMAND_CENTER_TABS } from './commandCenterConfig';
import { commandCenterStyles as styles } from './commandCenterStyles';

const CommandCenterTabBar = ({
  activeTab,
  onSelectTab,
  onBackToHub,
  onClose,
  onInfoPress,
  showInfo,
  infoAccentColor,
  isOwner,
  onboarded,
  windowWidth,
}) => {
  const scrollRef = useRef(null);
  const tabs = useMemo(
    () =>
      COMMAND_CENTER_TABS.filter((tab) => {
        if (tab.adminOnly && !isOwner) return false;
        if (tab.hideWhenOnboarded && onboarded) return false;
        return true;
      }),
    [isOwner, onboarded],
  );

  useEffect(() => {
    const idx = tabs.findIndex((t) => t.id === activeTab);
    if (idx >= 0) {
      scrollRef.current?.scrollTo({ x: Math.max(0, idx * 88 - 40), animated: true });
    }
  }, [activeTab, tabs]);

  return (
    <View style={[styles.tabBarContainer, windowWidth > 600 && { paddingTop: 15 }]}>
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

        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.tabBarScroll, activeTab !== 'hub' && { paddingLeft: 4 }]}
          style={styles.tabBarScrollView}
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.tabPill, active && { borderColor: tab.color, backgroundColor: tab.color + '22' }]}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                onPress={() => {
                  Haptics.selectionAsync();
                  onSelectTab(tab.id);
                }}
              >
                <MaterialCommunityIcons
                  name={tab.icon}
                  size={16}
                  color={active ? tab.color : 'rgba(255,255,255,0.45)'}
                />
                <Text style={[styles.tabPillText, active && { color: tab.color }]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.tabBarActions}>
          {showInfo && (
            <TouchableOpacity
              style={[styles.closeBtn, styles.infoBtnGlow, { shadowColor: infoAccentColor }]}
              onPress={onInfoPress}
              hitSlop={{ top: 16, bottom: 16, left: 10, right: 10 }}
            >
              <BlurView intensity={20} tint="light" style={styles.closeBlur}>
                <Ionicons name="information-circle-outline" size={22} color={infoAccentColor} />
              </BlurView>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} hitSlop={{ top: 16, bottom: 16, left: 10, right: 10 }}>
            <BlurView intensity={20} tint="light" style={styles.closeBlur}>
              <Ionicons name="close" size={22} color="#fff" />
            </BlurView>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

export default CommandCenterTabBar;
