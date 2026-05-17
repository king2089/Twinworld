import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Dimensions, 
  Image,
  ActivityIndicator,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../store/useAuthStore';
import { useVideoStore } from '../store/useVideoStore';
import { useWalletStore } from '../store/useWalletStore';
import { useTheme } from '../hooks/useTheme';

const { width, height } = Dimensions.get('window');

const StoryAIScreen = ({ navigation }) => {
  const { vibe, colors, isDark } = useTheme();
  const { user, profile } = useAuthStore();
  const stats = useVideoStore(state => state?.profileStats);
  const storyAiEarnings = useWalletStore(state => state?.storyAiEarnings ?? 0);
  const adManifestCount = useWalletStore(state => state?.adManifestCount ?? 0);
  const fetchWallet = useWalletStore(state => state?.fetchWallet);
  
  const [activeTab, setActiveTab] = useState('insights');
  const [isLoading, setIsLoading] = useState(true);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    if (user?.id) fetchWallet(user.id);
    // Neural Initialization
    setTimeout(() => setIsLoading(false), 1200);
  }, [user?.id]);

  const formatReach = (num) => {
    if (!num) return '0';
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  };

  const renderStatCard = (label, value, icon, color) => (
    <BlurView intensity={20} tint="dark" style={styles.statCard}>
      <View style={[styles.statIconWrapper, { backgroundColor: color + '22' }]}>
        <MaterialCommunityIcons name={icon} size={20} color={color} />
      </View>
      <View>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </View>
    </BlurView>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="light-content" />
      <LinearGradient 
        colors={['#050510', '#100510']} 
        style={StyleSheet.absoluteFill} 
      />
      
      {/* Background Orbs */}
      <View style={[styles.orb, { top: -100, left: -100, backgroundColor: vibe.primary + '15' }]} />
      <View style={[styles.orb, { bottom: -100, right: -100, backgroundColor: vibe.secondary + '15' }]} />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity 
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.goBack(); }}
            style={styles.backBtn}
          >
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>STORY AI</Text>
            <View style={styles.statusBadge}>
              <View style={[styles.statusDot, { backgroundColor: '#34C759' }]} />
              <Text style={styles.statusText}>ACTIVE FREQUENCY</Text>
            </View>
          </View>
          <TouchableOpacity 
            style={styles.helpBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setShowHelp(true);
            }}
          >
            <Ionicons name="help-circle-outline" size={24} color="rgba(255,255,255,0.6)" />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {/* Earnings Overview */}
          <LinearGradient
            colors={[vibe.secondary, vibe.primary]}
            start={{x: 0, y: 0}}
            end={{x: 1, y: 1}}
            style={styles.earningsCard}
          >
            <View style={styles.earningsHeader}>
              <Text style={styles.earningsTitle}>MANIFESTED REVENUE</Text>
              <MaterialCommunityIcons name="molecule" size={24} color="rgba(255,255,255,0.6)" />
            </View>
            <Text style={styles.earningsValue}>${storyAiEarnings.toFixed(2)}</Text>
            <View style={styles.earningsFooter}>
              <View style={styles.trendRow}>
                <Ionicons name="trending-up" size={16} color="#00FF99" />
                <Text style={styles.trendText}>+12.4% THIS SYNC</Text>
              </View>
              <TouchableOpacity 
                style={styles.withdrawBtn}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                  navigation.navigate('CreatorMonetization');
                }}
              >
                <Text style={styles.withdrawText}>WITHDRAW</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>

          <View style={styles.statsRow}>
            {renderStatCard('AD SYNCED', adManifestCount.toString(), 'sync', vibe.primary)}
            {renderStatCard('NEURAL REACH', formatReach(stats?.views || 0), 'pulse', vibe.secondary)}
          </View>

          {/* Configuration Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>AI CALIBRATION</Text>
            <BlurView intensity={20} tint="dark" style={styles.configCard}>
              <View style={styles.configItem}>
                <View style={styles.configLeft}>
                  <MaterialCommunityIcons name="brain" size={22} color={vibe.primary} />
                  <View>
                    <Text style={styles.configLabel}>Adaptive Ad Insertion</Text>
                    <Text style={styles.configDesc}>AI intelligently places ads in your vibes</Text>
                  </View>
                </View>
                <View style={[styles.toggleActive, { backgroundColor: vibe.primary }]} />
              </View>
              <View style={styles.divider} />
              <View style={styles.configItem}>
                <View style={styles.configLeft}>
                  <MaterialCommunityIcons name="security" size={22} color={vibe.accent} />
                  <View>
                    <Text style={styles.configLabel}>Safe Content Shield</Text>
                    <Text style={styles.configDesc}>Ensures only top-tier ads manifest</Text>
                  </View>
                </View>
                <View style={[styles.toggleActive, { backgroundColor: vibe.primary }]} />
              </View>
            </BlurView>
          </View>

          {/* Guidelines Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>COMMUNITY PROTOCOLS</Text>
            <BlurView intensity={10} tint="dark" style={styles.guidelineCard}>
              <View style={styles.guidelineItem}>
                <Ionicons name="checkmark-circle" size={18} color="#34C759" />
                <Text style={styles.guidelineText}>Maintain high neural resonance (Guidelines)</Text>
              </View>
              <View style={styles.guidelineItem}>
                <Ionicons name="checkmark-circle" size={18} color="#34C759" />
                <Text style={styles.guidelineText}>Minimum 1 story manifestation per week</Text>
              </View>
              <View style={styles.guidelineItem}>
                <Ionicons name="checkmark-circle" size={18} color="#34C759" />
                <Text style={styles.guidelineText}>Authenticated identity verified</Text>
              </View>
            </BlurView>
          </View>
        </ScrollView>
      </SafeAreaView>

      {isLoading && (
        <BlurView intensity={100} tint="dark" style={StyleSheet.absoluteFill}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#7B2FFF" />
            <Text style={styles.loadingText}>SYNCHRONIZING STORY AI...</Text>
          </View>
        </BlurView>
      )}

      {showHelp && (
        <BlurView intensity={90} tint="dark" style={StyleSheet.absoluteFill}>
          <SafeAreaView style={styles.helpContainer}>
            <View style={styles.helpHeader}>
              <Text style={styles.helpTitle}>NEURAL GUIDE</Text>
              <TouchableOpacity onPress={() => setShowHelp(false)}>
                <Ionicons name="close" size={28} color="#fff" />
              </TouchableOpacity>
            </View>
            
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.helpScroll}>
              <View style={styles.helpSection}>
                <MaterialCommunityIcons name="molecule" size={32} color="#00CCFF" />
                <Text style={styles.helpHeading}>What is Story AI?</Text>
                <Text style={styles.helpPara}>
                  Story AI is your professional monetization node. It intelligently synchronizes non-intrusive ads into your manifestations, allowing you to earn high-fidelity rewards while maintaining your vibe's aesthetic.
                </Text>
              </View>

              <View style={styles.helpSection}>
                <MaterialCommunityIcons name="flash" size={32} color="#FF3399" />
                <Text style={styles.helpHeading}>How to Earn?</Text>
                <Text style={styles.helpPara}>
                  1. Manifest a Story in the capture node.{"\n"}
                  2. Toggle "STORY AI" before syncing.{"\n"}
                  3. AI attributes ad-revenue based on views and resonance.{"\n"}
                  4. Revenue manifests in your Neural Wallet.
                </Text>
              </View>

              <View style={styles.helpSection}>
                <MaterialCommunityIcons name="security" size={32} color="#FFD700" />
                <Text style={styles.helpHeading}>Requirements</Text>
                <Text style={styles.helpPara}>
                  Professional AI access requires 20,000+ followers and 100,000+ views. Maintain high resonance and follow community protocols to keep your AI node active.
                </Text>
              </View>

              <TouchableOpacity 
                style={styles.closeHelpBtn}
                onPress={() => setShowHelp(false)}
              >
                <Text style={styles.closeHelpText}>ACKNOWLEDGE PROTOCOL</Text>
              </TouchableOpacity>
            </ScrollView>
          </SafeAreaView>
        </BlurView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15
  },
  backBtn: { width: 44, height: 44, justifyContent: 'center' },
  headerTitleContainer: { alignItems: 'center' },
  headerTitle: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 4 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { color: 'rgba(255,255,255,0.4)', fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  helpBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'flex-end' },
  
  scrollContent: { paddingHorizontal: 20, paddingBottom: 100 },
  
  earningsCard: { 
    borderRadius: 30, 
    padding: 25, 
    marginTop: 20,
    shadowColor: '#7B2FFF',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10
  },
  earningsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  earningsTitle: { color: 'rgba(255,255,255,0.7)', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  earningsValue: { color: '#fff', fontSize: 36, fontWeight: '900', marginVertical: 15 },
  earningsFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  trendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trendText: { color: '#00FF99', fontSize: 10, fontWeight: '900' },
  withdrawBtn: { backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 15, paddingVertical: 8, borderRadius: 15 },
  withdrawText: { color: '#fff', fontSize: 10, fontWeight: '900' },
  
  statsRow: { flexDirection: 'row', gap: 15, marginTop: 20 },
  statCard: { flex: 1, borderRadius: 25, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  statIconWrapper: { width: 36, height: 36, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  statValue: { color: '#fff', fontSize: 16, fontWeight: '900' },
  statLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  
  section: { marginTop: 35 },
  sectionTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 15 },
  configCard: { borderRadius: 25, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  configItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20 },
  configLeft: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  configLabel: { color: '#fff', fontSize: 14, fontWeight: '700' },
  configDesc: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '500', marginTop: 2 },
  toggleActive: { width: 44, height: 24, borderRadius: 12, backgroundColor: '#00CCFF', padding: 2 }, // Placeholder for toggle
  divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.05)', marginHorizontal: 20 },
  
  guidelineCard: { borderRadius: 25, padding: 20, gap: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  guidelineItem: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  guidelineText: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '500' },
  
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 20 },
  loadingText: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 3 },
  orb: { position: 'absolute', width: 300, height: 300, borderRadius: 150, zIndex: 0 },
  
  helpContainer: { flex: 1, padding: 30 },
  helpHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30 },
  helpTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 4 },
  helpScroll: { paddingBottom: 50 },
  helpSection: { marginBottom: 35, gap: 12 },
  helpHeading: { color: '#fff', fontSize: 18, fontWeight: '800' },
  helpPara: { color: 'rgba(255,255,255,0.6)', fontSize: 14, lineHeight: 22, fontWeight: '500' },
  closeHelpBtn: { backgroundColor: '#fff', height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', marginTop: 20 },
  closeHelpText: { color: '#000', fontSize: 12, fontWeight: '900', letterSpacing: 2 }
});

export default StoryAIScreen;
