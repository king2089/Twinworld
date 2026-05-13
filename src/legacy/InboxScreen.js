import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  Image, 
  TouchableOpacity, 
  Animated, 
  Dimensions, 
  TextInput, 
  StatusBar,
  ScrollView,
  Platform,
  Modal,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import SafeAvatar from '../components/SafeAvatar';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useChatStore } from '../store/useChatStore';
import { useNotificationStore } from '../store/useNotificationStore';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../hooks/useTheme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../utils/supabase';
import { SOFTWARE_VERSION } from '../config/softwareVersion';

const { width } = Dimensions.get('window');

// v2.9.1 "NEURAL_OVERHAUL" Inbox Manifest
const InboxScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const { chats, fetchChats, subscribeToMessages, typingStates, subscribeToTyping } = useChatStore();
  const { notifications, fetchNotifications, subscribeToNotifications, markAllAsRead } = useNotificationStore();
  
  const [activeTab, setActiveTab] = useState('messages');
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  
  const tabIndicatorAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (user) {
      fetchChats(user.id);
      fetchNotifications(user.id);
      const chatSub = subscribeToMessages(user.id, () => fetchChats(user.id));
      const typingSub = subscribeToTyping(user.id);
      const notifSub = subscribeToNotifications(user.id);
      return () => {
        chatSub.unsubscribe();
        typingSub.unsubscribe();
        if (notifSub) notifSub.unsubscribe();
      };
    }
  }, [user]);

  const handleTabChange = (tab, index) => {
    if (tab === activeTab) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setActiveTab(tab);
    if (tab === 'activity' && user) markAllAsRead(user.id);
    Animated.spring(tabIndicatorAnim, { toValue: index, useNativeDriver: true, friction: 8 }).start();
  };

  const filteredChats = useMemo(() => chats.filter(chat => 
    chat.user?.toLowerCase().includes(searchQuery.toLowerCase())
  ), [chats, searchQuery]);

  const renderHeader = () => (
    <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
      <Text style={styles.headerTitle}>NEURAL HUB</Text>
      
      <View style={styles.versionManifest}>
        <Text style={styles.versionText}>MESSAGING NODE V{SOFTWARE_VERSION.version}</Text>
        <View style={[styles.versionDot, { backgroundColor: '#FF3399' }]} />
      </View>

      <View style={styles.tabContainer}>
        <Animated.View style={[styles.tabIndicator, { transform: [{ translateX: tabIndicatorAnim.interpolate({ inputRange: [0, 1], outputRange: [0, (width - 60) / 2] }) }] }]} />
        <TouchableOpacity style={styles.tab} onPress={() => handleTabChange('messages', 0)}>
          <Text style={[styles.tabText, activeTab === 'messages' && styles.activeTabText]}>MESSAGES</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tab} onPress={() => handleTabChange('activity', 1)}>
          <Text style={[styles.tabText, activeTab === 'activity' && styles.activeTabText]}>ACTIVITY</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderActiveNodes = () => (
    <View style={styles.nodesSection}>
      <Text style={styles.sectionLabel}>ONLINE NODES</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.nodesScroll}>
        {chats.slice(0, 10).map((chat) => (
          <TouchableOpacity key={chat.id} style={styles.nodeItem} onPress={() => navigation.navigate('ChatThread', { otherUser: chat })}>
            <LinearGradient colors={['#00CCFF', '#FF3399']} style={styles.nodeAura}>
              <SafeAvatar uri={chat.avatar} style={styles.nodeAvatar} />
              <View style={styles.onlineDot} />
            </LinearGradient>
            <Text style={styles.nodeName} numberOfLines={1}>{chat.user.split(' ')[0]}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <View style={StyleSheet.absoluteFill}>
        <LinearGradient colors={['#000', '#0a000a', '#00050a']} style={StyleSheet.absoluteFill} />
        <View style={styles.glowBlue} />
        <View style={styles.glowPink} />
      </View>

      {renderHeader()}

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {activeTab === 'messages' ? (
          <>
            {renderActiveNodes()}
            <View style={styles.searchBarWrapper}>
              <BlurView intensity={20} tint="light" style={styles.searchBar}>
                <Ionicons name="search" size={18} color="rgba(255,255,255,0.4)" />
                <TextInput 
                  style={styles.searchInput} 
                  placeholder="Search dimensions..." 
                  placeholderTextColor="rgba(255,255,255,0.3)"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
              </BlurView>
            </View>
            <View style={styles.chatList}>
              {filteredChats.map(chat => (
                <TouchableOpacity key={chat.id} style={styles.chatCard} onPress={() => navigation.navigate('ChatThread', { otherUser: chat })}>
                  <BlurView intensity={10} tint="light" style={styles.cardBlur}>
                    <SafeAvatar uri={chat.avatar} style={styles.cardAvatar} />
                    <View style={styles.cardInfo}>
                      <Text style={styles.cardName}>{chat.user}</Text>
                      <Text style={styles.cardPreview} numberOfLines={1}>
                        {typingStates[chat.id] ? <Text style={{ color: '#00CCFF', fontWeight: '900' }}>Synchronizing...</Text> : chat.lastMessage}
                      </Text>
                    </View>
                    <View style={styles.cardMeta}>
                      <Text style={styles.cardTime}>{chat.time}</Text>
                      {chat.unread && <LinearGradient colors={['#FF3399', '#00CCFF']} style={styles.unreadDot} start={{x: 0, y: 0}} end={{x: 1, y: 1}} />}
                    </View>
                  </BlurView>
                </TouchableOpacity>
              ))}
            </View>
          </>
        ) : (
          <View style={styles.activityList}>
            {notifications.map(notif => (
              <View key={notif.id} style={styles.activityItem}>
                <BlurView intensity={15} tint="dark" style={styles.cardBlur}>
                   <SafeAvatar uri={notif.actor?.avatar_url} style={styles.activityAvatar} />
                   <View style={styles.cardInfo}>
                     <Text style={styles.activityText}>
                       <Text style={styles.boldText}>{notif.actor?.username}</Text> {notif.type === 'like' ? 'liked your pulse' : 'synced with you'}
                     </Text>
                     <Text style={styles.cardTime}>Just now</Text>
                   </View>
                </BlurView>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <TouchableOpacity style={styles.fab} onPress={() => setShowNewChatModal(true)}>
        <LinearGradient colors={['#00CCFF', '#FF3399']} style={styles.fabGradient}>
          <Ionicons name="add" size={32} color="#fff" />
        </LinearGradient>
      </TouchableOpacity>

      <Modal visible={showNewChatModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <BlurView intensity={90} tint="dark" style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>SYNC NEW NODE</Text>
              <TouchableOpacity onPress={() => setShowNewChatModal(false)}><Ionicons name="close" size={24} color="#fff" /></TouchableOpacity>
            </View>
            <TextInput 
              style={styles.modalInput} 
              placeholder="Search username..." 
              placeholderTextColor="rgba(255,255,255,0.3)"
              onChangeText={(t) => { setUserSearchQuery(t); }}
            />
          </BlurView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  glowBlue: { position: 'absolute', top: -100, left: -100, width: 300, height: 300, borderRadius: 150, backgroundColor: '#00CCFF', opacity: 0.15, filter: Platform.OS === 'ios' ? 'blur(100px)' : undefined },
  glowPink: { position: 'absolute', bottom: 100, right: -50, width: 250, height: 250, borderRadius: 125, backgroundColor: '#FF3399', opacity: 0.12, filter: Platform.OS === 'ios' ? 'blur(80px)' : undefined },
  header: { paddingHorizontal: 20, alignItems: 'center', marginBottom: 20 },
  headerTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 3, marginBottom: 8 },
  versionManifest: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 20, opacity: 0.4 },
  versionText: { color: '#fff', fontSize: 7, fontWeight: '900', letterSpacing: 2 },
  versionDot: { width: 3, height: 3, borderRadius: 1.5 },
  tabContainer: { flexDirection: 'row', width: '100%', height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.05)', padding: 4, overflow: 'hidden' },
  tabIndicator: { position: 'absolute', top: 4, left: 4, height: 36, width: (width - 48) / 2, borderRadius: 18, backgroundColor: '#fff', opacity: 0.1 },
  tab: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  tabText: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  activeTabText: { color: '#fff' },
  content: { paddingTop: 20, paddingBottom: 100 },
  nodesSection: { marginBottom: 25 },
  sectionLabel: { color: 'rgba(255,255,255,0.3)', fontSize: 9, fontWeight: '900', letterSpacing: 2, marginLeft: 25, marginBottom: 15 },
  nodesScroll: { paddingLeft: 20 },
  nodeItem: { alignItems: 'center', marginRight: 20, width: 64 },
  nodeAura: { width: 64, height: 64, borderRadius: 32, padding: 3, justifyContent: 'center', alignItems: 'center' },
  nodeAvatar: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#111' },
  onlineDot: { position: 'absolute', bottom: 2, right: 2, width: 14, height: 14, borderRadius: 7, backgroundColor: '#34C759', borderWidth: 2, borderColor: '#000' },
  nodeName: { color: '#fff', fontSize: 10, fontWeight: '700', marginTop: 8 },
  searchBarWrapper: { paddingHorizontal: 20, marginBottom: 20 },
  searchBar: { flexDirection: 'row', alignItems: 'center', height: 48, borderRadius: 24, paddingHorizontal: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  searchInput: { flex: 1, marginLeft: 10, color: '#fff', fontSize: 14, fontWeight: '600' },
  chatList: { paddingHorizontal: 20 },
  chatCard: { marginBottom: 12, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  cardBlur: { padding: 15, flexDirection: 'row', alignItems: 'center' },
  cardAvatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#222' },
  cardInfo: { flex: 1, marginLeft: 15 },
  cardName: { color: '#fff', fontSize: 16, fontWeight: '800' },
  cardPreview: { color: 'rgba(255,255,255,0.4)', fontSize: 13, marginTop: 4 },
  cardMeta: { alignItems: 'flex-end' },
  cardTime: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '700' },
  unreadDot: { width: 10, height: 10, borderRadius: 5, marginTop: 8 },
  activityList: { paddingHorizontal: 20 },
  activityItem: { marginBottom: 10, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(0,204,255,0.1)' },
  activityAvatar: { width: 44, height: 44, borderRadius: 22 },
  activityText: { color: '#fff', fontSize: 13 },
  boldText: { color: '#00CCFF', fontWeight: '900' },
  fab: { position: 'absolute', bottom: 120, right: 25, width: 64, height: 64, borderRadius: 32, shadowColor: '#FF3399', shadowRadius: 15, shadowOpacity: 0.5 },
  fabGradient: { flex: 1, borderRadius: 32, justifyContent: 'center', alignItems: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' },
  modalContent: { height: '70%', borderTopLeftRadius: 35, borderTopRightRadius: 35, padding: 25, overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 25 },
  modalTitle: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  modalInput: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 20, padding: 15, color: '#fff', fontSize: 16 }
});

export default InboxScreen;
