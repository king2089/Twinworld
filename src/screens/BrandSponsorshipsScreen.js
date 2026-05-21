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

const BrandSponsorshipsScreen = ({ navigation }) => {
  const { colors, isDark } = useTheme();
  const { user, profile } = useAuthStore();
  const { 
    sponsorshipOffers, 
    sponsorshipApplications,
    fetchSponsorshipOffers,
    fetchSponsorshipApplications,
    applyForSponsorship,
    loading
  } = useCreatorStore();

  React.useEffect(() => {
    fetchSponsorshipOffers();
    if (user?.id) {
      fetchSponsorshipApplications(user.id);
    }
  }, [user?.id]);

  const handleApply = async (offerId) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const result = await applyForSponsorship(offerId);
    if (result.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      alert('Neural match failed: ' + result.error);
    }
  };

  const getApplicationStatus = (offerId) => {
    return sponsorshipApplications.find(a => a.offer_id === offerId)?.status;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={profile?.artist_mode_active 
          ? ['#FF3399', '#7B2FFF', '#00CCFF'] 
          : (isDark ? ['#0f0f0f', '#000'] : ['#FDFDFF', '#F5F7FA'])}
        style={StyleSheet.absoluteFill}
        start={{x: 0, y: 0}}
        end={{x: 1, y: 1}}
      />
      {!!profile?.artist_mode_active && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.3)' }]} />
      )}
      
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>{i18n.t('brand_sponsorships')}</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <View style={styles.heroSection}>
            <LinearGradient
              colors={['#00CCFF', '#7B2FFF']}
              style={styles.heroGradient}
            >
              <MaterialCommunityIcons name="star" size={48} color="#fff" />
              <Text style={styles.heroTitle}>{i18n.t('global_partners')}</Text>
              <Text style={styles.heroSubtitle}>{i18n.t('monetize_your_influence_with_world_class')}</Text>
            </LinearGradient>
          </View>

          <View style={styles.statsRow}>
            <BlurView intensity={20} tint={isDark ? "dark" : "light"} style={styles.activeCard}>
              <Text style={[styles.activeLabel, { color: colors.textMuted }]}>{i18n.t('active_applications')}</Text>
              <Text style={[styles.activeValue, { color: colors.textPrimary }]}>
                {sponsorshipApplications.filter(a => a.status !== 'rejected').length}
              </Text>
              <Text style={[styles.activeSub, { color: '#00CCFF' }]}>
                ${sponsorshipApplications
                  .filter(a => a.status === 'approved' || a.status === 'pending')
                  .reduce((acc, curr) => acc + Number(curr.offer?.offer_amount || 0), 0)
                  .toLocaleString()} Potential Value
              </Text>
            </BlurView>
          </View>

          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>{i18n.t('available_offers')}</Text>
          {sponsorshipOffers.map((deal) => {
            const status = getApplicationStatus(deal.id);
            const isApplied = !!status;

            return (
              <TouchableOpacity 
                key={deal.id} 
                style={[styles.dealCard, { backgroundColor: colors.surface, borderColor: isApplied ? colors.primary : colors.border }]}
                disabled={isApplied}
                onPress={() => handleApply(deal.id)}
              >
                <View style={[styles.dealIcon, { backgroundColor: isApplied ? colors.primary + '22' : 'rgba(0, 204, 255, 0.1)' }]}>
                  <MaterialCommunityIcons 
                    name={deal.offer_type === 'Ambassador' ? 'lightning-bolt' : 'star'} 
                    size={24} 
                    color={isApplied ? colors.primary : "#00CCFF"} 
                  />
                </View>
                <View style={styles.dealInfo}>
                  <Text style={[styles.brandName, { color: colors.textPrimary }]}>{deal.brand_name}</Text>
                  <Text style={[styles.dealType, { color: colors.textMuted }]}>{deal.offer_type}</Text>
                </View>
                <View style={styles.dealRight}>
                  {isApplied ? (
                    <View style={[styles.statusBadge, { backgroundColor: status === 'approved' ? '#34C75922' : '#FFD70022' }]}>
                      <Text style={[styles.statusText, { color: status === 'approved' ? '#34C759' : '#FFD700' }]}>
                        {status.toUpperCase()}
                      </Text>
                    </View>
                  ) : (
                    <>
                      <Text style={[styles.offerAmount, { color: '#00CCFF' }]}>${Number(deal.offer_amount).toLocaleString()}</Text>
                      <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
                    </>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}

          <View style={styles.kitCard}>
            <LinearGradient
              colors={['rgba(255,255,255,0.05)', 'transparent']}
              style={styles.kitGradient}
            >
              <Text style={[styles.kitTitle, { color: colors.textPrimary }]}>{i18n.t('media_kit')}</Text>
              <Text style={[styles.kitDesc, { color: colors.textMuted }]}>{i18n.t('your_neural_analytics_are_automatically_')}</Text>
              <TouchableOpacity style={[styles.kitBtn, { backgroundColor: colors.primary }]}>
                <Text style={styles.kitBtnText}>{i18n.t('view_media_kit')}</Text>
              </TouchableOpacity>
            </LinearGradient>
          </View>

          <TouchableOpacity 
            style={styles.findBtn}
            onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
          >
            <LinearGradient
              colors={['#00CCFF', '#0099FF']}
              style={styles.findGradient}
            >
              <Text style={styles.findText}>{i18n.t('explore_marketplace')}</Text>
              <Ionicons name="search" size={20} color="#fff" />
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
    textAlign: 'center'
  },
  statsRow: {
    marginBottom: 24,
  },
  activeCard: {
    padding: 24,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
  },
  activeLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
    letterSpacing: 1,
  },
  activeValue: {
    fontSize: 36,
    fontWeight: '900',
    marginBottom: 8,
  },
  activeSub: {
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
  dealCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 12,
  },
  dealIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  dealInfo: {
    flex: 1,
  },
  brandName: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  dealType: {
    fontSize: 12,
    marginTop: 2,
  },
  dealRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  offerAmount: {
    fontSize: 16,
    fontWeight: '800',
  },
  kitCard: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 32,
    marginTop: 12,
  },
  kitGradient: {
    padding: 24,
  },
  kitTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
  },
  kitDesc: {
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 20,
  },
  kitBtn: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  kitBtnText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  findBtn: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  findGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    gap: 12,
  },
  findText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  }
});

export default BrandSponsorshipsScreen;
