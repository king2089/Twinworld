import i18n from '../i18n';
import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  TextInput, 
  FlatList, 
  ActivityIndicator,
  Dimensions,
  Alert
} from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming 
} from 'react-native-reanimated';
import * as LocalAuthentication from 'expo-local-authentication';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { exchangeService } from '../services/exchangeService';
import { usePerformance } from '../hooks/usePerformance';
import { useWalletStore } from '../store/useWalletStore';

const { width } = Dimensions.get('window');

const NeuralExchangeScreen = ({ navigation }) => {
  const { vibe } = useTheme();
  const { user } = useAuthStore();
  const { showEffects } = usePerformance();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [nodes, setNodes] = useState([]);
  const [isFetchingNodes, setIsFetchingNodes] = useState(false);
  const [selectedNode, setSelectedNode] = useState(null);
  const [amount, setAmount] = useState('');
  const [transmitting, setTransmitting] = useState(false);
  const [activeTab, setActiveTab] = useState('sync'); // 'sync' or 'market'
  const [marketAssets, setMarketAssets] = useState([
    { id: '1', name: 'Prismatic Aura', type: 'Filter', icon: 'auto-fix', color: '#00CCFF', description: 'Next-gen holographic light distortion' },
    { id: '2', name: 'Neural Sparkle', type: 'Sticker', icon: 'sparkles', color: '#FF3399', description: 'Interactive sentient particles' },
    { id: '3', name: 'Renegade Vibe', type: 'AI_Personality', icon: 'lightning-bolt', color: '#7B2FFF', description: 'Custom sentient AI frequencies' },
    { id: '4', name: 'Sentry Shield', type: 'Security', icon: 'shield-lock', color: '#FFD700', description: 'Advanced fraud protection layer' },
    { id: '5', name: 'Cosmic Pulse', type: 'Haptic', icon: 'vibrate', color: '#00FF99', description: 'Deep-tissue spatial resonance' },
    { id: '6', name: 'Dimensional Flip', type: 'Transition', icon: 'layers', color: '#FF8800', description: 'Seamless Z-Fold depth shifts' },
  ]);
  
  const opacity = useSharedValue(0);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 800 });
    if (activeTab === 'market') {
      fetchAssetPrices();
    }
  }, [activeTab]);

  const animatedContentStyle = useAnimatedStyle(() => ({
    opacity: opacity.value
  }));

  const fetchAssetPrices = async () => {
    const { calculateAssetValue } = useWalletStore.getState();
    const updatedAssets = await Promise.all(marketAssets.map(async (asset) => {
      const price = await calculateAssetValue(user?.id, asset.type);
      return { ...asset, price };
    }));
    setMarketAssets(updatedAssets);
  };

  const handleSearch = async (text) => {
    setSearchQuery(text);
    if (text.length < 2) {
      setNodes([]);
      return;
    }
    setIsFetchingNodes(true);
    const results = await exchangeService.findNodes(text);
    setNodes(results.filter(n => n.id !== user?.id));
    setIsFetchingNodes(false);
  };

  const handleTransmit = async () => {
    if (!selectedNode || !amount) return;
    
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    
    // 1. Biometric Gating
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();

    if (hasHardware && isEnrolled) {
      const auth = await LocalAuthentication.authenticateAsync({
        promptMessage: 'AUTHORIZE ASSET TRANSMISSION',
        fallbackLabel: 'USE PASSCODE',
        disableDeviceFallback: false,
      });

      if (!auth.success) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }
    }

    setTransmitting(true);
    const result = await exchangeService.transmitAssets(user.id, selectedNode.id, parseFloat(amount));
    setTransmitting(false);

    if (result.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setAmount('');
      setSelectedNode(null);
      setSearchQuery('');
      setNodes([]);
      Alert.alert(
        "TRANSMISSION SUCCESSFUL",
        `Dimension sync complete. ${amount} credits manifested in @${selectedNode.username}'s node.`,
        [{ text: "CONTINUE", onPress: () => navigation.goBack() }]
      );
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("TRANSMISSION FAILED", result.error);
    }
  };

  const renderNode = ({ item }) => (
    <TouchableOpacity 
      style={[styles.nodeItem, selectedNode?.id === item.id && { borderColor: vibe.primary, backgroundColor: vibe.primary + '22' }]} 
      onPress={() => {
        Haptics.selectionAsync();
        setSelectedNode(item);
      }}
    >
      <View style={[styles.nodeAvatar, { backgroundColor: item.vibe_color || vibe.primary }]}>
        <Text style={styles.avatarText}>{item.username[0].toUpperCase()}</Text>
      </View>
      <View style={styles.nodeInfo}>
        <Text style={styles.nodeName}>{item.username}</Text>
        <Text style={styles.nodeId}>ID: {item.id.slice(0, 8)}...</Text>
      </View>
      {selectedNode?.id === item.id && (
        <Ionicons name="checkmark-circle" size={24} color={vibe.primary} />
      )}
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      <LinearGradient colors={['#050816', '#000']} style={StyleSheet.absoluteFill} />
      
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>NEURAL <Text style={{ color: vibe.primary }}>{i18n.t('exchange')}</Text></Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.tabSwitcher}>
          <TouchableOpacity 
            style={[styles.tabBtn, activeTab === 'sync' && { borderBottomColor: vibe.primary }]} 
            onPress={() => { setActiveTab('sync'); Haptics.selectionAsync(); }}
          >
            <Text style={[styles.tabText, activeTab === 'sync' && { color: vibe.primary }]}>{i18n.t('node_sync')}</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.tabBtn, activeTab === 'market' && { borderBottomColor: '#FFD700' }]} 
            onPress={() => { setActiveTab('market'); Haptics.selectionAsync(); }}
          >
            <Text style={[styles.tabText, activeTab === 'market' && { color: '#FFD700' }]}>{i18n.t('asset_market')}</Text>
          </TouchableOpacity>
        </View>

        <Animated.View style={[styles.content, animatedContentStyle]}>
          {activeTab === 'sync' ? (
            <>
              <Text style={styles.sectionTitle}>{i18n.t('find_neural_node')}</Text>
              <View style={styles.searchContainer}>
                <Ionicons name="search" size={20} color="rgba(255,255,255,0.3)" style={styles.searchIcon} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search by username..."
                  placeholderTextColor="rgba(255,255,255,0.3)"
                  value={searchQuery}
                  onChangeText={handleSearch}
                />
              </View>

              {isFetchingNodes ? (
                <ActivityIndicator color={vibe.primary} style={{ marginTop: 20 }} />
              ) : (
                <FlatList
                  data={nodes}
                  renderItem={renderNode}
                  keyExtractor={item => item.id}
                  style={styles.nodeList}
                  ListEmptyComponent={() => searchQuery.length > 1 ? (
                    <Text style={styles.emptyText}>{i18n.t('no_nodes_found_in_this_dimension')}</Text>
                  ) : null}
                />
              )}

              {selectedNode && (
                <BlurView intensity={showEffects ? 40 : 15} tint="dark" style={styles.transferCard}>
                  <View style={styles.transferHeader}>
                    <MaterialCommunityIcons name="molecule" size={32} color={vibe.primary} />
                    <Text style={styles.transferTitle}>{i18n.t('asset_transmission')}</Text>
                  </View>
                  
                  <View style={styles.amountInputContainer}>
                    <Text style={styles.currencySymbol}>$</Text>
                    <TextInput
                      style={styles.amountInput}
                      keyboardType="numeric"
                      placeholder="0.00"
                      placeholderTextColor="rgba(255,255,255,0.2)"
                      value={amount}
                      onChangeText={setAmount}
                    />
                  </View>

                  <Text style={styles.targetLabel}>TARGET: {selectedNode.username}</Text>

                  <TouchableOpacity 
                    style={styles.transmitBtn} 
                    onPress={handleTransmit}
                    disabled={transmitting}
                  >
                    <LinearGradient
                      colors={[vibe.primary, vibe.secondary || '#FF3399']}
                      style={styles.transmitGradient}
                    >
                      {transmitting ? (
                        <ActivityIndicator color="#000" />
                      ) : (
                        <>
                          <Text style={styles.transmitText}>{i18n.t('initiate_transmission')}</Text>
                          <Ionicons name="flash" size={18} color="#000" />
                        </>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>
                </BlurView>
              )}
            </>
          ) : (
            <View style={styles.flex}>
              <View style={styles.marketHeader}>
                <Text style={styles.sectionTitle}>{i18n.t('dynamic_asset_market')}</Text>
                <View style={styles.riskTelemetry}>
                   <Text style={styles.riskLabel}>RISK: {useWalletStore.getState().riskLevel}/10</Text>
                   <View style={[styles.riskDot, { backgroundColor: useWalletStore.getState().riskLevel > 5 ? '#FF3399' : '#00FF99' }]} />
                </View>
              </View>
              <FlatList
                data={marketAssets}
                numColumns={2}
                keyExtractor={item => item.id}
                columnWrapperStyle={{ gap: 15 }}
                contentContainerStyle={{ paddingBottom: 100 }}
                renderItem={({ item }) => (
                  <TouchableOpacity style={[styles.assetCard, { borderColor: item.color + '33' }]}>
                    <BlurView intensity={30} tint="dark" style={styles.assetBlur}>
                      <View style={[styles.assetIcon, { backgroundColor: item.color + '15' }]}>
                        <MaterialCommunityIcons name={item.icon} size={36} color={item.color} />
                      </View>
                      <Text style={styles.assetName}>{item.name}</Text>
                      <Text style={styles.assetType}>{item.type}</Text>
                      
                      <View style={styles.priceRow}>
                        <MaterialCommunityIcons name="molecule" size={16} color="#FFD700" />
                        <Text style={styles.priceValue}>{item.price ? item.price.toLocaleString() : '...'}</Text>
                      </View>

                      <Text style={styles.assetDesc} numberOfLines={2}>{item.description}</Text>
                      
                      <TouchableOpacity 
                        style={[styles.buyBtn, { backgroundColor: item.color }]}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                          Alert.alert('ACQUIRE ASSET', `Manifest ${item.name} for ${item.price} Twin Coins?`);
                        }}
                      >
                         <Text style={styles.buyText}>{i18n.t('acquire')}</Text>
                      </TouchableOpacity>
                    </BlurView>
                  </TouchableOpacity>
                )}
              />
            </View>
          )}
        </Animated.View>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, height: 60 },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 14, fontWeight: '900', letterSpacing: 4, color: '#fff' },
  content: { flex: 1, padding: 20 },
  sectionTitle: { fontSize: 10, fontWeight: '900', letterSpacing: 2, color: 'rgba(255,255,255,0.4)', marginBottom: 16 },
  searchContainer: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: 'rgba(255,255,255,0.05)', 
    borderRadius: 16, 
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  searchIcon: { marginRight: 12 },
  searchInput: { flex: 1, height: 50, color: '#fff', fontSize: 14 },
  nodeList: { marginTop: 20, maxHeight: 300 },
  nodeItem: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 16, 
    borderRadius: 20, 
    backgroundColor: 'rgba(255,255,255,0.03)', 
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)'
  },
  nodeAvatar: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#000', fontSize: 18, fontWeight: '900' },
  nodeInfo: { flex: 1, marginLeft: 16 },
  nodeName: { color: '#fff', fontSize: 16, fontWeight: '800' },
  nodeId: { color: 'rgba(255,255,255,0.3)', fontSize: 10, marginTop: 2 },
  emptyText: { color: 'rgba(255,255,255,0.3)', textAlign: 'center', marginTop: 40, fontSize: 12 },
  transferCard: { marginTop: 20, borderRadius: 32, padding: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  transferHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 24 },
  transferTitle: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  amountInputContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  currencySymbol: { fontSize: 32, fontWeight: '900', color: 'rgba(255,255,255,0.3)', marginRight: 8 },
  amountInput: { fontSize: 48, fontWeight: '900', color: '#fff', textAlign: 'center' },
  targetLabel: { color: 'rgba(255,255,255,0.4)', textAlign: 'center', fontSize: 10, fontWeight: '900', letterSpacing: 1, marginBottom: 24 },
  transmitBtn: { borderRadius: 25, overflow: 'hidden', height: 60 },
  transmitGradient: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  transmitText: { color: '#000', fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  tabSwitcher: { flexDirection: 'row', paddingHorizontal: 20, marginBottom: 20, gap: 30 },
  tabBtn: { paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabText: { fontSize: 10, fontWeight: '900', letterSpacing: 2, color: 'rgba(255,255,255,0.4)' },
  flex: { flex: 1 },
  assetCard: { flex: 1, marginBottom: 15, borderRadius: 24, overflow: 'hidden', borderWidth: 1 },
  assetBlur: { padding: 16, alignItems: 'center' },
  assetIcon: { width: 64, height: 64, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  assetName: { color: '#fff', fontSize: 14, fontWeight: '800', textAlign: 'center', marginBottom: 4 },
  assetType: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 12 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16 },
  priceValue: { color: '#FFD700', fontSize: 16, fontWeight: '900' },
  buyBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14, width: '100%', alignItems: 'center' },
  buyText: { color: '#000', fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  marketHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  riskTelemetry: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.05)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  riskLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  riskDot: { width: 6, height: 6, borderRadius: 3 },
  assetDesc: { color: 'rgba(255,255,255,0.3)', fontSize: 9, textAlign: 'center', marginBottom: 15, paddingHorizontal: 5 }
});

export default NeuralExchangeScreen;
