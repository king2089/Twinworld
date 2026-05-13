import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, TouchableOpacity, Image, Dimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');

const GlobalPulseBanner = ({ notification, onDismiss, onAction }) => {
  const insets = useSafeAreaInsets();
  const slideAnim = useRef(new Animated.Value(-200)).current;

  useEffect(() => {
    if (notification) {
      Animated.spring(slideAnim, {
        toValue: insets.top + 10,
        useNativeDriver: true,
        friction: 8,
        tension: 40
      }).start();

      const timer = setTimeout(() => {
        dismiss();
      }, 5000);

      return () => clearTimeout(timer);
    }
  }, [notification]);

  const dismiss = () => {
    Animated.timing(slideAnim, {
      toValue: -200,
      duration: 300,
      useNativeDriver: true
    }).start(() => onDismiss());
  };

  if (!notification) return null;

  return (
    <Animated.View style={[styles.container, { transform: [{ translateY: slideAnim }] }]}>
      <TouchableOpacity 
        activeOpacity={0.9} 
        onPress={() => { dismiss(); onAction(notification); }}
        style={styles.touchable}
      >
        <BlurView intensity={80} tint="dark" style={styles.blur}>
          <LinearGradient
            colors={['rgba(0,204,255,0.1)', 'rgba(255,51,153,0.1)']}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.content}>
            <View style={styles.left}>
              <Image source={{ uri: notification.senderAvatar }} style={styles.avatar} />
              <View style={styles.info}>
                <Text style={styles.title}>{notification.senderName}</Text>
                <Text style={styles.message} numberOfLines={1}>{notification.content}</Text>
              </View>
            </View>
            <View style={styles.right}>
              <Ionicons name="flash" size={18} color="#00CCFF" />
            </View>
          </View>
        </BlurView>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 15,
    right: 15,
    zIndex: 10000,
  },
  touchable: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  blur: {
    padding: 12,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#00CCFF',
  },
  info: {
    marginLeft: 12,
    flex: 1,
  },
  title: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  message: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    marginTop: 2,
  },
  right: {
    marginLeft: 10,
  }
});

export default GlobalPulseBanner;
