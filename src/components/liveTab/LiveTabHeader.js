import i18n from '../../i18n';
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { BlurView } from 'expo-blur';
import FeedTabSwitcher from '../feed/FeedTabSwitcher';
import NeuralMenuIcon from '../NeuralMenuIcon';
import LiveEyebrow from './LiveEyebrow';
import GlowNotchPill from '../GlowNotchPill';

/**
 * Live tab top chrome: menu + feed tabs.
 * GO LIVE lives in the Live tab empty state + POST tab — not duplicated here.
 */
export default function LiveTabHeader({
  tabs = [],
  activeTab,
  onTabChange,
  onMenu,
  chromeOpacity,
  chromeHeight,
  paddingTop = 0,
  activeFollowingColor = '#fff',
  showGlowNotch = false,
}) {
  const wrapStyle = chromeOpacity && chromeHeight
    ? {
        opacity: chromeOpacity,
        transform: [{ scaleY: chromeHeight }],
      }
    : undefined;

  return (
    <Animated.View style={[styles.wrap, wrapStyle]} pointerEvents="box-none">
      <BlurView intensity={24} tint="dark" style={[styles.blur, !showGlowNotch && paddingTop > 0 && { paddingTop }]}>
        <View style={[styles.row1, showGlowNotch && paddingTop > 0 && { paddingTop }]}>
          <TouchableOpacity onPress={onMenu} style={styles.menuBtn} accessibilityLabel={i18n.t('menu')}>
            <NeuralMenuIcon size={22} color="#fff" />
          </TouchableOpacity>
        </View>

        {showGlowNotch ? (
          <View style={styles.notchRow}>
            <GlowNotchPill />
          </View>
        ) : null}

        {activeTab === 'live' ? <LiveEyebrow /> : null}

        <View style={styles.row2}>
          <FeedTabSwitcher
            tabs={tabs}
            activeTab={activeTab}
            onChange={onTabChange}
            activeFollowingColor={activeFollowingColor}
            hub50
          />
        </View>

      </BlurView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { zIndex: 12 },
  blur: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
    paddingBottom: 8,
  },
  row1: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
    marginBottom: 4,
  },
  menuBtn: { padding: 6 },
  row2: { paddingHorizontal: 8 },
  notchRow: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 32,
    paddingBottom: 6,
  },
});
