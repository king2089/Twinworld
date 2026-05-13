import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Easing } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../hooks/useTheme';

const NeuralMenuIcon = ({ size = 24 }) => {
  const { vibe } = useTheme();
  const rotation = useRef(new Animated.Value(0)).current;
  const color = vibe.primary;
  const dotSize = size / 4;
  const spacing = size / 6;

  useEffect(() => {
    Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 3000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  const rotateY = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const Dot = ({ delay }) => {
    const scale = rotation.interpolate({
      inputRange: [0, 0.5, 1],
      outputRange: [1, 1.2, 1],
      extrapolate: 'clamp',
    });

    return (
      <Animated.View style={[
        styles.dotWrapper,
        { 
          width: dotSize, 
          height: dotSize, 
          marginVertical: spacing / 2,
          transform: [{ rotateY }, { scale }]
        }
      ]}>
        <LinearGradient
          colors={[color, 'rgba(255,255,255,0.3)']}
          style={[styles.dot, { borderRadius: dotSize / 2 }]}
          start={{x: 0, y: 0}}
          end={{x: 1, y: 1}}
        />
        <View style={[styles.glow, { width: dotSize * 2, height: dotSize * 2, borderRadius: dotSize, backgroundColor: color }]} />
      </Animated.View>
    );
  };

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Dot delay={0} />
      <Dot delay={0.2} />
      <Dot delay={0.4} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  dotWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  dot: {
    width: '100%',
    height: '100%',
    zIndex: 2,
  },
  glow: {
    position: 'absolute',
    opacity: 0.2,
    zIndex: 1,
  },
});

export default NeuralMenuIcon;
