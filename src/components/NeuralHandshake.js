import i18n from '../i18n';
import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Text, Animated, useWindowDimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Colors, Typography } from '../utils/theme';

const NeuralHandshake = ({ visible, referrerName, onComplete }) => {
  const { width, height } = useWindowDimensions();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const scanAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.spring(scaleAnim, { toValue: 1, friction: 8, useNativeDriver: true }),
        Animated.loop(
          Animated.sequence([
            Animated.timing(scanAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
            Animated.timing(scanAnim, { toValue: 0, duration: 0, useNativeDriver: true }),
          ])
        ).start()
      ]).start();

      const timer = setTimeout(() => {
        Animated.timing(fadeAnim, { toValue: 0, duration: 500, useNativeDriver: true }).start(() => {
          onComplete?.();
        });
      }, 4000);

      return () => clearTimeout(timer);
    }
  }, [visible]);

  if (!visible) return null;

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      <BlurView intensity={100} tint="dark" style={StyleSheet.absoluteFill}>
        <LinearGradient
          colors={['rgba(0, 204, 255, 0.1)', 'transparent', 'rgba(255, 51, 153, 0.1)']}
          style={StyleSheet.absoluteFill}
        />
        
        <View style={styles.content}>
          <Animated.View style={[styles.iconContainer, { transform: [{ scale: scaleAnim }] }]}>
            <LinearGradient
              colors={['#00CCFF', '#FF3399']}
              style={styles.iconGlow}
            />
            <Ionicons name="infinite" size={60} color="#fff" />
          </Animated.View>

          <Text style={styles.title}>{i18n.t('neural_handshake')}</Text>
          <Text style={styles.subtitle}>
            {referrerName 
              ? `Synchronizing with @${referrerName}'s frequency...`
              : 'Establishing Dimension Protocol...'}
          </Text>

          <View style={styles.statusContainer}>
            <View style={styles.progressBar}>
              <Animated.View 
                style={[
                  styles.progressFill, 
                  { 
                    transform: [{ 
                      translateX: scanAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-width * 0.6, width * 0.6]
                      }) 
                    }] 
                  }
                ]} 
              />
            </View>
            <Text style={styles.statusText}>{i18n.t('verifying_dimension_integrity')}</Text>
          </View>
        </View>
      </BlurView>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  iconContainer: {
    width: 120,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 40,
  },
  iconGlow: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 60,
    opacity: 0.3,
    transform: [{ scale: 1.5 }],
  },
  title: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 8,
    marginBottom: 12,
    textAlign: 'center',
  },
  subtitle: {
    color: '#00CCFF',
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 2,
    textAlign: 'center',
    marginBottom: 60,
    textTransform: 'uppercase',
  },
  statusContainer: {
    width: '100%',
    alignItems: 'center',
  },
  progressBar: {
    width: '100%',
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressFill: {
    width: '100%',
    height: '100%',
    backgroundColor: '#00CCFF',
    shadowColor: '#00CCFF',
    shadowBlur: 10,
    shadowOpacity: 1,
  },
  statusText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 3,
  },
});

export default NeuralHandshake;
