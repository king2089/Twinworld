import i18n from '../i18n';
import React from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  ScrollView, 
  Dimensions,
  Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useTheme } from '../hooks/useTheme';
import { useCreatorStore } from '../store/useCreatorStore';
import { useAuthStore } from '../store/useAuthStore';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');

const FanTippingScreen = ({ navigation }) => {
  const { colors, isDark } = useTheme();
  const { user } = useAuthStore();
  const { 
    tippingStats, 
    topSupporters, 
    fetchTippingStats, 
    fetchTopSupporters 
  } = useCreatorStore();

  React.useEffect(() => {
    if (user?.id) {
      fetchTippingStats(user.id);
      fetchTopSupporters(user.id);
    }
  }, [user?.id]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={isDark ? ['#0f0f0f', '#000'] : ['#FDFDFF', '#F5F7FA']}
        style={StyleSheet.absoluteFill}
      />
      
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>{i18n.t('fan_tipping_1')}</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <View style={styles.heroSection}>
            <LinearGradient
              colors={['#FF3399', '#7B2FFF']}
              style={styles.heroGradient}
            >
              <MaterialCommunityIcons name="heart" size={48} color="#fff" />
              <Text style={styles.heroTitle}>{i18n.t('direct_support')}</Text>
              <Text style={styles.heroSubtitle}>{i18n.t('your_community_is_syncing_with_your_node')}</Text>
            </LinearGradient>
          </View>

          <View style={styles.statsRow}>
            <BlurView intensity={20} tint={isDark ? "dark" : "light"} style={styles.totalCard}>
              <Text style={[styles.totalLabel, { color: colors.textMuted }]}>{i18n.t('total_tips')}</Text>
              <Text style={[styles.totalValue, { color: colors.textPrimary }]}>
                ${tippingStats?.total?.toFixed(2) || '0.00'}
              </Text>
              <Text style={[styles.totalSub, { color: '#34C759' }]}>
                {tippingStats?.growth > 0 ? `+${tippingStats.growth}%` : 'Neural Sync Stable'}
              </Text>
            </BlurView>
          </View>

          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>{i18n.t('top_supporters')}</Text>
          {topSupporters.length > 0 ? (
            topSupporters.map((fan) => (
              <View key={fan.id} style={[styles.fanRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Image source={{ uri: fan.avatar_url || 'https://i.pravatar.cc/150' }} style={styles.fanAvatar} />
                <View style={styles.fanInfo}>
                  <Text style={[styles.fanName, { color: colors.textPrimary }]}>@{fan.username || 'unknown_node'}</Text>
                  <Text style={[styles.fanLevel, { color: colors.textMuted }]}>
                    {fan.total_amount > 100 ? 'Elite Supporter' : 'Dimensional Sync'}
                  </Text>
                </View>
                <Text style={[styles.fanAmount, { color: '#FF3399' }]}>
                  ${fan.total_amount?.toFixed(2)}
                </Text>
              </View>
            ))
          ) : (
            <View style={styles.emptyView}>
              <Ionicons name="heart-outline" size={48} color={colors.textMuted} style={{ opacity: 0.2 }} />
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>{i18n.t('no_direct_support_detected_yet')}</Text>
            </View>
          )}

          <View style={styles.settingsCard}>
            <Text style={[styles.settingsTitle, { color: colors.textPrimary }]}>{i18n.t('tip_settings')}</Text>
            <View style={styles.settingItem}>
              <View>
                <Text style={[styles.settingLabel, { color: colors.textPrimary }]}>{i18n.t('accept_tips')}</Text>
                <Text style={[styles.settingDesc, { color: colors.textMuted }]}>{i18n.t('allow_fans_to_send_direct_support')}</Text>
              </View>
              <Ionicons name="toggle" size={32} color="#34C759" />
            </View>
          </View>

          <TouchableOpacity 
            style={styles.thankBtn}
            onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}
          >
            <LinearGradient
              colors={['#FF3399', '#FF00CC']}
              style={styles.thankGradient}
            >
              <Text style={styles.thankText}>{i18n.t('thank_top_fans')}</Text>
              <Ionicons name="chatbubbles" size={20} color="#fff" />
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
  },
  content: { padding: 20 },
  heroSection: {
    borderRadius: 32,
    overflow: 'hidden',
    marginBottom: 24,
  },
  heroGradient: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#fff',
    marginTop: 16,
    letterSpacing: 2,
  },
  heroSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 4,
    fontWeight: '600',
  },
  statsRow: {
    marginBottom: 24,
  },
  totalCard: {
    padding: 24,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
    letterSpacing: 1,
  },
  totalValue: {
    fontSize: 36,
    fontWeight: '900',
    marginBottom: 8,
  },
  totalSub: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginBottom: 16,
    opacity: 0.6,
  },
  fanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 12,
  },
  fanAvatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    marginRight: 16,
  },
  fanInfo: {
    flex: 1,
  },
  fanName: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  fanLevel: {
    fontSize: 12,
    marginTop: 2,
  },
  fanAmount: {
    fontSize: 16,
    fontWeight: '800',
  },
  settingsCard: {
    backgroundColor: 'rgba(255,255,255,0.02)',
    padding: 24,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 32,
    marginTop: 12,
  },
  settingsTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 20,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  settingDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  thankBtn: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  thankGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    gap: 12,
  },
  thankText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  emptyView: {
    padding: 60,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    borderStyle: 'dashed',
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 16,
    textAlign: 'center',
    opacity: 0.6,
  }
});

export default FanTippingScreen;
