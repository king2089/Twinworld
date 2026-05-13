import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Dimensions, 
  TouchableOpacity, 
  ScrollView, 
  Image, 
  Animated, 
  StatusBar 
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../hooks/useTheme';
import { supabase } from '../utils/supabase';
import { useAuthStore } from '../store/useAuthStore';
import { SYSTEM_SETTINGS } from '../config/systemSettings';
import { SOFTWARE_VERSION } from '../config/softwareVersion';

const { width, height } = Dimensions.get('window');

const StudioScreen = ({ navigation }) => {
  const { colors, isDark } = useTheme();
  const { user } = useAuthStore();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState('drafts');
  const [status, setStatus] = useState({ unlocked: false, follower_count: 0, remaining: 0 });
  const [nodes, setNodes] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    fetchStatus();
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 600, useNativeDriver: true })
    ]).start();
  }, []);

  const isOwner = user?.id === SYSTEM_SETTINGS.OWNER_ID;

  const fetchStatus = async () => {
    try {
      const [statusRes, nodesRes] = await Promise.all([
        supabase.rpc('get_neural_studio_status'),
        supabase.rpc('get_creative_nodes_status')
      ]);
      
      if (statusRes.error) throw statusRes.error;
      if (nodesRes.error) throw nodesRes.error;
      
      setStatus({
        ...statusRes.data,
        unlocked: isOwner || statusRes.data.unlocked
      });
      
      setNodes(nodesRes.data.map(node => ({
        ...node,
        unlocked: isOwner || node.unlocked
      })));
    } catch (err) {
      console.error('Error fetching studio status:', err);
    } finally {
      setLoading(false);
    }
  };

  const StudioCard = ({ node }) => (
    <TouchableOpacity 
      style={[
        styles.studioCard, 
        { 
          backgroundColor: 'rgba(255,255,255,0.03)', 
          borderColor: node.unlocked ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.05)',
          opacity: node.unlocked ? 1 : 0.6
        }
      ]}
      onPress={() => {
        if (!node.unlocked) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        } else {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }
      }}
    >
      <View style={[styles.cardIconContainer, { backgroundColor: (node.unlocked ? node.color : 'rgba(255,255,255,0.1)') + '22' }]}>
        <Ionicons name={node.unlocked ? node.icon : 'lock-closed'} size={24} color={node.unlocked ? node.color : 'rgba(255,255,255,0.4)'} />
      </View>
      <View style={styles.cardInfo}>
        <Text style={[styles.cardTitle, { color: node.unlocked ? '#fff' : 'rgba(255,255,255,0.4)' }]}>{node.title}</Text>
        <Text style={[styles.cardCount, { color: 'rgba(255,255,255,0.2)' }]}>
          {node.unlocked ? `${node.count} ITEMS` : `LOCKED [NEEDS ${node.remaining}]`}
        </Text>
      </View>
      {node.unlocked && <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.2)" />}
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={['#0a0a0a', '#000']}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>NEURAL <Text style={{ color: '#00CCFF' }}>STUDIO</Text></Text>
          <TouchableOpacity style={styles.headerAction} onPress={() => navigation.navigate('NeuralLab')}>
            <Ionicons name="sparkles" size={24} color="#FF3399" />
          </TouchableOpacity>
        </View>

        <Animated.ScrollView 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}
        >
          {!status.unlocked && !loading ? (
            <View style={styles.lockedHub}>
              <LinearGradient
                colors={['rgba(0, 204, 255, 0.1)', 'rgba(255, 51, 153, 0.1)']}
                style={styles.lockedGradient}
              />
              <Ionicons name="lock-closed" size={48} color="#FF3399" />
              <Text style={styles.lockedTitle}>STUDIO <Text style={{ color: '#00CCFF' }}>LOCKED</Text></Text>
              <Text style={styles.lockedDesc}>
                Neural Studio access requires a stronger frequency. Reach the threshold to unlock.
              </Text>
              
              <View style={styles.progressContainer}>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressText}>{status.follower_count} / {status.threshold || 10} FOLLOWERS</Text>
                  <Text style={styles.percentText}>{Math.round((status.follower_count / (status.threshold || 10)) * 100)}%</Text>
                </View>
                <View style={styles.progressBarBg}>
                  <LinearGradient 
                    colors={['#FF3399', '#00CCFF']} 
                    style={[styles.progressBarFill, { width: `${(status.follower_count / (status.threshold || 10)) * 100}%` }]}
                    start={{x: 0, y: 0}}
                    end={{x: 1, y: 1}}
                  />
                </View>
                <Text style={styles.remainingText}>{status.remaining} MORE NODES REQUIRED</Text>
              </View>

              <TouchableOpacity 
                style={styles.inviteBtn}
                onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}
              >
                <Text style={styles.inviteBtnText}>AMPLIFY FREQUENCY</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {/* Quick Actions */}
              <View style={styles.quickActions}>
                <TouchableOpacity 
                  style={styles.mainAction}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                    navigation.navigate('Camera');
                  }}
                >
                  <LinearGradient 
                    colors={['#FF3399', '#7B2FFF', '#00CCFF']} 
                    style={styles.actionGradient}
                    start={{x: 0, y: 0}}
                    end={{x: 1, y: 1}}
                  >
                    <Ionicons name="add" size={32} color="#fff" />
                    <Text style={styles.actionText}>NEW VIBE</Text>
                  </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.mainAction, { marginTop: 12 }]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    navigation.navigate('NeuralLab');
                  }}
                >
                  <BlurView intensity={20} tint="dark" style={styles.actionGradient}>
                    <Ionicons name="sparkles-outline" size={32} color="#00CCFF" />
                    <Text style={[styles.actionText, { color: '#00CCFF' }]}>NEURAL LAB (AI)</Text>
                  </BlurView>
                </TouchableOpacity>
              </View>

              {/* Neural Lens Selector */}
              <Text style={styles.sectionHeader}>NEURAL LENS EFFECTS</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.lensScroll}>
                {[
                  { id: 'ethereal', label: 'ETHEREAL', color: '#00CCFF', icon: 'cloud-outline' },
                  { id: 'cyber', label: 'CYBER PULSE', color: '#FF3399', icon: 'flash-outline' },
                  { id: 'bloom', name: 'BLOOM', color: '#FFD700', icon: 'flower-outline' },
                  { id: 'void', name: 'VOID', color: '#7B2FFF', icon: 'moon-outline' },
                ].map((lens) => (
                  <TouchableOpacity 
                    key={lens.id} 
                    style={[styles.lensPill, { borderColor: lens.color + '44', backgroundColor: lens.color + '11' }]}
                    onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
                  >
                    <Ionicons name={lens.icon} size={18} color={lens.color} />
                    <Text style={[styles.lensLabel, { color: lens.color }]}>{lens.label || lens.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.sectionHeader}>CREATIVE NODES</Text>
              {nodes.map((node, index) => (
                <StudioCard key={node.id || `node-${index}`} node={node} />
              ))}

              <Text style={[styles.sectionHeader, { marginTop: 32 }]}>RECENT ACTIVITY</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.recentScroll}>
                {[1, 2, 3].map((i) => (
                  <TouchableOpacity key={i} style={styles.recentItem}>
                    <View style={styles.recentThumbContainer}>
                      <Image source={{ uri: 'https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/public/system_assets/twin_placeholder.png' }} style={styles.recentThumb} />
                      <BlurView intensity={20} tint="dark" style={styles.recentOverlay}>
                        <Ionicons name="play" size={16} color="#fff" />
                      </BlurView>
                    </View>
                    <Text style={styles.recentLabel}>DRAFT_{i}42</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Neural Palette */}
              <View style={[styles.paletteCard, { backgroundColor: 'rgba(123, 47, 255, 0.05)', borderColor: 'rgba(123, 47, 255, 0.1)' }]}>
                <View style={styles.paletteHeader}>
                  <Ionicons name="color-palette-outline" size={20} color="#7B2FFF" />
                  <Text style={styles.paletteTitle}>NEURAL PALETTE</Text>
                </View>
                <Text style={styles.paletteDesc}>Synchronize your visual signature across the network.</Text>
                <TouchableOpacity style={[styles.paletteBtn, { backgroundColor: '#7B2FFF' }]}>
                  <Text style={styles.paletteBtnText}>CALIBRATE STYLE</Text>
                </TouchableOpacity>
              </View>
              
              <View style={styles.versionManifest}>
                <Text style={styles.versionText}>STUDIO NODE V{SOFTWARE_VERSION.version}</Text>
                <View style={[styles.versionDot, { backgroundColor: '#00CCFF' }]} />
              </View>
            </>
          )}
        </Animated.ScrollView>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    height: 60,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 3,
    color: '#fff',
  },
  headerAction: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 100,
  },
  quickActions: {
    marginBottom: 32,
  },
  mainAction: {
    height: 140,
    borderRadius: 24,
    overflow: 'hidden',
  },
  actionGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
    color: '#fff',
  },
  sectionHeader: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
    color: 'rgba(255,255,255,0.4)',
    marginBottom: 16,
  },
  studioCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 12,
  },
  cardIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lensScroll: {
    marginBottom: 32,
    marginHorizontal: -20,
    paddingHorizontal: 20,
  },
  lensPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 10,
    gap: 8,
  },
  lensLabel: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  cardInfo: {
    flex: 1,
    marginLeft: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  cardCount: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  recentScroll: {
    marginHorizontal: -20,
    paddingHorizontal: 20,
  },
  recentItem: {
    marginRight: 16,
    width: 100,
  },
  recentThumbContainer: {
    width: 100,
    height: 140,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#111',
    marginBottom: 8,
    position: 'relative',
  },
  recentThumb: {
    width: '100%',
    height: '100%',
  },
  recentOverlay: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recentLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.6)',
    textAlign: 'center',
  },
  paletteCard: {
    marginTop: 40,
    padding: 24,
    borderRadius: 24,
    borderWidth: 1,
  },
  paletteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  paletteTitle: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
    color: '#7B2FFF',
  },
  paletteDesc: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    lineHeight: 20,
    marginBottom: 20,
  },
  paletteBtn: {
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  paletteBtnText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
    color: '#fff',
  },
  lockedHub: {
    padding: 32,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    overflow: 'hidden',
    marginTop: 20,
  },
  lockedGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  lockedTitle: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 4,
    color: '#fff',
    marginTop: 24,
    marginBottom: 12,
  },
  lockedDesc: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 40,
  },
  progressContainer: {
    width: '100%',
    marginBottom: 40,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  progressText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    color: '#fff',
  },
  percentText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#00CCFF',
  },
  progressBarBg: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  remainingText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5,
    color: 'rgba(255,255,255,0.4)',
    textAlign: 'center',
  },
  inviteBtn: {
    width: '100%',
    height: 56,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  inviteBtnText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
    color: '#fff',
  },
  versionManifest: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 40, opacity: 0.3 },
  versionText: { color: '#fff', fontSize: 7, fontWeight: '900', letterSpacing: 2 },
  versionDot: { width: 3, height: 3, borderRadius: 1.5 },
});

export default StudioScreen;
