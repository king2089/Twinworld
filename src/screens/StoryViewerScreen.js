import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  useWindowDimensions,
  TouchableOpacity,
  Text,
  Image,
  ActivityIndicator,
  TextInput,
  ScrollView,
  StatusBar,
  Platform,
  ImageBackground
} from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useAudioPlayer } from 'expo-audio';
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { NeuralBlur } from '../components/NeuralBlur';
import { useHapticStore } from '../services/hapticService';
import SafeAvatar from '../components/SafeAvatar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  withRepeat,
  Easing,
  interpolate,
  Extrapolate
} from 'react-native-reanimated';

import { useVideoStore } from '../store/useVideoStore';
import { useAuthStore } from '../store/useAuthStore';
import { useWalletStore } from '../store/useWalletStore';
import { useTheme } from '../hooks/useTheme';
import { HapticEngine } from '../utils/HapticEngine';
import GiftingSheet from '../components/GiftingSheet';
import { useChatStore } from '../store/useChatStore';

const MONETIZATION_VIBE = '/Users/kendallgipson/.gemini/antigravity/brain/92aae573-63be-43e1-88cc-9e56c13c008b/monetized_story_vibe_1778471877275.png';

const StoryViewerScreen = ({ navigation, route }) => {
  const { width, height } = useWindowDimensions();
  const { stories, initialStoryId } = route.params;
  const user = useAuthStore(state => state?.user);
  const addEarnings = useWalletStore(state => state?.addEarnings);
  const shareStoryToChat = useChatStore(state => state?.shareStoryToChat);
  const markStoryAsSeen = useVideoStore(state => state.markStoryAsSeen);
  const fetchStoryViewers = useVideoStore(state => state.fetchStoryViewers);
  const toggleLikeStory = useVideoStore(state => state.toggleLikeStory);
  const insets = useSafeAreaInsets();
  const { vibe } = useTheme();
  const triggerHaptic = useHapticStore.getState().trigger;

  const [currentIndex, setCurrentIndex] = useState(
    stories.findIndex(s => s.id === initialStoryId) || 0
  );
  const [showViewers, setShowViewers] = useState(false);
  const [viewers, setViewers] = useState([]);
  const [replyText, setReplyText] = useState('');
  const [isReplying, setIsReplying] = useState(false);
  const [showGifting, setShowGifting] = useState(false);
  const [activeBloom, setActiveBloom] = useState(null);
  const [sessionEarnings, setSessionEarnings] = useState(0);
  const [syncMatch] = useState(Math.floor(Math.random() * 15) + 85);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubPosition, setScrubPosition] = useState(0);
  const [reactions, setReactions] = useState([]);

  const currentStory = stories[currentIndex];
  const isOwnStory = user?.id === currentStory.user_id;

  // Reanimated
  const earningsScale = useSharedValue(1);
  const bloomOpacity = useSharedValue(0);
  const transitionOpacity = useSharedValue(1);
  const particleIntensity = useSharedValue(0);

  const player = useVideoPlayer(currentStory.video_url, (p) => {
    p.loop = false; // Disable loop to handle auto-advance handshake
    p.play();
  });

  // Neural Music Manifest: Initialize secondary frequency if present
  const musicPlayer = useAudioPlayer(currentStory.music?.url || null);

  useEffect(() => {
    if (musicPlayer) {
      musicPlayer.loop = true;
    }
  }, [musicPlayer]);

  // Handle Auto-Advance Handshake
  useEffect(() => {
    const subscription = player.addListener('playToEnd', () => {
      handleNext();
    });
    return () => subscription.remove();
  }, [player, currentIndex]);

  useEffect(() => {
    if (currentStory && user?.id) {
      markStoryAsSeen(currentStory.id, user.id);

      // Intelligent Muting Handshake
      if (currentStory.music?.url && musicPlayer) {
        player.muted = true;
        try { musicPlayer.play(); } catch (e) { }
      } else {
        player.muted = false;
        try { player.play(); } catch (e) { }
      }

      // Monetization Logic: View Attribution
      if (!isOwnStory) {
        const viewRevenue = currentStory.is_story_ai ? 0.0085 : 0.0025; // Boosted for AI
        addEarnings(currentStory.user_id, viewRevenue, currentStory.is_story_ai ? 'Story AI Ad Sync' : 'Neural View Sync', currentStory.is_story_ai);
        setSessionEarnings(prev => prev + viewRevenue);
        triggerEarningsPop();
      }
    }
    if (isOwnStory) {
      loadViewers();
    }
  }, [currentIndex, musicPlayer]);

  const loadViewers = async () => {
    const data = await fetchStoryViewers(currentStory.id);
    setViewers(data);
  };

  const triggerEarningsPop = () => {
    earningsScale.value = withSequence(
      withSpring(1.2, { damping: 10 }),
      withSpring(1, { damping: 12 })
    );
  };

  const handleNext = () => {
    if (currentIndex < stories.length - 1) {
      setCurrentIndex(prev => prev + 1);
      triggerHaptic('light');
    } else {
      navigation.goBack();
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(prev => prev - 1);
      triggerHaptic('light');
    }
  };

  const handleLike = async () => {
    triggerHaptic('heartbeat');
    await toggleLikeStory(currentStory.id, user.id);

    if (!isOwnStory) {
      const likeRevenue = 0.0125;
      addEarnings(currentStory.user_id, likeRevenue, currentStory.is_story_ai ? 'Story AI Resonance' : 'Neural Like Sync', currentStory.is_story_ai);
      setSessionEarnings(prev => prev + likeRevenue);
      triggerEarningsPop();
    }

    bloomOpacity.value = withSequence(
      withTiming(0.6, { duration: 300 }),
      withTiming(0, { duration: 800 })
    );
  };

  const handleReaction = (emoji) => {
    setActiveBloom(emoji);
    triggerHaptic('resonance');
    setTimeout(() => setActiveBloom(null), 800);
    triggerReaction(emoji);
  };

  const triggerReaction = (emoji) => {
    const id = Date.now();
    setReactions(prev => [...prev, { id, emoji, x: Math.random() * width, y: height }]);
    setTimeout(() => {
      setReactions(prev => prev.filter(r => r.id !== id));
    }, 2000);
    particleIntensity.value = withSequence(
      withTiming(1, { duration: 200 }),
      withTiming(0, { duration: 1500 })
    );
  };

  const earningsStyle = useAnimatedStyle(() => ({
    transform: [{ scale: earningsScale.value }]
  }));

  const bloomStyle = useAnimatedStyle(() => ({
    opacity: bloomOpacity.value
  }));

  const containerStyle = useAnimatedStyle(() => ({
    opacity: transitionOpacity.value
  }));

  const auraStyle = useAnimatedStyle(() => ({
    opacity: particleIntensity.value,
    transform: [{ scale: interpolate(particleIntensity.value, [0, 1], [0.8, 1.2]) }]
  }));

  return (
    <View style={styles.container}>
      <StatusBar hidden />

      <View style={[StyleSheet.absoluteFill, { opacity: 0.6 }]}>
        <Image
          source={{ uri: currentStory.video_url }}
          style={styles.bloomImage}
          blurRadius={60}
        />
        <LinearGradient
          colors={['rgba(0,0,0,0.4)', 'transparent', 'rgba(0,0,0,0.8)']}
          style={StyleSheet.absoluteFill}
        />
      </View>

      <Animated.View style={[StyleSheet.absoluteFill, bloomStyle]} pointerEvents="none">
        <Image source={{ uri: `file://${MONETIZATION_VIBE}` }} style={styles.monetizationVibeBg} opacity={0.3} />
      </Animated.View>

      <View style={[styles.topControls, { paddingTop: insets.top + 10 }]}>
        <View style={styles.progressContainer}>
          {stories.map((_, index) => (
            <TouchableOpacity
              key={index}
              style={styles.progressBarBg}
              onPressIn={() => setIsScrubbing(true)}
              onPressOut={() => setIsScrubbing(false)}
            >
              <View style={[styles.progressBarFill, {
                width: index < currentIndex ? '100%' : index === currentIndex ? '50%' : '0%',
                backgroundColor: vibe.primary
              }]} />
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.headerInfo}>
          <TouchableOpacity
            style={styles.userInfo}
            onPress={() => navigation.navigate('UserProfile', { userId: currentStory.user_id })}
          >
            <View style={styles.avatarContainer}>
              <LinearGradient
                colors={[vibe.primary, vibe.secondary]}
                style={styles.avatarAura}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              />
              <SafeAvatar uri={currentStory.profiles?.avatar_url} style={styles.avatar} />
            </View>
            <View>
              <Text style={styles.username}>@{currentStory.profiles?.username || 'user'}</Text>
              <View style={styles.statusRow}>
                <View style={[styles.liveDot, { backgroundColor: vibe.accent || '#00FFCC' }]} />
                <Text style={[styles.timeText, { color: vibe.primary }]}>NEURAL PULSE ACTIVE</Text>
                {currentStory.is_story_ai && (
                  <View style={styles.aiBadge}>
                    <Ionicons name="flash" size={10} color="#fff" />
                    <Text style={styles.aiBadgeText}>STORY AI</Text>
                  </View>
                )}
              </View>
            </View>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.closeBtn}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      <Animated.View style={[styles.playerContainer, containerStyle]}>
        <VideoView
          player={player}
          style={styles.videoPlayer}
          contentFit="cover"
        />

        <View style={styles.tapZones}>
          <TouchableOpacity style={styles.tapZone} onPress={handlePrev} />
          <TouchableOpacity style={styles.tapZone} onPress={handleNext} />
        </View>

        {currentStory.is_story_ai && (
          <View style={styles.aiGlowOverlay}>
            <LinearGradient
              colors={['rgba(255, 51, 153, 0.2)', 'transparent', 'rgba(255, 51, 153, 0.2)']}
              style={StyleSheet.absoluteFill}
            />
          </View>
        )}

        <NeuralBlur intensity={30} tint="dark" style={styles.metaOverlay}>
          <Text style={styles.captionText}>{currentStory.caption || 'Exploring the Twin World...'}</Text>
          <View style={styles.resonanceBadge}>
            <Ionicons name="pulse" size={14} color={vibe.primary} />
            <Text style={[styles.resonanceText, { color: vibe.primary }]}>{syncMatch}% RESONANCE</Text>
          </View>
        </NeuralBlur>

        {activeBloom && (
          <View style={styles.bloomOverlay}>
            <Text style={styles.bloomEmoji}>{activeBloom}</Text>
          </View>
        )}
      </Animated.View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 15 }]}>
        <Animated.View style={[styles.earningsTicker, earningsStyle, { borderColor: vibe.primary + '44' }]}>
          <NeuralBlur intensity={50} tint="dark" style={styles.earningsBlur}>
            <MaterialCommunityIcons name="cash-multiple" size={16} color={vibe.primary} />
            <Text style={styles.earningsLabel}>SESSION REVENUE:</Text>
            <Text style={[styles.earningsValue, { color: vibe.primary }]}>${sessionEarnings.toFixed(4)}</Text>
          </NeuralBlur>
        </Animated.View>

        <View style={styles.interactionRow}>
          <TouchableOpacity
            style={[styles.inputBox, { borderColor: vibe.primary + '22' }]}
            onPress={() => setIsReplying(true)}
          >
            <NeuralBlur intensity={40} tint="dark" style={styles.inputInner}>
              <Text style={styles.inputText}>Transmit vibe...</Text>
            </NeuralBlur>
          </TouchableOpacity>

          <View style={styles.actionButtons}>
            <TouchableOpacity style={styles.actionBtn} onPress={handleLike}>
              <NeuralBlur intensity={40} tint="dark" style={[styles.actionInner, { borderColor: vibe.primary + '33', borderWidth: 1 }]}>
                <Ionicons name="heart" size={26} color={vibe.primary} />
              </NeuralBlur>
            </TouchableOpacity>

            <View style={styles.vibeReactions}>
              {['🔥', '🌌', '💎'].map(emoji => (
                <TouchableOpacity key={emoji} onPress={() => handleReaction(emoji)} style={styles.miniReaction}>
                  <Text style={{ fontSize: 20 }}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => setShowGifting(true)}
            >
              <LinearGradient colors={[vibe.primary, vibe.secondary]} style={styles.giftGradient}>
                <MaterialCommunityIcons name="diamond-stone" size={26} color="#fff" />
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {reactions.map(r => (
        <Animated.View
          key={r.id}
          style={[styles.particle, { left: r.x, bottom: 100 }]}
          entering={withTiming(height, { duration: 1500 })}
        >
          <Text style={{ fontSize: 40 }}>{r.emoji}</Text>
        </Animated.View>
      ))}

      <Animated.View style={[styles.monetizationAura, auraStyle, { borderColor: vibe.primary + '33' }]} pointerEvents="none">
        <LinearGradient
          colors={['transparent', vibe.primary + '22', 'transparent']}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {showViewers && (
        <View style={styles.viewersOverlay}>
          <NeuralBlur intensity={100} tint="dark" style={StyleSheet.absoluteFill}>
            <SafeAreaView style={{ flex: 1 }}>
              <View style={styles.viewersHeader}>
                <Text style={styles.viewersTitle}>REACH ANALYTICS</Text>
                <TouchableOpacity onPress={() => setShowViewers(false)}>
                  <Ionicons name="close" size={28} color="#fff" />
                </TouchableOpacity>
              </View>
              <ScrollView contentContainerStyle={styles.viewersList}>
                {viewers.map((viewer, index) => (
                  <View key={index} style={styles.viewerItem}>
                    <SafeAvatar uri={viewer.avatar_url} style={styles.viewerAvatar} />
                    <View>
                      <Text style={styles.viewerUsername}>@{viewer.username}</Text>
                      <Text style={styles.viewerTime}>{new Date(viewer.viewed_at).toLocaleTimeString()}</Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
            </SafeAreaView>
          </NeuralBlur>
        </View>
      )}

      {showGifting && (
        <GiftingSheet
          targetUserId={currentStory.user_id}
          targetUsername={currentStory.profiles?.username}
          onClose={() => setShowGifting(false)}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  bloomImage: { ...StyleSheet.absoluteFillObject, opacity: 0.8 },
  monetizationVibeBg: { ...StyleSheet.absoluteFillObject, resizeMode: 'cover' },
  topControls: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 20, zIndex: 100 },
  progressContainer: { flexDirection: 'row', height: 3, gap: 4, marginBottom: 20 },
  progressBarBg: { flex: 1, height: '100%', backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 2, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: '#00CCFF' },
  headerInfo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  userInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarContainer: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  avatarAura: { ...StyleSheet.absoluteFillObject, borderRadius: 22, opacity: 0.5 },
  avatar: { width: 38, height: 38, borderRadius: 19, borderWidth: 1.5, borderColor: '#000' },
  username: { color: '#fff', fontSize: 16, fontWeight: '800' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#00FFCC' },
  timeText: { color: '#00CCFF', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  closeBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  playerContainer: { flex: 1, marginHorizontal: 10, marginVertical: 120, borderRadius: 30, overflow: 'hidden', backgroundColor: '#111', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  videoPlayer: { flex: 1 },
  tapZones: { ...StyleSheet.absoluteFillObject, flexDirection: 'row' },
  tapZone: { flex: 1 },
  metaOverlay: { position: 'absolute', bottom: 20, left: 20, right: 20, padding: 20, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  captionText: { color: '#fff', fontSize: 15, fontWeight: '600', marginBottom: 8 },
  resonanceBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  resonanceText: { color: '#00CCFF', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  footer: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 20 },
  earningsTicker: { alignSelf: 'center', marginBottom: 20, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(0, 255, 204, 0.3)' },
  earningsBlur: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingVertical: 10 },
  earningsLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  earningsValue: { color: '#00FFCC', fontSize: 16, fontWeight: '900', letterSpacing: -0.5 },
  interactionRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  inputBox: { flex: 1, height: 56, borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  inputInner: { flex: 1, justifyContent: 'center', paddingHorizontal: 25 },
  inputText: { color: 'rgba(255,255,255,0.4)', fontSize: 15, fontWeight: '600' },
  actionButtons: { flexDirection: 'row', gap: 12 },
  actionBtn: { width: 56, height: 56, borderRadius: 28, overflow: 'hidden' },
  actionInner: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  giftGradient: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  viewersOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 300 },
  viewersHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 25, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  viewersTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  viewersList: { padding: 20 },
  viewerItem: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 15, backgroundColor: 'rgba(255,255,255,0.05)', padding: 12, borderRadius: 20 },
  viewerAvatar: { width: 44, height: 44, borderRadius: 15 },
  viewerUsername: { color: '#fff', fontSize: 15, fontWeight: '700' },
  viewerTime: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontWeight: '800', marginTop: 2 },
  vibeReactions: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  miniReaction: {
    padding: 4,
  },
  bloomOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 200,
  },
  bloomEmoji: {
    fontSize: 80,
    textShadowColor: 'rgba(0, 204, 255, 0.8)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  particle: { position: 'absolute', zIndex: 1000 },
  monetizationAura: { ...StyleSheet.absoluteFillObject, zIndex: 5, borderWidth: 10, borderRadius: 0 },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FF3399',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 8
  },
  aiBadgeText: {
    color: '#fff',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1
  },
  aiGlowOverlay: {
    ...StyleSheet.absoluteFillObject,
    pointerEvents: 'none',
    zIndex: 1
  }
});

export default StoryViewerScreen;
