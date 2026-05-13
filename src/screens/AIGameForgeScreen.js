import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  TextInput, 
  Animated, 
  Dimensions,
  ActivityIndicator,
  PanResponder,
  useWindowDimensions,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  TouchableWithoutFeedback
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../hooks/useTheme';
import * as Haptics from 'expo-haptics';

const TwinWorldGameEngine = ({ navigation }) => {
  const { vibe } = useTheme();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const [prompt, setPrompt] = useState('');
  const [isForging, setIsForging] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  // Game Logic State
  const [gameState, setGameState] = useState(null);
  const [score, setScore] = useState(0);
  const [nodes, setNodes] = useState([]);
  const gameLoop = useRef(null);
  
  // Player Position initialized with fallbacks for safe initial render
  const initialX = (width || 375) / 2 - 25;
  const initialY = (height || 812) - 300;
  const playerPos = useRef(new Animated.ValueXY({ x: initialX, y: initialY })).current;

  const forgeGame = () => {
    if (!prompt.trim()) return;
    setIsForging(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    
    setTimeout(() => {
      setIsForging(false);
      setIsPlaying(true);
      setScore(0);
      setNodes([]);
      
      const logic = {
        color: prompt.toLowerCase().includes('neon') ? '#00FF99' : vibe.primary,
        speed: prompt.toLowerCase().includes('fast') ? 8 : 4,
        type: prompt.toLowerCase().includes('dodge') ? 'DODGE' : 'COLLECT'
      };
      setGameState(logic);
      startGameLoop(logic);
    }, 3000);
  };

  const startGameLoop = (logic) => {
    let frame = 0;
    gameLoop.current = setInterval(() => {
      frame++;
      if (frame % 30 === 0) {
        spawnNode();
      }
      updateNodes(logic);
    }, 16);
  };

  const spawnNode = () => {
    const currentWidth = width || 375;
    const newNode = {
      id: Date.now(),
      x: Math.random() * (currentWidth - 40),
      y: -50,
      size: 30 + Math.random() * 20
    };
    setNodes(prev => [...prev, newNode]);
  };

  const updateNodes = (logic) => {
    const currentHeight = height || 812;
    setNodes(prev => {
      return prev.map(node => ({
        ...node,
        y: node.y + logic.speed
      })).filter(node => node.y < currentHeight);
    });
  };

  useEffect(() => {
    return () => clearInterval(gameLoop.current);
  }, []);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: Animated.event([null, { dx: playerPos.x, dy: playerPos.y }], { useNativeDriver: false }),
    })
  ).current;

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#000', '#0a0a1a']} style={StyleSheet.absoluteFill} />
      
      {!isPlaying ? (
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.forgeContainer}
        >
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Ionicons name="chevron-back" size={28} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>TWIN WORLD GAME ENGINE</Text>
            <TouchableOpacity onPress={() => navigation.navigate('UpdateCommandCenter')}>
              <MaterialCommunityIcons name="update" size={24} color="#00CCFF" />
            </TouchableOpacity>
          </View>

          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.forgeContent}>
              <MaterialCommunityIcons name="cube-scan" size={100} color="#FF3399" style={styles.forgeIcon} />
              <Text style={styles.forgeTitle}>GENERATE REALITY</Text>
              <Text style={styles.forgeDesc}>Describe any game: Third-person, Racing, Top-down. AI will synthesize models, textures, and logic.</Text>
              
              <TextInput
                style={styles.input}
                placeholder="e.g. Cyberpunk racing with neon textures..."
                placeholderTextColor="rgba(255,255,255,0.2)"
                multiline
                value={prompt}
                onChangeText={setPrompt}
                returnKeyType="done"
                onSubmitEditing={Keyboard.dismiss}
              />

              <TouchableOpacity 
                style={[styles.forgeBtn, { backgroundColor: '#FF3399' }]}
                onPress={forgeGame}
                disabled={isForging}
              >
                {isForging ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <MaterialCommunityIcons name="rocket-launch" size={20} color="#fff" />
                    <Text style={styles.forgeBtnText}>SYNTHESIZE DIMENSION</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      ) : (
        <View style={styles.gameContainer}>
          <View style={styles.gameHeader}>
            <Text style={styles.scoreText}>SCORE: {score}</Text>
            <TouchableOpacity onPress={() => {
              clearInterval(gameLoop.current);
              setIsPlaying(false);
            }}>
              <Ionicons name="close-circle" size={32} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Neural Game Engine */}
          <View style={styles.canvas}>
             {nodes.map(node => (
               <View 
                 key={node.id} 
                 style={[
                   styles.node, 
                   { 
                     left: node.x, 
                     top: node.y, 
                     width: node.size, 
                     height: node.size,
                     backgroundColor: gameState.type === 'DODGE' ? '#FF3399' : '#00FF99'
                   }
                 ]} 
               />
             ))}
             <Animated.View 
               {...panResponder.panHandlers}
               style={[
                 styles.player, 
                 { 
                   backgroundColor: gameState?.color,
                   transform: playerPos.getTranslateTransform()
                 }
               ]} 
             />
          </View>

          {/* Virtual Controller Floor */}
          <View style={[styles.controllerFloor, { width: width, bottom: isLandscape ? 10 : 40 }]}>
            <BlurView intensity={40} tint="dark" style={styles.controllerBlur}>
              <View style={styles.controllerLayout}>
                {/* Movement D-Pad */}
                <View style={styles.dpadGroup}>
                  <View style={styles.dpadRow}>
                    <TouchableOpacity 
                      style={styles.controlBtn}
                      onPressIn={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        Animated.timing(playerPos.y, { toValue: Animated.add(playerPos.y, -30), duration: 100, useNativeDriver: false }).start();
                      }}
                    >
                      <Ionicons name="chevron-up" size={24} color="#fff" />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.dpadRow}>
                    <TouchableOpacity 
                      style={styles.controlBtn}
                      onPressIn={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        Animated.timing(playerPos.x, { toValue: Animated.add(playerPos.x, -30), duration: 100, useNativeDriver: false }).start();
                      }}
                    >
                      <Ionicons name="chevron-back" size={24} color="#fff" />
                    </TouchableOpacity>
                    <View style={styles.centerNode} />
                    <TouchableOpacity 
                      style={styles.controlBtn}
                      onPressIn={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        Animated.timing(playerPos.x, { toValue: Animated.add(playerPos.x, 30), duration: 100, useNativeDriver: false }).start();
                      }}
                    >
                      <Ionicons name="chevron-forward" size={24} color="#fff" />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.dpadRow}>
                    <TouchableOpacity 
                      style={styles.controlBtn}
                      onPressIn={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        Animated.timing(playerPos.y, { toValue: Animated.add(playerPos.y, 30), duration: 100, useNativeDriver: false }).start();
                      }}
                    >
                      <Ionicons name="chevron-down" size={24} color="#fff" />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Combat Actions */}
                <View style={styles.actionGroup}>
                   <TouchableOpacity 
                     style={[styles.actionBtn, { backgroundColor: '#00CCFF' }]}
                     onPress={() => {
                       Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                       // Shooting logic simulation
                     }}
                   >
                     <MaterialCommunityIcons name="target" size={32} color="#fff" />
                     <Text style={styles.actionText}>SHOOT</Text>
                   </TouchableOpacity>
                   <TouchableOpacity 
                     style={[styles.actionBtn, { backgroundColor: '#FF3399' }]}
                     onPress={() => {
                       Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                       // Reload logic simulation
                     }}
                   >
                     <MaterialCommunityIcons name="reload" size={32} color="#fff" />
                     <Text style={styles.actionText}>RELOAD</Text>
                   </TouchableOpacity>
                </View>
              </View>
            </BlurView>
          </View>

          <BlurView intensity={20} tint="light" style={styles.engineTag}>
             <Text style={styles.engineText}>AI ENGINE: {gameState?.type} MODE</Text>
          </BlurView>
        </View>
      )}

      {isForging && (
        <BlurView intensity={100} tint="dark" style={StyleSheet.absoluteFill}>
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color={vibe.primary} />
            <Text style={styles.loadingText}>SYNTHESIZING NEURAL PHYSICS...</Text>
            <Text style={styles.loadingSub}>Mapping dimensions and calibrating gravity.</Text>
          </View>
        </BlurView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  forgeContainer: { flex: 1, padding: 30 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 50 },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 2 },
  forgeContent: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  forgeIcon: { marginBottom: 30 },
  forgeTitle: { color: '#fff', fontSize: 24, fontWeight: '900', letterSpacing: 3 },
  forgeDesc: { color: 'rgba(255,255,255,0.4)', fontSize: 12, textAlign: 'center', marginTop: 15, lineHeight: 20, marginBottom: 40 },
  input: { 
    width: '100%', 
    height: 150, 
    backgroundColor: 'rgba(255,255,255,0.05)', 
    borderRadius: 25, 
    padding: 25, 
    color: '#fff', 
    fontSize: 16,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  forgeBtn: { 
    width: '100%', 
    height: 60, 
    borderRadius: 20, 
    flexDirection: 'row',
    justifyContent: 'center', 
    alignItems: 'center', 
    marginTop: 30 
  },
  forgeBtnText: { color: '#000', fontSize: 14, fontWeight: '900', marginLeft: 10, letterSpacing: 1 },
  loadingOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  loadingText: { color: '#FF3399', fontSize: 16, fontWeight: '900', marginTop: 30, letterSpacing: 2 },
  loadingSub: { color: '#00CCFF', fontSize: 10, marginTop: 10, textAlign: 'center', fontWeight: '800' },
  controllerLayout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '90%'
  },
  dpadGroup: {
    alignItems: 'center'
  },
  actionGroup: {
    flexDirection: 'row',
    gap: 20
  },
  actionBtn: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)'
  },
  actionText: {
    color: '#fff',
    fontSize: 8,
    fontWeight: '900',
    marginTop: 4
  }
});

export default TwinWorldGameEngine;
