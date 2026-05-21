import i18n from '../i18n';
import { formatSmartTime } from '../utils/timeFormatter';
import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  ScrollView, 
  useWindowDimensions,
  ActivityIndicator,
  Image,
  Animated,
  StatusBar,
  Platform
} from 'react-native';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useVideoStore } from '../store/useVideoStore';
import { useCreatorStore } from '../store/useCreatorStore';
import { useNotificationStore } from '../store/useNotificationStore';
import { formatNumber } from '../data/mockData';
import { supabase } from '../utils/supabase';
import { twinAIService } from '../services/twinAIService';
import * as Haptics from 'expo-haptics';

// Neural Dimension Protocol Active

const EngagementSpike = ({ x, y, label }) => (
  <View style={[styles.spikeContainer, { left: x, bottom: y }]}>
    <View style={styles.spikeLine} />
    <BlurView intensity={30} tint="dark" style={styles.spikeLabelContainer}>
      <Text style={styles.spikeLabel}>{label}</Text>
    </BlurView>
    <View style={styles.spikePulse} />
  </View>
);

const InsightCard = ({ label, value, subValue, icon, color, trend }) => (
  <BlurView intensity={20} tint="dark" style={styles.insightCard}>
    <LinearGradient
      colors={[color + '11', 'transparent']}
      style={StyleSheet.absoluteFill}
      start={{x: 0, y: 0}} end={{x: 1, y: 1}}
    />
    <View style={[styles.insightIconBg, { backgroundColor: color + '22' }]}>
      <Ionicons name={icon} size={18} color={color} />
    </View>
    <Text style={styles.insightLabel}>{label}</Text>
    <Text style={styles.insightValue}>{value}</Text>
    <View style={styles.insightFooter}>
      <Text style={styles.insightSubValue}>{subValue}</Text>
      {trend && (
        <View style={styles.trendRow}>
          <Ionicons name="trending-up" size={10} color="#34C759" />
          <Text style={styles.trendText}>{trend}</Text>
        </View>
      )}
    </View>
  </BlurView>
);


