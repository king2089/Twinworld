import i18n from '../i18n';
import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Switch, 
  ScrollView, 
  Dimensions,
  Platform
} from 'react-native';
import * as Reanimated from 'react-native-reanimated';
const { useSharedValue, useAnimatedStyle, withSpring, withTiming, runOnJS } = Reanimated;
import Animated from 'react-native-reanimated';
import { NeuralBlur } from './NeuralBlur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../store/useAuthStore';
import { useNeuralStore } from '../store/useNeuralStore';
import { useTheme } from '../hooks/useTheme';
import { NEURAL_CONFIG } from '../config/neuralConfig';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const NeuralRenderingHub = ({ visible, onClose }) => {
  const { vibe } = useTheme();
  const authProfile = useAuthStore(state => state?.profile);
  const updateProfile = useAuthStore(state => state?.updateProfile);
  const neuralConfig = useNeuralStore(state => state?.config);
  const updateNeuralConfig = useNeuralStore(state => state?.updateConfig);
  const [activeTab, setActiveTab] = useState('fidelity');

  const translateY = useSharedValue(SCREEN_HEIGHT);
  const opacity = useSharedValue(0);

  const [isReallyVisible, setIsReallyVisible] = useState(visible);

  useEffect(() => {
    if (visible) {
      setIsReallyVisible(true);
      translateY.value = withSpring(0, { damping: 20, stiffness: 120 });
      opacity.value = withTiming(1, { duration: 300 });
    } else {
      translateY.value = withTiming(SCREEN_HEIGHT, { duration: 300 });
      opacity.value = withTiming(0, { duration: 300 }, (finished) => {
        if (finished) runOnJS(setIsReallyVisible)(false);
      });
    }
  }, [visible]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }]
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: opacity.value
  }));

  if (!isReallyVisible) return null;

  const RenderingToggle = ({ label, icon, field, description }) => (
    <TouchableOpacity 
      style={styles.toggleRow} 
      activeOpacity={0.7}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        updateProfile({ [field]: !authProfile?.[field] });
      }}
    >
      <View style={styles.toggleInfo}>
        <View style={[styles.iconCircle, { backgroundColor: authProfile?.[field] ? vibe.primary + '22' : 'rgba(255,255,255,0.05)' }]}>
          <MaterialCommunityIcons name={icon} size={20} color={authProfile?.[field] ? vibe.primary : 'rgba(255,255,255,0.4)'} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.toggleLabel}>{label}</Text>
          {description && <Text style={styles.toggleDesc}>{description}</Text>}
        </View>
      </View>
      <Switch
        trackColor={{ false: '#333', true: vibe.primary + '88' }}
        thumbColor={authProfile?.[field] ? vibe.primary : '#f4f3f4'}
        ios_backgroundColor="#3e3e3e"
        onValueChange={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          updateProfile({ [field]: !authProfile?.[field] });
        }}
        value={!!authProfile?.[field]}
      />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container} pointerEvents={visible ? 'auto' : 'none'}>
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} activeOpacity={1} />
      </Animated.View>
      
      <Animated.View style={[styles.contentContainer, animatedStyle]}>
        <NeuralBlur
          intensity={Platform.OS === 'ios' ? 80 : 36}
          tint="dark"
          style={styles.blur}
          solid={Platform.OS === 'android'}
        />
        <View style={[styles.content, { height: SCREEN_HEIGHT * 0.85 }]}>
           <View style={styles.topHeader}>
            <View style={styles.engineBadge}>
              <View style={[styles.pulseDot, { backgroundColor: vibe.primary }]} />
              <Text style={styles.engineText}>{i18n.t('neural_engine_v3_1')}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          <View style={styles.heroSection}>
             <Text style={styles.mainTitle}>{i18n.t('rendering')}</Text>
             <TouchableOpacity style={styles.backLink} onPress={onClose}>
                <MaterialCommunityIcons name="chevron-left" size={20} color={vibe.primary} />
                <Text style={[styles.backText, { color: vibe.primary }]}>{i18n.t('return_to_hub')}</Text>
             </TouchableOpacity>
          </View>

          <View style={styles.tabBar}>
            {['FIDELITY', 'SPATIAL', 'ENGINE'].map(tab => {
              const isActive = activeTab === tab.toLowerCase();
              return (
                <TouchableOpacity 
                  key={tab} 
                  style={[styles.tab, isActive && { borderBottomColor: vibe.primary, borderBottomWidth: 2 }]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setActiveTab(tab.toLowerCase());
                  }}
                >
                  <Text style={[styles.tabText, isActive && { color: vibe.primary, opacity: 1 }]}>{tab}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <ScrollView 
            showsVerticalScrollIndicator={false} 
            contentContainerStyle={styles.scrollContent}
          >
             {activeTab === 'fidelity' && (
               <View>
                 <Text style={styles.sectionTitle}>{i18n.t('resolution_lighting')}</Text>
                 <View style={styles.qualityGrid}>
                    {['LOW', 'MID', 'HIGH', 'ULTRA 4K'].map(mode => {
                      let quality = mode.toLowerCase();
                      if (mode === 'ULTRA 4K') quality = 'ultra_4k';
                      if (mode === 'MID') quality = 'medium';
                      const isActive = authProfile?.rendering_quality === quality;
                      return (
                        <TouchableOpacity 
                          key={mode} 
                          style={[
                            styles.qualityBtn, 
                            isActive && { backgroundColor: vibe.primary, borderColor: vibe.primary }
                          ]}
                          onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                            updateProfile({ rendering_quality: quality });
                          }}
                        >
                          <Text style={[
                            styles.qualityText,
                            isActive && { color: '#fff', fontWeight: '900', opacity: 1 }
                          ]}>{mode}</Text>
                        </TouchableOpacity>
                      );
                    })}
                 </View>

                 <View style={styles.togglesContainer}>
                    <RenderingToggle 
                      label="Ray Tracing Simulation" 
                      icon="ray-start-arrow" 
                      field="ray_tracing_enabled" 
                      description="Simulate real-time photon bounce for metallic surfaces."
                    />
                    <RenderingToggle 
                      label="Realistic Glow" 
                      icon="auto-fix" 
                      field="realistic_glow_enabled" 
                      description="Holographic edge bloom and light diffusion."
                    />
                    <RenderingToggle 
                      label="Dynamic Reflections" 
                      icon="reflect-horizontal" 
                      field="dynamic_body_reflections" 
                      description="Real-time body reflections in screen-space containers."
                    />
                 </View>
               </View>
             )}

             {activeTab === 'spatial' && (
               <View>
                 <Text style={styles.sectionTitle}>{i18n.t('dimensionality')}</Text>
                 <View style={styles.togglesContainer}>
                    <RenderingToggle 
                      label="Light Up Your Moments" 
                      icon="lightning-bolt" 
                      field="light_up_moments" 
                      description="Cinematic edge-glow aura for the Command Hub." 
                    />
                    <RenderingToggle 
                      label="3D UI Depth" 
                      icon="cube-outline" 
                      field="ui_depth_enabled" 
                      description="Dynamic parallax depth for interface elements."
                    />
                    <RenderingToggle 
                      label="Spatial 3D UI" 
                      icon="cube-scan" 
                      field="spatial_ui_enabled" 
                      description="Holographic projection of interaction layers."
                    />
                 </View>

                 <Text style={[styles.sectionTitle, { marginTop: 20 }]}>{i18n.t('3d_ui_parallax_strength_l_to_r')}</Text>
                 <View style={styles.sliderRow}>
                   {[
                     { label: 'LOW', value: 0.2 },
                     { label: 'MID', value: 0.5 },
                     { label: 'HIGH', value: 0.8 },
                   ].map((step) => {
                     const active = (neuralConfig?.THREE_D_UI?.parallax_strength ?? NEURAL_CONFIG.THREE_D_UI.parallax_strength) === step.value;
                     return (
                       <TouchableOpacity
                         key={step.label}
                         style={[styles.qualityBtn, active && { backgroundColor: vibe.primary, borderColor: vibe.primary }]}
                         onPress={() => {
                           Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                           updateNeuralConfig('THREE_D_UI', { parallax_strength: step.value });
                           updateProfile({ spatial_ui_enabled: true });
                         }}
                       >
                         <Text style={[styles.qualityText, active && { color: '#fff', opacity: 1 }]}>{step.label}</Text>
                       </TouchableOpacity>
                     );
                   })}
                 </View>

                 <Text style={[styles.sectionTitle, { marginTop: 16 }]}>TILT & DEPTH</Text>
                 <View style={styles.sliderRow}>
                   {[
                     { label: 'SHALLOW', tilt: 0.25, depth: 10 },
                     { label: 'BALANCED', tilt: 0.5, depth: 20 },
                     { label: 'DEEP', tilt: 0.85, depth: 40 },
                   ].map((preset) => {
                     const threeD = neuralConfig?.THREE_D_UI;
                     const active = threeD?.tilt_sensitivity === preset.tilt && threeD?.depth_factor === preset.depth;
                     return (
                       <TouchableOpacity
                         key={preset.label}
                         style={[styles.qualityBtn, active && { backgroundColor: vibe.primary, borderColor: vibe.primary }]}
                         onPress={() => {
                           Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                           updateNeuralConfig('THREE_D_UI', {
                             tilt_sensitivity: preset.tilt,
                             depth_factor: preset.depth,
                             spatial_interaction_active: true,
                           });
                           updateProfile({ spatial_ui_enabled: true, three_d_ui_active: true });
                         }}
                       >
                         <Text style={[styles.qualityText, active && { color: '#fff', opacity: 1 }]}>{preset.label}</Text>
                       </TouchableOpacity>
                     );
                   })}
                 </View>
               </View>
             )}

             {activeTab === 'engine' && (
               <View>
                 <Text style={styles.sectionTitle}>{i18n.t('system_telemetry')}</Text>
                 <View style={styles.telemetryCard}>
                    <View style={styles.teleRow}>
                      <Text style={styles.teleLabel}>{i18n.t('active_branch')}</Text>
                      <Text style={[styles.teleValue, { color: vibe.primary }]}>{i18n.t('production_sync')}</Text>
                    </View>
                    <View style={styles.teleRow}>
                      <Text style={styles.teleLabel}>{i18n.t('version_identity')}</Text>
                      <Text style={styles.teleValue}>{i18n.t('v3_1_0')}</Text>
                    </View>
                    <View style={styles.teleRow}>
                      <Text style={styles.teleLabel}>{i18n.t('renderer')}</Text>
                      <Text style={styles.teleValue}>{i18n.t('spectral_v2')}</Text>
                    </View>
                    <View style={styles.teleRow}>
                      <Text style={styles.teleLabel}>{i18n.t('fps_limit')}</Text>
                      <Text style={styles.teleValue}>{authProfile?.fps_limit || 60} FPS</Text>
                    </View>
                 </View>
                 
                 <View style={styles.secureFooter}>
                    <MaterialCommunityIcons name="shield-check" size={20} color={vibe.primary} />
                    <Text style={[styles.secureText, { color: vibe.primary }]}>{i18n.t('neural_frequency_secure')}</Text>
                 </View>
               </View>
             )}

             <View style={styles.manifestFooter}>
                <Text style={styles.manifestText}>MANIFESTED BY TWIN WORLD • {(authProfile?.username || 'SYSTEM').toUpperCase()}</Text>
             </View>
          </ScrollView>
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { ...StyleSheet.absoluteFillObject, zIndex: 9999 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  contentContainer: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  blur: { ...StyleSheet.absoluteFillObject, borderTopLeftRadius: 40, borderTopRightRadius: 40 },
  content: {
    backgroundColor: 'rgba(5, 5, 15, 0.85)',
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    paddingTop: 20,
    paddingHorizontal: 20,
    overflow: 'hidden'
  },
  topHeader: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: 20,
    paddingHorizontal: 10
  },
  engineBadge: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: 'rgba(255,255,255,0.05)', 
    paddingHorizontal: 12, 
    paddingVertical: 6, 
    borderRadius: 20,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  pulseDot: { width: 6, height: 6, borderRadius: 3 },
  engineText: { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  closeBtn: { 
    width: 36, 
    height: 36, 
    borderRadius: 18, 
    backgroundColor: 'rgba(255,255,255,0.1)', 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  heroSection: { 
    marginBottom: 30,
    paddingHorizontal: 10
  },
  mainTitle: { 
    color: '#fff', 
    fontSize: 40, 
    fontWeight: '900', 
    letterSpacing: -1,
    marginBottom: 5
  },
  backLink: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginLeft: -4
  },
  backText: { fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  tabBar: { 
    flexDirection: 'row', 
    gap: 25, 
    marginBottom: 20, 
    borderBottomWidth: 1, 
    borderBottomColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 10
  },
  tab: { paddingVertical: 12 },
  tabText: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 1.5, opacity: 0.3 },
  scrollContent: { 
    paddingBottom: 60,
    paddingHorizontal: 10
  },
  sectionTitle: { 
    color: 'rgba(255,255,255,0.3)', 
    fontSize: 10, 
    fontWeight: '900', 
    letterSpacing: 2, 
    marginBottom: 15, 
    marginTop: 10 
  },
  qualityGrid: { 
    flexDirection: 'row', 
    flexWrap: 'wrap',
    gap: 10, 
    marginBottom: 25 
  },
  qualityBtn: { 
    flex: 1, 
    minWidth: '22%',
    height: 44, 
    borderRadius: 12, 
    backgroundColor: 'rgba(255,255,255,0.05)', 
    justifyContent: 'center', 
    alignItems: 'center', 
    borderWidth: 1, 
    borderColor: 'rgba(255,255,255,0.1)' 
  },
  qualityText: { color: '#fff', fontSize: 10, fontWeight: '800', opacity: 0.4 },
  sliderRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  togglesContainer: { gap: 12 },
  toggleRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    padding: 16, 
    backgroundColor: 'rgba(255,255,255,0.03)', 
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  toggleInfo: { flexDirection: 'row', alignItems: 'center', gap: 15, flex: 1 },
  iconCircle: { 
    width: 36, 
    height: 36, 
    borderRadius: 12, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  toggleLabel: { color: '#fff', fontSize: 15, fontWeight: '800' },
  toggleDesc: { color: 'rgba(255,255,255,0.3)', fontSize: 10, marginTop: 2 },
  telemetryCard: { 
    backgroundColor: 'rgba(255,255,255,0.03)', 
    borderRadius: 20, 
    padding: 20, 
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  teleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  teleLabel: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  teleValue: { color: '#fff', fontSize: 12, fontWeight: '800' },
  secureFooter: { 
    marginTop: 20, 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'center', 
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.02)',
    padding: 15,
    borderRadius: 15
  },
  secureText: { fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  manifestFooter: { marginTop: 40, alignItems: 'center' },
  manifestText: { color: 'rgba(255,255,255,0.15)', fontSize: 9, fontWeight: '900', letterSpacing: 1.5 }
});

export default NeuralRenderingHub;
