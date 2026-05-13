import React, { useEffect, useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  TouchableOpacity, 
  ActivityIndicator,
  Alert 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { supabase } from '../utils/supabase';

const FrequencyNodesScreen = ({ navigation }) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const [nodes, setNodes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchNodes();
    }
  }, [user]);

  const fetchNodes = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('frequency_nodes')
        .select('*')
        .eq('user_id', user.id)
        .order('last_sync', { ascending: false });
      
      if (error) throw error;
      setNodes(data || []);
    } catch (err) {
      console.error('Error fetching nodes:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = (node) => {
    Alert.alert(
      "Disconnect Node",
      `Are you sure you want to terminate the frequency sync with ${node.node_name}?`,
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Disconnect", 
          style: "destructive",
          onPress: async () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            try {
              const { error } = await supabase
                .from('frequency_nodes')
                .delete()
                .eq('id', node.id);
              
              if (error) throw error;
              setNodes(prev => prev.filter(n => n.id !== node.id));
            } catch (err) {
              console.error('Error disconnecting node:', err);
            }
          }
        }
      ]
    );
  };

  const renderItem = ({ item }) => (
    <View style={[styles.nodeItem, { backgroundColor: 'rgba(255,255,255,0.03)', borderColor: 'rgba(255,255,255,0.05)' }]}>
      <View style={styles.nodeLeft}>
        <View style={[styles.iconContainer, { backgroundColor: 'rgba(0, 204, 255, 0.1)' }]}>
          <Ionicons 
            name={item.node_type === 'mobile' ? "phone-portrait-outline" : "laptop-outline"} 
            size={24} 
            color="#00CCFF" 
          />
        </View>
        <View>
          <Text style={styles.nodeName}>{item.node_name}</Text>
          <Text style={styles.nodeStatus}>
            SYNCED: {new Date(item.last_sync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
      </View>
      <TouchableOpacity 
        style={styles.disconnectBtn}
        onPress={() => handleDisconnect(item)}
      >
        <Ionicons name="close-circle-outline" size={24} color="rgba(255,255,255,0.2)" />
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: '#000' }]}>
      <LinearGradient colors={['#0a0a0a', '#000']} style={StyleSheet.absoluteFill} />
      
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={28} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>FREQUENCY <Text style={{ color: '#FFCC00' }}>NODES</Text></Text>
        <TouchableOpacity style={styles.headerAction} onPress={fetchNodes}>
          <Ionicons name="refresh" size={20} color="#FFCC00" />
        </TouchableOpacity>
      </View>

      <View style={styles.infoCard}>
        <Text style={styles.infoText}>
          Manage active nodes connected to your frequency. Termination will force an immediate de-sync from the node.
        </Text>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator color="#FFCC00" />
        </View>
      ) : (
        <FlatList
          data={nodes}
          renderItem={renderItem}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="wifi-outline" size={64} color="rgba(255,255,255,0.05)" />
              <Text style={styles.emptyTitle}>NO ACTIVE NODES</Text>
              <Text style={styles.emptySubtitle}>Your frequency is isolated to this device.</Text>
            </View>
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center'
  },
  headerTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 3,
  },
  headerAction: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoCard: {
    padding: 20,
    backgroundColor: 'rgba(255, 204, 0, 0.05)',
    margin: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 204, 0, 0.1)',
  },
  infoText: {
    color: 'rgba(255, 204, 0, 0.6)',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  nodeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    marginBottom: 12,
  },
  nodeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nodeName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  nodeStatus: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
    letterSpacing: 0.5,
  },
  disconnectBtn: {
    padding: 8,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 60,
  },
  emptyTitle: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 20,
  },
  emptySubtitle: {
    color: 'rgba(255,255,255,0.2)',
    fontSize: 13,
    marginTop: 8,
  },
});

export default FrequencyNodesScreen;
