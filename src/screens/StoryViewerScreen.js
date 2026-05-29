import i18n from '../i18n';
import { formatSmartTime } from '../utils/timeFormatter';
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
  ImageBackground,
  Share,
  KeyboardAvoidingView
} from 'react-native';
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useAudioPlayer } from 'expo-audio';
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { NeuralBlur } from '../components/NeuralBlur';
import { useHapticStore } from '../services/hapticService';
import SafeAvatar from '../components/SafeAvatar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  withRepeat,
  Easing,
  interpolate,
  Extrapolate,
  runOnJS
} from 'react-native-reanimated';

import { useVideoStore } from '../store/useVideoStore';
import { useAuthStore } from '../store/useAuthStore';
import { useWalletStore } from '../store/useWalletStore';
import { supabase } from '../utils/supabase';
import { useTheme } from '../hooks/useTheme';
import { HapticEngine } from '../utils/HapticEngine';
import GiftingSheet from '../components/GiftingSheet';
import { useChatStore } from '../store/useChatStore';
import TwinQuickReactionBar from '../components/twinEmoji/TwinQuickReactionBar';
import StoryReactionFloater from '../components/twinEmoji/StoryReactionFloater';
import StoryReactionBloom from '../components/twinEmoji/StoryReactionBloom';
import { TWIN_STORY_REACTIONS } from '../engine/twinEmojiEngine';
import ChatMessageText from '../components/chat/ChatMessageText';

const AI_REPLIES = ["This is fire 🔥", "How did you do this?!", "Aesthetic 💫", "So good!", "Vibes ✨"];

