import i18n from '../i18n';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Dimensions, Image, TextInput, Alert, ActivityIndicator, ScrollView, Platform, Animated as RNAnimated } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withDelay, 
  withRepeat, 
  withSequence, 
  withSpring,
  interpolate,
  useDerivedValue
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, FontAwesome5, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as AuthSession from 'expo-auth-session';
import { Colors, Spacing, Typography, BorderRadius } from '../utils/theme';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../store/useAuthStore';
import { supabase } from '../utils/supabase';
import { appleMusicService } from '../services/appleMusicService';
import { NeuralBlur } from '../components/NeuralBlur';
import { BlurView } from 'expo-blur';

const { width, height } = Dimensions.get('window');

const AtmosphericPulse = () => {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 4000 }),
        withTiming(0, { duration: 4000 })
      ),
      -1,
      true
    );
  }, []);

  const auraStyle = useAnimatedStyle(() => ({
    opacity: interpolate(pulse.value, [0, 1], [0.05, 0.15]),
    transform: [{ scale: interpolate(pulse.value, [0, 1], [1, 1.2]) }],
  }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, auraStyle]}>
      <LinearGradient 
        colors={['#00CCFF', 'transparent', '#FF3399']} 
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
};

const TutorialCard = ({ children, index, colors, onPress }) => {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(30);

  useEffect(() => {
    opacity.value = withDelay(index * 200, withTiming(1, { duration: 800 }));
    translateY.value = withDelay(index * 200, withSpring(0, { damping: 12 }));
  }, []);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={cardStyle}>
      <TouchableOpacity onPress={onPress} activeOpacity={0.8}>
        <LinearGradient colors={colors} style={styles.tutorialCard}>
          {children}
          <View style={styles.moreInfoIndicator}>
            <Ionicons name="information-circle-outline" size={18} color="rgba(255,255,255,0.4)" />
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
};

const NeuralAssetCard = () => {
  return (
    <View style={styles.graphicCardWrapper}>
      <LinearGradient 
        colors={['#7B2FFF', '#FF3399', '#00CCFF']} 
        start={{x: 0, y: 0}} 
        end={{x: 1, y: 1}} 
        style={styles.graphicCard}
      >
        <View style={styles.graphicCardOverlay}>
          <View style={styles.graphicCardHeader}>
            <Text style={styles.graphicCardTitle}>{i18n.t('twin_world')}</Text>
            <MaterialCommunityIcons name="integrated-circuit-chip" size={24} color="#FFE600" />
          </View>
          <View style={styles.graphicCardBody}>
            <Text style={styles.graphicCardNumber}>{i18n.t('2026')}</Text>
            <Text style={styles.graphicCardLabel}>{i18n.t('neural_creator_node')}</Text>
          </View>
          <View style={styles.graphicCardFooter}>
            <Text style={styles.graphicCardStatus}>{i18n.t('active_frequency')}</Text>
            <View style={styles.graphicCardPulse} />
          </View>
        </View>
      </LinearGradient>
      
      {/* Sentient Aura Graphics */}
      <View style={styles.auraGraphicsNode}>
        <LinearGradient 
          colors={['#00CCFF', 'transparent']} 
          style={styles.auraRing} 
          start={{x: 0, y: 0}} 
          end={{x: 1, y: 1}} 
        />
        <LinearGradient 
          colors={['#FF3399', 'transparent']} 
          style={[styles.auraRing, { transform: [{ rotate: '180deg' }] }]} 
          start={{x: 0, y: 0}} 
          end={{x: 1, y: 1}} 
        />
      </View>
    </View>
  );
};

