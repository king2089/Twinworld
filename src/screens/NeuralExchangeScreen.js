import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  TextInput, 
  FlatList, 
  Animated, 
  ActivityIndicator,
  Dimensions,
  Alert
} from 'react-native';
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

const { width } = Dimensions.get('window');

const NeuralExchangeScreen = ({ navigation }) => {
  const { vibe } = useTheme();
  const { user } = useAuthStore();
  const { showEffects } = usePerformance();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [nodes, setNodes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedNode, setSelectedNode] = useState(null);
  const [amount, setAmount] = useState('');
  const [transmitting, setTransmitting] = useState(false);
  
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }).start();
  }, []);

  const handleSearch = async (text) => {
    setSearchQuery(text);
    if (text.length < 2) {
      setNodes([]);
      return;
    }
    setLoading(true);
    const results = await exchangeService.findNodes(text);
    setNodes(results.filter(n => n.id !== user?.id));
    setLoading(false);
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
          <Text style={styles.headerTitle}>NEURAL <Text style={{ color: vibe.primary }}>EXCHANGE</Text></Text>
          <View style={{ width: 40 }} />
        </View>

        <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
          <Text style={styles.sectionTitle}>FIND NEURAL NODE</Text>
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

          {loading ? (
            <ActivityIndicator color={vibe.primary} style={{ marginTop: 20 }} />
          ) : (
            <FlatList
              data={nodes}
              renderItem={renderNode}
              keyExtractor={item => item.id}
              style={styles.nodeList}
              ListEmptyComponent={() => searchQuery.length > 1 ? (
                <Text style={styles.emptyText}>No nodes found in this dimension.</Text>
              ) : null}
            />
          )}

          {selectedNode && (
            <BlurView intensity={showEffects ? 40 : 15} tint="dark" style={styles.transferCard}>
              <View style={styles.transferHeader}>
                <MaterialCommunityIcons name="molecule" size={32} color={vibe.primary} />
                <Text style={styles.transferTitle}>ASSET TRANSMISSION</Text>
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
                      <Text style={styles.transmitText}>INITIATE TRANSMISSION</Text>
                      <Ionicons name="flash" size={18} color="#000" />
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </BlurView>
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
  transmitText: { color: '#000', fontSize: 12, fontWeight: '900', letterSpacing: 2 }
});

export default NeuralExchangeScreen;
