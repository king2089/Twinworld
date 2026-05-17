import React from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  ScrollView, 
  Dimensions,
  Image,
  ActivityIndicator,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import { useTheme } from '../hooks/useTheme';
import * as Haptics from 'expo-haptics';
import { useCreatorStore } from '../store/useCreatorStore';
import { useAuthStore } from '../store/useAuthStore';
import { formatNumber } from '../data/mockData';

const { width } = Dimensions.get('window');

const CreatorPortalScreen = ({ navigation }) => {
  const { colors, isDark } = useTheme();
  const user = useAuthStore(state => state?.user);
  const profile = useAuthStore(state => state?.profile);
  const eligibility = useCreatorStore(state => state?.eligibility);
  const application = useCreatorStore(state => state?.application);
  const rules = useCreatorStore(state => state?.rules ?? []);
  const loading = useCreatorStore(state => state?.loading ?? false);
  const fetchCreatorData = useCreatorStore(state => state?.fetchCreatorData);
  const applyToProgram = useCreatorStore(state => state?.applyToProgram);

  React.useEffect(() => {
    if (user?.id) {
      fetchCreatorData(user.id);
    }
  }, [user?.id]);

  const handleApply = async () => {
    if (!eligibility?.is_eligible) return;
    const result = await applyToProgram(user.id);
    if (result.success) {
      // Refresh state
    }
  };

  const getStatusInfo = () => {
    if (!application) return { text: 'Apply Now', color: colors.primary };
    switch (application.status) {
      case 'approved': return { text: 'Active Creator', color: '#34C759' };
      case 'pending': return { text: 'Review Pending', color: '#FF9500' };
      case 'rejected': return { text: 'Re-apply Later', color: '#FF3B30' };
      default: return { text: 'Apply Now', color: colors.primary };
    }
  };

  const status = getStatusInfo();

  const StatCard = ({ label, value, icon, color }) => (
    <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.statIconContainer, { backgroundColor: color + '22' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={[styles.statValue, { color: colors.textPrimary }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={profile?.artist_mode_active 
          ? ['#FF3399', '#7B2FFF', '#00CCFF'] 
          : (isDark ? ['#0f0f0f', '#000'] : ['#FDFDFF', '#F5F7FA'])}
        style={StyleSheet.absoluteFill}
        start={{x: 0, y: 0}}
        end={{x: 1, y: 1}}
      />
      
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <BlurView intensity={20} tint={isDark ? "dark" : "light"} style={styles.backBlur}>
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </BlurView>
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>CREATOR PORTAL</Text>
          <View style={{ width: 44 }} />
        </View>

        {loading && !eligibility ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Synchronizing Dimension...</Text>
          </View>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            {/* Welcome Banner */}
            <LinearGradient
              colors={application?.status === 'approved' ? ['#34C759', '#00CCFF'] : ['#FF3399', '#7B2FFF']}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 1}}
              style={styles.banner}
            >
              <View style={styles.bannerContent}>
                <Text style={styles.bannerTitle}>
                  {application?.status === 'approved' ? 'Portal Unlocked' : 'Elevate Your Vibe'}
                </Text>
                <Text style={styles.bannerSubtitle}>
                  {application?.status === 'approved' 
                    ? 'Welcome to the inner circle. Your dimension is expanding.'
                    : 'Join the next generation of digital architects in the Twin World.'}
                </Text>
                
                <TouchableOpacity 
                  style={[styles.applyButton, (!eligibility?.is_eligible && !application) && { opacity: 0.6 }]}
                  onPress={handleApply}
                  disabled={!eligibility?.is_eligible || !!application || loading}
                >
                  <Text style={[styles.applyButtonText, { color: status.color }]}>{status.text}</Text>
                </TouchableOpacity>
                
                {!eligibility?.is_eligible && !application && (
                  <Text style={styles.eligibilityNote}>Requires 1.0k Reach</Text>
                )}
              </View>
              <View style={styles.bannerGraphic} />
            </LinearGradient>

            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>DIMENSIONAL STATS</Text>
            <View style={styles.statsGrid}>
              <StatCard 
                label="Current Reach" 
                value={formatNumber(eligibility?.current_reach || 0)} 
                icon="eye-outline" 
                color="#00CCFF" 
              />
              <View>
                <StatCard 
                  label="SQI Index" 
                  value={(eligibility?.vibe_score || 0).toFixed(1)} 
                  icon="flash-outline" 
                  color="#FF3399" 
                />
                <Text style={[styles.syncTimeMini, { color: colors.textMuted }]}>Updated {new Date().toLocaleDateString()}</Text>
              </View>
              <StatCard 
                label="Vibrations" 
                value={formatNumber(eligibility?.video_count || 0)} 
                icon="videocam-outline" 
                color="#7B2FFF" 
              />
              <StatCard 
                label="Followers" 
                value={formatNumber(eligibility?.follower_count || 0)} 
                icon="people-outline" 
                color="#FFD700" 
              />
            </View>

            <TouchableOpacity 
              style={styles.bigPayoutCard}
              onPress={() => navigation.navigate('BigPayout')}
            >
              <LinearGradient
                colors={['#FFD700', '#FFA500', '#FF4500']}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
                style={styles.bigPayoutGradient}
              >
                <View style={styles.payoutHeader}>
                  <View style={styles.payoutBadge}>
                    <Text style={styles.payoutBadgeText}>LIVE SOON</Text>
                  </View>
                  <MaterialCommunityIcons name="rocket-launch" size={32} color="#000" />
                </View>
                <Text style={styles.payoutTitle}>THE BIG PAYOUT</Text>
                <Text style={styles.payoutSubtitle}>
                  Earn <Text style={{ fontWeight: '900' }}>$10.00 per 1k Views</Text> & <Text style={{ fontWeight: '900' }}>$5.00 per 100 Likes</Text>. Boost your reach now for the neural launch.
                </Text>
                <View style={styles.payoutFooter}>
                  <Text style={styles.payoutCallToAction}>BOOST YOUR REACH</Text>
                  <Ionicons name="arrow-forward" size={18} color="#000" />
                </View>
              </LinearGradient>
            </TouchableOpacity>

          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>REVENUE STREAMS</Text>
          <View style={styles.streamList}>
            <TouchableOpacity 
              style={[styles.streamItem, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.navigate('VibeRewards');
              }}
            >
               <View style={[styles.streamIcon, { backgroundColor: '#FFD70022' }]}>
                 <Ionicons name="flash" size={20} color="#FFD700" />
               </View>
               <View style={styles.streamInfo}>
                 <View style={styles.streamHeader}>
                   <Text style={[styles.streamName, { color: colors.textPrimary }]}>Vibe Rewards</Text>
                   <View style={styles.comingSoonBadge}>
                     <Text style={styles.comingSoonText}>SOON</Text>
                   </View>
                 </View>
                 <Text style={[styles.streamDesc, { color: colors.textMuted }]}>Earn from every View & Like</Text>
               </View>
               <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.streamItem, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.navigate('FanTipping');
              }}
            >
               <View style={[styles.streamIcon, { backgroundColor: '#FF339922' }]}>
                 <Ionicons name="heart" size={20} color="#FF3399" />
               </View>
               <View style={styles.streamInfo}>
                 <Text style={[styles.streamName, { color: colors.textPrimary }]}>Fan Tipping</Text>
                 <Text style={[styles.streamDesc, { color: colors.textMuted }]}>Direct support from your node</Text>
               </View>
               <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.streamItem, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.navigate('BrandSponsorships');
              }}
            >
               <View style={[styles.streamIcon, { backgroundColor: '#00CCFF22' }]}>
                 <Ionicons name="star" size={20} color="#00CCFF" />
               </View>
               <View style={styles.streamInfo}>
                 <Text style={[styles.streamName, { color: colors.textPrimary }]}>Brand Sponsorships</Text>
                 <Text style={[styles.streamDesc, { color: colors.textMuted }]}>Partner with global brands</Text>
               </View>
               <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>CREATOR TOOLS</Text>
          <TouchableOpacity 
            style={[styles.toolItem, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              navigation.navigate('CreatorAnalytics');
            }}
          >
            <View style={styles.toolLeft}>
              <View style={[styles.toolIcon, { backgroundColor: 'rgba(255, 51, 153, 0.1)' }]}>
                <Ionicons name="analytics-outline" size={22} color="#FF3399" />
              </View>
              <View>
                <Text style={[styles.toolName, { color: colors.textPrimary }]}>Deep Analytics</Text>
                <Text style={[styles.toolDesc, { color: colors.textSecondary }]}>Understand your audience flow</Text>
              </View>
            </View>
            <View style={styles.toolRight}>
              {!!eligibility?.growth_rate && (
                <Text style={styles.toolMetricText}>+{eligibility.growth_rate}%</Text>
              )}
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.toolItem, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              navigation.navigate('CreatorStudio');
            }}
          >
            <View style={styles.toolLeft}>
              <View style={[styles.toolIcon, { backgroundColor: 'rgba(0, 204, 255, 0.1)' }]}>
                <Ionicons name="color-wand-outline" size={22} color="#00CCFF" />
              </View>
              <View>
                <Text style={[styles.toolName, { color: colors.textPrimary }]}>Vibe Studio</Text>
                <Text style={[styles.toolDesc, { color: colors.textSecondary }]}>Custom filters & effects</Text>
              </View>
            </View>
            <View style={styles.toolRight}>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </View>
          </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.toolItem, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => {
                console.log('Navigating to NeuralLab...');
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                navigation.navigate('NeuralLab');
              }}
            >
              <View style={styles.toolLeft}>
                <View style={[styles.toolIcon, { backgroundColor: 'rgba(123, 47, 255, 0.1)' }]}>
                  <MaterialCommunityIcons name="brain" size={22} color="#7B2FFF" />
                </View>
                <View>
                  <Text style={[styles.toolName, { color: colors.textPrimary }]}>Neural Lab (AI)</Text>
                  <Text style={[styles.toolDesc, { color: colors.textSecondary }]}>Synthesize scripts, voices & video</Text>
                </View>
              </View>
              <View style={styles.toolRight}>
                <BlurView intensity={10} style={styles.betaBadge}>
                  <Text style={styles.betaText}>BETA</Text>
                </BlurView>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.toolItem, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => {
                console.log('Navigating to CreatorAcademy...');
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                navigation.navigate('CreatorAcademy');
              }}
            >
              <View style={styles.toolLeft}>
                <View style={[styles.toolIcon, { backgroundColor: 'rgba(52, 199, 89, 0.1)' }]}>
                  <Ionicons name="school-outline" size={22} color="#34C759" />
                </View>
                <View>
                  <Text style={[styles.toolName, { color: colors.textPrimary }]}>Creator Academy</Text>
                  <Text style={[styles.toolDesc, { color: colors.textSecondary }]}>Master the art of the vibe</Text>
                </View>
              </View>
              <View style={styles.toolRight}>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.toolItem, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => {
                console.log('Navigating to FrequencyPulse...');
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                navigation.navigate('FrequencyPulse');
              }}
            >
              <View style={styles.toolLeft}>
                <View style={[styles.toolIcon, { backgroundColor: 'rgba(255, 51, 153, 0.1)' }]}>
                  <Ionicons name="pulse-outline" size={22} color="#FF3399" />
                </View>
                <View>
                  <Text style={[styles.toolName, { color: colors.textPrimary }]}>Frequency Pulse</Text>
                  <Text style={[styles.toolDesc, { color: colors.textSecondary }]}>Real-time engagement feed</Text>
                </View>
              </View>
              <View style={styles.toolRight}>
                <View style={styles.liveBadge}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>LIVE</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.toolItem, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => {
                console.log('Navigating to ArtistRadio...');
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                navigation.navigate('ArtistRadio');
              }}
            >
              <View style={styles.toolLeft}>
                <View style={[styles.toolIcon, { backgroundColor: 'rgba(0, 204, 255, 0.1)' }]}>
                  <Ionicons name="radio-outline" size={22} color="#00CCFF" />
                </View>
                <View>
                  <Text style={[styles.toolName, { color: colors.textPrimary }]}>Artist Radio</Text>
                  <Text style={[styles.toolDesc, { color: colors.textSecondary }]}>Broadcast your neural frequency</Text>
                </View>
              </View>
              <View style={styles.toolRight}>
                <View style={[styles.liveBadge, { borderColor: '#00CCFF', backgroundColor: 'rgba(0, 204, 255, 0.1)' }]}>
                  <View style={[styles.liveDot, { backgroundColor: '#00CCFF' }]} />
                  <Text style={[styles.liveText, { color: '#00CCFF' }]}>BETA</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.toolItem, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => {
                // Discovery Mode: Always allow access during development
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                navigation.navigate('CreatorMonetization');
              }}
            >
              <View style={styles.toolLeft}>
                <View style={[styles.toolIcon, { backgroundColor: 'rgba(255, 215, 0, 0.1)' }]}>
                  <Ionicons name="gift-outline" size={22} color="#FFD700" />
                </View>
                <View>
                  <Text style={[styles.toolName, { color: colors.textPrimary }]}>Monetization</Text>
                  <Text style={[styles.toolDesc, { color: colors.textSecondary }]}>Unlock rewards & sponsorships</Text>
                </View>
              </View>
              <View style={styles.toolRight}>
              <View style={[styles.statusDot, { backgroundColor: application?.status === 'approved' ? '#34C759' : '#FFD700' }]} />
              <Text style={[styles.toolMetricText, { color: application?.status === 'approved' ? '#34C759' : '#FFD700' }]}>
                {application?.status === 'approved' ? 'ACTIVE' : 'PREVIEW'}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </View>
            </TouchableOpacity>

            {rules.length > 0 && (
              <>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary, marginTop: 32 }]}>DIMENSIONAL RULES</Text>
                <View style={[styles.rulesContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  {rules.map((rule, idx) => (
                    <View key={rule.id} style={[styles.ruleRow, idx === rules.length - 1 && { borderBottomWidth: 0 }]}>
                      <Text style={[styles.ruleText, { color: colors.textSecondary }]}>{rule.description}</Text>
                    </View>
                  ))}
                </View>
              </>
            )}

            <View style={styles.footer}>
              <Text style={[styles.footerText, { color: colors.textMuted }]}>Twin World Creator Program v1.0</Text>
            </View>
          </ScrollView>
        )}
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
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  banner: {
    borderRadius: 24,
    padding: 24,
    marginBottom: 32,
    overflow: 'hidden',
  },
  bannerContent: {
    zIndex: 2,
  },
  bannerTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  bannerSubtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
    marginTop: 8,
    marginBottom: 20,
    lineHeight: 20,
    maxWidth: '80%',
  },
  eligibilityNote: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 10,
    fontWeight: '800',
    marginTop: 10,
    letterSpacing: 1,
  },
  applyButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  applyButtonText: {
    color: '#000',
    fontSize: 14,
    fontWeight: 'bold',
  },
  bannerGraphic: {
    position: 'absolute',
    right: -20,
    bottom: -20,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  metricMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 4
  },
  comingSoonBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
  },
  comingSoonText: {
    color: '#FFD700',
    fontSize: 7,
    fontWeight: '900',
    letterSpacing: 0.5
  },
  bigPayoutBanner: {
    marginHorizontal: 20,
    marginTop: 24,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  bigPayoutGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    gap: 16
  },
  payoutIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  payoutTextContainer: {
    flex: 1
  },
  payoutTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2
  },
  payoutSubtitle: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginBottom: 16,
    opacity: 0.6,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginBottom: 16,
    opacity: 0.6,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 32,
  },
  statCard: {
    width: (width - 52) / 2,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
  },
  statIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 12,
    marginTop: 4,
  },
  toolItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 12,
  },
  toolLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  toolIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  toolName: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  toolDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  streamList: {
    marginBottom: 24,
  },
  streamItem: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 16, 
    borderRadius: 20, 
    borderWidth: 1,
    gap: 12,
    marginBottom: 12
  },
  streamIcon: { 
    width: 44, 
    height: 44, 
    borderRadius: 14, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  streamInfo: { 
    flex: 1 
  },
  streamHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2
  },
  streamName: { 
    fontSize: 15, 
    fontWeight: 'bold' 
  },
  streamDesc: { 
    fontSize: 12 
  },
  comingSoonBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
  },
  comingSoonText: {
    color: '#FFD700',
    fontSize: 7,
    fontWeight: '900',
    letterSpacing: 0.5
  },
  footer: {
    marginTop: 40,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1,
  },
  toolRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toolMetricText: {
    fontSize: 12,
    fontWeight: '900',
    marginRight: 8,
  },
  betaBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(123, 47, 255, 0.2)',
    marginRight: 8,
    overflow: 'hidden'
  },
  betaText: {
    color: '#7B2FFF',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 51, 153, 0.1)',
    marginRight: 8,
    gap: 4
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF3399'
  },
  liveText: {
    color: '#FF3399',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  rulesContainer: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  ruleRow: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  ruleText: {
    fontSize: 13,
    lineHeight: 18,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  syncTimeMini: {
    fontSize: 8,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: -8,
    marginBottom: 8,
    opacity: 0.6,
  },
  bigPayoutCard: {
    borderRadius: 32,
    overflow: 'hidden',
    marginBottom: 32,
    elevation: 8,
    shadowColor: '#FFA500',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
  },
  bigPayoutGradient: {
    padding: 24,
    gap: 12,
  },
  payoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  payoutBadge: {
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  payoutBadgeText: {
    color: '#FFD700',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  payoutTitle: {
    color: '#000',
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -1,
  },
  payoutSubtitle: {
    color: 'rgba(0,0,0,0.7)',
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '600',
  },
  payoutFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  payoutCallToAction: {
    color: '#000',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
});

export default CreatorPortalScreen;
