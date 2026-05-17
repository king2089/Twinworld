import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const ProfileSkeleton = () => {
  const { width, height } = useWindowDimensions();
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(shimmerAnim, {
        toValue: 1,
        duration: 1500,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  const translateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-width, width],
  });

  const ShimmerBlock = ({ style }) => (
    <View style={[styles.skeletonBase, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX }] }]}>
        <LinearGradient
          colors={['transparent', 'rgba(255,255,255,0.05)', 'transparent']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      {/* Parallax Background Skeleton */}
      <View style={{ height: height * 0.3, width: '100%', backgroundColor: 'rgba(255,255,255,0.02)' }} />

      {/* Identity Card Skeleton */}
      <View style={styles.cardContainer}>
        <View style={styles.card}>
          <View style={styles.identityRow}>
            <ShimmerBlock style={styles.avatar} />
            <View style={styles.nameBlock}>
              <ShimmerBlock style={styles.name} />
              <ShimmerBlock style={styles.username} />
            </View>
          </View>
          
          <ShimmerBlock style={styles.statsRow} />
          <ShimmerBlock style={styles.bio} />
          <ShimmerBlock style={styles.bioSmall} />
          
          <View style={styles.actionsRow}>
            <ShimmerBlock style={styles.primaryAction} />
            <ShimmerBlock style={styles.secondaryAction} />
            <ShimmerBlock style={styles.secondaryAction} />
          </View>
        </View>
      </View>

      {/* Tabs Skeleton */}
      <View style={styles.tabsRow}>
        {[1, 2, 3, 4].map(i => (
          <ShimmerBlock key={i} style={styles.tabPill} />
        ))}
      </View>

      {/* Grid Skeleton */}
      <View style={styles.grid}>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <ShimmerBlock key={i} style={[styles.gridItem, { width: width / 3, height: (width / 3) * 1.3 }]} />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  cardContainer: {
    marginTop: -60,
    paddingHorizontal: 15,
  },
  card: {
    padding: 20,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  nameBlock: {
    marginLeft: 20,
    flex: 1,
  },
  name: {
    width: '70%',
    height: 24,
    borderRadius: 12,
    marginBottom: 8,
  },
  username: {
    width: '40%',
    height: 14,
    borderRadius: 7,
  },
  statsRow: {
    width: '100%',
    height: 60,
    borderRadius: 20,
    marginBottom: 20,
  },
  bio: {
    width: '100%',
    height: 14,
    borderRadius: 7,
    marginBottom: 8,
  },
  bioSmall: {
    width: '60%',
    height: 14,
    borderRadius: 7,
    marginBottom: 20,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryAction: {
    flex: 1,
    height: 50,
    borderRadius: 16,
  },
  secondaryAction: {
    width: 50,
    height: 50,
    borderRadius: 16,
  },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 15,
    marginVertical: 20,
    gap: 10,
  },
  tabPill: {
    width: 80,
    height: 36,
    borderRadius: 18,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 1,
  },
  gridItem: {
    borderWidth: 0.5,
    borderColor: '#000',
  },
  skeletonBase: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden',
  },
});

export default ProfileSkeleton;
