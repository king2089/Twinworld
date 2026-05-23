import { formatSmartTime } from '../utils/timeFormatter';
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Image, 
  TouchableOpacity, 
  Animated, 
  Dimensions, 
  TextInput, 
  StatusBar,
  ScrollView,
  Platform,
  Modal,
  ActivityIndicator,
  Easing,
  useWindowDimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { LinearGradient } from 'expo-linear-gradient';

// v3.0.0 Neural Architecture Manifest
import { NeuralBlur } from '../components/NeuralBlur';
import SafeAvatar from '../components/SafeAvatar';
import { useChatStore } from '../store/useChatStore';
import { useNotificationStore } from '../store/useNotificationStore';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../hooks/useTheme';
import { useNeuralStore } from '../store/useNeuralStore';
import { useHapticStore } from '../services/hapticService';
import { useQuantumSync } from '../updates/useQuantumSync';
import { renderingService } from '../services/renderingService';
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMainTabBarInset } from '../hooks/useMainTabBarInset';
import { useTabBarStore } from '../store/useTabBarStore';
import { useVideoStore } from '../store/useVideoStore';
import { useCallStore } from '../store/useCallStore';
import {
  buildPeerCallChannelName,
  getCallPreviewColor,
  getCallPreviewIcon,
} from '../utils/callChannel';
import { Spacing, Typography, BorderRadius } from '../utils/theme';

