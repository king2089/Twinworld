import i18n from '../i18n';
import React, { useEffect, useMemo } from 'react';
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
import { normalizePayoutRow } from '../utils/walletLedger';

const WalletHistoryScreen = ({ navigation }) => {
  const { vibe, isDark } = useTheme();
  const user = useAuthStore(state => state?.user);
  const ledgerFeed = useWalletStore(state => state?.ledgerFeed ?? []);
  const fetchWallet = useWalletStore(state => state?.fetchWallet);
  const subscribeToWalletSync = useWalletStore(state => state?.subscribeToWalletSync);
  const loading = useWalletStore(state => state?.loading ?? false);
  const payoutHistory = useCreatorStore(state => state?.payoutHistory ?? []);
  const fetchMonetizationData = useCreatorStore(state => state?.fetchMonetizationData);

  const combinedFeed = useMemo(() => {
    const payoutItems = payoutHistory.map(normalizePayoutRow);
    const seen = new Set(ledgerFeed.map((item) => item.id));
    const merged = [
      ...ledgerFeed,
      ...payoutItems.filter((item) => !seen.has(item.id)),
    ];
    return merged.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }, [ledgerFeed, payoutHistory]);

  useEffect(() => {
    if (!user?.id) return;
    fetchWallet(user.id);
    fetchMonetizationData(user.id);
    const sub = subscribeToWalletSync(user.id, () => {
      fetchWallet(user.id);
      fetchMonetizationData(user.id);
    });
    return () => sub?.unsubscribe?.();
  }, [user?.id]);

  const getIcon = (type) => {
    const t = (type || '').toUpperCase();
    if (t === 'SPEND') return 'minus-circle-outline';
    if (t === 'WITHDRAWAL') return 'bank-transfer-out';
    if (t === 'SWAP') return 'swap-horizontal';
    if (t === 'BOOST') return 'rocket-launch';
    if (t === 'REWARD') return 'gift-outline';
    return 'plus-circle-outline';
  };

  const getColor = (type) => {
    const t = (type || '').toUpperCase();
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
    return (
      <NeuralBlur intensity={12} tint="dark" style={styles.item}>
        <View style={[styles.iconWrap, { backgroundColor: color + '22' }]}>
          <MaterialCommunityIcons name={getIcon(item.type)} size={22} color={color} />
        </View>
        <View style={styles.itemBody}>
          <Text style={styles.itemTitle}>{item.type}</Text>
          <Text style={styles.itemDesc} numberOfLines={1}>{item.description}</Text>
          <Text style={styles.itemTime}>{format(new Date(item.created_at), 'MMM d, h:mm a')}</Text>
        </View>
        <Text style={[styles.itemAmount, { color: isUSD ? '#FF3399' : '#00FFCC' }]}>
          {isUSD
            ? `-$${Number(item.amount).toFixed(2)}`
            : item.signedAmount !== undefined
              ? item.signedAmount >= 0
                ? `+${Math.abs(item.signedAmount).toLocaleString()} TC`
                : `-${Math.abs(item.signedAmount).toLocaleString()} TC`
              : `+${Number(item.amount).toLocaleString()} TC`}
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
          <Text style={styles.title}>TRANSMISSION HISTORY</Text>
          <View style={{ width: 44 }} />
        </View>
        <FlatList
          data={combinedFeed}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>{loading ? 'Syncing ledger...' : 'No transmissions yet'}</Text>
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
