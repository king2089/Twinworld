import i18n from '../i18n';
import React, { useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useWalletStore } from '../store/useWalletStore';
import { NeuralBlur } from '../components/NeuralBlur';
import { LinearGradient } from 'expo-linear-gradient';
import { format } from 'date-fns';

const WalletHistoryScreen = ({ navigation }) => {
  const { vibe, isDark } = useTheme();
  const user = useAuthStore(state => state?.user);
  const transactions = useWalletStore(state => state?.transactions ?? []);
  const fetchTransactions = useWalletStore(state => state?.fetchTransactions);
  const loading = useWalletStore(state => state?.loading ?? false);

  useEffect(() => {
    fetchTransactions(user?.id);
  }, [user?.id]);

  const getIcon = (type) => {
    switch (type) {
      case 'purchase': return 'plus-circle';
      case 'gift_sent': return 'heart-outline';
      case 'gift_received': return 'heart';
      case 'withdrawal': return 'bank-outline';
      default: return 'molecule';
    }
  };

  const getColor = (type) => {
    switch (type) {
      case 'purchase': return '#00FFCC';
      case 'gift_sent': return '#FF3399';
      case 'gift_received': return '#00CCFF';
      case 'withdrawal': return '#FFCC00';
      default: return '#fff';
    }
  };

  const renderItem = ({ item }) => (
    <NeuralBlur intensity={10} tint="dark" style={styles.transactionItem}>
      <View style={styles.itemLeft}>
        <View style={[styles.iconContainer, { backgroundColor: getColor(item.type) + '22' }]}>
          <MaterialCommunityIcons name={getIcon(item.type)} size={22} color={getColor(item.type)} />
        </View>
        <View>
          <Text style={styles.itemDesc}>{item.description}</Text>
          <Text style={styles.itemDate}>{format(new Date(item.created_at), 'MMM dd, HH:mm')}</Text>
        </View>
      </View>
      
      <View style={styles.itemRight}>
        <Text style={[styles.itemAmount, { color: item.amount > 0 ? '#00FFCC' : '#fff' }]}>
          {item.amount > 0 ? '+' : ''}{item.amount.toLocaleString()}
        </Text>
        <Text style={styles.itemStatus}>{item.status.toUpperCase()}</Text>
      </View>
    </NeuralBlur>
  );

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#050505', isDark ? '#000814' : '#f0f0f0']} style={StyleSheet.absoluteFill} />
      
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{i18n.t('transaction_ledger')}</Text>
          <View style={{ width: 40 }} />
        </View>

        <FlatList
          data={transactions}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={() => (
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons name="history" size={48} color="rgba(255,255,255,0.1)" />
              <Text style={styles.emptyText}>{i18n.t('no_transactions_manifested_in_this_dimen')}</Text>
            </View>
          )}
        />
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    height: 60,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  headerTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  listContent: { padding: 20, paddingBottom: 100 },
  transactionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    borderRadius: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  itemLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  itemDesc: { color: '#fff', fontSize: 14, fontWeight: '700' },
  itemDate: { color: 'rgba(255,255,255,0.4)', fontSize: 11, marginTop: 2 },
  itemRight: { alignItems: 'flex-end' },
  itemAmount: { fontSize: 16, fontWeight: '900' },
  itemStatus: { color: 'rgba(255,255,255,0.3)', fontSize: 8, fontWeight: '900', marginTop: 4, letterSpacing: 1 },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: 100 },
  emptyText: { color: 'rgba(255,255,255,0.2)', fontSize: 14, textAlign: 'center', marginTop: 20, maxWidth: '70%' },
});

export default WalletHistoryScreen;
