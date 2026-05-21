import i18n from '../i18n';
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  ScrollView,
  useWindowDimensions,
  StatusBar,
  FlatList,
  Image,
  Linking,
  Animated
} from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { movieService } from '../services/movieService';

const MOCK_EPISODES = [
  { id: 'ep1', episode_number: 1, name: 'SYNAPSE OVERLOAD', overview: 'The digital grid faces an unprecedented disruption as the AI network goes rogue.', runtime: 42, season_number: 1, still_path: null },
  { id: 'ep2', episode_number: 2, name: 'THE NEURAL GRID', overview: 'Kendall goes deep undercover inside the mainframe to decrypt the lost frequency.', runtime: 45, season_number: 1, still_path: null },
  { id: 'ep3', episode_number: 3, name: 'CYBER SHADOWS', overview: 'A mysterious hacker syndicate threats to wipe the database permanently.', runtime: 48, season_number: 1, still_path: null },
  { id: 'ep4', episode_number: 4, name: 'QUANTUM REACH', overview: 'The first successful dimensional handshake is established across the timeline.', runtime: 50, season_number: 1, still_path: null },
  { id: 'ep5', episode_number: 5, name: 'SPECTRAL RISE', overview: 'Unleashing the v2.9.9 core update to synchronize the neural links.', runtime: 44, season_number: 2, still_path: null },
  { id: 'ep6', episode_number: 6, name: 'TWIN PARITY', overview: 'Perfect simulation parity is achieved, but at a catastrophic memory pressure cost.', runtime: 52, season_number: 2, still_path: null }
];

