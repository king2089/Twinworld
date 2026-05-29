import i18n from '../i18n';
import { formatSmartTime } from '../utils/timeFormatter';
import React, { useState, useEffect, useRef, useMemo } from 'react';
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
  ScrollView,
  Alert,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useAudioPlayer } from 'expo-audio';
import { useChatStore } from '../store/useChatStore';
import { useAuthStore } from '../store/useAuthStore';
import { useBlockStore } from '../store/useBlockStore';
import { isPeerBlocked } from '../utils/blockUserHelpers';
import { isCallSignalContent, parseCallSignal } from '../utils/callChannel';
import { useCallStore } from '../store/useCallStore';
import { startPeerCall } from '../utils/peerCallFlow';
import CallSignalBubble from '../components/chat/CallSignalBubble';
import VerifiedUsernameRow from '../components/verified/VerifiedUsernameRow';
import ChatThreadProfileCard from '../components/communications/ChatThreadProfileCard';
import TwinWorldWordmark from '../components/communications/TwinWorldWordmark';
import SafeAvatar from '../components/SafeAvatar';
import { COMMS_V2 } from '../config/communicationsUiV2';
import { useTheme } from '../hooks/useTheme';
import { twinAIService } from '../services/twinAIService';
import { supabase } from '../utils/supabase';
import ChatAttachSheet from '../components/chat/ChatAttachSheet';
import ChatMessageMedia from '../components/chat/ChatMessageMedia';
import ChatMessageText, { ChatReactionChip } from '../components/chat/ChatMessageText';
import TwinEmojiPicker from '../components/chat/TwinEmojiPicker';
import ChatComposerInput from '../components/chat/ChatComposerInput';
import TwinQuickReactionBar from '../components/twinEmoji/TwinQuickReactionBar';
import {
  pickChatMediaAsset,
  uploadChatMediaAsset,
  chatMediaPreviewLabel,
  waitForPickerHostReady,
} from '../services/chatMediaService';
import { watchDmMediaWithTwinAI } from '../services/chatMediaWatchService';
import { dmMediaShieldState } from '../utils/chatMessageMetadata';

const { width, height } = Dimensions.get('window');