const InboxScreen = ({ navigation }) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const tabBarPad = useMainTabBarInset();
  const setHiddenByScroll = useTabBarStore((s) => s.setHiddenByScroll);
  const { user, profile } = useAuthStore();
  const { vibe, colors, isDark } = useTheme();
  const config = useNeuralStore(state => state.config);
  const triggerHaptic = useHapticStore(state => state.trigger);
  
  // Quantum Sync Status for the Sentient Header
  const { isComplete, isManifestLoading } = useQuantumSync(profile);
  
  const { chats, fetchChats, typingStates, presence } = useChatStore();
  const { initiateCall } = useCallStore();
  const { notifications, fetchNotifications, subscribeToNotifications, markAllAsRead } = useNotificationStore();
  const { followingStories, fetchStories } = useVideoStore();
  
  const [activeTab, setActiveTab] = useState('messages');
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  
  const tabIndicatorAnim = useRef(new Animated.Value(0)).current;
  const syncPulseAnim = useRef(new Animated.Value(1)).current;
  const auraAnim = useRef(new Animated.Value(0)).current;
  const fabScaleAnim = useRef(new Animated.Value(1)).current;
  const fabPulseAnim = useRef(new Animated.Value(1)).current;

  // Dynamic Styles Manifest
  const dynamicStyles = useMemo(() => ({
    ambientGlow: { 
      position: 'absolute', 
      top: height * 0.2, 
      alignSelf: 'center', 
      width: width * 1.5, 
      height: width * 1.5, 
      borderRadius: width * 0.75, 
      backgroundColor: vibe.primary,
      opacity: 0.05,
      filter: Platform.OS === 'ios' ? 'blur(100px)' : undefined 
    },
    tabIndicator: { 
      position: 'absolute', 
      top: 4, 
      height: 36, 
      width: (width - 52) / 3, 
      borderRadius: 18, 
      borderWidth: 1,
      backgroundColor: vibe.primary + '22',
      borderColor: vibe.primary + '44',
      transform: [{
        translateX: tabIndicatorAnim.interpolate({
          inputRange: [0, 1, 2],
          outputRange: [4, 4 + (width - 44) / 3, 4 + (2 * (width - 44)) / 3],
        }),
      }],
    },
    modalContent: { 
      width: width * 0.9, 
      padding: 30, 
      borderRadius: 40, 
      overflow: 'hidden', 
      borderWidth: 1, 
      borderColor: 'rgba(255,255,255,0.1)' 
    }
  }), [width, height, vibe.primary]);

  // Synchronization Pulse Effect
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(syncPulseAnim, { toValue: 1.5, duration: 1500, useNativeDriver: true, easing: Easing.out(Easing.quad) }),
        Animated.timing(syncPulseAnim, { toValue: 1, duration: 1500, useNativeDriver: true, easing: Easing.in(Easing.quad) })
      ])
    ).start();

    Animated.loop(
      Animated.timing(auraAnim, { toValue: 1, duration: 4000, useNativeDriver: true, easing: Easing.linear })
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(fabPulseAnim, { toValue: 1.2, duration: 2000, useNativeDriver: true, easing: Easing.out(Easing.quad) }),
        Animated.timing(fabPulseAnim, { toValue: 1, duration: 2000, useNativeDriver: true, easing: Easing.in(Easing.quad) })
      ])
    ).start();
  }, []);

  useEffect(() => {
    if (user) {
      fetchChats(user.id);
      fetchNotifications(user.id);
      fetchStories();
      const notifSub = subscribeToNotifications(user.id);
      return () => {
        if (notifSub) notifSub.unsubscribe();
      };
    }
  }, [user]);

  const handleTabChange = (tab, index) => {
    if (tab === activeTab) return;
    triggerHaptic('selection');
    setActiveTab(tab);
    if (tab === 'activity' && user) markAllAsRead(user.id);
    Animated.spring(tabIndicatorAnim, { toValue: index, useNativeDriver: true, friction: 8, tension: 50 }).start();
  };

  const filteredChats = useMemo(() => {
    const aiNode = {
      id: 'twin-ai-node',
      user: 'TWIN AI',
      avatar: require('../../assets/twinai.webp'),
      lastMessage: 'Ready for neural synchronization...',
      time: 'ACTIVE',
      unread: false,
      isAI: true
    };
    
    const matches = chats.filter(chat => 
      !chat.isCall &&
      chat.user?.toLowerCase().includes(searchQuery.toLowerCase())
    );
    
    return [aiNode, ...matches];
  }, [chats, searchQuery]);

  const filteredCallChats = useMemo(() => {
    return chats.filter(chat =>
      chat.isCall &&
      chat.user?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [chats, searchQuery]);

  const startInboxCall = async (item, callType, e) => {
    e?.stopPropagation?.();
    if (!user?.id || item.isAI) return;
    triggerHaptic('impactMedium');
    const channelName = await initiateCall(
      { id: user.id, username: profile?.username, avatar_url: profile?.avatar_url },
      item.id,
      callType
    );
    navigation.navigate('VideoCall', {
      otherUser: item,
      mode: callType,
      channelName: channelName || buildPeerCallChannelName(user.id, item.id),
      signalingComplete: true,
    });
  };

  const renderHeader = () => (
    <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
      <View style={styles.headerTopRow}>
        <View style={styles.statusGroup}>
          <Animated.View style={[styles.statusPulse, { 
            backgroundColor: isComplete ? '#34C759' : vibe.primary,
            transform: [{ scale: syncPulseAnim }],
            opacity: syncPulseAnim.interpolate({ inputRange: [1, 1.5], outputRange: [0.6, 0] })
          }]} />
          <View style={[styles.statusDot, { backgroundColor: isComplete ? '#34C759' : vibe.primary }]} />
          <Text style={[styles.statusText, { color: colors.textSecondary }]}>
            {isManifestLoading ? 'SYNCING...' : isComplete ? 'NODE SECURE' : 'OPTIMIZING'}
          </Text>
        </View>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>SENTIENT HUB</Text>
        <TouchableOpacity style={styles.headerAction} onPress={() => triggerHaptic('impactHeavy')}>
          <Ionicons name="scan-outline" size={20} color={vibe.primary} />
        </TouchableOpacity>
      </View>
      
      <View style={styles.tabWrapper}>
        <NeuralBlur intensity={10} tint="dark" style={styles.tabContainer}>
          <Animated.View style={dynamicStyles.tabIndicator} />
          <TouchableOpacity style={styles.tab} onPress={() => handleTabChange('messages', 0)}>
            <Text style={[styles.tabText, activeTab === 'messages' && { color: colors.textPrimary }]}>CHAT</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.tab} onPress={() => handleTabChange('calls', 1)}>
            <Text style={[styles.tabText, activeTab === 'calls' && { color: colors.textPrimary }]}>CALLS</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.tab} onPress={() => handleTabChange('activity', 2)}>
            <Text style={[styles.tabText, activeTab === 'activity' && { color: colors.textPrimary }]}>PULSE</Text>
          </TouchableOpacity>
        </NeuralBlur>
      </View>
    </View>
  );

  const renderOnlineNodes = () => (
    <View style={styles.nodesSection}>
      <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>ACTIVE NEURAL CHANNELS</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.nodesScroll}>
        {chats.slice(0, 12).map((chat) => (
          <TouchableOpacity 
            key={chat.id} 
            style={styles.nodeItem} 
            onPress={() => {
              triggerHaptic('impactLight');
              navigation.navigate('ChatThread', { otherUser: chat });
            }}
          >
            <View style={styles.nodeAuraWrapper}>
              <Animated.View style={[styles.nodeAuraGlow, { 
                borderColor: vibe.primary + '66',
                transform: [{ rotate: auraAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }]
              }]} />
              <SafeAvatar uri={chat.avatar} style={styles.nodeAvatar} />
              {presence[chat.id] && <View style={styles.onlineStatusRing} />}
            </View>
            <Text style={[styles.nodeName, { color: colors.textSecondary }]} numberOfLines={1}>
              {chat.user?.split(' ')[0].toUpperCase() || 'NODE'}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
  
  const renderStories = () => {
    if (!followingStories || followingStories.length === 0) return null;
    return (
    <View style={styles.storiesSection}>
      <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>STORY MANIFESTATIONS</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.nodesScroll}>
        {followingStories.map((group) => (
          <TouchableOpacity 
            key={group.user_id} 
            style={styles.nodeItem} 
            onPress={() => {
              triggerHaptic('resonance');
              navigation.navigate('StoryViewer', { stories: group.segments, initialStoryId: group.segments[0].id });
            }}
          >
            <View style={styles.nodeAuraWrapper}>
              <LinearGradient
                colors={[vibe.primary, vibe.secondary]}
                style={styles.storyRing}
              >
                <SafeAvatar uri={group.profiles?.avatar_url} style={styles.storyAvatar} />
              </LinearGradient>
            </View>
            <Text style={[styles.nodeName, { color: colors.textSecondary }]} numberOfLines={1}>
              {group.profiles?.username?.toUpperCase() || 'USER'}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
    );
  };

  const renderChatCard = ({ item }) => {
    const isTyping = typingStates[item.id];
    return (
      <TouchableOpacity 
        style={[styles.chatCard, item.isAI && styles.aiChatCard]} 
        onPress={() => {
          triggerHaptic(item.isAI ? 'heartbeat' : 'impactLight');
          if (item.isAI) {
            navigation.navigate('TwinAI');
          } else {
            navigation.navigate('ChatThread', { otherUser: item });
          }
        }}
      >
        <NeuralBlur intensity={item.isAI ? 25 : 15} tint={isDark ? "dark" : "light"} style={styles.cardBlur}>
          {item.isAI && (
            <LinearGradient 
              colors={[vibe.primary + '33', 'transparent']} 
              style={StyleSheet.absoluteFill} 
              start={{x: 0, y: 0}} end={{x: 1, y: 1}} 
            />
          )}
          <View style={styles.avatarWrapper}>
            <SafeAvatar uri={item.avatar} style={[styles.cardAvatar, item.isAI && { borderColor: vibe.primary }]} />
            {item.unread && <View style={[styles.unreadBadge, { backgroundColor: vibe.primary }]} />}
            {(item.isAI || presence[item.id]) && <View style={[styles.aiOnlineIndicator, { backgroundColor: '#00FF99' }]} />}
          </View>
          <View style={styles.cardInfo}>
            <View style={styles.nameRow}>
              <Text style={[styles.cardName, { color: colors.textPrimary }, item.isAI && { color: vibe.primary }]}>{item.user}</Text>
              {item.isAI && (
                <LinearGradient 
                  colors={['#00CCFF', '#FF3399']} 
                  start={{x: 0, y: 0}} end={{x: 1, y: 0}}
                  style={[styles.aiBadge, { borderWidth: 0 }]}
                >
                  <Text style={[styles.aiBadgeText, { color: '#000' }]}>SENTIENT 96%</Text>
                </LinearGradient>
              )}
            </View>
            {isTyping ? (
              <Text style={[styles.cardPreview, { color: vibe.primary }]} numberOfLines={1}>
                SYNCHRONIZING THOUGHTS...
              </Text>
            ) : item.isCall ? (
              <View style={styles.previewRow}>
                <Ionicons
                  name={getCallPreviewIcon(item.callType, item.callAction)}
                  size={14}
                  color={getCallPreviewColor(item.callAction)}
                />
                <Text style={[styles.cardPreview, styles.previewText, { color: colors.textSecondary }]} numberOfLines={1}>
                  {item.lastMessage}
                </Text>
              </View>
            ) : (
              <Text style={[styles.cardPreview, { color: colors.textSecondary }]} numberOfLines={1}>
                {item.lastMessage}
              </Text>
            )}
          </View>
          <View style={styles.cardMeta}>
            <Text style={[styles.cardTime, { color: item.isAI ? vibe.primary : colors.textMuted }]}>{item.time}</Text>
            <View style={styles.cardActionRow}>
              {!item.isAI && (
                <>
                  <TouchableOpacity
                    style={styles.cardCallBtn}
                    onPress={(e) => startInboxCall(item, 'audio', e)}
                  >
                    <Ionicons name="call" size={14} color="rgba(255,255,255,0.6)" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.cardCallBtn}
                    onPress={(e) => startInboxCall(item, 'video', e)}
                  >
                    <Ionicons name="videocam" size={16} color={vibe.primary} />
                  </TouchableOpacity>
                </>
              )}
              {item.unread && (
                <LinearGradient 
                  colors={[vibe.primary, vibe.secondary]} 
                  style={styles.unreadPulse} 
                  start={{x: 0, y: 0}} end={{x: 1, y: 1}} 
                />
              )}
            </View>
          </View>
        </NeuralBlur>
        {item.isAI && (
          <Animated.View style={[styles.aiGlowBorder, { 
            borderColor: vibe.primary,
            opacity: syncPulseAnim.interpolate({ inputRange: [1, 1.5], outputRange: [0.3, 0.1] })
          }]} />
        )}
      </TouchableOpacity>
    );
  };

  const renderCallCard = ({ item }) => {
    const callColor = getCallPreviewColor(item.callAction);
    const directionLabel =
      item.callAction === 'INIT'
        ? item.callDirection === 'incoming'
          ? 'INCOMING'
          : 'OUTGOING'
        : item.callAction;

    return (
      <TouchableOpacity
        style={styles.chatCard}
        onPress={() => {
          triggerHaptic('impactLight');
          navigation.navigate('ChatThread', { otherUser: item });
        }}
      >
        <NeuralBlur intensity={18} tint={isDark ? 'dark' : 'light'} style={styles.cardBlur}>
          <View style={[styles.callTypeBadge, { backgroundColor: callColor + '22', borderColor: callColor + '55' }]}>
            <Ionicons
              name={getCallPreviewIcon(item.callType, item.callAction)}
              size={18}
              color={callColor}
            />
          </View>
          <View style={styles.avatarWrapper}>
            <SafeAvatar uri={item.avatar} style={styles.cardAvatar} />
            {presence[item.id] && <View style={[styles.aiOnlineIndicator, { backgroundColor: '#00FF99' }]} />}
          </View>
          <View style={styles.cardInfo}>
            <View style={styles.nameRow}>
              <Text style={[styles.cardName, { color: colors.textPrimary }]}>{item.user}</Text>
              <Text style={[styles.callDirectionPill, { color: callColor }]}>{directionLabel}</Text>
            </View>
            <Text style={[styles.cardPreview, { color: colors.textSecondary }]} numberOfLines={1}>
              {item.lastMessage}
            </Text>
          </View>
          <View style={styles.cardMeta}>
            <Text style={[styles.cardTime, { color: colors.textMuted }]}>{item.time}</Text>
            <View style={styles.cardActionRow}>
              <TouchableOpacity style={styles.cardCallBtn} onPress={(e) => startInboxCall(item, 'audio', e)}>
                <Ionicons name="call" size={14} color="rgba(255,255,255,0.6)" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.cardCallBtn} onPress={(e) => startInboxCall(item, 'video', e)}>
                <Ionicons name="videocam" size={16} color={vibe.primary} />
              </TouchableOpacity>
            </View>
          </View>
        </NeuralBlur>
      </TouchableOpacity>
    );
  };

  const renderActivityItem = ({ item }) => {
    const getActionText = () => {
      switch (item.type) {
        case 'like': return ' liked your video';
        case 'bookmark': return ' saved your video';
        case 'comment': return ' commented on your video';
        case 'follow': return ' started following you';
        default: return ' initiated neural sync';
      }
    };

    const getActionIcon = () => {
      switch (item.type) {
        case 'like': return 'heart';
        case 'bookmark': return 'bookmark';
        case 'comment': return 'chatbubble';
        case 'follow': return 'person-add';
        default: return 'flash';
      }
    };

    const getActionColor = () => {
      switch (item.type) {
        case 'like': return '#FF3399';
        case 'bookmark': return '#00CCFF';
        case 'comment': return '#7B2FFF';
        case 'follow': return '#FFCC00';
        default: return vibe.primary;
      }
    };

    return (
      <TouchableOpacity 
        style={styles.activityItem}
        onPress={() => {
          triggerHaptic('impactLight');
          if (item.video_id) {
            navigation.navigate('VideoDetail', { videoId: item.video_id });
          } else if (item.actor_id) {
            navigation.navigate('UserProfile', { username: item.actor?.username });
          }
        }}
      >
        <NeuralBlur intensity={12} tint="dark" style={styles.activityBlur}>
          <View style={styles.activityLeft}>
            <View style={styles.avatarContainer}>
              <SafeAvatar uri={item.actor?.avatar_url} style={styles.activityAvatar} />
              <View style={[styles.miniTypeIcon, { backgroundColor: getActionColor() }]}>
                <Ionicons name={getActionIcon()} size={8} color="#000" />
              </View>
            </View>
            <View style={styles.activityContent}>
              <Text style={[styles.activityText, { color: colors.textPrimary }]} numberOfLines={2}>
                <Text style={[styles.boldText, { color: vibe.primary }]}>{item.actor?.username || 'NODE'}</Text> 
                {getActionText()}
              </Text>
              <Text style={[styles.activityTime, { color: colors.textMuted }]}>
                {formatSmartTime(item.created_at).toUpperCase()}
              </Text>
            </View>
          </View>
          
          {item.video?.thumbnail_url && (
            <Image 
              source={{ uri: item.video.thumbnail_url }} 
              style={[styles.activityVideoThumbnail, { borderColor: getActionColor() + '44' }]} 
            />
          )}
        </NeuralBlur>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="light-content" />
      
      {/* Sentient Background */}
      <View style={StyleSheet.absoluteFill}>
        <LinearGradient colors={[colors.background, '#05000a', colors.background]} style={StyleSheet.absoluteFill} />
        <Animated.View style={[dynamicStyles.ambientGlow, { 
          transform: [{ scale: syncPulseAnim }]
        }]} />
      </View>

      {renderHeader()}

      <View style={styles.mainContent}>
        {activeTab === 'messages' ? (
          <FlashList
            data={filteredChats}
            renderItem={renderChatCard}
            estimatedItemSize={84}
            ListHeaderComponent={() => (
              <>
                {renderOnlineNodes()}
                {renderStories()}
                <View style={styles.searchBarWrapper}>
                  <NeuralBlur intensity={20} tint="dark" style={styles.searchBar}>
                    <Ionicons name="search" size={18} color={vibe.primary} />
                    <TextInput 
                      style={[styles.searchInput, { color: colors.textPrimary }]} 
                      placeholder="SEARCH DIMENSIONS..." 
                      placeholderTextColor={colors.textMuted}
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                    />
                    {searchQuery.length > 0 && (
                      <TouchableOpacity onPress={() => setSearchQuery('')}>
                        <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                      </TouchableOpacity>
                    )}
                  </NeuralBlur>
                </View>
              </>
            )}
            contentContainerStyle={[styles.listContent, { paddingBottom: tabBarPad }]}
            showsVerticalScrollIndicator={false}
            onScrollBeginDrag={() => setHiddenByScroll(true)}
            onMomentumScrollEnd={() => setHiddenByScroll(false)}
          />
        ) : activeTab === 'calls' ? (
          <FlashList
            data={filteredCallChats}
            renderItem={renderCallCard}
            estimatedItemSize={84}
            keyExtractor={(item) => `call-${item.id}`}
            ListHeaderComponent={() => (
              <View style={styles.searchBarWrapper}>
                <NeuralBlur intensity={20} tint="dark" style={styles.searchBar}>
                  <Ionicons name="call" size={18} color={vibe.primary} />
                  <TextInput
                    style={[styles.searchInput, { color: colors.textPrimary }]}
                    placeholder="SEARCH CALL LOG..."
                    placeholderTextColor={colors.textMuted}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchQuery('')}>
                      <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                    </TouchableOpacity>
                  )}
                </NeuralBlur>
              </View>
            )}
            contentContainerStyle={[styles.listContent, { paddingBottom: tabBarPad }]}
            showsVerticalScrollIndicator={false}
            onScrollBeginDrag={() => setHiddenByScroll(true)}
            onMomentumScrollEnd={() => setHiddenByScroll(false)}
            ListEmptyComponent={() => (
              <View style={styles.emptyState}>
                <Ionicons name="call-outline" size={48} color={colors.textMuted} />
                <Text style={[styles.emptyText, { color: colors.textMuted }]}>NO CALL HISTORY YET</Text>
                <Text style={[styles.emptySubtext, { color: colors.textMuted }]}>
                  Voice and video calls appear here in real time
                </Text>
              </View>
            )}
          />
        ) : (
          <FlashList
            data={notifications}
            renderItem={renderActivityItem}
            estimatedItemSize={70}
            contentContainerStyle={[styles.listContent, { paddingBottom: tabBarPad }]}
            showsVerticalScrollIndicator={false}
            onScrollBeginDrag={() => setHiddenByScroll(true)}
            onMomentumScrollEnd={() => setHiddenByScroll(false)}
            ListEmptyComponent={() => (
              <View style={styles.emptyState}>
                <MaterialCommunityIcons name="molecule" size={48} color={colors.textMuted} />
                <Text style={[styles.emptyText, { color: colors.textMuted }]}>NO RECENT RESONANCE</Text>
              </View>
            )}
          />
        )}
      </View>

      <View style={styles.fabContainer}>
        <Animated.View style={[styles.fabGlow, { 
          backgroundColor: vibe.primary, 
          transform: [{ scale: fabPulseAnim }],
          opacity: fabPulseAnim.interpolate({ inputRange: [1, 1.2], outputRange: [0.3, 0.1] })
        }]} />
        <TouchableOpacity 
          style={styles.fab} 
          activeOpacity={0.9}
          onPressIn={() => {
            Animated.spring(fabScaleAnim, { toValue: 0.9, useNativeDriver: true }).start();
          }}
          onPressOut={() => {
            Animated.spring(fabScaleAnim, { toValue: 1, friction: 3, tension: 40, useNativeDriver: true }).start();
          }}
          onPress={() => {
            useHapticStore.getState().trigger('resonance');
            setShowNewChatModal(true);
          }}
        >
          <Animated.View style={[styles.fabContent, { transform: [{ scale: fabScaleAnim }] }]}>
            <LinearGradient colors={[vibe.primary, vibe.secondary]} style={styles.fabGradient}>
              <Ionicons name="add" size={32} color="#000" />
            </LinearGradient>
          </Animated.View>
        </TouchableOpacity>
      </View>

      {/* Holographic New Chat Manifestation */}
      <Modal visible={showNewChatModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <NeuralBlur intensity={95} tint="dark" style={dynamicStyles.modalContent}>
            <LinearGradient colors={[vibe.primary + '22', 'transparent']} style={StyleSheet.absoluteFill} />
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>SYNC NEW NODE</Text>
              <TouchableOpacity onPress={() => setShowNewChatModal(false)} style={styles.modalClose}>
                <Ionicons name="close" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            
            <View style={styles.modalSearchWrapper}>
              <TextInput 
                style={[styles.modalInput, { color: colors.textPrimary, borderColor: vibe.primary + '44' }]} 
                placeholder="MANIFEST USERNAME..." 
                placeholderTextColor={colors.textMuted}
                autoFocus
              />
              <LinearGradient colors={[vibe.primary, vibe.secondary]} style={styles.searchSubmit}>
                <Ionicons name="arrow-forward" size={20} color="#000" />
              </LinearGradient>
            </View>

            <View style={styles.modalHint}>
              <MaterialCommunityIcons name="shield-check" size={14} color={vibe.primary} />
              <Text style={[styles.modalHintText, { color: colors.textMuted }]}>END-TO-END QUANTUM ENCRYPTION ACTIVE</Text>
            </View>
          </NeuralBlur>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, marginBottom: 10 },
  headerTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  statusGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusPulse: { position: 'absolute', width: 12, height: 12, borderRadius: 6, left: -3 },
  statusText: { fontSize: 8, fontWeight: '900', letterSpacing: 1.5 },
  headerTitle: { fontSize: 16, fontWeight: '900', letterSpacing: 4 },
  headerAction: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center' },
  tabWrapper: { width: '100%' },
  tabContainer: { flexDirection: 'row', height: 44, borderRadius: 22, padding: 4, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  tab: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  tabText: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  mainContent: { flex: 1 },
  listContent: { paddingHorizontal: 20, paddingTop: 10 },
  nodesSection: { marginBottom: 30 },
  sectionLabel: { fontSize: 8, fontWeight: '900', letterSpacing: 2, marginLeft: 6, marginBottom: 15 },
  nodesScroll: { paddingLeft: 0 },
  nodeItem: { alignItems: 'center', marginRight: 20, width: 68 },
  nodeAuraWrapper: { width: 68, height: 68, justifyContent: 'center', alignItems: 'center' },
  nodeAuraGlow: { position: 'absolute', width: 68, height: 68, borderRadius: 34, borderWidth: 1, borderStyle: 'dashed' },
  nodeAvatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#111' },
  onlineStatusRing: { position: 'absolute', bottom: 4, right: 4, width: 14, height: 14, borderRadius: 7, backgroundColor: '#34C759', borderWidth: 3, borderColor: '#000' },
  nodeName: { fontSize: 8, fontWeight: '900', marginTop: 10, letterSpacing: 1 },
  storiesSection: { marginBottom: 30 },
  storyRing: { width: 62, height: 62, borderRadius: 31, padding: 2, justifyContent: 'center', alignItems: 'center' },
  storyAvatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#000', borderWidth: 2, borderColor: '#000' },
  searchBarWrapper: { marginBottom: 20 },
  searchBar: { flexDirection: 'row', alignItems: 'center', height: 52, borderRadius: 26, paddingHorizontal: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  searchInput: { flex: 1, marginLeft: 12, fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  chatCard: { marginBottom: 12, borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  cardBlur: { padding: 14, flexDirection: 'row', alignItems: 'center' },
  avatarWrapper: { position: 'relative' },
  cardAvatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#111' },
  unreadBadge: { position: 'absolute', top: -2, right: -2, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#000' },
  cardInfo: { flex: 1, marginLeft: 16 },
  cardName: { fontSize: 16, fontWeight: '900', letterSpacing: -0.2 },
  cardPreview: { fontSize: 13, marginTop: 4, fontWeight: '600' },
  typingText: { fontWeight: '900', letterSpacing: 1 },
  aiChatCard: { borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1 },
  aiGlowBorder: { position: 'absolute', top: -1, left: -1, right: -1, bottom: -1, borderRadius: 28, borderWidth: 2, pointerEvents: 'none' },
  aiOnlineIndicator: { position: 'absolute', bottom: -1, right: -1, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#000' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  aiBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  aiBadgeText: { fontSize: 7, fontWeight: '900', letterSpacing: 1 },
  cardMeta: { alignItems: 'flex-end', gap: 6 },
  cardTime: { fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
  cardActionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardCallBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  previewText: { flex: 1, marginTop: 0 },
  callTypeBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    marginRight: 4,
  },
  callDirectionPill: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
    marginLeft: 8,
  },
  emptySubtext: { fontSize: 11, fontWeight: '600', marginTop: 8, textAlign: 'center', paddingHorizontal: 40 },
  unreadPulse: { width: 8, height: 8, borderRadius: 4 },
  activityItem: { marginBottom: 12, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
  activityBlur: { padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  activityLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  avatarContainer: { position: 'relative' },
  activityAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#111' },
  miniTypeIcon: { position: 'absolute', bottom: -2, right: -2, width: 16, height: 16, borderRadius: 8, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#000' },
  activityContent: { flex: 1, marginLeft: 15 },
  activityText: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  boldText: { fontWeight: '900' },
  activityTime: { fontSize: 8, fontWeight: '900', marginTop: 4, letterSpacing: 1 },
  activityVideoThumbnail: { width: 44, height: 60, borderRadius: 8, backgroundColor: '#111', borderWidth: 1, marginLeft: 10 },
  emptyState: { flex: 1, height: 300, justifyContent: 'center', alignItems: 'center', gap: 15 },
  emptyText: { fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  fabContainer: { position: 'absolute', bottom: 120, right: 25, width: 68, height: 68, zIndex: 99 },
  fab: { width: 68, height: 68, borderRadius: 34, shadowColor: '#000', shadowRadius: 20, shadowOpacity: 0.5 },
  fabContent: { flex: 1 },
  fabGlow: { position: 'absolute', width: 68, height: 68, borderRadius: 34, zIndex: -1 },
  fabGradient: { flex: 1, borderRadius: 34, justifyContent: 'center', alignItems: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30 },
  modalTitle: { fontSize: 14, fontWeight: '900', letterSpacing: 3 },
  modalClose: { padding: 5 },
  modalSearchWrapper: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  modalInput: { flex: 1, height: 60, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 20, paddingHorizontal: 20, fontSize: 16, fontWeight: '800', borderWidth: 1 },
  searchSubmit: { width: 60, height: 60, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  modalHint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 25, opacity: 0.6 },
  modalHintText: { fontSize: 8, fontWeight: '900', letterSpacing: 1 }
});

export default InboxScreen;
