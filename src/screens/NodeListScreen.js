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
  Dimensions
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { useVideoStore } from '../store/useVideoStore';
import { supabase } from '../utils/supabase';
import { BlurView } from 'expo-blur';

const { width } = Dimensions.get('window');

const NodeListScreen = ({ navigation, route }) => {
  const { type, userId, videoId } = route.params; // type: 'followers', 'following', 'likers'
  const insets = useSafeAreaInsets();
  const { vibe } = useTheme();
  const { user: currentUser } = useAuthStore();
  const { followUser, unfollowUser, checkFollowStatus } = useVideoStore();

  const [nodes, setNodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const getTitle = () => {
    switch (type) {
      case 'followers': return 'NEURAL FOLLOWERS';
      case 'following': return 'FOLLOWING NODES';
      case 'likers': return 'RESONANCE LIKERS';
      default: return 'NODE LIST';
    }
  };

  useEffect(() => {
    fetchNodes();
  }, [type, userId, videoId]);

  const fetchNodes = async () => {
    setLoading(true);
    try {
      let data = [];
      let error = null;

      if (type === 'followers') {
        const { data: follows, error: followError } = await supabase
          .from('follows')
          .select('follower_id')
          .eq('following_id', userId);
        
        if (followError) throw followError;
        const followerIds = follows.map(f => f.follower_id);
        
        if (followerIds.length > 0) {
          const { data: profileData, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .in('id', followerIds);
          if (profileError) throw profileError;
          data = profileData;
        }
      } else if (type === 'following') {
        const { data: follows, error: followError } = await supabase
          .from('follows')
          .select('following_id')
          .eq('follower_id', userId);
        
        if (followError) throw followError;
        const followingIds = follows.map(f => f.following_id);
        
        if (followingIds.length > 0) {
          const { data: profileData, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .in('id', followingIds);
          if (profileError) throw profileError;
          data = profileData;
        }
      } else if (type === 'likers') {
        const { data: likes, error: likesError } = await supabase
          .from('video_likes')
          .select('user_id, created_at')
          .eq('video_id', videoId)
          .order('created_at', { ascending: false });

        if (likesError) throw likesError;

        const likerIds = [...new Set((likes || []).map((l) => l.user_id).filter(Boolean))];
        if (likerIds.length > 0) {
          const { data: profileData, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .in('id', likerIds);
          if (profileError) throw profileError;
          const order = new Map(likerIds.map((id, i) => [id, i]));
          data = (profileData || []).sort(
            (a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0),
          );
        }
      }

      if (error) throw error;

      // Optimized Follow Status Manifestation
      let nodesWithFollowStatus = [];
      if (data.length > 0 && currentUser?.id) {
        const nodeIds = data.map(n => n.id);
        const { data: followStatusData } = await supabase
          .from('follows')
          .select('following_id')
          .eq('follower_id', currentUser.id)
          .in('following_id', nodeIds);
        
        const followingSet = new Set(followStatusData?.map(f => f.following_id) || []);
        nodesWithFollowStatus = data.map(node => ({
          ...node,
          isFollowing: followingSet.has(node.id)
        }));
      } else {
        nodesWithFollowStatus = data.map(node => ({ ...node, isFollowing: false }));
      }

      setNodes(nodesWithFollowStatus);
    } catch (err) {
      console.error('[NodeList] Manifest Failure:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleToggleFollow = async (node) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const originalNodes = [...nodes];
    
    // Optimistic Update
    setNodes(prev => prev.map(n => n.id === node.id ? { ...n, isFollowing: !n.isFollowing } : n));

    const success = node.isFollowing 
      ? await unfollowUser(currentUser?.id, node.id)
      : await followUser(currentUser?.id, node.id);

    if (!success) {
      setNodes(originalNodes);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const renderNode = ({ item }) => (
    <BlurView intensity={20} tint="dark" style={styles.nodeCard}>
      <TouchableOpacity 
        style={styles.nodeLeft}
        onPress={() => navigation.push('UserProfile', { userId: item.id, username: item.username })}
      >
        <Image 
          source={{ uri: item.avatar_url || 'https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/public/system_assets/twin_placeholder.png' }} 
          style={[styles.avatar, { borderColor: item.vibe_color || vibe.primary }]} 
        />
        <View style={styles.nodeInfo}>
          <Text style={styles.username}>{item.username}</Text>
          <Text style={styles.fullName}>{item.full_name || 'Twin World Resident'}</Text>
        </View>
      </TouchableOpacity>

      {item.id !== currentUser?.id && (
        <TouchableOpacity 
          style={[
            styles.followBtn, 
            item.isFollowing ? styles.followingBtn : { backgroundColor: item.vibe_color || vibe.primary }
          ]}
          onPress={() => handleToggleFollow(item)}
        >
          <Text style={[styles.followBtnText, item.isFollowing && { color: 'rgba(255,255,255,0.6)' }]}>
            {item.isFollowing ? 'SYNCED' : 'FOLLOW'}
          </Text>
        </TouchableOpacity>
      )}
    </BlurView>
  );

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#0a0a0a', '#000']} style={StyleSheet.absoluteFill} />
      
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={28} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{getTitle()}</Text>
        <View style={{ width: 44 }} />
      </View>

      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator color={vibe.primary} size="large" />
          <Text style={styles.loadingText}>{i18n.t('synchronizing_nodes')}</Text>
        </View>
      ) : (
        <FlatList
          data={nodes}
          renderItem={renderNode}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          onRefresh={() => { setRefreshing(true); fetchNodes(); }}
          refreshing={refreshing}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={64} color="rgba(255,255,255,0.1)" />
              <Text style={styles.emptyTitle}>{i18n.t('no_nodes_manifested')}</Text>
              <Text style={styles.emptySubtitle}>{i18n.t('the_neural_network_is_currently_silent_i')}</Text>
            </View>
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)'
  },
  backBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 2 },
  listContent: { padding: 20, paddingBottom: 100 },
  nodeCard: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    padding: 12, 
    borderRadius: 20, 
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden'
  },
  nodeLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  avatar: { width: 50, height: 50, borderRadius: 25, borderWidth: 2 },
  nodeInfo: { gap: 2 },
  username: { color: '#fff', fontSize: 15, fontWeight: '800' },
  fullName: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: '600' },
  followBtn: { 
    paddingHorizontal: 16, 
    paddingVertical: 8, 
    borderRadius: 12, 
    minWidth: 90, 
    alignItems: 'center' 
  },
  followingBtn: { backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  followBtnText: { color: '#000', fontSize: 11, fontWeight: '900' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: '700', marginTop: 12, letterSpacing: 1 },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: 100 },
  emptyTitle: { color: '#fff', fontSize: 14, fontWeight: '900', letterSpacing: 2, marginTop: 20 },
  emptySubtitle: { color: 'rgba(255,255,255,0.3)', fontSize: 13, marginTop: 8, textAlign: 'center', paddingHorizontal: 40 },
});

export default NodeListScreen;
