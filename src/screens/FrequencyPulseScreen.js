import i18n from '../i18n';
import { formatSmartTime } from '../utils/timeFormatter';
import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Image, 
  TouchableOpacity, 
  Animated, 
  Dimensions, 
  StatusBar,
  ScrollView,
  Platform,
  RefreshControl
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import { useTheme } from '../hooks/useTheme';
import { useNotificationStore } from '../store/useNotificationStore';
import { useAuthStore } from '../store/useAuthStore';
import { useRadioStore } from '../store/useRadioStore';
import SafeAvatar from '../components/SafeAvatar';

const { width, height } = Dimensions.get('window');

const EngagementNodeItem = ({ node, index, width, vibe }) => {
  const isFocused = useIsFocused();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!isFocused) {
      anim.stopAnimation();
      return;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 2000 + (index * 200), useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 2000 + (index * 200), useNativeDriver: true }),
      ])
    );
    
    animation.start();
    return () => animation.stop();
  }, [index, isFocused]);

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -15]
  });

  const scale = anim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 1.2, 1]
  });

  return (
    <Animated.View 
      style={[
        styles.engagementNode, 
        { 
          left: (width / 8) * index + 10, 
          transform: [{ translateY }, { scale }],
          backgroundColor: node.type === 'like' ? '#FF3399' : node.type === 'follow' ? '#00CCFF' : '#7B2FFF',
          shadowColor: node.type === 'like' ? '#FF3399' : node.type === 'follow' ? '#00CCFF' : '#7B2FFF'
        }
      ]}
    >
      <SafeAvatar uri={node.actor?.avatar_url} style={styles.nodeAvatar} />
      <View style={[styles.nodeIndicator, { backgroundColor: vibe.primary }]} />
    </Animated.View>
  );
};

const EngagementNodes = ({ notifications }) => {
  const { vibe } = useTheme();
  const nodes = notifications.slice(0, 8); // Show latest 8
  
  return (
    <View style={styles.nodesOverlay}>
      {nodes.map((node, i) => (
        <EngagementNodeItem key={node.id || i} node={node} index={i} width={width} vibe={vibe} />
      ))}
    </View>
  );
};

const NeuralPulseVisualizer = ({ intensity }) => {
  const isFocused = useIsFocused();
  const bars = Array.from({ length: 20 });
  const animations = useRef(bars.map(() => new Animated.Value(Math.random() * 20 + 10))).current;

  useEffect(() => {
    let isActive = true;
    
    const animate = () => {
      if (!isActive || !isFocused) return;
      
      const animations_list = animations.map((anim) => {
        return Animated.timing(anim, {
          toValue: Math.random() * (20 + intensity * 40) + 10,
          duration: 300 + Math.random() * 700,
          useNativeDriver: false,
        });
      });

      Animated.parallel(animations_list).start(({ finished }) => {
        if (finished) animate();
      });
    };

    if (isFocused) {
      animate();
    }

    return () => {
      isActive = false;
      animations.forEach(anim => anim.stopAnimation());
    };
  }, [intensity, isFocused]);

  return (
    <View style={styles.visualizerContainer}>
      {animations.map((anim, i) => (
        <Animated.View 
          key={i} 
          style={[
            styles.visualizerBar, 
            { 
              height: anim, 
              backgroundColor: i % 2 === 0 ? '#00CCFF' : '#FF3399',
              opacity: 0.6 + (intensity * 0.4),
              shadowColor: i % 2 === 0 ? '#00CCFF' : '#FF3399',
              shadowRadius: 10 * intensity,
              shadowOpacity: intensity
            }
          ]} 
        />
      ))}
    </View>
  );
};

import { useFrequencyStore } from '../store/useFrequencyStore';

