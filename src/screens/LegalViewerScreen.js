import i18n from '../i18n';
import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Spacing } from '../utils/theme';

const LegalViewerScreen = ({ navigation, route }) => {
  const { type } = route.params || { type: 'tos' };
  const insets = useSafeAreaInsets();

  const getContent = () => {
    switch (type) {
      case 'tos':
        return {
          title: 'TERMS OF SERVICE',
          subtitle: 'Dimensional Usage Protocol',
          color: '#FF3399',
          content: [
            { h: '1. Acceptance of Terms', p: 'By syncing your neural node with the Twin World 2.0 platform, you agree to abide by these Dimensional Usage Protocols.' },
            { h: '2. Identity Integrity', p: 'Users are responsible for maintaining the security of their Portal and all kinetic transmissions shared through their node.' },
            { h: '3. Content Frequency', p: 'Twin World 2.0 is a platform for authentic self-expression. You retain ownership of the vibrations you create, but grant us a license to sync them across the network.' },
            { h: '4. Neural Monetization', p: 'Earnings from vibe rewards are calculated based on verified engagement nodes. Payouts are established through our Stripe handshake and are subject to verification and minimum threshold protocols.' }
          ]
        };
      case 'privacy':
        return {
          title: 'PRIVACY POLICY',
          subtitle: 'Neural Data Encryption',
          color: '#00CCFF',
          content: [
            { h: '1. Data Collection', p: 'We collect kinetic data points to optimize your experience, including vibe intensity, story synchronizations, and neural links.' },
            { h: '2. Encryption Standard', p: 'All transmissions are encrypted at the frequency level. We do not sell your personal dimension to external entities.' },
            { h: '3. Your Control', p: 'You have full sovereignty over your data. You can disconnect your node or wipe your dimensional history at any time.' }
          ]
        };
      case 'guidelines':
        return {
          title: 'COMMUNITY RULES',
          subtitle: 'Neural Harmony Guidelines',
          color: '#7B2FFF',
          content: [
            { h: '1. Harmonic Resonance', p: 'Treat all other nodes with respect. Harassment or negative interference with another user\'s frequency is prohibited.' },
            { h: '2. Authentic Vibration', p: 'Do not impersonate other entities or spread distorted transmissions (misinformation).' },
            { h: '3. Safety First', p: 'Illegal content or transmissions that promote harm will result in immediate node termination.' }
          ]
        };
      default:
        return { title: 'LEGAL', subtitle: 'Twin World Protocol', color: '#fff', content: [] };
    }
  };

  const data = getContent();

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#0a0a0a', '#000']} style={StyleSheet.absoluteFill} />
      
      {/* Spatial Background Glows */}
      <View style={styles.auraContainer}>
        <View style={[styles.aura, { backgroundColor: data.color, top: -100, left: -100 }]} />
      </View>

      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <TouchableOpacity 
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.goBack();
          }} 
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={28} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>{data.title.split(' ')[0]} <Text style={{ color: data.color }}>{data.title.split(' ').slice(1).join(' ')}</Text></Text>
          <Text style={styles.headerSubtitle}>{data.subtitle}</Text>
        </View>
        <View style={styles.headerAction} />
      </View>

      <ScrollView 
        showsVerticalScrollIndicator={false} 
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
      >
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          {data.content.map((item, index) => (
            <View key={index} style={styles.section}>
              <Text style={[styles.sectionTitle, { color: data.color }]}>{item.h}</Text>
              <Text style={styles.sectionText}>{item.p}</Text>
              {index < data.content.length - 1 && <View style={styles.divider} />}
            </View>
          ))}
          
          <View style={styles.footer}>
            <Ionicons name="shield-checkmark" size={40} color={data.color} style={{ marginBottom: 15, opacity: 0.5 }} />
            <Text style={styles.footerText}>{i18n.t('last_calibration_may_2024')}</Text>

            <Text style={styles.footerSubtext}>{i18n.t('twin_world_security_protocol_v2_0')}</Text>
          </View>
        </BlurView>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  auraContainer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
    zIndex: 0,
  },
  aura: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    opacity: 0.1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 20,
    zIndex: 10,
  },
  backBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleContainer: {
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 4,
    textTransform: 'uppercase',
  },
  headerAction: {
    width: 44,
  },
  scrollContent: {
    padding: 20,
  },
  glassCard: {
    borderRadius: 32,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.02)',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '900',
    marginBottom: 12,
    letterSpacing: 1,
  },
  sectionText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '500',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginTop: 24,
  },
  footer: {
    marginTop: 40,
    alignItems: 'center',
    paddingTop: 40,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
  },
  footerText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  footerSubtext: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 10,
    marginTop: 4,
    fontWeight: '600',
  },
});

export default LegalViewerScreen;
