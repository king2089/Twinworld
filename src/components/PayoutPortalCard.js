import i18n from '../i18n';
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';

const PayoutPortalCard = ({
  balance = '0.00',
  cardHolder = 'CREATOR',
  payoutStatus,
  onPrimaryAction,
  onViewLedger,
  onSyncPress,
}) => {
  const { vibe } = useTheme();
  const portal = payoutStatus;

  if (!portal) return null;

  const isReady = portal.status === 'ready';
  const showSync = portal.status === 'pending' && onSyncPress;

  return (
    <View style={styles.container}>
      <TouchableOpacity activeOpacity={0.88} onPress={onPrimaryAction}>
        <BlurView intensity={Platform.OS === 'ios' ? 80 : 40} tint="dark" style={styles.card}>
          <LinearGradient
            colors={['rgba(0, 204, 255, 0.2)', 'rgba(0, 0, 0, 0.55)', 'rgba(255, 51, 153, 0.18)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.cardHeader}>
            <MaterialCommunityIcons name="bank-transfer-out" size={28} color={vibe.primary} />
            <View style={styles.titleRow}>
              <Text style={styles.portalTitle}>{i18n.t(portal.titleKey)}</Text>
              <View style={[styles.statusBadge, { borderColor: portal.badgeColor }]}>
                <Text style={[styles.statusBadgeText, { color: portal.badgeColor }]}>
                  {portal.label}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.balanceSection}>
            <Text style={styles.balanceLabel}>{i18n.t('settled_usd_earnings')}</Text>
            <Text style={styles.balanceValue}>${balance}</Text>
          </View>

          <View style={styles.bodySection}>
            <Text style={styles.headline}>{i18n.t(portal.headlineKey)}</Text>
            <Text style={styles.bodyText}>{i18n.t(portal.bodyKey)}</Text>
            <Text style={styles.disclaimer}>{i18n.t('payout_stripe_disclaimer')}</Text>
          </View>

          <View style={styles.footerRow}>
            <View>
              <Text style={styles.footerLabel}>{i18n.t('account_holder')}</Text>
              <Text style={styles.footerValue}>{cardHolder}</Text>
            </View>
            <MaterialCommunityIcons name={portal.icon} size={32} color="rgba(255,255,255,0.25)" />
          </View>
        </BlurView>
      </TouchableOpacity>

      <View style={styles.actionRow}>
        <TouchableOpacity style={styles.cardAction} onPress={onPrimaryAction}>
          <MaterialCommunityIcons
            name={isReady ? 'cash-fast' : 'link-variant'}
            size={20}
            color={isReady ? '#34C759' : '#635BFF'}
          />
          <Text style={[styles.actionText, isReady && { color: '#34C759' }]}>
            {i18n.t(portal.ctaKey)}
          </Text>
        </TouchableOpacity>
        {showSync ? (
          <TouchableOpacity style={styles.cardAction} onPress={onSyncPress}>
            <MaterialCommunityIcons name="refresh" size={20} color="#FFD700" />
            <Text style={[styles.actionText, { color: '#FFD700' }]}>
              {i18n.t('sync_payout_status')}
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.cardAction} onPress={onViewLedger}>
            <Ionicons name="list" size={20} color="rgba(255,255,255,0.5)" />
            <Text style={styles.actionText}>{i18n.t('view_payout_ledger')}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginBottom: 8 },
  card: {
    borderRadius: 20,
    padding: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    minHeight: 220,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
    gap: 12,
  },
  titleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  portalTitle: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  statusBadgeText: { fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  balanceSection: { marginBottom: 16 },
  balanceLabel: {
    color: 'rgba(255,255,255,0.35)',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 4,
  },
  balanceValue: { color: '#fff', fontSize: 34, fontWeight: '900' },
  bodySection: { marginBottom: 16 },
  headline: { color: '#fff', fontSize: 15, fontWeight: '800', marginBottom: 6 },
  bodyText: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  disclaimer: {
    color: 'rgba(255,255,255,0.28)',
    fontSize: 9,
    fontWeight: '700',
    marginTop: 10,
    letterSpacing: 0.5,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  footerLabel: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 2,
  },
  footerValue: { color: '#fff', fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    gap: 10,
  },
  cardAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    gap: 8,
  },
  actionText: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});

export default PayoutPortalCard;
