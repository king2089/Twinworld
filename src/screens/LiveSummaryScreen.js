import i18n from '../i18n';
import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Easing, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

const { width, height } = Dimensions.get('window');

export default function LiveSummaryScreen({ route, navigation }) {
  const { duration = 0, viewerCount = 0, coinsEarned = 0, newFollowers = 0 } = route.params || {};

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 6,
        tension: 40,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 5,
        tension: 50,
        useNativeDriver: true,
      })
    ]).start();
  }, []);

  const formatDuration = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s}s`;
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#0a0a0a', '#1a0b2e', '#000000']}
        style={StyleSheet.absoluteFill}
      />
      
      <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }, { scale: scaleAnim }] }]}>
        <MaterialCommunityIcons name="broadcast" size={64} color="#FF3366" style={{ marginBottom: 20 }} />
        <Text style={styles.title}>{i18n.t('live_ended')}</Text>
        <Text style={styles.subtitle}>{i18n.t('your_neural_link_has_been_safely_disconn')}</Text>

        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <Ionicons name="people" size={28} color="#00CCFF" />
            <Text style={styles.statValue}>{viewerCount}</Text>
            <Text style={styles.statLabel}>{i18n.t('total_viewers')}</Text>
          </View>
          <View style={styles.statBox}>
            <Ionicons name="time" size={28} color="#FFD700" />
            <Text style={styles.statValue}>{formatDuration(duration)}</Text>
            <Text style={styles.statLabel}>{i18n.t('duration')}</Text>
          </View>
          <View style={styles.statBox}>
            <MaterialCommunityIcons name="diamond-stone" size={28} color="#FF3399" />
            <Text style={styles.statValue}>{coinsEarned}</Text>
            <Text style={styles.statLabel}>{i18n.t('coins_earned')}</Text>
          </View>
          <View style={styles.statBox}>
            <Ionicons name="person-add" size={28} color="#00FF66" />
            <Text style={styles.statValue}>+{newFollowers}</Text>
            <Text style={styles.statLabel}>{i18n.t('new_followers')}</Text>
          </View>
        </View>

        <TouchableOpacity 
          style={styles.doneBtn}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            navigation.navigate('MainTabs');
          }}
        >
          <LinearGradient
            colors={['#FF3366', '#FF3399']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.gradientBtn}
          >
            <Text style={styles.doneBtnText}>{i18n.t('return_to_matrix')}</Text>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    width: width * 0.9,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 32,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  title: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 8,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 40,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 40,
  },
  statBox: {
    width: '46%',
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  statValue: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '800',
    marginTop: 12,
    marginBottom: 4,
  },
  statLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  doneBtn: {
    width: '100%',
    height: 56,
    borderRadius: 28,
    overflow: 'hidden',
  },
  gradientBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 1,
  }
});
