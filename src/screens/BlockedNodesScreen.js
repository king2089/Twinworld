import i18n from '../i18n';
import React, { useEffect, useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  TouchableOpacity, 
  Image, 
  ActivityIndicator,
  Alert 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useBlockStore } from '../store/useBlockStore';
import { supabase } from '../utils/supabase';

const BlockedNodesScreen = ({ navigation }) => {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const user = useAuthStore(state => state?.user);
  const blockedUserIds = useBlockStore(state => state?.blockedUserIds ?? []);
  const fetchBlocks = useBlockStore(state => state?.fetchBlocks);
  const unblockUser = useBlockStore(state => state?.unblockUser);
  const blocksLoading = useBlockStore(state => state?.loading ?? false);
  const [blockedProfiles, setBlockedProfiles] = useState([]);
  const [fetchingProfiles, setFetchingProfiles] = useState(false);

  useEffect(() => {
    if (user) {
      fetchBlocks(user.id);
    }
  }, [user]);

  useEffect(() => {
    if (blockedUserIds.length > 0) {
      fetchBlockedProfiles();
    } else {
      setBlockedProfiles([]);
    }
  }, [blockedUserIds]);

  const fetchBlockedProfiles = async () => {
    setFetchingProfiles(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, avatar_url, full_name')
        .in('id', blockedUserIds);
      
      if (error) throw error;
      setBlockedProfiles(data || []);
    } catch (err) {
      console.error('Error fetching blocked profiles:', err);
    } finally {
      setFetchingProfiles(false);
    }
  };

  const handleUnblock = (profile) => {
    Alert.alert(
      "Unblock Node",
      `Reconnect frequency with ${profile.username}?`,
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Unblock", 
          onPress: async () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            const success = await unblockUser(user.id, profile.id);
            if (success) {
              setBlockedProfiles(prev => prev.filter(p => p.id !== profile.id));
            }
          }
        }
      ]
    );
  };

  const renderItem = ({ item }) => (
    <View style={[styles.profileItem, { backgroundColor: 'rgba(255,255,255,0.03)', borderColor: 'rgba(255,255,255,0.05)' }]}>
      <View style={styles.profileLeft}>
        <View style={styles.avatarContainer}>
          {item.avatar_url ? (
            <Image source={{ uri: item.avatar_url }} style={styles.avatar} />
          ) : (
            <LinearGradient
              colors={['#FF339944', '#00CCFF44']}
              style={styles.avatar}
            />
          )}
        </View>
        <View>
          <Text style={[styles.username, { color: '#fff' }]}>@{item.username}</Text>
          <Text style={[styles.fullName, { color: 'rgba(255,255,255,0.4)' }]}>{item.full_name || 'Neural Entity'}</Text>
        </View>
      </View>
      <TouchableOpacity 
        style={[styles.unblockBtn, { borderColor: colors.primary }]}
        onPress={() => handleUnblock(item)}
      >
        <Text style={[styles.unblockBtnText, { color: colors.primary }]}>{i18n.t('unblock')}</Text>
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
        <Text style={styles.headerTitle}>BLOCKED <Text style={{ color: '#FF3399' }}>{i18n.t('nodes')}</Text></Text>
        <View style={{ width: 40 }} />
      </View>

      {(blocksLoading || fetchingProfiles) ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator color="#FF3399" />
        </View>
      ) : (
        <FlatList
          data={blockedProfiles}
          renderItem={renderItem}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="shield-outline" size={64} color="rgba(255,255,255,0.1)" />
              <Text style={styles.emptyTitle}>{i18n.t('no_isolated_nodes')}</Text>
              <Text style={styles.emptySubtitle}>{i18n.t('your_frequency_is_currently_clear_any_no')}</Text>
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
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 3,
  },
  listContent: {
    padding: 20,
    paddingBottom: 100,
  },
  profileItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 12,
  },
  profileLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarContainer: {
    width: 48,
    height: 48,
    borderRadius: 16,
    overflow: 'hidden',
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  username: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  fullName: {
    fontSize: 12,
    marginTop: 2,
  },
  unblockBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  unblockBtnText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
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
    marginTop: 100,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 20,
  },
  emptySubtitle: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
});

export default BlockedNodesScreen;
