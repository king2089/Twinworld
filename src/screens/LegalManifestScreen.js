import i18n from '../i18n';
import React, { useEffect, useRef } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  ScrollView, 
  TouchableOpacity, 
  Animated, 
  Dimensions, 
  StatusBar,
  Share,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Markdown from 'react-native-markdown-display';
import * as Haptics from 'expo-haptics';

import { NeuralBlur } from '../components/NeuralBlur';
import { useTheme } from '../hooks/useTheme';
import { Spacing, Typography, BorderRadius } from '../utils/theme';

const { width, height } = Dimensions.get('window');

const LegalManifestScreen = ({ route, navigation }) => {
  const { title, content } = route.params || { title: 'LEGAL ARTIFACT', content: '' };
  const { colors, vibe } = useTheme();
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scanAnim = useRef(new Animated.Value(0)).current;
  const scrollY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(scanAnim, { toValue: height, duration: 4000, useNativeDriver: true }),
          Animated.timing(scanAnim, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      ).start()
    ]).start();
  }, []);

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Twin World Legal Manifest: ${title}\n\n${content.substring(0, 100)}...`,
        title: title
      });
    } catch (error) {
      console.error(error.message);
    }
  };

  const markdownStyles = {
    body: { color: '#fff', fontSize: 16, lineHeight: 24, fontFamily: Platform.OS === 'ios' ? 'Avenir Next' : 'sans-serif' },
    heading1: { color: vibe.primary, fontSize: 24, fontWeight: '900', letterSpacing: 2, marginVertical: 20, textTransform: 'uppercase' },
    heading2: { color: '#fff', fontSize: 18, fontWeight: '800', marginTop: 25, marginBottom: 10, letterSpacing: 1 },
    link: { color: vibe.primary, textDecorationLine: 'underline' },
    bullet_list: { color: 'rgba(255,255,255,0.6)' },
    paragraph: { color: 'rgba(255,255,255,0.8)', marginBottom: 15 },
    strong: { color: '#fff', fontWeight: '900' },
  };

  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 50],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#000', '#050816', '#000']} style={StyleSheet.absoluteFill} />
      
      {/* Dynamic Scan Bar */}
      <Animated.View style={[
        styles.scanBar, 
        { transform: [{ translateY: scanAnim }], backgroundColor: vibe.primary + '33' }
      ]}>
        <LinearGradient
          colors={['transparent', vibe.primary, 'transparent']}
          style={styles.scanGradient}
          start={{x: 0, y: 0.5}}
          end={{x: 1, y: 0.5}}
        />
      </Animated.View>

      {/* Background Atmosphere */}
      <View style={[styles.atmosphere, { backgroundColor: vibe.primary, top: -150, left: -100, opacity: 0.1 }]} />
      <View style={[styles.atmosphere, { backgroundColor: vibe.secondary, bottom: -150, right: -100, opacity: 0.1 }]} />

      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* Floating Header */}
        <Animated.View style={[styles.header, { opacity: headerOpacity }]}>
          <NeuralBlur intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
          <Text style={styles.headerTitle}>{title.toUpperCase()}</Text>
        </Animated.View>

        <View style={styles.navBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.navButton}>
            <NeuralBlur intensity={20} tint="light" style={styles.navBlur}>
              <Ionicons name="close" size={24} color="#fff" />
            </NeuralBlur>
          </TouchableOpacity>
          
          <View style={styles.titleContainer}>
             <Text style={styles.navLabel}>{i18n.t('dimensional_compliance')}</Text>
             <View style={styles.statusRow}>
               <View style={[styles.statusDot, { backgroundColor: '#00FF99' }]} />
               <Text style={styles.statusText}>{i18n.t('terminal_encrypted')}</Text>
             </View>
          </View>

          <TouchableOpacity onPress={handleShare} style={styles.navButton}>
            <NeuralBlur intensity={20} tint="light" style={styles.navBlur}>
              <Ionicons name="share-outline" size={20} color="#fff" />
            </NeuralBlur>
          </TouchableOpacity>
        </View>

        <Animated.ScrollView 
          showsVerticalScrollIndicator={false} 
          contentContainerStyle={styles.scrollContent}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true }
          )}
          scrollEventThrottle={16}
        >
          <Animated.View style={{ opacity: fadeAnim }}>
            <View style={styles.manifestCard}>
              <NeuralBlur intensity={10} tint="dark" style={styles.manifestInner}>
                <View style={styles.cardHeader}>
                   <MaterialCommunityIcons name="shield-lock" size={32} color={vibe.primary} />
                   <View style={{ marginLeft: 15 }}>
                      <Text style={styles.manifestTitle}>{title}</Text>
                      <Text style={styles.manifestSubtitle}>{i18n.t('neural_compliance_record_v3_0_0')}</Text>
                   </View>
                </View>
                
                <View style={styles.divider} />

                <Markdown style={markdownStyles}>
                  {content}
                </Markdown>

                {route.params?.id === 'data-retention' && (
                  <TouchableOpacity 
                    style={styles.archiveButton}
                    onPress={() => {
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                      Alert.alert('MANIFEST GENERATED', 'Your Neural Data Archive has been prepared. A synchronization link has been sent to your registered email.');
                    }}
                  >
                    <NeuralBlur intensity={20} tint="light" style={styles.archiveBlur}>
                      <MaterialCommunityIcons name="database-export" size={20} color={vibe.primary} />
                      <Text style={[styles.archiveText, { color: vibe.primary }]}>{i18n.t('request_neural_data_manifest')}</Text>
                    </NeuralBlur>
                  </TouchableOpacity>
                )}

                <View style={styles.footer}>
                   <TouchableOpacity 
                     style={styles.acceptButton}
                     onPress={() => {
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                        navigation.goBack();
                     }}
                   >
                     <LinearGradient
                       colors={[vibe.primary, vibe.secondary]}
                       start={{x: 0, y: 0}}
                       end={{x: 1, y: 0}}
                       style={styles.acceptGradient}
                     >
                       <Text style={styles.acceptText}>{i18n.t('acknowledge_frequency')}</Text>
                       <Ionicons name="checkmark-circle" size={18} color="#000" />
                     </LinearGradient>
                   </TouchableOpacity>
                   <Text style={styles.footerNote}>{i18n.t('by_acknowledging_you_synchronize_your_id')}</Text>
                </View>
              </NeuralBlur>
            </View>
          </Animated.View>
        </Animated.ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  safeArea: { flex: 1 },
  scanBar: { position: 'absolute', width: '100%', height: 2, zIndex: 10 },
  scanGradient: { flex: 1, opacity: 0.5 },
  atmosphere: { position: 'absolute', width: 400, height: 400, borderRadius: 200 },
  header: { 
    position: 'absolute', 
    top: 0, 
    left: 0, 
    right: 0, 
    height: 100, 
    zIndex: 20, 
    justifyContent: 'center', 
    alignItems: 'center',
    paddingTop: 40
  },
  headerTitle: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 3 },
  navBar: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 20, 
    height: 60,
    zIndex: 30
  },
  navButton: { width: 44, height: 44 },
  navBlur: { flex: 1, borderRadius: 22, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  titleContainer: { alignItems: 'center' },
  navLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 6 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { color: '#00FF99', fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  scrollContent: { padding: 20, paddingTop: 40, paddingBottom: 100 },
  manifestCard: { borderRadius: 32, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  manifestInner: { padding: 24 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  manifestTitle: { color: '#fff', fontSize: 20, fontWeight: '900', letterSpacing: 1 },
  manifestSubtitle: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '800', marginTop: 4 },
  archiveButton: { marginTop: 20, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  archiveBlur: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  archiveText: { fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.1)', marginVertical: 20 },
  footer: { marginTop: 40, alignItems: 'center' },
  acceptButton: { width: '100%', borderRadius: 16, overflow: 'hidden' },
  acceptGradient: { height: 56, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 },
  acceptText: { color: '#000', fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  footerNote: { color: 'rgba(255,255,255,0.3)', fontSize: 9, textAlign: 'center', marginTop: 15, lineHeight: 14 },
});

export default LegalManifestScreen;