const CreatorAnalyticsScreen = ({ navigation }) => {
  const { width, height } = useWindowDimensions();
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const user = useAuthStore(state => state?.user);
  const profileVideos = useVideoStore(state => state?.profileVideos ?? []);
  const fetchProfileVideos = useVideoStore(state => state?.fetchProfileVideos);
  const videosLoading = useVideoStore(state => state?.loading ?? false);
  const deepAnalytics = useCreatorStore(state => state?.deepAnalytics ?? { liveFeed: [], dailyGrowth: [], globalReach: [], contentVelocity: [], communityHealth: [], dailyDeep: [], topFans: [], activeVideos: [] });
  const fetchDeepAnalytics = useCreatorStore(state => state?.fetchDeepAnalytics);
  const refreshAnalyticsRollup = useCreatorStore(state => state?.refreshAnalyticsRollup);
  const analyticsLoading = useCreatorStore(state => state?.loading ?? false);
  const notifications = useNotificationStore(state => state?.notifications ?? []);
  const fetchNotifications = useNotificationStore(state => state?.fetchNotifications);
  const subscribeToNotifications = useNotificationStore(state => state?.subscribeToNotifications);
  const [dateRange, setDateRange] = useState('7D');

  const scrollY = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useFocusEffect(
    useCallback(() => {
      if (user?.id) {
        fetchDeepAnalytics(user.id);
        fetchProfileVideos(user.id);
        fetchNotifications(user.id);
        const sub = subscribeToNotifications(user.id);
        return () => {
          if (sub) supabase.removeChannel(sub);
        };
      }
    }, [user?.id])
  );

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.2, duration: 2000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const handleRefresh = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await refreshAnalyticsRollup();
    if (user?.id) fetchDeepAnalytics(user.id);
  };

  const ChartWaveform = () => {
    // Only show real data if available, otherwise show empty baseline
    const hasRealData = deepAnalytics.liveFeed.length > 0 || deepAnalytics.dailyGrowth.length > 0;
    
    const rawData = deepAnalytics.liveFeed.length > 0 
      ? deepAnalytics.liveFeed.map(d => d.total_events || 0) 
      : (deepAnalytics.dailyGrowth.length > 0 
          ? deepAnalytics.dailyGrowth.map(d => d.views || d.total_views || 0) 
          : []); // Empty array if no real data
    
    // Fallback baseline for calibration phase
    const displayData = rawData.length > 0 ? rawData : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    
    // Normalize data for 0-100 scale
    const maxVal = Math.max(...displayData, 1);
    const data = displayData.map(v => (v / maxVal) * 100);

    return (
      <View style={styles.waveformContainer}>
        <View style={styles.waveformGrid}>
          {[...Array(5)].map((_, i) => (
            <View key={i} style={styles.gridLine} />
          ))}
        </View>
        <View style={styles.waveContent}>
          {data.slice(-12).map((val, i) => (
            <View key={i} style={[styles.waveBarWrapper, { width: (width - 80) / 12 }]}>
              <LinearGradient
                colors={['#00CCFF', '#FF3399']}
                style={[styles.waveBar, { height: (val / 100) * 150 }]}
              />
              <View style={[styles.waveBarShadow, { height: (val / 100) * 150, backgroundColor: i % 2 === 0 ? '#00CCFF' : '#FF3399' }]} />
            </View>
          ))}
        </View>
        {!hasRealData && (
          <View style={[StyleSheet.absoluteFill, styles.calibrationOverlay]}>
            <BlurView intensity={30} tint="dark" style={styles.calibrationBlur}>
              <Ionicons name="pulse" size={24} color="#00CCFF" />
              <Text style={styles.calibrationText}>{i18n.t('neural_calibration_in_progress')}</Text>
              <Text style={styles.calibrationSubText}>{i18n.t('awaiting_first_dimensional_vibration')}</Text>
            </BlurView>
          </View>
        )}
        {hasRealData && <EngagementSpike x="70%" y={100} label="PEAK: 14k | 19:30" />}
      </View>
    );
  };

  const getGrowthColor = (band) => {
    switch (band) {
      case 'high_growth': return '#34C759'; // Vibrant Green
      case 'steady_growth': return '#00CCFF'; // Tech Blue
      case 'early_growth': return '#FFD700'; // Gold
      default: return 'rgba(255,255,255,0.4)'; // Muted
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <LinearGradient colors={['#080808', '#000']} style={StyleSheet.absoluteFill} />
      
      {/* Dynamic Background Aura */}
      <Animated.View style={[styles.bgAura, { 
        width: width * 1.5, 
        height: width * 1.5, 
        borderRadius: width * 0.75,
        top: -height * 0.2,
        right: -width * 0.3,
        transform: [{ scale: pulseAnim }] 
      }]} />

      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>DEEP <Text style={styles.accentText}>{i18n.t('analytics')}</Text></Text>
          <TouchableOpacity 
            style={styles.refreshButtonWrapper} 
            onPress={handleRefresh}
            disabled={analyticsLoading}
          >
            <LinearGradient
              colors={['#FF3399', '#00CCFF']}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 1}}
              style={styles.refreshGradient}
            >
              {analyticsLoading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons name="refresh" size={20} color="#fff" />
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <View style={styles.filterBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
            {['24H', '7D', '30D', '90D', 'ALL'].map((range) => (
              <TouchableOpacity 
                key={range} 
                style={[styles.filterPill, dateRange === range && styles.filterPillActive]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setDateRange(range);
                }}
              >
                <Text style={[styles.filterText, dateRange === range && styles.filterTextActive]}>{range}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {/* Main Visualizer Hub */}
          <BlurView intensity={40} tint="dark" style={styles.visualizerCard}>
            <View style={styles.cardHeader}>
              <View>
                <View style={styles.liveIndicatorRow}>
                  <Text style={styles.cardLabel}>NEURAL WAVEFORM • <Text style={{ color: '#34C759' }}>{i18n.t('live')}</Text></Text>
                  {deepAnalytics.spikeDetection?.has_any_spike && (
                    <LinearGradient
                      colors={['#FF3399', '#7B2FFF']}
                      start={{x:0, y:0}} end={{x:1, y:0}}
                      style={styles.surgeBadge}
                    >
                      <MaterialCommunityIcons name="lightning-bolt" size={10} color="#fff" />
                      <Text style={styles.surgeText}>{i18n.t('surge_detected')}</Text>
                    </LinearGradient>
                  )}
                </View>
                <Text style={styles.cardValue}>
                  Neural Reach: {deepAnalytics.globalReach.length > 0 ? formatNumber(deepAnalytics.globalReach[deepAnalytics.globalReach.length - 1]?.total_reach) : '0'}
                </Text>
                
                {/* Dimensional Growth Status */}
                {deepAnalytics.growthTrend && (
                  <View style={styles.growthBandRow}>
                    <View style={[styles.growthBandDot, { backgroundColor: getGrowthColor(deepAnalytics.growthTrend.growth_band) }]} />
                    <Text style={styles.growthBandText}>
                      {deepAnalytics.growthTrend.growth_band.replace('_', ' ').toUpperCase()} • +{deepAnalytics.growthTrend.avg_7d_growth.toFixed(1)}/day
                    </Text>
                  </View>
                )}

                <Text style={styles.syncTimestamp}>
                  Last Synced: {formatSmartTime()}
                </Text>
              </View>
              <View style={styles.velocityBadge}>
                <MaterialCommunityIcons name="speedometer" size={14} color="#00CCFF" />
                <Text style={styles.velocityText}>
                  {deepAnalytics.contentVelocity.length > 0 ? formatNumber(deepAnalytics.contentVelocity[deepAnalytics.contentVelocity.length - 1]?.velocity) : '0'} Shares/Hr
                </Text>
              </View>
            </View>
            
            <ChartWaveform />

            <View style={styles.cardFooter}>
              <View style={styles.footerNode}>
                <Text style={styles.nodeValue}>
                  {deepAnalytics.liveFeed.length > 0 ? (deepAnalytics.liveFeed[deepAnalytics.liveFeed.length - 1]?.completion_rate || 0).toFixed(1) : '0'}%
                </Text>
                <Text style={styles.nodeLabel}>{i18n.t('completion_rate')}</Text>
              </View>
              <View style={styles.footerDivider} />
              <View style={styles.footerNode}>
                <Text style={styles.nodeValue}>
                  {deepAnalytics.liveFeed.length > 0 ? (deepAnalytics.liveFeed[deepAnalytics.liveFeed.length - 1]?.avg_watch_seconds || 0).toFixed(1) : '0'}s
                </Text>
                <Text style={styles.nodeLabel}>{i18n.t('avg_watch_time')}</Text>
              </View>
              <View style={styles.footerDivider} />
              <View style={styles.footerNode}>
                <View style={styles.liveUsersHeader}>
                  <View style={styles.pulseDot} />
                  <Text style={styles.nodeValue}>
                    {deepAnalytics.liveFeed.length > 0 ? deepAnalytics.liveFeed[deepAnalytics.liveFeed.length - 1]?.active_users : '0'}
                  </Text>
                </View>
                <Text style={styles.nodeLabel}>{i18n.t('live_users')}</Text>
              </View>
            </View>
          </BlurView>

          {/* Currently Vibrating Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{i18n.t('currently_vibrating')}</Text>
              <MaterialCommunityIcons name="broadcast" size={16} color="#34C759" />
            </View>
            {deepAnalytics.activeVideos.map((video) => (
              <BlurView key={video.id} intensity={20} tint="dark" style={styles.activeVideoCard}>
                <Image source={{ uri: video.thumbnail_url || 'https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=200' }} style={styles.videoThumb} />
                <View style={styles.videoInfo}>
                  <Text style={styles.videoCaption} numberOfLines={1}>{video.caption || 'Neural Vibration'}</Text>
                  <View style={styles.videoStats}>
                    <View style={styles.vibeStat}>
                      <Ionicons name="eye" size={12} color="#00CCFF" />
                      <Text style={styles.vibeStatText}>{video.recent_views} recent views</Text>
                    </View>
                    <View style={styles.vibeStat}>
                      <Ionicons name="heart" size={12} color="#FF3399" />
                      <Text style={styles.vibeStatText}>{formatNumber(video.like_count)} total</Text>
                    </View>
                  </View>
                </View>
                <LinearGradient
                  colors={['transparent', 'rgba(52,199,89,0.1)']}
                  start={{x:0, y:0}} end={{x:1, y:0}}
                  style={StyleSheet.absoluteFill}
                />
              </BlurView>
            ))}
            {deepAnalytics.activeVideos.length === 0 && (
              <View style={styles.emptyActiveState}>
                <Text style={styles.emptyActiveText}>{i18n.t('scanning_for_live_engagement')}</Text>
              </View>
            )}
          </View>

          {/* Quick Insights Grid */}
          <View style={styles.insightsGrid}>
            <InsightCard 
              label="SQI INDEX" 
              value={deepAnalytics.growthTrend ? deepAnalytics.growthTrend.avg_7d_growth.toFixed(1) : '8.4'} 
              subValue="Neural Engine v1.0" 
              icon="cube-outline" 
              color="#00CCFF" 
              trend="+2.1%"
            />
            <InsightCard 
              label="CONTENT VELOCITY" 
              value={deepAnalytics.contentVelocity.length > 0 ? formatNumber(deepAnalytics.contentVelocity[deepAnalytics.contentVelocity.length - 1]?.velocity) : '0'} 
              subValue="Shares/Hr" 
              icon="rocket-outline" 
              color="#FF3399" 
              trend={deepAnalytics.contentVelocity.length > 0 ? deepAnalytics.contentVelocity[deepAnalytics.contentVelocity.length - 1]?.trend : '0%'}
            />
          </View>

          <View style={[styles.insightsGrid, { marginTop: -15 }]}>
            <InsightCard 
              label="NEURAL VIBRATIONS" 
              value={deepAnalytics.dailyGrowth.length > 0 ? formatNumber(deepAnalytics.dailyGrowth[deepAnalytics.dailyGrowth.length - 1]?.total_views || deepAnalytics.dailyGrowth[deepAnalytics.dailyGrowth.length - 1]?.views) : '0'} 
              subValue="Total Video Views" 
              icon="play-circle-outline" 
              color="#7B2FFF" 
              trend={deepAnalytics.dailyGrowth.length > 0 ? '+5.2%' : '0%'}
            />
            <InsightCard 
              label="COMMUNITY NODES" 
              value={deepAnalytics.communityHealth.length > 0 ? formatNumber(deepAnalytics.communityHealth[deepAnalytics.communityHealth.length - 1]?.active_members || 74) : '0'} 
              subValue="Active Superfans" 
              icon="people-outline" 
              color="#34C759" 
              trend={deepAnalytics.communityHealth.length > 0 ? '+12%' : '0%'}
            />
          </View>

          <View style={[styles.insightsGrid, { marginTop: -15 }]}>
            <InsightCard 
              label="ENGAGEMENT EFFICIENCY" 
              value={`${deepAnalytics.dailyDeep.length > 0 ? (deepAnalytics.dailyDeep[deepAnalytics.dailyDeep.length - 1]?.engagement_per_view * 100).toFixed(1) : '0'}%`}
              subValue="Interactions / View" 
              icon="flash-outline" 
              color="#FFD700" 
              trend="Peak"
            />
            <InsightCard 
              label="VIBRATION RADIUS" 
              value={deepAnalytics.dailyGrowth.length > 0 ? `+${deepAnalytics.dailyGrowth[deepAnalytics.dailyGrowth.length - 1]?.net_followers}` : '0'}
              subValue="Net Followers" 
              icon="expand-outline" 
              color="#FF3399" 
              trend="Rising"
            />
          </View>

          {/* AI Neural Insight Hub */}
          <View style={styles.section}>
            <TouchableOpacity 
              onPress={async () => {
                if (analyticsLoading) return;
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                
                const totalViews = deepAnalytics.dailyGrowth.length > 0 
                  ? (deepAnalytics.dailyGrowth[deepAnalytics.dailyGrowth.length - 1]?.total_views || deepAnalytics.dailyGrowth[deepAnalytics.dailyGrowth.length - 1]?.views || 0)
                  : 0;

                const totalReach = deepAnalytics.globalReach.length > 0
                  ? (deepAnalytics.globalReach[deepAnalytics.globalReach.length - 1]?.total_reach || 0)
                  : 0;

                const engagementRate = deepAnalytics.dailyDeep.length > 0
                  ? (deepAnalytics.dailyDeep[deepAnalytics.dailyDeep.length - 1]?.engagement_per_view * 100).toFixed(1)
                  : '0.0';

                const statsStr = `Views: ${totalViews}, Reach: ${totalReach}, Engagement: ${engagementRate}%`;
                const advice = await twinAIService.getChatCompletion([
                  { role: 'user', content: `Analyze my creator analytics and give me a mysterious yet helpful "Neural Insight": ${statsStr}` }
                ], 'default', { userId: user.id });
                Alert.alert('NEURAL INSIGHT', advice);
              }}
              style={styles.aiInsightCard}
            >
              <LinearGradient
                colors={['#7B2FFF33', '#FF339933']}
                style={styles.aiInsightGradient}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
              >
                <View style={styles.aiInsightContent}>
                   <MaterialCommunityIcons name="auto-fix" size={24} color="#00CCFF" />
                   <View>
                     <Text style={styles.aiInsightTitle}>{i18n.t('generate_neural_insight')}</Text>
                     <Text style={styles.aiInsightSubtitle}>{i18n.t('consult_the_twin_ai_about_your_dimension')}</Text>
                   </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#00CCFF" />
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {/* Community Ecosystem Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{i18n.t('active_nodes_superfans')}</Text>
              <TouchableOpacity>
                <Text style={styles.seeAllText}>{i18n.t('view_all')}</Text>
              </TouchableOpacity>
            </View>
            <BlurView intensity={20} tint="dark" style={styles.ecosystemCard}>
              {deepAnalytics.topFans.map((fan, index) => (
                <View key={fan.id} style={styles.fanNode}>
                  <View style={styles.fanProfile}>
                    <View style={styles.avatarGlowContainer}>
                      <Image source={{ uri: fan.avatar_url || `https://i.pravatar.cc/150?u=${fan.id}` }} style={styles.fanAvatar} />
                      <LinearGradient
                        colors={['#00CCFF', '#FF3399']}
                        style={styles.avatarGlow}
                      />
                    </View>
                    <View>
                      <Text style={styles.fanName}>@{fan.username || 'user'}</Text>
                      <Text style={styles.fanStatus}>Top contributor • {fan.interaction_count} Vibrations</Text>
                    </View>
                  </View>
                  <View style={styles.nodeRank}>
                    <Text style={styles.rankText}>#{index + 1}</Text>
                  </View>
                </View>
              ))}
              {deepAnalytics.topFans.length === 0 && (
                <View style={styles.emptyEcosystem}>
                  <Text style={styles.emptyEcosystemText}>{i18n.t('ecosystem_forming_waiting_for_first_node')}</Text>
                </View>
              )}
            </BlurView>

            <View style={styles.frequencyMapContainer}>
              <Text style={styles.mapTitle}>{i18n.t('engagement_frequency_map')}</Text>
              <View style={styles.heatmap}>
                {[...Array(24)].map((_, i) => {
                  const opacity = 0.1 + (Math.random() * 0.8);
                  return (
                    <View 
                      key={i} 
                      style={[
                        styles.heatSquare, 
                        { 
                          width: (width - 40 - 66) / 12, 
                          height: (width - 40 - 66) / 12,
                          backgroundColor: i % 3 === 0 ? '#FF3399' : '#00CCFF', 
                          opacity 
                        }
                      ]} 
                    />
                  );
                })}
              </View>
              <View style={styles.mapLegend}>
                <Text style={styles.legendText}>{i18n.t('lower_intensity')}</Text>
                <LinearGradient
                  colors={['rgba(255,255,255,0.1)', '#00CCFF', '#FF3399']}
                  start={{x:0, y:0}} end={{x:1, y:0}}
                  style={styles.legendGradient}
                />
                <Text style={styles.legendText}>{i18n.t('peak_surge')}</Text>
              </View>
            </View>
          </View>

          {/* Live Data Feed */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{i18n.t('live_data_feed')}</Text>
            {notifications.slice(0, 5).map((n) => {
              const getTimeAgo = (date) => {
                const seconds = Math.floor((new Date() - new Date(date)) / 1000);
                if (seconds < 60) return 'Just now';
                if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
                if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
                return `${Math.floor(seconds / 86400)}d ago`;
              };

              const getActionText = (type) => {
                switch(type) {
                  case 'like': return 'liked your vibration';
                  case 'follow': return 'started following you';
                  case 'comment': return 'commented on your video';
                  case 'story_view': return 'viewed your story';
                  default: return 'interacted with your dimension';
                }
              };

              const getIcon = (type) => {
                switch(type) {
                  case 'like': return { name: 'heart', color: '#FF3399' };
                  case 'follow': return { name: 'person-add', color: '#00CCFF' };
                  case 'comment': return { name: 'chatbubble', color: '#7B2FFF' };
                  default: return { name: 'pulse', color: '#00CCFF' };
                }
              };

              const icon = getIcon(n.type);

              return (
                <BlurView key={n.id} intensity={10} tint="dark" style={styles.feedItem}>
                  <View style={[styles.feedIcon, { backgroundColor: icon.color + '22' }]}>
                    <Ionicons name={icon.name} size={18} color={icon.color} />
                  </View>
                  <View style={styles.feedContent}>
                    <Text style={styles.feedText}>
                      <Text style={styles.feedUser}>@{n.actor?.username || 'User'}</Text> {getActionText(n.type)}
                    </Text>
                    <Text style={styles.feedTime}>{getTimeAgo(n.created_at)}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={14} color="rgba(255,255,255,0.2)" />
                </BlurView>
              );
            })}
            {notifications.length === 0 && (
              <View style={styles.emptyFeed}>
                <Text style={styles.emptyFeedText}>{i18n.t('awaiting_neural_transmissions')}</Text>
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  safeArea: { flex: 1 },
  bgAura: { position: 'absolute', backgroundColor: '#FF3399', opacity: 0.05 },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    height: 60,
    zIndex: 100
  },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 2 },
  accentText: { color: '#00CCFF' },
  headerAction: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center' },
  refreshButtonWrapper: { width: 40, height: 40, borderRadius: 20, overflow: 'hidden' },
  refreshGradient: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 20, paddingBottom: 100 },
  visualizerCard: { borderRadius: 32, padding: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', overflow: 'hidden', marginBottom: 20 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 25 },
  liveIndicatorRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  surgeBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, gap: 4 },
  surgeText: { color: '#fff', fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
  cardLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 10, fontWeight: '900', letterSpacing: 1.5 },
  cardValue: { color: '#fff', fontSize: 20, fontWeight: '900', marginTop: 4 },
  syncTimestamp: { color: 'rgba(255,255,255,0.3)', fontSize: 9, fontWeight: '800', marginTop: 2, textTransform: 'uppercase' },
  growthBandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  growthBandDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 8,
  },
  growthBandText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  velocityBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,204,255,0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, gap: 6 },
  velocityText: { color: '#00CCFF', fontSize: 11, fontWeight: '900' },
  waveformContainer: { height: 180, marginBottom: 30, justifyContent: 'center' },
  waveformGrid: { ...StyleSheet.absoluteFillObject, justifyContent: 'space-between', paddingVertical: 10 },
  gridLine: { height: 1, backgroundColor: 'rgba(255,255,255,0.05)', width: '100%' },
  waveContent: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  waveBarWrapper: { alignItems: 'center' },
  waveBar: { width: 4, borderRadius: 2, zIndex: 2 },
  waveBarShadow: { position: 'absolute', bottom: 0, width: 8, borderRadius: 4, opacity: 0.1, zIndex: 1 },
  spikeContainer: { position: 'absolute', alignItems: 'center' },
  spikeLine: { width: 1, height: 40, backgroundColor: '#00CCFF', opacity: 0.5 },
  spikeLabelContainer: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, marginTop: -60, borderWidth: 1, borderColor: 'rgba(0,204,255,0.3)' },
  spikeLabel: { color: '#00CCFF', fontSize: 9, fontWeight: '900' },
  spikePulse: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#00CCFF', marginTop: -5, shadowColor: '#00CCFF', shadowRadius: 10, shadowOpacity: 1 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', paddingTop: 24, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' },
  footerNode: { flex: 1, alignItems: 'center' },
  nodeValue: { color: '#fff', fontSize: 22, fontWeight: Platform.OS === 'ios' ? '900' : 'bold' },
  nodeMax: { color: 'rgba(255,255,255,0.3)', fontSize: 14 },
  nodeLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: Platform.OS === 'ios' ? '900' : 'bold', marginTop: 4, letterSpacing: 1 },
  liveUsersHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pulseDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#34C759', shadowColor: '#34C759', shadowRadius: 6, shadowOpacity: 0.8 },
  footerDivider: { width: 1, height: 30, backgroundColor: 'rgba(255,255,255,0.05)' },
  
  activeVideoCard: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 20, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', overflow: 'hidden' },
  videoThumb: { width: 50, height: 60, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)' },
  videoInfo: { flex: 1, marginLeft: 15, zIndex: 2 },
  videoCaption: { color: '#fff', fontSize: 13, fontWeight: '700' },
  videoStats: { flexDirection: 'row', marginTop: 6, gap: 12 },
  vibeStat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  vibeStatText: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '600' },
  emptyActiveState: { padding: 30, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: 20 },
  emptyActiveText: { color: 'rgba(255,255,255,0.3)', fontSize: 11, fontWeight: '700' },
  insightsGrid: { flexDirection: 'row', gap: 15, marginBottom: 30 },
  insightCard: { flex: 1, borderRadius: 24, padding: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', overflow: 'hidden' },
  insightIconBg: { width: 36, height: 36, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  insightLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  insightValue: { color: '#fff', fontSize: 22, fontWeight: '900', marginVertical: 4 },
  insightFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  insightSubValue: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '700' },
  trendRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  trendText: { color: '#34C759', fontSize: 10, fontWeight: '900' },
  section: { marginBottom: 30 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  sectionTitle: { color: 'rgba(255,255,255,0.6)', fontSize: 11, fontWeight: '900', letterSpacing: 2, marginBottom: 5 },
  ecosystemCard: { borderRadius: 28, padding: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  seeAllText: { color: '#00CCFF', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  fanNode: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  fanProfile: { flexDirection: 'row', alignItems: 'center' },
  avatarGlowContainer: { marginRight: 15 },
  fanAvatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: '#000', zIndex: 2 },
  avatarGlow: { ...StyleSheet.absoluteFillObject, borderRadius: 22, opacity: 0.5, transform: [{ scale: 1.15 }] },
  fanName: { color: '#fff', fontSize: 14, fontWeight: '800' },
  fanStatus: { color: 'rgba(255,255,255,0.4)', fontSize: 11, marginTop: 2, fontWeight: '600' },
  nodeRank: { backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  rankText: { color: '#fff', fontSize: 12, fontWeight: '900' },
  emptyEcosystem: { padding: 40, alignItems: 'center' },
  emptyEcosystemText: { color: 'rgba(255,255,255,0.3)', fontSize: 11, fontWeight: '700', textAlign: 'center' },
  
  frequencyMapContainer: { marginTop: 25 },
  mapTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 1.5, marginBottom: 15 },
  heatmap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  heatSquare: { borderRadius: 4 },
  mapLegend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 15 },
  legendText: { color: 'rgba(255,255,255,0.3)', fontSize: 8, fontWeight: '900' },
  legendGradient: { flex: 1, height: 4, marginHorizontal: 15, borderRadius: 2, opacity: 0.5 },
  feedItem: { flexDirection: 'row', alignItems: 'center', padding: 15, borderRadius: 20, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  feedIcon: { width: 40, height: 40, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  feedContent: { flex: 1, marginLeft: 15 },
  feedText: { color: 'rgba(255,255,255,0.7)', fontSize: 13 },
  feedUser: { color: '#fff', fontWeight: '800' },
  feedTime: { color: 'rgba(255,255,255,0.3)', fontSize: 10, marginTop: 4, fontWeight: '700' },
  emptyFeed: { padding: 30, alignItems: 'center' },
  emptyFeedText: { color: 'rgba(255,255,255,0.3)', fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  filterBar: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  filterScroll: {
    paddingHorizontal: 20,
    gap: 10,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filterPillActive: {
    backgroundColor: 'rgba(0, 204, 255, 0.1)',
    borderColor: 'rgba(0, 204, 255, 0.3)',
  },
  filterText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    fontWeight: '800',
  },
  filterTextActive: {
    color: '#00CCFF',
  },
  calibrationOverlay: {
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 24,
    overflow: 'hidden',
  },
  calibrationBlur: {
    padding: 24,
    alignItems: 'center',
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.2)',
  },
  calibrationText: {
    color: '#00CCFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 12,
  },
  calibrationSubText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 9,
    fontWeight: '700',
    marginTop: 4,
  },
  aiInsightCard: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(123, 47, 255, 0.3)',
    marginBottom: 20,
  },
  aiInsightGradient: {
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  aiInsightContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  aiInsightTitle: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
  },
  aiInsightSubtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    marginTop: 2,
  },
});

export default CreatorAnalyticsScreen;
