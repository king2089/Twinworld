import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../store/useAuthStore';
import { twinMapService } from '../services/twinMapService';
import { notificationService } from '../services/notificationService';

const TwinMapSubmitScreen = ({ navigation, route }) => {
  const { arenaId, entryId: routeEntryId } = route.params;
  const user = useAuthStore((s) => s?.user);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [entryId, setEntryId] = useState(routeEntryId);

  const load = useCallback(async () => {
    if (!user?.id) return;
    try {
      const list = await twinMapService.fetchUserVideos(user.id);
      setVideos(list);
      if (!entryId) {
        const me = await twinMapService.fetchMyEntry(arenaId, user.id);
        if (me?.id) setEntryId(me.id);
      }
    } catch (e) {
      Alert.alert('Videos', e.message);
    } finally {
      setLoading(false);
    }
  }, [user?.id, arenaId, entryId]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (videoId) => {
    if (!entryId) {
      Alert.alert('Entry required', 'Enter the arena first from the map.');
      return;
    }
    setSubmitting(true);
    try {
      await twinMapService.submitVideoEntry(entryId, videoId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await notificationService.sendPushNotification(
        user.id,
        'Twin Map',
        'Your arena video is locked in. Scores refresh as engagement grows.',
        { type: 'twin_map_submit', arena_id: arenaId, video_id: videoId },
        user.id
      );
      navigation.navigate('TwinMapArena', { arenaId });
    } catch (e) {
      Alert.alert('Submit failed', e.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.title}>SUBMIT ARENA VIDEO</Text>
          <View style={{ width: 24 }} />
        </View>

        <TouchableOpacity
          style={styles.recordCta}
          onPress={() => navigation.navigate('Camera', { initialMode: 'POST' })}
        >
          <MaterialCommunityIcons name="camera-plus" size={22} color="#FF3399" />
          <Text style={styles.recordCtaText}>Record & publish new video</Text>
        </TouchableOpacity>

        {loading ? (
          <ActivityIndicator color="#FF3399" style={{ marginTop: 40 }} />
        ) : (
          <FlatList
            data={videos}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <Text style={styles.empty}>
                No published videos yet. Tap above to record, then return here to submit.
              </Text>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.row}
                disabled={submitting}
                onPress={() => submit(item.id)}
              >
                <Image
                  source={{ uri: item.thumbnail_url || 'https://via.placeholder.com/120' }}
                  style={styles.thumb}
                />
                <View style={styles.meta}>
                  <Text style={styles.caption} numberOfLines={2}>
                    {item.caption || 'Untitled transmission'}
                  </Text>
                  <Text style={styles.stats}>
                    {item.views ?? 0} views · {item.like_count ?? 0} likes
                  </Text>
                </View>
                {submitting ? (
                  <ActivityIndicator color="#FF3399" />
                ) : (
                  <Ionicons name="checkmark-circle" size={28} color="#FF3399" />
                )}
              </TouchableOpacity>
            )}
          />
        )}
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#050810' },
  safe: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  title: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  recordCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,51,153,0.35)',
    backgroundColor: 'rgba(255,51,153,0.08)',
  },
  recordCtaText: { color: '#FF3399', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  list: { padding: 16, paddingBottom: 40 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,51,153,0.2)',
  },
  thumb: { width: 56, height: 56, borderRadius: 8 },
  meta: { flex: 1 },
  caption: { color: '#fff', fontSize: 13, fontWeight: '700' },
  stats: { color: 'rgba(255,255,255,0.45)', fontSize: 11, marginTop: 4 },
  empty: { color: '#666', textAlign: 'center', marginTop: 40, fontSize: 14 },
});

export default TwinMapSubmitScreen;