function ComposerAction({ icon, label, color, onPress }) {
  return (
    <TouchableOpacity style={composerStyles.item} onPress={onPress} activeOpacity={0.75}>
      <Ionicons name={icon} size={20} color={color} />
      <Text style={[composerStyles.label, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const composerStyles = StyleSheet.create({
  item: { flex: 1, alignItems: 'center', gap: 4 },
  label: { fontSize: 11, fontWeight: '600' },
});

const ChatThreadScreen = ({ route, navigation }) => {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { otherUser } = route.params;
  const { user, profile } = useAuthStore();
  const blockedUserIds = useBlockStore((s) => s.blockedUserIds);
  const blockedByUserIds = useBlockStore((s) => s.blockedByUserIds);
  const { 
    messages, 
    fetchMessages, 
    sendMessage, 
    subscribeToMessages, 
    setTypingState,
    typingStates,
    presence,
    clearActiveThread,
    addReaction,
    deleteMessage,
  } = useChatStore();
  
  const [peerProfile, setPeerProfile] = useState(null);
  const [inputText, setInputText] = useState('');
  const isOtherUserTyping = !!typingStates[otherUser?.id];
  const [showAttachSheet, setShowAttachSheet] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaViewer, setMediaViewer] = useState(null);
  const [suggestions, setSuggestions] = useState(['Syncing...', 'Establishing link...', '🧬']);
  const [activeReactionId, setActiveReactionId] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [callStarting, setCallStarting] = useState(false);

  const threadBlocked = isPeerBlocked(
    otherUser?.id,
    blockedUserIds,
    blockedByUserIds
  );
  
  const flatListRef = useRef(null);
  const typingPulse = useRef(new Animated.Value(0.4)).current;
  const sendPlayer = useAudioPlayer();
  const receivePlayer = useAudioPlayer();

  useEffect(() => {
    loadSounds();
    if (!otherUser?.id || otherUser.isAI || otherUser.isSupport) {
      setPeerProfile(null);
      return;
    }
    supabase
      .from('profiles')
      .select('id, username, avatar_url, bio, twin_world_verified')
      .eq('id', otherUser.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setPeerProfile(data);
      });
  }, [otherUser?.id, otherUser?.isAI, otherUser?.isSupport]);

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

  const insertEmoji = (token) => {
    setInputText((prev) => `${prev}${token}`);
    setTypingState(user.id, otherUser.id, true);
  };

  const toggleEmojiPicker = () => {
    Haptics.selectionAsync();
    if (showEmojiPicker) {
      setShowEmojiPicker(false);
      return;
    }
    setShowAttachSheet(false);
    Keyboard.dismiss();
    setShowEmojiPicker(true);
  };

  const sendChatMedia = async (pickMode) => {
    if (threadBlocked || !user?.id || !otherUser?.id || otherUser.isAI) {
      Alert.alert('Unavailable', "You can't send media in this thread.");
      return;
    }
    if (mediaUploading) return;

    setShowAttachSheet(false);
    setMediaUploading(true);
    try {
      await waitForPickerHostReady();
      const asset = await pickChatMediaAsset(pickMode, { deferLaunch: false });
      if (!asset) {
        return;
      }
      const { publicUrl, mediaType, storagePath } = await uploadChatMediaAsset(
        asset,
        user.id,
        otherUser.id
      );

      const watch = await watchDmMediaWithTwinAI(asset, mediaType, publicUrl, storagePath);
      const label = chatMediaPreviewLabel(mediaType);
      await sendMessage(user.id, otherUser.id, label, publicUrl, mediaType, {
        dm_media: true,
        nsfw_allowed: true,
        is_nsfw: !!watch.is_nsfw,
        nsfw_score: watch.nsfw_score ?? 0,
        nsfw_reason: watch.reason,
        nsfw_scanned: watch.skipped !== true,
        scanned_by: watch.scanned_by || (watch.skipped ? null : 'twin_ai'),
        scan_pending: false,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      const msg = err?.message || 'Upload failed. Try again.';
      const hint =
        msg.includes('Service Unavailable') || msg.includes('503')
          ? '\n\nIf this keeps happening, deploy dm-media-watch: supabase functions deploy dm-media-watch'
          : '';
      Alert.alert('Could not send', msg + hint);
    } finally {
      setMediaUploading(false);
    }
  };

  const handleStartCall = async (callType) => {
    if (callStarting || threadBlocked) return;
    if (!otherUser?.id) {
      Alert.alert(
        'Cannot call',
        'This thread is missing peer info. Go back to Chats and open the conversation again.'
      );
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setCallStarting(true);
    try {
      await startPeerCall(navigation, otherUser, callType);
    } catch (e) {
      console.warn('[Call] start failed:', e.message);
      Alert.alert('Call Error', e.message);
    } finally {
      setCallStarting(false);
    }
  };

  const handleChatOptions = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const options = [
      { text: 'View Profile', onPress: () => {
        if (otherUser?.id && !otherUser?.isAI) {
          navigation.navigate('UserProfile', {
            userId: otherUser.id,
            username: peerProfile?.username || otherUser.username || otherUser.user,
          });
        }
      }},
      { text: 'Report User', onPress: handleReportUser },
      { text: 'Block User', style: 'destructive', onPress: () => {
        Alert.alert(
          'Block Node?',
          'This will disable messaging and calls with this user.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Block', style: 'destructive', onPress: async () => {
                if (user?.id && otherUser?.id) {
                  await useBlockStore.getState().blockUser(user.id, otherUser.id);
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                }
              }
            }
          ]
        );
      }},
      { text: 'Cancel', style: 'cancel' }
    ];
    Alert.alert('Chat Options', undefined, options);
  };

  const handleReportUser = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      'Report User',
      'Are you sure you want to report this node to moderation?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Report', style: 'destructive', onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Alert.alert('Reported', 'The moderation team will review this node.');
        }}
      ]
    );
  };

  const threadMessages = useMemo(() => {
    const seen = new Set();
    return messages.filter((m) => {
      if (!m?.id || seen.has(m.id)) return false;
      seen.add(m.id);
      return true;
    });
  }, [messages]);

  const reversedMessages = useMemo(
    () => [...threadMessages].reverse(),
    [threadMessages]
  );

  const confirmDeleteMessage = (item) => {
    if (!item?.id || item.sender_id !== user?.id || item.is_revoked) return;
    Alert.alert('Delete message?', 'This removes the message for everyone in this chat.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          deleteMessage(item.id);
        },
      },
    ]);
  };

  const showMessageActions = (item) => {
    if (item.sender_id !== user?.id || item.is_revoked) {
      setActiveReactionId(item.id);
      return;
    }
    const { shouldShield } = dmMediaShieldState(item.metadata);
    const hasMedia = !!item.media_url && !item.is_revoked;
    if (!hasMedia) {
      confirmDeleteMessage(item);
      return;
    }
    const buttons = [{ text: 'Cancel', style: 'cancel' }];
    if (shouldShield && item.metadata?.is_nsfw) {
      buttons.unshift({
        text: 'View media',
        onPress: () =>
          setMediaViewer({
            uri: item.media_url,
            type: item.media_type,
            isNsfw: false,
          }),
      });
    } else if (hasMedia) {
      buttons.unshift({
        text: 'Open',
        onPress: () =>
          setMediaViewer({
            uri: item.media_url,
            type: item.media_type,
            isNsfw: !!item.metadata?.is_nsfw,
          }),
      });
    }
    buttons.unshift({
      text: 'Delete',
      style: 'destructive',
      onPress: () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        deleteMessage(item.id);
      },
    });
    Alert.alert('Message', undefined, buttons);
  };

  const renderMessage = ({ item, index }) => {
    const isMe = item.sender_id === user.id;
    const showAvatar =
      !isMe &&
      (index === 0 || reversedMessages[index - 1]?.sender_id !== item.sender_id);

    if (isCallSignalContent(item.content)) {
      const signal = parseCallSignal(item.content);
      return (
        <CallSignalBubble
          content={item.content}
          isFromMe={isMe}
          onIncomingRingingPress={
            !isMe && signal?.action === 'INIT' && user?.id
              ? () => useCallStore.getState().ringFromCallSignalMessage(user.id, item)
              : undefined
          }
        />
      );
    }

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
            if (isMe && !item.is_revoked) {
              showMessageActions(item);
            } else {
              setActiveReactionId(item.id);
            }
          }}
          style={styles.bubbleWrapper}
        >
          {isMe ? (
            <LinearGradient
              colors={COMMS_V2.bubbleOut}
              start={{ x: 1, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={[styles.bubble, styles.myBubble, item.media_url && styles.mediaBubble]}
            >
              {item.media_url && !item.is_revoked && (() => {
                const shield = dmMediaShieldState(item.metadata);
                return (
                <ChatMessageMedia
                  mediaUrl={item.media_url}
                  mediaType={item.media_type}
                  isNsfw={shield.isNsfw}
                  scanPending={shield.scanPending}
                  onLongPress={() => showMessageActions(item)}
                  onPress={() => {
                    if (shield.shouldShield) return;
                    setMediaViewer({
                      uri: item.media_url,
                      type: item.media_type,
                      isNsfw: shield.isNsfw,
                    });
                  }}
                />
                );
              })()}
              {!!item.content &&
                !item.is_revoked &&
                item.content !== '📷 Photo' &&
                item.content !== '🎬 Video' && (
                  <ChatMessageText style={[styles.messageText, styles.myMessageText]}>
                    {item.content}
                  </ChatMessageText>
                )}
              {item.reactions?.length > 0 && (
                <View style={styles.reactionStack}>
                  {item.reactions.map((r, i) => (
                    <ChatReactionChip key={i} value={r} style={styles.reactionChip} />
                  ))}
                </View>
              )}
            </LinearGradient>
          ) : (
            <View style={[styles.bubble, styles.theirBubble, item.media_url && styles.mediaBubble]}>
              {item.media_url && !item.is_revoked && (() => {
                const shield = dmMediaShieldState(item.metadata);
                return (
                <ChatMessageMedia
                  mediaUrl={item.media_url}
                  mediaType={item.media_type}
                  isNsfw={shield.isNsfw}
                  scanPending={shield.scanPending}
                  onPress={() => {
                    if (shield.shouldShield) return;
                    setMediaViewer({
                      uri: item.media_url,
                      type: item.media_type,
                      isNsfw: shield.isNsfw,
                    });
                  }}
                />
                );
              })()}
              {!!item.content &&
                !item.is_revoked &&
                item.content !== '📷 Photo' &&
                item.content !== '🎬 Video' && (
                  <ChatMessageText style={[styles.messageText, styles.theirMessageText]}>
                    {item.content}
                  </ChatMessageText>
                )}
              {item.reactions?.length > 0 && (
                <View style={styles.reactionStack}>
                  {item.reactions.map((r, i) => (
                    <ChatReactionChip key={i} value={r} style={styles.reactionChip} />
                  ))}
                </View>
              )}
            </View>
          )}
          
          {activeReactionId === item.id && (
            <View style={styles.reactionHub}>
              <TwinQuickReactionBar
                onPick={(emoji) => {
                  addReaction(item.id, emoji);
                  setActiveReactionId(null);
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                }}
              />
            </View>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  const peerOnline = !!presence[otherUser?.id];
  const lastMyMessage = threadMessages.filter((m) => m.sender_id === user?.id).slice(-1)[0];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color={COMMS_V2.pink} />
          </TouchableOpacity>
          <TwinWorldWordmark size="md" />
          <View style={styles.headerActions}>
            {!threadBlocked && otherUser?.id && !otherUser?.isAI && (
              <>
                <TouchableOpacity
                  style={styles.headerCallBtn}
                  onPress={() => handleStartCall('audio')}
                  disabled={callStarting}
                  accessibilityLabel="Voice call"
                >
                  {callStarting ? (
                    <ActivityIndicator size="small" color={COMMS_V2.textSecondary} />
                  ) : (
                    <Ionicons name="call" size={20} color={COMMS_V2.textPrimary} />
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.headerVideoBtn}
                  onPress={() => handleStartCall('video')}
                  disabled={callStarting}
                  accessibilityLabel="Video call"
                >
                  <LinearGradient colors={COMMS_V2.gradient} style={styles.headerVideoGradient}>
                    {callStarting ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Ionicons name="videocam" size={20} color="#fff" />
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </>
            )}
            <TouchableOpacity style={styles.headerIconBtn} onPress={handleReportUser}>
              <Ionicons name="flag-outline" size={22} color={COMMS_V2.pink} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerIconBtn} onPress={handleChatOptions}>
              <Ionicons name="ellipsis-horizontal" size={22} color={COMMS_V2.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        <FlatList
          data={reversedMessages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          inverted
          removeClippedSubviews={false}
          windowSize={12}
          contentContainerStyle={styles.messageList}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={() => (
            <ChatThreadProfileCard
              otherUser={otherUser}
              peerProfile={peerProfile}
              isOnline={peerOnline}
              onViewProfile={
                otherUser?.id && !otherUser?.isAI
                  ? () =>
                      navigation.navigate('UserProfile', {
                        userId: otherUser.id,
                        username: peerProfile?.username || otherUser.username || otherUser.user,
                      })
                  : undefined
              }
            />
          )}
          ListHeaderComponent={() => (
            <>
              {isOtherUserTyping && (
                <Animated.View style={[styles.typingWave, { opacity: typingPulse }]}>
                  <Text style={styles.typingLabel}>Typing…</Text>
                </Animated.View>
              )}
              {lastMyMessage?.is_read && (
                <View style={styles.seenRow}>
                  <Ionicons name="checkmark" size={14} color={COMMS_V2.pink} />
                  <Text style={styles.seenText}>Seen</Text>
                </View>
              )}
            </>
          )}
        />

        {threadBlocked && (
          <View style={styles.blockedBanner}>
            <Ionicons name="ban" size={18} color="#FF453A" />
            <Text style={styles.blockedBannerText}>
              Messaging and calls are disabled for this node.
            </Text>
          </View>
        )}

        <View style={[styles.inputArea, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {replyTo && (
            <View style={styles.replyPreview}>
              <View style={styles.replyBar} />
              <View style={styles.replyInfo}>
                <Text style={styles.replyTitle}>{i18n.t('replying_to_node')}</Text>
                <Text style={styles.replyText} numberOfLines={1}>{replyTo.content}</Text>
              </View>
              <TouchableOpacity onPress={() => setReplyTo(null)}>
                <Ionicons name="close-circle" size={20} color={COMMS_V2.textMuted} />
              </TouchableOpacity>
            </View>
          )}

          {!threadBlocked && (
            <View style={styles.inputRow}>
              <TouchableOpacity
                style={styles.micBtn}
                onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
              >
                <LinearGradient colors={COMMS_V2.gradient} style={styles.micGradient}>
                  <Ionicons name="pulse" size={22} color="#fff" />
                </LinearGradient>
              </TouchableOpacity>

              <View style={styles.inputWrapper}>
                <ChatComposerInput
                  style={styles.input}
                  value={inputText}
                  onChangeText={(t) => {
                    setInputText(t);
                    setTypingState(user.id, otherUser.id, t.length > 0);
                  }}
                  onFocus={() => setShowEmojiPicker(false)}
                  placeholder="Message..."
                  placeholderTextColor={COMMS_V2.textMuted}
                  maxHeight={100}
                />
                <TouchableOpacity style={styles.emojiBtn} onPress={toggleEmojiPicker}>
                  <Ionicons
                    name={showEmojiPicker ? 'happy' : 'happy-outline'}
                    size={22}
                    color={showEmojiPicker ? COMMS_V2.pink : COMMS_V2.textMuted}
                  />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                onPress={() => (inputText.trim() ? handleSend() : setShowAttachSheet(true))}
                style={styles.plusBtn}
                disabled={mediaUploading}
              >
                <LinearGradient colors={COMMS_V2.gradient} style={styles.plusGradient}>
                  {mediaUploading ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Ionicons name={inputText.trim() ? 'arrow-up' : 'add'} size={22} color="#fff" />
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>
          )}

          {!threadBlocked && (
            <View style={styles.composerActions}>
              <ComposerAction
                icon="image"
                label="Photos"
                color={COMMS_V2.pink}
                onPress={() => sendChatMedia('photo')}
              />
              <ComposerAction
                icon="videocam"
                label="Videos"
                color={COMMS_V2.purple}
                onPress={() => sendChatMedia('video')}
              />
              <ComposerAction
                icon="add-circle"
                label="More"
                color={COMMS_V2.blue}
                onPress={() => setShowAttachSheet(true)}
              />
            </View>
          )}

          <TwinEmojiPicker
            visible={showEmojiPicker && !threadBlocked}
            onSelect={insertEmoji}
            onClose={() => setShowEmojiPicker(false)}
          />
        </View>
      </KeyboardAvoidingView>

      <ChatAttachSheet
        visible={showAttachSheet}
        onClose={() => !mediaUploading && setShowAttachSheet(false)}
        uploading={mediaUploading}
        onPickPhoto={() => sendChatMedia('photo')}
        onPickVideo={() => sendChatMedia('video')}
        onTakePhoto={() => sendChatMedia('camera')}
        onTakeVideo={() => sendChatMedia('camera_video')}
      />

      <Modal visible={!!mediaViewer?.uri} transparent animationType="fade">
        <View style={styles.viewerOverlay}>
          <TouchableOpacity style={styles.viewerClose} onPress={() => setMediaViewer(null)}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
          {mediaViewer?.uri && mediaViewer.type === 'video' ? (
            <ChatMessageMedia
              mediaUrl={mediaViewer.uri}
              mediaType="video"
              allowInlineVideo
              isNsfw={false}
            />
          ) : mediaViewer?.uri ? (
            <Image
              source={{ uri: mediaViewer.uri }}
              style={styles.viewerImage}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: COMMS_V2.bg, position: 'relative' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    paddingHorizontal: 12,
  },
  backBtn: { width: 44, height: 44, justifyContent: 'center' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerIconBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerCallBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COMMS_V2.bgInput,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COMMS_V2.glassBorder,
  },
  headerVideoBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
  },
  headerVideoGradient: {
    flex: 1,
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  seenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginBottom: 8,
    paddingRight: 4,
  },
  seenText: { color: COMMS_V2.textMuted, fontSize: 12, fontWeight: '500' },
  typingLabel: { color: COMMS_V2.pink, fontSize: 13, fontStyle: 'italic', marginBottom: 8 },
  blockedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(40,10,10,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255,69,58,0.35)',
  },
  blockedBannerText: {
    flex: 1,
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    fontWeight: '700',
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
    ...Platform.select({
      android: {},
      default: { overflow: 'hidden' },
    }),
  },
  mediaBubble: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  viewerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
  },
  viewerClose: {
    position: 'absolute',
    top: 56,
    right: 20,
    zIndex: 10,
    padding: 8,
  },
  viewerImage: {
    width: '100%',
    height: '80%',
  },
  myBubble: {
    borderBottomRightRadius: 4,
  },
  theirBubble: {
    borderBottomLeftRadius: 4,
    backgroundColor: COMMS_V2.bubbleIn,
  },
  reactionStack: {
    flexDirection: 'row',
    position: 'absolute',
    bottom: -10,
    right: 8,
    gap: 2,
  },
  reactionChip: {
    fontSize: 14,
    backgroundColor: COMMS_V2.bgElevated,
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
    overflow: 'hidden',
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
    top: -48,
    right: 0,
    maxWidth: '92%',
    borderRadius: 20,
    zIndex: 100,
    backgroundColor: COMMS_V2.bgElevated,
    borderWidth: 1,
    borderColor: COMMS_V2.glassBorder,
    overflow: 'hidden',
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
    paddingTop: 8,
    paddingHorizontal: 12,
    backgroundColor: COMMS_V2.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COMMS_V2.glassBorder,
  },
  micBtn: { marginRight: 8 },
  micGradient: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusBtn: { marginLeft: 8 },
  plusGradient: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiBtn: { padding: 4 },
  composerActions: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COMMS_V2.glassBorder,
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
    alignItems: 'flex-end',
  },
  inputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COMMS_V2.bgInput,
    borderRadius: COMMS_V2.radiusPill,
    paddingHorizontal: 14,
    minHeight: 44,
  },
  input: {
    flex: 1,
    color: COMMS_V2.textPrimary,
    fontSize: 15,
    fontWeight: '500',
    paddingVertical: 10,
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
