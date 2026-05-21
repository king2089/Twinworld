import i18n from '../i18n';
import React, { useRef, useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  useWindowDimensions, 
  StatusBar,
  ActivityIndicator
} from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { supabase } from '../utils/supabase';

const CoursePlayerScreen = ({ route, navigation }) => {
  const { width, height } = useWindowDimensions();
  const { module: initialModule, moduleId } = route.params || {};
  const [module, setModule] = useState(initialModule);
  const insets = useSafeAreaInsets();
  const [isPlaying, setIsPlaying] = useState(true);
  const [showControls, setShowControls] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  const player = useVideoPlayer(module?.video_url || '', (player) => {
    player.loop = false;
    if (module?.video_url) player.play();
  });

  useEffect(() => {
    if (moduleId && !module) {
      fetchModule(moduleId);
    } else if (module) {
      setIsLoading(true);
    }
  }, [moduleId, module?.id]);

  const fetchModule = async (id) => {
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('creator_academy_videos')
        .select('*')
        .eq('id', id)
        .single();
      
      if (error) throw error;
      setModule(data);
    } catch (err) {
      console.error('Error fetching module for deep link:', err);
      alert('Neural link failed: Module not found.');
      navigation.goBack();
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!player) return;
    const subscription = player.addListener('statusChange', (status) => {
      if (status === 'readyToPlay') setIsLoading(false);
    });
    return () => subscription.remove();
  }, [player]);

  // Proactive Audio Cleanup: Stop video when navigating away
  useFocusEffect(
    useCallback(() => {
      return () => {
        player.pause();
      };
    }, [player])
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowControls(false);
    }, 3000);
    return () => clearTimeout(timer);
  }, [showControls]);

  const togglePlay = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isPlaying) {
      player.pause();
    } else {
      player.play();
    }
    setIsPlaying(!isPlaying);
    setShowControls(true);
  };

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      
      <VideoView 
        player={player} 
        style={[styles.video, { width, height }]} 
        contentFit="contain"
      />

      {isLoading && (
        <View style={[StyleSheet.absoluteFill, styles.loadingOverlay]}>
          <ActivityIndicator size="large" color="#00CCFF" />
          <Text style={styles.loadingText}>{i18n.t('synchronizing_vibe')}</Text>
        </View>
      )}

      {/* Overlay Controls */}
      <TouchableOpacity 
        activeOpacity={1} 
        style={styles.overlay} 
        onPress={() => setShowControls(true)}
      >
        {showControls && module && (
          <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill}>
            <LinearGradient
              colors={['rgba(0,0,0,0.6)', 'transparent', 'rgba(0,0,0,0.6)']}
              style={StyleSheet.absoluteFill}
            />
            
            {/* Top Bar */}
            <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
              <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
                <Ionicons name="chevron-back" size={28} color="#fff" />
              </TouchableOpacity>
              <View style={styles.titleContainer}>
                <Text style={styles.moduleTitle} numberOfLines={1}>{module.title}</Text>
                <Text style={styles.moduleMeta}>{module.difficulty} • {module.duration}</Text>
              </View>
              <TouchableOpacity style={styles.backButton}>
                <Ionicons name="share-outline" size={24} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Center Play Button */}
            <View style={styles.centerControls}>
              <TouchableOpacity onPress={togglePlay} style={styles.playButton}>
                <Ionicons 
                  name={isPlaying ? "pause" : "play"} 
                  size={50} 
                  color="#fff" 
                />
              </TouchableOpacity>
            </View>

            {/* Bottom Bar / Progress (Basic) */}
            <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 20 }]}>
               <View style={styles.progressContainer}>
                  <View style={styles.progressBarBg}>
                     <View style={[styles.progressBarFill, { width: '30%' }]} />
                  </View>
               </View>
               <View style={styles.bottomActions}>
                  <TouchableOpacity style={styles.actionBtn}>
                    <Ionicons name="chatbubble-ellipses-outline" size={20} color="#fff" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.actionBtn}>
                     <Ionicons name="settings-outline" size={20} color="#fff" />
                  </TouchableOpacity>
               </View>
            </View>
          </BlurView>
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  video: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    justifyContent: 'space-between',
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  moduleTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  moduleMeta: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    marginTop: 2,
  },
  centerControls: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  bottomBar: {
    paddingHorizontal: 25,
  },
  progressContainer: {
    height: 4,
    marginBottom: 20,
  },
  progressBarBg: {
    flex: 1,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 2,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#00CCFF',
    borderRadius: 2,
  },
  bottomActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 20,
  },
  actionBtn: {
    opacity: 0.8,
  },
  loadingOverlay: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    gap: 16,
  },
  loadingText: {
    color: '#00CCFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
  },
});

export default CoursePlayerScreen;
