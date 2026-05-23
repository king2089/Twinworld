import i18n from '../i18n';
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
  useWindowDimensions
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WebView } from 'react-native-webview';

import * as ImagePicker from 'expo-image-picker';
import RpmAvatarCreatorModal from '../components/RpmAvatarCreatorModal';
import { heygenService } from '../services/heygenService';
import { neuralTrainingService } from '../services/neuralTrainingService';
import { RPM_SERVICE_AVAILABLE, RPM_SHUTDOWN_MESSAGE } from '../config/rpmConfig';
import { rpmPortraitUrl } from '../services/readyPlayerMeService';
import { openaiVisionService } from '../services/openaiVisionService';
import { supabase } from '../utils/supabase';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';

const DEFAULT_TASKS = [
  { id: '1', title: 'Fine-tune twin vocal resonance coordinates', priority: 'HIGH', completed: false, category: 'brain' },
  { id: '2', title: 'Verify RLS policies for database tables', priority: 'HIGH', completed: true, category: 'shield' },
  { id: '3', title: 'Sync Sabine reverb decay RT60 values', priority: 'MID', completed: false, category: 'pulse' },
  { id: '4', title: 'Audit follower metrics for VIP testers', priority: 'MID', completed: false, category: 'account' },
  { id: '5', title: 'Generate daily AI short-form content script', priority: 'LOW', completed: false, category: 'movie' },
];

async function uploadTrainingImages(userId, uris) {
  const paths = [];
  for (let i = 0; i < uris.length; i += 1) {
    const uri = uris[i];
    const ext = (uri.split('.').pop() || 'jpg').split('?')[0];
    const path = `${userId}/${Date.now()}_${i}.${ext}`;
    const fileRes = await fetch(uri);
    const arrayBuffer = await fileRes.arrayBuffer();
    const { error } = await supabase.storage
      .from('training_data')
      .upload(path, arrayBuffer, { contentType: `image/${ext}`, upsert: true });
    if (!error) paths.push(path);
  }
  return paths;
}

