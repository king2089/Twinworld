import React from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  ScrollView, 
  useWindowDimensions,
  Animated,
  StatusBar,
  Modal,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useCreatorStore } from '../store/useCreatorStore';
import { useAudioPlayer } from 'expo-audio';
import { twinAIService } from '../services/twinAIService';
import * as Haptics from 'expo-haptics';

const CHIME_SFX_URL = 'https://assets.mixkit.co/sfx/preview/mixkit-cinematic-mystery-reveal-539.mp3';
const CLICK_SFX_URL = 'https://assets.mixkit.co/sfx/preview/mixkit-lock-click-2854.mp3';

const BigPayoutScreen = ({ navigation }) => {
  const { width, height } = useWindowDimensions();
  const { colors, isDark } = useTheme();
  
  const user = useAuthStore(state => state?.user);
  const eligibility = useCreatorStore(state => state?.eligibility);
  const achievements = useCreatorStore(state => state?.achievements ?? []);
  const fetchCreatorData = useCreatorStore(state => state?.fetchCreatorData);
  const fetchAchievements = useCreatorStore(state => state?.fetchAchievements);
  const loading = useCreatorStore(state => state?.loading);

  const [selectedTier, setSelectedTier] = React.useState(null);
  const [oracleLoading, setOracleLoading] = React.useState(false);
  const [customOracleAdvice, setCustomOracleAdvice] = React.useState('');

  const chimePlayer = useAudioPlayer(CHIME_SFX_URL);
  const clickPlayer = useAudioPlayer(CLICK_SFX_URL);

  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const slideAnim = React.useRef(new Animated.Value(50)).current;
  
  const reachProgressAnim = React.useRef(new Animated.Value(0)).current;
  const multiplierProgressAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 800, useNativeDriver: true })
    ]).start();

    // Play subtle welcome chime on screen mount
    try {
      if (chimePlayer && typeof chimePlayer.play === 'function') {
        chimePlayer.play();
      }
    } catch (e) { }
  }, [chimePlayer]);

  React.useEffect(() => {
    if (user?.id) {
      fetchCreatorData(user.id);
      fetchAchievements(user.id);
    }
  }, [user?.id]);

  React.useEffect(() => {
    if (eligibility) {
      const reachPct = Math.min(100, Math.max(0, ((eligibility.current_reach || 0) / 1000) * 100));
      Animated.spring(reachProgressAnim, {
        toValue: reachPct,
        friction: 8,
        useNativeDriver: false
      }).start();
    }
  }, [eligibility?.current_reach]);

  React.useEffect(() => {
    if (eligibility) {
      const reachVal = eligibility.current_reach || 0;
      const multPct = Math.min(100, Math.max(15, (reachVal / 150000) * 100)); // Min 15% visual teaser
      Animated.spring(multiplierProgressAnim, {
        toValue: multPct,
        friction: 8,
        useNativeDriver: false
      }).start();
    }
  }, [eligibility?.current_reach]);

  React.useEffect(() => {
    if (!selectedTier) {
      setCustomOracleAdvice('');
      return;
    }

    const fetchOracleAdvice = async () => {
      setOracleLoading(true);
      try {
        const prompt = `You are the Twin World Wealth Oracle. The creator is looking at the "${selectedTier.label}" tier, which pays "${selectedTier.rate}". Provide a futuristic, sentient, hyper-focused strategy (max 25 words) for how they can maximize this rate using spatial vibrations, high-fidelity frequencies, or collaboration.`;
        const response = await twinAIService.getChatCompletion([{ role: 'user', content: prompt }], 'support');
        setCustomOracleAdvice(response);
      } catch (err) {
        setCustomOracleAdvice("Stabilize your transmission frequency. Balance views and resonance cycles for optimal returns.");
      } finally {
        setOracleLoading(false);
      }
    };

    fetchOracleAdvice();
  }, [selectedTier?.label]);

  const RewardTier = ({ label, rate, icon, color, description }) => (
    <TouchableOpacity 
      activeOpacity={0.8}
      style={[styles.tierCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        try {
          if (clickPlayer && typeof clickPlayer.play === 'function') {
            clickPlayer.play();
          }
        } catch (e) { }
        setSelectedTier({ label, rate, icon, color, description });
      }}
    >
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
    </TouchableOpacity>
  );

  const paddingStyle = width > 400 ? 24 : 16;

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

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { padding: paddingStyle }]}>
          <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
            <View style={styles.heroSection}>
              <MaterialCommunityIcons name="rocket-launch" size={80} color="#FFD700" />
              <Text style={[styles.heroTitle, { fontSize: width > 400 ? 32 : 28 }]}>ELEVATE YOUR <Text style={{ color: '#FFD700' }}>VIBE</Text></Text>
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
                rate="10 TC" 
                icon="eye-outline" 
                color="#FFD700" 
                description="Earn 10.00 TC per 1,000 views on all authorized video formats. Maintain active engagement threshold to qualify for premium creator syndication."
              />
              <RewardTier 
                label="Engagement Synergy" 
                rate="5 TC" 
                icon="heart-outline" 
                color="#FF3399" 
                description="Get 5.00 TC synergy bonuses for every 100 interactions (likes, comments, and shares) completed within the manifestation cycles."
              />
              <RewardTier 
                label="Collab Multiplier" 
                rate="x2.0" 
                icon="people-outline" 
                color="#00CCFF" 
                description="Activate collaborative streams or cross-promotional vibrations to unlock a 2x rate boost. Automatic pairing via the Twin World Neural Engine."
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
                The ultimate frequency. Unlock the 20x multiplier by reaching the 150,000 views milestone.
              </Text>
              <View style={styles.progressBar}>
                <Animated.View style={[styles.progressFill, {
                  width: multiplierProgressAnim.interpolate({
                    inputRange: [0, 100],
                    outputRange: ['0%', '100%']
                  })
                }]}>
                  <LinearGradient
                    colors={['#FFD700', '#FFA500']}
                    style={StyleSheet.absoluteFill}
                    start={{x: 0, y: 0}}
                    end={{x: 1, y: 0}}
                  />
                </Animated.View>
              </View>
              <Text style={styles.progressText}>
                PROTOCOL SYNCHRONIZATION: {eligibility?.current_reach ? Math.min(100, Math.floor(((eligibility.current_reach || 0) / 150000) * 100)) : 40}% ({eligibility?.current_reach ? (eligibility.current_reach).toLocaleString() : '60,000'} / 150,000 Views)
              </Text>
            </LinearGradient>

            {/* Celestial Payout Manifestor (1 Million Views Projection) */}
            <BlurView intensity={30} tint="dark" style={styles.manifestorCard}>
              <LinearGradient
                colors={['rgba(0, 255, 204, 0.12)', 'rgba(139, 92, 246, 0.12)']}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.manifestorHeader}>
                <MaterialCommunityIcons name="diamond-stone" size={24} color="#00FFCC" />
                <Text style={styles.manifestorBadgeText}>1,000,000 VIEWS CELESTIAL MILESTONE</Text>
              </View>
              <Text style={styles.manifestorTitle}>THE MILLION VIEW PAYOUT</Text>
              <Text style={styles.manifestorDesc}>
                Reaching 1 Million views synchronizes all multipliers and rewards into a massive payout event. Here is how your dimensional wealth scales:
              </Text>
              
              <View style={styles.manifestorTable}>
                <View style={styles.manifestorRow}>
                  <Text style={styles.manifestorRowLabel}>Base View Payout (10 TC CPM)</Text>
                  <Text style={styles.manifestorRowVal}>10,000 TC</Text>
                </View>
                <View style={styles.manifestorDivider} />
                <View style={styles.manifestorRow}>
                  <Text style={styles.manifestorRowLabel}>20X Multiplier Enabled</Text>
                  <Text style={[styles.manifestorRowVal, { color: '#FFD700', fontWeight: '800' }]}>200,000 TC</Text>
                </View>
                <View style={styles.manifestorDivider} />
                <View style={styles.manifestorRow}>
                  <Text style={styles.manifestorRowLabel}>20X + Collab Boost (2x)</Text>
                  <Text style={[styles.manifestorRowVal, { color: '#00FFCC', fontWeight: '900', fontSize: 16 }]}>400,000 TC</Text>
                </View>
              </View>

              <View style={styles.manifestorAlert}>
                <Ionicons name="sparkles" size={14} color="#00FFCC" />
                <Text style={styles.manifestorAlertText}>
                  Achieving this milestone registers your profile in the Celestial Creator Hall of Fame.
                </Text>
              </View>
            </BlurView>

            <View style={[styles.infoCard, { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)' }]}>
              <Text style={styles.infoTitle}>HOW IT WORKS</Text>
              <View style={styles.stepRow}>
                <View style={styles.stepNumber}><Text style={styles.stepNumberText}>1</Text></View>
                <Text style={styles.stepText}>Create and publish high-fidelity spatial vibrations.</Text>
              </View>
              <View style={styles.stepRow}>
                <View style={styles.stepNumber}><Text style={styles.stepNumberText}>2</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.stepText}>Reach the 1.0k views threshold to activate monetization.</Text>
                  
                  {/* Dynamic Views Progress Bar */}
                  <View style={styles.thresholdProgressContainer}>
                    <View style={styles.thresholdProgressTextRow}>
                      <Text style={styles.thresholdProgressLabel}>NEURAL REACH SYNC</Text>
                      <Text style={styles.thresholdProgressVal}>{eligibility?.current_reach || 0} / 1,000 Views</Text>
                    </View>
                    <View style={styles.thresholdProgressBar}>
                      <Animated.View style={[styles.thresholdProgressFill, {
                        width: reachProgressAnim.interpolate({
                          inputRange: [0, 100],
                          outputRange: ['0%', '100%']
                        })
                      }]}>
                        <LinearGradient
                          colors={['#FFD700', '#FFA500']}
                          style={StyleSheet.absoluteFill}
                          start={{x: 0, y: 0}}
                          end={{x: 1, y: 0}}
                        />
                      </Animated.View>
                    </View>
                  </View>
                </View>
              </View>
              <View style={styles.stepRow}>
                <View style={styles.stepNumber}><Text style={styles.stepNumberText}>3</Text></View>
                <Text style={styles.stepText}>Earnings are deposited to your Digital Wallet every other week.</Text>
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
              Payouts trigger every other week on Friday at 12:00 PM PST.
            </Text>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>

      {/* Glassmorphic Tier Details Modal */}
      {selectedTier && (
        <Modal
          visible={!!selectedTier}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setSelectedTier(null)}
        >
          <View style={styles.modalOverlay}>
            <TouchableOpacity 
              activeOpacity={1}
              style={StyleSheet.absoluteFill}
              onPress={() => setSelectedTier(null)}
            >
              <BlurView intensity={90} tint="dark" style={StyleSheet.absoluteFill} />
            </TouchableOpacity>
            
            <Animated.View style={styles.modalContent}>
              <LinearGradient
                colors={['#1a1a1a', '#000']}
                style={styles.modalGradient}
              >
                <View style={styles.modalHeader}>
                  <View style={[styles.modalIconBg, { backgroundColor: selectedTier.color + '22' }]}>
                    <Ionicons name={selectedTier.icon} size={32} color={selectedTier.color} />
                  </View>
                  <Text style={styles.modalTitle}>{selectedTier.label}</Text>
                </View>
                
                <View style={styles.modalBody}>
                  <Text style={styles.modalRateText}>{selectedTier.rate}</Text>
                  <Text style={styles.modalRateSubtitle}>CURRENT DIMENSIONAL RATE</Text>
                  
                  <View style={styles.modalInfoBox}>
                    <Text style={styles.modalDescText}>{selectedTier.description}</Text>
                  </View>
                  
                  <View style={styles.oracleSyncBox}>
                    <MaterialCommunityIcons name="crystal-ball" size={20} color="#FFD700" style={{ marginTop: 2 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.oracleSyncTitle}>WEALTH ORACLE INSIGHT</Text>
                      {oracleLoading ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                          <ActivityIndicator size="small" color="#FFD700" />
                          <Text style={[styles.oracleSyncText, { color: 'rgba(255, 215, 0, 0.6)' }]}>Receiving advice...</Text>
                        </View>
                      ) : (
                        <Text style={styles.oracleSyncText}>
                          "{customOracleAdvice || "Stabilize your transmission frequency. Balance views and resonance cycles for optimal returns."}"
                        </Text>
                      )}
                    </View>
                  </View>
                </View>
                
                <TouchableOpacity 
                  style={[styles.modalCloseBtn, { borderColor: selectedTier.color }]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSelectedTier(null);
                  }}
                >
                  <Text style={[styles.modalCloseText, { color: selectedTier.color }]}>DISMISS FREQUENCY</Text>
                </TouchableOpacity>
              </LinearGradient>
            </Animated.View>
          </View>
        </Modal>
      )}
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
    overflow: 'hidden',
    position: 'relative',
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
  thresholdProgressContainer: {
    marginTop: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  thresholdProgressTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  thresholdProgressLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  thresholdProgressVal: {
    color: '#FFD700',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  thresholdProgressBar: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  thresholdProgressFill: {
    height: '100%',
    borderRadius: 2,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 32,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.2)',
  },
  modalGradient: {
    padding: 28,
  },
  modalHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  modalIconBg: {
    width: 68,
    height: 68,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  modalBody: {
    alignItems: 'center',
    marginBottom: 24,
  },
  modalRateText: {
    color: '#FFD700',
    fontSize: 44,
    fontWeight: '900',
    letterSpacing: -1,
  },
  modalRateSubtitle: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginTop: 4,
    marginBottom: 20,
  },
  modalInfoBox: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    width: '100%',
    marginBottom: 16,
  },
  modalDescText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  oracleSyncBox: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 215, 0, 0.05)',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.1)',
    gap: 12,
    alignItems: 'flex-start',
    width: '100%',
  },
  oracleSyncTitle: {
    color: '#FFD700',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  oracleSyncText: {
    color: 'rgba(255, 215, 0, 0.8)',
    fontSize: 11,
    lineHeight: 16,
  },
  modalCloseBtn: {
    height: 56,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  modalCloseText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
  },
  manifestorCard: {
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 204, 0.3)',
    marginBottom: 32,
    overflow: 'hidden',
  },
  manifestorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  manifestorBadgeText: {
    color: '#00FFCC',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  manifestorTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 8,
  },
  manifestorDesc: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 20,
  },
  manifestorTable: {
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    marginBottom: 16,
  },
  manifestorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  manifestorRowLabel: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 13,
    fontWeight: '600',
  },
  manifestorRowVal: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  manifestorDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  manifestorAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0, 255, 204, 0.05)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 204, 0.1)',
  },
  manifestorAlertText: {
    color: '#00FFCC',
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
  },
});

export default BigPayoutScreen;
