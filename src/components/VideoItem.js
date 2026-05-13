import React, { useRef, useState, useEffect } from 'react';
import { View, StyleSheet, Dimensions, Text, TouchableOpacity, Image, Animated, Easing, ScrollView, ActivityIndicator, Platform } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useAudioPlayer } from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import { formatNumber } from '../data/mockData';
import { useVideoStore } from '../store/useVideoStore';
import { useAuthStore } from '../store/useAuthStore';
import { useIsFocused } from '@react-navigation/native';
import EngagementSheet from './EngagementSheet';
import GiftSheet from './GiftSheet';
import { notificationService } from '../services/notificationService';
import { useWalletStore } from '../store/useWalletStore';
import { useTheme } from '../hooks/useTheme';
import SafeAvatar from './SafeAvatar';

import { PanGestureHandler, State } from 'react-native-gesture-handler';
import { useWindowDimensions } from 'react-native';

const NeuralPulse = ({ visible }) => {
  const scale = useRef(new Animated.Value(0.8)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!visible) {
      scale.stopAnimation();
      opacity.stopAnimation();
      return;
    }

    const animation = Animated.loop(
      Animated.parallel([
        Animated.timing(scale, {
          toValue: 2,
          duration: 1000,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 1000,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    
    animation.start();
    return () => animation.stop();
  }, [visible]);

  return (
    <View style={styles.pulseContainer}>
      <Animated.View style={[styles.pulseCircle, { transform: [{ scale }], opacity }]} />
      <View style={[styles.pulseDot, { backgroundColor: Colors.primary }]} />
    </View>
  );
};

const AudioVisualizer = ({ isActive, isMusic }) => {
  const anim1 = useRef(new Animated.Value(0.4)).current;
  const anim2 = useRef(new Animated.Value(0.7)).current;
  const anim3 = useRef(new Animated.Value(0.5)).current;
  const anim4 = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    if (isActive) {
      const createAnim = (val, duration) => {
        return Animated.loop(
          Animated.sequence([
            Animated.timing(val, { toValue: 1, duration, easing: Easing.bezier(0.4, 0, 0.2, 1), useNativeDriver: true }),
            Animated.timing(val, { toValue: 0.3, duration, easing: Easing.bezier(0.4, 0, 0.2, 1), useNativeDriver: true }),
          ])
        );
      };
      const animations = [
        createAnim(anim1, 600),
        createAnim(anim2, 800),
        createAnim(anim3, 700),
        createAnim(anim4, 900),
      ];
      animations.forEach(a => a.start());
      return () => animations.forEach(a => a.stop());
    }
  }, [isActive]);

  const Bar = ({ scaleY }) => (
    <Animated.View 
      style={[
        styles.visualizerBar, 
        { 
          transform: [{ scaleY }],
          backgroundColor: isMusic ? '#FF3399' : '#00CCFF', // Magenta for music, Cyan for original
          shadowColor: isMusic ? '#FF3399' : '#00CCFF',
          shadowOpacity: isMusic ? 0.8 : 0.4,
          shadowRadius: isMusic ? 6 : 4,
        }
      ]} 
    />
  );

  return (
    <View style={styles.visualizerContainer}>
      <Bar scaleY={anim1} />
      <Bar scaleY={anim2} />
      <Bar scaleY={anim3} />
      <Bar scaleY={anim4} />
    </View>
  );
};

const VideoItem = React.memo(({ video, isActive, isPaused: initialIsPaused, navigation, containerHeight, source = 'feed_for_you', onAutoScroll }) => {
  const { colors, isDark } = useTheme();
  
  if (!video || !video.user) {
    return (
      <View style={[styles.container, { backgroundColor: '#111', width: Dimensions.get('window').width, height: containerHeight || Dimensions.get('window').height }]}>
        <View style={styles.skeletonContainer}>
          <LinearGradient
            colors={['#111', '#1a1a1a', '#111']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.skeletonRightPillar}>
            <View style={styles.skeletonCircle} />
            <View style={styles.skeletonIcon} />
            <View style={styles.skeletonIcon} />
            <View style={styles.skeletonIcon} />
          </View>
          <View style={styles.skeletonMetadata}>
            <View style={styles.skeletonLineShort} />
            <View style={styles.skeletonLineLong} />
          </View>
        </View>
      </View>
    );
  }

  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  
  // Neural Dimension Detection: Optimized for Z Fold, Tablets, and Large Screens
  const isLargeScreen = windowWidth > 600; 
  const isLandscape = windowWidth > windowHeight;
  
  // Android Foldable Optimization: TikTok-style full screen (no side panel on Android)
  const useSidePanel = isLargeScreen && Platform.OS !== 'android'; 
  
  // Calculate optimal video dimensions
  const videoWidth = useSidePanel ? (containerHeight || windowHeight) * (9/16) : windowWidth;
  const videoAreaWidth = useSidePanel ? windowWidth * 0.7 : windowWidth;
  
  // Neural Video Player
  const player = useVideoPlayer(video.video_url || video.uri, (p) => {
    p.loop = !onAutoScroll;
    p.muted = true;
    p.stayActiveInBackground = false; // Save resources when app is backgrounded
    if (isActive && !initialIsPaused) {
      p.play();
    }
  });

  // Neural Music Sync: Initialize secondary audio manifest if present
  const musicPlayer = useAudioPlayer(video.music?.url || null);
  
  useEffect(() => {
    if (musicPlayer) {
      musicPlayer.loop = true;
    }
  }, [musicPlayer]);

  // Neural Auto-Scroll Sentinel: Exclusively for the active dimension
  useEffect(() => {
    if (!player || !onAutoScroll || !isActive) return;
    
    const subscription = player.addListener('playToEnd', () => {
      console.log(`[Neural Link] Auto-Scroll Manifested: Navigating to next vibe.`);
      // Slight delay to ensure haptic synchronization
      setTimeout(() => {
        onAutoScroll();
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }, 500);
    });
    
    return () => subscription.remove();
  }, [player, onAutoScroll, isActive]);

  const [isPaused, setIsPaused] = useState(false);
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [likesCount, setLikesCount] = useState(video.likes || 0);
  const [bookmarksCount, setBookmarksCount] = useState(video.bookmarks || 0);
  const [sharesCount, setSharesCount] = useState(video.shares || 0);
  const [isUiVisible, setIsUiVisible] = useState(true);
  const [showComments, setShowComments] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showGiftSheet, setShowGiftSheet] = useState(false);
  const [showStatusIcon, setShowStatusIcon] = useState(false);
  const [isWarmingUp, setIsWarmingUp] = useState(true); // Neural Warmup State
  const statusIconScale = useRef(new Animated.Value(0)).current;

  // Optimized Progress Sentinel
  const progressAnim = useRef(new Animated.Value(0)).current;

  const { globalPause, recordView, recordEngagement, likeVideo, saveVideo, shareVideo, followUser, checkFollowStatus } = useVideoStore();
  const playStartTime = useRef(null);
  const { user, profile } = useAuthStore();
  const { fetchWallet } = useWalletStore();
  const isFocused = useIsFocused();

  useEffect(() => {
    if (user) fetchWallet(user.id);
  }, [user]);
  
  const discRotation = useRef(new Animated.Value(0)).current;
  const heartScale = useRef(new Animated.Value(0)).current;
  const uiOpacity = useRef(new Animated.Value(1)).current;
  const followScale = useRef(new Animated.Value(1)).current;
  const followOpacity = useRef(new Animated.Value(1)).current;
  const lastTap = useRef(0);
  const viewRecorded = useRef(false);
  
  const [isFollowing, setIsFollowing] = useState(false);

  useEffect(() => {
    const syncFollow = async () => {
      if (user && video.user.id) {
        const following = await checkFollowStatus(user.id, video.user.id);
        setIsFollowing(following);
      }
    };
    syncFollow();
  }, [user, video.user.id]);

  useEffect(() => {
    if (isActive && !isPaused && !globalPause && isFocused) {
      // Intelligent Muting Handshake
      if (video.music?.url && musicPlayer) {
        player.muted = true;
        try { musicPlayer.play(); } catch (e) {}
      } else {
        player.muted = false;
      }
      
      try { 
        if (player) player.play(); 
      } catch (e) {
        console.warn('[VideoItem] Playback sync failed:', e.message);
      }
      startDiscAnimation();
      playStartTime.current = Date.now();

      if (!viewRecorded.current) {
        const timer = setTimeout(() => {
          if (!profile?.incognito_mode) {
            recordView(video.id);
          } else {
            console.log('Stealth Mode: Skipping view record');
          }
          viewRecorded.current = true;
        }, 1000);
        return () => clearTimeout(timer);
      }
    } else {
      try { 
        if (player) player.pause(); 
      } catch (e) {
        console.warn('[VideoItem] Pause sync failed:', e.message);
      }
      if (musicPlayer) {
        try { musicPlayer.pause(); } catch (e) {}
      }
      if (player) player.muted = true;
      discRotation.stopAnimation();
      
      if (playStartTime.current) {
        const sessionTime = (Date.now() - playStartTime.current) / 1000;
        if (sessionTime > 0.5 && !profile?.incognito_mode) {
          recordEngagement(user?.id, video.id, sessionTime, totalDur, source);
        }
        playStartTime.current = null;
      }
    }
  }, [isActive, isPaused, globalPause, isFocused, player, musicPlayer]); // Added player and musicPlayer to ensure reactivity

  // Record engagement on unmount
  useEffect(() => {
    return () => {
      if (playStartTime.current) {
        const sessionTime = (Date.now() - playStartTime.current) / 1000;
        if (sessionTime > 0.5 && !profile?.incognito_mode) {
          recordEngagement(user?.id, video.id, sessionTime, totalDur, source);
        }
      }
    };
  }, []);

  const togglePlayPause = () => {
    const nextPaused = !isPaused;
    setIsPaused(nextPaused);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    // Pulse Status Icon
    setShowStatusIcon(true);
    statusIconScale.setValue(0);
    Animated.sequence([
      Animated.spring(statusIconScale, { 
        toValue: 1.5, 
        friction: 3, 
        useNativeDriver: true 
      }),
      Animated.timing(statusIconScale, { 
        toValue: 0, 
        duration: 200, 
        delay: 400, 
        useNativeDriver: true 
      })
    ]).start(() => setShowStatusIcon(false));
  };

  // Neural Progress Sync: Drives the progress bar natively
  useEffect(() => {
    if (!isActive || isPaused || !player) return;

    const interval = setInterval(() => {
      const current = player.currentTime || 0;
      const total = player.duration || 1;
      progressAnim.setValue((current / total) * 100);
    }, 100);

    return () => clearInterval(interval);
  }, [isActive, isPaused, player]);

  // Warmup Sentinel: Delays heavy rendering during fast scrolls
  useEffect(() => {
    if (isActive) {
      const timer = setTimeout(() => setIsWarmingUp(false), 100);
      return () => clearTimeout(timer);
    } else {
      setIsWarmingUp(true);
    }
  }, [isActive]);

  useEffect(() => {
    // Reset view recording when video becomes inactive
    if (!isActive) {
      viewRecorded.current = false;
    }
  }, [isActive]);

  const startDiscAnimation = () => {
    Animated.loop(
      Animated.timing(discRotation, {
        toValue: 1,
        duration: 3000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  };

  const handleFollow = () => {
    if (isFollowing) return;
    
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setIsFollowing(true);

    // Kinetic Pop Animation
    Animated.parallel([
      Animated.spring(followScale, {
        toValue: 1.5,
        friction: 4,
        useNativeDriver: true
      }),
      Animated.timing(followOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true
      })
    ]).start();

    if (user) {
      followUser(user.id, video.user.id);
    }
  };

  const handleTap = () => {
    const now = Date.now();
    const DOUBLE_TAP_DELAY = 300;
    
    if (lastTap.current && (now - lastTap.current) < DOUBLE_TAP_DELAY) {
      handleDoubleTap();
    } else {
      togglePlayPause();
    }
    lastTap.current = now;
  };

  const toggleUi = () => {
    const nextValue = isUiVisible ? 0 : 1;
    setIsUiVisible(!isUiVisible);
    Animated.timing(uiOpacity, {
      toValue: nextValue,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const handleDoubleTap = () => {
    if (!liked) handleLike();
    
    // Heart Pulse Animation
    heartScale.setValue(0);
    Animated.sequence([
      Animated.spring(heartScale, {
        toValue: 1,
        friction: 3,
        useNativeDriver: true,
      }),
      Animated.timing(heartScale, {
        toValue: 0,
        duration: 200,
        delay: 500,
        useNativeDriver: true,
      })
    ]).start();
  };

  const handleLike = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const newLikedState = !liked;
    setLiked(newLikedState);
    setLikesCount(prev => newLikedState ? prev + 1 : prev - 1);
    
    if (newLikedState && user) {
      likeVideo(video.id, user.id);
      
      // Feature: Off-Screen Notification Signaling
      if (video.user.id !== user.id) {
        notificationService.sendPushNotification(
          video.user.id,
          'New Vibe Resonated! ❤️',
          `${user.username} liked your video.`,
          { type: 'like', video_id: video.id }
        );
      }
    }
  };

  const handleSave = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newSavedState = !saved;
    setSaved(newSavedState);
    setBookmarksCount(prev => newSavedState ? prev + 1 : Math.max(0, prev - 1));
    
    if (newSavedState && user) {
      saveVideo(video.id, user.id);
      if (notificationService && notificationService.scheduleNeuralNotification) {
        notificationService.scheduleNeuralNotification(
          "NODE SAVED 🌌",
          "This vibration has been securely added to your personal vault."
        );
      }
    }
  };

  const handleShare = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowShare(true);
    setSharesCount(prev => prev + 1);
    shareVideo(video.id);

    // Feature: Off-Screen Notification Signaling
    if (user && video.user.id !== user.id) {
      notificationService.sendPushNotification(
        video.user.id,
        'Frequency Transmitted! 🔗',
        `${user.username} shared your video.`,
        { type: 'share', video_id: video.id }
      );
    }
  };

  const spin = discRotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  // Optimized status checks
  const playerStatus = player?.status;
  const totalDur = player?.duration || 1;

  const handleGesture = ({ nativeEvent }) => {
    if (nativeEvent.state === State.END) {
      if (nativeEvent.translationX < -80) {
        // Swipe Left -> Profile
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        navigation?.navigate('UserProfile', { userId: video.user.id });
      }
    }
  };

  return (
    <PanGestureHandler
      onHandlerStateChange={handleGesture}
      activeOffsetX={[-20, 20]}
      failOffsetY={[-20, 20]}
    >
      <TouchableOpacity 
        activeOpacity={1} 
        onPress={handleTap} 
        style={[styles.container, { width: windowWidth, height: containerHeight || windowHeight, flexDirection: useSidePanel ? 'row' : 'column' }]}
      >
      {/* Neural Full Screen Bridge (Android Foldable) */}
      <View style={[useSidePanel ? styles.videoContainerLargeAndroid : styles.videoContainerPortrait]}>
        {/* Cinematic Backdrop for Large Screens (Backdrop only if using side panel, otherwise pure full screen) */}
        {useSidePanel && (
          <Image 
            source={{ uri: video.thumbnail_url || video.cover }} 
            style={StyleSheet.absoluteFill} 
            blurRadius={50}
          />
        )}
        
        <View style={[styles.videoWrapper, useSidePanel ? { width: videoWidth, alignSelf: 'center' } : { width: '100%' }]}>
          <VideoView
            player={player}
            style={styles.video}
            contentFit="contain"
            fullscreenOptions={{ enabled: false }}
            allowsPictureInPicture={false}
          />
          
          {/* Buffered Loading State */}
          {playerStatus === 'loading' && (
            <View style={styles.loadingOverlay}>
              <NeuralPulse visible={true} />
            </View>
          )}
          
          {/* Play/Pause Pulse Icon */}
          {showStatusIcon && (
            <View style={styles.statusIconOverlay}>
              <Animated.View style={{ transform: [{ scale: statusIconScale }] }}>
                <Ionicons name={isPaused ? "pause" : "play"} size={80} color="rgba(255,255,255,0.6)" />
              </Animated.View>
            </View>
          )}

          {/* Double Tap Heart - only on video area */}
          <View style={styles.heartContainer}>
            <Animated.View style={{ transform: [{ scale: heartScale }] }}>
              <Ionicons name="heart" size={isLargeScreen ? 80 : 120} color={Colors.like} />
            </Animated.View>
          </View>
        </View>

        {!useSidePanel && (
          <View style={styles.progressBarContainer}>
             <Animated.View style={[styles.progressBar, { width: progressAnim.interpolate({
               inputRange: [0, 100],
               outputRange: ['0%', '100%']
             }), backgroundColor: '#00CCFF' }]} />
          </View>
        )}
      </View>

      {useSidePanel ? (
        <View style={[styles.rightPanelLandscape, { backgroundColor: isDark ? '#0a0a0a' : colors.surfaceElevated }]}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.landscapeScrollContent}>
            <View style={styles.landscapeUserHeader}>
              <TouchableOpacity 
                style={styles.landscapeAvatarContainer}
                onPress={() => navigation?.navigate('UserProfile', { userId: video.user.id })}
              >
                <SafeAvatar 
                  uri={video.user.avatar || video.profile_picture} 
                  style={styles.landscapeAvatar} 
                />
                {!!(!isFollowing) && (
                  <TouchableOpacity style={styles.landscapeFollowButton} onPress={handleFollow}>
                    <Ionicons name="add" size={12} color="#fff" />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
              <View>
                <Text style={styles.landscapeUsername}>{video.user.username}</Text>
                <TouchableOpacity style={styles.landscapeFollowBtn}>
                  <Text style={styles.landscapeFollowText}>Follow</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.landscapeDescription}>{video.caption}</Text>
            
            <View style={styles.landscapeMusicRow}>
              <AudioVisualizer 
                isActive={isActive && !isPaused} 
                isMusic={!!video.music?.url}
              />
              <Text style={styles.landscapeMusicText} numberOfLines={1}>{video.music.title} - {video.music.artist}</Text>
            </View>

            <View style={styles.landscapeStatsRow}>
              <View style={styles.landscapeStatItem}>
                <Ionicons name="eye-outline" size={26} color="rgba(255,255,255,0.6)" />
                <Text style={styles.landscapeStatText}>{formatNumber(video.views)}</Text>
              </View>

              <TouchableOpacity style={styles.landscapeStatItem} onPress={handleLike}>
                <Ionicons name={liked ? "heart" : "heart-outline"} size={28} color={liked ? Colors.like : "#fff"} />
                <Text style={styles.landscapeStatText}>{formatNumber(likesCount)}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.landscapeStatItem} onPress={() => setShowComments(true)}>
                <Ionicons name="chatbubble-ellipses-outline" size={26} color="#fff" />
                <Text style={styles.landscapeStatText}>{formatNumber(video.comments)}</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.landscapeStatItem} onPress={handleSave}>
                <Ionicons name={saved ? "bookmark" : "bookmark-outline"} size={26} color={saved ? Colors.primary : "#fff"} />
                <Text style={styles.landscapeStatText}>{formatNumber(bookmarksCount)}</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.landscapeStatItem} onPress={handleShare}>
                <Ionicons name="share-social-outline" size={26} color="#fff" />
                <Text style={styles.landscapeStatText}>{formatNumber(sharesCount)}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.landscapeDivider} />
            <Text style={styles.landscapeSectionTitle}>Comments</Text>
            <View style={styles.landscapeMockComments}>
               <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12 }}>Tap the chat icon to view and post comments</Text>
            </View>
          </ScrollView>
          
          <View style={[styles.progressBarContainer, { position: 'relative' }]}>
            <Animated.View style={[styles.progressBar, { width: progressAnim.interpolate({
              inputRange: [0, 100],
              outputRange: ['0%', '100%']
            }) }]}>
              <View style={styles.progressLeadPoint} />
            </Animated.View>
          </View>
        </View>
      ) : (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: uiOpacity }]}>
          {/* Subtle Ambient Glow - Hardware Accelerated */}
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.3)', 'rgba(0,0,0,0.85)']}
            style={styles.bottomOverlay}
          />

          <View style={styles.contentContainer}>
            {/* Left Column: Metadata Node */}
            <View style={styles.leftColumn}>
                <TouchableOpacity 
                  style={styles.usernameRow}
                  onPress={() => navigation?.navigate('UserProfile', { userId: video.user.id })}
                >
                  <Text style={styles.username}>@{video.user.username}</Text>
                  {(video.user.artist_verified || video.user.is_artist) && (
                    <View style={styles.neuralBadge}>
                      <Ionicons name="shield-checkmark" size={12} color="#00CCFF" />
                    </View>
                  )}
                </TouchableOpacity>
                <Text style={styles.description} numberOfLines={2}>
                  {video.caption}
                </Text>
              
              <View style={styles.audioNode}>
                  <AudioVisualizer 
                    isActive={isActive && !isPaused} 
                    isMusic={!!video.music?.url}
                  />
                  <Ionicons name="musical-notes" size={14} color="#fff" style={{ marginRight: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.8, shadowRadius: 2 }} />
                  <Animated.View style={styles.musicMarquee}>
                    <Text style={styles.musicText} numberOfLines={1}>
                      {video.music.is_original 
                        ? `Original Sound - @${video.user.username}` 
                        : `${video.music.title} - ${video.music.artist}`}
                    </Text>
                  </Animated.View>
              </View>
            </View>

            {/* Right Column: Interaction Pillar */}
            <View style={styles.rightColumn}>
                <View style={styles.avatarWrapper}>
                  <TouchableOpacity onPress={() => navigation?.navigate('UserProfile', { userId: video.user.id })}>
                    <SafeAvatar 
                      uri={video.user.avatar || video.profile_picture} 
                      style={styles.avatar} 
                    />
                  </TouchableOpacity>
                  {!!(!isFollowing && user?.id !== video.user.id) && (
                    <TouchableOpacity style={styles.miniFollowBtn} onPress={handleFollow}>
                      <Ionicons name="add" size={12} color="#fff" />
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity style={styles.pillarAction} onPress={handleLike}>
                  <Ionicons 
                    name={liked ? "heart" : "heart-outline"} 
                    size={28} 
                    color={liked ? Colors.like : "#fff"} 
                  />
                  <Text style={styles.pillarText}>{formatNumber(likesCount)}</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.pillarAction} onPress={() => setShowComments(true)}>
                  <Ionicons name="chatbubble-outline" size={26} color="#fff" />
                  <Text style={styles.pillarText}>{formatNumber(video.comments)}</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.pillarAction} onPress={handleSave}>
                  <Ionicons name={saved ? "bookmark" : "bookmark-outline"} size={26} color={saved ? Colors.primary : "#fff"} />
                  <Text style={styles.pillarText}>{formatNumber(bookmarksCount)}</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.pillarAction} onPress={handleShare}>
                  <Ionicons name="share-social-outline" size={26} color="#fff" />
                  <Text style={styles.pillarText}>{formatNumber(sharesCount)}</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.pillarAction} onPress={() => setShowGiftSheet(true)}>
                   <LinearGradient colors={['#FFD700', '#FFA500']} style={styles.giftIconBg}>
                      <Ionicons name="gift" size={18} color="#000" />
                   </LinearGradient>
                </TouchableOpacity>

              <Animated.View style={[styles.discNode, { transform: [{ rotate: spin }] }]}>
                <SafeAvatar 
                  uri={video.music?.cover || video.user?.avatar || video.profile_picture} 
                  style={styles.discImage} 
                />
                <LinearGradient 
                  colors={['transparent', 'rgba(0, 204, 255, 0.4)']} 
                  style={StyleSheet.absoluteFill} 
                />
              </Animated.View>
            </View>
          </View>
        </Animated.View>
      )}

      {/* Progress Bar */}
      {!useSidePanel && (
        <View style={styles.progressBarContainer}>
          <Animated.View style={[styles.progressBar, { 
            width: progressAnim.interpolate({
              inputRange: [0, 100],
              outputRange: ['0%', '100%']
            }), 
            backgroundColor: '#00CCFF' 
          }]}>
             <View style={[styles.progressLeadPoint, { backgroundColor: '#fff', shadowColor: '#00CCFF', shadowRadius: 10, shadowOpacity: 1 }]} />
          </Animated.View>
        </View>
      )}

      {/* Engagement Sheets - still available for deeper views */}
      <EngagementSheet 
        visible={showComments} 
        onClose={() => setShowComments(false)} 
        title={`${formatNumber(video.comments)} Comments`}
        type="comments"
        videoId={video.id}
      />
      <EngagementSheet 
        visible={showShare} 
        onClose={() => setShowShare(false)} 
        title="Share to"
        type="share"
        videoId={video.id}
      />
      <EngagementSheet 
        visible={showGiftSheet} 
        onClose={() => setShowGiftSheet(false)} 
        title="Neural Gifting"
        type="gifts"
        videoId={video.id}
        videoOwnerId={video.user_id}
      />
    </TouchableOpacity>
    </PanGestureHandler>
  );
}, (prev, next) => {
  return prev.isActive === next.isActive && 
         prev.video?.id === next.video?.id && 
         prev.isPaused === next.isPaused &&
         prev.containerHeight === next.containerHeight;
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#000',
    overflow: 'hidden',
  },
  videoContainerPortrait: {
    flex: 1,
  },
  videoContainerLargeAndroid: {
    flex: Platform.OS === 'android' ? 1 : 0.7,
    backgroundColor: '#000',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  videoWrapper: {
    height: '100%',
    backgroundColor: '#000',
  },
  video: {
    ...StyleSheet.absoluteFillObject,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  statusIconOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    pointerEvents: 'none',
  },
  heartContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 15,
    pointerEvents: 'none',
  },
  bottomOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 400,
  },
  contentContainer: {
    position: 'absolute',
    bottom: 110,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 15,
  },
  leftColumn: {
    flex: 1,
    paddingBottom: 10,
  },
  metadataPill: {
    padding: 15,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: 15,
    overflow: 'hidden',
    maxWidth: '90%',
  },
  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  username: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.5,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  neuralBadge: {
    marginLeft: 6,
    backgroundColor: 'rgba(0, 204, 255, 0.15)',
    padding: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.3)',
  },
  description: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  audioNode: {
    alignSelf: 'flex-start',
  },
  audioPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    overflow: 'hidden',
  },
  visualizerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 12,
    marginRight: 12,
    gap: 2,
  },
  visualizerBar: {
    width: 2,
    height: 12,
    backgroundColor: '#00CCFF',
    borderRadius: 1,
  },
  musicMarquee: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  musicText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    maxWidth: 200,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  rightColumn: {
    width: 70,
    alignItems: 'center',
  },
  interactionPillar: {
    alignItems: 'center',
    gap: 20,
    marginBottom: 20,
  },
  avatarWrapper: {
    width: 50,
    height: 50,
    position: 'relative',
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: '#fff',
  },
  miniFollowBtn: {
    position: 'absolute',
    bottom: -4,
    alignSelf: 'center',
    backgroundColor: '#FF3399',
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#000',
  },
  pillarAction: {
    alignItems: 'center',
    gap: 4,
  },
  pillarText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  giftIconBg: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FFD700',
    shadowRadius: 5,
    shadowOpacity: 0.5,
  },
  discNode: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
    backgroundColor: '#111',
  },
  discImage: {
    width: '100%',
    height: '100%',
    opacity: 0.6,
  },
  progressBarContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  progressBar: {
    height: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  progressLeadPoint: {
    width: 6,
    height: 6,
    borderRadius: 3,
    position: 'absolute',
    right: -3,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 5,
  },
  pulseContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 60,
    height: 60,
  },
  pulseCircle: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  pulseDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 10,
  },
  statusIconOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
    zIndex: 1,
  },
  skeletonContainer: {
    flex: 1,
    padding: 20,
    justifyContent: 'flex-end',
  },
  skeletonRightPillar: {
    position: 'absolute',
    right: 15,
    bottom: 120,
    alignItems: 'center',
  },
  skeletonCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#222',
    marginBottom: 20,
  },
  skeletonIcon: {
    width: 30,
    height: 30,
    borderRadius: 6,
    backgroundColor: '#222',
    marginBottom: 25,
  },
  skeletonMetadata: {
    marginBottom: 40,
    paddingLeft: 10,
  },
  skeletonLineShort: {
    width: 120,
    height: 16,
    borderRadius: 4,
    backgroundColor: '#222',
    marginBottom: 10,
  },
  skeletonLineLong: {
    width: 200,
    height: 12,
    borderRadius: 4,
    backgroundColor: '#1a1a1a',
  },
});

export default React.memo(VideoItem, (prevProps, nextProps) => {
  return (
    prevProps.isActive === nextProps.isActive &&
    prevProps.isPaused === nextProps.isPaused &&
    prevProps.video?.id === nextProps.video?.id &&
    prevProps.containerHeight === nextProps.containerHeight &&
    prevProps.source === nextProps.source
  );
});