const getTimeAgo = (dateString) => {
  if (!dateString) return '';
  const now = new Date();
  const past = new Date(dateString);
  const diffMs = now - past;
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 60) return `${Math.max(1, diffMins)}m`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h`;
  return `${Math.floor(diffHours / 24)}d`;
};

const StoryViewerScreen = ({ navigation, route }) => {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const isLargeScreen = width > 600;
  const finalContentFit = (isLandscape || isLargeScreen) ? 'contain' : 'cover';
  const { stories, initialStoryId } = route.params;
  const user = useAuthStore(state => state?.user);
  const addEarnings = useWalletStore(state => state?.addEarnings);
  const sendMessage = useChatStore(state => state?.sendMessage);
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
  const [aiSummary, setAiSummary] = useState(null);
  const [isUnlockingAi, setIsUnlockingAi] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);

  const heartScale = useSharedValue(0);
  const heartRotateX = useSharedValue(-45);
  const heartRotateY = useSharedValue(45);
  const heartOpacity = useSharedValue(0);
  const panY = useSharedValue(0);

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

  const [currentProgress, setCurrentProgress] = useState(0);

  useEffect(() => {
    if (!player) return;
    const interval = setInterval(() => {
      if (player.playing) {
        const time = player.currentTime || 0;
        const dur = player.duration || 1;
        setCurrentProgress((time / dur) * 100);
      }
    }, 100);
    return () => clearInterval(interval);
  }, [player]);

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
      withTiming(0.8, { duration: 200 }),
      withTiming(0, { duration: 800 })
    );
  };

  const handleReaction = (emoji) => {
    setActiveBloom(emoji);
    triggerHaptic('resonance');
    setTimeout(() => setActiveBloom(null), 800);
    triggerReaction(emoji);
  };

  const removeReaction = useCallback((id) => {
    setReactions((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const triggerReaction = (emoji) => {
    const id = Date.now() + Math.random();
    const drift = (Math.random() - 0.5) * 80;
    setReactions((prev) => [
      ...prev,
      {
        id,
        emoji,
        x: Math.random() * Math.max(40, width - 80),
        y: 120 + Math.random() * 80,
        drift,
      },
    ]);
    particleIntensity.value = withSequence(
      withTiming(1, { duration: 200 }),
      withTiming(0, { duration: 1500 })
    );
  };

  const unlockStoryAI = async () => {
    if (!user) return;
    setIsUnlockingAi(true);
    try {
      // Check if already unlocked
      let { data: existing } = await supabase
        .from('story_ai_summaries')
        .select('summary_text')
        .eq('story_id', currentStory.id)
        .single();
      
      if (existing) {
        setAiSummary(existing.summary_text);
        setShowAiModal(true);
        setIsUnlockingAi(false);
        return;
      }

      // If not, pay to unlock
      const { data, error } = await supabase.rpc('unlock_story_ai', {
        target_story_id: currentStory.id,
        buyer_id: user.id
      });

      if (error) throw error;
      
      // Fetch summary after payment
      let { data: summary } = await supabase
        .from('story_ai_summaries')
        .select('summary_text')
        .eq('story_id', currentStory.id)
        .single();
        
      setAiSummary(summary?.summary_text || 'AI Summary is generating... please check back later.');
      setShowAiModal(true);
      triggerHaptic('success');
    } catch (error) {
      console.warn('Failed to unlock AI:', error.message);
      // Could show an alert here: Insufficient Twin Credits
    }
    setIsUnlockingAi(false);
  };

  const earningsStyle = useAnimatedStyle(() => ({
    transform: [{ scale: earningsScale.value }]
  }));

  const bloomStyle = useAnimatedStyle(() => ({
    opacity: bloomOpacity.value
  }));

  const containerStyle = useAnimatedStyle(() => ({
    opacity: transitionOpacity.value,
    transform: [{ translateY: panY.value }]
  }));

  const auraStyle = useAnimatedStyle(() => ({
    opacity: particleIntensity.value,
    transform: [{ scale: interpolate(particleIntensity.value, [0, 1], [0.8, 1.2]) }]
  }));

  const animatedHeartStyle = useAnimatedStyle(() => ({
    opacity: heartOpacity.value,
    transform: [
      { scale: heartScale.value },
      { perspective: 800 },
      { rotateX: `${heartRotateX.value}deg` },
      { rotateY: `${heartRotateY.value}deg` }
    ]
  }));

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .runOnJS(true)
    .onStart(() => {
      handleLike();
    });

  const longPress = Gesture.LongPress()
    .minDuration(200)
    .runOnJS(true)
    .onStart(() => {
      player.pause();
    })
    .onEnd(() => {
      player.play();
    });

  const goBack = () => navigation.goBack();

  const panGesture = Gesture.Pan()
    .onChange((event) => {
      if (event.translationY > 0) {
        panY.value = event.translationY;
      }
    })
    .onEnd((event) => {
      if (event.translationY > 150) {
        runOnJS(goBack)();
      } else {
        panY.value = withSpring(0, { damping: 15, stiffness: 300 });
      }
    });

  const composedGestures = Gesture.Race(panGesture, Gesture.Exclusive(doubleTap, longPress));

  return (
    <KeyboardAvoidingView 
      style={{ flex: 1 }} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <GestureHandlerRootView style={styles.container}>
        <StatusBar hidden />

      <Animated.View style={[StyleSheet.absoluteFill, bloomStyle]} pointerEvents="none">
        <LinearGradient colors={['transparent', vibe.primary + '33', 'transparent']} style={StyleSheet.absoluteFill} />
      </Animated.View>

      <GestureDetector gesture={composedGestures}>
        <Animated.View style={[styles.playerContainer, containerStyle]}>
          <VideoView
            player={player}
            style={styles.videoPlayer}
            contentFit={finalContentFit}
            nativeControls={false}
          />

          <LinearGradient colors={['rgba(0,0,0,0.6)', 'transparent']} style={styles.topGradient} pointerEvents="none" />
          <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} style={styles.bottomGradient} pointerEvents="none" />

        <View style={[styles.topControls, { paddingTop: insets.top + 8 }]}>
          <View style={styles.progressContainer}>
            {stories.map((_, index) => {
              const isWatched = index < currentIndex;
              const isCurrent = index === currentIndex;
              const widthStr = isWatched ? '100%' : isCurrent ? `${currentProgress}%` : '0%';
              return (
                <TouchableOpacity
                  key={index}
                  style={styles.progressBarBg}
                  onPressIn={() => setIsScrubbing(true)}
                  onPressOut={() => setIsScrubbing(false)}
                >
                  <LinearGradient 
                    colors={['#00CCFF', '#FF3399']} 
                    start={{ x: 0, y: 0 }} 
                    end={{ x: 1, y: 0 }}
                    style={[styles.progressBarFill, { width: widthStr }]} 
                  />
                </TouchableOpacity>
              );
            })}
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
              <Text style={styles.timeText}>{getTimeAgo(currentStory.created_at)}</Text>
              {currentStory.is_story_ai && (
                <View style={styles.aiBadge}>
                  <Ionicons name="flash" size={10} color="#fff" />
                  <Text style={styles.aiBadgeText}>{i18n.t('ai')}</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.closeBtn}>
            <Ionicons name="close" size={26} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>



        <View style={styles.tapZones}>
          <TouchableOpacity style={styles.tapZone} onPress={handlePrev} />
          <TouchableOpacity style={styles.tapZone} onPress={handleNext} />
        </View>

        {currentStory.is_story_ai && (
          <TouchableOpacity 
            style={styles.aiUnlockBtn} 
            onPress={unlockStoryAI}
            disabled={isUnlockingAi}
          >
            {isUnlockingAi ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name="sparkles" size={16} color="#FF3399" />
                <Text style={styles.aiUnlockText}>{i18n.t('unlock_ai_breakdown_0_50_tc')}</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        <View style={styles.metaOverlay}>
          <ChatMessageText style={styles.captionText}>
            {currentStory.caption || 'Exploring the Twin World...'}
          </ChatMessageText>
        </View>

        <StoryReactionFloater reactions={reactions} onRemove={removeReaction} />
        <StoryReactionBloom value={activeBloom} />
        </Animated.View>
      </GestureDetector>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 15 }]}>
        {isReplying && currentStory.is_story_ai && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.aiRepliesRow}>
            {AI_REPLIES.map((reply, idx) => (
              <TouchableOpacity 
                key={idx} 
                style={styles.aiReplyBadge}
                onPress={() => setReplyText(reply)}
              >
                <Text style={styles.aiReplyText}>{reply}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
        {!isOwnStory && (
          <TwinQuickReactionBar
            reactions={TWIN_STORY_REACTIONS}
            compact
            style={styles.storyReactionBar}
            onPick={handleReaction}
          />
        )}
        <View style={styles.interactionRow}>
          <View style={styles.inputBox}>
            <TextInput
              style={styles.inputText}
              placeholder="Send message"
              placeholderTextColor="rgba(255,255,255,0.6)"
              value={replyText}
              onChangeText={setReplyText}
              returnKeyType="send"
              onFocus={() => {
                player.pause();
                setIsReplying(true);
              }}
              onBlur={() => {
                player.play();
                setIsReplying(false);
              }}
              onSubmitEditing={async () => {
                if (replyText.trim() && user?.id) {
                  await sendMessage(user.id, currentStory.user_id, replyText, currentStory.thumbnail_url || currentStory.video_url, 'story_reply');
                  setReplyText('');
                  triggerHaptic('success');
                }
              }}
            />
          </View>

          <View style={styles.actionButtons}>
            <TouchableOpacity style={styles.actionBtn} onPress={handleLike}>
              <Ionicons name="heart-outline" size={30} color="#fff" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={async () => {
                try {
                  await Share.share({
                    message: `Check out this story from @${currentStory.profiles?.username || 'user'} on Twin World! ${currentStory.video_url}`,
                  });
                } catch (error) {
                  console.error(error.message);
                }
              }}
            >
              <Feather name="send" size={28} color="#fff" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => setShowGifting(true)}
            >
              <MaterialCommunityIcons name="gift-outline" size={30} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <Animated.View style={[styles.centerHeartContainer, animatedHeartStyle]} pointerEvents="none">
        <LinearGradient
          colors={['#FF3399', '#FF6B6B']}
          style={styles.heartGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
        <Ionicons name="heart" size={140} color="#fff" style={styles.centerHeartIcon} />
      </Animated.View>
      
      {showViewers && (
        <View style={styles.viewersOverlay}>
          <NeuralBlur intensity={100} tint="dark" style={StyleSheet.absoluteFill}>
            <SafeAreaView style={{ flex: 1 }}>
              <View style={styles.viewersHeader}>
                <Text style={styles.viewersTitle}>{i18n.t('reach_analytics')}</Text>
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
                      <Text style={styles.viewerTime}>{formatSmartTime(viewer.viewed_at)}</Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
            </SafeAreaView>
          </NeuralBlur>
        </View>
      )}

      {showAiModal && (
        <View style={styles.viewersOverlay}>
          <NeuralBlur intensity={100} tint="dark" style={StyleSheet.absoluteFill}>
            <SafeAreaView style={{ flex: 1, justifyContent: 'center', padding: 20 }}>
              <View style={styles.aiModalContainer}>
                <View style={styles.aiModalHeader}>
                  <Text style={styles.aiModalTitle}>{i18n.t('story_ai_insights')}</Text>
                  <TouchableOpacity onPress={() => setShowAiModal(false)}>
                    <Ionicons name="close" size={24} color="#fff" />
                  </TouchableOpacity>
                </View>
                <ScrollView style={styles.aiModalContent}>
                  <Text style={styles.aiSummaryText}>{aiSummary}</Text>
                </ScrollView>
              </View>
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
      </GestureHandlerRootView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  topGradient: { position: 'absolute', top: 0, left: 0, right: 0, height: 120, zIndex: 5 },
  bottomGradient: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 150, zIndex: 5 },
  topControls: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 10, zIndex: 100 },
  progressContainer: { flexDirection: 'row', height: 2, gap: 2, marginBottom: 12 },
  progressBarBg: { flex: 1, height: '100%', backgroundColor: 'rgba(255,255,255,0.3)', borderRadius: 1, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: '#fff' },
  headerInfo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 },
  userInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatarContainer: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  avatarAura: { ...StyleSheet.absoluteFillObject, borderRadius: 18, opacity: 0.7 },
  avatar: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: '#fff' },
  username: { color: '#fff', fontSize: 14, fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  timeText: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '600', marginLeft: 6, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 4 },
  closeBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  playerContainer: { flex: 1, backgroundColor: '#000' },
  videoPlayer: { ...StyleSheet.absoluteFillObject },
  tapZones: { ...StyleSheet.absoluteFillObject, flexDirection: 'row', zIndex: 10 },
  tapZone: { flex: 1 },
  metaOverlay: { position: 'absolute', bottom: 90, left: 16, right: 16, zIndex: 20 },
  captionText: { color: '#fff', fontSize: 15, fontWeight: '500', marginBottom: 10, lineHeight: 22, textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 8 },
  aiUnlockBtn: { position: 'absolute', bottom: 130, left: 16, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#FF3399', zIndex: 30 },
  aiUnlockText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  aiModalContainer: { backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 24, padding: 20, borderWidth: 1, borderColor: '#FF3399', maxHeight: '70%' },
  aiModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  aiModalTitle: { color: '#FF3399', fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  aiModalContent: { flexGrow: 0 },
  aiSummaryText: { color: '#fff', fontSize: 15, lineHeight: 24, fontWeight: '500' },
  aiRepliesRow: { marginBottom: 12, paddingHorizontal: 4 },
  aiReplyBadge: { backgroundColor: 'rgba(255, 51, 153, 0.2)', borderWidth: 1, borderColor: '#FF3399', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, marginRight: 8 },
  aiReplyText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  centerHeartContainer: { position: 'absolute', top: '40%', alignSelf: 'center', zIndex: 50, shadowColor: '#FF3399', shadowOffset: { width: 0, height: 20 }, shadowOpacity: 0.8, shadowRadius: 30, elevation: 20, alignItems: 'center', justifyContent: 'center' },
  heartGradient: { position: 'absolute', width: 140, height: 140, borderRadius: 70, opacity: 0.8, transform: [{ scale: 0.8 }], zIndex: -1 },
  centerHeartIcon: { textShadowColor: 'rgba(255, 51, 153, 0.8)', textShadowOffset: { width: 0, height: 10 }, textShadowRadius: 20 },
  footer: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 16, zIndex: 100 },
  storyReactionBar: {
    marginBottom: 10,
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,75,139,0.25)',
  },
  interactionRow: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  inputBox: { flex: 1, height: 44, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', justifyContent: 'center', paddingHorizontal: 20 },
  inputText: { color: '#fff', fontSize: 14, fontWeight: '500' },
  actionButtons: { flexDirection: 'row', gap: 15, alignItems: 'center' },
  actionBtn: { width: 34, height: 34, justifyContent: 'center', alignItems: 'center' },
  viewersOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 300 },
  viewersHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 25, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  viewersTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  viewersList: { padding: 20 },
  viewerItem: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 15, backgroundColor: 'rgba(255,255,255,0.05)', padding: 12, borderRadius: 20 },
  viewerAvatar: { width: 44, height: 44, borderRadius: 15 },
  viewerUsername: { color: '#fff', fontSize: 15, fontWeight: '700' },
  viewerTime: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontWeight: '800', marginTop: 2 },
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
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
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
