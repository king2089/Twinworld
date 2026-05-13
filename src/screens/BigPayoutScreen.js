import React from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  ScrollView, 
  useWindowDimensions,
  Animated,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useTheme } from '../hooks/useTheme';
import * as Haptics from 'expo-haptics';

const BigPayoutScreen = ({ navigation }) => {
  const { width, height } = useWindowDimensions();
  const { colors, isDark } = useTheme();
  
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const slideAnim = React.useRef(new Animated.Value(50)).current;

  React.useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 800, useNativeDriver: true })
    ]).start();
  }, []);

  const RewardTier = ({ label, rate, icon, color }) => (
    <View style={[styles.tierCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.tierIcon, { backgroundColor: color + '22' }]}>
        <Ionicons name={icon} size={24} color={color} />
      </View>
      <View style={styles.tierInfo}>
        <Text style={[styles.tierLabel, { color: colors.textSecondary }]}>{label}</Text>
        <Text style={[styles.tierRate, { color: colors.textPrimary }]}>{rate}</Text>
      </View>
      <View style={styles.tierStatus}>
        <Text style={[styles.activeStatus, { color: '#34C759' }]}>ACTIVE</Text>
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={['#FFD700', '#FFA500', '#FF4500']}
        style={StyleSheet.absoluteFill}
        start={{x: 0, y: 0}}
        end={{x: 1, y: 1}}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
      
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <BlurView intensity={20} tint="dark" style={styles.backBlur}>
              <Ionicons name="close" size={24} color="#fff" />
            </BlurView>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>THE BIG PAYOUT</Text>
          <View style={{ width: 44 }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
            <View style={styles.heroSection}>
              <MaterialCommunityIcons name="rocket-launch" size={80} color="#FFD700" />
              <Text style={styles.heroTitle}>ELEVATE YOUR <Text style={{ color: '#FFD700' }}>VIBE</Text></Text>
              <Text style={styles.heroSubtitle}>
                The next generation of digital economics has arrived. Your reach is your currency.
              </Text>
            </View>

            <View style={styles.roleSyncContainer}>
              <View style={styles.roleBadge}><Text style={styles.roleBadgeText}>ARTIST</Text></View>
              <View style={styles.roleBadge}><Text style={styles.roleBadgeText}>CREATOR</Text></View>
              <View style={styles.roleBadge}><Text style={styles.roleBadgeText}>BLOGGER</Text></View>
            </View>

            <View style={styles.statsContainer}>
              <RewardTier 
                label="Unified View Rate" 
                rate="$10.00" 
                icon="eye-outline" 
                color="#FFD700" 
              />
              <RewardTier 
                label="Engagement Synergy" 
                rate="$5.00" 
                icon="heart-outline" 
                color="#FF3399" 
              />
              <RewardTier 
                label="Collab Multiplier" 
                rate="x2.0" 
                icon="people-outline" 
                color="#00CCFF" 
              />
            </View>

            {/* 20x Payout Teaser */}
            <LinearGradient
              colors={['#000', '#1a1a1a']}
              style={styles.comingSoonCard}
            >
              <View style={styles.comingSoonHeader}>
                <MaterialCommunityIcons name="auto-fix" size={32} color="#FFD700" />
                <BlurView intensity={20} style={styles.comingSoonBadge}>
                  <Text style={styles.comingSoonBadgeText}>COMING SOON</Text>
                </BlurView>
              </View>
              <Text style={styles.comingSoonTitle}>20X PAYOUT MULTIPLIER</Text>
              <Text style={styles.comingSoonDesc}>
                The ultimate frequency. Unlock the 20x multiplier by reaching the 'Global Visionary' achievement level.
              </Text>
              <View style={styles.progressBar}>
                <LinearGradient
                  colors={['#FFD700', '#FFA500']}
                  style={[styles.progressFill, { width: '40%' }]}
                  start={{x: 0, y: 0}}
                  end={{x: 1, y: 0}}
                />
              </View>
              <Text style={styles.progressText}>PROTOCOL SYNCHRONIZATION: 40%</Text>
            </LinearGradient>

            <View style={[styles.infoCard, { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)' }]}>
              <Text style={styles.infoTitle}>HOW IT WORKS</Text>
              <View style={styles.stepRow}>
                <View style={styles.stepNumber}><Text style={styles.stepNumberText}>1</Text></View>
                <Text style={styles.stepText}>Create and publish high-fidelity spatial vibrations.</Text>
              </View>
              <View style={styles.stepRow}>
                <View style={styles.stepNumber}><Text style={styles.stepNumberText}>2</Text></View>
                <Text style={styles.stepText}>Reach the 1.0k views threshold to activate monetization.</Text>
              </View>
              <View style={styles.stepRow}>
                <View style={styles.stepNumber}><Text style={styles.stepNumberText}>3</Text></View>
                <Text style={styles.stepText}>Earnings are deposited to your Digital Wallet weekly.</Text>
              </View>
            </View>

            <TouchableOpacity 
              style={styles.actionButton}
              onPress={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                navigation.navigate('Camera');
              }}
            >
              <LinearGradient
                colors={['#FFD700', '#FFA500']}
                style={styles.actionGradient}
              >
                <Text style={styles.actionButtonText}>START CREATING</Text>
                <Ionicons name="arrow-forward" size={18} color="#000" />
              </LinearGradient>
            </TouchableOpacity>

            <Text style={styles.disclaimer}>
              Payments are subject to verification and compliance with Twin World Community Guidelines. 
              Payouts trigger every Friday at 12:00 PM PST.
            </Text>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
  },
  backBlur: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  content: {
    padding: 24,
    paddingBottom: 60,
  },
  heroSection: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 20,
  },
  roleSyncContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 32,
  },
  roleBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  roleBadgeText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
  },
  heroTitle: {
    color: '#fff',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -1,
    marginTop: 16,
    textAlign: 'center',
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    marginTop: 12,
    paddingHorizontal: 20,
  },
  statsContainer: {
    gap: 12,
    marginBottom: 32,
  },
  tierCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
  },
  tierIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  tierInfo: {
    flex: 1,
  },
  tierLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  tierRate: {
    fontSize: 24,
    fontWeight: '900',
    marginTop: 2,
  },
  comingSoonCard: {
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.3)',
    marginBottom: 32,
    overflow: 'hidden',
  },
  comingSoonHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  comingSoonBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.3)',
    overflow: 'hidden',
  },
  comingSoonBadgeText: {
    color: '#FFD700',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  comingSoonTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 8,
  },
  comingSoonDesc: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 20,
  },
  progressBar: {
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 3,
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressText: {
    color: 'rgba(255, 215, 0, 0.6)',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
  },
  tierStatus: {
    backgroundColor: 'rgba(52, 199, 89, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  activeStatus: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
  },
  infoCard: {
    padding: 24,
    borderRadius: 24,
    borderWidth: 1,
    marginBottom: 40,
  },
  infoTitle: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 20,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
    gap: 16,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFD700',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepNumberText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '900',
  },
  stepText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },
  actionButton: {
    height: 64,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 24,
  },
  actionGradient: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  actionButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },
  disclaimer: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 10,
  },
});

export default BigPayoutScreen;
