import React, { useState, useEffect, useRef } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  useWindowDimensions, 
  Image, 
  Animated,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useTheme } from '../hooks/useTheme';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../store/useAuthStore';
import { useCreatorStore } from '../store/useCreatorStore';

const FrequencyVisualizer = () => {
  const bars = Array.from({ length: 20 });
  const animations = useRef(bars.map(() => new Animated.Value(Math.random() * 40 + 20))).current;

  useEffect(() => {
    const animate = () => {
      const animations_list = animations.map((anim) => {
        return Animated.sequence([
          Animated.timing(anim, {
            toValue: Math.random() * 100 + 40,
            duration: 400 + Math.random() * 600,
            useNativeDriver: false,
          }),
          Animated.timing(anim, {
            toValue: Math.random() * 40 + 20,
            duration: 400 + Math.random() * 600,
            useNativeDriver: false,
          })
        ]);
      });

      Animated.parallel(animations_list).start(() => animate());
    };

    animate();
  }, []);

  return (
    <View style={styles.visualizerContainer}>
      {animations.map((anim, i) => (
        <Animated.View 
          key={i} 
          style={[
            styles.visualizerBar, 
            { 
              height: anim, 
              backgroundColor: i % 3 === 0 ? '#FF3399' : i % 3 === 1 ? '#7B2FFF' : '#00CCFF',
              opacity: 0.8
            }
          ]} 
        />
      ))}
    </View>
  );
};

const ArtistRadioMainScreen = ({ navigation }) => {
  const { width, height } = useWindowDimensions();
  const { colors, isDark } = useTheme();
  const { user } = useAuthStore();
  const { achievements } = useCreatorStore();
  
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrack, setCurrentTrack] = useState({
    title: 'Neural Resonance',
    artist: 'Twin World AI',
    cover: 'https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/public/system_assets/twin_placeholder.png',
    frequency: '432Hz'
  });

  const isArchitect = achievements.some(a => a.type === 'vibe_architect');

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const livePulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 8, useNativeDriver: true })
    ]).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(livePulse, { toValue: 1, duration: 1000, useNativeDriver: true }),
        Animated.timing(livePulse, { toValue: 0, duration: 1000, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const togglePlay = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsPlaying(!isPlaying);
  };

  if (!isArchitect) {
    return (
      <View style={[styles.container, { backgroundColor: '#000' }]}>
        <LinearGradient colors={['#1a1a1a', '#000']} style={StyleSheet.absoluteFill} />
        <SafeAreaView style={styles.lockedContainer}>
          <Ionicons name="lock-closed" size={64} color="#FF3399" />
          <Text style={styles.lockedTitle}>ARTIST RADIO <Text style={{ color: '#00CCFF' }}>LOCKED</Text></Text>
          <Text style={styles.lockedDesc}>
            Broadcasting on the neural network requires a Vibe Architect Certification.
            Complete the Creator Academy to unlock your frequency.
          </Text>
          <TouchableOpacity 
            style={styles.academyBtn}
            onPress={() => navigation.navigate('CreatorAcademy')}
          >
            <Text style={styles.academyBtnText}>GOTO ACADEMY</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      <StatusBar barStyle="light-content" />
      <Image 
        source={{ uri: currentTrack.cover }} 
        style={[StyleSheet.absoluteFill, { opacity: 0.3 }]} 
        blurRadius={50}
      />
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.8)', '#000']}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-down" size={32} color="#fff" />
          </TouchableOpacity>
          <View style={styles.liveBadge}>
             <Animated.View style={[
               styles.liveDot, 
               { 
                 opacity: livePulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.4] }),
                 transform: [{ scale: livePulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }],
                 backgroundColor: livePulse.interpolate({ 
                   inputRange: [0, 1], 
                   outputRange: ['#FF3399', '#00CCFF'] 
                 })
               }
             ]} />
             <Text style={styles.liveText}>LIVE FREQUENCY</Text>
          </View>
          <TouchableOpacity style={styles.backBtn}>
            <Ionicons name="share-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}>
          <View style={[styles.coverWrapper, { width: width * 0.8, height: width * 0.8 }]}>
            <Image source={{ uri: currentTrack.cover }} style={styles.coverImage} />
            <LinearGradient
              colors={['transparent', 'rgba(0,0,0,0.4)']}
              style={styles.coverOverlay}
            />
          </View>

          <View style={styles.trackInfo}>
            <Text style={styles.trackTitle}>{currentTrack.title}</Text>
            <Text style={styles.trackArtist}>{currentTrack.artist}</Text>
            <View style={styles.frequencyBadge}>
               <Text style={styles.frequencyText}>{currentTrack.frequency}</Text>
            </View>
          </View>

          <FrequencyVisualizer />

          <View style={styles.controls}>
            <TouchableOpacity style={styles.secondaryControl}>
              <Ionicons name="shuffle-outline" size={24} color="rgba(255,255,255,0.6)" />
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.primaryControl}>
               <Ionicons name="play-back" size={32} color="#fff" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.playButton} onPress={togglePlay}>
              <LinearGradient
                colors={['#FF3399', '#7B2FFF']}
                style={styles.playGradient}
              >
                <Ionicons name={isPlaying ? "pause" : "play"} size={40} color="#fff" />
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity style={styles.primaryControl}>
               <Ionicons name="play-forward" size={32} color="#fff" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryControl}>
              <Ionicons name="repeat-outline" size={24} color="rgba(255,255,255,0.6)" />
            </TouchableOpacity>
          </View>

          <View style={styles.footer}>
             <TouchableOpacity style={styles.footerAction}>
                <Ionicons name="heart-outline" size={24} color="#fff" />
                <Text style={styles.footerLabel}>1.2K</Text>
             </TouchableOpacity>
             <TouchableOpacity style={styles.footerAction}>
                <Ionicons name="people-outline" size={24} color="#fff" />
                <Text style={styles.footerLabel}>438</Text>
             </TouchableOpacity>
             <TouchableOpacity style={styles.footerAction}>
                <Ionicons name="flash-outline" size={24} color="#00CCFF" />
                <Text style={[styles.footerLabel, { color: '#00CCFF' }]}>SYNC</Text>
             </TouchableOpacity>
          </View>
        </Animated.View>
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
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 51, 153, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FF3399',
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF3399',
    marginRight: 8,
  },
  liveText: {
    color: '#FF3399',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
  },
  coverWrapper: {
    borderRadius: 40,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.5,
    shadowRadius: 30,
    elevation: 10,
    marginBottom: 40,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  trackInfo: {
    alignItems: 'center',
    marginBottom: 40,
  },
  trackTitle: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 8,
  },
  trackArtist: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  frequencyBadge: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
  },
  frequencyText: {
    color: '#00CCFF',
    fontSize: 10,
    fontWeight: '900',
  },
  visualizerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 120,
    gap: 6,
    marginBottom: 40,
  },
  visualizerBar: {
    width: 4,
    borderRadius: 2,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 60,
  },
  playButton: {
    width: 90,
    height: 90,
    borderRadius: 45,
    padding: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  playGradient: {
    flex: 1,
    borderRadius: 41,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryControl: {
    width: 50,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryControl: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
  },
  footerAction: {
    alignItems: 'center',
    gap: 4,
  },
  footerLabel: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
  },
  lockedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  lockedTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 4,
    marginTop: 24,
    marginBottom: 16,
    textAlign: 'center',
  },
  lockedDesc: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 40,
  },
  academyBtn: {
    height: 56,
    paddingHorizontal: 32,
    borderRadius: 16,
    backgroundColor: '#7B2FFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  academyBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
  },
});

export default ArtistRadioMainScreen;
