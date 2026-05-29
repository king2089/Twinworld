import i18n from '../i18n';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Platform,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Animated,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { formatNumber } from '../data/mockData';
import { NeuralBlur } from './NeuralBlur';
import { useTheme } from '../hooks/useTheme';
import LiveReactionLane from './liveRoom/LiveReactionLane';

const { width, height } = Dimensions.get('window');

function pad(n) {
  return n.toString().padStart(2, '0');
}

function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${pad(m)}:${pad(s)}`;
}

/**
 * LiveHUD — Prismatic Social Overlay
 * 
 * A high-fidelity HUD for live broadcasts integrating:
 * - Real-time duration & viewer count
 * - Inverted chat feed
 * - Floating emoji reaction rail
 * - Prismatic glassmorphism using NeuralBlur
 */
export function LiveHUD({
  viewerCount,
  connected,
  elapsedSeconds,
  comments = [],
  reactions = [],
  sessionLikes = 0,
  onReaction,
  onComment,
  onClose,
  onFlipCamera,
}) {
  const { vibe } = useTheme();
  const likeScale = useRef(new Animated.Value(1)).current;
  
  const [showChatModal, setShowChatModal] = useState(false);
  const [chatInput, setChatInput] = useState('');

  const likeAnchor = useMemo(
    () => ({ left: width - 68, bottom: Platform.OS === 'ios' ? 200 : 180 }),
    [],
  );

  const handleLike = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Animated.sequence([
      Animated.spring(likeScale, { toValue: 1.4, friction: 4, useNativeDriver: true }),
      Animated.spring(likeScale, { toValue: 1, friction: 5, useNativeDriver: true }),
    ]).start();
    onReaction?.('❤️');
  };
  
  // Tick used to force re-render for timer sync if elapsedSeconds is stale
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const time = useMemo(() => formatDuration(elapsedSeconds), [elapsedSeconds, tick]);

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      {/* ─── TOP STATUS BAR ─── */}
      <View style={styles.topRow}>
        <View style={styles.topLeft}>
          <NeuralBlur intensity={40} tint="dark" style={styles.badge}>
            <View style={[styles.dot, { 
              backgroundColor: connected ? '#FF2D55' : 'rgba(255,255,255,0.4)',
              shadowColor: '#FF2D55',
              shadowOpacity: connected ? 0.8 : 0,
              shadowRadius: 4
            }]} />
            <Text style={styles.liveText}>{connected ? 'LIVE' : 'SYNCING'}</Text>
            <View style={styles.sep} />
            <Text style={styles.time}>{time}</Text>
            <View style={styles.sep} />
            <Ionicons name="eye" size={14} color="#fff" style={{ opacity: 0.8 }} />
            <Text style={styles.count}>{formatNumber(viewerCount)}</Text>
          </NeuralBlur>
        </View>

        <TouchableOpacity style={styles.topRight} onPress={onClose} activeOpacity={0.8}>
          <NeuralBlur intensity={30} tint="dark" style={styles.endBadge}>
            <View style={styles.endDot} />
            <Text style={styles.endLabel}>{i18n.t('end_live')}</Text>
          </NeuralBlur>
        </TouchableOpacity>
      </View>

      {/* ─── REACTION RAIL ─── */}
      <View style={styles.rightRail}>
        <TouchableOpacity style={styles.reactBtnWrapper} onPress={handleLike} activeOpacity={0.85}>
          <Animated.View style={{ transform: [{ scale: likeScale }] }}>
            <NeuralBlur intensity={30} tint="dark" style={[styles.reactBtn, styles.likeBtn]}>
              <Ionicons name="heart" size={26} color="#FF2D55" />
            </NeuralBlur>
          </Animated.View>
        </TouchableOpacity>
        <Text style={styles.railLabel}>
          {sessionLikes > 0 ? formatNumber(sessionLikes) : 'Like'}
        </Text>

        <TouchableOpacity
          style={[styles.reactBtnWrapper, { marginTop: 4 }]}
          onPress={onFlipCamera}
          activeOpacity={0.7}
        >
          <NeuralBlur intensity={30} tint="dark" style={styles.reactBtn}>
            <Ionicons name="camera-reverse" size={22} color="#00CCFF" />
          </NeuralBlur>
        </TouchableOpacity>
      </View>

      {/* ─── BOTTOM CHAT BAR ─── */}
      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.chatInputFake} onPress={() => setShowChatModal(true)} activeOpacity={0.8}>
          <Text style={styles.chatInputFakeText}>{i18n.t('live_chat_ph', { defaultValue: 'Say something...' })}</Text>
        </TouchableOpacity>
      </View>

      {/* ─── CHAT FEED ─── */}
      <View style={styles.commentsBox}>
        <FlashList
          data={comments}
          estimatedItemSize={40}
          keyExtractor={(i) => i.id}
          inverted
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.commentList}
          renderItem={({ item }) => (
            <View style={styles.commentItem}>
               <NeuralBlur intensity={15} tint="dark" style={styles.commentBlur}>
                <Text style={styles.commentText}>
                  <Text style={[styles.commentUser, { color: vibe.primary }]}>{item.username} </Text>
                  {item.text}
                </Text>
              </NeuralBlur>
            </View>
          )}
        />
      </View>

      {/* ─── NEURAL FX LAYER (Floating Reactions) ─── */}
      <View style={styles.fxLayer} pointerEvents="none">
        <LiveReactionLane reactions={reactions} likeAnchor={likeAnchor} />
      </View>

      {/* ─── MODALS ─── */}
      <Modal visible={showChatModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalContainer}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setShowChatModal(false)} />
          <View style={styles.chatInputWrap}>
            <TextInput
              style={styles.chatInputBox}
              placeholder={i18n.t('live_chat_ph', { defaultValue: 'Say something...' })}
              placeholderTextColor="rgba(255,255,255,0.4)"
              value={chatInput}
              onChangeText={setChatInput}
              onSubmitEditing={() => {
                if (chatInput.trim() && onComment) {
                  onComment(chatInput);
                  setChatInput('');
                  setShowChatModal(false);
                }
              }}
              autoFocus
            />
            <TouchableOpacity 
              style={[styles.sendBtn, !chatInput.trim() && { opacity: 0.5 }]} 
              onPress={() => {
                if (chatInput.trim() && onComment) {
                  onComment(chatInput);
                  setChatInput('');
                  setShowChatModal(false);
                }
              }}
              disabled={!chatInput.trim()}
            >
              <Ionicons name="send" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { 
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    paddingHorizontal: 15, 
    paddingVertical: 10 
  },
  topRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginTop: Platform.select({ ios: 60, default: 40 }),
    width: '100%'
  },
  topLeft: { flexDirection: 'row' },
  topRight: { flexDirection: 'row' },
  badge: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: 12, 
    paddingVertical: 8, 
    borderRadius: 20, 
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  aiBadge: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: 10, 
    paddingVertical: 6, 
    borderRadius: 20, 
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  aiLabel: { color: '#fff', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  liveText: { 
    color: '#fff', 
    fontSize: 10, 
    fontWeight: '900',
    letterSpacing: 1,
  },
  sep: { 
    width: 1,
    height: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  time: { 
    color: '#fff', 
    fontSize: 12, 
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'Courier', default: 'monospace' }),
  },
  count: { 
    color: '#fff', 
    fontSize: 12, 
    fontWeight: '700',
  },

  rightRail: { 
    position: 'absolute', 
    right: 16, 
    bottom: 180, 
    gap: 12,
  },
  reactBtnWrapper: {
    borderRadius: 25,
    overflow: 'hidden',
  },
  reactBtn: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  likeBtn: {
    borderColor: 'rgba(255,45,85,0.45)',
    backgroundColor: 'rgba(255,45,85,0.12)',
  },
  railLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 10,
    letterSpacing: 0.5,
  },
  emojiText: {
    fontSize: 22,
  },

  commentsBox: {
    position: 'absolute',
    left: 16,
    right: 80,
    bottom: 120,
    maxHeight: 240,
  },
  commentList: {
    paddingBottom: 10,
  },
  commentItem: {
    marginBottom: 6,
    alignSelf: 'flex-start',
    borderRadius: 12,
    overflow: 'hidden',
  },
  commentBlur: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  commentText: { 
    color: '#fff', 
    fontSize: 13,
    lineHeight: 18,
  },
  commentUser: { 
    fontWeight: '900',
  },

  fxLayer: { 
    ...StyleSheet.absoluteFillObject,
  },
  fx: { 
    position: 'absolute', 
    fontSize: 28,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  endBadge: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: 12, 
    paddingVertical: 8, 
    borderRadius: 20, 
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 45, 85, 0.4)',
    backgroundColor: 'rgba(255, 45, 85, 0.1)',
  },
  endLabel: { color: '#FF2D55', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  endDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FF2D55' },

  bottomBar: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    zIndex: 10,
  },
  chatInputFake: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    width: '60%',
  },
  chatInputFakeText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    fontWeight: '600',
  },

  modalContainer: { flex: 1, justifyContent: 'flex-end' },
  chatInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111',
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#333',
    paddingBottom: Platform.OS === 'ios' ? 30 : 12,
  },
  chatInputBox: {
    flex: 1,
    backgroundColor: '#222',
    color: '#fff',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
  },
  sendBtn: {
    marginLeft: 12,
    backgroundColor: '#FF2D55',
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