const NodeItem = ({ node, onDisconnect }) => {
  const { isDark } = useTheme();
  return (
    <View style={[styles.nodeItem, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)' }]}>
      <View style={styles.nodeIconContainer}>
        <Ionicons 
          name={node.node_type === 'mobile' ? 'smartphone' : node.node_type === 'desktop' ? 'desktop' : 'pulse'} 
          size={20} 
          color="#00CCFF" 
        />
      </View>
      <View style={styles.nodeInfo}>
        <Text style={styles.nodeName}>{node.node_name.toUpperCase()}</Text>
        <Text style={styles.nodeSync}>LAST SYNC: {formatSmartTime(node.last_sync)}</Text>
      </View>
      <View style={[styles.activeStatus, { backgroundColor: node.is_active ? '#00FF9922' : '#FF339922' }]}>
        <View style={[styles.statusDotSmall, { backgroundColor: node.is_active ? '#00FF99' : '#FF3399' }]} />
        <Text style={[styles.statusTextSmall, { color: node.is_active ? '#00FF99' : '#FF3399' }]}>
          {node.is_active ? 'ACTIVE' : 'OFFLINE'}
        </Text>
      </View>
      <TouchableOpacity onPress={onDisconnect} style={styles.nodeAction}>
        <Ionicons name="close-outline" size={20} color="rgba(255,255,255,0.3)" />
      </TouchableOpacity>
    </View>
  );
};

const FrequencyPulseScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { colors, isDark, vibe } = useTheme();
  const isMiniPlayerVisible = useRadioStore(state => state.isMiniPlayerVisible);
  const user = useAuthStore(state => state?.user);
  const notifications = useNotificationStore(state => state?.notifications ?? []);
  const loading = useNotificationStore(state => state?.loading ?? false);
  const fetchNotifications = useNotificationStore(state => state?.fetchNotifications);
  const markAsRead = useNotificationStore(state => state?.markAsRead);
  const subscribeToNotifications = useNotificationStore(state => state?.subscribeToNotifications);
  const unreadCount = useNotificationStore(state => state?.unreadCount ?? 0);

  const nodes = useFrequencyStore(state => state?.nodes ?? []);
  const fetchNodes = useFrequencyStore(state => state?.fetchNodes);
  const disconnectNode = useFrequencyStore(state => state?.disconnectNode);
  
  const [activeFilter, setActiveFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  
  // Calculate Frequency Intensity (0.0 to 1.0)
  const intensity = Math.min(1.0, (unreadCount / 10) + (notifications.length > 0 ? 0.2 : 0));

  useEffect(() => {
    if (user?.id) {
      fetchNotifications(user.id);
      fetchNodes(user.id);
      const subscription = subscribeToNotifications(user.id);
      
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }).start();

      return () => {
        subscription?.unsubscribe();
      };
    }
  }, [user?.id]);

  const filters = [
    { id: 'all', label: 'ALL PULSES', icon: 'pulse' },
    { id: 'nodes', label: 'MY NODES', icon: 'hardware-chip' },
    { id: 'like', label: 'LIKES', icon: 'heart' },
    { id: 'follow', label: 'FOLLOWS', icon: 'person-add' },
  ];

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      fetchNotifications(user?.id),
      fetchNodes(user?.id)
    ]);
    setRefreshing(false);
  };

  const filteredNotifications = notifications.filter(n => {
    if (activeFilter === 'all') return true;
    if (activeFilter === 'nodes') return false; // Handled separately
    return n.type === activeFilter;
  });

  const renderNotification = ({ item }) => (
    <TouchableOpacity 
      style={[
        styles.notificationCard, 
        { 
          backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)', 
          borderColor: item.is_read ? colors.border : vibe.primary + '44',
          borderWidth: item.is_read ? 1 : 2
        }
      ]}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (!item.is_read) markAsRead(item.id);
        
        if (item.video_id) {
          navigation.navigate('MainTabs', { 
            screen: 'Home', 
            params: { initialVideoId: item.video_id } 
          });
        }
      }}
    >
      <BlurView intensity={isDark ? 5 : 20} tint={isDark ? "dark" : "light"} style={styles.cardBlur}>
        <View style={styles.cardHeader}>
          <View style={styles.avatarWrapper}>
            <Image source={{ uri: item.actor?.avatar_url || 'https://via.placeholder.com/150' }} style={styles.avatar} />
            <View style={[styles.typeBadge, { backgroundColor: item.type === 'like' ? '#FF3399' : item.type === 'follow' ? '#00CCFF' : '#7B2FFF' }]}>
              <Ionicons name={item.type === 'like' ? 'heart' : item.type === 'follow' ? 'person-add' : 'chatbubble'} size={10} color="#fff" />
            </View>
          </View>
          <View style={styles.cardContent}>
            <Text style={[styles.notificationText, { color: colors.textPrimary }]}>
              <Text style={[styles.userName, { color: '#00CCFF' }]}>{item.actor?.username || 'Twin User'}</Text> {item.message || item.content}
            </Text>
            <Text style={[styles.timeText, { color: 'rgba(255,255,255,0.4)' }]}>{getTimeAgo(item.created_at)}</Text>
          </View>
          {item.video?.thumbnail_url && (
            <Image source={{ uri: item.video.thumbnail_url }} style={styles.videoThumb} />
          )}
        </View>
        {item.type === 'follow' && (
          <View style={styles.actionRow}>
            <TouchableOpacity 
              style={[styles.followBtn, { backgroundColor: vibe.primary }]}
              onPress={() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)}
            >
              <Text style={styles.followBtnText}>{i18n.t('sync_back')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.ignoreBtn, { borderColor: colors.border }]}>
              <Text style={[styles.ignoreBtnText, { color: colors.textMuted }]}>{i18n.t('view_profile')}</Text>
            </TouchableOpacity>
          </View>
        )}
      </BlurView>
    </TouchableOpacity>
  );

  const renderContent = () => {
    if (activeFilter === 'nodes') {
      return (
        <ScrollView style={styles.nodesSection} showsVerticalScrollIndicator={false}>
          <Text style={styles.sectionHeader}>{i18n.t('synchronized_nodes')}</Text>
          {nodes.map(node => (
            <NodeItem 
              key={node.id} 
              node={node} 
              onDisconnect={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                disconnectNode(user.id, node.id);
              }}
            />
          ))}
          {nodes.length === 0 && (
            <View style={styles.emptyContainer}>
              <Ionicons name="hardware-chip-outline" size={48} color="rgba(255,255,255,0.1)" />
              <Text style={styles.emptyText}>{i18n.t('no_frequency_nodes_detected')}</Text>
            </View>
          )}
          <View style={{ height: insets.bottom + (isMiniPlayerVisible ? 220 : 100) }} />
        </ScrollView>
      );
    }

    return (
      <FlashList
        data={filteredNotifications}
        estimatedItemSize={120}
        keyExtractor={item => item.id}
        renderItem={renderNotification}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + (isMiniPlayerVisible ? 220 : 100) }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={handleRefresh} 
            tintColor={vibe.primary}
          />
        }
        ListHeaderComponent={() => (
          <View style={styles.neuralHeader}>
            <LinearGradient
              colors={['rgba(255, 51, 153, 0.1)', 'transparent']}
              style={styles.neuralGlow}
            />
            <View style={styles.dateBadge}>
              <Text style={[styles.dateText, { color: '#FF3399' }]}>
                {new Date().toLocaleDateString('en-US', { month: 'long', day: '2-digit', year: 'numeric' }).toUpperCase()}
              </Text>
            </View>
            <View style={styles.headerStatsRow}>
              <View style={styles.headerStatNode}>
                <Text style={[styles.headerStatValue, { color: '#fff' }]}>{unreadCount}</Text>
                <Text style={[styles.headerStatLabel, { color: 'rgba(255,255,255,0.4)' }]}>{i18n.t('new_pulses')}</Text>
              </View>
              <View style={styles.headerStatDivider} />
              <View style={styles.headerStatNode}>
                <Text style={[styles.headerStatValue, { color: '#fff' }]}>{notifications.length}</Text>
                <Text style={[styles.headerStatLabel, { color: 'rgba(255,255,255,0.4)' }]}>{i18n.t('total_pulses')}</Text>
              </View>
            </View>
          </View>
        )}
        ListEmptyComponent={() => (
          <View style={styles.emptyContainer}>
            <Ionicons name="pulse" size={64} color="rgba(255,255,255,0.1)" />
            <Text style={[styles.emptyText, { color: 'rgba(255,255,255,0.4)' }]}>{i18n.t('no_frequency_pulses_detected')}</Text>
          </View>
        )}
      />
    );
  };

  const getTimeAgo = (date) => {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + "y ago";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + "mo ago";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + "d ago";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + "h ago";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + "m ago";
    return Math.floor(seconds) + "s ago";
  };

  const headerHeight = insets.top + 180;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={isDark ? ['#000', '#0a0a0a', '#000'] : ['#FDFDFF', '#F5F7FA']}
        style={StyleSheet.absoluteFill}
      />

      <Animated.View style={[styles.header, { height: headerHeight, paddingTop: insets.top }]}>
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: '#fff' }]}>
            FREQUENCY <Text style={{ color: vibe.primary }}>{i18n.t('hub')}</Text>
          </Text>
          <TouchableOpacity 
            style={styles.headerAction}
            onPress={() => {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
              // Clear unread?
            }}
          >
            <Ionicons name="checkmark-done-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        <EngagementNodes notifications={notifications} />

        <View style={styles.pulseControlRow}>
          <NeuralPulseVisualizer intensity={intensity} />
          <View style={styles.intensityCounter}>
            <Text style={[styles.intensityValue, { color: intensity > 0.5 ? '#FF3399' : '#00CCFF' }]}>
              {Math.round(intensity * 100)}%
            </Text>
            <Text style={[styles.intensityLabel, { color: colors.textMuted }]}>{i18n.t('neural_intensity')}</Text>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {filters.map((filter) => (
            <TouchableOpacity 
              key={filter.id} 
              style={[
                styles.filterTab, 
                activeFilter === filter.id && { backgroundColor: 'rgba(0, 204, 255, 0.1)', borderColor: '#00CCFF' }
              ]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setActiveFilter(filter.id);
              }}
            >
              <Ionicons 
                name={filter.icon} 
                size={14} 
                color={activeFilter === filter.id ? '#00CCFF' : 'rgba(255,255,255,0.4)'} 
              />
              <Text style={[
                styles.filterText, 
                { color: activeFilter === filter.id ? '#00CCFF' : 'rgba(255,255,255,0.4)' }
              ]}>
                {filter.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </Animated.View>

      {renderContent()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
    zIndex: 10,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  nodesOverlay: {
    height: 30,
    marginBottom: 10,
    position: 'relative',
  },
  engagementNode: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 3,
  },
  pulseControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    paddingHorizontal: 10,
  },
  visualizerContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 40,
    gap: 4,
  },
  visualizerBar: {
    width: 3,
    borderRadius: 2,
  },
  intensityCounter: {
    alignItems: 'flex-end',
  },
  intensityValue: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1,
  },
  intensityLabel: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: -2,
  },
  filterScroll: {
    paddingRight: 20,
    paddingBottom: 16,
  },
  filterTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'transparent',
    marginRight: 10,
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  filterText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  listContent: {
    padding: 20,
  },
  notificationCard: {
    borderRadius: 24,
    marginBottom: 12,
    overflow: 'hidden',
  },
  cardBlur: {
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: 16,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 20,
    backgroundColor: '#333',
  },
  typeBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#000',
  },
  cardContent: {
    flex: 1,
  },
  notificationText: {
    fontSize: 14,
    lineHeight: 20,
  },
  userName: {
    fontWeight: '900',
  },
  timeText: {
    fontSize: 11,
    marginTop: 4,
    fontWeight: '600',
  },
  videoThumb: {
    width: 44,
    height: 60,
    borderRadius: 8,
    marginLeft: 12,
    backgroundColor: '#111',
  },
  actionRow: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 10,
  },
  followBtn: {
    flex: 1,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  followBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  ignoreBtn: {
    flex: 1,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  ignoreBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  neuralHeader: {
    paddingVertical: 20,
    alignItems: 'center',
    position: 'relative',
    marginBottom: 20,
  },
  neuralGlow: {
    position: 'absolute',
    top: -20,
    left: -20,
    right: -20,
    bottom: -20,
  },
  headerStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
  },
  headerStatNode: {
    alignItems: 'center',
  },
  headerStatValue: {
    fontSize: 18,
    fontWeight: '900',
  },
  headerStatLabel: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 2,
  },
  headerStatDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  dateBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  dateText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
  },
  emptyContainer: {
    paddingVertical: 100,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 20,
    opacity: 0.6,
  },
  nodesSection: {
    padding: 20,
  },
  nodeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    marginBottom: 12,
  },
  nodeIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  nodeInfo: {
    flex: 1,
  },
  nodeName: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  nodeSync: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 8,
    fontWeight: '700',
    marginTop: 2,
  },
  activeStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginRight: 12,
  },
  statusDotSmall: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginRight: 4,
  },
  statusTextSmall: {
    fontSize: 8,
    fontWeight: '900',
  },
  nodeAction: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionHeader: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 20,
    marginTop: 10,
  },
});

export default FrequencyPulseScreen;