const OnboardingScreen = ({ navigation }) => {
  const user = useAuthStore(state => state.user);
  const [step, setStep] = useState(1);
  const [image, setImage] = useState(null);
  const [bio, setBio] = useState('');
  const [gender, setGender] = useState(null);
  const [isArtist, setIsArtist] = useState(false);
  const [artistType, setArtistType] = useState('');
  const [artistBio, setArtistBio] = useState('');
  const [isCreator, setIsCreator] = useState(false);
  const [creatorType, setCreatorType] = useState('');
  const [isBlogger, setIsBlogger] = useState(false);
  const [isFan, setIsFan] = useState(false);
  const [languages, setLanguages] = useState([]);
  const stepAnim = useSharedValue(0);
  const [loading, setLoading] = useState(false);
  const [selectedInfo, setSelectedInfo] = useState(null);

  const MONETIZATION_INFO = {
    radio: {
      title: "Live Streams & Host Chat",
      body: "Go live with zero latency. Seamlessly connect with your viewers using the new Real-Time Host Chat and Glassmorphic Red Pill UI.",
      icon: "videocam",
      color: "#FF3399",
      family: "Ionicons"
    },
    gifting: {
      title: "Fan Gifting",
      body: "Fans can manifest gifts ranging from 1 to 10,000 Tokens. Platform commission is locked at a creator-first 5%.",
      icon: "cash",
      color: "#FFE600",
      family: "MaterialCommunityIcons"
    },
    synergy: {
      title: "Neural Lenses & AI",
      body: "Utilize Spectral, Noir, and Bio Optic filters to transform your reality. Access the Twin AI Cast for hyper-realistic manifestations.",
      icon: "face-recognition",
      color: "#00CCFF",
      family: "MaterialCommunityIcons"
    },
    market: {
      title: "Asset Market",
      body: "Trade digital manifestations with a 10% secondary market royalty secured for the original creator node.",
      icon: "storefront",
      color: "#FFCC00",
      family: "MaterialCommunityIcons"
    },
    analytics: {
      title: "Energy Decay",
      body: "Launch Story 2.0 clips governed by Energy Decay physics. Keep your audience returning to recharge and sustain your frequency.",
      icon: "flash",
      color: "#00FFCC",
      family: "Ionicons"
    },
    vault: {
      title: "Digital Vault",
      body: "Securely store and trade your encrypted AI manifestations and lens presets directly from your profile vault.",
      icon: "shield-checkmark",
      color: "#7B2FFF",
      family: "Ionicons"
    }
  };
  const handleAppleMusicSync = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    navigation.navigate('AppleMusicLink', { onboarding: true });
  };

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Photos access required for profile sync.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });
      if (!result.canceled) setImage(result.assets[0].uri);
    } catch (error) {
      console.error('Image Picker Error:', error);
    }
  };

  const uploadImage = async (uri) => {
    try {
      const response = await fetch(uri);
      const blob = await response.blob();
      const arrayBuffer = await new Response(blob).arrayBuffer();
      const fileName = `${user.id}/avatar_${Date.now()}.jpg`;
      const { error } = await supabase.storage
        .from('avatars')
        .upload(fileName, arrayBuffer, { contentType: 'image/jpeg', upsert: true });

      if (error) throw error;
      const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(fileName);
      return publicUrl;
    } catch (error) {
      console.error('Upload Error:', error);
      throw error;
    }
  };

  const handleFinish = async () => {
    setLoading(true);
    try {
      let finalAvatarUrl = image;
      if (image && image.startsWith('file://')) {
        finalAvatarUrl = await uploadImage(image);
      }

      const profileData = { 
        id: user.id,
        bio,
        gender,
        avatar_url: finalAvatarUrl,
        is_artist: isArtist,
        artist_mode_active: isArtist,
        artist_type: artistType || null,
        artist_bio: artistBio,
        is_creator: isCreator,
        creator_mode_active: isCreator,
        creator_account_type: creatorType || null,
        is_blogger: isBlogger,
        blogger_mode_active: isBlogger,
        is_fan: isFan,
        fan_mode_active: isFan,
        is_gamer: false,
        gamer_mode_active: false,
        languages: languages,
        onboarded_at: new Date(),
        updated_at: new Date(),
      };

      const { error } = await supabase
        .from('profiles')
        .upsert(profileData);

      if (error) {
        // Fallback for schema cache delay (onboarded_at)
        if (error.code === 'PGRST204') {
          delete profileData.onboarded_at;
          const { error: retryError } = await supabase.from('profiles').upsert(profileData);
          if (retryError) throw retryError;
        } else {
          throw error;
        }
      }

      if (error) throw error;
      useAuthStore.getState().setOnboarded(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error('Onboarding Sync Error:', error);
      if (error.message?.includes('has_verified_mfa') || error.message?.includes('permission denied')) {
        useAuthStore.getState().setOnboarded(true);
        return;
      }
      Alert.alert('Sync Error', 'Neural link unstable. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  const nextStep = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (step === 8) {
      handleFinish();
    } else {
      setStep(prev => prev + 1);
    }
  };

  const renderStep1 = () => (
    <View style={styles.content}>
      <Text style={styles.title}>{i18n.t('add_profile_picture')}</Text>
      <Text style={styles.subtitle}>{i18n.t('let_the_community_see_your_vibe')}</Text>
      <TouchableOpacity style={styles.imageContainer} onPress={pickImage}>
        <View style={styles.imageGlow} />
        {image ? (
          <Image source={{ uri: image }} style={styles.profileImage} />
        ) : (
          <LinearGradient colors={['rgba(0, 255, 153, 0.1)', 'rgba(0, 255, 153, 0.05)']} style={styles.imagePlaceholder}>
            <Ionicons name="camera" size={40} color="#FF3399" />
            <Text style={styles.uploadText}>{i18n.t('tap_to_upload')}</Text>
          </LinearGradient>
        )}
      </TouchableOpacity>
      <TouchableOpacity style={styles.nextButton} onPress={() => setStep(2)}>
        <Text style={styles.nextButtonText}>{i18n.t('continue')}</Text>
        <Ionicons name="arrow-forward" size={20} color="#000" />
      </TouchableOpacity>
    </View>
  );

  const renderStep2 = () => (
    <View style={styles.content}>
      <Text style={styles.title}>{i18n.t('tell_us_about_you')}</Text>
      <Text style={styles.subtitle}>{i18n.t('complete_your_primary_identity_bio')}</Text>
      <View style={styles.bioContainer}>
        <TextInput
          style={styles.bioInput}
          placeholder="Ex: Passionate about tech, music, and nature 🍀"
          placeholderTextColor="rgba(255,255,255,0.3)"
          multiline
          value={bio}
          onChangeText={setBio}
          maxLength={150}
        />
        <Text style={styles.charCount}>{bio.length}/150</Text>
      </View>
      <TouchableOpacity style={styles.nextButton} onPress={() => setStep(3)}>
        <Text style={styles.nextButtonText}>{i18n.t('continue')}</Text>
        <Ionicons name="arrow-forward" size={20} color="#000" />
      </TouchableOpacity>
    </View>
  );

  const renderStep3 = () => (
    <View style={styles.content}>
      <Text style={styles.title}>{i18n.t('your_identity')}</Text>
      <Text style={styles.subtitle}>{i18n.t('help_us_personalize_your_dimension')}</Text>
      <View style={styles.genderContainer}>
        {['Male', 'Female', 'Non-binary'].map((g) => (
          <TouchableOpacity 
            key={g}
            style={[styles.genderButton, gender === g && styles.genderButtonActive]}
            onPress={() => setGender(g)}
          >
            <Ionicons name={g === 'Male' ? 'male' : g === 'Female' ? 'female' : 'person'} size={24} color={gender === g ? '#000' : '#00CCFF'} />
            <Text style={[styles.genderText, gender === g && styles.genderTextActive]}>{g}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity style={[styles.nextButton, !gender && { opacity: 0.5 }]} onPress={() => gender && setStep(Platform.OS === 'ios' ? 4 : 5)} disabled={!gender}>
        <Text style={styles.nextButtonText}>{i18n.t('continue')}</Text>
        <Ionicons name="arrow-forward" size={20} color="#000" />
      </TouchableOpacity>
    </View>
  );

  const renderStep4 = () => (
    <View style={styles.content}>
      <View style={styles.appleIconCircle}>
        <MaterialCommunityIcons name="apple" size={60} color="#FF2D55" />
      </View>
      <Text style={styles.title}>{i18n.t('apple_music_sync_1')}</Text>
      <Text style={styles.subtitle}>{i18n.t('powered_by_twin_world_and_apple_music')}</Text>
      <Text style={styles.descriptionText}>{i18n.t('link_your_apple_music_to_manifest_your_f')}</Text>
      <TouchableOpacity style={[styles.nextButton, { backgroundColor: '#FF2D55' }]} onPress={handleAppleMusicSync}>
        <Text style={[styles.nextButtonText, { color: '#fff' }]}>{i18n.t('sync_apple_music_1')}</Text>
        <MaterialCommunityIcons name="apple" size={24} color="#fff" />
      </TouchableOpacity>
      <TouchableOpacity style={styles.skipButton} onPress={() => setStep(5)}><Text style={styles.skipText}>{i18n.t('skip_for_now')}</Text></TouchableOpacity>
    </View>
  );

  const renderStep5 = () => (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>{i18n.t('identity_modes')}</Text>
      <Text style={styles.subtitle}>{i18n.t('define_your_role_in_the_ecosystem')}</Text>
      <View style={styles.artistToggleContainer}>
        <Text style={styles.artistToggleLabel}>{i18n.t('enable_artist_mode')}</Text>
        <TouchableOpacity 
          style={[styles.miniSwitch, isArtist && { backgroundColor: '#FF3399' }]} 
          onPress={() => {
            const next = !isArtist;
            setIsArtist(next);
            if (next) { setIsCreator(false); setIsBlogger(false); setIsFan(false); }
          }}
        >
          <View style={[styles.miniSwitchKnob, isArtist && { transform: [{ translateX: 18 }] }]} />
        </TouchableOpacity>
      </View>
      <View style={styles.artistToggleContainer}>
        <Text style={styles.artistToggleLabel}>{i18n.t('enable_creator_mode')}</Text>
        <TouchableOpacity 
          style={[styles.miniSwitch, isCreator && { backgroundColor: '#00CCFF' }]} 
          onPress={() => {
            const next = !isCreator;
            setIsCreator(next);
            if (next) { setIsArtist(false); setIsBlogger(false); setIsFan(false); }
          }}
        >
          <View style={[styles.miniSwitchKnob, isCreator && { transform: [{ translateX: 18 }] }]} />
        </TouchableOpacity>
      </View>
      <View style={styles.artistToggleContainer}>
        <Text style={styles.artistToggleLabel}>{i18n.t('enable_blogger_mode')}</Text>
        <TouchableOpacity 
          style={[styles.miniSwitch, isBlogger && { backgroundColor: '#FFCC00' }]} 
          onPress={() => {
            const next = !isBlogger;
            setIsBlogger(next);
            if (next) { setIsArtist(false); setIsCreator(false); setIsFan(false); }
          }}
        >
          <View style={[styles.miniSwitchKnob, isBlogger && { transform: [{ translateX: 18 }] }]} />
        </TouchableOpacity>
      </View>
      <View style={styles.artistToggleContainer}>
        <Text style={styles.artistToggleLabel}>Enable Fan Mode</Text>
        <TouchableOpacity 
          style={[styles.miniSwitch, isFan && { backgroundColor: '#7B2FFF' }]} 
          onPress={() => {
            const next = !isFan;
            setIsFan(next);
            if (next) { setIsArtist(false); setIsCreator(false); setIsBlogger(false); }
          }}
        >
          <View style={[styles.miniSwitchKnob, isFan && { transform: [{ translateX: 18 }] }]} />
        </TouchableOpacity>
      </View>
      <TouchableOpacity 
        style={[styles.nextButton, !(isArtist || isCreator || isBlogger || isFan) && { opacity: 0.5 }]} 
        onPress={() => setStep(6)}
        disabled={!(isArtist || isCreator || isBlogger || isFan)}
      >
        <Text style={styles.nextButtonText}>{i18n.t('finalize_identity')}</Text>
        <Ionicons name="arrow-forward" size={20} color="#000" />
      </TouchableOpacity>
    </ScrollView>
  );

  const renderStep6 = () => (
    <View style={styles.content}>
      <Text style={styles.title}>{i18n.t('the_twin_world')}</Text>
      <Text style={styles.subtitle}>{i18n.t('collaboration_synergy_briefing')}</Text>
      <View style={styles.creatorInfoCard}>
        <View style={styles.uiBriefInfo}>
          <View style={styles.infoRow}><Ionicons name="videocam" size={20} color="#FF3399" /><Text style={styles.infoText}>Host high-fidelity live streams with real-time chat & glassmorphic aesthetics.</Text></View>
          <View style={styles.infoRow}><MaterialCommunityIcons name="face-recognition" size={20} color="#FFCC00" /><Text style={styles.infoText}>Access next-gen Neural Lenses and AI Cast technology for your camera.</Text></View>
          <View style={styles.infoRow}><Ionicons name="flash" size={20} color="#00CCFF" /><Text style={styles.infoText}>Engage in Story 2.0 with Energy Decay loops for maximum monetization.</Text></View>
        </View>
      </View>
      <Text style={styles.agreementText}>{i18n.t('by_entering_you_agree_to_the_twin_world_')}</Text>
      <TouchableOpacity style={styles.finishButton} onPress={nextStep}>
        <Text style={styles.finishButtonText}>{i18n.t('finalize_protocol')}</Text>
        <Ionicons name="arrow-forward" size={24} color="#fff" />
      </TouchableOpacity>
    </View>
  );

  const renderStep7 = () => (
    <View style={styles.content}>
      <Text style={styles.title}>{i18n.t('mastery_protocol')}</Text>
      <Text style={styles.subtitle}>{i18n.t('how_to_manifest_monetize')}</Text>
      
      <ScrollView showsVerticalScrollIndicator={false} style={{ width: '100%' }}>
        <View style={styles.tutorialNode}>
          <NeuralAssetCard />
          
          <TutorialCard index={0} colors={['rgba(255, 51, 153, 0.1)', 'rgba(123, 47, 255, 0.1)']} onPress={() => { setSelectedInfo(MONETIZATION_INFO.radio); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}>
            <View style={styles.tutorialIconNode}>
              <Ionicons name="videocam" size={32} color="#FF3399" />
            </View>
            <View style={styles.tutorialTextNode}>
              <Text style={styles.tutorialTitle}>Live & Host Chat</Text>
              <Text style={styles.tutorialBody}>Go live with zero latency and real-time unified chat...</Text>
            </View>
          </TutorialCard>

          <TutorialCard index={1} colors={['rgba(0, 204, 255, 0.1)', 'rgba(255, 51, 153, 0.1)']} onPress={() => { setSelectedInfo(MONETIZATION_INFO.gifting); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}>
            <View style={styles.tutorialIconNode}>
              <MaterialCommunityIcons name="cash" size={32} color="#FFE600" />
            </View>
            <View style={styles.tutorialTextNode}>
              <Text style={styles.tutorialTitle}>{i18n.t('fan_gifting')}</Text>
              <Text style={styles.tutorialBody}>{i18n.t('fans_send_real_time_tokens_and_gifts_to_')}</Text>
            </View>
          </TutorialCard>

          <TutorialCard index={2} colors={['rgba(123, 47, 255, 0.1)', 'rgba(0, 204, 255, 0.1)']} onPress={() => { setSelectedInfo(MONETIZATION_INFO.synergy); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}>
            <View style={styles.tutorialIconNode}>
              <MaterialCommunityIcons name="face-recognition" size={32} color="#00CCFF" />
            </View>
            <View style={styles.tutorialTextNode}>
              <Text style={styles.tutorialTitle}>Neural Lenses & AI</Text>
              <Text style={styles.tutorialBody}>Transform your reality with AI Cast and neural effects...</Text>
            </View>
          </TutorialCard>

          <TutorialCard index={3} colors={['rgba(255, 230, 0, 0.1)', 'rgba(255, 51, 153, 0.1)']} onPress={() => { setSelectedInfo(MONETIZATION_INFO.market); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}>
            <View style={styles.tutorialIconNode}>
              <MaterialCommunityIcons name="storefront" size={32} color="#FFCC00" />
            </View>
            <View style={styles.tutorialTextNode}>
              <Text style={styles.tutorialTitle}>{i18n.t('asset_market_1')}</Text>
              <Text style={styles.tutorialBody}>{i18n.t('trade_premium_ai_self_identities_and_sen')}</Text>
            </View>
          </TutorialCard>

          <TutorialCard index={4} colors={['rgba(0, 255, 204, 0.1)', 'rgba(0, 204, 255, 0.1)']} onPress={() => { setSelectedInfo(MONETIZATION_INFO.analytics); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}>
            <View style={styles.tutorialIconNode}>
              <Ionicons name="flash" size={32} color="#00FFCC" />
            </View>
            <View style={styles.tutorialTextNode}>
              <Text style={styles.tutorialTitle}>Energy Decay</Text>
              <Text style={styles.tutorialBody}>Launch Story 2.0 clips governed by Energy Decay physics...</Text>
            </View>
          </TutorialCard>

          <TutorialCard index={5} colors={['rgba(123, 47, 255, 0.1)', 'rgba(255, 51, 153, 0.1)']} onPress={() => { setSelectedInfo(MONETIZATION_INFO.vault); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}>
            <View style={styles.tutorialIconNode}>
              <Ionicons name="shield-checkmark" size={32} color="#7B2FFF" />
            </View>
            <View style={styles.tutorialTextNode}>
              <Text style={styles.tutorialTitle}>{i18n.t('digital_vault')}</Text>
              <Text style={styles.tutorialBody}>{i18n.t('securely_store_and_trade_your_encrypted_')}</Text>
            </View>
          </TutorialCard>
        </View>
      </ScrollView>

      {selectedInfo && (
        <View style={styles.infoModalOverlay}>
          <NeuralBlur intensity={80} tint="dark" style={styles.infoModal}>
            <LinearGradient colors={[selectedInfo.color + '20', 'transparent']} style={styles.infoModalGradient}>
               <View style={styles.infoModalHeader}>
                  {selectedInfo.family === 'MaterialCommunityIcons' ? (
                    <MaterialCommunityIcons name={selectedInfo.icon} size={40} color={selectedInfo.color} />
                  ) : (
                    <Ionicons name={selectedInfo.icon} size={40} color={selectedInfo.color} />
                  )}
                  <TouchableOpacity onPress={() => setSelectedInfo(null)} style={styles.infoModalClose}>
                    <Ionicons name="close" size={24} color="#fff" />
                  </TouchableOpacity>
               </View>
               <Text style={styles.infoModalTitle}>{selectedInfo.title}</Text>
               <Text style={styles.infoModalBody}>{selectedInfo.body}</Text>
               <TouchableOpacity 
                 style={[styles.infoModalButton, { backgroundColor: selectedInfo.color }]} 
                 onPress={() => setSelectedInfo(null)}
               >
                 <Text style={styles.infoModalButtonText}>{i18n.t('acknowledged')}</Text>
               </TouchableOpacity>
            </LinearGradient>
          </NeuralBlur>
        </View>
      )}

      <TouchableOpacity style={[styles.finishButton, { marginTop: 20 }]} onPress={nextStep}>
        <Text style={styles.finishButtonText}>{i18n.t('manifest_mastery')}</Text>
        <Ionicons name="arrow-forward" size={24} color="#fff" />
      </TouchableOpacity>
    </View>
  );

  const renderStep8 = () => {
    const availableLanguages = [
      { id: 'en', label: 'English', flag: '🇺🇸' },
      { id: 'es', label: 'Español', flag: '🇪🇸' },
      { id: 'fr', label: 'Français', flag: '🇫🇷' },
      { id: 'de', label: 'Deutsch', flag: '🇩🇪' },
      { id: 'it', label: 'Italiano', flag: '🇮🇹' },
      { id: 'pt', label: 'Português', flag: '🇧🇷' },
      { id: 'ja', label: '日本語', flag: '🇯🇵' },
      { id: 'ko', label: '한국어', flag: '🇰🇷' },
      { id: 'zh', label: '中文', flag: '🇨🇳' },
      { id: 'ar', label: 'العربية', flag: '🇸🇦' },
    ];

    const toggleLanguage = (langId) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setLanguages(prev => 
        prev.includes(langId) 
          ? prev.filter(l => l !== langId) 
          : [...prev, langId]
      );
    };

    return (
      <View style={styles.content}>
        <Text style={styles.title}>{i18n.t('neural_translation')}</Text>
        <Text style={styles.subtitle}>{i18n.t('select_the_languages_you_manifest_in')}</Text>
        
        <ScrollView showsVerticalScrollIndicator={false} style={{ width: '100%' }} contentContainerStyle={{ paddingBottom: 20 }}>
          <View style={styles.languageGrid}>
            {availableLanguages.map((lang) => {
              const isSelected = languages.includes(lang.id);
              return (
                <TouchableOpacity 
                  key={lang.id}
                  style={[styles.languagePill, isSelected && { backgroundColor: '#00CCFF', borderColor: '#00CCFF' }]}
                  onPress={() => toggleLanguage(lang.id)}
                >
                  <Text style={styles.languageFlag}>{lang.flag}</Text>
                  <Text style={[styles.languageLabel, isSelected && { color: '#000' }]}>{lang.label}</Text>
                  {isSelected && <Ionicons name="checkmark-circle" size={16} color="#000" />}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* ─── NEXT-GEN AI STAGE & OWNER HUB PREVIEW SYSTEM ─── */}
          <View style={styles.featurePreviewDivider} />
          
          <Text style={styles.featurePreviewHeader}>{i18n.t('next_gen_cores_loaded')}</Text>
          
          <View style={styles.featurePreviewCard}>
            <BlurView intensity={15} style={styles.featureCardBlur}>
              <LinearGradient colors={['rgba(0, 204, 255, 0.1)', 'transparent']} style={StyleSheet.absoluteFillObject} />
              
              <View style={styles.featureRow}>
                <MaterialCommunityIcons name="integrated-circuit-chip" size={20} color="#00CCFF" />
                <View style={styles.featureTexts}>
                  <Text style={styles.featureTitle}>{i18n.t('quantum_stage_sextant_v3')}</Text>
                  <Text style={styles.featureDesc}>{i18n.t('early_access_queue_for_cinema_grade_drea')}</Text>
                </View>
              </View>

              <View style={styles.featureRow}>
                <MaterialCommunityIcons name="shield-check" size={20} color="#FF3399" />
                <View style={styles.featureTexts}>
                  <Text style={styles.featureTitle}>{i18n.t('role_capability_gates')}</Text>
                  <Text style={styles.featureDesc}>{i18n.t('unlock_locked_creator_artist_gamer_or_bl')}</Text>
                </View>
              </View>

              <View style={styles.featureRow}>
                <MaterialCommunityIcons name="crown" size={20} color="#FFD700" />
                <View style={styles.featureTexts}>
                  <Text style={styles.featureTitle}>{i18n.t('ai_sentry_follower_verification')}</Text>
                  <Text style={styles.featureDesc}>{i18n.t('2_000_follower_auto_tester_check_with_re')}</Text>
                </View>
              </View>
            </BlurView>
          </View>
        </ScrollView>

        <TouchableOpacity style={styles.finishButton} onPress={handleFinish} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : (
            <>
              <Text style={styles.finishButtonText}>{i18n.t('begin_your_journey')}</Text>
              <Ionicons name="sparkles" size={24} color="#fff" />
            </>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <LinearGradient colors={['#050816', '#0a0a0a']} style={styles.container}>
      <AtmosphericPulse />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <View style={styles.progressContainer}>
            <LinearGradient 
              colors={['#00CCFF', '#FF3399']} 
              start={{x: 0, y: 0}} 
              end={{x: 1, y: 0}} 
              style={[styles.progressBar, { width: `${(step / 8) * 100}%` }]} 
            />
          </View>
          <Text style={styles.stepText}>NEURAL SYNC: PHASE {step} OF 8</Text>
        </View>
        {step === 1 && renderStep1()}
        {step === 2 && renderStep2()}
        {step === 3 && renderStep3()}
        {step === 4 && renderStep4()}
        {step === 5 && renderStep5()}
        {step === 6 && renderStep6()}
        {step === 7 && renderStep7()}
        {step === 8 && renderStep8()}
      </SafeAreaView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 20 },
  progressContainer: { height: 4, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 2, marginBottom: 10 },
  progressBar: { height: '100%', borderRadius: 2 },
  stepText: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2, textAlign: 'center' },
  content: { flex: 1, paddingHorizontal: 30, paddingTop: 30, alignItems: 'center' },
  title: { color: '#fff', fontSize: 32, fontWeight: '900', textAlign: 'center', letterSpacing: -1 },
  subtitle: { color: 'rgba(255,255,255,0.5)', fontSize: 14, marginTop: 8, textAlign: 'center', marginBottom: 30 },
  imageContainer: { width: 180, height: 180, borderRadius: 90, justifyContent: 'center', alignItems: 'center', marginBottom: 40 },
  imagePlaceholder: { width: '100%', height: '100%', borderRadius: 90, justifyContent: 'center', alignItems: 'center', borderWeight: 2, borderColor: 'rgba(255,255,255,0.1)', borderStyle: 'dashed', backgroundColor: 'rgba(255,255,255,0.02)' },
  profileImage: { width: '100%', height: '100%', borderRadius: 90 },
  imageGlow: { position: 'absolute', width: '120%', height: '120%', borderRadius: 100, backgroundColor: '#00CCFF', opacity: 0.15 },
  uploadText: { color: '#00CCFF', fontSize: 12, fontWeight: 'bold', marginTop: 10 },
  bioContainer: { width: '100%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 24, padding: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', marginBottom: 30 },
  bioInput: { color: '#fff', fontSize: 16, height: 100, textAlignVertical: 'top' },
  charCount: { color: 'rgba(255,255,255,0.3)', fontSize: 10, textAlign: 'right', marginTop: 10 },
  genderContainer: { width: '100%', gap: 12, marginBottom: 30 },
  genderButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.03)', padding: 18, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', gap: 15 },
  genderButtonActive: { backgroundColor: '#00CCFF', borderColor: '#00CCFF' },
  genderText: { color: 'rgba(255,255,255,0.7)', fontSize: 16, fontWeight: '700' },
  genderTextActive: { color: '#000' },
  appleIconCircle: { width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(255, 45, 85, 0.1)', justifyContent: 'center', alignItems: 'center', marginBottom: 20, borderWidth: 1, borderColor: 'rgba(255, 45, 85, 0.3)' },
  descriptionText: { color: 'rgba(255,255,255,0.5)', fontSize: 14, textAlign: 'center', lineHeight: 22, marginBottom: 30, paddingHorizontal: 10 },
  artistToggleContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', backgroundColor: 'rgba(255,255,255,0.03)', padding: 20, borderRadius: 24, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  artistToggleLabel: { color: '#fff', fontSize: 16, fontWeight: '800' },
  miniSwitch: { width: 44, height: 26, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.1)', padding: 2 },
  miniSwitchKnob: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' },
  nextButton: { backgroundColor: '#fff', width: '100%', height: 60, borderRadius: 20, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 20, shadowColor: '#00CCFF', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10 },
  nextButtonText: { color: '#000', fontSize: 16, fontWeight: '900', marginRight: 10 },
  finishButton: { backgroundColor: '#FF3399', width: '100%', height: 64, borderRadius: 20, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 20, shadowColor: '#FF3399', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 15 },
  finishButtonText: { color: '#fff', fontSize: 18, fontWeight: '900', marginRight: 12 },
  skipButton: { padding: 15 },
  skipText: { color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: '600' },
  creatorInfoCard: { width: '100%', marginBottom: 20 },
  uiBriefInfo: { backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 28, padding: 25, gap: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  infoText: { color: 'rgba(255,255,255,0.7)', fontSize: 14, fontWeight: '600', flex: 1 },
  agreementText: { color: 'rgba(255,255,255,0.3)', fontSize: 11, textAlign: 'center', lineHeight: 18, marginBottom: 20 },
  
  tutorialNode: { width: '100%', gap: 15 },
  tutorialCard: { borderRadius: 24, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  tutorialIconNode: { width: 56, height: 56, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center' },
  tutorialTextNode: { flex: 1 },
  tutorialTitle: { color: '#fff', fontSize: 18, fontWeight: '900', marginBottom: 4 },
  tutorialBody: { color: 'rgba(255,255,255,0.6)', fontSize: 13, lineHeight: 18 },
  moreInfoIndicator: { position: 'absolute', top: 15, right: 15 },

  graphicCard: { width: '100%', height: 180, borderRadius: 28, overflow: 'hidden', elevation: 10, shadowColor: '#FF3399', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.3, shadowRadius: 20 },
  graphicCardWrapper: { width: '100%', marginBottom: 30 },
  auraGraphicsNode: { position: 'absolute', width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center', zIndex: -1, opacity: 0.5 },
  auraRing: { position: 'absolute', width: 220, height: 220, borderRadius: 110, opacity: 0.3 },
  graphicCardOverlay: { flex: 1, padding: 25, justifyContent: 'space-between', backgroundColor: 'rgba(0,0,0,0.1)' },
  graphicCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  graphicCardTitle: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 2 },
  graphicCardBody: { gap: 4 },
  graphicCardNumber: { color: '#fff', fontSize: 20, fontWeight: '700', letterSpacing: 4 },
  graphicCardLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  graphicCardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  graphicCardStatus: { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '900' },
  graphicCardPulse: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#00FFCC', shadowColor: '#00FFCC', shadowRadius: 10, shadowOpacity: 0.8 },

  infoModalOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 9999, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center', padding: 30 },
  infoModal: { width: '100%', borderRadius: 32, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  infoModalGradient: { padding: 30, gap: 20 },
  infoModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  infoModalClose: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  infoModalTitle: { color: '#fff', fontSize: 28, fontWeight: '900', letterSpacing: -0.5 },
  infoModalBody: { color: 'rgba(255,255,255,0.7)', fontSize: 16, lineHeight: 24, fontWeight: '500' },
  infoModalButton: { height: 60, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginTop: 10 },
  infoModalButtonText: { color: '#000', fontSize: 16, fontWeight: '900' },
  languageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center', width: '100%', marginTop: 10 },
  languagePill: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.03)', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', gap: 10, minWidth: '45%' },
  languageFlag: { fontSize: 20 },
  languageLabel: { color: '#fff', fontSize: 14, fontWeight: '700' },
  featurePreviewDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    width: '100%',
    marginVertical: 25
  },
  featurePreviewHeader: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
    alignSelf: 'center',
    marginBottom: 15
  },
  featurePreviewCard: {
    width: '100%',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.2)',
    overflow: 'hidden',
    marginBottom: 20
  },
  featureCardBlur: {
    padding: 20,
    gap: 15
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  featureTexts: {
    flex: 1
  },
  featureTitle: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800'
  },
  featureDesc: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 10,
    fontWeight: '600',
    lineHeight: 14,
    marginTop: 2
  }
});

export default OnboardingScreen;
