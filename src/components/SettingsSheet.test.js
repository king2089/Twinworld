import i18n from '../i18n';
 // import React, { useEffect, useRef } from 'react';
 // import { 
// import { 
//   View, 
//   StyleSheet, 
//   Dimensions, 
//   Text, 
//   TouchableOpacity, 
//   Animated, 
//   ScrollView,
//   Alert,
//   Image,
//   BackHandler,
//   Platform,
//   PanResponder,
//   StatusBar
// } from 'react-native';
 // import { LinearGradient } from 'expo-linear-gradient';
 // import { BlurView } from 'expo-blur';
 // import { Ionicons } from '@expo/vector-icons';
 // import * as Haptics from 'expo-haptics';
 // import { useSafeAreaInsets } from 'react-native-safe-area-context';
 // import { useTheme } from '../hooks/useTheme';
 // import { useCreatorStore } from '../store/useCreatorStore';
 // import { Spacing, Typography, BorderRadius, Colors } from '../utils/theme';

const { height } = Dimensions.get('window');

const SettingsSheet = ({ visible, onClose, onSignOut, onEditProfile, onHelpCenter, onCreatorPortal, onCreatorAnalytics, user, profile }) => {
  const { colors, isDark, toggleTheme, setTheme, setVibeColor } = useTheme();
  const { application, fetchCreatorData } = useCreatorStore();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (visible && user?.id) {
      fetchCreatorData(user.id);
    }
  }, [visible, user?.id]);
  const [shouldRender, setShouldRender] = React.useState(visible);
  const slideAnim = useRef(new Animated.Value(height)).current;

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return gestureState.dy > 5;
      },
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          slideAnim.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > 150 || gestureState.vy > 0.5) {
          onClose();
        } else {
          Animated.spring(slideAnim, {
            toValue: 0,
            useNativeDriver: true,
            friction: 8,
            tension: 40
          }).start();
        }
      },
    })
  ).current;

  useEffect(() => {
    let backHandler;
    
    if (visible && Platform.OS === 'android') {
      backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
        onClose();
        return true;
      });
    }

    return () => {
      if (backHandler) backHandler.remove();
    };
  }, [visible, onClose]);

  useEffect(() => {
    if (visible) {
      setShouldRender(true);
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        friction: 8,
        tension: 40
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: height,
        duration: 300,
        useNativeDriver: true
      }).start(() => setShouldRender(false));
    }
  }, [visible]);

  const handleDeleteAccount = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    Alert.alert(
      'Delete Account',
      'Are you sure you want to delete your Twin World account? This action is permanent and cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: () => {
            // Implementation for deletion would go here
            Alert.alert('Action Restricted', 'Please contact support to finalize account deletion.');
          }
        },
      ]
    );
  };

  if (!shouldRender) return null;

  const SettingItem = ({ icon, label, action, color = colors.textPrimary, rightElement = null }) => (
    <TouchableOpacity 
      style={styles.optionItem}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        action();
      }}
    >
      <View style={styles.optionLeft}>
        <Ionicons name={icon} size={22} color={color} />
        <Text style={[styles.optionLabel, { color }]}>{label}</Text>
      </View>
      {rightElement || <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
    </TouchableOpacity>
  );

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View 
        style={[styles.sheetContainer, { transform: [{ translateY: slideAnim }] }]}
        {...panResponder.panHandlers}
      >
        <BlurView intensity={100} tint={isDark ? "dark" : "light"} style={[styles.blur, { backgroundColor: colors.background }]}>
          {/* Gesture Grabber */}
          <View style={[styles.grabberContainer, { paddingTop: insets.top + 8 }]}>
            <View style={styles.grabber} />
          </View>

          {/* Header */}
          <View style={styles.headerV2}>
            <Text style={[styles.titleV2, { color: colors.textPrimary }]}>{i18n.t('portal_settings')}</Text>
            <View style={[styles.headerAuraV2, { backgroundColor: colors.accent, shadowColor: colors.accent }]} />
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            {/* Identity Node V2 */}
            <LinearGradient
              colors={isDark ? ['rgba(255, 51, 153, 0.15)', 'rgba(0, 204, 255, 0.15)'] : [colors.primary + '11', colors.accent + '11']}
              style={[styles.identityCardV2, { borderColor: colors.border }]}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 1}}
            >
              <View style={styles.identityLeftV2}>
                <View style={styles.avatarWrapperV2}>
                  <View style={[styles.avatarGlowV2, { borderColor: colors.primary + '44' }]} />
                  <Image 
                    source={{ uri: profile?.avatar_url || 'https://via.placeholder.com/150' }} 
                    style={styles.settingsAvatarV2} 
                  />
                </View>
                <View style={styles.identityTextV2}>
                  <Text style={[styles.identityNameV2, { color: colors.textPrimary }]}>{profile?.full_name || 'Twin World User'}</Text>
                  <Text style={[styles.identityEmailV2, { color: colors.textSecondary }]}>{user?.email}</Text>
                </View>
              </View>
              <TouchableOpacity style={[styles.editButtonV2, { backgroundColor: colors.surfaceElevated }]} onPress={onEditProfile}>
                <Ionicons name="pencil" size={16} color={colors.textPrimary} />
              </TouchableOpacity>
            </LinearGradient>

            <Text style={[styles.sectionHeaderV2, { color: colors.textMuted }]}>{i18n.t('personal_dimension')}</Text>
            <View style={[styles.vibeSelectorV2, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.vibeLabelV2, { color: colors.textSecondary }]}>{i18n.t('identity_color_aura')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.colorScrollV2}>
                {['#FF3399', '#00CCFF', '#7B2FFF', '#FFD700', '#FF2D55', '#FFFFFF'].map((color) => (
                  <TouchableOpacity 
                    key={color}
                    style={[
                      styles.colorCircleV2, 
                      { backgroundColor: color },
                      profile?.vibe_color === color && styles.selectedColorV2
                    ]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      setVibeColor(color);
                    }}
                  >
                    {profile?.vibe_color === color && (
                      <View style={styles.colorInnerV2} />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            <Text style={[styles.sectionHeaderV2, { color: colors.textMuted }]}>{i18n.t('security_privacy')}</Text>
            <SettingItem icon="shield-outline" label="Privacy Vault" action={() => {}} />
            <SettingItem 
              icon="eye-off-outline" 
              label="Stealth Mode" 
              action={() => {}} 
              rightElement={<Ionicons name="toggle" size={32} color="#00CCFF" />}
            />
            <SettingItem icon="notifications-outline" label="Frequency Pulse" action={() => {}} />
            
            <Text style={[styles.sectionHeaderV2, { color: colors.textMuted }]}>{i18n.t('creator_ecosystem')}</Text>
            <SettingItem 
              icon="sparkles-outline" 
              label="Creators Program" 
              action={onCreatorPortal} 
              color={colors.primary}
              rightElement={
                application ? (
                  <View style={[styles.statusBadgeV2, { backgroundColor: application.status === 'approved' ? 'rgba(52, 199, 89, 0.1)' : 'rgba(255, 149, 0, 0.1)' }]}>
                    <Text style={[styles.statusBadgeTextV2, { color: application.status === 'approved' ? '#34C759' : '#FF9500' }]}>
                      {application.status.toUpperCase()}
                    </Text>
                  </View>
                ) : (
                  <BlurView intensity={20} tint="dark" style={styles.newBadgeV2}><Text style={styles.newBadgeTextV2}>{i18n.t('new')}</Text></BlurView>
                )
              }
            />
            <SettingItem icon="stats-chart-outline" label="Creator Analytics" action={onCreatorAnalytics} />
            
            <Text style={[styles.sectionHeaderV2, { color: colors.textMuted }]}>{i18n.t('dimensional_interface')}</Text>
            <View style={[styles.themeSelectorHubV2, { backgroundColor: colors.surfaceElevated }]}>
              <TouchableOpacity 
                style={[styles.themeOptionV2, isDark && { backgroundColor: 'rgba(123, 47, 255, 0.15)' }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  setTheme('dark');
                }}
              >
                <Ionicons name="moon" size={18} color={isDark ? "#7B2FFF" : colors.textMuted} />
                <Text style={[styles.themeOptionTextV2, { color: isDark ? colors.textPrimary : colors.textMuted }]}>{i18n.t('midnight')}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.themeOptionV2, !isDark && { backgroundColor: 'rgba(255, 215, 0, 0.15)' }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  setTheme('light');
                }}
              >
                <Ionicons name="sunny" size={18} color={!isDark ? "#FFD700" : colors.textMuted} />
                <Text style={[styles.themeOptionTextV2, { color: !isDark ? colors.textPrimary : colors.textMuted }]}>{i18n.t('daylight')}</Text>
              </TouchableOpacity>
            </View>
            
            <SettingItem icon="flash-outline" label="Data Compression" action={() => {}} rightElement={<Text style={styles.activeTextV2}>{isDark ? 'TURBO' : 'OPTIMIZED'}</Text>} />

            <Text style={[styles.sectionHeaderV2, { color: colors.textMuted }]}>{i18n.t('support_legal')}</Text>
            <SettingItem icon="help-circle-outline" label="Help Center" action={onHelpCenter} />
            <SettingItem icon="document-text-outline" label="Terms of Service" action={() => {}} />
            <SettingItem icon="shield-checkmark-outline" label="Privacy Policy" action={() => {}} />

            <View style={styles.divider} />

            <TouchableOpacity 
              style={styles.deleteButton}
              onPress={handleDeleteAccount}
            >
              <Text style={[styles.deleteButtonText, { color: colors.error }]}>{i18n.t('delete_account')}</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.signOutButtonV2}
              onPress={onSignOut}
            >
              <LinearGradient
                colors={['rgba(255, 69, 58, 0.2)', 'rgba(255, 69, 58, 0.05)']}
                style={styles.signOutGradientV2}
              >
                <Ionicons name="log-out-outline" size={20} color="#ff453a" style={{ marginRight: 10 }} />
                <Text style={styles.signOutButtonTextV2}>{i18n.t('terminate_session')}</Text>
              </LinearGradient>
            </TouchableOpacity>
            
            <Text style={[styles.versionText, { color: colors.textMuted }]}>{i18n.t('twin_world_v2_0_1_stable_release')}</Text>
          </ScrollView>
        </BlurView>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  sheetContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: height,
    overflow: 'hidden',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  blur: {
    flex: 1,
  },
  grabberContainer: {
    width: '100%',
    alignItems: 'center',
    paddingBottom: 15,
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(150,150,150,0.3)',
  },
  headerV2: {
    alignItems: 'center',
    paddingBottom: 20,
    position: 'relative',
  },
  titleV2: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  headerAuraV2: {
    position: 'absolute',
    bottom: -10,
    width: 60,
    height: 2,
    backgroundColor: '#00CCFF',
    shadowColor: '#00CCFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
  },
  content: {
    paddingHorizontal: 24,
    paddingBottom: 100,
  },
  identityCardV2: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: 10,
  },
  identityLeftV2: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrapperV2: {
    width: 64,
    height: 64,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarGlowV2: {
    position: 'absolute',
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.3)',
  },
  settingsAvatarV2: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#111',
  },
  identityTextV2: {
    marginLeft: 16,
  },
  identityNameV2: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
  },
  identityEmailV2: {
    fontSize: 12,
    marginTop: 2,
    opacity: 0.6,
  },
  editButtonV2: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionHeaderV2: {
    fontSize: 11,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.3)',
    letterSpacing: 2,
    marginTop: 32,
    marginBottom: 16,
    paddingLeft: 4,
  },
  vibeSelectorV2: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  vibeLabelV2: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 16,
  },
  colorScrollV2: {
    flexDirection: 'row',
    paddingRight: 20,
  },
  colorCircleV2: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  selectedColorV2: {
    borderColor: '#fff',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  colorInnerV2: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 18,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.03)',
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionLabel: {
    fontSize: 16,
    marginLeft: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  activeTextV2: {
    color: '#00CCFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  themeSelectorHubV2: {
    flexDirection: 'row',
    backgroundColor: 'rgba(120, 120, 120, 0.1)',
    borderRadius: 16,
    padding: 6,
    marginTop: 10,
    marginBottom: 20,
  },
  themeOptionV2: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  themeOptionActiveV2: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  themeOptionTextV2: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.5,
    color: 'rgba(150, 150, 150, 0.6)',
  },
  signOutButtonV2: {
    marginTop: 40,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 69, 58, 0.2)',
  },
  signOutGradientV2: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 60,
  },
  signOutButtonTextV2: {
    color: '#ff453a',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
  },
  divider: {
    height: 40,
  },
  deleteButton: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  deleteButtonText: {
    fontSize: 13,
    fontWeight: '600',
    opacity: 0.4,
  },
  versionText: {
    fontSize: 9,
    textAlign: 'center',
    marginTop: 40,
    letterSpacing: 3,
    opacity: 0.2,
  },
  newBadgeV2: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 51, 153, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 153, 0.2)',
    overflow: 'hidden',
  },
  newBadgeTextV2: {
    color: '#FF3399',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  statusBadgeV2: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  statusBadgeTextV2: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
});

export default SettingsSheet;