const MoviePlayerScreen = ({ route, navigation }) => {
  const { id, type, videoUri, title, description, rating, releaseDate, duration, isCloudGame } = route.params || {};

  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const [episodes, setEpisodes] = useState([]);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [seasons, setSeasons] = useState([1]);
  const [activeEpisode, setActiveEpisode] = useState(null);
  const [activeTitle, setActiveTitle] = useState(title);
  const [activeDesc, setActiveDesc] = useState(description);
  const [resumedTime, setResumedTime] = useState(0);
  const [watchmodeSources, setWatchmodeSources] = useState([]);
  const [trailers, setTrailers] = useState([]);
  const [isTrailerMode, setIsTrailerMode] = useState(false);

  // Cloud Gaming Interaction States
  const [controllerToast, setControllerToast] = useState('');
  const [isSyncingRig, setIsSyncingRig] = useState(false);
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const syncAnim = useRef(new Animated.Value(0)).current;

  // Statically require the high-fidelity local movie asset
  const localMovieSource = require('../../assets/videos/videoplayback.mp4');

  // Determine correct final source
  const isPlaceholder = !videoUri || videoUri.includes('mixkit.co') || videoUri === 'videoplayback';
  const initialSource = (videoUri && videoUri.startsWith('http') && !isPlaceholder)
    ? { uri: videoUri }
    : localMovieSource;

  // Initialize expo-video player
  const player = useVideoPlayer(initialSource, playerInstance => {
    playerInstance.loop = true;
    playerInstance.play();
  });

  const playTrailer = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setIsTrailerMode(true);
    
    // Select high-fidelity direct stream for trailer
    const trailerStream = (id === 11) 
      ? 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8'
      : 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4';
      
    player.replaceAsync({ uri: trailerStream });
    player.play();
  };

  const playFullMovie = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setIsTrailerMode(false);
    
    // Restore primary stream/fallback
    const restoreSource = (videoUri && videoUri.startsWith('http') && !isPlaceholder)
      ? { uri: videoUri }
      : localMovieSource;
      
    player.replaceAsync(restoreSource);
    player.play();
  };

  // Trigger floating toast notifications for gamepad input actions
  const showControllerToast = (msg) => {
    setControllerToast(msg);
    Animated.sequence([
      Animated.timing(toastOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.delay(1800),
      Animated.timing(toastOpacity, { toValue: 0, duration: 300, useNativeDriver: true })
    ]).start();
  };

  // Perform full visual network rig synchronization
  const triggerRigSynchronization = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setIsSyncingRig(true);
    showControllerToast('SYNAPSE RE-SYNC: PURGING STREAMING JITTER');
    
    Animated.sequence([
      Animated.timing(syncAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.timing(syncAnim, { toValue: 0, duration: 600, useNativeDriver: true })
    ]).start(() => {
      setIsSyncingRig(false);
    });
  };

  // Custom key/gamepad command trigger simulation mapping D-pad movements and controller actions
  const triggerGamepadAction = (action) => {
    if (!player) return;

    switch (action) {
      case 'A':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        if (player.playing) {
          player.pause();
          showControllerToast('BUTTON A: PAUSED CLOUD STREAM');
        } else {
          player.play();
          showControllerToast('BUTTON A: RESUMED CLOUD STREAM');
        }
        break;
      case 'B':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        showControllerToast('BUTTON B: BACK TO COMMAND CONSOLE');
        break;
      case 'X':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        showControllerToast('BUTTON X: CALIBRATED RIG LATENCY');
        break;
      case 'Y':
        triggerRigSynchronization();
        break;
      case 'LEFT':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const backTime = Math.max(0, player.currentTime - 10);
        player.currentTime = backTime;
        showControllerToast('D-PAD LEFT: REWINDING 10 SECONDS');
        break;
      case 'RIGHT':
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const forwardTime = player.currentTime + 10;
        player.currentTime = forwardTime;
        showControllerToast('D-PAD RIGHT: FAST-FORWARDING 10 SECONDS');
        break;
      default:
        break;
    }
  };

  // 0. Fetch Custom Direct Stream from Supabase if available
  useEffect(() => {
    const resolveDirectStream = async () => {
      if (id) {
        try {
          const directUrl = await movieService.fetchDirectMediaStream(id, type || 'movie');
          if (directUrl) {
            console.log('[MoviePlayer] Found direct database stream URL:', directUrl);
            player.replaceAsync({ uri: directUrl });
            player.play();
          }
        } catch (err) {
          console.log('[MoviePlayer] Custom direct stream lookup failed:', err.message);
        }
      }
    };
    resolveDirectStream();
  }, [id, type]);

  // 0.5 Fetch TMDB Official Trailers and Videos
  useEffect(() => {
    const fetchTrailers = async () => {
      if (id) {
        try {
          const videoList = type === 'show'
            ? await movieService.fetchShowVideos(id)
            : await movieService.fetchMovieVideos(id);
          
          if (videoList && videoList.length > 0) {
            const officialTrailers = videoList.filter(
              v => v.site?.toLowerCase() === 'youtube' && v.type?.toLowerCase() === 'trailer'
            );
            setTrailers(officialTrailers.length > 0 ? officialTrailers : videoList);
          }
        } catch (err) {
          console.log('[MoviePlayer] Error fetching trailers:', err);
        }
      }
    };
    fetchTrailers();
  }, [id, type]);

  // 1. Fetch TV Seasons & Episodes Details
  useEffect(() => {
    const fetchTVMetadata = async () => {
      if (type === 'show' && id) {
        try {
          const details = await movieService.fetchShowDetails(id);
          if (details && details.seasons) {
            const seasonNums = details.seasons.map(s => s.season_number).filter(n => n > 0);
            setSeasons(seasonNums.length > 0 ? seasonNums : [1]);
            
            const seasonDetails = await movieService.fetchShowSeasonDetails(id, selectedSeason);
            if (seasonDetails && seasonDetails.episodes) {
              setEpisodes(seasonDetails.episodes);
              if (seasonDetails.episodes.length > 0) {
                setActiveEpisode(seasonDetails.episodes[0]);
                setActiveTitle(`${title.toUpperCase()} • S1:E1 ${seasonDetails.episodes[0].name}`);
                setActiveDesc(seasonDetails.episodes[0].overview);
              }
            } else {
              setEpisodes(MOCK_EPISODES.filter(e => e.season_number === 1));
            }
          } else {
            setSeasons([1, 2]);
            const filteredMock = MOCK_EPISODES.filter(e => e.season_number === 1);
            setEpisodes(filteredMock);
            if (filteredMock.length > 0) {
              setActiveEpisode(filteredMock[0]);
              setActiveTitle(`${title.toUpperCase()} • S1:E1 ${filteredMock[0].name}`);
              setActiveDesc(filteredMock[0].overview);
            }
          }
        } catch (e) {
          console.error('[MoviePlayer] Error fetching seasons:', e);
          setSeasons([1, 2]);
          setEpisodes(MOCK_EPISODES.filter(e => e.season_number === 1));
        }
      }
    };
    fetchTVMetadata();
  }, [id, type]);

  // 2. Fetch Watchmode Streaming Sources & Platforms
  useEffect(() => {
    const getSources = async () => {
      if (id) {
        try {
          const sources = await movieService.fetchWatchmodeSources(id, type || 'movie');
          const uniqueSources = [];
          const seen = new Set();
          if (Array.isArray(sources)) {
            for (const src of sources) {
              if (src.web_url && !seen.has(src.name)) {
                seen.add(src.name);
                uniqueSources.push(src);
              }
            }
          }
          setWatchmodeSources(uniqueSources.slice(0, 8));
        } catch (err) {
          console.log('[MoviePlayer] Watchmode sources failed to resolve:', err);
        }
      }
    };
    getSources();
  }, [id, type]);

  // 3. Load dynamic Season Switcher
  const handleSeasonChange = async (seasonNum) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSelectedSeason(seasonNum);
    
    try {
      const seasonDetails = await movieService.fetchShowSeasonDetails(id, seasonNum);
      if (seasonDetails && seasonDetails.episodes) {
        setEpisodes(seasonDetails.episodes);
      } else {
        setEpisodes(MOCK_EPISODES.filter(e => e.season_number === seasonNum));
      }
    } catch (e) {
      setEpisodes(MOCK_EPISODES.filter(e => e.season_number === seasonNum));
    }
  };

  // 4. Play selected Episode
  const playEpisode = (episode) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setActiveEpisode(episode);
    setActiveTitle(`${title.toUpperCase()} • S${selectedSeason}:E${episode.episode_number} ${episode.name}`);
    setActiveDesc(episode.overview || description);

    try {
      player.replaceAsync(localMovieSource);
      player.play();
    } catch (e) {
      console.log('[MoviePlayer] Safe catch on replace/play episode:', e.message);
    }
  };

  // 5. Progress Loading & Auto-Seek Restoration
  useEffect(() => {
    const loadSavedProgress = async () => {
      const progressKey = isCloudGame 
        ? `@cloud_gaming_progress:${type || 'movie'}:${id || 'local'}`
        : `@twin_tv_progress:${type || 'movie'}:${id || 'local'}`;
        
      try {
        const savedTime = await AsyncStorage.getItem(progressKey);
        if (savedTime) {
          const parsedSeconds = parseFloat(savedTime);
          if (parsedSeconds > 10) {
            console.log(`[MoviePlayer] Restoring saved progress: ${parsedSeconds}s`);
            setResumedTime(parsedSeconds);
            try {
              player.currentTime = parsedSeconds;
            } catch (seekErr) {
              console.log('[MoviePlayer] Safe catch on initial seekTo:', seekErr.message);
            }
          }
        }
      } catch (err) {
        console.warn('AsyncStorage load failed:', err);
      }
    };
    loadSavedProgress();
  }, [id, type, isCloudGame]);

  // 6. Periodic Progress Saving (Continue Watching Store)
  useEffect(() => {
    const progressKey = isCloudGame 
      ? `@cloud_gaming_progress:${type || 'movie'}:${id || 'local'}`
      : `@twin_tv_progress:${type || 'movie'}:${id || 'local'}`;

    const interval = setInterval(async () => {
      try {
        if (player) {
          const currentTime = player.currentTime;
          if (currentTime > 5) {
            await AsyncStorage.setItem(progressKey, currentTime.toString());
          }
        }
      } catch (err) {
        // Silent catch
      }
    }, 4000);

    return () => {
      clearInterval(interval);
      try {
        if (player) {
          const currentTime = player.currentTime;
          if (currentTime > 5) {
            AsyncStorage.setItem(progressKey, currentTime.toString()).catch(() => {});
          }
        }
      } catch (err) {
        // Silent catch
      }
    };
  }, [player, id, type, isCloudGame]);

  // Landscape View (Edge-to-Edge Theater Screen)
  if (isLandscape) {
    return (
      <View style={styles.fullscreenContainer}>
        <StatusBar hidden />
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          nativeControls={true}
        />
        
        <TouchableOpacity 
          style={styles.floatingLandscapeBack}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.goBack();
          }}
        >
          <BlurView intensity={45} tint="dark" style={styles.landscapeBackBlur}>
            <Ionicons name="close" size={24} color="#fff" />
          </BlurView>
        </TouchableOpacity>
      </View>
    );
  }

  // Calculate neon scanning sync grid scaling
  const scanScale = syncAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.8, 1.2]
  });

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#040209', '#08051a', '#020105']} style={StyleSheet.absoluteFill} />

      {/* Premium Top Navigation Bar */}
      <View style={styles.portraitNavBar}>
        <TouchableOpacity 
          style={styles.portraitBackBtn} 
          onPress={() => { 
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); 
            navigation.goBack(); 
          }}
        >
          <Ionicons name="chevron-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.navTitle} numberOfLines={1}>
          {isCloudGame ? '👾 CLOUD PLAYSTREAM' : (activeTitle ? activeTitle.toUpperCase() : "TWIN CINEMA")}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Main Video View Box */}
      <View style={styles.playerContainer}>
        <VideoView
          player={player}
          style={styles.videoView}
          contentFit="contain"
          nativeControls={true}
        />

        {/* Sync Rig Scan Overlay Grid */}
        {isSyncingRig && (
          <Animated.View style={[styles.syncOverlay, { transform: [{ scale: scanScale }] }]}>
            <LinearGradient
              colors={['rgba(0, 204, 255, 0.15)', 'transparent', 'rgba(255, 51, 153, 0.15)']}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.syncScanLine} />
          </Animated.View>
        )}

        {isTrailerMode && (
          <BlurView intensity={35} tint="dark" style={styles.trailerBadgeOverlay}>
            <View style={styles.trailerIndicator} />
            <Text style={styles.trailerIndicatorText}>{i18n.t('trailer_mode')}</Text>
            <TouchableOpacity style={styles.inlineSwitchBtn} onPress={playFullMovie}>
              <Text style={styles.inlineSwitchText}>{i18n.t('play_full_movie')}</Text>
            </TouchableOpacity>
          </BlurView>
        )}

        {/* Active Gamepad Input Feedback Toast */}
        <Animated.View style={[styles.controllerToastContainer, { opacity: toastOpacity }]}>
          <BlurView intensity={45} tint="dark" style={styles.controllerToastCapsule}>
            <MaterialCommunityIcons name="gamepad-variant" size={14} color="#00FFCC" />
            <Text style={styles.controllerToastText}>{controllerToast}</Text>
          </BlurView>
        </Animated.View>
      </View>

      <ScrollView contentContainerStyle={styles.detailContainer} showsVerticalScrollIndicator={false}>
        {/* Progress Resumed Toast Banner */}
        {resumedTime > 0 && (
          <BlurView intensity={25} tint="dark" style={styles.resumeBanner}>
            <MaterialCommunityIcons name="history" size={16} color="#00FFCC" />
            <Text style={styles.resumeText}>
              RESUMED FROM {Math.floor(resumedTime / 60)}m {Math.floor(resumedTime % 60)}s
            </Text>
          </BlurView>
        )}

        {/* Rotate Phone Reminder Banner */}
        <BlurView intensity={20} tint="dark" style={styles.rotateReminder}>
          <MaterialCommunityIcons name="phone-rotate-landscape" size={20} color="#00CCFF" />
          <Text style={styles.rotateText}>{i18n.t('rotate_phone_for_landscape_theater')}</Text>
        </BlurView>

        {/* Dynamic Interactive Cloud Gamepad section */}
        {isCloudGame && (
          <View style={styles.gamepadSection}>
            <BlurView intensity={30} tint="dark" style={styles.gamepadCapsule}>
              {/* Header stats HUD */}
              <View style={styles.gamepadHeader}>
                <View style={styles.gamepadTitleRow}>
                  <Ionicons name="game-controller" size={16} color="#00CCFF" />
                  <Text style={styles.gamepadTitle}>{i18n.t('system_console_inputs')}</Text>
                </View>
                <View style={styles.gamepadStatusBadge}>
                  <View style={styles.greenPulseDot} />
                  <Text style={styles.gamepadStatusText}>{i18n.t('latency_11ms')}</Text>
                </View>
              </View>

              {/* Gamepad layout grid */}
              <View style={styles.gamepadLayout}>
                {/* Digital D-pad */}
                <View style={styles.dpadWrapper}>
                  <View style={styles.dpadCircle}>
                    <TouchableOpacity style={styles.dpadUp} onPress={() => showControllerToast('D-PAD UP: VOLUME INCREASED')}>
                      <Ionicons name="chevron-up" size={18} color="rgba(255,255,255,0.6)" />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.dpadLeft} onPress={() => triggerGamepadAction('LEFT')}>
                      <Ionicons name="chevron-back" size={18} color="rgba(255,255,255,0.6)" />
                    </TouchableOpacity>
                    <View style={styles.dpadCenter} />
                    <TouchableOpacity style={styles.dpadRight} onPress={() => triggerGamepadAction('RIGHT')}>
                      <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.6)" />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.dpadDown} onPress={() => showControllerToast('D-PAD DOWN: VOLUME DECREASED')}>
                      <Ionicons name="chevron-down" size={18} color="rgba(255,255,255,0.6)" />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Secondary Select / Start Column */}
                <View style={styles.centerPills}>
                  <TouchableOpacity style={styles.syncRigBtn} onPress={() => triggerGamepadAction('Y')}>
                    <LinearGradient
                      colors={['rgba(0,255,204,0.15)', 'rgba(0,204,255,0.05)']}
                      style={styles.syncRigGradient}
                    >
                      <Ionicons name="wifi" size={14} color="#00FFCC" />
                      <Text style={styles.syncRigText}>{i18n.t('rig_re_sync')}</Text>
                    </LinearGradient>
                  </TouchableOpacity>

                  <TouchableOpacity 
                    style={styles.launchWebRigBtn} 
                    onPress={() => {
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                      
                      // Dynamically build GeForce NOW deep-link or search query focusing on the game title!
                      let targetUrl = "https://play.geforcenow.com";
                      if (title) {
                        const cleanTitle = title.replace('👾', '').trim();
                        // Real-world GFN Game-ID mappings for featured campaigns
                        const gfnMappings = {
                          'CYBERPUNK 2077': '17940711',
                          'THE WITCHER 3': '21450982',
                          'ELDEN RING': '18239023'
                        };
                        
                        const matchedId = gfnMappings[cleanTitle];
                        if (matchedId) {
                          targetUrl = `https://play.geforcenow.com/mall/#/layout/game-details?game-id=${matchedId}`;
                        } else {
                          // Fallback to GFN search filter deep-linking layout
                          targetUrl = `https://play.geforcenow.com/mall/#/search?q=${encodeURIComponent(cleanTitle)}`;
                        }
                      }

                      const parentNav = navigation.getParent() || navigation;
                      parentNav.navigate('CloudRigWebView', {
                        url: targetUrl,
                        title: title || "CLOUD GAMING RIG"
                      });
                    }}
                  >
                    <LinearGradient
                      colors={['#FF3399', '#7B2FFF']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.launchWebRigGradient}
                    >
                      <Ionicons name="rocket" size={12} color="#fff" />
                      <Text style={styles.launchWebRigText}>{i18n.t('launch_web_rig')}</Text>
                    </LinearGradient>
                  </TouchableOpacity>

                  <View style={styles.pillsRow}>
                    <TouchableOpacity style={styles.centerBtn} onPress={() => showControllerToast('SELECT CALIBRATION')}>
                      <Text style={styles.centerBtnText}>{i18n.t('select')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.centerBtn} onPress={() => showControllerToast('START PAUSE MENU')}>
                      <Text style={styles.centerBtnText}>{i18n.t('start')}</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Xbox Style Actions A/B/X/Y */}
                <View style={styles.actionGridWrapper}>
                  <View style={styles.actionLayout}>
                    <TouchableOpacity style={styles.yButton} onPress={() => triggerGamepadAction('Y')}>
                      <Text style={styles.actionButtonText}>Y</Text>
                    </TouchableOpacity>
                    <View style={styles.horizontalActions}>
                      <TouchableOpacity style={styles.xButton} onPress={() => triggerGamepadAction('X')}>
                        <Text style={styles.actionButtonText}>X</Text>
                      </TouchableOpacity>
                      <View style={{ width: 14 }} />
                      <TouchableOpacity style={styles.bButton} onPress={() => triggerGamepadAction('B')}>
                        <Text style={styles.actionButtonText}>B</Text>
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity style={styles.aButton} onPress={() => triggerGamepadAction('A')}>
                      <Text style={styles.actionButtonText}>A</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </BlurView>
          </View>
        )}

        {/* Movie Title & Info */}
        <View style={styles.headerInfo}>
          <Text style={styles.titleText}>{activeTitle || "THE PUNISHER: ONE LAST KILL"}</Text>
          <View style={styles.metaRow}>
            <View style={styles.ratingBox}>
              <Ionicons name="star" size={14} color="#FFD700" />
              <Text style={styles.ratingText}>{rating || "9.5"} RATING</Text>
            </View>
            <Text style={styles.metaText}>{releaseDate || "2026"}</Text>
            <Text style={styles.metaText}>{duration || "120"} MIN</Text>
          </View>
        </View>

        {/* Play Official TMDB YouTube Trailer Button */}
        {trailers.length > 0 && !isCloudGame && (
          <TouchableOpacity
            style={styles.trailerBtn}
            onPress={isTrailerMode ? playFullMovie : playTrailer}
          >
            <LinearGradient
              colors={isTrailerMode ? ['#00CCFF', '#00FFCC'] : ['#FF3399', '#7B2FFF']}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 0}}
              style={styles.trailerGradient}
            >
              <Ionicons name={isTrailerMode ? "film" : "logo-youtube"} size={16} color="#fff" />
              <Text style={styles.trailerBtnText}>
                {isTrailerMode ? "PLAY FULL MOVIE NOW" : "WATCH OFFICIAL TRAILER"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        )}

        {/* Separator */}
        <View style={styles.divider} />

        {/* TV Series Season & Episode Panel Selector */}
        {type === 'show' && (
          <View style={styles.seasonsSection}>
            <Text style={styles.sectionTitle}>{i18n.t('select_season')}</Text>
            <View style={styles.seasonRow}>
              {seasons.map((num) => (
                <TouchableOpacity
                  key={num}
                  style={[styles.seasonTab, selectedSeason === num && styles.activeSeasonTab]}
                  onPress={() => handleSeasonChange(num)}
                >
                  <Text style={[styles.seasonTabText, selectedSeason === num && styles.activeSeasonTabText]}>
                    SEASON {num}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.sectionTitle, { marginTop: 20, marginBottom: 12 }]}>{i18n.t('episodes')}</Text>
            <View style={styles.episodeList}>
              {episodes.map((ep) => (
                <TouchableOpacity
                  key={ep.id}
                  style={[
                    styles.episodeCard,
                    activeEpisode?.id === ep.id && styles.activeEpisodeCard
                  ]}
                  onPress={() => playEpisode(ep)}
                >
                  <View style={styles.episodeMeta}>
                    <View style={styles.episodeHeader}>
                      <Text style={styles.episodeNum}>EPISODE {ep.episode_number}</Text>
                      <Text style={styles.episodeRuntime}>{ep.runtime || 45} MIN</Text>
                    </View>
                    <Text style={styles.episodeName} numberOfLines={1}>{ep.name}</Text>
                    <Text style={styles.episodeOverview} numberOfLines={2}>
                      {ep.overview || "Watch this exciting episode of our premium digital series."}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
            
            <View style={styles.divider} />
          </View>
        )}

        {/* Watchmode US Streaming Platforms Row */}
        {watchmodeSources.length > 0 && !isCloudGame && (
          <View style={styles.watchmodeSection}>
            <Text style={styles.sectionTitle}>{i18n.t('streaming_on_us_platforms')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sourcesScroll}>
              {watchmodeSources.map((src, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.sourceTag}
                  onPress={() => {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    Linking.openURL(src.web_url).catch(err => console.error("Failed to open URL:", err));
                  }}
                >
                  <LinearGradient
                    colors={['#00CCFF', '#7B2FFF']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.sourceGradient}
                  >
                    <MaterialCommunityIcons name="play-circle-outline" size={14} color="#fff" style={{ marginRight: 4 }} />
                    <Text style={styles.sourceText}>
                      {src.name.toUpperCase()} ({src.type === 'sub' ? 'STREAM' : src.type.toUpperCase()})
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <View style={styles.divider} />
          </View>
        )}

        {/* Synopsis Section */}
        <Text style={styles.sectionTitle}>{i18n.t('synopsis')}</Text>
        <Text style={styles.synopsisText}>{activeDesc || "Experience ultra-high-fidelity cinematic streaming, optimized for spatial audio."}</Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08051a'
  },
  fullscreenContainer: {
    flex: 1,
    backgroundColor: '#000'
  },
  floatingLandscapeBack: {
    position: 'absolute',
    top: 24,
    right: 24,
    borderRadius: 22,
    overflow: 'hidden',
    zIndex: 100
  },
  landscapeBackBlur: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center'
  },
  portraitNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 54,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
    backgroundColor: 'rgba(8,5,26,0.3)'
  },
  portraitBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  navTitle: {
    color: '#00CCFF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 16
  },
  playerContainer: {
    width: '100%',
    height: 230,
    backgroundColor: '#000',
    position: 'relative'
  },
  videoView: {
    width: '100%',
    height: '100%'
  },
  syncOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10
  },
  syncScanLine: {
    width: '100%',
    height: 4,
    backgroundColor: '#00FFCC',
    opacity: 0.8,
    shadowColor: '#00FFCC',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10
  },
  controllerToastContainer: {
    position: 'absolute',
    bottom: 16,
    alignSelf: 'center',
    zIndex: 20
  },
  controllerToastCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 204, 0.25)',
    backgroundColor: 'rgba(0,0,0,0.6)',
    overflow: 'hidden'
  },
  controllerToastText: {
    color: '#00FFCC',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1
  },
  detailContainer: {
    padding: 24,
    paddingBottom: 60,
    gap: 20
  },
  resumeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 204, 0.2)',
    overflow: 'hidden'
  },
  resumeText: {
    color: '#00FFCC',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5
  },
  rotateReminder: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.2)',
    overflow: 'hidden'
  },
  rotateText: {
    color: '#00CCFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5
  },
  gamepadSection: {
    width: '100%',
    marginTop: 8
  },
  gamepadCapsule: {
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    backgroundColor: 'rgba(255,255,255,0.01)',
    overflow: 'hidden',
    gap: 16
  },
  gamepadHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
    paddingBottom: 10
  },
  gamepadTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  gamepadTitle: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5
  },
  gamepadStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,255,204,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6
  },
  greenPulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#00FFCC'
  },
  gamepadStatusText: {
    color: '#00FFCC',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5
  },
  gamepadLayout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 120
  },
  dpadWrapper: {
    width: 100,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center'
  },
  dpadCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center'
  },
  dpadUp: {
    position: 'absolute',
    top: 6,
    alignSelf: 'center',
    padding: 4
  },
  dpadDown: {
    position: 'absolute',
    bottom: 6,
    alignSelf: 'center',
    padding: 4
  },
  dpadLeft: {
    position: 'absolute',
    left: 6,
    justifyContent: 'center',
    padding: 4
  },
  dpadRight: {
    position: 'absolute',
    right: 6,
    justifyContent: 'center',
    padding: 4
  },
  dpadCenter: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)'
  },
  centerPills: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16
  },
  syncRigBtn: {
    height: 32,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 204, 0.3)'
  },
  syncRigGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    gap: 6
  },
  syncRigText: {
    color: '#00FFCC',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 8
  },
  centerBtn: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4
  },
  centerBtnText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 7,
    fontWeight: '800',
    letterSpacing: 0.5
  },
  launchWebRigBtn: {
    height: 28,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 153, 0.4)',
    width: 110,
    marginTop: -4
  },
  launchWebRigGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    gap: 4
  },
  launchWebRigText: {
    color: '#fff',
    fontSize: 7.5,
    fontWeight: '900',
    letterSpacing: 0.5
  },
  actionGridWrapper: {
    width: 100,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center'
  },
  actionLayout: {
    width: 90,
    height: 90,
    justifyContent: 'center',
    alignItems: 'center'
  },
  yButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFD700',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 5
  },
  horizontalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4
  },
  xButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#00CCFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#00CCFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 5
  },
  bButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FF3399',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FF3399',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 5
  },
  aButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#00FFCC',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#00FFCC',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 5
  },
  actionButtonText: {
    color: '#000',
    fontSize: 10,
    fontWeight: '950'
  },
  headerInfo: {
    gap: 8
  },
  titleText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 0.5
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16
  },
  ratingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4
  },
  ratingText: {
    color: '#FFD700',
    fontSize: 9,
    fontWeight: '900'
  },
  metaText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    fontWeight: '700'
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)'
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2
  },
  seasonsSection: {
    gap: 12
  },
  seasonRow: {
    flexDirection: 'row',
    gap: 12
  },
  seasonTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(255,255,255,0.02)'
  },
  activeSeasonTab: {
    borderColor: '#00CCFF',
    backgroundColor: 'rgba(0,204,255,0.08)'
  },
  seasonTabText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1
  },
  activeSeasonTabText: {
    color: '#00CCFF'
  },
  episodeList: {
    gap: 12
  },
  episodeCard: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  activeEpisodeCard: {
    borderColor: 'rgba(0,204,255,0.3)',
    backgroundColor: 'rgba(0,204,255,0.04)'
  },
  episodeMeta: {
    gap: 6
  },
  episodeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  episodeNum: {
    color: '#FF3399',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1
  },
  episodeRuntime: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 8,
    fontWeight: '700'
  },
  episodeName: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800'
  },
  episodeOverview: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    lineHeight: 14
  },
  watchmodeSection: {
    gap: 12
  },
  sourcesScroll: {
    gap: 10,
    paddingVertical: 4
  },
  sourceTag: {
    borderRadius: 12,
    overflow: 'hidden'
  },
  sourceGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  sourceText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1
  },
  synopsisText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
    lineHeight: 20
  },
  trailerBtn: {
    height: 44,
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 16,
    marginBottom: 8
  },
  trailerGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  },
  trailerBtnText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2
  },
  trailerBadgeOverlay: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden'
  },
  trailerIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF3399'
  },
  trailerIndicatorText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1
  },
  inlineSwitchBtn: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginLeft: 4
  },
  inlineSwitchText: {
    color: '#00CCFF',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5
  }
});

export default MoviePlayerScreen;
