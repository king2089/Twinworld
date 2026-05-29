import { formatSmartTime } from '../utils/timeFormatter';
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { 
  View, 
  Text, 
  StyleSheet, 
  Image, 
  TouchableOpacity, 
  Pressable,
  Animated, 
  Dimensions, 
  TextInput, 
  StatusBar,
  ScrollView,
  Platform,
  Modal,
  ActivityIndicator,
  Easing,
  useWindowDimensions,
  Alert,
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
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import { supabase } from '../utils/supabase';
import { useBlockStore } from '../store/useBlockStore';
import { isPeerBlocked } from '../utils/blockUserHelpers';
import VerifiedUsernameRow from '../components/verified/VerifiedUsernameRow';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMainTabBarInset } from '../hooks/useMainTabBarInset';
import { useTabBarStore } from '../store/useTabBarStore';
import { useVideoStore } from '../store/useVideoStore';
import {
  getCallPreviewColor,
  getCallPreviewIcon,
  getCallRowLabel,
} from '../utils/callChannel';
import { startPeerCall } from '../utils/peerCallFlow';
import { COMMS_V2, COMMS_UI_VERSION } from '../config/communicationsUiV2';
import TwinWorldWordmark from '../components/communications/TwinWorldWordmark';
import CommsChatListItem from '../components/communications/CommsChatListItem';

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
  const { notifications, fetchNotifications, subscribeToNotifications, markAllAsRead, markAsRead } =
    useNotificationStore();
  const { followingStories, fetchStories } = useVideoStore();
  const blockedUserIds = useBlockStore((s) => s.blockedUserIds);
  const blockedByUserIds = useBlockStore((s) => s.blockedByUserIds);
  const fetchBlocks = useBlockStore((s) => s.fetchBlocks);
  
  const [listSegment, setListSegment] = useState('all');
  const [followingIds, setFollowingIds] = useState(() => new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [newChatQuery, setNewChatQuery] = useState('');
  const [newChatLoading, setNewChatLoading] = useState(false);
  const [callingPeerId, setCallingPeerId] = useState(null);
  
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
      height: 40,
      width: (width - 52) / 3,
      borderRadius: 16,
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
    if (user?.id) {
      fetchChats(user.id);
      fetchNotifications(user.id);
      fetchBlocks(user.id);
      fetchStories();
      const notifSub = subscribeToNotifications(user.id);
      supabase
        .from('follows')
        .select('following_id')
        .eq('follower_id', user.id)
        .then(({ data }) => {
          setFollowingIds(new Set((data || []).map((f) => f.following_id).filter(Boolean)));
        });
      return () => {
        if (notifSub) notifSub.unsubscribe();
      };
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      if (!user?.id) return;
      fetchChats(user.id);
      fetchBlocks(user.id);
    }, [user?.id, fetchChats, fetchBlocks])
  );

  const isChatBlocked = useCallback(
    (peerId) => isPeerBlocked(peerId, blockedUserIds, blockedByUserIds),
    [blockedUserIds, blockedByUserIds]
  );

  const openChat = useCallback(
    (chat) => {
      if (chat.isAI) {
        navigation.navigate('TwinAI');
        return;
      }
      if (isChatBlocked(chat.id)) {
        Alert.alert(
          'Blocked',
          "You can't open this chat. Unblock them in Settings → Blocked Nodes."
        );
        return;
      }
      navigation.navigate('ChatThread', { otherUser: chat });
    },
    [navigation, isChatBlocked]
  );

  const handleNewChatSearch = async () => {
    const q = newChatQuery.trim().replace(/^@/, '');
    if (!q || !user?.id) return;
    setNewChatLoading(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, avatar_url, twin_world_verified')
        .ilike('username', `%${q}%`)
        .limit(8);

      if (error) throw error;
      const match =
        data?.find((p) => p.username?.toLowerCase() === q.toLowerCase()) || data?.[0];

      if (!match) {
        Alert.alert('User not found', `No node matched "${q}".`);
        return;
      }
      if (match.id === user.id) {
        Alert.alert('That’s you', 'Pick someone else to message.');
        return;
      }
      if (isChatBlocked(match.id)) {
        Alert.alert('Blocked', "You can't message this user.");
        return;
      }

      const otherUser = {
        id: match.id,
        user: match.username,
        username: match.username,
        avatar: match.avatar_url,
        twin_world_verified: match.twin_world_verified,
      };
      setShowNewChatModal(false);
      setNewChatQuery('');
      navigation.navigate('ChatThread', { otherUser });
    } catch (err) {
      Alert.alert('Search failed', err?.message || 'Try again.');
    } finally {
      setNewChatLoading(false);
    }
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
    
    const seen = new Set();
    const matches = chats.filter((chat) => {
      if (
        chat.isCall ||
        isChatBlocked(chat.id) ||
        !chat.user?.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      if (seen.has(chat.id)) return false;
      seen.add(chat.id);
      return true;
    });

    return [aiNode, ...matches];
  }, [chats, searchQuery, isChatBlocked]);

  const segmentedChats = useMemo(() => {
    if (listSegment === 'groups') return [];
    if (listSegment === 'friends') {
      return filteredChats.filter((c) => c.isAI || followingIds.has(c.id));
    }
    return filteredChats;
  }, [filteredChats, listSegment, followingIds]);

  const filteredCallChats = useMemo(() => {
    const seen = new Set();
    return chats.filter((chat) => {
      if (
        !chat.isCall ||
        isChatBlocked(chat.id) ||
        !chat.user?.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      if (seen.has(chat.id)) return false;
      seen.add(chat.id);
      return true;
    });
  }, [chats, searchQuery, isChatBlocked]);

  const visibleChatsForNodes = useMemo(
    () => chats.filter((c) => !c.isCall && !isChatBlocked(c.id)).slice(0, 12),
    [chats, isChatBlocked]
  );

  const startInboxCall = async (item, callType, e) => {
    e?.stopPropagation?.();
    if (!item?.id || item.isAI || callingPeerId) return;
    triggerHaptic('impactMedium');
    setCallingPeerId(item.id);
    try {
      await startPeerCall(navigation, item, callType);
    } finally {
      setCallingPeerId(null);
    }
  };

  const promptNodeCall = (chat) => {
    if (!chat?.id || chat.isAI || isChatBlocked(chat.id)) return;
    const name = chat.user || chat.username || 'this node';
    Alert.alert(`Call @${name}`, 'Choose call type', [
      { text: 'Voice', onPress: () => startInboxCall(chat, 'audio', null) },
      { text: 'Video', onPress: () => startInboxCall(chat, 'video', null) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const renderHeader = () => (
    <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
      <View style={styles.headerTopRow}>
        <TouchableOpacity
          onPress={() => navigation.navigate('Profile')}
          activeOpacity={0.8}
        >
          <View style={styles.headerAvatarWrap}>
            <SafeAvatar uri={profile?.avatar_url} style={styles.headerSelfAvatar} />
            {notifications?.some((n) => !n.is_read) && <View style={styles.headerNotifDot} />}
          </View>
        </TouchableOpacity>
        <TwinWorldWordmark size="md" />
        <TouchableOpacity
          style={styles.composeBtn}
          onPress={() => {
            triggerHaptic('impactLight');
            setShowNewChatModal(true);
          }}
        >
          <Ionicons name="create-outline" size={24} color={COMMS_V2.pink} />
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderRooms = () => (
    <View style={styles.nodesSection}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.nodesScroll}>
        <Pressable
          style={styles.nodeItem}
          onPress={() => {
            triggerHaptic('impactMedium');
            navigation.navigate('Camera');
          }}
        >
          <View style={styles.createRoomCircle}>
            <Ionicons name="videocam" size={26} color={COMMS_V2.pink} />
            <View style={styles.createRoomPlus}>
              <Ionicons name="add" size={12} color="#fff" />
            </View>
          </View>
          <Text style={styles.nodeName} numberOfLines={1}>
            Create room
          </Text>
        </Pressable>
        {visibleChatsForNodes.map((chat) => (
          <Pressable
            key={chat.id}
            style={styles.nodeItem}
            onPress={() => {
              triggerHaptic('impactLight');
              openChat(chat);
            }}
            onLongPress={() => {
              triggerHaptic('impactHeavy');
              promptNodeCall(chat);
            }}
          >
            <LinearGradient
              colors={presence[chat.id] ? COMMS_V2.gradient : ['#2A2A38', '#1A1A26']}
              style={styles.nodeRing}
            >
              <View style={styles.nodeAvatarInner}>
                <SafeAvatar uri={chat.avatar} style={styles.nodeAvatar} />
              </View>
            </LinearGradient>
            {presence[chat.id] && <View style={styles.onlineStatusRing} />}
            <Text style={styles.nodeName} numberOfLines={1}>
              {chat.user || chat.username || 'Node'}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );

  const renderSegmentTabs = () => (
    <View style={styles.segmentRow}>
      {[
        { key: 'all', label: 'All' },
        { key: 'friends', label: 'Friends' },
        { key: 'groups', label: 'Groups' },
      ].map(({ key, label }) => {
        const active = listSegment === key;
        return (
          <TouchableOpacity
            key={key}
            style={styles.segmentTab}
            onPress={() => {
              triggerHaptic('selection');
              setListSegment(key);
            }}
          >
            {active ? (
              <LinearGradient colors={COMMS_V2.gradient} style={styles.segmentPill}>
                <Text style={styles.segmentPillText}>{label}</Text>
              </LinearGradient>
            ) : (
              <Text style={styles.segmentText}>{label}</Text>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
  
  const renderStories = () => {
    if (!followingStories || followingStories.length === 0) return null;
    return (
    <View style={styles.storiesSection}>
      <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>Stories</Text>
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

  const renderChatCard = ({ item }) => (
    <CommsChatListItem
      item={item}
      isOnline={!!presence[item.id] || item.isAI}
      isTyping={!!typingStates[item.id]}
      onPress={() => {
        triggerHaptic(item.isAI ? 'heartbeat' : 'impactLight');
        openChat(item);
      }}
      onLongPress={() => {
        if (!item.isAI) promptNodeCall(item);
      }}
    />
  );

  const renderCallCard = ({ item }) => {
    const callColor = getCallPreviewColor(item.callAction);
    const directionLabel = getCallRowLabel(item);
    const isCalling = callingPeerId === item.id;
    const redialType = item.callType === 'audio' ? 'audio' : 'video';

    return (
      <TouchableOpacity
        style={[styles.chatCard, styles.callCardV2]}
        onPress={() => {
          triggerHaptic('impactMedium');
          startInboxCall(item, redialType, null);
        }}
        onLongPress={() => {
          triggerHaptic('impactLight');
          openChat(item);
        }}
      >
        <NeuralBlur intensity={22} tint={isDark ? 'dark' : 'light'} style={styles.cardBlur}>
          <View style={[styles.callTimelineBar, { backgroundColor: callColor }]} />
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
              <VerifiedUsernameRow
                profile={{ twin_world_verified: item.twin_world_verified }}
                username={item.user}
                prefix=""
                size={14}
                textStyle={[styles.cardName, { color: colors.textPrimary }]}
                containerStyle={styles.cardNameRow}
              />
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
              <TouchableOpacity
                style={styles.cardVideoBtn}
                onPress={(e) => startInboxCall(item, 'video', e)}
                disabled={!!callingPeerId}
              >
                <LinearGradient colors={[vibe.primary, vibe.secondary]} style={styles.cardVideoGradient}>
                  {isCalling ? (
                    <ActivityIndicator size="small" color="#000" />
                  ) : (
                    <Ionicons name="videocam" size={16} color="#000" />
                  )}
                </LinearGradient>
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
          if (!item.is_read) markAsRead(item.id);
          if (item.video_id) {
            navigation.navigate('VideoDetail', { videoId: item.video_id });
          } else if (item.actor_id) {
            navigation.navigate('UserProfile', {
              userId: item.actor_id,
              username: item.actor?.username,
            });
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
    <View style={[styles.container, { backgroundColor: COMMS_V2.bg }]}>
      <StatusBar barStyle="light-content" />

      {renderHeader()}

      <View style={styles.mainContent}>
        <FlashList
          data={segmentedChats}
          renderItem={renderChatCard}
          keyExtractor={(item) => item.id}
          estimatedItemSize={76}
          extraData={`${chats.length}-${blockedUserIds.length}-${searchQuery}-${listSegment}`}
          ListHeaderComponent={() => (
            <>
              <View style={styles.searchRow}>
                <View style={styles.searchBar}>
                  <Ionicons name="search" size={18} color={COMMS_V2.textMuted} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search chats"
                    placeholderTextColor={COMMS_V2.textMuted}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchQuery('')}>
                      <Ionicons name="close-circle" size={18} color={COMMS_V2.textMuted} />
                    </TouchableOpacity>
                  )}
                </View>
                <TouchableOpacity style={styles.filterBtn}>
                  <Ionicons name="options-outline" size={20} color={COMMS_V2.pink} />
                </TouchableOpacity>
              </View>
              {renderRooms()}
              {renderStories()}
              {renderSegmentTabs()}
            </>
          )}
          contentContainerStyle={[styles.listContent, { paddingBottom: tabBarPad }]}
          showsVerticalScrollIndicator={false}
          onScrollBeginDrag={() => setHiddenByScroll(true)}
          onMomentumScrollEnd={() => setHiddenByScroll(false)}
          ListEmptyComponent={() => (
            <View style={styles.emptyState}>
              <Ionicons name="chatbubbles-outline" size={48} color={COMMS_V2.textMuted} />
              <Text style={styles.emptyText}>
                {listSegment === 'groups' ? 'No group chats yet' : 'No chats yet'}
              </Text>
              <Text style={styles.emptySubtext}>
                Tap + to message someone new
              </Text>
            </View>
          )}
        />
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
                placeholder="Username…" 
                placeholderTextColor={colors.textMuted}
                value={newChatQuery}
                onChangeText={setNewChatQuery}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                onSubmitEditing={handleNewChatSearch}
                autoFocus
              />
              <TouchableOpacity
                onPress={handleNewChatSearch}
                disabled={newChatLoading}
                activeOpacity={0.85}
              >
                <LinearGradient colors={[vibe.primary, vibe.secondary]} style={styles.searchSubmit}>
                  {newChatLoading ? (
                    <ActivityIndicator size="small" color="#000" />
                  ) : (
                    <Ionicons name="arrow-forward" size={20} color="#000" />
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>

            <View style={styles.modalHint}>
              <MaterialCommunityIcons name="shield-check" size={14} color={vibe.primary} />
              <Text style={[styles.modalHintText, { color: colors.textMuted }]}>
                End-to-end encrypted · v{COMMS_UI_VERSION}
              </Text>
            </View>
          </NeuralBlur>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 16, marginBottom: 4 },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  headerAvatarWrap: { position: 'relative' },
  headerSelfAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COMMS_V2.bgElevated,
  },
  headerNotifDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COMMS_V2.pink,
    borderWidth: 2,
    borderColor: COMMS_V2.bg,
  },
  composeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COMMS_V2.bgInput,
    borderRadius: COMMS_V2.radiusPill,
    paddingHorizontal: 14,
    height: 44,
    gap: 8,
  },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COMMS_V2.bgInput,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
    marginTop: 4,
  },
  segmentTab: { minHeight: 36, justifyContent: 'center' },
  segmentPill: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: COMMS_V2.radiusPill,
  },
  segmentPillText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  segmentText: {
    color: COMMS_V2.textMuted,
    fontSize: 14,
    fontWeight: '600',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  createRoomCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COMMS_V2.bgElevated,
    borderWidth: 1,
    borderColor: COMMS_V2.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createRoomPlus: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COMMS_V2.pink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleBlock: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  v2Badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: COMMS_V2.radiusPill,
    borderWidth: 1,
    overflow: 'hidden',
  },
  v2BadgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: '500' },
  headerAction: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COMMS_V2.glass,
    borderWidth: 1,
    borderColor: COMMS_V2.glassBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabWrapper: { width: '100%' },
  tabContainer: {
    flexDirection: 'row',
    height: 48,
    borderRadius: COMMS_V2.radiusMd,
    padding: 4,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COMMS_V2.glassBorder,
  },
  tab: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 2 },
  tabText: {
    color: COMMS_V2.textMuted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  mainContent: { flex: 1 },
  listContent: { paddingHorizontal: 20, paddingTop: 10 },
  nodesSection: { marginBottom: 24 },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  sectionLabel: { fontSize: 13, fontWeight: '700' },
  sectionHint: { fontSize: 11, fontWeight: '500' },
  nodesScroll: { paddingLeft: 4 },
  nodeItem: { alignItems: 'center', marginRight: 16, width: 72 },
  nodeRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    padding: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nodeAvatarInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#000',
    overflow: 'hidden',
  },
  nodeAvatar: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#111' },
  onlineStatusRing: {
    position: 'absolute',
    top: 2,
    right: 6,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COMMS_V2.success,
    borderWidth: 2,
    borderColor: '#000',
  },
  nodeName: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 8,
    maxWidth: 72,
    textAlign: 'center',
    color: COMMS_V2.textSecondary,
  },
  storiesSection: { marginBottom: 30 },
  storyRing: { width: 62, height: 62, borderRadius: 31, padding: 2, justifyContent: 'center', alignItems: 'center' },
  storyAvatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#000', borderWidth: 2, borderColor: '#000' },
  searchInput: { flex: 1, fontSize: 15, fontWeight: '500', color: COMMS_V2.textPrimary },
  chatCard: {
    marginBottom: 10,
    borderRadius: COMMS_V2.radiusMd,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COMMS_V2.glassBorder,
  },
  chatCardUnread: { borderColor: 'rgba(0,212,255,0.35)' },
  callCardV2: { paddingLeft: 0 },
  unreadAccent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    borderTopLeftRadius: COMMS_V2.radiusMd,
    borderBottomLeftRadius: COMMS_V2.radiusMd,
  },
  callTimelineBar: {
    width: 3,
    alignSelf: 'stretch',
    marginRight: 10,
    borderRadius: 2,
  },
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
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  cardNameRow: { flexShrink: 1, maxWidth: '72%' },
  aiBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  aiBadgeText: { fontSize: 7, fontWeight: '900', letterSpacing: 1 },
  cardMeta: { alignItems: 'flex-end', gap: 6 },
  cardTime: { fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
  cardActionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardCallBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COMMS_V2.glass,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COMMS_V2.glassBorder,
  },
  cardVideoBtn: { borderRadius: 17, overflow: 'hidden' },
  cardVideoGradient: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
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
  emptySubtext: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 40,
    color: COMMS_V2.textMuted,
  },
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
  emptyText: { fontSize: 14, fontWeight: '700', color: COMMS_V2.textSecondary },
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
