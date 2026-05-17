import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const PARTICLE_COUNT = 12;

const GiftParticleBloom = ({ x, y, color = '#FFD700', onComplete }) => {
  const particles = useRef([...Array(PARTICLE_COUNT)].map(() => ({
    anim: new Animated.Value(0),
    angle: Math.random() * Math.PI * 2,
    dist: 50 + Math.random() * 100,
    size: 4 + Math.random() * 10,
    rot: Math.random() * 360
  }))).current;

  useEffect(() => {
    const animations = particles.map(p => 
      Animated.timing(p.anim, {
        toValue: 1,
        duration: 800 + Math.random() * 400,
        useNativeDriver: true
      })
    );

    Animated.parallel(animations).start(onComplete);
  }, []);

  return (
    <View style={[styles.container, { left: x, top: y }]}>
      {particles.map((p, i) => {
        const translateX = p.anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, Math.cos(p.angle) * p.dist]
        });
        const translateY = p.anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, Math.sin(p.angle) * p.dist]
        });
        const opacity = p.anim.interpolate({
          inputRange: [0, 0.2, 0.8, 1],
          outputRange: [0, 1, 1, 0]
        });
        const scale = p.anim.interpolate({
          inputRange: [0, 0.2, 1],
          outputRange: [0, 1.2, 0.5]
        });

        return (
          <Animated.View
            key={i}
            style={[
              styles.particle,
              {
                width: p.size,
                height: p.size,
                backgroundColor: color,
                borderRadius: p.size / 2,
                opacity,
                transform: [
                  { translateX },
                  { translateY },
                  { scale },
                  { rotate: `${p.rot}deg` }
                ],
                shadowColor: color,
                shadowRadius: 5,
                shadowOpacity: 0.8,
              }
            ]}
          >
            <MaterialCommunityIcons name="star" size={p.size} color="#fff" />
          </Animated.View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    width: 1,
    height: 1,
    zIndex: 3000,
  },
  particle: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  }
});

export default GiftParticleBloom;
