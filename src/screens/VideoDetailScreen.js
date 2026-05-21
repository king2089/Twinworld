import i18n from '../i18n';
import React, { useState, useEffect } from 'react';
import { View, StyleSheet, StatusBar, TouchableOpacity, Text, Dimensions, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import VideoItem from '../components/VideoItem';
import { supabase } from '../utils/supabase';
import { useTheme } from '../hooks/useTheme';

import { useVideoStore } from '../store/useVideoStore';
import { useAuthStore } from '../store/useAuthStore';

const { width, height } = Dimensions.get('window');

const VideoDetailScreen = ({ route, navigation }) => {
  const { videoId, video: initialVideo, autoOpenComments } = route.params;
  const normalizeVideo = useVideoStore(state => state.normalizeVideo);
  
  // Normalize initial video if present
  const [video, setVideo] = useState(initialVideo ? normalizeVideo(initialVideo) : null);
  const [loading, setLoading] = useState(!initialVideo);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const session = useAuthStore(state => state.session);

  useEffect(() => {
    if (!video && videoId) {
      fetchVideoDetails();
    }
  }, [videoId]);

  const fetchVideoDetails = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('videos')
        .select('*, profiles:user_id(*)')
        .eq('id', videoId)
        .single();

      if (error) throw error;
      setVideo(normalizeVideo(data));
    } catch (error) {
      console.error('[Video Detail] Error fetching node:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: '#000' }]}>
        <ActivityIndicator size="large" color="#00CCFF" />
      </View>
    );
  }

  if (!video) {
    return (
      <View style={[styles.container, { backgroundColor: '#000' }]}>
        <Text style={{ color: '#fff' }}>{i18n.t('video_not_found')}</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 20 }}>
          <Text style={{ color: '#00CCFF' }}>{i18n.t('go_back')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      
      <VideoItem 
        video={video}
        isActive={true}
        isPaused={false}
        navigation={navigation}
        containerHeight={height}
        source="profile_detail"
        autoOpenComments={autoOpenComments}
      />

      <View style={[styles.header, { top: insets.top + 10 }]}>
        <TouchableOpacity 
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.goBack();
          }}
          style={styles.backButton}
        >
          <BlurView intensity={30} tint="dark" style={[styles.blurContainer, { borderColor: (video.user?.vibe_color || colors.primary) + '44' }]}>
            <Ionicons name="chevron-back" size={24} color={video.user?.vibe_color || '#fff'} />
          </BlurView>
        </TouchableOpacity>

        <BlurView intensity={30} tint="dark" style={[styles.titleContainer, { borderColor: (video.user?.vibe_color || colors.primary) + '44' }]}>
           <Text style={[styles.titleText, { color: video.user?.vibe_color || '#fff' }]}>
             {video.user?.username?.toUpperCase() || 'VIBRATION'} NODE
           </Text>
        </BlurView>
      </View>

      {!session && (
        <TouchableOpacity 
          style={[styles.guestCta, { bottom: insets.bottom + 40 }]}
          onPress={() => navigation.navigate('SignUp')}
        >
          <LinearGradient
            colors={['#00CCFF', '#FF3399']}
            start={{x: 0, y: 0}}
            end={{x: 1, y: 1}}
            style={styles.guestCtaGradient}
          >
            <Text style={styles.guestCtaText}>{i18n.t('manifest_your_identity')}</Text>
            <Ionicons name="flash" size={18} color="#fff" />
          </LinearGradient>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 100,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
  },
  blurContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  titleContainer: {
    marginLeft: 15,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  titleText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
  },
  guestCta: {
    position: 'absolute',
    alignSelf: 'center',
    width: width * 0.8,
    height: 60,
    borderRadius: 30,
    overflow: 'hidden',
    shadowColor: '#00CCFF',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 10,
  },
  guestCtaGradient: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  guestCtaText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  }
});

export default VideoDetailScreen;
