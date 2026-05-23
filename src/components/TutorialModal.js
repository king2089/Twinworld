import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  useWindowDimensions,
  Pressable,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import TutorialSlide from './TutorialSlide';

const TutorialModal = ({ visible, tutorial, onClose }) => {
  const { height } = useWindowDimensions();
  const sheetHeight = Math.min(height * 0.88, 720);
  const translateY = useSharedValue(sheetHeight);

  useEffect(() => {
    if (visible) {
      translateY.value = withSpring(0, { damping: 22, stiffness: 200 });
    } else {
      translateY.value = sheetHeight;
    }
  }, [visible, sheetHeight, translateY]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const dismiss = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    translateY.value = withSpring(sheetHeight, { damping: 24, stiffness: 220 }, (finished) => {
      if (finished) runOnJS(onClose)();
    });
  };

  if (!tutorial) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={dismiss}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} />
        <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />

        <Animated.View
          style={[
            styles.sheet,
            { height: sheetHeight, borderColor: tutorial.borderColor },
            sheetStyle,
          ]}
        >
          <View style={[styles.handle, { backgroundColor: tutorial.borderColor }]} />
          <LinearGradient
            colors={tutorial.colors}
            style={styles.sheetGradient}
          >
            <TutorialSlide tutorial={tutorial} />
            <TouchableOpacity
              style={[styles.ackBtn, { borderColor: tutorial.borderColor }]}
              onPress={dismiss}
              activeOpacity={0.85}
            >
              <Text style={[styles.ackText, { color: tutorial.iconColor }]}>ACKNOWLEDGE</Text>
            </TouchableOpacity>
          </LinearGradient>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    borderWidth: 2,
    borderBottomWidth: 0,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginTop: 10,
    marginBottom: 4,
    opacity: 0.8,
  },
  sheetGradient: {
    flex: 1,
    backgroundColor: 'rgba(5,8,18,0.95)',
  },
  ackBtn: {
    marginHorizontal: 28,
    marginBottom: 28,
    paddingVertical: 14,
    borderRadius: 25,
    borderWidth: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
  },
  ackText: { fontWeight: '900', fontSize: 14, letterSpacing: 2 },
});

export default TutorialModal;
