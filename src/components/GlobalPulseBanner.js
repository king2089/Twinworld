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

  const getTypeConfig = () => {
    switch (notification.type) {
      case 'like': return { color: '#FF3399', icon: 'heart' };
      case 'bookmark': return { color: '#00CCFF', icon: 'bookmark' };
      case 'comment': return { color: '#7B2FFF', icon: 'chatbubble' };
      case 'follow': return { color: '#FFCC00', icon: 'person-add' };
      default: return { color: '#00CCFF', icon: 'flash' };
    }
  };

  const config = getTypeConfig();

  if (!notification) return null;

  return (
    <Animated.View style={[styles.container, { transform: [{ translateY: slideAnim }] }]}>
      <TouchableOpacity 
        activeOpacity={0.9} 
        onPress={() => { dismiss(); onAction(notification); }}
        style={[styles.touchable, { borderColor: config.color + '44' }]}
      >
        <BlurView intensity={90} tint="dark" style={styles.blur}>
          <LinearGradient
            colors={[config.color + '15', 'transparent']}
            style={StyleSheet.absoluteFill}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          />
          <View style={styles.content}>
            <View style={styles.left}>
              <View style={styles.avatarWrapper}>
                <Image source={{ uri: notification.senderAvatar }} style={[styles.avatar, { borderColor: config.color }]} />
                <View style={[styles.miniIcon, { backgroundColor: config.color }]}>
                  <Ionicons name={config.icon} size={8} color="#000" />
                </View>
              </View>
              <View style={styles.info}>
                <Text style={[styles.title, { color: config.color }]}>{notification.senderName?.toUpperCase()}</Text>
                <Text style={styles.message} numberOfLines={1}>{notification.content}</Text>
              </View>
            </View>
            <View style={styles.right}>
              <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.3)" />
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
  avatarWrapper: {
    position: 'relative',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  miniIcon: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 14,
    height: 14,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#000',
  },
  info: {
    marginLeft: 15,
    flex: 1,
  },
  title: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
  },
  message: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  },
  right: {
    marginLeft: 10,
  }
});

export default GlobalPulseBanner;
