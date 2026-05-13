import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const ProfileSkeleton = () => {
  const { width } = useWindowDimensions();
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
      {/* Header Skeleton */}
      <View style={styles.header}>
        <ShimmerBlock style={styles.avatar} />
        <ShimmerBlock style={styles.name} />
        <ShimmerBlock style={styles.username} />
      </View>

      {/* Stats Skeleton */}
      <View style={styles.statsContainer}>
        <ShimmerBlock style={styles.statsCard} />
      </View>

      {/* Grid Skeleton */}
      <View style={styles.grid}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
          <ShimmerBlock key={i} style={[styles.gridItem, { width: width / 3, height: (width / 3) * 1.3 }]} />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 80,
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    marginBottom: 15,
  },
  name: {
    width: 150,
    height: 20,
    borderRadius: 10,
    marginBottom: 8,
  },
  username: {
    width: 100,
    height: 14,
    borderRadius: 7,
  },
  statsContainer: {
    paddingHorizontal: 15,
    marginBottom: 30,
  },
  statsCard: {
    width: '100%',
    height: 60,
    borderRadius: 22,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridItem: {
    borderWidth: 0.5,
    borderColor: '#000',
  },
  skeletonBase: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    overflow: 'hidden',
  },
});

export default ProfileSkeleton;
