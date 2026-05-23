import i18n from '../i18n';
import { formatSmartTime } from '../utils/timeFormatter';
/**
 * AIGameForgeScreen.js
 * Twin World — Conversational AI Game Engine & 2D Physics Simulator
 * Version 2.9.8 — Game Hub 2.0.9 / Full-Screen Forge Chat
 */
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Animated,
  ActivityIndicator,
  PanResponder,
  useWindowDimensions,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  FlatList,
  Dimensions,
  ScrollView,
  Image,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../hooks/useTheme';
import * as Haptics from 'expo-haptics';
import { Accelerometer } from 'expo-sensors';
import { supabase } from '../utils/supabase';
import { compileGameWithAI } from '../services/gameForgeService';
import { compileGameLocally } from '../utils/gameForgeCompiler';
import { File } from 'expo-file-system';
import { cacheDirectory } from 'expo-file-system/legacy';
import { createAudioPlayer } from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';

const base64Chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const base64Encode = (str) => {
  let result = '';
  let i = 0;
  while (i < str.length) {
    const c1 = str.charCodeAt(i++) & 0xff;
    if (i === str.length) {
      result += base64Chars.charAt(c1 >> 2);
      result += base64Chars.charAt((c1 & 0x3) << 4);
      result += '==';
      break;
    }
    const c2 = str.charCodeAt(i++) & 0xff;
    if (i === str.length) {
      result += base64Chars.charAt(c1 >> 2);
      result += base64Chars.charAt(((c1 & 0x3) << 4) | (c2 >> 4));
      result += base64Chars.charAt((c2 & 0xf) << 2);
      result += '=';
      break;
    }
    const c3 = str.charCodeAt(i++) & 0xff;
    result += base64Chars.charAt(c1 >> 2);
    result += base64Chars.charAt(((c1 & 0x3) << 4) | (c2 >> 4));
    result += base64Chars.charAt(((c2 & 0xf) << 2) | (c3 >> 6));
    result += base64Chars.charAt(c3 & 0x3f);
  }
  return result;
};

const generateWavBase64 = (numSamples, sampleFn) => {
  const sampleRate = 8000;
  const header = new Uint8Array(44);
  const totalLength = 44 + numSamples;

  header[0] = 0x52; // 'R'
  header[1] = 0x49; // 'I'
  header[2] = 0x46; // 'F'
  header[3] = 0x46; // 'F'
  
  const chunkSize = 36 + numSamples;
  header[4] = chunkSize & 0xff;
  header[5] = (chunkSize >> 8) & 0xff;
  header[6] = (chunkSize >> 16) & 0xff;
  header[7] = (chunkSize >> 24) & 0xff;

  header[8] = 0x57; // 'W'
  header[9] = 0x41; // 'A'
  header[10] = 0x56; // 'V'
  header[11] = 0x45; // 'E'

  header[12] = 0x66; // 'f'
  header[13] = 0x6d; // 'm'
  header[14] = 0x74; // 't'
  header[15] = 0x20; // ' '

  header[16] = 16;
  header[17] = 0;
  header[18] = 0;
  header[19] = 0;

  header[20] = 1;
  header[21] = 0;
  header[22] = 1;
  header[23] = 0;

  header[24] = sampleRate & 0xff;
  header[25] = (sampleRate >> 8) & 0xff;
  header[26] = (sampleRate >> 16) & 0xff;
  header[27] = (sampleRate >> 24) & 0xff;

  header[28] = sampleRate & 0xff;
  header[29] = (sampleRate >> 8) & 0xff;
  header[30] = (sampleRate >> 16) & 0xff;
  header[31] = (sampleRate >> 24) & 0xff;

  header[32] = 1;
  header[33] = 0;
  header[34] = 8;
  header[35] = 0;

  header[36] = 0x64; // 'd'
  header[37] = 0x61; // 'a'
  header[38] = 0x74; // 't'
  header[39] = 0x61; // 'a'

  header[40] = numSamples & 0xff;
  header[41] = (numSamples >> 8) & 0xff;
  header[42] = (numSamples >> 16) & 0xff;
  header[43] = (numSamples >> 24) & 0xff;

  const data = new Uint8Array(totalLength);
  data.set(header, 0);

  for (let i = 0; i < numSamples; i++) {
    const s = sampleFn(i, sampleRate);
    const val = Math.floor((s + 1) * 127.5);
    data[44 + i] = Math.max(0, Math.min(255, val));
  }

  let binary = '';
  const len = data.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(data[i]);
  }
  return base64Encode(binary);
};

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const SUGGESTED_IDEAS = [
  { label: '🏎️ Cyber Racer', promptText: 'Make a fast cyber car racing game with drift steering' },
  { label: '🌌 Space Shooter', promptText: 'Make a retro space shooter game with alien UFO invaders' },
  { label: '🗺️ Sandbox Explorer', promptText: 'Make an open world sandbox explorer RPG relics map' },
  { label: '🛡️ Strategic SRPG', promptText: 'Make a strategic combat tactical SRPG game with skulls' },
  { label: '🟡 Pac-Neon', promptText: 'Make a neon pac-man collect game with gold coins' },
];