export default function AISelfCreatorScreen({ navigation }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { vibe } = useTheme();
  const user = useAuthStore(state => state?.user);
  const authProfile = useAuthStore(state => state?.profile);

  const [screenMode, setScreenMode] = useState('identity'); // 'identity' | 'tasks'

  // Identity manifest
  const [twinName, setTwinName] = useState('');
  const [triggerWord, setTriggerWord] = useState('');
  const [trainingPhotoUris, setTrainingPhotoUris] = useState([]);
  const [rpmAvatar, setRpmAvatar] = useState(null);
  const [showRpmCreator, setShowRpmCreator] = useState(false);
  const [visionHint, setVisionHint] = useState('');
  const [visionLoading, setVisionLoading] = useState(false);
  const [manifesting, setManifesting] = useState(false);

  // Todo States
  const [tasks, setTasks] = useState([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState('MID'); // 'LOW' | 'MID' | 'HIGH'
  const [activeTab, setActiveTab] = useState('ALL'); // 'ALL' | 'PENDING' | 'COMPLETED'
  const [loading, setLoading] = useState(true);

  // HeyGen States
  const [showSummonModal, setShowSummonModal] = useState(false);
  const [heygenHTML, setHeygenHTML] = useState('');
  const [summonLoading, setSummonLoading] = useState(false);

  // Load Tasks
  useEffect(() => {
    const loadTasks = async () => {
      try {
        const stored = await AsyncStorage.getItem('@twin_todo_tasks');
        if (stored) {
          setTasks(JSON.parse(stored));
        } else {
          setTasks(DEFAULT_TASKS);
        }
      } catch (e) {
        console.error('[Todo Screen] Load failed:', e);
        setTasks(DEFAULT_TASKS);
      } finally {
        setLoading(false);
      }
    };
    loadTasks();
  }, []);

  // Save Tasks Helper
  const saveTasks = async (updatedTasks) => {
    try {
      await AsyncStorage.setItem('@twin_todo_tasks', JSON.stringify(updatedTasks));
    } catch (e) {
      console.error('[Todo Screen] Save failed:', e);
    }
  };

  // Add Task
  const handleAddTask = () => {
    if (!newTaskTitle.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert('Task Title Required', 'Please enter a description for the cognitive neural task.');
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const categoryMap = {
      HIGH: 'shield',
      MID: 'brain',
      LOW: 'pulse'
    };

    const task = {
      id: Date.now().toString(),
      title: newTaskTitle.trim(),
      priority: newTaskPriority,
      completed: false,
      category: categoryMap[newTaskPriority] || 'brain'
    };

    const updated = [task, ...tasks];
    setTasks(updated);
    saveTasks(updated);
    setNewTaskTitle('');
    setNewTaskPriority('MID');
  };

  // Toggle Completed State
  const handleToggleTask = (id) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const updated = tasks.map(t => {
      if (t.id === id) {
        return { ...t, completed: !t.completed };
      }
      return t;
    });
    setTasks(updated);
    saveTasks(updated);
  };

  // Delete Task
  const handleDeleteTask = (id) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const updated = tasks.filter(t => t.id !== id);
    setTasks(updated);
    saveTasks(updated);
  };

  // Summon HeyGen Live Portal
  const pickTrainingPhotos = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Photo access is needed for identity training.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 3,
      quality: 0.7,
    });
    if (!result.canceled && result.assets?.length) {
      const uris = result.assets.map((a) => a.uri).slice(0, 3);
      setTrainingPhotoUris(uris);
      setVisionHint('');
      setVisionLoading(true);
      openaiVisionService
        .analyzeTrainingImage({ imageUri: uris[0] })
        .then(({ analysis }) => {
          setVisionHint(analysis?.summary || analysis?.heygen_style_hint || '');
        })
        .catch(() => setVisionHint(''))
        .finally(() => setVisionLoading(false));
    }
  };

  const handleManifestIdentity = async () => {
    if (!user?.id) {
      Alert.alert('Sign In Required', 'Log in to manifest a neural identity.');
      return;
    }
    if (!twinName.trim() || !triggerWord.trim()) {
      Alert.alert('Missing Fields', 'Enter a twin name and trigger word.');
      return;
    }

    setManifesting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    try {
      let trainingImages = [];
      if (trainingPhotoUris.length > 0) {
        trainingImages = await uploadTrainingImages(user.id, trainingPhotoUris);
      }

      const portraitUrl = rpmAvatar?.avatarId
        ? rpmPortraitUrl(rpmAvatar.avatarId)
        : authProfile?.avatar_url || null;

      await neuralTrainingService.createAndTrainIdentity(
        user.id,
        {
          name: twinName.trim(),
          triggerWord: triggerWord.trim(),
          avatarUrl: portraitUrl,
          trainingImages,
          rpmAvatar,
        }
      );

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'Training Started',
        `"${twinName.trim()}" is fine-tuning now. Open Creator Studio to watch the neural console.`,
        [{ text: 'Open Studio', onPress: () => navigation.navigate('CreatorStudio') }, { text: 'OK', onPress: () => navigation.goBack() }]
      );
      setTwinName('');
      setTriggerWord('');
      setTrainingPhotoUris([]);
      setRpmAvatar(null);
    } catch (err) {
      Alert.alert('Manifest Failed', err.message || 'Could not start training.');
    } finally {
      setManifesting(false);
    }
  };

  const handleSummonTwin = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setSummonLoading(true);
    try {
      const { data: self } = await supabase
        .from('ai_selves')
        .select('id, status, config, model_id')
        .eq('user_id', user?.id)
        .eq('status', 'ready')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!self) {
        Alert.alert('Twin Not Ready', 'Complete photo manifest training before summoning the live portal.');
        return;
      }

      const cfg = self.config || {};
      const avatarId = cfg.heygen_look_id || cfg.avatar_id || self.model_id;
      const token = await heygenService.fetchAccessToken(avatarId, { selfId: self.id });
      if (!token) {
        throw new Error('Could not manifest HeyGen connection token. Ensure HEYGEN_API_KEY is set on Supabase.');
      }

      const html = heygenService.generateStreamingHTML(token, avatarId);
      setHeygenHTML(html);
      setShowSummonModal(true);
    } catch (err) {
      Alert.alert('Summon Portal Blocked', err.message);
    } finally {
      setSummonLoading(false);
    }
  };

  const handleWebViewMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'PORTAL_TERMINATE') {
        setShowSummonModal(false);
        setHeygenHTML('');
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch (e) {
      // Non-JSON events
    }
  };

  // Filter Tasks
  const filteredTasks = tasks.filter(t => {
    if (activeTab === 'PENDING') return !t.completed;
    if (activeTab === 'COMPLETED') return t.completed;
    return true;
  });

  // Calculate Metrics
  const completedCount = tasks.filter(t => t.completed).length;
  const totalCount = tasks.length;
  const syncPercentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 100;

  const renderTaskItem = ({ item }) => {
    const priorityColorMap = {
      HIGH: '#FF3399',
      MID: '#7B2FFF',
      LOW: '#00CCFF'
    };

    const categoryIconMap = {
      brain: 'brain',
      shield: 'shield-check-outline',
      pulse: 'pulse',
      account: 'account-cog-outline',
      movie: 'movie-play-outline'
    };

    return (
      <BlurView intensity={15} tint="light" style={[styles.taskCard, item.completed && styles.taskCardCompleted]}>
        <View style={styles.cardContentRow}>
          {/* Checkbox */}
          <TouchableOpacity 
            style={[styles.checkbox, item.completed && { borderColor: '#00FFCC', backgroundColor: 'rgba(0,255,204,0.1)' }]} 
            onPress={() => handleToggleTask(item.id)}
          >
            {item.completed && <Ionicons name="checkmark" size={16} color="#00FFCC" />}
          </TouchableOpacity>

          {/* Details */}
          <View style={styles.taskDetails}>
            <Text style={[styles.taskTitle, item.completed && styles.taskTitleCompleted]}>
              {item.title}
            </Text>
            <View style={styles.badgeRow}>
              <View style={[styles.priorityBadge, { backgroundColor: (priorityColorMap[item.priority] || '#fff') + '15', borderColor: priorityColorMap[item.priority] }]}>
                <Text style={[styles.priorityBadgeText, { color: priorityColorMap[item.priority] }]}>
                  {item.priority}
                </Text>
              </View>
              <MaterialCommunityIcons 
                name={categoryIconMap[item.category] || 'brain'} 
                size={14} 
                color="rgba(255,255,255,0.4)" 
                style={{ marginLeft: 8 }}
              />
            </View>
          </View>

          {/* Delete Button */}
          <TouchableOpacity 
            style={styles.deleteBtn} 
            onPress={() => handleDeleteTask(item.id)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="trash-outline" size={18} color="rgba(255,51,153,0.7)" />
          </TouchableOpacity>
        </View>
      </BlurView>
    );
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#05020c', '#000000']} style={StyleSheet.absoluteFillObject} />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity 
          style={styles.closeBtn} 
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {screenMode === 'identity' ? 'MANIFEST TWIN' : i18n.t('neural_task_forge')}
        </Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={styles.modeTabs}>
        {['identity', 'tasks'].map((mode) => (
          <TouchableOpacity
            key={mode}
            style={[styles.modeTab, screenMode === mode && { borderBottomColor: vibe.primary }]}
            onPress={() => {
              Haptics.selectionAsync();
              setScreenMode(mode);
            }}
          >
            <Text style={[styles.modeTabText, screenMode === mode && { color: '#fff', opacity: 1 }]}>
              {mode === 'identity' ? 'IDENTITY' : 'TASKS'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {screenMode === 'identity' ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        >
          <BlurView intensity={25} tint="dark" style={styles.addTaskCard}>
            <Text style={styles.sectionLabel}>NEURAL IDENTITY MANIFEST</Text>
            <Text style={styles.identityHint}>
              Name your twin, set a trigger word, and optionally add up to 3 reference photos. Training runs automatically in Creator Studio.
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Twin name (e.g. Nova)"
              placeholderTextColor="rgba(255,255,255,0.3)"
              value={twinName}
              onChangeText={setTwinName}
            />
            <TextInput
              style={styles.input}
              placeholder="Trigger word (e.g. @nova)"
              placeholderTextColor="rgba(255,255,255,0.3)"
              value={triggerWord}
              onChangeText={setTriggerWord}
              autoCapitalize="none"
            />
            <TouchableOpacity style={styles.photoPickBtn} onPress={pickTrainingPhotos}>
              <MaterialCommunityIcons name="image-multiple" size={18} color={vibe.primary} />
              <Text style={[styles.photoPickText, { color: vibe.primary }]}>
                {trainingPhotoUris.length > 0
                  ? `${trainingPhotoUris.length} photo(s) selected`
                  : 'Add training photos (optional)'}
              </Text>
            </TouchableOpacity>
            {visionLoading ? (
              <Text style={styles.identityHint}>Analyzing likeness with GPT vision…</Text>
            ) : null}
            {visionHint ? (
              <Text style={styles.identityHint}>Vision: {visionHint}</Text>
            ) : null}
            {RPM_SERVICE_AVAILABLE ? (
              <TouchableOpacity
                style={[styles.photoPickBtn, { marginTop: 10 }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setShowRpmCreator(true);
                }}
              >
                <MaterialCommunityIcons name="human-greeting-variant" size={18} color={vibe.secondary} />
                <Text style={[styles.photoPickText, { color: vibe.secondary }]}>
                  {rpmAvatar?.avatarId
                    ? `3D avatar linked (${rpmAvatar.avatarId.slice(0, 8)}…)`
                    : 'Design 3D avatar (Ready Player Me)'}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.photoPickBtn, { marginTop: 10, opacity: 0.55 }]}
                onPress={() => {
                  Alert.alert('Ready Player Me unavailable', RPM_SHUTDOWN_MESSAGE);
                }}
              >
                <MaterialCommunityIcons name="human-greeting-variant" size={18} color="rgba(255,255,255,0.35)" />
                <Text style={[styles.photoPickText, { color: 'rgba(255,255,255,0.35)' }]}>
                  3D avatar studio (RPM discontinued)
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.summonBtn, { marginTop: 16, opacity: manifesting ? 0.6 : 1 }]}
              onPress={handleManifestIdentity}
              disabled={manifesting}
            >
              <LinearGradient colors={[vibe.primary, vibe.secondary]} style={styles.summonBtnGradient}>
                {manifesting ? (
                  <ActivityIndicator color="#000" size="small" />
                ) : (
                  <Text style={styles.summonBtnText}>START NEURAL TRAINING</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </BlurView>

          <NeuralBlurHero loading={summonLoading} onPress={handleSummonTwin} vibe={vibe} />
        </ScrollView>
      ) : (
      <FlatList
        data={filteredTasks}
        renderItem={renderTaskItem}
        keyExtractor={item => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
        ListHeaderComponent={
          <>
            <NeuralBlurHero 
              loading={summonLoading} 
              onPress={handleSummonTwin} 
              vibe={vibe} 
            />

            {/* Sync Progress HUD */}
            <View style={styles.progressHud}>
              <View style={styles.progressHudHeader}>
                <Text style={styles.progressLabel}>{i18n.t('twin_integrity_matrix')}</Text>
                <Text style={[styles.progressVal, { color: vibe.primary }]}>{syncPercentage}% SYNC</Text>
              </View>
              <View style={styles.progressBarBg}>
                <LinearGradient
                  colors={[vibe.primary, vibe.secondary]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.progressBarFill, { width: `${syncPercentage}%` }]}
                />
              </View>
              <Text style={styles.progressDesc}>
                {completedCount} of {totalCount} calibration tasks successfully integrated.
              </Text>
            </View>

            {/* Add Task Control Center */}
            <BlurView intensity={25} tint="dark" style={styles.addTaskCard}>
              <Text style={styles.sectionLabel}>{i18n.t('new_neural_task')}</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter cognitive task description..."
                placeholderTextColor="rgba(255,255,255,0.3)"
                value={newTaskTitle}
                onChangeText={setNewTaskTitle}
              />
              <View style={styles.prioritySelectorRow}>
                {['LOW', 'MID', 'HIGH'].map(p => (
                  <TouchableOpacity
                    key={p}
                    style={[
                      styles.priorityPill,
                      newTaskPriority === p && {
                        backgroundColor: p === 'HIGH' ? 'rgba(255,51,153,0.15)' : p === 'MID' ? 'rgba(123,47,255,0.15)' : 'rgba(0,204,255,0.15)',
                        borderColor: p === 'HIGH' ? '#FF3399' : p === 'MID' ? '#7B2FFF' : '#00CCFF'
                      }
                    ]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setNewTaskPriority(p);
                    }}
                  >
                    <Text style={[
                      styles.priorityPillText,
                      newTaskPriority === p && {
                        color: p === 'HIGH' ? '#FF3399' : p === 'MID' ? '#7B2FFF' : '#00CCFF',
                        fontWeight: '900'
                      }
                    ]}>
                      {p}
                    </Text>
                  </TouchableOpacity>
                ))}
                
                <TouchableOpacity style={styles.addButton} onPress={handleAddTask}>
                  <LinearGradient 
                    colors={[vibe.primary, vibe.secondary]} 
                    style={styles.addButtonGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  >
                    <Ionicons name="add" size={24} color="#fff" />
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </BlurView>

            {/* Tabs Filter Bar */}
            <View style={styles.tabsContainer}>
              {['ALL', 'PENDING', 'COMPLETED'].map(tab => (
                <TouchableOpacity
                  key={tab}
                  style={[styles.tab, activeTab === tab && { borderBottomColor: vibe.primary }]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setActiveTab(tab);
                  }}
                >
                  <Text style={[styles.tabText, activeTab === tab && { color: '#fff', fontWeight: '900' }]}>
                    {tab}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="clipboard-check-outline" size={48} color="rgba(255,255,255,0.2)" />
            <Text style={styles.emptyText}>{i18n.t('no_neural_tasks_in_this_registry')}</Text>
            <Text style={styles.emptySub}>{i18n.t('all_calibration_systems_are_clear')}</Text>
          </View>
        }
      />
      )}

      {RPM_SERVICE_AVAILABLE ? (
        <RpmAvatarCreatorModal
          visible={showRpmCreator}
          onClose={() => setShowRpmCreator(false)}
          onAvatarExported={(payload) => {
            setRpmAvatar(payload);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }}
        />
      ) : null}

      {/* WebRTC Live Avatar Modal Overlay */}
      {showSummonModal && heygenHTML && (
        <View style={StyleSheet.absoluteFillObject}>
          <LinearGradient colors={['rgba(5, 8, 22, 0.99)', '#030206']} style={StyleSheet.absoluteFillObject} />
          <SafeAreaView style={{ flex: 1 }}>
            <View style={styles.portalHeader}>
              <Text style={styles.portalHeaderTitle}>{i18n.t('heygen_active_portal')}</Text>
              <TouchableOpacity 
                style={styles.portalCloseBtn} 
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setShowSummonModal(false); setHeygenHTML(''); }}
              >
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.portalWebviewContainer}>
              <WebView
                originWhitelist={['*']}
                source={{ html: heygenHTML }}
                style={styles.portalWebview}
                onMessage={handleWebViewMessage}
                javaScriptEnabled={true}
                domStorageEnabled={true}
                mediaPlaybackRequiresUserAction={false}
                allowsInlineMediaPlayback={true}
                onPermissionRequest={(event) => {
                  event.grant(event.resources);
                }}
              />
            </View>
          </SafeAreaView>
        </View>
      )}
    </View>
  );
}

// Hero banner sub-component
function NeuralBlurHero({ loading, onPress, vibe }) {
  return (
    <BlurView intensity={35} tint="dark" style={styles.heroCard}>
      <LinearGradient 
        colors={['rgba(0, 255, 204, 0.1)', 'rgba(123, 47, 255, 0.05)']} 
        style={StyleSheet.absoluteFillObject} 
      />
      <View style={styles.heroContent}>
        <View style={styles.heroBadge}>
          <Text style={styles.heroBadgeText}>{i18n.t('live_heygen_calibrator')}</Text>
        </View>
        <Text style={styles.heroTitle}>{i18n.t('summon_interactive_avatar')}</Text>
        <Text style={styles.heroSubtitle}>{i18n.t('audit_speech_response_latency_and_vocal_')}</Text>
        <TouchableOpacity 
          style={styles.summonBtn} 
          onPress={onPress}
          disabled={loading}
        >
          <LinearGradient
            colors={['#00FFCC', '#7B2FFF']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.summonBtnGradient}
          >
            {loading ? (
              <ActivityIndicator color="#000" size="small" />
            ) : (
              <>
                <Ionicons name="flash" size={16} color="#000" style={{ marginRight: 6 }} />
                <Text style={styles.summonBtnText}>{i18n.t('summon_avatar')}</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </BlurView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000'
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    height: 60,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)'
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.04)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  headerTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20
  },
  modeTabs: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  modeTab: {
    flex: 1,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    alignItems: 'center',
  },
  modeTabText: {
    color: 'rgba(255,255,255,0.35)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  identityHint: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 14,
  },
  photoPickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  photoPickText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroCard: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 204, 0.15)',
    marginBottom: 20
  },
  heroContent: {
    padding: 24
  },
  heroBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0, 255, 204, 0.15)',
    borderWidth: 1,
    borderColor: '#00FFCC',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 12
  },
  heroBadgeText: {
    color: '#00FFCC',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1
  },
  heroTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 6
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 20
  },
  summonBtn: {
    borderRadius: 16,
    overflow: 'hidden'
  },
  summonBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    paddingHorizontal: 20
  },
  summonBtnText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1
  },
  progressHud: {
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20
  },
  progressHudHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  progressLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5
  },
  progressVal: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1
  },
  progressBarBg: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 10
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3
  },
  progressDesc: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    lineHeight: 16
  },
  addTaskCard: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    padding: 20,
    marginBottom: 25
  },
  sectionLabel: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginBottom: 12
  },
  input: {
    height: 50,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    borderRadius: 14,
    paddingHorizontal: 15,
    color: '#fff',
    fontSize: 13,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 12
  },
  prioritySelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  priorityPill: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.02)'
  },
  priorityPillText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    overflow: 'hidden'
  },
  addButtonGradient: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center'
  },
  tabsContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
    marginBottom: 20
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    alignItems: 'center'
  },
  tabText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1
  },
  taskCard: {
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    marginBottom: 12
  },
  taskCardCompleted: {
    borderColor: 'rgba(0, 255, 204, 0.05)',
    opacity: 0.75
  },
  cardContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  taskDetails: {
    flex: 1
  },
  taskTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
    marginBottom: 6
  },
  taskTitleCompleted: {
    color: 'rgba(255,255,255,0.35)',
    textDecorationLine: 'line-through'
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  priorityBadge: {
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2
  },
  priorityBadgeText: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5
  },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 51, 153, 0.06)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 10
  },
  emptyText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700'
  },
  emptySub: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11
  },
  portalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    height: 60,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)'
  },
  portalHeaderTitle: {
    color: '#00FFCC',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2
  },
  portalCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  portalWebviewContainer: {
    flex: 1,
    margin: 20,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 204, 0.2)',
    backgroundColor: '#030206'
  },
  portalWebview: {
    flex: 1,
    backgroundColor: '#030206'
  }
});
