import React, { useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Animated, 
  Platform, 
  Dimensions 
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useVideoStore } from '../store/useVideoStore';
import i18n from '../i18n';

const { width } = Dimensions.get('window');

const NotchUploadPill = () => {
  const insets = useSafeAreaInsets();
  const { isUploading, uploadProgress } = useVideoStore();

  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const translateYAnim = useRef(new Animated.Value(-50)).current;

  useEffect(() => {
    if (isUploading) {
      Animated.parallel([
        Animated.spring(scaleAnim, { 
          toValue: 1, 
          useNativeDriver: true, 
          tension: 100, 
          friction: 12 
        }),
        Animated.timing(opacityAnim, { 
          toValue: 1, 
          duration: 300, 
          useNativeDriver: true 
        }),
        Animated.spring(translateYAnim, { 
          toValue: 0, 
          useNativeDriver: true, 
          tension: 100, 
          friction: 12 
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.spring(scaleAnim, { 
          toValue: 0.8, 
          useNativeDriver: true, 
          tension: 100, 
          friction: 12 
        }),
        Animated.timing(opacityAnim, { 
          toValue: 0, 
          duration: 250, 
          useNativeDriver: true 
        }),
        Animated.spring(translateYAnim, { 
          toValue: -50, 
          useNativeDriver: true, 
          tension: 100, 
          friction: 12 
        }),
      ]).start();
    }
  }, [isUploading]);

  if (!isUploading && opacityAnim._value === 0) {
    return null;
  }

  const isComplete = uploadProgress >= 100;
  const glowColor = isComplete ? '#00FF66' : '#00CCFF';

  return (
    <Animated.View 
      style={[
        styles.container, 
        { 
          top: insets.top > 0 ? insets.top - 2 : 12,
          opacity: opacityAnim,
          transform: [
            { scale: scaleAnim },
            { translateY: translateYAnim }
          ]
        }
      ]}
    >
      <View style={[styles.pill, { borderColor: `${glowColor}66` }]}>
        <View style={styles.content}>
          {isComplete ? (
            <Ionicons name="checkmark-circle" size={18} color="#00FF66" style={styles.icon} />
          ) : (
            <Animated.View style={styles.spinningIcon}>
              <Ionicons name="cloud-upload" size={18} color="#00CCFF" />
            </Animated.View>
          )}
          
          <Text style={styles.text}>
            {isComplete 
              ? `${i18n.t('manifested') || 'Manifested'}! 🍀` 
              : `${i18n.t('manifesting') || 'Manifesting'}... ${Math.round(uploadProgress)}%`
            }
          </Text>
        </View>

        {/* Dynamic Glow Line Progress Bar */}
        <View style={styles.progressBarBg}>
          <Animated.View 
            style={[
              styles.progressBarFill, 
              { 
                width: `${uploadProgress}%`,
                backgroundColor: glowColor,
                shadowColor: glowColor,
              }
            ]} 
          />
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 999999,
    width: width * 0.65,
    maxWidth: 260,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.35,
        shadowRadius: 10,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  pill: {
    backgroundColor: '#000000',
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  icon: {
    marginRight: 8,
  },
  spinningIcon: {
    marginRight: 8,
  },
  text: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  progressBarBg: {
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 1.5,
    marginTop: 6,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 1.5,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 4,
  },
});

export default NotchUploadPill;