const AIGameForgeScreen = ({ navigation }) => {
  const { vibe, isDark } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isLandscape = width > height;

  // Screen States: 'setup', 'forging', 'playing'
  const [engineState, setEngineState] = useState('setup'); 
  const [prompt, setPrompt] = useState('');
  const [chatHistory, setChatHistory] = useState([
    {
      id: '1',
      sender: 'ai',
      text: 'Greetings, Creator. I am the Twin World Game Forge AI. Describe the dimension you wish to manifest. For example: "Cyberpunk space shooter" or "Retro coin collector with fast speed".',
      timestamp: new Date(),
    }
  ]);

  // Active Game State Variables
  const [gameState, setGameState] = useState({
    title: 'Neon Reality',
    theme: 'space', // space, cyber, retro
    playerIcon: 'rocket',
    enemyIcon: 'alien',
    playerColor: '#00CCFF',
    enemyColor: '#FF3399',
    type: 'COLLECT', // COLLECT or DODGE
    speed: 5,
    health: 100,
    score: 0,
    bulletsLimit: 6,
    activeBullets: 6,
  });

  const [score, setScore] = useState(0);
  const [health, setHealth] = useState(100);
  const [nodes, setNodes] = useState([]);
  const [bullets, setBullets] = useState([]);
  const [particles, setParticles] = useState([]);
  const [activeBullets, setActiveBullets] = useState(6);
  const [isReloading, setIsReloading] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [highScore, setHighScore] = useState(0);

  // Custom Character & FBX Upload State variables
  const [customCharacterUri, setCustomCharacterUri] = useState(null);
  const [characterFormat, setCharacterFormat] = useState(null); // 'FBX' | 'IMAGE'
  const [characterName, setCharacterName] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  const spinValue = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (engineState === 'playing') {
      spinValue.setValue(0);
      Animated.loop(
        Animated.timing(spinValue, {
          toValue: 1,
          duration: 3000,
          useNativeDriver: true,
        })
      ).start();
    }
  }, [engineState]);

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  const handlePickCharacterImage = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        alert("Permission to access camera roll is required to select a character!");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: 'images',
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const uri = result.assets[0].uri;
        setIsUploading(true);
        
        setTimeout(() => {
          setCustomCharacterUri(uri);
          setCharacterFormat('IMAGE');
          setCharacterName('Neural Character Sprite');
          setIsUploading(false);
          setShowAttachMenu(false);
          setChatHistory((prev) => [
            ...prev,
            {
              id: `attach-${Date.now()}`,
              sender: 'user',
              text: 'Character photo attached for the next forge.',
              attachment: { type: 'IMAGE', uri },
              timestamp: new Date(),
            },
          ]);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }, 1500);
      }
    } catch (err) {
      console.warn('[Pick Image Error]', err);
    }
  };

  const handleSimulateFBXUpload = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsUploading(true);

    setTimeout(() => {
      setCustomCharacterUri('placeholder_fbx');
      setCharacterFormat('FBX');
      setCharacterName('Skeletal Mesh (FBX)');
      setIsUploading(false);
      setShowAttachMenu(false);
      setChatHistory((prev) => [
        ...prev,
        {
          id: `attach-${Date.now()}`,
          sender: 'user',
          text: '3D FBX skeletal mesh attached for the next forge.',
          attachment: { type: 'FBX' },
          timestamp: new Date(),
        },
      ]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 1800);
  };

  const [is3dMode, setIs3dMode] = useState(false);
  const [controllerType, setControllerType] = useState('dpad'); // 'dpad' | 'tilt' | 'drag' | 'wheel'
  const [isInfoModalVisible, setIsInfoModalVisible] = useState(false);
  const [activeModalTab, setActiveModalTab] = useState('engine'); // 'engine' | 'genres'
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [hasPlayableGame, setHasPlayableGame] = useState(false);
  const [isForging, setIsForging] = useState(false);
  const [activeDimensionId, setActiveDimensionId] = useState(null);
  const [forgeProgress, setForgeProgress] = useState(0);
  const logoScale = useRef(new Animated.Value(1)).current;
  const sensorSubscription = useRef(null);

  useEffect(() => {
    let animationLoop = null;
    if (isForging) {
      logoScale.setValue(1);
      animationLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(logoScale, {
            toValue: 1.3,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(logoScale, {
            toValue: 1.0,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      );
      animationLoop.start();
    } else {
      if (animationLoop) animationLoop.stop();
    }
    return () => {
      if (animationLoop) animationLoop.stop();
    };
  }, [isForging, logoScale]);

  const playProceduralSound = async (soundType) => {
    try {
      let sampleFn;
      let numSamples;
      const sampleRate = 8000;

      if (soundType === 'laser') {
        numSamples = Math.floor(sampleRate * 0.15);
        sampleFn = (i) => {
          const t = i / sampleRate;
          const duration = 0.15;
          const phase = 2 * Math.PI * (800 * t - 650 * t * t / (2 * duration));
          return Math.sin(phase) * (1.0 - t / duration);
        };
      } else if (soundType === 'coin') {
        numSamples = Math.floor(sampleRate * 0.15);
        sampleFn = (i) => {
          const t = i / sampleRate;
          const duration = 0.15;
          const freq = t < 0.05 ? 900 : 1300;
          const phase = 2 * Math.PI * freq * t;
          return Math.sin(phase) * (1.0 - t / duration);
        };
      } else if (soundType === 'explosion') {
        numSamples = Math.floor(sampleRate * 0.25);
        sampleFn = (i) => {
          const t = i / sampleRate;
          const duration = 0.25;
          return (Math.random() * 2 - 1) * (1.0 - t / duration);
        };
      } else if (soundType === 'reload') {
        numSamples = Math.floor(sampleRate * 0.3);
        sampleFn = (i) => {
          const t = i / sampleRate;
          const clickTime1 = t;
          const clickTime2 = t - 0.15;
          
          let click1 = 0;
          if (clickTime1 >= 0 && clickTime1 < 0.03) {
            click1 = Math.sin(2 * Math.PI * 400 * clickTime1) * (1 - clickTime1 / 0.03);
          }
          
          let click2 = 0;
          if (clickTime2 >= 0 && clickTime2 < 0.03) {
            click2 = Math.sin(2 * Math.PI * 500 * clickTime2) * (1 - clickTime2 / 0.03);
          }
          
          return click1 + click2;
        };
      } else {
        return;
      }

      const base64Audio = generateWavBase64(numSamples, sampleFn);
      const filePath = `${cacheDirectory}forge_sound_${soundType}_${Date.now()}.wav`;
      const file = new File(filePath);
      await file.write(base64Audio);
      
      const player = createAudioPlayer(filePath);
      player.play();
      
      const sub = player.addListener('playbackStatusUpdate', (status) => {
        if (status.didJustFinish) {
          sub.remove();
          file.delete().catch(() => {});
        }
      });
    } catch (err) {
      console.warn('[Procedural Audio Error]', err);
    }
  };

  const syncScoreToBackend = async (newScore) => {
    if (!activeDimensionId) return;
    try {
      await supabase.rpc('sync_game_high_score', {
        p_dimension_id: activeDimensionId,
        p_score: newScore,
      });
    } catch (err) {
      console.log('Error syncing score:', err);
    }
  };

  useEffect(() => {
    if (controllerType === 'tilt' && engineState === 'playing') {
      Accelerometer.setUpdateInterval(16);
      sensorSubscription.current = Accelerometer.addListener((accelerometerData) => {
        const { x } = accelerometerData;
        const px = playerCoords.current.x;
        let nextX = px - x * 15;
        if (nextX < 0) nextX = 0;
        if (nextX > canvasWidth - playerSize) nextX = canvasWidth - playerSize;
        playerPos.setValue({ x: nextX, y: playerCoords.current.y });
      });
    } else {
      if (sensorSubscription.current) {
        sensorSubscription.current.remove();
        sensorSubscription.current = null;
      }
    }
    return () => {
      if (sensorSubscription.current) {
        sensorSubscription.current.remove();
        sensorSubscription.current = null;
      }
    };
  }, [controllerType, engineState]);

  // Engine references
  const gameLoopRef = useRef(null);
  const activePromptInput = useRef(null);

  // Player position system
  const playerSize = 54;
  const canvasWidth = width - 24;
  const canvasHeight = height * 0.52;
  const initialX = canvasWidth / 2 - playerSize / 2;
  const initialY = canvasHeight - playerSize - 16;
  const playerPos = useRef(new Animated.ValueXY({ x: initialX, y: initialY })).current;

  // Track raw positions for collision checks (useNativeDriver bypass)
  const playerCoords = useRef({ x: initialX, y: initialY });
  useEffect(() => {
    const listenerId = playerPos.addListener((value) => {
      playerCoords.current = { x: value.x, y: value.y };
    });
    return () => playerPos.removeListener(listenerId);
  }, []);

  // Pan responder to handle touch drag movement with canvas boundary constraint
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (evt, gestureState) => {
        // Constrain player coordinate within canvas
        let nextX = gestureState.moveX - 12 - playerSize / 2;
        let nextY = gestureState.moveY - height * 0.15 - playerSize / 2;

        if (nextX < 0) nextX = 0;
        if (nextX > canvasWidth - playerSize) nextX = canvasWidth - playerSize;
        if (nextY < 0) nextY = 0;
        if (nextY > canvasHeight - playerSize) nextY = canvasHeight - playerSize;

        playerPos.setValue({ x: nextX, y: nextY });
      },
    })
  ).current;

  const applyCompiledGame = (compiledGame, query, aiReplyText, source = 'openai') => {
    const q = query.toLowerCase();
    if (q.includes('third person') || q.includes('orbit') || q.includes('depth') || q.includes('3d') || q.includes('perspective')) {
      setIs3dMode(true);
    }

    setGameState(compiledGame);
    setScore(0);
    setHealth(100);
    setNodes([]);
    setBullets([]);
    setParticles([]);
    setActiveBullets(compiledGame.bulletsLimit);
    setIsReloading(false);
    setIsGameOver(false);
    playerPos.setValue({ x: initialX, y: initialY });

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;
      supabase
        .from('game_dimensions')
        .insert({
          creator_id: user.id,
          title: compiledGame.title,
          prompt: query,
          config: { ...compiledGame, forge_source: source },
          high_score: 0,
        })
        .select('id')
        .single()
        .then(({ data, error }) => {
          if (data) {
            setActiveDimensionId(data.id);
            setHighScore(0);
          }
          if (error) console.log('Error synchronizing dimension to database:', error);
        });
    });

    const aiReply = {
      id: (Date.now() + 1).toString(),
      sender: 'ai',
      text: aiReplyText,
      timestamp: new Date(),
    };
    setChatHistory((prev) => [...prev, aiReply]);
    setHasPlayableGame(true);
    setEngineState('playing');
    startGameLoop(compiledGame);
  };

  const toggleAttachMenu = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowAttachMenu((v) => !v);
  };

  const renderChatMessage = ({ item }) => {
    const isUser = item.sender === 'user';
    return (
      <View style={[styles.chatBubble, isUser ? styles.userBubble : styles.aiBubble]}>
        {!isUser && (
          <View style={styles.aiLogoBox}>
            <MaterialCommunityIcons name="robot" size={14} color="#00CCFF" />
          </View>
        )}
        <View style={styles.bubbleContent}>
          {item.attachment?.type === 'IMAGE' && item.attachment.uri ? (
            <Image source={{ uri: item.attachment.uri }} style={styles.chatAttachmentImage} />
          ) : null}
          {item.attachment?.type === 'FBX' ? (
            <View style={styles.chatFbxAttachment}>
              <MaterialCommunityIcons name="cube-scan" size={28} color="#00FF99" />
              <Text style={styles.chatFbxLabel}>FBX MESH LINKED</Text>
            </View>
          ) : null}
          <Text style={styles.bubbleText}>{item.text}</Text>
          <Text style={styles.bubbleTime}>{formatSmartTime(item.timestamp)}</Text>
        </View>
      </View>
    );
  };

  // Conversational Game Generator — OpenAI Responses (gpt-5.5 + high reasoning), local fallback
  const submitPrompt = async (customPromptText = '') => {
    const query = customPromptText || prompt;
    if (!query.trim()) return;

    const userMsg = {
      id: Date.now().toString(),
      sender: 'user',
      text: query,
      timestamp: new Date(),
    };

    const historyBeforeSend = [...chatHistory, userMsg];
    setChatHistory((prev) => [...prev, userMsg]);
    setPrompt('');
    Keyboard.dismiss();

    setIsForging(true);
    setForgeProgress(0);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    const progressInterval = setInterval(() => {
      setForgeProgress((prev) => (prev >= 0.92 ? prev : prev + 0.04));
    }, 150);

    let compiled;
    let replyText;
    let source = 'openai';

    try {
      const result = await compileGameWithAI(query, { history: historyBeforeSend });
      compiled = result.game;
      replyText = result.reply;
      source = result.source || 'openai';
    } catch (e) {
      console.warn('[GameForge] OpenAI compile failed, using local forge:', e?.message);
      const local = compileGameLocally(query);
      compiled = local.game;
      replyText = local.reply;
      source = 'local';
    } finally {
      clearInterval(progressInterval);
      setForgeProgress(1);
      setIsForging(false);
    }

    applyCompiledGame(compiled, query, replyText, source);
  };

  const handleCycleController = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setControllerType((prev) => {
      if (prev === 'dpad') return 'tilt';
      if (prev === 'tilt') return 'drag';
      if (prev === 'drag') return 'wheel';
      return 'dpad';
    });
  };

  // Particle explosion trigger
  const spawnExplosion = (x, y, color) => {
    const explosionParticles = Array.from({ length: 12 }).map((_, idx) => ({
      id: Date.now() + idx + Math.random(),
      x,
      y,
      vx: (Math.random() - 0.5) * 8,
      vy: (Math.random() - 0.5) * 8,
      size: 4 + Math.random() * 6,
      opacity: 1,
    }));
    setParticles((prev) => [...prev, ...explosionParticles]);
  };

  // Main Active Game Frame loop (16ms / 60 FPS target)
  const startGameLoop = (config) => {
    if (gameLoopRef.current) clearInterval(gameLoopRef.current);
    let frame = 0;

    gameLoopRef.current = setInterval(() => {
      frame++;

      // Spawning enemy/obstacle nodes
      if (frame % Math.max(15, 45 - config.speed) === 0) {
        const finalTargetX = Math.random() * (canvasWidth - 48);
        setNodes((prev) => [
          ...prev,
          {
            id: Date.now() + Math.random(),
            x: canvasWidth / 2,
            y: canvasHeight * 0.25,
            size: 8,
            progress: 0.05,
            targetX: finalTargetX,
          },
        ]);
      }

      // Spawning ambient star dust particles
      if (frame % 8 === 0) {
        setParticles((prev) => [
          ...prev,
          {
            id: Date.now() + Math.random(),
            x: Math.random() * canvasWidth,
            y: canvasHeight * 0.2,
            vx: (Math.random() - 0.5) * 0.5,
            vy: 1 + Math.random() * 2,
            size: 2 + Math.random() * 3,
            opacity: 0.8,
            color: config.playerColor,
            isStar: true,
          }
        ]);
      }

      // Physics coordinate update (Obstacles downward)
      setNodes((prevNodes) => {
        return prevNodes
          .map((n) => {
            if (n.targetX !== undefined) {
              const nextProgress = n.progress + (config.speed / 240);
              const cx = canvasWidth / 2 + (config.cameraOrbitX || 0);
              const cy = canvasHeight * (config.cameraHorizonY || 0.25);
              const currentX = cx + (n.targetX - cx) * nextProgress;
              const currentY = cy + (canvasHeight - cy) * nextProgress;
              const currentSize = 8 + nextProgress * 42;
              return {
                ...n,
                x: currentX,
                y: currentY,
                size: currentSize,
                progress: nextProgress,
              };
            } else {
              return { ...n, y: n.y + config.speed };
            }
          })
          .filter((n) => n.targetX !== undefined ? n.progress < 1.05 : n.y < canvasHeight + 50);
      });

      // Projectiles physics update (Bullets upward)
      setBullets((prevBullets) => {
        return prevBullets
          .map((b) => ({ ...b, y: b.y - 12 }))
          .filter((b) => b.y > -20);
      });

      // Update active particles (ambient stars & collision explosions) fading out
      setParticles((prevParticles) => {
        return prevParticles
          .map((p) => {
            if (p.isStar) {
              return {
                ...p,
                y: p.y + p.vy,
                x: p.x + p.vx,
                opacity: p.y > canvasHeight - 60 ? p.opacity - 0.08 : p.opacity,
              };
            }
            return {
              ...p,
              x: p.x + p.vx,
              y: p.y + p.vy,
              opacity: p.opacity - 0.05,
            };
          })
          .filter((p) => p.opacity > 0 && p.y < canvasHeight);
      });

      // Collision Loops (Real-time Intersection checks)
      const px = playerCoords.current.x;
      const py = playerCoords.current.y;

      setNodes((prevNodes) => {
        let hitList = [];
        const survivingNodes = prevNodes.filter((node) => {
          // Calculate Euclidean distances
          const distance = Math.hypot(
            node.x + node.size / 2 - (px + playerSize / 2),
            node.y + node.size / 2 - (py + playerSize / 2)
          );

          // Overlap threshold
          if (distance < (node.size + playerSize) * 0.42) {
            hitList.push(node);
            return false;
          }
          return true;
        });

        // Trigger Collision feedback
        if (hitList.length > 0) {
          hitList.forEach((n) => {
            spawnExplosion(n.x + n.size / 2, n.y + n.size / 2, config.enemyColor);

            if (config.type === 'COLLECT') {
              playProceduralSound('coin');
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              setScore((s) => s + 10);
            } else {
              playProceduralSound('explosion');
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
              setHealth((h) => {
                const nextHealth = Math.max(0, h - 25);
                if (nextHealth === 0) triggerGameOver();
                return nextHealth;
              });
            }
          });
        }

        return survivingNodes;
      });

      // Projectile bullet impact enemy loop
      setBullets((prevBullets) => {
        let spentBullets = new Set();

        setNodes((prevNodes) => {
          return prevNodes.filter((node) => {
            let hit = false;
            prevBullets.forEach((bullet) => {
              if (spentBullets.has(bullet.id)) return;

              const hitDist = Math.hypot(
                node.x + node.size / 2 - bullet.x,
                node.y + node.size / 2 - bullet.y
              );

              if (hitDist < node.size * 0.8) {
                hit = true;
                spentBullets.add(bullet.id);
                spawnExplosion(node.x + node.size / 2, node.y + node.size / 2, '#FFFF00');
                playProceduralSound('explosion');
                setScore((s) => s + 20);
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }
            });
            return !hit;
          });
        });

        return prevBullets.filter((b) => !spentBullets.has(b.id));
      });

    }, 16);
  };

  // Weapon projectile trigger
  const triggerShoot = () => {
    if (activeBullets <= 0 || isReloading || isGameOver) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    const bx = playerCoords.current.x + playerSize / 2;
    const by = playerCoords.current.y;

    setBullets((prev) => [
      ...prev,
      {
        id: Date.now() + Math.random(),
        x: bx,
        y: by,
      },
    ]);

    setActiveBullets((b) => b - 1);
    playProceduralSound('laser');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  // Premium interactive reload haptic timeline
  const triggerReload = () => {
    if (isReloading || isGameOver) return;
    setIsReloading(true);
    playProceduralSound('reload');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    setTimeout(() => {
      setActiveBullets(gameState.bulletsLimit);
      setIsReloading(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 1200);
  };

  // Game over state handler
  const triggerGameOver = () => {
    clearInterval(gameLoopRef.current);
    setIsGameOver(true);
    const finalScore = score + 10;
    setHighScore((prev) => {
      const nextMax = Math.max(prev, finalScore);
      syncScoreToBackend(nextMax);
      return nextMax;
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  };

  // Quick navigation D-pad triggers
  const handleDpadMove = (direction) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    let step = 35;
    let nextX = playerCoords.current.x;
    let nextY = playerCoords.current.y;

    if (direction === 'up') nextY -= step;
    if (direction === 'down') nextY += step;
    if (direction === 'left') nextX -= step;
    if (direction === 'right') nextX += step;

    // Boundaries check
    if (nextX < 0) nextX = 0;
    if (nextX > canvasWidth - playerSize) nextX = canvasWidth - playerSize;
    if (nextY < 0) nextY = 0;
    if (nextY > canvasHeight - playerSize) nextY = canvasHeight - playerSize;

    Animated.spring(playerPos, {
      toValue: { x: nextX, y: nextY },
      useNativeDriver: false,
    }).start();
  };

  const handleRestart = () => {
    setIsGameOver(false);
    setScore(0);
    setHealth(100);
    setNodes([]);
    setBullets([]);
    setParticles([]);
    setActiveBullets(gameState.bulletsLimit);
    playerPos.setValue({ x: initialX, y: initialY });
    startGameLoop(gameState);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  useEffect(() => {
    return () => {
      if (gameLoopRef.current) clearInterval(gameLoopRef.current);
    };
  }, []);

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#050515', '#020208']} style={StyleSheet.absoluteFill} />
      <View style={[styles.ambientOrb, { top: -80, right: -60, backgroundColor: 'rgba(0,204,255,0.12)' }]} />
      <View style={[styles.ambientOrb, { bottom: 120, left: -90, backgroundColor: 'rgba(255,51,153,0.1)' }]} />

      {engineState === 'setup' && (
        <SafeAreaView style={styles.forgeShell} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.forgeShell}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
          >
            <View style={styles.forgeTopBar}>
              <TouchableOpacity onPress={() => navigation.goBack()} style={styles.forgeIconBtn}>
                <Ionicons name="chevron-back" size={22} color="#fff" />
              </TouchableOpacity>
              <View style={styles.forgeTitleBlock}>
                <Text style={styles.forgeTitle}>{i18n.t('ai_game_forge')}</Text>
                <View style={styles.forgeLiveRow}>
                  <View style={styles.forgeLiveDot} />
                  <Text style={styles.forgeLiveText}>GPT-5.5 FORGE ONLINE</Text>
                </View>
              </View>
              <View style={styles.forgeTopActions}>
                {hasPlayableGame ? (
                  <TouchableOpacity
                    style={styles.forgePlayBtn}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      setEngineState('playing');
                      startGameLoop(gameState);
                    }}
                  >
                    <MaterialCommunityIcons name="play" size={18} color="#000" />
                  </TouchableOpacity>
                ) : (
                  <View style={styles.forgeIconBtnPlaceholder} />
                )}
                <TouchableOpacity
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    setIsInfoModalVisible(true);
                  }}
                  style={styles.forgeIconBtn}
                >
                  <Ionicons name="information-circle-outline" size={22} color="#00CCFF" />
                </TouchableOpacity>
              </View>
            </View>

            {customCharacterUri ? (
              <View style={styles.linkedAssetStrip}>
                <View style={[styles.linkedAssetThumb, { borderColor: characterFormat === 'FBX' ? '#00FF99' : '#00CCFF' }]}>
                  {characterFormat === 'IMAGE' ? (
                    <Image source={{ uri: customCharacterUri }} style={styles.linkedAssetImage} />
                  ) : (
                    <MaterialCommunityIcons name="cube-scan" size={20} color="#00FF99" />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.linkedAssetTitle}>{characterName || 'Custom genome'}</Text>
                  <Text style={styles.linkedAssetMeta}>{characterFormat} ready for next compile</Text>
                </View>
                <TouchableOpacity
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    setCustomCharacterUri(null);
                    setCharacterFormat(null);
                    setCharacterName('');
                  }}
                >
                  <Ionicons name="close-circle" size={22} color="rgba(255,255,255,0.35)" />
                </TouchableOpacity>
              </View>
            ) : null}

            <FlatList
              data={chatHistory}
              keyExtractor={(item) => item.id}
              style={styles.forgeChatList}
              contentContainerStyle={styles.forgeChatFeed}
              showsVerticalScrollIndicator={false}
              onScrollBeginDrag={() => setShowAttachMenu(false)}
              renderItem={renderChatMessage}
            />

            <View style={[styles.forgeBottomDock, { paddingBottom: Math.max(insets.bottom, 10) }]}>
              {showAttachMenu && (
                <BlurView intensity={40} tint="dark" style={styles.attachMenu}>
                  <TouchableOpacity
                    style={styles.attachMenuItem}
                    onPress={handlePickCharacterImage}
                    disabled={isUploading}
                  >
                    <View style={[styles.attachMenuIcon, { backgroundColor: 'rgba(0,204,255,0.15)' }]}>
                      <MaterialCommunityIcons name="image-plus" size={22} color="#00CCFF" />
                    </View>
                    <View>
                      <Text style={styles.attachMenuLabel}>{i18n.t('upload_photo')}</Text>
                      <Text style={styles.attachMenuHint}>Sprite / portrait for player</Text>
                    </View>
                  </TouchableOpacity>
                  <View style={styles.attachMenuDivider} />
                  <TouchableOpacity
                    style={styles.attachMenuItem}
                    onPress={handleSimulateFBXUpload}
                    disabled={isUploading}
                  >
                    <View style={[styles.attachMenuIcon, { backgroundColor: 'rgba(0,255,153,0.12)' }]}>
                      <MaterialCommunityIcons name="file-cad" size={22} color="#00FF99" />
                    </View>
                    <View>
                      <Text style={styles.attachMenuLabel}>{i18n.t('upload_3d_fbx')}</Text>
                      <Text style={styles.attachMenuHint}>Skeletal mesh genome</Text>
                    </View>
                  </TouchableOpacity>
                </BlurView>
              )}

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.suggestionsContainer}
                style={styles.suggestionsScroll}
              >
                {SUGGESTED_IDEAS.map((idea, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.suggestionBubble}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setPrompt(idea.promptText);
                      activePromptInput.current?.focus();
                    }}
                  >
                    <Text style={styles.suggestionText}>{idea.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <BlurView intensity={35} tint="dark" style={styles.composerBar}>
                <TouchableOpacity
                  style={[styles.plusBtn, showAttachMenu && styles.plusBtnActive]}
                  onPress={toggleAttachMenu}
                  disabled={isUploading}
                >
                  {isUploading ? (
                    <ActivityIndicator size="small" color="#00CCFF" />
                  ) : (
                    <Ionicons name={showAttachMenu ? 'close' : 'add'} size={26} color={showAttachMenu ? '#FF3399' : '#00CCFF'} />
                  )}
                </TouchableOpacity>
                <TextInput
                  ref={activePromptInput}
                  style={styles.composerInput}
                  placeholder="Describe your dimension..."
                  placeholderTextColor="rgba(255,255,255,0.28)"
                  value={prompt}
                  onChangeText={setPrompt}
                  onSubmitEditing={() => submitPrompt()}
                  multiline
                  maxLength={500}
                />
                <TouchableOpacity
                  style={[styles.sendBtn, !prompt.trim() && styles.sendBtnDisabled]}
                  onPress={() => submitPrompt()}
                  disabled={!prompt.trim()}
                >
                  <LinearGradient
                    colors={prompt.trim() ? ['#00CCFF', '#7B2FFF'] : ['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.04)']}
                    style={styles.sendBtnGradient}
                  >
                    <Ionicons name="arrow-up" size={20} color={prompt.trim() ? '#fff' : 'rgba(255,255,255,0.25)'} />
                  </LinearGradient>
                </TouchableOpacity>
              </BlurView>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      )}

      {engineState === 'playing' && (
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerIcon}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{i18n.t('ai_game_forge')}</Text>
          <TouchableOpacity
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setIsInfoModalVisible(true);
            }}
            style={styles.headerIcon}
          >
            <Ionicons name="help-circle-outline" size={28} color="#00CCFF" />
          </TouchableOpacity>
        </View>
      )}

      {engineState === 'playing' && !isLandscape && (
        <View style={styles.gameContainer}>
          {/* Active Canvas Telemetry bar */}
          <View style={styles.scoreRow}>
            <View>
              <Text style={styles.scoreText}>SCORE: {score}</Text>
              <Text style={styles.highScoreText}>HIGH: {highScore}</Text>
            </View>
            
            {/* Health Bar */}
            <View style={styles.healthBox}>
              <View style={styles.healthTrack}>
                <View
                  style={[
                    styles.healthFill,
                    {
                      width: `${health}%`,
                      backgroundColor: health > 50 ? '#00FF99' : health > 25 ? '#FFCC00' : '#FF3399',
                    },
                  ]}
                />
              </View>
              <Text style={styles.healthText}>{health} HP</Text>
            </View>

            <TouchableOpacity
              onPress={() => {
                if (gameLoopRef.current) clearInterval(gameLoopRef.current);
                setEngineState('setup');
              }}
              style={styles.closeGameBtn}
            >
              <Ionicons name="chatbubbles-outline" size={22} color="#fff" />
              <Text style={styles.closeGameText}>{i18n.t('chat')}</Text>
            </TouchableOpacity>
          </View>

          {/* Engine Customization Toggles */}
          <View style={styles.engineToggleRow}>
            <TouchableOpacity 
              style={[styles.engineToggleBtn, is3dMode && styles.engineToggleBtnActive]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setIs3dMode(!is3dMode);
              }}
            >
              <MaterialCommunityIcons name={is3dMode ? "cube" : "cube-outline"} size={16} color={is3dMode ? "#000" : "#fff"} />
              <Text style={[styles.engineToggleText, is3dMode && { color: '#000' }]}>{i18n.t('3d_starfield')}</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.engineToggleBtn, controllerType !== 'dpad' && styles.engineToggleBtnActive]}
              onPress={handleCycleController}
            >
              <MaterialCommunityIcons 
                name={
                  controllerType === 'dpad'
                    ? "controller-classic"
                    : controllerType === 'tilt'
                    ? "screen-rotation"
                    : controllerType === 'drag'
                    ? "gesture-swipe-horizontal"
                    : "steering"
                } 
                size={16} 
                color={controllerType !== 'dpad' ? "#000" : "#fff"} 
              />
              <Text style={[styles.engineToggleText, controllerType !== 'dpad' && { color: '#000' }]}>
                {controllerType.toUpperCase()} MODE
              </Text>
            </TouchableOpacity>
          </View>

           {/* Interactive Game Canvas */}
          <View style={[styles.canvas, { height: canvasHeight }]}>
            <LinearGradient
              colors={
                gameState?.theme === 'cyber'
                  ? ['rgba(0, 255, 153, 0.08)', 'rgba(255, 51, 153, 0.09)']
                  : gameState?.theme === 'retro'
                  ? ['rgba(255, 204, 0, 0.08)', 'rgba(255, 153, 0, 0.09)']
                  : gameState?.theme === 'space'
                  ? ['rgba(123, 47, 255, 0.08)', 'rgba(0, 204, 255, 0.09)']
                  : ['rgba(255,51,153,0.03)', 'rgba(0,204,255,0.03)']
              }
              style={StyleSheet.absoluteFill}
            />

            {/* Ambient Horizon Sun Dome */}
            <View
              style={{
                position: 'absolute',
                top: canvasHeight * 0.25 - 40,
                left: canvasWidth / 2 - 40,
                width: 80,
                height: 80,
                borderRadius: 40,
                backgroundColor: gameState?.playerColor || '#00CCFF',
                opacity: 0.12,
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.05)',
              }}
              pointerEvents="none"
            />

            {/* Glowing 3D vanishing perspective lines */}
            {is3dMode && gameState?.type !== 'RACING' && gameState?.type !== 'EXPLORE' && gameState?.type !== 'SRPG' && (
              <View 
                style={[
                  StyleSheet.absoluteFill, 
                  { 
                    transform: [{ rotate: `${gameState.cameraRotation || 0}deg` }] 
                  }
                ]} 
                pointerEvents="none"
              >
                <View style={[styles.horizonLine, { top: `${(gameState.cameraHorizonY || 0.25) * 100}%`, left: `${50 + ((gameState.cameraOrbitX || 0)/canvasWidth) * 100 - 35}%`, transform: [{ rotate: '30deg' }] }]} />
                <View style={[styles.horizonLine, { top: `${(gameState.cameraHorizonY || 0.25) * 100}%`, left: `${50 + ((gameState.cameraOrbitX || 0)/canvasWidth) * 100 - 12}%`, transform: [{ rotate: '10deg' }] }]} />
                <View style={[styles.horizonLine, { top: `${(gameState.cameraHorizonY || 0.25) * 100}%`, left: `${50 + ((gameState.cameraOrbitX || 0)/canvasWidth) * 100 + 12}%`, transform: [{ rotate: '-10deg' }] }]} />
                <View style={[styles.horizonLine, { top: `${(gameState.cameraHorizonY || 0.25) * 100}%`, left: `${50 + ((gameState.cameraOrbitX || 0)/canvasWidth) * 100 + 35}%`, transform: [{ rotate: '-30deg' }] }]} />
                <View style={[styles.horizonDivider, { top: `${(gameState.cameraHorizonY || 0.25) * 100}%` }]} />
              </View>
            )}

            {/* Glowing Racing Speedway tracks perspective overlay */}
            {gameState?.type === 'RACING' && (
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                {/* Speedway neon boundaries */}
                <View style={[styles.horizonLine, { left: '16%', backgroundColor: '#00FF99', width: 2.5, transform: [{ rotate: '32deg' }] }]} />
                <View style={[styles.horizonLine, { left: '84%', backgroundColor: '#00FF99', width: 2.5, transform: [{ rotate: '-32deg' }] }]} />
                {/* Center dividing lanes */}
                <View style={[styles.horizonLine, { left: '50%', backgroundColor: 'rgba(255, 255, 255, 0.2)', width: 1, borderStyle: 'dashed' }]} />
                <View style={styles.horizonDivider} />
              </View>
            )}

            {/* Relic Explorer Grid scan crosshair overlay */}
            {gameState?.type === 'EXPLORE' && (
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <View style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: 1, backgroundColor: 'rgba(0, 204, 255, 0.15)' }} />
                <View style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(0, 204, 255, 0.15)' }} />
                <View style={{ position: 'absolute', alignSelf: 'center', top: '35%', width: 120, height: 120, borderRadius: 60, borderWidth: 1, borderColor: 'rgba(0, 204, 255, 0.08)' }} />
              </View>
            )}

            {/* Strategic Tactical combat grid tiles overlay */}
            {gameState?.type === 'SRPG' && (
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '60%', flexDirection: 'row', justifyContent: 'space-around' }}>
                  <View style={{ width: 1, height: '100%', backgroundColor: 'rgba(168, 85, 247, 0.1)' }} />
                  <View style={{ width: 1, height: '100%', backgroundColor: 'rgba(168, 85, 247, 0.1)' }} />
                  <View style={{ width: 1, height: '100%', backgroundColor: 'rgba(168, 85, 247, 0.1)' }} />
                </View>
                <View style={{ position: 'absolute', bottom: '20%', left: 0, right: 0, height: 1, backgroundColor: 'rgba(168, 85, 247, 0.1)' }} />
                <View style={{ position: 'absolute', bottom: '40%', left: 0, right: 0, height: 1, backgroundColor: 'rgba(168, 85, 247, 0.1)' }} />
              </View>
            )}

            {/* Falling Nodes */}
            {nodes.map((node) => (
              <View
                key={node.id}
                style={[
                  styles.node,
                  {
                    left: node.x,
                    top: node.y,
                    width: node.size,
                    height: node.size,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={gameState.type === 'COLLECT' ? 'database-plus' : gameState.enemyIcon}
                  size={node.size}
                  color={gameState.type === 'COLLECT' ? '#FFCC00' : gameState.enemyColor}
                />
              </View>
            ))}

            {/* Active Bullets */}
            {bullets.map((bullet) => (
              <View
                key={bullet.id}
                style={[styles.bullet, { left: bullet.x - 3, top: bullet.y }]}
              />
            ))}

            {/* Exploding sparks */}
            {particles.map((particle) => (
              <View
                key={particle.id}
                style={[
                  styles.particle,
                  {
                    left: particle.x,
                    top: particle.y,
                    width: particle.size,
                    height: particle.size,
                    backgroundColor: particle.color || gameState.enemyColor,
                    opacity: particle.opacity,
                  },
                ]}
              />
            ))}

            {/* Drag-Responsive Player Avatar (Supports Custom Photos & 3D FBX) */}
            <Animated.View
              {...panResponder.panHandlers}
              style={[
                styles.player,
                {
                  width: playerSize,
                  height: playerSize,
                  transform: playerPos.getTranslateTransform(),
                  borderColor: customCharacterUri ? (characterFormat === 'FBX' ? '#00FF99' : '#00CCFF') : gameState.playerColor,
                },
              ]}
            >
              {customCharacterUri ? (
                characterFormat === 'IMAGE' ? (
                  <Image 
                    source={{ uri: customCharacterUri }} 
                    style={{ 
                      width: playerSize - 6, 
                      height: playerSize - 6, 
                      borderRadius: (playerSize - 6) / 2 
                    }} 
                  />
                ) : (
                  <Animated.View style={{ transform: [{ rotate: spin }] }}>
                    <MaterialCommunityIcons name="cube-scan" size={playerSize - 12} color="#00FF99" />
                  </Animated.View>
                )
              ) : (
                <MaterialCommunityIcons
                  name={gameState.playerIcon}
                  size={playerSize - 10}
                  color={gameState.playerColor}
                />
              )}
            </Animated.View>

            {/* GAME OVER Screen Modal overlay */}
            {isGameOver && (
              <BlurView intensity={95} tint="dark" style={[styles.gameOverOverlay, { padding: 10 }]}>
                <ScrollView 
                  style={{ width: '100%' }}
                  contentContainerStyle={{ alignItems: 'center', justifyContent: 'center', flexGrow: 1, paddingVertical: 12 }}
                  showsVerticalScrollIndicator={false}
                >
                  <MaterialCommunityIcons name="alert-decagram" size={48} color="#FF3399" />
                  <Text style={styles.gameOverTitle}>{i18n.t('dimension_collapsed')}</Text>
                  <Text style={styles.gameOverSubtitle}>Final Score: {score} points</Text>

                  <TouchableOpacity style={styles.restartBtn} onPress={handleRestart}>
                    <Text style={styles.restartBtnText}>{i18n.t('re_forge_reality')}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.backToChatBtn}
                    onPress={() => {
                      setIsGameOver(false);
                      setEngineState('setup');
                    }}
                  >
                    <Text style={styles.backToChatText}>{i18n.t('talk_to_engine_ai')}</Text>
                  </TouchableOpacity>
                </ScrollView>
              </BlurView>
            )}
          </View>

          {/* Virtual D-Pad / Controller Floor Section */}
          <View style={styles.controllerFloor}>
            <BlurView intensity={30} tint="dark" style={styles.controllerBlur}>
              <View style={styles.controllerContent}>
                
                {/* Movement D-PAD */}
                {controllerType === 'dpad' && (
                  <View style={styles.dpadGroup}>
                    <View style={styles.dpadRow}>
                      <TouchableOpacity
                        style={styles.dpadBtn}
                        onPress={() => handleDpadMove('up')}
                      >
                        <Ionicons name="chevron-up" size={24} color="#fff" />
                      </TouchableOpacity>
                    </View>
                    <View style={styles.dpadRow}>
                      <TouchableOpacity
                        style={styles.dpadBtn}
                        onPress={() => handleDpadMove('left')}
                      >
                        <Ionicons name="chevron-back" size={24} color="#fff" />
                      </TouchableOpacity>
                      <View style={styles.dpadCenter} />
                      <TouchableOpacity
                        style={styles.dpadBtn}
                        onPress={() => handleDpadMove('right')}
                      >
                        <Ionicons name="chevron-forward" size={24} color="#fff" />
                      </TouchableOpacity>
                    </View>
                    <View style={styles.dpadRow}>
                      <TouchableOpacity
                        style={styles.dpadBtn}
                        onPress={() => handleDpadMove('down')}
                      >
                        <Ionicons name="chevron-down" size={24} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {controllerType === 'tilt' && (
                  <View style={styles.dpadGroup}>
                    <View style={styles.tiltIconBadge}>
                      <MaterialCommunityIcons name="screen-rotation" size={32} color="#00CCFF" />
                      <Text style={styles.tiltIconText}>{i18n.t('tilt_device_left_right')}</Text>
                      <Text style={styles.tiltSubtext}>{i18n.t('gyroscope_calibrated')}</Text>
                    </View>
                  </View>
                )}

                {controllerType === 'drag' && (
                  <View style={styles.dpadGroup}>
                    <View style={styles.tiltIconBadge}>
                      <MaterialCommunityIcons name="gesture-swipe-horizontal" size={32} color="#00FF99" />
                      <Text style={styles.tiltIconText}>{i18n.t('drag_player_to_steer')}</Text>
                      <Text style={styles.tiltSubtext}>{i18n.t('full_sandbox_grid')}</Text>
                    </View>
                  </View>
                )}

                {controllerType === 'wheel' && (
                  <View style={styles.dpadGroup}>
                    <TouchableOpacity 
                      activeOpacity={0.8}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        handleDpadMove(Math.random() > 0.5 ? 'left' : 'right');
                      }}
                      style={styles.steerWheelContainer}
                    >
                      <MaterialCommunityIcons name="steering" size={54} color="#FF3399" />
                      <Text style={styles.steerWheelText}>{i18n.t('tap_steer_wheel')}</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Weapons / Shoot controls */}
                <View style={styles.weaponGroup}>
                  
                  {/* Cooldown Counter */}
                  <View style={styles.ammoRow}>
                    <Text style={styles.ammoText}>
                      AMMO: {isReloading ? 'RELOADING...' : `${activeBullets}/${gameState.bulletsLimit}`}
                    </Text>
                    <View style={styles.bulletsRail}>
                      {Array.from({ length: gameState.bulletsLimit }).map((_, i) => (
                        <View
                          key={i}
                          style={[
                            styles.bulletIndicator,
                            {
                              backgroundColor: i < activeBullets ? '#00CCFF' : 'rgba(255,255,255,0.1)',
                            },
                          ]}
                        />
                      ))}
                    </View>
                  </View>

                  <View style={styles.actionButtonRow}>
                    <TouchableOpacity
                      style={[
                        styles.weaponBtn,
                        { borderColor: '#00CCFF', backgroundColor: 'rgba(0,204,255,0.15)' },
                      ]}
                      onPress={triggerShoot}
                      disabled={activeBullets === 0 || isReloading}
                    >
                      <MaterialCommunityIcons name="target" size={28} color="#fff" />
                      <Text style={styles.weaponBtnLabel}>{i18n.t('fire')}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.weaponBtn,
                        { borderColor: '#FF3399', backgroundColor: 'rgba(255,51,153,0.1)' },
                      ]}
                      onPress={triggerReload}
                      disabled={isReloading}
                    >
                      <MaterialCommunityIcons name="reload" size={26} color="#fff" />
                      <Text style={styles.weaponBtnLabel}>{i18n.t('reload')}</Text>
                    </TouchableOpacity>
                  </View>
                </View>

              </View>
            </BlurView>
          </View>
        </View>
      )}

      {engineState === 'playing' && isLandscape && (
        <View style={styles.landscapeGameContainer}>
          <LinearGradient colors={['#050515', '#020208']} style={StyleSheet.absoluteFill} />

          {/* Left Controller Panel (Console D-PAD & Calibration telemetry) */}
          <BlurView intensity={25} tint="dark" style={styles.landscapeLeftPanel}>
            <View style={styles.landscapeLeftHeader}>
              <MaterialCommunityIcons name="steering" size={18} color="#00CCFF" />
              <Text style={styles.landscapePanelTitle}>{i18n.t('neural_pad')}</Text>
            </View>

            <View style={styles.landscapeDpadGroup}>
              <TouchableOpacity style={styles.landscapeDpadBtn} onPress={() => handleDpadMove('up')}>
                <Ionicons name="chevron-up" size={24} color="#fff" />
              </TouchableOpacity>
              <View style={styles.landscapeDpadRow}>
                <TouchableOpacity style={styles.landscapeDpadBtn} onPress={() => handleDpadMove('left')}>
                  <Ionicons name="chevron-back" size={24} color="#fff" />
                </TouchableOpacity>
                <View style={styles.landscapeDpadCenter}>
                  <View style={styles.dpadDot} />
                </View>
                <TouchableOpacity style={styles.landscapeDpadBtn} onPress={() => handleDpadMove('right')}>
                  <Ionicons name="chevron-forward" size={24} color="#fff" />
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={styles.landscapeDpadBtn} onPress={() => handleDpadMove('down')}>
                <Ionicons name="chevron-down" size={24} color="#fff" />
              </TouchableOpacity>
            </View>

            <Text style={styles.landscapeGlowText}>{i18n.t('calibrated_gyro')}</Text>
          </BlurView>

          {/* Central Play Panel (Vanishing perspective canvas) */}
          <View style={styles.landscapeCenterPanel}>
            {/* Active Landscape Telemetry Bar */}
            <View style={styles.landscapeTelemetryRow}>
              <View>
                <Text style={styles.landscapeScoreText}>SCORE: {score}</Text>
                <Text style={styles.landscapeHighScoreText}>HIGH: {highScore}</Text>
              </View>
              
              <View style={styles.landscapeHealthBox}>
                <View style={styles.landscapeHealthTrack}>
                  <View
                    style={[
                      styles.landscapeHealthFill,
                      {
                        width: `${health}%`,
                        backgroundColor: health > 50 ? '#00FF99' : health > 25 ? '#FFCC00' : '#FF3399',
                      },
                    ]}
                  />
                </View>
                <Text style={styles.landscapeHealthText}>{health} HP</Text>
              </View>

              <TouchableOpacity
                onPress={() => {
                  if (gameLoopRef.current) clearInterval(gameLoopRef.current);
                  setEngineState('setup');
                }}
                style={styles.landscapeCloseBtn}
              >
                <Ionicons name="chatbubbles-outline" size={18} color="#fff" />
                <Text style={styles.landscapeCloseText}>{i18n.t('chat')}</Text>
              </TouchableOpacity>
            </View>

            {/* Landscape Interactive Canvas */}
            <View style={[styles.canvas, { height: height - 110, width: width * 0.46, marginVertical: 0 }]}>
              <LinearGradient
                colors={
                  gameState?.theme === 'cyber'
                    ? ['rgba(0, 255, 153, 0.08)', 'rgba(255, 51, 153, 0.09)']
                    : gameState?.theme === 'retro'
                    ? ['rgba(255, 204, 0, 0.08)', 'rgba(255, 153, 0, 0.09)']
                    : gameState?.theme === 'space'
                    ? ['rgba(123, 47, 255, 0.08)', 'rgba(0, 204, 255, 0.09)']
                    : ['rgba(255,51,153,0.03)', 'rgba(0,204,255,0.03)']
                }
                style={StyleSheet.absoluteFill}
              />

              {/* Vanishing Horizon Sun Dome */}
              <View
                style={{
                  position: 'absolute',
                  top: (height - 110) * 0.25 - 30,
                  left: (width * 0.46) / 2 - 30,
                  width: 60,
                  height: 60,
                  borderRadius: 30,
                  backgroundColor: gameState?.playerColor || '#00CCFF',
                  opacity: 0.12,
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.05)',
                }}
                pointerEvents="none"
              />

              {/* Perspective lines */}
              {is3dMode && gameState?.type !== 'RACING' && gameState?.type !== 'EXPLORE' && gameState?.type !== 'SRPG' && (
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                  <View style={[styles.horizonDivider, { top: `${(gameState.cameraHorizonY || 0.25) * 100}%` }]} />
                </View>
              )}

              {/* Falling Obstacle Nodes */}
              {nodes.map((node) => (
                <View
                  key={node.id}
                  style={[
                    styles.node,
                    {
                      left: node.x * 0.46, // scale horizontal position
                      top: node.y,
                      width: node.size,
                      height: node.size,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={gameState.type === 'COLLECT' ? 'database-plus' : gameState.enemyIcon}
                    size={node.size}
                    color={gameState.type === 'COLLECT' ? '#FFCC00' : gameState.enemyColor}
                  />
                </View>
              ))}

              {/* Active Projectile Bullets */}
              {bullets.map((bullet) => (
                <View
                  key={bullet.id}
                  style={[styles.bullet, { left: bullet.x * 0.46 - 3, top: bullet.y }]}
                />
              ))}

              {/* Exploding sparks */}
              {particles.map((particle) => (
                <View
                  key={particle.id}
                  style={[
                    styles.particle,
                    {
                      left: particle.x * 0.46,
                      top: particle.y,
                      width: particle.size,
                      height: particle.size,
                      backgroundColor: particle.color || gameState.enemyColor,
                      opacity: particle.opacity,
                    },
                  ]}
                />
              ))}

              {/* Responsive Player Sprite */}
              <Animated.View
                {...panResponder.panHandlers}
                style={[
                  styles.player,
                  {
                    width: playerSize,
                    height: playerSize,
                    transform: playerPos.getTranslateTransform(),
                    borderColor: customCharacterUri ? (characterFormat === 'FBX' ? '#00FF99' : '#00CCFF') : gameState.playerColor,
                  },
                ]}
              >
                {customCharacterUri ? (
                  characterFormat === 'IMAGE' ? (
                    <Image 
                      source={{ uri: customCharacterUri }} 
                      style={{ 
                        width: playerSize - 6, 
                        height: playerSize - 6, 
                        borderRadius: (playerSize - 6) / 2 
                      }} 
                    />
                  ) : (
                    <Animated.View style={{ transform: [{ rotate: spin }] }}>
                      <MaterialCommunityIcons name="cube-scan" size={playerSize - 12} color="#00FF99" />
                    </Animated.View>
                  )
                ) : (
                  <MaterialCommunityIcons
                    name={gameState.playerIcon}
                    size={playerSize - 10}
                    color={gameState.playerColor}
                  />
                )}
              </Animated.View>

              {/* Landscape GAME OVER Modal Overlay */}
              {isGameOver && (
                <BlurView intensity={95} tint="dark" style={[styles.gameOverOverlay, { padding: 10 }]}>
                  <ScrollView 
                    style={{ width: '100%' }}
                    contentContainerStyle={{ alignItems: 'center', justifyContent: 'center', flexGrow: 1, paddingVertical: 12 }}
                    showsVerticalScrollIndicator={false}
                  >
                    <MaterialCommunityIcons name="alert-decagram" size={38} color="#FF3399" />
                    <Text style={[styles.gameOverTitle, { fontSize: 15, marginTop: 10 }]}>{i18n.t('dimension_collapsed')}</Text>
                    <Text style={[styles.gameOverSubtitle, { fontSize: 10, marginTop: 4 }]}>Score: {score} points</Text>

                    <TouchableOpacity style={[styles.restartBtn, { height: 40, width: 160, marginTop: 16 }]} onPress={handleRestart}>
                      <Text style={[styles.restartBtnText, { fontSize: 10 }]}>{i18n.t('re_forge_reality')}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.backToChatBtn, { height: 40, width: 160, marginTop: 8 }]}
                      onPress={() => {
                        setIsGameOver(false);
                        setEngineState('setup');
                      }}
                    >
                      <Text style={[styles.backToChatText, { fontSize: 10 }]}>{i18n.t('talk_to_engine_ai')}</Text>
                    </TouchableOpacity>
                  </ScrollView>
                </BlurView>
              )}
            </View>
          </View>

          {/* Right Controller Panel (Fire buttons / Reload dials / Cooldown tracks) */}
          <BlurView intensity={25} tint="dark" style={styles.landscapeRightPanel}>
            <View style={styles.landscapeRightHeader}>
              <MaterialCommunityIcons name="lightning-bolt" size={18} color="#FF3399" />
              <Text style={styles.landscapePanelTitle}>{i18n.t('weapons_port')}</Text>
            </View>

            <View style={styles.landscapeRightContent}>
              <Text style={styles.landscapeAmmoLabel}>
                {isReloading ? 'RELOADING...' : `AMMO: ${activeBullets}/${gameState.bulletsLimit}`}
              </Text>
              
              <View style={styles.landscapeBulletsRail}>
                {Array.from({ length: gameState.bulletsLimit }).map((_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.bulletIndicator,
                      {
                        backgroundColor: i < activeBullets ? '#00CCFF' : 'rgba(255,255,255,0.1)',
                      },
                    ]}
                  />
                ))}
              </View>

              <TouchableOpacity
                style={[
                  styles.landscapeActionBtn,
                  { borderColor: '#00CCFF', backgroundColor: 'rgba(0,204,255,0.15)' },
                ]}
                onPress={triggerShoot}
                disabled={activeBullets === 0 || isReloading}
              >
                <MaterialCommunityIcons name="target" size={26} color="#fff" />
                <Text style={styles.landscapeActionBtnText}>{i18n.t('fire')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.landscapeActionBtn,
                  { borderColor: '#FF3399', backgroundColor: 'rgba(255,51,153,0.1)', marginTop: 12 },
                ]}
                onPress={triggerReload}
                disabled={isReloading}
              >
                <MaterialCommunityIcons name="reload" size={22} color="#fff" />
                <Text style={styles.landscapeActionBtnText}>{i18n.t('reload')}</Text>
              </TouchableOpacity>
            </View>
          </BlurView>
        </View>
      )}

      {/* Synthesis screen overlay */}
      {isForging && (
        <BlurView intensity={100} tint="dark" style={[StyleSheet.absoluteFill, styles.forgingLayer]}>
          <View style={styles.forgingOverlay}>
            <View style={styles.forgingCard}>
              <Text style={styles.forgingText}>{i18n.t('generating_now_standby')}</Text>
              
              {/* High-tech custom progress track with the AI logo centered */}
              <View style={styles.progressContainer}>
                <View style={[styles.progressBarFill, { width: `${forgeProgress * 100}%` }]} />
                
                {/* Floating, pulsating AI Logo in the center of the track */}
                <View style={styles.progressLogoContainer}>
                  <Animated.View style={{ transform: [{ scale: logoScale }] }}>
                    <MaterialCommunityIcons name="robot" size={24} color="#00CCFF" />
                  </Animated.View>
                </View>
              </View>

              <Text style={styles.progressPercent}>{Math.round(forgeProgress * 100)}% COMPILED</Text>
              <Text style={styles.forgingSub}>{i18n.t('compiling_geometry_shader_and_calibratin')}</Text>
            </View>
          </View>
        </BlurView>
      )}

      {/* Interactive Engine Information Modal */}
      {isInfoModalVisible && (
        <Animated.View style={StyleSheet.absoluteFillObject}>
          <BlurView intensity={90} tint="dark" style={styles.modalBlur}>
            <LinearGradient
              colors={['rgba(0, 204, 255, 0.08)', 'rgba(255, 51, 153, 0.05)']}
              style={StyleSheet.absoluteFill}
            />
            
            <View style={styles.modalContent}>
              {/* Header Brain icon */}
              <View style={styles.modalHeaderIconContainer}>
                <LinearGradient
                  colors={['#FF3399', '#00CCFF']}
                  style={styles.modalGradientCircle}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <MaterialCommunityIcons name="brain" size={32} color="#fff" />
                </LinearGradient>
              </View>

              <Text style={styles.modalTitle}>{i18n.t('twin_world_forge_ai_v2_0')}</Text>
              <Text style={styles.modalSubtitle}>{i18n.t('a_next_gen_conversational_game_engine')}</Text>

              {/* Core Description */}
              <Text style={styles.modalDescription}>{i18n.t('the_game_forge_ai_is_a_powerful_real_tim')}</Text>

              <View style={styles.modalTabRow}>
                {(['engine', 'genres']).map((tab) => (
                  <TouchableOpacity
                    key={tab}
                    style={[styles.modalTabBtn, activeModalTab === tab && styles.modalTabBtnActive]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setActiveModalTab(tab);
                    }}
                  >
                    <MaterialCommunityIcons
                      name={tab === 'engine' ? 'cog-outline' : 'gamepad-variant-outline'}
                      size={16}
                      color={activeModalTab === tab ? '#00CCFF' : 'rgba(255,255,255,0.4)'}
                    />
                    <Text style={[styles.modalTabText, activeModalTab === tab && styles.modalTabTextActive]}>
                      {tab === 'engine' ? i18n.t('engine_specs') : i18n.t('genres')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Scrollable Specs or Genres */}
              <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
                {activeModalTab === 'engine' ? (
                  <View style={styles.capabilitiesContainer}>
                    <View style={styles.capabilityRow}>
                      <MaterialCommunityIcons name="cellphone-cog" size={22} color="#00CCFF" />
                      <View style={styles.capabilityTextCol}>
                        <Text style={styles.capabilityLabel}>{i18n.t('adaptive_device_controllers')}</Text>
                        <Text style={styles.capabilitySublabel}>{i18n.t('redesigns_layouts_buttons_and_pan_gestur')}</Text>
                      </View>
                    </View>

                    <View style={styles.capabilityRow}>
                      <MaterialCommunityIcons name="vector-curve" size={22} color="#00FF99" />
                      <View style={styles.capabilityTextCol}>
                        <Text style={styles.capabilityLabel}>{i18n.t('2d_real_time_physics_loop')}</Text>
                        <Text style={styles.capabilitySublabel}>{i18n.t('compiles_coordinate_distance_collision_l')}</Text>
                      </View>
                    </View>

                    <View style={styles.capabilityRow}>
                      <Ionicons name="sparkles" size={22} color="#FF3399" />
                      <View style={styles.capabilityTextCol}>
                        <Text style={styles.capabilityLabel}>{i18n.t('generative_particles_themes')}</Text>
                        <Text style={styles.capabilitySublabel}>{i18n.t('maps_prompt_keywords_to_vector_sprites_a')}</Text>
                      </View>
                    </View>

                    <View style={styles.capabilityRow}>
                      <MaterialCommunityIcons name="cube-scan" size={22} color="#FFCC00" />
                      <View style={styles.capabilityTextCol}>
                        <Text style={styles.capabilityLabel}>{i18n.t('3d_warp_perspective_engine')}</Text>
                        <Text style={styles.capabilitySublabel}>{i18n.t('toggles_from_classic_2d_to_high_speed_3d')}</Text>
                      </View>
                    </View>
                  </View>
                ) : (
                  <View style={styles.capabilitiesContainer}>
                    <View style={styles.capabilityRow}>
                      <MaterialCommunityIcons name="earth" size={22} color="#00CCFF" />
                      <View style={styles.capabilityTextCol}>
                        <Text style={styles.capabilityLabel}>{i18n.t('open_world_sandbox')}</Text>
                        <Text style={styles.capabilitySublabel}>{i18n.t('builds_infinite_procedural_coordinate_gr')}</Text>
                      </View>
                    </View>

                    <View style={styles.capabilityRow}>
                      <MaterialCommunityIcons name="format-list-bulleted-triangle" size={22} color="#00FF99" />
                      <View style={styles.capabilityTextCol}>
                        <Text style={styles.capabilityLabel}>{i18n.t('strategic_srpg_turn_combat')}</Text>
                        <Text style={styles.capabilitySublabel}>{i18n.t('generates_chess_like_positioning_grids_a')}</Text>
                      </View>
                    </View>

                    <View style={styles.capabilityRow}>
                      <MaterialCommunityIcons name="compass-outline" size={22} color="#FF3399" />
                      <View style={styles.capabilityTextCol}>
                        <Text style={styles.capabilityLabel}>{i18n.t('top_down_cyber_racers')}</Text>
                        <Text style={styles.capabilitySublabel}>{i18n.t('triggers_horizontal_parallax_roads_steer')}</Text>
                      </View>
                    </View>

                    <View style={styles.capabilityRow}>
                      <MaterialCommunityIcons name="controller-classic" size={22} color="#FFCC00" />
                      <View style={styles.capabilityTextCol}>
                        <Text style={styles.capabilityLabel}>{i18n.t('retro_arcade_classics')}</Text>
                        <Text style={styles.capabilitySublabel}>{i18n.t('compiles_score_nodes_custom_ammo_counts_')}</Text>
                      </View>
                    </View>

                    <View style={styles.capabilityRow}>
                      <MaterialCommunityIcons name="eye-outline" size={22} color="#A855F7" />
                      <View style={styles.capabilityTextCol}>
                        <Text style={styles.capabilityLabel}>{i18n.t('third_person_space_perspects')}</Text>
                        <Text style={styles.capabilitySublabel}>{i18n.t('renders_high_speed_perspective_vanishing')}</Text>
                      </View>
                    </View>
                  </View>
                )}
              </ScrollView>

              {/* Close Button */}
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  setIsInfoModalVisible(false);
                }}
              >
                <Text style={styles.modalCloseBtnText}>{i18n.t('acknowledge_system')}</Text>
              </TouchableOpacity>
            </View>
          </BlurView>
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#03030F',
  },
  ambientOrb: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
  },
  forgeShell: {
    flex: 1,
  },
  forgeTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  forgeIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  forgeIconBtnPlaceholder: {
    width: 40,
    height: 40,
  },
  forgeTitleBlock: {
    flex: 1,
    alignItems: 'center',
  },
  forgeTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 2.5,
  },
  forgeLiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  forgeLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#00FF99',
  },
  forgeLiveText: {
    color: 'rgba(255,255,255,0.35)',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  forgeTopActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  forgePlayBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#00FF99',
    justifyContent: 'center',
    alignItems: 'center',
  },
  linkedAssetStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 10,
  },
  linkedAssetThumb: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  linkedAssetImage: {
    width: '100%',
    height: '100%',
  },
  linkedAssetTitle: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  linkedAssetMeta: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 9,
    marginTop: 2,
    fontWeight: '600',
  },
  forgeChatList: {
    flex: 1,
  },
  forgeChatFeed: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    flexGrow: 1,
  },
  forgeBottomDock: {
    paddingHorizontal: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
    backgroundColor: 'rgba(3,3,15,0.85)',
  },
  attachMenu: {
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  attachMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  attachMenuIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  attachMenuLabel: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  attachMenuHint: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    marginTop: 2,
    fontWeight: '500',
  },
  attachMenuDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginHorizontal: 14,
  },
  suggestionsScroll: {
    maxHeight: 44,
    marginBottom: 10,
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 8,
    overflow: 'hidden',
    minHeight: 52,
  },
  plusBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,204,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0,204,255,0.25)',
    marginRight: 8,
  },
  plusBtnActive: {
    backgroundColor: 'rgba(255,51,153,0.12)',
    borderColor: 'rgba(255,51,153,0.35)',
  },
  composerInput: {
    flex: 1,
    color: '#fff',
    fontSize: 15,
    fontWeight: '500',
    maxHeight: 100,
    paddingVertical: Platform.OS === 'ios' ? 10 : 8,
    paddingRight: 8,
  },
  sendBtnDisabled: {
    opacity: 0.6,
  },
  sendBtnGradient: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chatAttachmentImage: {
    width: 140,
    height: 140,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(0,204,255,0.35)',
  },
  chatFbxAttachment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(0,255,153,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0,255,153,0.25)',
    marginBottom: 8,
  },
  chatFbxLabel: {
    color: '#00FF99',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 54 : 32,
    height: 96,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  headerIcon: {
    width: 44,
    height: 44,
    justifyContent: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  headerPlaceholder: {
    width: 44,
  },
  setupContainer: {
    flex: 1,
  },
  chatFeed: {
    padding: 20,
    paddingBottom: 20,
  },
  chatBubble: {
    flexDirection: 'row',
    marginBottom: 14,
    maxWidth: '88%',
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: 'rgba(0,204,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(0,204,255,0.35)',
    borderRadius: 20,
    borderBottomRightRadius: 6,
    padding: 14,
  },
  aiBubble: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 20,
    borderBottomLeftRadius: 6,
    padding: 14,
  },
  aiLogoBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#00CCFF11',
    borderWidth: 1,
    borderColor: '#00CCFF44',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    marginTop: 2,
  },
  bubbleContent: {
    flex: 1,
  },
  bubbleText: {
    color: '#fff',
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '500',
  },
  bubbleTime: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 9,
    marginTop: 6,
    alignSelf: 'flex-end',
    fontWeight: '700',
  },
  chatFooter: {
    marginHorizontal: 20,
    marginBottom: 20,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  promptInput: {
    flex: 1,
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
    height: '100%',
  },
  sendBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 22,
    overflow: 'hidden',
  },
  gameContainer: {
    flex: 1,
    padding: 12,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 60,
    paddingHorizontal: 8,
  },
  scoreText: {
    color: '#00CCFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 1,
  },
  highScoreText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 2,
  },
  healthBox: {
    alignItems: 'center',
    width: 110,
  },
  healthTrack: {
    width: '100%',
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  healthFill: {
    height: '100%',
    borderRadius: 3,
  },
  healthText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    marginTop: 4,
    letterSpacing: 1,
  },
  closeGameBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
  },
  closeGameText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  canvas: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
    position: 'relative',
    marginVertical: 10,
  },
  player: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1.5,
    borderColor: '#00CCFF',
    shadowColor: '#00CCFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  node: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bullet: {
    position: 'absolute',
    width: 6,
    height: 16,
    borderRadius: 3,
    backgroundColor: '#FFFF00',
    shadowColor: '#FFFF00',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
  },
  particle: {
    position: 'absolute',
    borderRadius: 10,
  },
  controllerFloor: {
    marginTop: 10,
    height: 170,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  controllerBlur: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  controllerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 20,
  },
  dpadGroup: {
    alignItems: 'center',
  },
  dpadRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dpadBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    margin: 2,
  },
  dpadCenter: {
    width: 42,
    height: 42,
    margin: 2,
  },
  weaponGroup: {
    flex: 1,
    marginLeft: 24,
  },
  ammoRow: {
    marginBottom: 10,
  },
  ammoText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  bulletsRail: {
    flexDirection: 'row',
    gap: 3,
    marginTop: 4,
  },
  bulletIndicator: {
    flex: 1,
    height: 6,
    borderRadius: 3,
  },
  actionButtonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  weaponBtn: {
    flex: 1,
    height: 60,
    borderRadius: 16,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  weaponBtnLabel: {
    color: '#fff',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
  },
  forgingLayer: {
    zIndex: 50,
  },
  forgingOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  forgingText: {
    color: '#00CCFF',
    fontSize: 14,
    fontWeight: '900',
    marginTop: 20,
    letterSpacing: 2,
  },
  forgingSub: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 16,
    fontWeight: '700',
  },
  gameOverOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  gameOverTitle: {
    color: '#FF3399',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 16,
  },
  gameOverSubtitle: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 6,
  },
  restartBtn: {
    width: 200,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#00CCFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  restartBtnText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  backToChatBtn: {
    width: 200,
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  backToChatText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  capabilitiesBox: {
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    padding: 16,
    marginBottom: 24,
    overflow: 'hidden',
  },
  capabilitiesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
    paddingBottom: 10,
  },
  capabilitiesTitle: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  capabilityItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 14,
  },
  capabilityBullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 5,
  },
  capabilityName: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  capabilityDesc: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 8.5,
    fontWeight: '600',
    lineHeight: 12,
    marginTop: 2,
  },
  soonBadge: {
    backgroundColor: 'rgba(255,51,153,0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 0.5,
    borderColor: '#FF3399',
  },
  soonText: {
    color: '#FF3399',
    fontSize: 6,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  engineToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginVertical: 8,
    paddingHorizontal: 12,
  },
  engineToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  engineToggleBtnActive: {
    backgroundColor: '#00CCFF',
    borderColor: '#00CCFF',
  },
  engineToggleText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  horizonLine: {
    position: 'absolute',
    top: '25%',
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  horizonDivider: {
    position: 'absolute',
    top: '25%',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(0, 204, 255, 0.2)',
  },
  modalBlur: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    width: '100%',
    backgroundColor: 'rgba(5, 5, 20, 0.95)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 24,
    alignItems: 'center',
    overflow: 'hidden',
  },
  modalHeaderIconContainer: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  modalGradientCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTitle: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
  },
  modalSubtitle: {
    color: '#00CCFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 4,
    textAlign: 'center',
  },
  modalDescription: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 10.5,
    lineHeight: 16,
    textAlign: 'center',
    marginVertical: 18,
    fontWeight: '500',
  },
  capabilitiesContainer: {
    width: '100%',
    gap: 16,
    marginBottom: 24,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
    paddingTop: 16,
  },
  capabilityRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  capabilityTextCol: {
    flex: 1,
  },
  capabilityLabel: {
    color: '#fff',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  capabilitySublabel: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 9,
    lineHeight: 13,
    marginTop: 3,
    fontWeight: '600',
  },
  modalCloseBtn: {
    width: '100%',
    height: 50,
    borderRadius: 14,
    backgroundColor: '#00CCFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#00CCFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  modalCloseBtnText: {
    color: '#000',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  forgingCard: {
    width: '85%',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 24,
    alignItems: 'center',
  },
  progressContainer: {
    width: '100%',
    height: 48,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    marginVertical: 20,
    overflow: 'hidden',
    justifyContent: 'center',
    position: 'relative',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: 'rgba(0, 204, 255, 0.15)',
    position: 'absolute',
    left: 0,
    top: 0,
    borderRightWidth: 2,
    borderRightColor: '#00CCFF',
  },
  progressLogoContainer: {
    position: 'absolute',
    alignSelf: 'center',
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(5, 5, 20, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressPercent: {
    color: '#00CCFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  modalTabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
    padding: 4,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  modalTabBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
  },
  modalTabBtnActive: {
    backgroundColor: 'rgba(0, 204, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(0,204,255,0.35)',
  },
  modalTabText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1,
  },
  modalTabTextActive: {
    color: '#00CCFF',
  },
  modalScroll: {
    width: '100%',
    maxHeight: 220,
    marginBottom: 16,
  },
  suggestionsContainer: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: 16,
  },
  suggestionBubble: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: 'rgba(0,204,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(0,204,255,0.2)',
  },
  suggestionText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  tiltIconBadge: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 110,
    width: '100%',
  },
  tiltIconText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
    marginTop: 8,
  },
  tiltSubtext: {
    color: 'rgba(255, 255, 255, 0.35)',
    fontSize: 8.5,
    fontWeight: '700',
    marginTop: 4,
  },
  steerWheelContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 1,
    borderColor: 'rgba(255, 51, 153, 0.3)',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  steerWheelText: {
    color: '#FF3399',
    fontSize: 7.5,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginTop: 6,
  },
  // Custom Genome Styles
  genomeCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    padding: 16,
    marginBottom: 24,
    overflow: 'hidden',
  },
  genomeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
    paddingBottom: 10,
  },
  genomeTitle: {
    color: '#fff',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  characterPreviewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarGlowRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(5, 5, 20, 0.6)',
    shadowColor: '#00CCFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
  },
  characterAvatarImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  fbxMeshPlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 255, 153, 0.08)',
  },
  characterMetaInfo: {
    flex: 1,
    gap: 4,
  },
  characterMetaName: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '950',
    letterSpacing: 1,
  },
  characterMetaFormat: {
    color: '#00FF99',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  resetCharacterBtn: {
    marginTop: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 51, 153, 0.1)',
    alignSelf: 'flex-start',
    borderWidth: 0.5,
    borderColor: '#FF3399',
  },
  resetCharacterText: {
    color: '#FF3399',
    fontSize: 7.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  uploadControlsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  uploadOptionBtn: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    flexDirection: 'row',
  },
  uploadOptionLabel: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  uploadingStateContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 52,
  },
  uploadingStateText: {
    color: '#00CCFF',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 1,
  },

  // Custom Landscape Console Styles
  landscapeGameContainer: {
    flex: 1,
    flexDirection: 'row',
    padding: 0,
    backgroundColor: '#03030F',
  },
  landscapeLeftPanel: {
    width: '24%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255, 255, 255, 0.06)',
    padding: 12,
  },
  landscapeLeftHeader: {
    position: 'absolute',
    top: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  landscapePanelTitle: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  landscapeDpadGroup: {
    alignItems: 'center',
    marginTop: 20,
  },
  landscapeDpadRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  landscapeDpadBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    margin: 3,
  },
  landscapeDpadCenter: {
    width: 46,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
    margin: 3,
  },
  dpadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  landscapeGlowText: {
    position: 'absolute',
    bottom: 20,
    color: '#00CCFF',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.2,
    opacity: 0.8,
  },
  landscapeCenterPanel: {
    width: '52%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 10,
  },
  landscapeTelemetryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    height: 46,
    paddingHorizontal: 8,
    marginBottom: 6,
  },
  landscapeScoreText: {
    color: '#00CCFF',
    fontSize: 14,
    fontWeight: '955',
    letterSpacing: 1,
  },
  landscapeHighScoreText: {
    color: 'rgba(255, 255, 255, 0.35)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginTop: 2,
  },
  landscapeHealthBox: {
    alignItems: 'center',
    width: 100,
  },
  landscapeHealthTrack: {
    width: '100%',
    height: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 2.5,
    overflow: 'hidden',
  },
  landscapeHealthFill: {
    height: '100%',
  },
  landscapeHealthText: {
    color: '#fff',
    fontSize: 8,
    fontWeight: '900',
    marginTop: 3,
  },
  landscapeCloseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  landscapeCloseText: {
    color: '#fff',
    fontSize: 8,
    fontWeight: '955',
  },
  landscapeRightPanel: {
    width: '24%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255, 255, 255, 0.06)',
    padding: 12,
  },
  landscapeRightHeader: {
    position: 'absolute',
    top: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  landscapeRightContent: {
    width: '100%',
    paddingHorizontal: 10,
    alignItems: 'center',
    marginTop: 20,
  },
  landscapeAmmoLabel: {
    color: '#fff',
    fontSize: 8.5,
    fontWeight: '955',
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  landscapeBulletsRail: {
    flexDirection: 'row',
    gap: 2,
    marginTop: 6,
    width: '100%',
    marginBottom: 20,
  },
  landscapeActionBtn: {
    width: '100%',
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    flexDirection: 'row',
  },
  landscapeActionBtnText: {
    color: '#fff',
    fontSize: 8.5,
    fontWeight: '955',
    letterSpacing: 1,
  },
});

export default AIGameForgeScreen;
