import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Dimensions, TouchableWithoutFeedback } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withTiming, 
  interpolate, 
  Extrapolate,
  runOnJS,
  withRepeat,
  withSequence,
  Easing
} from 'react-native-reanimated';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../hooks/useTheme';

const { width, height } = Dimensions.get('window');

const MENU_RADIUS = 100; // Radius where items float

const AuraRadialMenu = ({ 
  items = [], 
  size = 40,
  requiresAuth = false 
}) => {
  const { vibe } = useTheme();
  const color = vibe.primary;

  const isOpen = useSharedValue(0);
  const scanProgress = useSharedValue(0);
  const hoverIndex = useSharedValue(-1);
  const coreRotation = useSharedValue(0);
  const pulseScale = useSharedValue(1);

  const [activeHover, setActiveHover] = useState(-1);

  useEffect(() => {
    // Idle animations for the Core
    coreRotation.value = withRepeat(
      withTiming(360, { duration: 6000, easing: Easing.linear }),
      -1,
      false
    );
    pulseScale.value = withRepeat(
      withSequence(
        withTiming(1.1, { duration: 1500, easing: Easing.ease }),
        withTiming(1, { duration: 1500, easing: Easing.ease })
      ),
      -1,
      true
    );
  }, []);

  const triggerHapticHover = (index) => {
    if (activeHover !== index) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setActiveHover(index);
    }
  };

  const triggerExecute = (index) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    if (items[index] && items[index].onPress) {
      items[index].onPress();
    }
  };

  const gesture = Gesture.Pan()
    .manualActivation(true)
    .onTouchesDown((evt, state) => {
      // Activate immediately
      state.activate();
      
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (requiresAuth) {
        // Biometric scan animation
        scanProgress.value = withSequence(
          withTiming(1, { duration: 600, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 200 })
        );
        setTimeout(() => {
          isOpen.value = withSpring(1, { damping: 15 });
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        }, 800);
      } else {
        isOpen.value = withSpring(1, { damping: 15 });
      }
    })
    .onTouchesMove((evt) => {
      if (isOpen.value === 0 || items.length === 0) return;
      
      const touch = evt.allTouches[0];
      // Touch coordinates relative to the center of the component
      // We assume the pan handler covers the screen, so we need to track delta from start, 
      // but actually onTouchesMove provides absolute X/Y. Wait, let's just use translationX/Y from Pan handler.
    })
    .onUpdate((evt) => {
      if (isOpen.value === 0 || items.length === 0) return;

      const dx = evt.translationX;
      const dy = evt.translationY;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance > 30) {
        // Calculate angle (-PI to PI)
        let angle = Math.atan2(dy, dx);
        // Normalize angle to 0 - 2PI, starting from top (which is -PI/2 in atan2)
        // Wait, standard atan2: right is 0, bottom is PI/2, left is PI, top is -PI/2.
        
        // We will position items starting from top (-PI/2) and spreading evenly.
        // Let's just find the closest item based on angle.
        
        let minDiff = Infinity;
        let closestIndex = -1;

        items.forEach((item, index) => {
          const itemAngle = -Math.PI/2 + (index * ((Math.PI * 2) / items.length));
          // Normalize both angles to 0..2PI for comparison
          let normTouch = (angle + 2 * Math.PI) % (2 * Math.PI);
          let normItem = (itemAngle + 2 * Math.PI) % (2 * Math.PI);
          
          let diff = Math.abs(normTouch - normItem);
          if (diff > Math.PI) diff = 2 * Math.PI - diff; // wrap around distance

          if (diff < minDiff) {
            minDiff = diff;
            closestIndex = index;
          }
        });

        if (hoverIndex.value !== closestIndex) {
          hoverIndex.value = closestIndex;
          runOnJS(triggerHapticHover)(closestIndex);
        }
      } else {
        if (hoverIndex.value !== -1) {
          hoverIndex.value = -1;
          runOnJS(setActiveHover)(-1);
        }
      }
    })
    .onEnd(() => {
      if (hoverIndex.value !== -1 && isOpen.value > 0.5) {
        runOnJS(triggerExecute)(hoverIndex.value);
      } else if (isOpen.value > 0) {
        runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Light);
      }
      hoverIndex.value = -1;
      isOpen.value = withSpring(0, { damping: 20 });
      runOnJS(setActiveHover)(-1);
    })
    .onTouchesUp(() => {
      // Catch any abrupt lifts
      if (isOpen.value > 0) {
        if (hoverIndex.value !== -1) {
          runOnJS(triggerExecute)(hoverIndex.value);
        }
        hoverIndex.value = -1;
        isOpen.value = withSpring(0, { damping: 20 });
        runOnJS(setActiveHover)(-1);
      }
    });

  const coreStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { rotate: `${coreRotation.value}deg` },
        { scale: pulseScale.value }
      ]
    };
  });

  const scanStyle = useAnimatedStyle(() => {
    return {
      opacity: scanProgress.value > 0 ? 1 : 0,
      transform: [
        { translateY: interpolate(scanProgress.value, [0, 1], [-size/2, size/2]) }
      ]
    };
  });

  const overlayStyle = useAnimatedStyle(() => {
    return {
      opacity: interpolate(isOpen.value, [0, 0.5, 1], [0, 0.5, 1], Extrapolate.CLAMP),
      transform: [
        { scale: isOpen.value > 0 ? 1 : 0 } // Hide when closed to prevent capturing touches
      ]
    };
  });

  return (
    <View style={styles.container}>
      <GestureDetector gesture={gesture}>
        <View style={[styles.touchTarget, { width: size, height: size }]}>
          {/* The Neural Core */}
          <Animated.View style={[styles.coreWrapper, { width: size, height: size }, coreStyle]}>
            <LinearGradient
              colors={[color, `${color}40`]}
              style={styles.coreRing}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            />
            <View style={[styles.coreDot, { backgroundColor: color, shadowColor: color }]} />
          </Animated.View>
          
          {/* Biometric Scan Laser */}
          <Animated.View style={[styles.scanLaser, { width: size, shadowColor: '#00FFCC' }, scanStyle]} />
        </View>
      </GestureDetector>

      {/* Radial Menu Options Overlay */}
      <Animated.View style={[styles.menuOverlay, overlayStyle]} pointerEvents="none">
        {items.map((item, index) => {
          const angle = -Math.PI/2 + (index * ((Math.PI * 2) / items.length));
          const targetX = Math.cos(angle) * MENU_RADIUS;
          const targetY = Math.sin(angle) * MENU_RADIUS;

          const itemStyle = useAnimatedStyle(() => {
            const isHovered = hoverIndex.value === index;
            const progress = isOpen.value;
            return {
              opacity: interpolate(progress, [0.5, 1], [0, 1], Extrapolate.CLAMP),
              transform: [
                { translateX: interpolate(progress, [0, 1], [0, targetX]) },
                { translateY: interpolate(progress, [0, 1], [0, targetY]) },
                { scale: isHovered ? withSpring(1.3) : interpolate(progress, [0, 1], [0.3, 1]) },
                // 3D Holographic shard effect
                { perspective: 500 },
                { rotateX: interpolate(progress, [0, 1], ['-60deg', '0deg']) },
                { rotateZ: isHovered ? withSpring('0deg') : `${angle + Math.PI/2}rad` }
              ],
              borderColor: isHovered ? color : 'rgba(255,255,255,0.1)',
              backgroundColor: isHovered ? `${color}40` : 'rgba(0,0,0,0.5)',
              zIndex: isHovered ? 10 : 1
            };
          });

          const labelStyle = useAnimatedStyle(() => {
             return {
                opacity: hoverIndex.value === index ? withTiming(1) : withTiming(0),
                transform: [
                  { translateY: hoverIndex.value === index ? withSpring(0) : withSpring(10) }
                ]
             }
          });

          return (
            <Animated.View key={`menu-item-${index}`} style={[styles.menuItem, itemStyle]}>
              <BlurView intensity={30} tint="light" style={styles.itemBlur}>
                <MaterialCommunityIcons name={item.icon || 'star'} size={24} color={item.color || '#fff'} />
              </BlurView>
              
              {/* Floating Label below the item */}
              <Animated.View style={[styles.labelContainer, labelStyle]}>
                <Text style={styles.labelText}>{item.label}</Text>
              </Animated.View>
            </Animated.View>
          );
        })}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  touchTarget: {
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  coreWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  coreRing: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: 'transparent',
    opacity: 0.5,
  },
  coreDot: {
    width: '30%',
    height: '30%',
    borderRadius: 999,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 5,
  },
  scanLaser: {
    position: 'absolute',
    height: 2,
    backgroundColor: '#00FFCC',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
    zIndex: 101,
  },
  menuOverlay: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 0,
    height: 0,
    zIndex: 90,
  },
  menuItem: {
    position: 'absolute',
    width: 50,
    height: 50,
    marginLeft: -25,
    marginTop: -25,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
    overflow: 'visible',
  },
  itemBlur: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  labelContainer: {
    position: 'absolute',
    top: 60,
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    width: 100,
    alignItems: 'center',
  },
  labelText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  }
});

export default AuraRadialMenu;
