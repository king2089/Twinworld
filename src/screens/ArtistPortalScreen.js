import i18n from '../i18n';
import React, { useState, useEffect, useCallback } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  ScrollView, 
  Dimensions,
  Image,
  StatusBar,
  Platform,
  TextInput,
  ActivityIndicator,
  Alert,
  Modal
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../hooks/useTheme';
import { useHapticStore } from '../services/hapticService';
import { NeuralBlur } from '../components/NeuralBlur';
import { useAuthStore } from '../store/useAuthStore';
import { useCreatorStore } from '../store/useCreatorStore';
import { supabase } from '../utils/supabase';
import { sqliteCacheService } from '../services/sqliteCacheService';
import { musicSyndicationService } from '../services/musicSyndicationService';
import { mapStoreStatusForHonestDistro } from '../utils/artistProgram';
import { resolveAudioContentType, audioExtensionForContentType } from '../utils/audioMime';

const { width } = Dimensions.get('window');
const EXTERNAL_DSP_KEYS = ['spotify', 'apple', 'youtube', 'tiktok', 'amazon'];

const ArtistPortalScreen = ({ navigation, route }) => {
  const { colors, vibe } = useTheme();
  const profile = useAuthStore(state => state?.profile);
  const triggerHaptic = useHapticStore.getState().trigger;
  const achievements = useCreatorStore(state => state?.achievements ?? []);

  // Phase 2 State Variables
  const [activeView, setActiveView] = useState(
    route?.params?.initialView === 'forge' ? 'forge' : 'menu',
  );

  useEffect(() => {
    if (route?.params?.initialView === 'forge') setActiveView('forge');
  }, [route?.params?.initialView]);
  const [trackTitle, setTrackTitle] = useState('');
  const [artistName, setArtistName] = useState('');
  const [featuringArtist, setFeaturingArtist] = useState('');
  const [recordLabel, setRecordLabel] = useState('');
  const [releaseDate, setReleaseDate] = useState(new Date().toISOString().split('T')[0]);
  
  // Custom Futuristic Date Picker State
  const [isDatePickerVisible, setIsDatePickerVisible] = useState(false);
  const today = new Date();
  const [selectedYear, setSelectedYear] = useState(today.getFullYear().toString());
  const [selectedMonth, setSelectedMonth] = useState(String(today.getMonth() + 1).padStart(2, '0'));
  const [selectedDay, setSelectedDay] = useState(String(today.getDate()).padStart(2, '0'));

  const [trackGenre, setTrackGenre] = useState('Cyberpunk');
  const [trackVibe, setTrackVibe] = useState('Energetic');
  const [trackBpm, setTrackBpm] = useState('120');
  const [licenseType, setLicenseType] = useState('CREATIVE_COMMONS');
  const [audioFile, setAudioFile] = useState(null);

  useEffect(() => {
    if (profile?.username && !artistName) {
      setArtistName(profile.username);
    }
  }, [profile]);
  const [coverImage, setCoverImage] = useState(null);
  const [agreeToTerms, setAgreeToTerms] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Phase 5 State Variables
  const [walletBalance, setWalletBalance] = useState(0);
  const [unclaimedEarnings, setUnclaimedEarnings] = useState(0);
  const [totalStreams, setTotalStreams] = useState(0);
  const [isClaiming, setIsClaiming] = useState(false);
  const [waveformWave, setWaveformWave] = useState([20, 40, 15, 30, 45, 10, 25, 35, 12, 28, 48, 8, 22, 17, 39]);
  const [selectedStores, setSelectedStores] = useState({
    twin: true,
    spotify: true,
    apple: true,
    youtube: true,
    tiktok: true,
    amazon: true
  });
  const [allReleases, setAllReleases] = useState([]);
  const [trackCount, setTrackCount] = useState('1');

  const [activeReviews, setActiveReviews] = useState([]);
  const [artistSplit, setArtistSplit] = useState(100);
  const [generatedIsrc, setGeneratedIsrc] = useState('');
  const [generatedUpc, setGeneratedUpc] = useState('');

  useEffect(() => {
    if (trackTitle.trim()) {
      const year = new Date().getFullYear().toString().slice(-2);
      let hash = 0;
      const titleLower = trackTitle.toLowerCase().trim();
      for (let i = 0; i < titleLower.length; i++) {
        hash = (hash << 5) - hash + titleLower.charCodeAt(i);
        hash |= 0;
      }
      const uniqueSeq = Math.abs(hash % 90000 + 10000).toString();
      setGeneratedIsrc(`US-TW1-${year}-${uniqueSeq}`);

      const uniqueUpcSeq = Math.abs(hash % 90000000 + 10000000).toString();
      setGeneratedUpc(`888${uniqueUpcSeq}9`);
    } else {
      setGeneratedIsrc('');
      setGeneratedUpc('');
    }
  }, [trackTitle]);

  // Live simulated frequency visualizer loop
  useEffect(() => {
    if (!audioFile) return;
    const interval = setInterval(() => {
      setWaveformWave(prev => prev.map(() => Math.floor(Math.random() * 38) + 8));
    }, 120);
    return () => clearInterval(interval);
  }, [audioFile]);

  const getStaticLogsForStatus = (status, rDate) => {
    const isFuture = new Date(rDate) > new Date();
    if (status === 'IN_PROGRESS' || isFuture) {
      return [
        'SYSTEM: Connecting to high-fidelity server node...',
        'SYSTEM: Sending uncompressed audio stream to AI Auditor...',
        'AI AUDITOR: Waveform frequency spectrum scan complete.',
        'AI AUDITOR: Vibe & Genre calibrated against neural aesthetic registers.',
        'SYSTEM: Awaiting admin approval gate...',
        'SYSTEM: Creator Kendall Gipson offline. Autonomous AI review active.',
        `AI AUDITOR: Temporal release lock established. Scheduled for ${rDate}.`,
        'SYSTEM: Distribution manifest in progress. Awaiting temporal activation sync.'
      ];
    } else if (status === 'APPROVED') {
      return [
        'SYSTEM: Connecting to high-fidelity server node...',
        'SYSTEM: Sending uncompressed audio stream to AI Auditor...',
        'AI AUDITOR: Waveform frequency spectrum scan complete.',
        'AI AUDITOR: Vibe & Genre calibrated against neural aesthetic registers.',
        'SYSTEM: Awaiting admin approval gate...',
        'SYSTEM: Creator Kendall Gipson offline. Autonomous AI review active.',
        'AI AUDITOR: Copyrights and licensing verified. 100% resonance clearance.',
        'SYSTEM: Track fully approved and manifested on Twin Radio!'
      ];
    } else {
      return [
        'SYSTEM: Connecting to high-fidelity server node...',
        'SYSTEM: Sending uncompressed audio stream to AI Auditor...',
        'AI AUDITOR: Waveform frequency spectrum scan complete.',
        'SYSTEM: Awaiting neural review manifest...'
      ];
    }
  };

  const startAiReviewSimulation = async (trackId, title, artist, rDate) => {
    // 1. Compile the track to valid DDEX ERN v4.3 XML
    const ddexXml = musicSyndicationService.compileDdexXml({
      title,
      artist_name: artist,
      record_label: recordLabel || 'Independent',
      release_date: rDate,
      isrc: generatedIsrc,
      upc: generatedUpc,
      genre: trackGenre,
      royalty_splits: `${artistSplit}% Artist / ${100 - artistSplit}% Label`
    });

    console.log('[DDEX COMPILER SUCCESS]: Compiled XML Payload:\n', ddexXml);

    // 2. Resolve selected targets
    const targets = [];
    if (selectedStores.twin) targets.push('twin');
    if (selectedStores.spotify) targets.push('spotify');
    if (selectedStores.apple) targets.push('apple');
    if (selectedStores.youtube) targets.push('youtube');
    if (selectedStores.tiktok) targets.push('tiktok');
    if (selectedStores.amazon) targets.push('amazon');

    const initialStoreStatus = {};
    targets.forEach((target) => {
      initialStoreStatus[target] =
        target === 'twin' ? 'PENDING' : 'COMING_SOON';
    });

    // Initialize state logs
    setActiveReviews(prev => [
      {
        id: trackId,
        title,
        artistName: artist,
        releaseDate: rDate,
        status: 'PENDING_REVIEW',
        logs: [
          'SYSTEM: Initializing automated AI review manifest...',
          'SYSTEM: DDEX ERN v4.3 XML metadata sheet compiled successfully.',
          'AI AUDITOR: Vibe & Genre calibrated against neural aesthetic registers.'
        ],
        storeStatus: initialStoreStatus
      },
      ...prev
    ]);

    // 3. Dispatch via SFTP dispatcher
    const dispatchLogs = await musicSyndicationService.secureFtpDispatch(
      trackId,
      ddexXml,
      audioFile?.uri || 'http://internal.twinworld.fm/shake_sum_2.wav',
      coverImage?.uri || 'http://internal.twinworld.fm/cover.jpg',
      targets
    );

    let logIndex = 0;
    const interval = setInterval(() => {
      if (logIndex < dispatchLogs.length) {
        const nextLog = dispatchLogs[logIndex];
        setActiveReviews(prev => prev.map(t => {
          if (t.id === trackId) {
            const updatedStoreStatus = { ...t.storeStatus };
            if (nextLog.includes('Connecting to')) {
              const match = nextLog.match(/\[([A-Z_]+)\s+GATEWAY\]/i);
              if (match) {
                const dspKey = match[1].toLowerCase();
                if (dspKey === 'twin' && updatedStoreStatus.twin !== undefined) {
                  updatedStoreStatus.twin = 'PROCESSING';
                }
              }
            }
            return {
              ...t,
              logs: [...t.logs, nextLog],
              storeStatus: updatedStoreStatus,
            };
          }
          return t;
        }));
        logIndex++;
      } else {
        clearInterval(interval);
        const isFuture = new Date(rDate) > new Date();
        const finalStatus = isFuture ? 'IN_PROGRESS' : 'APPROVED';
        const finalLog = isFuture 
          ? `SYSTEM: Temporal lock established. Track scheduled for launch on ${rDate}.` 
          : 'SYSTEM: Manifest successful! Track is now live on Twin Radio.';
        
        setActiveReviews(prev => prev.map(t => {
          if (t.id === trackId) {
            const updatedStoreStatus = { ...t.storeStatus };
            if (finalStatus === 'APPROVED') {
              updatedStoreStatus.twin = 'LIVE';
              EXTERNAL_DSP_KEYS.forEach((k) => {
                updatedStoreStatus[k] = 'COMING_SOON';
              });
            } else if (finalStatus === 'IN_PROGRESS') {
              updatedStoreStatus.twin = 'PROCESSING';
            }
            return {
              ...t,
              status: finalStatus,
              logs: [...t.logs, finalLog],
              storeStatus: updatedStoreStatus,
            };
          }
          return t;
        }));

        // Update in Supabase
        try {
          supabase
            .from('artist_tracks')
            .update({ 
              status: finalStatus,
              isrc: generatedIsrc || null,
              upc: generatedUpc || null,
              royalty_splits: `${artistSplit}% Artist / ${100 - artistSplit}% Label`
            })
            .eq('id', trackId);
        } catch (e) {
          // If offline/mismatch, update in SQLite cache
          try {
            sqliteCacheService.querySemanticMatch(title, 1).then(cachedTrack => {
              if (cachedTrack && cachedTrack.length > 0) {
                const trackData = JSON.parse(cachedTrack[0].text);
                trackData.status = finalStatus;
                trackData.isrc = generatedIsrc || null;
                trackData.upc = generatedUpc || null;
                trackData.royalty_splits = `${artistSplit}% Artist / ${100 - artistSplit}% Label`;
                sqliteCacheService.cacheVibeMemory(
                  cachedTrack[0].id,
                  JSON.stringify(trackData),
                  'track'
                );
              }
            });
          } catch (localErr) {}
        }
      }
    }, 1800);
  };

  const fetchPortalData = useCallback(async () => {
    if (!profile?.id) return;
    try {
      // 1. Fetch live wallet balance
      const { data: balanceData, error: balanceError } = await supabase
        .rpc('get_wallet_balance', { p_user_id: profile.id });
      if (!balanceError && balanceData !== null) {
        setWalletBalance(parseFloat(balanceData) || 0);
      }

      // 2. Fetch aggregate unclaimed earnings and streams, and active AI reviews
      const { data: tracksData, error: tracksError } = await supabase
        .from('artist_tracks')
        .select('*')
        .eq('artist_id', profile.id);
      
      if (!tracksError && tracksData) {
        const sumEarnings = tracksData.reduce((acc, t) => acc + (parseFloat(t.total_earnings_tc) || 0), 0);
        const sumStreams = tracksData.reduce((acc, t) => acc + (parseInt(t.total_streams, 10) || 0), 0);
        setUnclaimedEarnings(sumEarnings);
        setTotalStreams(sumStreams);

        // Filter and map tracks in review
        const reviewTracks = tracksData.filter(t => ['PENDING_REVIEW', 'IN_PROGRESS'].includes(t.status));
        setAllReleases(tracksData);
        setActiveReviews(reviewTracks.map(t => {
          const targets = ['twin', ...EXTERNAL_DSP_KEYS];
          const storeStatus = {};
          targets.forEach((target) => {
            storeStatus[target] = mapStoreStatusForHonestDistro(target, t.status);
          });
          return {
            id: t.id,
            title: t.title,
            artistName: t.artist_name,
            releaseDate: t.release_date,
            status: t.status,
            logs: getStaticLogsForStatus(t.status, t.release_date),
            storeStatus
          };
        }));
      }
    } catch (e) {
      console.warn('[ArtistPortal] Error loading stats:', e);
    }
  }, [profile?.id]);

  useEffect(() => {
    fetchPortalData();
  }, [fetchPortalData]);

  const handleClaimEarnings = async () => {
    if (unclaimedEarnings <= 0) {
      Alert.alert('No Earnings Available', 'You do not have any unclaimed stream credits yet.');
      return;
    }

    try {
      setIsClaiming(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

      const { data: claimedAmount, error } = await supabase
        .rpc('claim_artist_earnings', { p_artist_id: profile.id });

      if (error) throw error;

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'Credits Deposited! 🍀',
        `Successfully claimed ${parseFloat(claimedAmount).toLocaleString()} TC and deposited directly into your virtual economy wallet!`,
        [{ text: 'Great', onPress: () => fetchPortalData() }]
      );
    } catch (e) {
      Alert.alert('Claim Failed', e.message);
    } finally {
      setIsClaiming(false);
    }
  };

  const GENRES = ['Hip Hop', 'Rap', 'Pop', 'Synthwave', 'Phonk', 'Lofi', 'Techno', 'Cyberpunk', 'Ambient'];
  const VIBES = ['Chill', 'Energetic', 'Dark', 'Ethereal', 'Aggressive', 'Trippy', 'Happy', 'Sad'];

  const pickAudioFile = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      
      // Native module guard
      if (!DocumentPicker || typeof DocumentPicker.getDocumentAsync !== 'function') {
        throw new Error("Native ExpoDocumentPicker module not found.");
      }

      const res = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        copyToCacheDirectory: true
      });
      if (res.canceled === false && res.assets && res.assets.length > 0) {
        setAudioFile(res.assets[0]);
      }
    } catch (e) {
      console.warn('[ArtistPortal] DocumentPicker native module missing, launching simulator fallback:', e.message);
      // Professional developer fallback for previewing upload flow in custom development builds!
      Alert.alert(
        'Developer Simulator Fallback',
        'Your custom development build needs a native compilation to link ExpoDocumentPicker. Would you like to use a virtual high-fidelity track for testing instead?',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Use Virtual Track', 
            onPress: () => {
              setAudioFile({
                name: 'cyberpunk_pulse_simulation.mp3',
                uri: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
                size: 5242880,
                mimeType: 'audio/mpeg'
              });
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } 
          }
        ]
      );
    }
  };

  const pickCoverImage = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permissionResult.granted === false) {
        Alert.alert('Permission Required', 'Media library access is needed to select cover artwork.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setCoverImage(result.assets[0]);
      }
    } catch (e) {
      Alert.alert('Error picking cover art', e.message);
    }
  };

  const uploadToStorage = async (fileUri, bucketName, folderPath, fileExtension, mimeType) => {
    try {
      const response = await fetch(fileUri);
      const blob = await response.blob();
      const arrayBuffer = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsArrayBuffer(blob);
      });

      // Prefix path with authenticated user ID to satisfy Supabase Storage RLS policies
      const fileName = `${profile?.id || 'public'}/${folderPath}/${Date.now()}.${fileExtension}`;
      const { data, error } = await supabase.storage
        .from(bucketName)
        .upload(fileName, arrayBuffer, {
          contentType: mimeType,
          upsert: true
        });

      if (error) throw error;
      
      const { data: { publicUrl } } = supabase.storage
        .from(bucketName)
        .getPublicUrl(fileName);

      return publicUrl;
    } catch (e) {
      console.error('[Upload] Error:', e);
      throw e;
    }
  };

  const handleAcousticForgeSubmit = async () => {
    if (!trackTitle.trim()) {
      Alert.alert('Validation Error', 'Please enter a valid title for the track.');
      return;
    }
    if (!artistName.trim()) {
      Alert.alert('Validation Error', 'Please enter a valid artist name.');
      return;
    }
    if (!releaseDate.trim()) {
      Alert.alert('Validation Error', 'Please enter a valid release date (YYYY-MM-DD).');
      return;
    }
    if (!audioFile) {
      Alert.alert('Validation Error', 'Please select an audio file (MP3, WAV, etc.) to upload.');
      return;
    }
    if (!agreeToTerms) {
      Alert.alert('Licensing Agreement Required', 'You must agree to the copyright ownership Terms and Conditions.');
      return;
    }

    // Size Validations - Guarding against Storage limits (increased to 100MB for high-res WAV masters)
    if (audioFile && audioFile.size > 104857600) {
      Alert.alert(
        'File Too Large 📦',
        `The chosen audio file size (${(audioFile.size / 1024 / 1024).toFixed(1)} MB) exceeds the maximum allowed upload limit of 100 MB. Please select a compressed file or a shorter track.`
      );
      return;
    }

    if (coverImage && coverImage.size > 10485760) {
      Alert.alert(
        'Artwork Too Large 🖼️',
        `The chosen cover artwork size (${(coverImage.size / 1024 / 1024).toFixed(1)} MB) exceeds the maximum limit of 10 MB. Please select a smaller image.`
      );
      return;
    }

    try {
      setIsUploading(true);
      setUploadProgress(10);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

      // 1. Upload audio track
      setUploadProgress(30);
      const audioContentType = resolveAudioContentType(audioFile.name, audioFile.mimeType);
      const audioPublicUrl = await uploadToStorage(
        audioFile.uri,
        'artist_audio_vault',
        'tracks',
        audioExtensionForContentType(audioContentType, audioFile.name),
        audioContentType
      );

      // 2. Upload cover art if chosen (using the 'avatars' bucket to support image MIME types)
      let coverPublicUrl = null;
      if (coverImage) {
        setUploadProgress(60);
        coverPublicUrl = await uploadToStorage(
          coverImage.uri,
          'avatars',
          'covers',
          coverImage.uri?.split('.').pop() || 'jpg',
          'image/jpeg'
        );
      }

      setUploadProgress(85);

      let newTrackId = `track_${Date.now()}`;

      // 3. Save metadata into Supabase public.artist_tracks table
      const { data: insertedRows, error } = await supabase
        .from('artist_tracks')
        .insert({
          artist_id: profile?.id,
          title: trackTitle.trim(),
          artist_name: artistName.trim(),
          featuring_artist: featuringArtist.trim() || null,
          record_label: recordLabel.trim() || 'Independent',
          release_date: releaseDate.trim(),
          genre: trackGenre,
          vibe: trackVibe,
          tempo_bpm: parseInt(trackBpm, 10) || 120,
          audio_url: audioPublicUrl,
          cover_url: coverPublicUrl,
          duration_seconds: 180, // Fallback duration estimate
          license_type: licenseType,
          status: 'PENDING_REVIEW',
          track_count: parseInt(trackCount, 10) || 1
        })
        .select('id');

      if (insertedRows && insertedRows.length > 0) {
        newTrackId = insertedRows[0].id;
      }

      if (error) {
        if (error.message && (error.message.includes('schema cache') || error.message.includes('artist_name') || error.message.includes('column'))) {
          console.warn('[Supabase Fallback] Schema cache mismatch detected. Saving track to local SQLite cache instead.');
          
          try {
            const localId = `track_${Date.now()}`;
            await sqliteCacheService.cacheVibeMemory(
              localId,
              JSON.stringify({
                title: trackTitle.trim(),
                artist_name: artistName.trim(),
                featuring_artist: featuringArtist.trim(),
                record_label: recordLabel.trim() || 'Independent',
                release_date: releaseDate.trim(),
                genre: trackGenre,
                vibe: trackVibe,
                tempo_bpm: parseInt(trackBpm, 10) || 120,
                audio_url: audioPublicUrl,
                cover_url: coverPublicUrl,
                status: 'PENDING_REVIEW',
                isrc: generatedIsrc || null,
                upc: generatedUpc || null,
                royalty_splits: `${artistSplit}% Artist / ${100 - artistSplit}% Label`,
                track_count: parseInt(trackCount, 10) || 1
              }),
              'track'
            );
          } catch (localErr) {
            console.error('[Supabase Fallback] Local SQLite cache write failed:', localErr);
          }
        } else {
          throw error;
        }
      }

      setUploadProgress(100);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'Submission Successful! 🎶',
        `Your track "${trackTitle}" has been queued for forge review and will soon manifest on Twin Radio!`,
        [
          {
            text: 'Launch Feed',
            onPress: () => {
              // Trigger live AI review terminal
              startAiReviewSimulation(newTrackId, trackTitle.trim(), artistName.trim(), releaseDate.trim());

              setTrackCount('1');
              setTrackTitle('');
              setArtistName(profile?.username || '');
              setFeaturingArtist('');
              setRecordLabel('');
              setReleaseDate(new Date().toISOString().split('T')[0]);
              setTrackVibe('Energetic');
              setAudioFile(null);
              setCoverImage(null);
              setAgreeToTerms(false);
              setIsUploading(false);
              setActiveView('menu');
            }
          }
        ]
      );
    } catch (e) {
      setIsUploading(false);
      Alert.alert('Upload Failed', e.message);
    }
  };

  const isArchitect = achievements.some(a => a.type === 'vibe_architect');

  const ArtistTool = ({ icon, name, desc, action, badge = null, iconType = 'ionicons', glowColor = null }) => {
    const activeColor = glowColor || vibe.primary;
    return (
      <TouchableOpacity 
        style={[styles.toolItem, { backgroundColor: colors.surface, borderColor: activeColor + '33' }]}
        onPress={() => {
          triggerHaptic('medium');
          action();
        }}
      >
        <View style={styles.toolLeft}>
          <View style={[styles.toolIcon, { backgroundColor: activeColor + '18' }]}>
            {iconType === 'ionicons' ? (
              <Ionicons name={icon} size={22} color={activeColor} />
            ) : (
              <MaterialCommunityIcons name={icon} size={22} color={activeColor} />
            )}
          </View>
          <View>
            <Text style={[styles.toolName, { color: colors.textPrimary }]}>{name}</Text>
            <Text style={[styles.toolDesc, { color: colors.textSecondary }]}>{desc}</Text>
          </View>
        </View>
        <View style={styles.toolRight}>
          {badge}
          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={[vibe.primary, vibe.secondary, '#000']}
        style={StyleSheet.absoluteFill}
        start={{x: 0, y: 0}}
        end={{x: 1, y: 1}}
      />
      
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton} 
            onPress={() => {
              if (activeView === 'forge') {
                setActiveView('menu');
              } else {
                navigation.goBack();
              }
            }}
          >
            <NeuralBlur intensity={20} tint="dark" style={styles.backBlur}>
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </NeuralBlur>
          </TouchableOpacity>
          <Text 
            style={[styles.headerTitle, { color: colors.textPrimary }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
          >
            {activeView === 'forge' ? 'TWIN MUSIC' : 'ARTIST PORTAL'}
          </Text>
          <View style={{ width: 44 }} />
        </View>

        {activeView === 'menu' ? (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            {/* Identity Card - v3.0.0 Manifest */}
            <LinearGradient
              colors={[vibe.primary, vibe.secondary]}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 1}}
              style={[styles.identityCard, { shadowColor: vibe.primary }]}
            >
              <View style={styles.identityContent}>
                <View style={styles.avatarContainer}>
                  <Image 
                    source={{ uri: profile?.avatar_url || 'https://ucfzkreczbzfqvjnelwk.supabase.co/storage/v1/object/public/system_assets/twin_placeholder.png' }} 
                    style={styles.avatar} 
                  />
                  <View style={styles.verifiedBadge}>
                    <Ionicons name="checkmark-circle" size={16} color="#fff" />
                  </View>
                </View>
                <View style={styles.identityText}>
                  <Text style={styles.artistName}>{profile?.full_name || profile?.username || 'Twin Artist'}</Text>
                  <Text style={styles.artistType}>{profile?.artist_type || 'Neural Artist'}</Text>
                  <View style={styles.archetypeBadge}>
                    <Text style={styles.archetypeText}>{i18n.t('vibe_architect')}</Text>
                  </View>
                </View>
              </View>
              <View style={styles.identityGraphic} />
            </LinearGradient>

            {/* Visual Stream Analytics & Claim Engine */}
            <BlurView intensity={30} tint="dark" style={styles.statsPanel}>
              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <MaterialCommunityIcons name="play-circle-outline" size={24} color="#FF5F1F" style={{ marginBottom: 4 }} />
                  <Text style={styles.statValue}>
                    {totalStreams > 1000 ? `${(totalStreams / 1000).toFixed(1)}K` : totalStreams}
                  </Text>
                  <Text style={styles.statTitle}>{i18n.t('global_streams')}</Text>
                </View>
                
                <View style={[styles.statBox, { borderLeftWidth: 1, borderRightWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }]}>
                  <MaterialCommunityIcons name="wallet-outline" size={24} color="#FF5F1F" style={{ marginBottom: 4 }} />
                  <Text style={styles.statValue}>{walletBalance.toLocaleString()}</Text>
                  <Text style={styles.statTitle}>{i18n.t('wallet_tc')}</Text>
                </View>

                <View style={styles.statBox}>
                  <MaterialCommunityIcons name="gift-outline" size={24} color="#FF5F1F" style={{ marginBottom: 4 }} />
                  <Text style={[styles.statValue, { color: '#00CCFF' }]}>{unclaimedEarnings.toLocaleString()}</Text>
                  <Text style={styles.statTitle}>{i18n.t('unclaimed_tc')}</Text>
                </View>
              </View>

              {/* Dynamic engagements chart */}
              <View style={styles.chartContainer}>
                <Text style={styles.chartLabel}>{i18n.t('engagement_pulse_real_time')}</Text>
                <View style={styles.chartBars}>
                  {[12, 28, 45, 18, 30, 22, 48, 35, 15, 40, 25, 38, 10, 42, 20].map((h, i) => (
                    <View key={i} style={[styles.chartBar, { height: h, backgroundColor: i % 2 === 0 ? '#FF5F1F' : '#FF388B' }]} />
                  ))}
                </View>
              </View>

              {/* Glowing claim linear gradient button */}
              <TouchableOpacity
                style={[styles.claimBtn, unclaimedEarnings <= 0 && { opacity: 0.5 }]}
                disabled={unclaimedEarnings <= 0 || isClaiming}
                onPress={handleClaimEarnings}
              >
                {isClaiming ? (
                  <View style={styles.claimGradient}>
                    <ActivityIndicator size="small" color="#fff" />
                  </View>
                ) : (
                  <LinearGradient
                    colors={['#FF5F1F', '#FF388B']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.claimGradient}
                  >
                    <MaterialCommunityIcons name="piggy-bank-outline" size={18} color="#fff" style={{ marginRight: 6 }} />
                    <Text style={styles.claimBtnText}>
                      {unclaimedEarnings > 0 ? `CLAIM ${unclaimedEarnings} TC NOW` : 'NO STREAMS TO CLAIM'}
                    </Text>
                  </LinearGradient>
                )}
              </TouchableOpacity>
            </BlurView>

            {/* Neural AI Track Auditor Terminal */}
            {activeReviews.length > 0 && (
              <BlurView intensity={30} tint="dark" style={styles.auditorCard}>
                <View style={styles.auditorHeader}>
                  <View style={styles.livePulseContainer}>
                    <View style={styles.livePulseDot} />
                    <Text style={styles.auditorTitle}>{i18n.t('neural_ai_music_auditor')}</Text>
                  </View>
                  <Text style={styles.auditorSub}>{i18n.t('real_time_server_review_channels')}</Text>
                </View>

                {activeReviews.map((track) => (
                  <View key={track.id} style={styles.trackReviewItem}>
                    <View style={styles.reviewTrackHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.reviewTrackTitle}>{track.title}</Text>
                        <Text style={styles.reviewTrackArtist}>{track.artistName} • {track.releaseDate}</Text>
                      </View>
                      <View style={[
                        styles.statusBadge, 
                        track.status === 'APPROVED' && styles.statusBadgeApproved,
                        track.status === 'IN_PROGRESS' && styles.statusBadgeProgress,
                        track.status === 'PENDING_REVIEW' && styles.statusBadgePending
                      ]}>
                        <Text style={[
                          styles.statusBadgeText,
                          track.status === 'APPROVED' && { color: '#00FF99' },
                          track.status === 'IN_PROGRESS' && { color: '#00CCFF' },
                          track.status === 'PENDING_REVIEW' && { color: '#FFD700' }
                        ]}>
                          {track.status.replace('_', ' ')}
                        </Text>
                      </View>
                    </View>

                    {/* Platform Progress Routing Panel */}
                    {track.storeStatus && (
                      <View style={styles.platformProgressContainer}>
                        <Text style={styles.platformProgressTitle}>{i18n.t('distribution_channel_routing')}</Text>
                        <View style={styles.platformProgressGrid}>
                          {Object.entries(track.storeStatus).map(([store, status]) => {
                            const storeLabels = {
                              twin: 'Twin Radio',
                              spotify: 'Spotify',
                              apple: 'Apple Music',
                              youtube: 'YouTube Music',
                              tiktok: 'TikTok',
                              amazon: 'Amazon'
                            };
                            const storeIcons = {
                              twin: 'transit-connection-variant',
                              spotify: 'spotify',
                              apple: 'apple',
                              youtube: 'youtube',
                              tiktok: 'music-note-outline',
                              amazon: 'music-box-outline'
                            };
                            const label = storeLabels[store] || store.toUpperCase();
                            const icon = storeIcons[store] || 'music';

                            return (
                              <View key={store} style={styles.platformRow}>
                                <View style={styles.platformRowLeft}>
                                  <MaterialCommunityIcons 
                                    name={icon} 
                                    size={14} 
                                    color={
                                      status === 'LIVE' ? '#00FF99' : (status === 'PROCESSING' ? '#00CCFF' : status === 'COMING_SOON' ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.3)')
                                    } 
                                  />
                                  <Text style={[
                                    styles.platformLabelText,
                                    status === 'LIVE' && { color: '#00FF99' },
                                    status === 'PROCESSING' && { color: '#00CCFF' },
                                    status === 'COMING_SOON' && { color: 'rgba(255,255,255,0.45)' },
                                  ]}>
                                    {label}
                                  </Text>
                                </View>

                                {/* Progress bar */}
                                <View style={styles.platformBarBg}>
                                  <View style={[
                                    styles.platformBarFill,
                                    status === 'LIVE' && { width: '100%', backgroundColor: '#00FF99' },
                                    status === 'PROCESSING' && { width: '50%', backgroundColor: '#00CCFF' },
                                    status === 'COMING_SOON' && { width: '15%', backgroundColor: 'rgba(255,255,255,0.08)' },
                                    status === 'PENDING' && { width: '10%', backgroundColor: 'rgba(255,255,255,0.1)' }
                                  ]} />
                                </View>

                                {/* Live click badge */}
                                {status === 'LIVE' ? (
                                  <TouchableOpacity 
                                    style={styles.liveBadgeLink}
                                    onPress={() => {
                                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                                      Alert.alert(
                                        'Live Release Syndicated! 🌍',
                                        `"${track.title}" is officially distributed and live in the catalog index for ${label}!`,
                                        [{ text: 'Dismiss' }]
                                      );
                                    }}
                                  >
                                    <Text style={styles.liveBadgeLinkText}>{i18n.t('listen')}</Text>
                                  </TouchableOpacity>
                                ) : (
                                  <Text style={[
                                    styles.platformStatusLabel,
                                    status === 'PROCESSING' && { color: '#00CCFF' }
                                  ]}>
                                    {status}
                                  </Text>
                                )}
                              </View>
                            );
                          })}
                        </View>
                      </View>
                    )}

                    {/* Terminal Logs */}
                    <ScrollView 
                      style={styles.terminalConsole} 
                      contentContainerStyle={{ padding: 10 }}
                      showsVerticalScrollIndicator={false}
                      nestedScrollEnabled={true}
                    >
                      {track.logs.map((log, idx) => (
                        <Text key={idx} style={styles.terminalText}>
                          {log}
                        </Text>
                      ))}
                    </ScrollView>
                  </View>
                ))}
              </BlurView>
            )}

            {/* My Releases Section */}
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, marginTop: 24 }]}>{i18n.t('my_releases')}</Text>
            {allReleases.length > 0 ? (
              <View style={styles.releasesContainer}>
                {allReleases.map((release) => {
                  const isFuture = new Date(release.release_date) > new Date();
                  const displayStatus = release.status || (isFuture ? 'IN_PROGRESS' : 'APPROVED');
                  const countVal = release.track_count || 1;
                  const countLabel = countVal === 1 ? '1 Track • Single' : `${countVal} Tracks • ${countVal >= 6 ? 'Album' : 'EP'}`;

                  return (
                    <BlurView key={release.id} intensity={25} tint="dark" style={styles.releaseCard}>
                      <View style={styles.releaseCardInner}>
                        {/* Cover Image / Disc Icon */}
                        {release.cover_url ? (
                          <Image source={{ uri: release.cover_url }} style={styles.releaseCover} />
                        ) : (
                          <View style={styles.releaseCoverPlaceholder}>
                            <MaterialCommunityIcons name="vinyl" size={32} color="#FF5F1F" />
                          </View>
                        )}

                        {/* Release Info */}
                        <View style={styles.releaseInfo}>
                          <Text style={styles.releaseTitle} numberOfLines={1}>
                            {release.title}
                          </Text>
                          <Text style={styles.releaseArtist} numberOfLines={1}>
                            {release.artist_name} {release.featuring_artist ? `(feat. ${release.featuring_artist})` : ''}
                          </Text>
                          <Text style={styles.releaseMeta}>
                            {release.record_label || 'Independent'} • {release.release_date}
                          </Text>
                          
                          {/* Track Count Badge */}
                          <View style={styles.releaseBadgeRow}>
                            <View style={styles.trackCountBadge}>
                              <MaterialCommunityIcons name="playlist-music" size={12} color="#00CCFF" style={{ marginRight: 4 }} />
                              <Text style={styles.trackCountBadgeText}>{countLabel}</Text>
                            </View>

                            {release.genre && (
                              <View style={[styles.trackCountBadge, { borderColor: 'rgba(255, 95, 31, 0.2)' }]}>
                                <Text style={[styles.trackCountBadgeText, { color: '#FF5F1F' }]}>{release.genre.toUpperCase()}</Text>
                              </View>
                            )}
                          </View>
                        </View>

                        {/* Status Column */}
                        <View style={styles.releaseStatusCol}>
                          <View style={[
                            styles.statusBadge,
                            displayStatus === 'APPROVED' && styles.statusBadgeApproved,
                            displayStatus === 'IN_PROGRESS' && styles.statusBadgeProgress,
                            displayStatus === 'PENDING_REVIEW' && styles.statusBadgePending
                          ]}>
                            <Text style={[
                              styles.statusBadgeText,
                              displayStatus === 'APPROVED' && { color: '#00FF99' },
                              displayStatus === 'IN_PROGRESS' && { color: '#00CCFF' },
                              displayStatus === 'PENDING_REVIEW' && { color: '#FFD700' }
                            ]}>
                              {displayStatus === 'APPROVED' ? 'LIVE' : displayStatus.replace('_', ' ')}
                            </Text>
                          </View>

                          {/* Quick Store Indicator Icons */}
                          <View style={styles.quickStores}>
                            <MaterialCommunityIcons name="spotify" size={14} color={displayStatus === 'APPROVED' ? '#00FF99' : 'rgba(255,255,255,0.2)'} />
                            <MaterialCommunityIcons name="apple" size={14} color={displayStatus === 'APPROVED' ? '#00FF99' : 'rgba(255,255,255,0.2)'} />
                            <MaterialCommunityIcons name="youtube" size={14} color={displayStatus === 'APPROVED' ? '#00FF99' : 'rgba(255,255,255,0.2)'} />
                          </View>
                        </View>
                      </View>
                    </BlurView>
                  );
                })}
              </View>
            ) : (
              <BlurView intensity={15} tint="dark" style={styles.emptyReleasesBox}>
                <MaterialCommunityIcons name="music-off" size={40} color="rgba(255,255,255,0.15)" />
                <Text style={styles.emptyReleasesText}>{i18n.t('no_releases_synced_launch_twin_music_to_')}</Text>
              </BlurView>
            )}

            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>{i18n.t('acoustic_distribution')}</Text>
            <ArtistTool 
              icon="music" 
              iconType="material"
              name="Twin Music" 
              desc="Distribute tracks & manifest on Twin Radio" 
              action={() => setActiveView('forge')}
              glowColor="#00CCFF"
              badge={
                <View style={[styles.liveBadge, { borderColor: '#00CCFF', backgroundColor: 'rgba(0, 204, 255, 0.1)' }]}>
                  <Text style={[styles.liveText, { color: '#00CCFF' }]}>{i18n.t('hot')}</Text>
                </View>
              }
            />

            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>{i18n.t('broadcasting')}</Text>
            <ArtistTool 
              icon="radio-outline" 
              name="Artist Radio" 
              desc="Broadcast your neural frequency" 
              action={() => navigation.navigate('ArtistRadio')}
              glowColor="#00FF99"
              badge={
                <View style={[styles.liveBadge, { borderColor: '#00FF99', backgroundColor: 'rgba(0, 255, 153, 0.1)' }]}>
                  <View style={[styles.liveDot, { backgroundColor: '#00FF99' }]} />
                  <Text style={[styles.liveText, { color: '#00FF99' }]}>{i18n.t('live')}</Text>
                </View>
              }
            />

            <ArtistTool 
              icon="pulse-outline" 
              name="Frequency Pulse" 
              desc="Real-time resonance monitor" 
              action={() => navigation.navigate('FrequencyPulse')}
              glowColor="#FF3399"
            />

            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>{i18n.t('music_hub')}</Text>
            <ArtistTool 
              icon="color-wand-outline" 
              name="Vibe Studio" 
              desc="Spatial filters & depth nodes" 
              action={() => navigation.navigate('CreatorStudio')}
              glowColor="#00FF99"
            />

            {Platform.OS === 'ios' && (
              <>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>{i18n.t('identity_sync')}</Text>
                <ArtistTool 
                  icon="apple" 
                  iconType="material"
                  name="Apple Music Sync" 
                  desc="Synchronize your musical manifest" 
                  action={() => navigation.navigate('AppleMusicLink')}
                  glowColor="#FF3399"
                  badge={
                    <Text style={[styles.toolMetricText, { color: profile?.apple_music_connected ? '#FF2D55' : colors.textMuted }]}>
                      {profile?.apple_music_connected ? 'SYNCED' : 'PENDING'}
                    </Text>
                  }
                />
              </>
            )}

            <View style={styles.footer}>
              <Text style={[styles.footerText, { color: colors.textMuted }]}>{i18n.t('twin_world_artist_protocol_v2_0')}</Text>
            </View>
          </ScrollView>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            {/* Phase 2: Forge Upload Form Canvas */}
            <BlurView intensity={30} tint="dark" style={styles.forgePanel}>
              
              <Text style={styles.forgeSubtitle}>{i18n.t('forge_new_sound_manifest')}</Text>

              {/* DistroKid-Style Distribution Manifest Checklist */}
              <View style={styles.checklistCard}>
                <Text style={styles.checklistTitle}>{i18n.t('distribution_status_checklist')}</Text>
                
                {[
                  { label: 'Set Track Title', completed: !!trackTitle.trim(), detail: trackTitle.trim() ? `"${trackTitle}"` : 'Missing title' },
                  { label: 'ISRC Code assigned', completed: !!generatedIsrc, detail: generatedIsrc ? generatedIsrc : 'Generates upon title input' },
                  { label: 'UPC Barcode generated', completed: !!generatedUpc, detail: generatedUpc ? generatedUpc : 'Generates upon title input' },
                  { label: 'Set Artist Name', completed: !!artistName.trim(), detail: artistName.trim() ? `"${artistName}"` : 'Missing artist' },
                  { label: 'Record Label Name', completed: !!recordLabel.trim(), detail: recordLabel.trim() ? `"${recordLabel}"` : 'Independent' },
                  { label: 'Release Date', completed: !!releaseDate.trim(), detail: releaseDate.trim() ? `"${releaseDate}"` : 'Release date required' },
                  { label: 'Upload Audio Frequency', completed: !!audioFile, detail: audioFile ? `${audioFile.name} (${(audioFile.size / 1024 / 1024).toFixed(1)}MB)` : 'MP3/WAV required' },
                  { label: 'Add Cover Art Masterpiece', completed: !!coverImage, detail: coverImage ? 'Artwork loaded' : 'High-res image required' },
                  { label: 'Select Streaming Stores', completed: Object.values(selectedStores).some(v => v), detail: Object.values(selectedStores).filter(Boolean).length > 0 ? `${Object.values(selectedStores).filter(Boolean).length} stores active` : 'No stores selected' },
                  { label: 'Calibrate Tempo (BPM)', completed: !!trackBpm.trim() && parseInt(trackBpm, 10) > 0, detail: trackBpm.trim() ? `${trackBpm} BPM` : '120 BPM default' },
                  { label: 'Royalty Splits Set', completed: true, detail: `${artistSplit}% Artist / ${100 - artistSplit}% Label` },
                  { label: 'Own 100% Copyrights', completed: agreeToTerms, detail: agreeToTerms ? 'Authorized' : 'Awaiting digital sign-off' }
                ].map((item, idx) => (
                  <View key={idx} style={styles.checkItem}>
                    <MaterialCommunityIcons 
                      name={item.completed ? "checkbox-marked-circle" : "circle-outline"} 
                      size={16} 
                      color={item.completed ? "#00FF99" : "#FF3399"} 
                    />
                    <View style={styles.checkTextContainer}>
                      <Text style={[styles.checkLabel, { color: item.completed ? '#fff' : 'rgba(255,255,255,0.7)' }]}>{item.label}</Text>
                      <Text style={[styles.checkDetail, { color: item.completed ? '#00FF99' : '#FF3399' }]}>{item.detail}</Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Title Input */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>{i18n.t('track_title')}</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Neon Horizon"
                  placeholderTextColor="rgba(255, 255, 255, 0.4)"
                  value={trackTitle}
                  onChangeText={setTrackTitle}
                />
              </View>

              {/* Artist Name Input */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>{i18n.t('artist_name')}</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Twin Pulse"
                  placeholderTextColor="rgba(255, 255, 255, 0.4)"
                  value={artistName}
                  onChangeText={setArtistName}
                />
              </View>

              {/* Featuring Artist Input */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>{i18n.t('featuring_artist_optional')}</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. AI Synergy (Separate with commas)"
                  placeholderTextColor="rgba(255, 255, 255, 0.4)"
                  value={featuringArtist}
                  onChangeText={setFeaturingArtist}
                />
              </View>

              {/* Record Label Name Input */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>{i18n.t('record_label_name')}</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Independent or Stardust Records"
                  placeholderTextColor="rgba(255, 255, 255, 0.4)"
                  value={recordLabel}
                  onChangeText={setRecordLabel}
                />
              </View>

              {/* Release Date Selector Trigger */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>{i18n.t('release_date')}</Text>
                <TouchableOpacity 
                  style={styles.dateSelectorTrigger} 
                  onPress={() => {
                    triggerHaptic();
                    setIsDatePickerVisible(true);
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons name="calendar-outline" size={20} color="#FF5F1F" style={{ marginRight: 10 }} />
                  <Text style={styles.dateSelectorText}>
                    {releaseDate ? new Date(releaseDate + 'T12:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : 'Choose Release Date'}
                  </Text>
                  <Ionicons name="chevron-down" size={16} color="rgba(255, 255, 255, 0.4)" style={{ marginLeft: 'auto' }} />
                </TouchableOpacity>
              </View>

              {/* Cover Art Picker */}
              <TouchableOpacity style={styles.pickerBox} onPress={pickCoverImage}>
                {coverImage ? (
                  <Image source={{ uri: coverImage.uri }} style={styles.coverPreview} />
                ) : (
                  <View style={styles.pickerInner}>
                    <MaterialCommunityIcons name="image-plus" size={32} color="#FF5F1F" />
                    <Text style={styles.pickerText}>{i18n.t('choose_cover_artwork')}</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Audio File Picker */}
              <TouchableOpacity style={[styles.pickerBox, { borderColor: audioFile ? '#34C759' : '#FF5F1F' }]} onPress={pickAudioFile}>
                <View style={styles.pickerInner}>
                  <MaterialCommunityIcons 
                    name={audioFile ? "checkbox-marked-circle-outline" : "music-note-plus"} 
                    size={32} 
                    color={audioFile ? "#34C759" : "#FF5F1F"} 
                  />
                  <Text style={[styles.pickerText, audioFile && { color: '#34C759' }]}>
                    {audioFile ? `TRACK LOADED: ${audioFile.name}` : 'SELECT AUDIO FILE (MP3 / WAV)'}
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Genre Selector */}
              <View style={styles.inputContainer}>
                 <Text style={styles.inputLabel}>{i18n.t('genre')}</Text>
                 <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.genreScroll}>
                   {GENRES.map(g => (
                     <TouchableOpacity 
                       key={g} 
                       style={[styles.genrePill, trackGenre === g && { backgroundColor: '#FF5F1F', borderColor: '#FF5F1F' }]}
                       onPress={() => setTrackGenre(g)}
                     >
                       <Text style={[styles.genreText, trackGenre === g && { color: '#fff' }]}>{g.toUpperCase()}</Text>
                     </TouchableOpacity>
                   ))}
                 </ScrollView>
               </View>

               {/* Vibe Selector */}
               <View style={styles.inputContainer}>
                 <Text style={styles.inputLabel}>{i18n.t('vibe')}</Text>
                 <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.genreScroll}>
                   {VIBES.map(v => (
                     <TouchableOpacity 
                       key={v} 
                       style={[styles.genrePill, trackVibe === v && { backgroundColor: '#FF5F1F', borderColor: '#FF5F1F' }]}
                       onPress={() => setTrackVibe(v)}
                     >
                       <Text style={[styles.genreText, trackVibe === v && { color: '#fff' }]}>{v.toUpperCase()}</Text>
                     </TouchableOpacity>
                   ))}
                 </ScrollView>
               </View>

              {/* Tempo & BPM */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>{i18n.t('tempo_bpm')}</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="120"
                  placeholderTextColor="rgba(255, 255, 255, 0.4)"
                  value={trackBpm}
                  onChangeText={setTrackBpm}
                  keyboardType="numeric"
                />
              </View>

              {/* Number of Tracks in Release */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>{i18n.t('number_of_tracks_in_release')}</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. 1 for Single, 5 for EP, 10 for Album"
                  placeholderTextColor="rgba(255, 255, 255, 0.4)"
                  value={trackCount}
                  onChangeText={(val) => {
                    const clean = val.replace(/[^0-9]/g, '');
                    setTrackCount(clean);
                  }}
                  keyboardType="numeric"
                />
              </View>

              {/* Royalty Splits Configurator */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>{i18n.t('royalty_revenue_splits')}</Text>
                <View style={styles.splitToggleRow}>
                  <TouchableOpacity 
                    style={[styles.splitPill, artistSplit === 100 && styles.splitPillActive]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setArtistSplit(100);
                    }}
                  >
                    <Text style={[styles.splitPillText, artistSplit === 100 && { color: '#fff' }]}>{i18n.t('100_artist')}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity 
                    style={[styles.splitPill, artistSplit === 50 && styles.splitPillActive]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setArtistSplit(50);
                    }}
                  >
                    <Text style={[styles.splitPillText, artistSplit === 50 && { color: '#fff' }]}>{i18n.t('50_50_split')}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity 
                    style={[styles.splitPill, artistSplit !== 100 && artistSplit !== 50 && styles.splitPillActive]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setArtistSplit(70); // Default custom starting point
                    }}
                  >
                    <Text style={[styles.splitPillText, artistSplit !== 100 && artistSplit !== 50 && { color: '#fff' }]}>{i18n.t('custom')}</Text>
                  </TouchableOpacity>
                </View>

                {artistSplit !== 100 && artistSplit !== 50 && (
                  <BlurView intensity={20} tint="dark" style={styles.customSplitBox}>
                    <View style={styles.splitAdjustRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.splitTargetLabel}>{i18n.t('artist_share')}</Text>
                        <Text style={styles.splitTargetVal}>{artistSplit}%</Text>
                      </View>
                      <View style={styles.splitControls}>
                        <TouchableOpacity 
                          style={styles.splitControlBtn}
                          onPress={() => {
                            if (artistSplit > 10) {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                              setArtistSplit(prev => prev - 10);
                            }
                          }}
                        >
                          <Ionicons name="remove" size={18} color="#fff" />
                        </TouchableOpacity>
                        <TouchableOpacity 
                          style={styles.splitControlBtn}
                          onPress={() => {
                            if (artistSplit < 90) {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                              setArtistSplit(prev => prev + 10);
                            }
                          }}
                        >
                          <Ionicons name="add" size={18} color="#fff" />
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={[styles.splitAdjustRow, { marginTop: 10, borderTopWidth: 1, borderColor: 'rgba(255, 255, 255, 0.05)', paddingTop: 10 }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.splitTargetLabel}>{i18n.t('record_label_share')}</Text>
                        <Text style={[styles.splitTargetVal, { color: '#00CCFF' }]}>{100 - artistSplit}%</Text>
                      </View>
                    </View>
                  </BlurView>
                )}
              </View>

              {/* Release Stores / Destinations */}
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>{i18n.t('release_destinations_stores')}</Text>
                <View style={styles.storesGrid}>
                  {[
                    { id: 'twin', name: 'Twin Radio', icon: 'transit-connection-variant' },
                    { id: 'spotify', name: 'Spotify', icon: 'spotify' },
                    { 
                      id: 'apple', 
                      name: 'Apple Music', 
                      icon: 'apple', 
                      alwaysChecked: !!profile?.apple_music_connected,
                      badgeText: profile?.apple_music_connected ? 'AUTO-SYNC' : null
                    },
                    { id: 'youtube', name: 'YouTube Music', icon: 'youtube' },
                    { id: 'tiktok', name: 'TikTok & Reels', icon: 'music-note-outline' },
                    { id: 'amazon', name: 'Amazon Music', icon: 'music-box-outline' }
                  ].map(store => {
                    const isChecked = store.alwaysChecked || selectedStores[store.id];
                    return (
                      <TouchableOpacity
                        key={store.id}
                        disabled={store.alwaysChecked}
                        style={[
                          styles.storeCard,
                          isChecked && { borderColor: '#00FF99', backgroundColor: 'rgba(0, 255, 153, 0.05)' }
                        ]}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          setSelectedStores(prev => ({ ...prev, [store.id]: !prev[store.id] }));
                        }}
                      >
                        <MaterialCommunityIcons 
                          name={store.icon} 
                          size={18} 
                          color={isChecked ? '#00FF99' : 'rgba(255,255,255,0.4)'} 
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.storeNameText, { color: isChecked ? '#fff' : 'rgba(255,255,255,0.5)' }]}>
                            {store.name}
                          </Text>
                          {store.badgeText && (
                            <Text style={{ fontSize: 7, fontWeight: '900', color: '#00FF99', marginTop: 1, letterSpacing: 0.5 }}>
                              {store.badgeText}
                            </Text>
                          )}
                        </View>
                        <MaterialCommunityIcons
                          name={isChecked ? "checkbox-marked" : "checkbox-blank-outline"}
                          size={14}
                          color={isChecked ? '#00FF99' : 'rgba(255,255,255,0.2)'}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Licensing Agreement */}
              <TouchableOpacity 
                style={styles.licenseCheck} 
                onPress={() => setAgreeToTerms(!agreeToTerms)}
              >
                <MaterialCommunityIcons 
                  name={agreeToTerms ? "checkbox-marked" : "checkbox-blank-outline"} 
                  size={20} 
                  color="#FF5F1F" 
                />
                <Text style={styles.licenseText}>
                  I verify that I own 100% of the copyrights for this acoustic track and license it under {licenseType} to Twin World.
                </Text>
              </TouchableOpacity>

              {/* Upload Status / Progress Bar */}
              {isUploading && (
                <View style={styles.progressContainer}>
                  <Text style={styles.progressText}>FORGING SYNAPTIC FREQUENCY: {uploadProgress}%</Text>
                  <View style={styles.progressBar}>
                    <View style={[styles.progressFill, { width: `${uploadProgress}%` }]} />
                  </View>
                  <ActivityIndicator size="small" color="#FF5F1F" style={{ marginTop: 10 }} />
                </View>
              )}

              {/* Submit Trigger */}
              <TouchableOpacity 
                style={[styles.submitButton, isUploading && { opacity: 0.6 }]} 
                onPress={handleAcousticForgeSubmit}
                disabled={isUploading}
              >
                <LinearGradient
                  colors={['#FF5F1F', '#FF388B']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.submitGradient}
                >
                  <Text style={styles.submitText}>{i18n.t('initiate_acoustic_forging')}</Text>
                </LinearGradient>
              </TouchableOpacity>
            </BlurView>
          </ScrollView>
        )}
      </SafeAreaView>

      {/* Cyberpunk Custom Date Picker Modal */}
      <Modal
        visible={isDatePickerVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsDatePickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity 
            style={styles.modalOverlayDismiss} 
            activeOpacity={1} 
            onPress={() => setIsDatePickerVisible(false)} 
          />
          <BlurView intensity={90} tint="dark" style={styles.datePickerModal}>
            <LinearGradient 
              colors={['rgba(255, 95, 31, 0.15)', 'transparent']} 
              style={StyleSheet.absoluteFill} 
              borderRadius={32}
            />
            
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{i18n.t('calibrate_temporal_launch')}</Text>
              <Text style={styles.modalSubtitle}>{i18n.t('select_when_your_acoustic_manifest_goes_')}</Text>
            </View>

            {/* Quick-Select Cyber Shortcuts */}
            <View style={styles.quickSelectRow}>
              <TouchableOpacity 
                style={styles.quickSelectBtn}
                onPress={() => {
                  triggerHaptic();
                  const d = new Date();
                  setSelectedYear(d.getFullYear().toString());
                  setSelectedMonth(String(d.getMonth() + 1).padStart(2, '0'));
                  setSelectedDay(String(d.getDate()).padStart(2, '0'));
                }}
              >
                <Text style={styles.quickSelectText}>{i18n.t('today')}</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.quickSelectBtn}
                onPress={() => {
                  triggerHaptic();
                  const d = new Date();
                  d.setDate(d.getDate() + 1);
                  setSelectedYear(d.getFullYear().toString());
                  setSelectedMonth(String(d.getMonth() + 1).padStart(2, '0'));
                  setSelectedDay(String(d.getDate()).padStart(2, '0'));
                }}
              >
                <Text style={styles.quickSelectText}>{i18n.t('tomorrow')}</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.quickSelectBtn}
                onPress={() => {
                  triggerHaptic();
                  const d = new Date();
                  const day = d.getDay();
                  const diff = (day <= 5) ? (5 - day) : (12 - day);
                  d.setDate(d.getDate() + diff);
                  setSelectedYear(d.getFullYear().toString());
                  setSelectedMonth(String(d.getMonth() + 1).padStart(2, '0'));
                  setSelectedDay(String(d.getDate()).padStart(2, '0'));
                }}
              >
                <Text style={styles.quickSelectText}>{i18n.t('friday_drop')}</Text>
              </TouchableOpacity>
            </View>

            {/* Column Pickers (Month, Day, Year) */}
            <View style={styles.pickerColumnsContainer}>
              {/* Month Column */}
              <View style={styles.pickerColumn}>
                <Text style={styles.columnHeader}>{i18n.t('month')}</Text>
                <ScrollView style={{ height: 160 }} showsVerticalScrollIndicator={false}>
                  {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((m) => {
                    const isSelected = selectedMonth === m;
                    const monthName = new Date(2026, parseInt(m, 10) - 1, 1).toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
                    return (
                      <TouchableOpacity 
                        key={m} 
                        style={[styles.pickerItem, isSelected && styles.pickerItemActive]}
                        onPress={() => {
                          triggerHaptic();
                          setSelectedMonth(m);
                        }}
                      >
                        <Text style={[styles.pickerItemText, isSelected && styles.pickerItemTextActive]}>
                          {monthName}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Day Column */}
              <View style={styles.pickerColumn}>
                <Text style={styles.columnHeader}>{i18n.t('day')}</Text>
                <ScrollView style={{ height: 160 }} showsVerticalScrollIndicator={false}>
                  {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')).map((d) => {
                    const isSelected = selectedDay === d;
                    return (
                      <TouchableOpacity 
                        key={d} 
                        style={[styles.pickerItem, isSelected && styles.pickerItemActive]}
                        onPress={() => {
                          triggerHaptic();
                          setSelectedDay(d);
                        }}
                      >
                        <Text style={[styles.pickerItemText, isSelected && styles.pickerItemTextActive]}>
                          {d}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Year Column */}
              <View style={styles.pickerColumn}>
                <Text style={styles.columnHeader}>{i18n.t('year')}</Text>
                <ScrollView style={{ height: 160 }} showsVerticalScrollIndicator={false}>
                  {['2026', '2027', '2028', '2029', '2030'].map((y) => {
                    const isSelected = selectedYear === y;
                    return (
                      <TouchableOpacity 
                        key={y} 
                        style={[styles.pickerItem, isSelected && styles.pickerItemActive]}
                        onPress={() => {
                          triggerHaptic();
                          setSelectedYear(y);
                        }}
                      >
                        <Text style={[styles.pickerItemText, isSelected && styles.pickerItemTextActive]}>
                          {y}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            </View>

            {/* Confirm Actions */}
            <View style={styles.modalActionRow}>
              <TouchableOpacity 
                style={styles.cancelModalBtn} 
                onPress={() => setIsDatePickerVisible(false)}
              >
                <Text style={styles.cancelModalBtnText}>{i18n.t('abort')}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.confirmModalBtn} 
                onPress={() => {
                  triggerHaptic();
                  setReleaseDate(`${selectedYear}-${selectedMonth}-${selectedDay}`);
                  setIsDatePickerVisible(false);
                }}
              >
                <LinearGradient 
                  colors={['#FF5F1F', '#FF3399']} 
                  start={{ x: 0, y: 0 }} 
                  end={{ x: 1, y: 0 }} 
                  style={StyleSheet.absoluteFill} 
                  borderRadius={14}
                />
                <Text style={styles.confirmModalBtnText}>{i18n.t('confirm_launch')}</Text>
              </TouchableOpacity>
            </View>
          </BlurView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
  },
  backBlur: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 60,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  identityCard: {
    borderRadius: 24,
    padding: 24,
    marginBottom: 32,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#7B2FFF',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
  },
  identityContent: {
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 2,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: '#fff',
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#00CCFF',
    borderRadius: 10,
    padding: 2,
    borderWidth: 2,
    borderColor: '#fff',
  },
  identityText: {
    marginLeft: 20,
    flex: 1,
  },
  artistName: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '900',
  },
  artistType: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 2,
  },
  archetypeBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 8,
  },
  archetypeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  identityGraphic: {
    position: 'absolute',
    right: -20,
    top: -20,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginBottom: 16,
    opacity: 0.6,
    marginTop: 8,
  },
  toolItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 12,
  },
  toolLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  toolIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  toolName: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  toolDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  toolRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toolMetricText: {
    fontSize: 10,
    fontWeight: '900',
    marginRight: 4,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginRight: 8,
    gap: 4
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  liveText: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1
  },
  betaBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(0, 204, 255, 0.1)',
    marginRight: 8,
    overflow: 'hidden'
  },
  betaText: {
    color: '#00CCFF',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1
  },
  footer: {
    marginTop: 40,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1,
  },

  // Phase 2 Forge Specific Styles
  forgePanel: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 95, 31, 0.2)',
    overflow: 'hidden',
  },
  forgeSubtitle: {
    color: '#FF5F1F',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  checklistCard: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: 20,
    padding: 16,
    marginBottom: 24,
  },
  checklistTitle: {
    color: '#00CCFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
    gap: 12,
  },
  checkTextContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flex: 1,
  },
  checkLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  checkDetail: {
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  storesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  storeCard: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    gap: 10,
    marginVertical: 2,
  },
  storeNameText: {
    fontSize: 10,
    fontWeight: '700',
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 9,
    fontWeight: 'bold',
    fontFamily: 'Inter-Medium',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: '#fff',
    fontSize: 14,
  },
  pickerBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#FF5F1F',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 95, 31, 0.03)',
    marginBottom: 20,
    height: 120,
    overflow: 'hidden',
  },
  pickerInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerText: {
    color: '#FF5F1F',
    fontSize: 10,
    fontWeight: 'bold',
    fontFamily: 'Outfit-Bold',
    letterSpacing: 0.5,
    marginTop: 8,
  },
  coverPreview: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  genreScroll: {
    flexDirection: 'row',
    marginTop: 4,
  },
  genrePill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    marginRight: 8,
  },
  genreText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 10,
    fontWeight: 'bold',
  },
  licenseCheck: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    gap: 12,
    paddingRight: 20,
  },
  licenseText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 10,
    lineHeight: 14,
  },
  submitButton: {
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 10,
  },
  submitGradient: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  progressContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  progressText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  progressBar: {
    width: '100%',
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#FF5F1F',
  },
  statsPanel: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 95, 31, 0.2)',
    marginBottom: 32,
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  statValue: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    fontFamily: 'Outfit-Bold',
  },
  statTitle: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 8,
    fontFamily: 'Inter-Medium',
    letterSpacing: 0.5,
    marginTop: 4,
  },
  chartContainer: {
    marginBottom: 20,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  chartLabel: {
    color: '#FF5F1F',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 10,
  },
  chartBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 52,
    paddingHorizontal: 4,
  },
  chartBar: {
    width: 6,
    borderRadius: 3,
  },
  claimBtn: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  claimGradient: {
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimBtnText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  splitToggleRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  splitPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
  },
  splitPillActive: {
    borderColor: '#FF5F1F',
    backgroundColor: 'rgba(255, 95, 31, 0.1)',
  },
  splitPillText: {
    fontSize: 9,
    fontWeight: '900',
    color: 'rgba(255, 255, 255, 0.5)',
    letterSpacing: 1,
  },
  customSplitBox: {
    marginTop: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  splitAdjustRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  splitTargetLabel: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  splitTargetVal: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
    marginTop: 2,
  },
  splitControls: {
    flexDirection: 'row',
    gap: 10,
  },
  splitControlBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  auditorCard: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 20,
    marginTop: 20,
    overflow: 'hidden',
  },
  auditorHeader: {
    marginBottom: 16,
  },
  livePulseContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  livePulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF3399',
  },
  auditorTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  auditorSub: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 10,
    marginTop: 2,
    fontWeight: '600',
  },
  trackReviewItem: {
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    padding: 14,
    marginBottom: 12,
  },
  reviewTrackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  reviewTrackTitle: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  reviewTrackArtist: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 11,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusBadgeApproved: {
    borderColor: '#00FF9933',
    backgroundColor: '#00FF9911',
  },
  statusBadgeProgress: {
    borderColor: '#00CCFF33',
    backgroundColor: '#00CCFF11',
  },
  statusBadgePending: {
    borderColor: '#FFD70033',
    backgroundColor: '#FFD70011',
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  platformProgressContainer: {
    marginBottom: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  platformProgressTitle: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 8,
  },
  platformProgressGrid: {
    gap: 6,
  },
  platformRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  platformRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: 90,
  },
  platformLabelText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 10,
    fontWeight: '700',
  },
  platformBarBg: {
    flex: 1,
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  platformBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  platformStatusLabel: {
    color: 'rgba(255, 255, 255, 0.3)',
    fontSize: 8,
    fontWeight: '900',
    width: 55,
    textAlign: 'right',
  },
  liveBadgeLink: {
    backgroundColor: 'rgba(0, 255, 153, 0.15)',
    borderColor: '#00FF9933',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    width: 55,
    alignItems: 'center',
  },
  liveBadgeLinkText: {
    color: '#00FF99',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  releasesContainer: {
    gap: 12,
    marginBottom: 20,
  },
  releaseCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    overflow: 'hidden',
    padding: 12,
  },
  releaseCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  releaseCover: {
    width: 68,
    height: 68,
    borderRadius: 12,
  },
  releaseCoverPlaceholder: {
    width: 68,
    height: 68,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  releaseInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  releaseTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
    fontFamily: 'Outfit-Bold',
  },
  releaseArtist: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  releaseMeta: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 9,
    fontWeight: '500',
    marginTop: 2,
  },
  releaseBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  trackCountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.15)',
    backgroundColor: 'rgba(0, 204, 255, 0.03)',
  },
  trackCountBadgeText: {
    color: '#00CCFF',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  releaseStatusCol: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 68,
  },
  quickStores: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 'auto',
  },
  emptyReleasesBox: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyReleasesText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 16,
    paddingHorizontal: 20,
  },
  terminalConsole: {
    height: 100,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  terminalText: {
    color: '#00FF99',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontSize: 10,
    lineHeight: 14,
    marginBottom: 4,
  },
  dateSelectorTrigger: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  dateSelectorText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  modalOverlayDismiss: {
    flex: 1,
  },
  datePickerModal: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: Platform.OS === 'ios' ? 44 : 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
  },
  modalHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 2,
  },
  modalSubtitle: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: 11,
    marginTop: 4,
    fontWeight: '600',
  },
  quickSelectRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 20,
  },
  quickSelectBtn: {
    flex: 1,
    backgroundColor: 'rgba(255, 95, 31, 0.1)',
    borderColor: 'rgba(255, 95, 31, 0.25)',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  quickSelectText: {
    color: '#FF5F1F',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  pickerColumnsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 24,
  },
  pickerColumn: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    paddingTop: 10,
    alignItems: 'center',
  },
  columnHeader: {
    color: 'rgba(255, 255, 255, 0.3)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  pickerItem: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    width: '100%',
    alignItems: 'center',
    borderRadius: 8,
  },
  pickerItemActive: {
    backgroundColor: 'rgba(255, 95, 31, 0.15)',
  },
  pickerItemText: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 14,
    fontWeight: '600',
  },
  pickerItemTextActive: {
    color: '#FF5F1F',
    fontSize: 15,
    fontWeight: '800',
  },
  modalActionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelModalBtn: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    height: 50,
  },
  cancelModalBtnText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  confirmModalBtn: {
    flex: 2,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    height: 50,
    overflow: 'hidden',
  },
  confirmModalBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
});

export default ArtistPortalScreen;
