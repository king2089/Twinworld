import i18n from '../i18n';
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useWalletStore } from '../store/useWalletStore';
import { useCreatorStore } from '../store/useCreatorStore';
import { NeuralBlur } from '../components/NeuralBlur';
import { LinearGradient } from 'expo-linear-gradient';
import { format } from 'date-fns';
import {
  isInstantPayLedgerItem,
  isArtistLedgerItem,
  normalizePayoutRow,
  normalizeArtistAccrualRow,
} from '../utils/walletLedger';
import { supabase } from '../utils/supabase';

const FILTERS = ['all', 'instant_pay', 'artist'];

const WalletHistoryScreen = ({ navigation, route }) => {
  const { isDark } = useTheme();
  const user = useAuthStore((state) => state?.user);
  const profile = useAuthStore((state) => state?.profile);
  const ledgerFeed = useWalletStore((state) => state?.ledgerFeed ?? []);
  const fetchWallet = useWalletStore((state) => state?.fetchWallet);
  const subscribeToWalletSync = useWalletStore((state) => state?.subscribeToWalletSync);
  const loading = useWalletStore((state) => state?.loading ?? false);
  const payoutHistory = useCreatorStore((state) => state?.payoutHistory ?? []);
  const fetchMonetizationData = useCreatorStore((state) => state?.fetchMonetizationData);

  const initialFilter = ['instant_pay', 'artist'].includes(route?.params?.filter)
    ? route.params.filter
    : 'all';
  const [filter, setFilter] = useState(initialFilter);
  const [artistAccruals, setArtistAccruals] = useState([]);

  const combinedFeed = useMemo(() => {
    const payoutItems = payoutHistory.map(normalizePayoutRow);
    const seen = new Set(ledgerFeed.map((item) => item.id));
    const merged = [
      ...ledgerFeed,
      ...payoutItems.filter((item) => !seen.has(item.id)),
    ];
    return merged.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }, [ledgerFeed, payoutHistory]);

  const mergedWithArtist = useMemo(() => {
    const seen = new Set(combinedFeed.map((item) => item.id));
    const extra = artistAccruals.filter((item) => !seen.has(item.id));
    return [...combinedFeed, ...extra].sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at),
    );
  }, [combinedFeed, artistAccruals]);

  const filteredFeed = useMemo(() => {
    if (filter === 'instant_pay') return mergedWithArtist.filter(isInstantPayLedgerItem);
    if (filter === 'artist') return mergedWithArtist.filter(isArtistLedgerItem);
    return mergedWithArtist;
  }, [mergedWithArtist, filter]);

  useEffect(() => {
    if (!user?.id) return;
    fetchWallet(user.id, profile);
    fetchMonetizationData(user.id);
    supabase
      .from('artist_stream_accruals')
      .select('id, source, net_tc, created_at')
      .eq('artist_id', user.id)
      .order('created_at', { ascending: false })
      .limit(80)
      .then(({ data }) => {
        setArtistAccruals((data || []).map(normalizeArtistAccrualRow));
      });
    const sub = subscribeToWalletSync(user.id, () => {
      fetchWallet(user.id, profile);
      fetchMonetizationData(user.id);
    });
    return () => sub?.unsubscribe?.();
  }, [user?.id, profile]);

  const getIcon = (type) => {
    const t = (type || '').toUpperCase();
    if (t === 'INSTANT_PAY') return 'lightning-bolt';
    if (t === 'ARTIST_STREAM' || t === 'ARTIST_CLAIM') return 'music-circle';
    if (t === 'SPEND') return 'minus-circle-outline';
    if (t === 'WITHDRAWAL') return 'bank-transfer-out';
    if (t === 'SWAP') return 'swap-horizontal';
    if (t === 'BOOST') return 'rocket-launch';
    if (t === 'REWARD') return 'gift-outline';
    return 'plus-circle-outline';
  };

  const getColor = (type) => {
    const t = (type || '').toUpperCase();
    if (t === 'INSTANT_PAY') return '#FBBF24';
    if (t === 'ARTIST_STREAM' || t === 'ARTIST_CLAIM') return '#FF5F1F';
    if (t === 'SPEND') return '#FF8800';
    if (t === 'WITHDRAWAL') return '#FF3399';
    if (t === 'SWAP') return '#00CCFF';
    if (t === 'BOOST') return '#FFD700';
    if (t === 'REWARD') return '#8B5CF6';
    return '#00FFCC';
  };

  const renderItem = ({ item }) => {
    const color = getColor(item.type);
    const isUSD = item.isUSD;
    const isCredit =
      item.type === 'INSTANT_PAY' ||
      item.type === 'ARTIST_STREAM' ||
      item.type === 'ARTIST_CLAIM' ||
      item.type === 'REWARD' ||
      (item.signedAmount !== undefined && item.signedAmount >= 0);

    let amountLabel;
    if (isUSD) {
      amountLabel = isCredit
        ? `+$${Number(item.amount).toFixed(2)}`
        : `-$${Number(item.amount).toFixed(2)}`;
    } else if (item.signedAmount !== undefined) {
      amountLabel =
        item.signedAmount >= 0
          ? `+${Math.abs(item.signedAmount).toLocaleString()} TC`
          : `-${Math.abs(item.signedAmount).toLocaleString()} TC`;
    } else {
      amountLabel = `+${Number(item.amount).toLocaleString()} TC`;
    }

    return (
      <NeuralBlur intensity={12} tint="dark" style={styles.item}>
        <View style={[styles.iconWrap, { backgroundColor: color + '22' }]}>
          <MaterialCommunityIcons name={getIcon(item.type)} size={22} color={color} />
        </View>
        <View style={styles.itemBody}>
          <Text style={styles.itemTitle}>
            {item.type === 'INSTANT_PAY'
              ? i18n.t('wallet_instant_pay_ledger_label')
              : item.type === 'ARTIST_STREAM'
                ? i18n.t('wallet_history_artist_label')
                : item.type}
          </Text>
          <Text style={styles.itemDesc} numberOfLines={1}>
            {item.description}
          </Text>
          <Text style={styles.itemTime}>{format(new Date(item.created_at), 'MMM d, h:mm a')}</Text>
        </View>
        <Text style={[styles.itemAmount, { color: isCredit ? '#10B981' : isUSD ? '#FF3399' : '#00FFCC' }]}>
          {amountLabel}
        </Text>
      </NeuralBlur>
    );
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#090514', '#040209']} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.title}>{i18n.t('wallet_history_title')}</Text>
          <View style={{ width: 44 }} />
        </View>

        <View style={styles.filterRow}>
          {FILTERS.map((key) => {
            const active = filter === key;
            return (
              <TouchableOpacity
                key={key}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setFilter(key)}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {key === 'instant_pay'
                    ? i18n.t('wallet_history_filter_instant_pay')
                    : key === 'artist'
                      ? i18n.t('wallet_history_filter_artist')
                      : i18n.t('wallet_history_filter_all')}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <FlatList
          data={filteredFeed}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {loading
                ? i18n.t('wallet_history_syncing')
                : filter === 'instant_pay'
                  ? i18n.t('wallet_history_empty_instant_pay')
                  : filter === 'artist'
                    ? i18n.t('wallet_history_empty_artist')
                    : i18n.t('wallet_history_empty')}
            </Text>
          }
        />
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  back: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: { color: '#fff', fontSize: 11, fontWeight: '900', letterSpacing: 3 },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  filterChipActive: {
    borderColor: 'rgba(251, 191, 36, 0.55)',
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
  },
  filterChipText: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  filterChipTextActive: {
    color: '#FBBF24',
  },
  list: { padding: 16, paddingBottom: 40, gap: 10 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemBody: { flex: 1, marginLeft: 12 },
  itemTitle: { color: '#fff', fontSize: 11, fontWeight: '900' },
  itemDesc: { color: 'rgba(255,255,255,0.45)', fontSize: 10, marginTop: 2 },
  itemTime: { color: 'rgba(255,255,255,0.25)', fontSize: 8, marginTop: 4, fontWeight: '700' },
  itemAmount: { fontSize: 12, fontWeight: '900' },
  empty: { color: 'rgba(255,255,255,0.35)', textAlign: 'center', marginTop: 60, fontSize: 12 },
});

export default WalletHistoryScreen;
