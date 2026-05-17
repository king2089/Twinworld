import React from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  ScrollView, 
  Dimensions,
  Image,
  StatusBar,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useTheme } from '../hooks/useTheme';
import { useHapticStore } from '../services/hapticService';
import { NeuralBlur } from '../components/NeuralBlur';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../store/useAuthStore';
import { useCreatorStore } from '../store/useCreatorStore';

const { width } = Dimensions.get('window');

const ArtistPortalScreen = ({ navigation }) => {
  const { colors, isDark, vibe } = useTheme();
  const profile = useAuthStore(state => state?.profile);
  const triggerHaptic = useHapticStore.getState().trigger;
  const achievements = useCreatorStore(state => state?.achievements ?? []);

  const isArchitect = achievements.some(a => a.type === 'vibe_architect');

  const ArtistTool = ({ icon, name, desc, action, badge = null, iconType = 'ionicons' }) => (
    <TouchableOpacity 
      style={[styles.toolItem, { backgroundColor: colors.surface, borderColor: vibe.primary + '22' }]}
      onPress={() => {
        triggerHaptic('medium');
        action();
      }}
    >
      <View style={styles.toolLeft}>
        <View style={[styles.toolIcon, { backgroundColor: vibe.primary + '11' }]}>
          {iconType === 'ionicons' ? (
            <Ionicons name={icon} size={22} color={vibe.primary} />
          ) : (
            <MaterialCommunityIcons name={icon} size={22} color={vibe.primary} />
          )}
        </View>
        <View>
          <Text style={[styles.toolName, { color: colors.textPrimary }]}>{name}</Text>
          <Text style={[styles.toolDesc, { color: colors.textSecondary }]}>{desc}</Text>
        </View>
      </View>
      <View style={styles.toolRight}>
        {badge}
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={[vibe.primary, vibe.secondary, '#000']}
        style={StyleSheet.absoluteFill}
        start={{x: 0, y: 0}}
        end={{x: 1, y: 1}}
      />
      
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <NeuralBlur intensity={20} tint="dark" style={styles.backBlur}>
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </NeuralBlur>
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>ARTIST PORTAL</Text>
          <View style={{ width: 44 }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          {/* Identity Card - v3.0.0 Manifest */}
          <LinearGradient
            colors={[vibe.primary, vibe.secondary]}
            start={{x: 0, y: 0}}
            end={{x: 1, y: 1}}
            style={[styles.identityCard, { shadowColor: vibe.primary }]}
          >
            <View style={styles.identityContent}>
              <View style={styles.avatarContainer}>
                <Image 
                  source={{ uri: profile?.avatar_url || 'https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/public/system_assets/twin_placeholder.png' }} 
                  style={styles.avatar} 
                />
                <View style={styles.verifiedBadge}>
                  <Ionicons name="checkmark-circle" size={16} color="#fff" />
                </View>
              </View>
              <View style={styles.identityText}>
                <Text style={styles.artistName}>{profile?.full_name || profile?.username || 'Twin Artist'}</Text>
                <Text style={styles.artistType}>{profile?.artist_type || 'Neural Artist'}</Text>
                <View style={styles.archetypeBadge}>
                  <Text style={styles.archetypeText}>VIBE ARCHITECT</Text>
                </View>
              </View>
            </View>
            <View style={styles.identityGraphic} />
          </LinearGradient>

          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>BROADCASTING</Text>
          <ArtistTool 
            icon="radio-outline" 
            name="Artist Radio" 
            desc="Broadcast your neural frequency" 
            action={() => navigation.navigate('ArtistRadio')}
            badge={
              <View style={[styles.liveBadge, { borderColor: vibe.primary, backgroundColor: vibe.primary + '11' }]}>
                <View style={[styles.liveDot, { backgroundColor: vibe.primary }]} />
                <Text style={[styles.liveText, { color: vibe.primary }]}>LIVE</Text>
              </View>
            }
          />

          <ArtistTool 
            icon="pulse-outline" 
            name="Frequency Pulse" 
            desc="Real-time resonance monitor" 
            action={() => navigation.navigate('FrequencyPulse')}
          />

          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>SYNTHESIS LAB</Text>
          <ArtistTool 
            icon="brain" 
            iconType="material"
            name="Neural Lab (AI)" 
            desc="Synthesize scripts, voices & video" 
            action={() => navigation.navigate('NeuralLab')}
            badge={
              <NeuralBlur intensity={10} style={styles.betaBadge}>
                <Text style={[styles.betaText, { color: vibe.primary }]}>BETA</Text>
              </NeuralBlur>
            }
          />

          <ArtistTool 
            icon="color-wand-outline" 
            name="Vibe Studio" 
            desc="Spatial filters & depth nodes" 
            action={() => navigation.navigate('CreatorStudio')}
          />

          {Platform.OS === 'ios' && (
            <>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>IDENTITY SYNC</Text>
              <ArtistTool 
                icon="apple" 
                iconType="material"
                name="Apple Music Sync" 
                desc="Synchronize your musical manifest" 
                action={() => navigation.navigate('AppleMusicLink')}
                badge={
                  <Text style={[styles.toolMetricText, { color: profile?.apple_music_connected ? '#FF2D55' : colors.textMuted }]}>
                    {profile?.apple_music_connected ? 'SYNCED' : 'PENDING'}
                  </Text>
                }
              />
            </>
          )}

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textMuted }]}>Twin World Artist Protocol v2.0</Text>
          </View>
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
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  identityCard: {
    borderRadius: 24,
    padding: 24,
    marginBottom: 32,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#7B2FFF',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
  },
  identityContent: {
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 2,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: '#fff',
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#00CCFF',
    borderRadius: 10,
    padding: 2,
    borderWidth: 2,
    borderColor: '#fff',
  },
  identityText: {
    marginLeft: 20,
    flex: 1,
  },
  artistName: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '900',
  },
  artistType: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 2,
  },
  archetypeBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 8,
  },
  archetypeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  identityGraphic: {
    position: 'absolute',
    right: -20,
    top: -20,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginBottom: 16,
    opacity: 0.6,
    marginTop: 8,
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
    flex: 1,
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
  toolRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toolMetricText: {
    fontSize: 10,
    fontWeight: '900',
    marginRight: 4,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginRight: 8,
    gap: 4
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  liveText: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1
  },
  betaBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(0, 204, 255, 0.1)',
    marginRight: 8,
    overflow: 'hidden'
  },
  betaText: {
    color: '#00CCFF',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1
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
});

export default ArtistPortalScreen;
