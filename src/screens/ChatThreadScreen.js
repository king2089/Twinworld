import i18n from '../i18n';
import { formatSmartTime } from '../utils/timeFormatter';
import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  TextInput, 
  TouchableOpacity, 
  KeyboardAvoidingView, 
  Platform,
  Image,
  ActivityIndicator,
  Dimensions,
  StatusBar,
  Animated,
  Modal,
  ScrollView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useAudioPlayer } from 'expo-audio';
import { useChatStore } from '../store/useChatStore';
import { useAuthStore } from '../store/useAuthStore';
import { useCallStore } from '../store/useCallStore';
import { buildPeerCallChannelName } from '../utils/callChannel';
import { useTheme } from '../hooks/useTheme';
import { twinAIService } from '../services/twinAIService';
import * as ImagePicker from 'expo-image-picker';

const { width, height } = Dimensions.get('window');

const ChatThreadScreen = ({ route, navigation }) => {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { otherUser } = route.params;
  const { user, profile } = useAuthStore();
  const { initiateCall } = useCallStore();
  const { 
    messages, 
    fetchMessages, 
    sendMessage, 
    subscribeToMessages, 
    setTypingState,
    typingStates,
    clearActiveThread,
    addReaction,
    deleteMessage
  } = useChatStore();
  
  const [inputText, setInputText] = useState('');
  const isOtherUserTyping = !!typingStates[otherUser?.id];
  const [showMediaPortal, setShowMediaPortal] = useState(false);
  const [suggestions, setSuggestions] = useState(['Syncing...', 'Establishing link...', '🧬']);
  const [activeReactionId, setActiveReactionId] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  
  const flatListRef = useRef(null);
  const typingPulse = useRef(new Animated.Value(0.4)).current;
  const sendPlayer = useAudioPlayer();
  const receivePlayer = useAudioPlayer();

  useEffect(() => {
    loadSounds();
    if (!user?.id || !otherUser?.id) return;
    fetchMessages(user.id, otherUser.id);
    
    const msgSub = subscribeToMessages(user.id, (newMsg) => {
      if (newMsg.sender_id === otherUser.id) {
        // Instant Neural Append handled by store now
        playReceiveSound();
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    });

    return () => {
      msgSub?.unsubscribe?.();
      clearActiveThread();
      setTypingState(user.id, otherUser.id, false);
      unloadSounds();
    };
  }, [otherUser?.id, user?.id]);

  useEffect(() => {
    if (messages.length > 0) {
      refreshAiSuggestions();
    }
  }, [messages.length]);

  const refreshAiSuggestions = async () => {
    if (isAiLoading) return;
    setIsAiLoading(true);
    try {
      const lastFew = messages.slice(-5);
      const newSuggestions = await twinAIService.getChatSuggestions(lastFew);
      setSuggestions(newSuggestions);
    } catch (e) {
      console.warn('AI Suggestion Drift Detected');
    } finally {
      setIsAiLoading(false);
    }
  };

  const loadSounds = async () => {
    try {
      // Placeholder: In a real app, use specific short UI sounds
      // sendPlayer.replace(require('../assets/send.mp3'));
      // receivePlayer.replace(require('../assets/receive.mp3'));
    } catch (e) {}
  };

  const unloadSounds = async () => {
    // expo-audio handles cleanup automatically via the hook
  };

  const playSendSound = async () => {
    try { 
      if (sendPlayer.src) {
        sendPlayer.seekTo(0);
        sendPlayer.play(); 
      }
    } catch (e) {}
  };

  const playReceiveSound = async () => {
    try { 
      if (receivePlayer.src) {
        receivePlayer.seekTo(0);
        receivePlayer.play(); 
      }
    } catch (e) {}
  };

  useEffect(() => {
    if (isOtherUserTyping) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(typingPulse, { toValue: 1, duration: 800, useNativeDriver: true }),
          Animated.timing(typingPulse, { toValue: 0.4, duration: 800, useNativeDriver: true }),
        ])
      ).start();
    }
  }, [isOtherUserTyping]);

  const handleSend = async (content = inputText) => {
    const textToSend = content.trim();
    if (textToSend === '') return;
    
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    playSendSound();
    setInputText('');
    setReplyTo(null);
    setTypingState(user.id, otherUser.id, false);
    
    try {
      await sendMessage(user.id, otherUser.id, textToSend);
    } catch (err) {
      console.error('Send error:', err);
    }
  };

  const renderMessage = ({ item, index }) => {
    const isMe = item.sender_id === user.id;
    const showAvatar = !isMe && (index === 0 || messages[index - 1]?.sender_id !== item.sender_id);

    return (
      <View style={[styles.messageRow, isMe ? styles.myMessageRow : styles.theirMessageRow]}>
        {!isMe && (
          <View style={styles.avatarSpace}>
            {showAvatar && (
              <Image 
                source={otherUser?.isSupport ? require('../assets/twinworldlogo.png') : { uri: otherUser?.avatar }} 
                style={styles.smallAvatar} 
              />
            )}
          </View>
        )}
        <TouchableOpacity 
          activeOpacity={0.9}
          onLongPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setActiveReactionId(item.id);
          }}
          onPress={() => {
            if (isMe && !item.is_revoked) {
              // Option to unsend
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
              deleteMessage(item.id);
            }
          }}
          style={styles.bubbleWrapper}
        >
          {item.media_url && (
            <TouchableOpacity 
              activeOpacity={0.8}
              onPress={() => {
                if (item.media_type === 'story' || item.media_type === 'story_reply') {
                  // Story Interaction Logic
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  // We'd need to fetch the full story object or navigate to a viewer
                }
              }}
              style={styles.mediaContainer}
            >
              <Image source={{ uri: item.media_url }} style={styles.mediaContent} />
              {(item.media_type === 'story' || item.media_type === 'story_reply') && (
                <View style={styles.storyOverlay}>
                  <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} style={StyleSheet.absoluteFill} />
                  <Ionicons name="play-circle" size={40} color="#fff" />
                  <Text style={styles.storyLabel}>{i18n.t('story_manifestation')}</Text>
                </View>
              )}
              <BlurView intensity={20} style={StyleSheet.absoluteFill} />
            </TouchableOpacity>
          )}
          
          {isMe ? (
            <LinearGradient
              colors={['#FF3399', '#7B2FFF']}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 1}}
              style={[styles.bubble, styles.myBubble]}
            >
              <Text style={[styles.messageText, styles.myMessageText]}>{item.content}</Text>
              <View style={styles.bubbleFooter}>
                {item.reactions?.map((r, i) => <Text key={i} style={styles.reactionMini}>{r}</Text>)}
                <View style={styles.timeRow}>
                  <Text style={styles.myTimeText}>
                    {formatSmartTime(item.created_at)}
                  </Text>
                  {item.is_read && <Ionicons name="checkmark-done" size={12} color="#00CCFF" style={{ marginLeft: 4 }} />}
                </View>
              </View>
            </LinearGradient>
          ) : (
            <BlurView intensity={20} tint="light" style={[styles.bubble, styles.theirBubble]}>
              <Text style={[styles.messageText, styles.theirMessageText]}>{item.content}</Text>
              <View style={styles.bubbleFooter}>
                {item.reactions?.map((r, i) => <Text key={i} style={styles.reactionMini}>{r}</Text>)}
                <Text style={styles.theirTimeText}>
                  {formatSmartTime(item.created_at)}
                </Text>
              </View>
            </BlurView>
          )}
          
          {activeReactionId === item.id && (
            <BlurView intensity={80} tint="dark" style={styles.reactionHub}>
              {['🧬', '🌌', '🧬', '🔥', '❤️'].map(emoji => (
                <TouchableOpacity 
                  key={emoji} 
                  onPress={() => {
                    addReaction(item.id, emoji);
                    setActiveReactionId(null);
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  }}
                >
                  <Text style={styles.reactionEmoji}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </BlurView>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  const reversedMessages = [...messages].reverse();

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <View style={StyleSheet.absoluteFill}>
        <LinearGradient colors={['#050505', '#1a001a', '#000814']} style={StyleSheet.absoluteFill} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        {/* Spatial Header */}
        <BlurView intensity={35} tint="dark" style={[styles.header, { paddingTop: insets.top + 5 }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          
          <View style={styles.headerCore}>
            <LinearGradient colors={['#00CCFF', '#FF3399']} style={styles.headerAvatarAura}>
              <Image 
                source={otherUser?.isSupport ? require('../assets/twinworldlogo.png') : { uri: otherUser?.avatar }} 
                style={styles.headerAvatar} 
              />
            </LinearGradient>
            <View style={styles.headerInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.headerName}>{otherUser?.username || otherUser?.user || 'Twin Node'}</Text>
                <View style={styles.statusDot} />
              </View>
              <Text style={styles.headerStatus}>
                {isOtherUserTyping ? 'Typing...' : i18n.t('neural_link_active')}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.headerIconBtn} onPress={() => setShowMediaPortal(true)}>
              <Ionicons name="images-outline" size={20} color="rgba(255,255,255,0.6)" />
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.callBtnSmall}
              onPress={async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                const channelName = await initiateCall(
                  { id: user.id, username: profile?.username, avatar_url: profile?.avatar_url },
                  otherUser.id,
                  'audio'
                );
                navigation.navigate('VideoCall', {
                  otherUser,
                  mode: 'audio',
                  channelName: channelName || buildPeerCallChannelName(user.id, otherUser.id),
                  signalingComplete: true,
                });
              }}
            >
              <Ionicons name="call" size={18} color="rgba(255,255,255,0.6)" />
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.callBtn}
              onPress={async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                const channelName = await initiateCall(
                  { id: user.id, username: profile?.username, avatar_url: profile?.avatar_url },
                  otherUser.id,
                  'video'
                );
                navigation.navigate('VideoCall', {
                  otherUser,
                  mode: 'video',
                  channelName: channelName || buildPeerCallChannelName(user.id, otherUser.id),
                  signalingComplete: true,
                });
              }}
            >
              <LinearGradient colors={['#00CCFF', '#FF3399']} style={styles.callBtnGradient}>
                <Ionicons name="videocam" size={18} color="#fff" />
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </BlurView>

        <FlatList
          data={reversedMessages}
          keyExtractor={item => item.id}
          renderItem={renderMessage}
          inverted
          contentContainerStyle={styles.messageList}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={() => isOtherUserTyping ? (
            <Animated.View style={[styles.typingWave, { opacity: typingPulse }]}>
              <LinearGradient colors={['#00CCFF', '#FF3399']} style={styles.typingDot} />
              <LinearGradient colors={['#00CCFF', '#FF3399']} style={[styles.typingDot, { marginHorizontal: 4 }]} />
              <LinearGradient colors={['#00CCFF', '#FF3399']} style={styles.typingDot} />
            </Animated.View>
          ) : null}
        />

        {/* Input Console */}
        <BlurView intensity={45} tint="dark" style={[styles.inputArea, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          {replyTo && (
            <View style={styles.replyPreview}>
              <View style={styles.replyBar} />
              <View style={styles.replyInfo}>
                <Text style={styles.replyTitle}>{i18n.t('replying_to_node')}</Text>
                <Text style={styles.replyText} numberOfLines={1}>{replyTo.content}</Text>
              </View>
              <TouchableOpacity onPress={() => setReplyTo(null)}>
                <Ionicons name="close-circle" size={20} color="rgba(255,255,255,0.4)" />
              </TouchableOpacity>
            </View>
          )}

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.suggestionsRow} contentContainerStyle={styles.suggestionsContent}>
            {suggestions.map((s, i) => (
              <TouchableOpacity key={i} style={styles.suggestionBtn} onPress={() => handleSend(s)}>
                <BlurView intensity={20} tint="light" style={styles.suggestionBlur}>
                  <Text style={styles.suggestionText}>{s}</Text>
                </BlurView>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.inputRow}>
            <TouchableOpacity style={styles.attachBtn} onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}>
              <Ionicons name="mic-outline" size={26} color="#00CCFF" />
            </TouchableOpacity>
            
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                placeholder="Synchronize vibe..."
                placeholderTextColor="rgba(255,255,255,0.3)"
                value={inputText}
                onChangeText={(t) => { setInputText(t); setTypingState(user.id, otherUser.id, t.length > 0); }}
                multiline
                maxHeight={100}
              />
            </View>

            <TouchableOpacity onPress={() => handleSend()} style={styles.sendBtn}>
              <LinearGradient colors={inputText.trim().length > 0 ? ['#FF3399', '#7B2FFF'] : ['#333', '#444']} style={styles.sendGradient}>
                <Ionicons name="arrow-up" size={20} color="#fff" />
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </BlurView>
      </KeyboardAvoidingView>

      <Modal visible={showMediaPortal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <BlurView intensity={95} tint="dark" style={styles.mediaPortal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{i18n.t('shared_dimensions')}</Text>
              <TouchableOpacity onPress={() => setShowMediaPortal(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            <View style={styles.mediaGrid}>
              <View style={styles.emptyMedia}>
                <Ionicons name="planet-outline" size={40} color="rgba(255,255,255,0.2)" />
                <Text style={styles.emptyMediaText}>{i18n.t('no_shared_frequencies_yet')}</Text>
              </View>
            </View>
          </BlurView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: '#000' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 15,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  backBtn: { padding: 5 },
  headerCore: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 10,
  },
  headerAvatarAura: {
    width: 44,
    height: 44,
    borderRadius: 22,
    padding: 2,
  },
  headerAvatar: {
    flex: 1,
    borderRadius: 20,
    backgroundColor: '#222',
  },
  headerInfo: { marginLeft: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  headerName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#34C759',
    marginLeft: 8,
    shadowColor: '#34C759',
    shadowRadius: 5,
    shadowOpacity: 0.8,
  },
  headerStatus: {
    color: '#00CCFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 2,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerIconBtn: { padding: 4 },
  callBtnSmall: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  callBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: 'hidden',
  },
  callBtnGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  messageList: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 20,
  },
  messageRow: {
    flexDirection: 'row',
    marginBottom: 10,
    alignItems: 'flex-end',
  },
  myMessageRow: { justifyContent: 'flex-end' },
  theirMessageRow: { justifyContent: 'flex-start' },
  avatarSpace: {
    width: 32,
    marginRight: 8,
    justifyContent: 'flex-end',
  },
  smallAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#222',
  },
  bubbleWrapper: { maxWidth: '80%', position: 'relative' },
  mediaContainer: {
    width: 200,
    height: 150,
    borderRadius: 15,
    overflow: 'hidden',
    marginBottom: 5,
  },
  mediaContent: { flex: 1 },
  bubble: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 22,
    overflow: 'hidden',
  },
  myBubble: {
    borderBottomRightRadius: 4,
  },
  theirBubble: {
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  messageText: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500',
  },
  myMessageText: { color: '#fff' },
  theirMessageText: { color: '#fff' },
  bubbleFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  timeRow: { flexDirection: 'row', alignItems: 'center' },
  myTimeText: {
    fontSize: 9,
    color: 'rgba(255,255,255,0.5)',
    fontWeight: '700',
  },
  theirTimeText: {
    fontSize: 9,
    color: 'rgba(255,255,255,0.3)',
    fontWeight: '700',
  },
  reactionMini: {
    fontSize: 10,
    marginRight: 4,
  },
  reactionHub: {
    position: 'absolute',
    top: -40,
    right: 0,
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    zIndex: 100,
  },
  reactionEmoji: {
    fontSize: 20,
    marginHorizontal: 5,
  },
  typingWave: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 40,
    marginBottom: 10,
  },
  typingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  inputArea: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  replyPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  replyBar: {
    width: 3,
    height: '100%',
    backgroundColor: '#00CCFF',
    borderRadius: 1.5,
  },
  replyInfo: { flex: 1, marginLeft: 15 },
  replyTitle: { color: '#00CCFF', fontSize: 10, fontWeight: '900' },
  replyText: { color: 'rgba(255,255,255,0.5)', fontSize: 12 },
  suggestionsRow: {
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  suggestionsContent: { paddingRight: 20 },
  suggestionBtn: {
    marginHorizontal: 5,
    borderRadius: 15,
    overflow: 'hidden',
  },
  suggestionBlur: {
    paddingHorizontal: 15,
    paddingVertical: 8,
  },
  suggestionText: {
    color: '#00CCFF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
  },
  attachBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputWrapper: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 22,
    marginHorizontal: 10,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    minHeight: 44,
    justifyContent: 'center',
  },
  input: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    paddingVertical: 8,
  },
  sendBtn: {
    width: 40,
    height: 40,
  },
  sendGradient: {
    flex: 1,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  mediaPortal: {
    height: height * 0.6,
    borderRadius: 30,
    padding: 25,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
  },
  mediaGrid: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyMedia: { alignItems: 'center' },
  emptyMediaText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 10,
    fontWeight: '900',
    marginTop: 15,
  },
  storyOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  storyLabel: {
    color: '#00CCFF',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 10,
  },
});

export default ChatThreadScreen;
