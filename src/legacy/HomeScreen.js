import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, StyleSheet, Dimensions, StatusBar, Text, TouchableOpacity, Animated, useWindowDimensions, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import ForYouFeed from '../components/ForYouFeed';
import { useVideoStore } from '../store/useVideoStore';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../hooks/useTheme';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import CommandCenter from '../components/CommandCenter';
import NeuralMenuIcon from '../components/NeuralMenuIcon';
import { useQuantumSync } from '../updates/useQuantumSync';
import { LinearGradient } from 'expo-linear-gradient';
import { SOFTWARE_VERSION } from '../config/softwareVersion';

const HomeScreen = ({ navigation }) => {
  const { colors } = useTheme();
  const { videos, discoverVideos, fetchVideos, fetchDiscoverVideos, loading, setGlobalPause } = useVideoStore();
  const { user, signOut } = useAuthStore();
  const [feedType, setFeedType] = useState('foryou');
  const [menuVisible, setMenuVisible] = useState(false);
  const insets = useSafeAreaInsets();
  const { profile } = useAuthStore();
  const { updateAvailable, latestUpdate } = useQuantumSync(profile);

  // Kinetic Audio Management: Kill audio when navigating away
  useFocusEffect(
    useCallback(() => {
      // Screen focused
      setGlobalPause(false);
      return () => {
        // Screen blurred
        setGlobalPause(true);
      };
    }, [setGlobalPause])
  );

  const tabIndicatorAnim = useRef(new Animated.Value(2)).current;
  const feedScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (feedType === 'discovery') {
      fetchDiscoverVideos();
    } else if (feedType !== 'live') {
      fetchVideos(feedType, user?.id);
    }
  }, [feedType]);

  const handleFeedTypeChange = (type) => {
    if (type === feedType) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setFeedType(type);

    Animated.sequence([
      Animated.timing(feedScale, { toValue: 0.95, duration: 150, useNativeDriver: true }),
      Animated.spring(feedScale, { toValue: 1, friction: 8, tension: 60, useNativeDriver: true }),
    ]).start();

    Animated.spring(tabIndicatorAnim, {
      toValue: type === 'live' ? 0 : type === 'following' ? 1 : type === 'foryou' ? 2 : 3,
      useNativeDriver: true,
      friction: 8,
      tension: 60
    }).start();
  };

  const indicatorTranslateX = tabIndicatorAnim.interpolate({
    inputRange: [0, 1, 2, 3],
    outputRange: [-110, -35, 35, 110],
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar hidden={true} />

      <View style={styles.topNavWrapper}>
        <BlurView intensity={20} tint="dark" style={[styles.topNav, { paddingTop: insets.top + Spacing.md }]}>
          <TouchableOpacity 
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setMenuVisible(true);
            }}
            style={styles.menuBtn}
          >
            <NeuralMenuIcon size={24} color="#fff" />
          </TouchableOpacity>

          <View style={styles.tabContainer}>
            <TouchableOpacity onPress={() => handleFeedTypeChange('live')}>
              <Text style={[
                styles.navText,
                feedType === 'live' ? { color: '#FF3399' } : styles.navTextInactive
              ]}>
                Live
              </Text>
            </TouchableOpacity>

            <View style={styles.navSeparator} />

            <TouchableOpacity onPress={() => handleFeedTypeChange('following')}>
              <Text style={[
                styles.navText,
                feedType === 'following' ? { color: colors.textPrimary } : styles.navTextInactive
              ]}>
                Following
              </Text>
            </TouchableOpacity>

            <View style={styles.navSeparator} />

            <TouchableOpacity onPress={() => handleFeedTypeChange('foryou')}>
              <Text style={[
                styles.navText,
                feedType === 'foryou' ? { color: '#fff' } : styles.navTextInactive
              ]}>
                For You
              </Text>
            </TouchableOpacity>

            <View style={styles.navSeparator} />

            <TouchableOpacity onPress={() => handleFeedTypeChange('discovery')}>
              <Text style={[
                styles.navText,
                feedType === 'discovery' ? { color: '#00CCFF' } : styles.navTextInactive
              ]}>
                EXPLORE
              </Text>
            </TouchableOpacity>

            <Animated.View
              style={[
                styles.tabIndicator,
                { 
                  transform: [{ translateX: indicatorTranslateX }],
                  backgroundColor: feedType === 'live' ? '#FF3399' : feedType === 'discovery' ? '#00CCFF' : '#fff'
                }
              ]}
            />
          </View>
        </BlurView>

        {updateAvailable && (
          <TouchableOpacity 
            onPress={() => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              navigation.navigate('SoftwareUpdate');
            }}
            style={styles.updateBanner}
          >
            <BlurView intensity={30} tint="light" style={styles.bannerBlur}>
              <LinearGradient
                colors={['rgba(0, 204, 255, 0.4)', 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
              <MaterialCommunityIcons name="creation" size={16} color="#00CCFF" />
              <Text style={styles.updateText}>
                {SOFTWARE_VERSION.codename.toUpperCase()} AVAILABLE: <Text style={{ fontWeight: '900' }}>v{latestUpdate?.version}</Text>
              </Text>
              <Ionicons name="chevron-forward" size={14} color="#fff" />
            </BlurView>
          </TouchableOpacity>
        )}
      </View>

      <Animated.View style={{ flex: 1, transform: [{ scale: feedScale }] }}>
        <ForYouFeed
          videos={feedType === 'live' ? [] : feedType === 'discovery' ? discoverVideos : videos}
          loading={loading}
          navigation={navigation}
          source={feedType === 'live' ? 'feed_live' : feedType === 'foryou' ? 'feed_for_you' : feedType === 'following' ? 'feed_following' : 'feed_discovery'}
          emptyTitle={feedType === 'live' ? "No active broadcasts" : "Feed is empty"}
          emptySubtitle={feedType === 'live' ? "Start a live dimension to broadcast to the grid! 📡" : "Be the first to post a vibe! 🍀"}
          onRefresh={() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            if (feedType === 'discovery') {
              fetchDiscoverVideos();
            } else {
              fetchVideos(feedType, user?.id);
            }
          }}
          onEndReached={() => {
            if (!loading && feedType !== 'live') {
              if (feedType === 'discovery') {
                fetchDiscoverVideos();
              } else {
                fetchVideos(feedType, user?.id);
              }
            }
          }}
        />
      </Animated.View>

      <CommandCenter 
        visible={menuVisible} 
        onClose={() => setMenuVisible(false)} 
        navigation={navigation}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  topNavWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  topNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing?.md ?? 16,
    paddingBottom: Spacing?.md ?? 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  tabContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 10,
    paddingHorizontal: 5,
    flex: 1,
  },
  menuBtn: {
    padding: 10,
    position: 'absolute',
    left: 10,
    top: Platform.OS === 'ios' ? 0 : 5,
    zIndex: 20,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: -2,
    width: 30,
    height: 3,
    backgroundColor: '#00CCFF',
    borderRadius: 1.5,
    shadowColor: '#00CCFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 8,
  },
  navText: {
    fontSize: 14,
    fontWeight: '900',
    marginHorizontal: 8,
    letterSpacing: 0.5,
  },
  navTextActive: {
    color: '#fff',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10,
  },
  navTextInactive: {
    color: 'rgba(255, 255, 255, 0.6)',
  },
  navSeparator: {
    width: 1,
    height: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    marginHorizontal: Spacing?.xs ?? 8,
  },
  updateBanner: {
    marginHorizontal: 15,
    marginTop: 10,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.2)',
  },
  bannerBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    gap: 10,
  },
  updateText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    flex: 1,
  }
});

export default HomeScreen;
