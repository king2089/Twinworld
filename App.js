import React, { useEffect, useState } from 'react';
import { View, StyleSheet, StatusBar, Platform, InteractionManager } from 'react-native';
import { Directory, File } from 'expo-file-system';
import { cacheDirectory } from 'expo-file-system/legacy';
import * as Notifications from 'expo-notifications';
import { NavigationContainer } from '@react-navigation/native';
import { navigationRef, navigateWhenReady } from './src/navigation/rootNavigation';
import * as SplashScreen from 'expo-splash-screen';
import * as Linking from 'expo-linking';
import { useFonts, Inter_400Regular, Inter_700Bold } from '@expo-google-fonts/inter';
import { Outfit_600SemiBold, Outfit_700Bold } from '@expo-google-fonts/outfit';
import { useAuthStore } from './src/store/useAuthStore';
import { useThemeStore } from './src/store/useThemeStore';
import { notificationService } from './src/services/notificationService';
import { useLiveGoLiveNotifications } from './src/hooks/useLiveGoLiveNotifications';
import RootNavigator from './src/gates/RootNavigator';
import NeuralHandshake from './src/components/NeuralHandshake';
import NotchUploadPill from './src/components/NotchUploadPill';
import GlowNightBootstrap from './src/components/GlowNightBootstrap';
import { supabase } from './src/utils/supabase';
import { LinearGradient } from 'expo-linear-gradient';
import { getRuntimeConfig } from './src/services/runtimeConfig';
import {
  isStripeConnectCallbackUrl,
  handleStripeConnectReturn,
} from './src/services/stripeConnectService';
import { appleMusicService } from './src/services/appleMusicService';
import { useNeuralStore } from './src/store/useNeuralStore';
import { useVideoStore } from './src/store/useVideoStore';
import { handleVideoCallPushMetadata } from './src/utils/peerCallFlow';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// Keep the splash screen visible
SplashScreen.preventAutoHideAsync();

const LINKING_CONFIG = {
  prefixes: ['twinworld://', 'https://twinmobile.tech', 'https://twinworld.app'],
  config: {
    screens: {
      MainTabs: {
        screens: {
          Home: 'home',
          Discover: 'discover',
          Inbox: 'inbox',
          Profile: 'profile',
        },
      },
      CreatorAcademy: 'academy',
      UserProfile: ':username',
      FrequencyPulse: 'pulse',
      VideoDetail: 'video/:videoId',
      Wallet: 'wallet',
      ConnectBank: 'connect-bank',
    },
  },
};

export default function App() {
  const { initializeTheme, setVibeColor } = useThemeStore();
  const profile = useAuthStore(state => state?.profile);
  const userId = useAuthStore((state) => state?.user?.id);
  useLiveGoLiveNotifications(userId, { enabled: Boolean(userId) });
  const authLoading = useAuthStore(state => state?.loading ?? true);
  const isSyncingVersion = useAuthStore(state => state?.isSyncingVersion ?? false);
  const initializeAuth = useAuthStore(state => state?.initialize);
  
  const [handshakeVisible, setHandshakeVisible] = useState(false);
  const [referrerName, setReferrerName] = useState('');
  
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_700Bold,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });

  const url = Linking.useURL();

  useEffect(() => {
    if (!url) return;
    const { path, queryParams } = Linking.parse(url);

    if (isStripeConnectCallbackUrl(url)) {
      handleStripeConnectReturn(null, {
        isReauth: String(path || url).toLowerCase().includes('reauth'),
        source: 'initial_url',
      });
      return;
    }

    if (queryParams?.ref) {
      resolveReferrer(queryParams.ref);
    }
  }, [url]);

  useEffect(() => {
    const subscription = Linking.addEventListener('url', ({ url: incoming }) => {
      if (!incoming || !isStripeConnectCallbackUrl(incoming)) return;
      handleStripeConnectReturn(null, {
        isReauth: incoming.toLowerCase().includes('reauth'),
        source: 'link_event',
      });
    });
    return () => subscription.remove();
  }, []);

  const resolveReferrer = async (userId) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('username')
        .eq('id', userId)
        .single();
      
      if (data?.username) {
        setReferrerName(data.username);
        setHandshakeVisible(true);
        // Persist for signup
        useAuthStore.getState().setReferrer?.(userId);
      }
    } catch (e) {
      console.warn('[Neural Link] Referrer resolution failed:', e.message);
    }
  };

  useEffect(() => {
    const setupApp = async () => {
      try {
        await initializeTheme();
        await initializeAuth();
        await useNeuralStore.getState().initializeHardwareParity();
        
        // Phase 5.3: Kinetic Vault Cleanup
        try {
          const dirUri = typeof cacheDirectory === 'string' ? cacheDirectory : cacheDirectory?.uri || '';
          if (dirUri) {
            const kineticVault = new Directory(dirUri);
            if (kineticVault.exists) {
              const files = await kineticVault.list();
              let count = 0;
              for (const f of files) {
                const name = typeof f === 'string' ? f : (f.name || '');
                if (name && (name.includes('Camera') || name.endsWith('.mp4') || name.endsWith('.tmp'))) {
                  if (typeof f === 'string') {
                    const fragment = new File(`${dirUri}${dirUri.endsWith('/') ? '' : '/'}${name}`);
                    if (fragment.exists) await fragment.delete();
                  } else {
                    if (f.delete) await f.delete();
                  }
                  count++;
                }
              }
            }
          }
        } catch (cleanupErr) {
          console.warn('[KineticVault] Cleanup Drift:', cleanupErr.message || cleanupErr);
        }

        const user = useAuthStore.getState().user;
        if (user?.id) {
          const config = await getRuntimeConfig(user.id);
          useAuthStore.getState().setRemoteConfig(config);
        }

        // Warm For You feed before Home tab mounts
        const warmUserId = useAuthStore.getState().user?.id ?? null;
        useVideoStore.getState().fetchVideos('foryou', warmUserId);
      } catch (e) {
        console.error('Boot Error:', e);
      }
    };
    if (fontsLoaded) setupApp();
  }, [fontsLoaded]);

  useEffect(() => {
    if (profile?.id) {
      if (__DEV__) console.log('[Neural Pulse] Dimensional sync:', profile.id);

      const channel = supabase
        .channel(`global-pulses-${profile.id}`)
        .on('postgres_changes', { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'messages',
          filter: `receiver_id=eq.${profile.id}`
        }, () => {
          // Background sync only — no in-app banner
        })
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${profile.id}`
        }, () => {
          // Background sync only
        })
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [profile?.id]);

  useEffect(() => {
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!response) return;
      const data = response.notification.request.content.data;
      const metadata = data?.record?.metadata || data;
      if (metadata?.type === 'video_call') {
        handleVideoCallPushMetadata(metadata);
      }
    });
  }, []);

  useEffect(() => {
    // Neural Deep Link Response Listener
    const subscription = Notifications.addNotificationResponseReceivedListener(response => {
      const data = response.notification.request.content.data;
      const metadata = data?.record?.metadata || data;
      console.log('[Neural Link] Deep Link Triggered:', metadata);

      if (metadata?.video_id) {
        if (navigationRef.isReady()) {
          navigationRef.navigate('VideoDetail', { 
            videoId: metadata.video_id, 
            autoOpenComments: metadata.type === 'comment' 
          });
        }
      } else if (metadata?.type === 'video_call') {
        handleVideoCallPushMetadata(metadata);
      } else if (metadata?.type === 'live_room') {
        const currentUserId = useAuthStore.getState().user?.id;
        if (currentUserId && metadata?.streamId) {
          // JoinLive calls the edge gateway for rtcToken/channelName, then lands in LiveRoom.
          navigateWhenReady('JoinLive', {
            liveRoomId: metadata.streamId,
            userId: currentUserId,
          });
        } else {
          console.warn('[Neural Link] Live notification deep link missing auth/streamId:', {
            hasAuth: Boolean(currentUserId),
            streamId: metadata?.streamId,
          });
        }
      }
    });

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    async function hideSplash() {
      const isStillLoading = authLoading || (typeof authLoading === 'undefined');
      if (fontsLoaded && !isStillLoading && !isSyncingVersion) {
        await new Promise(resolve => setTimeout(resolve, 800));
        await SplashScreen.hideAsync();
      }
    }
    hideSplash();
  }, [fontsLoaded, authLoading, isSyncingVersion]);

  if (!fontsLoaded) return null;

  const activeVibe = profile?.vibe_color || '#00CCFF';

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <LinearGradient 
          colors={[activeVibe + '15', '#000']} 
          style={StyleSheet.absoluteFill}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 0.5 }}
        />
        <GlowNightBootstrap />
        <NavigationContainer ref={navigationRef} linking={LINKING_CONFIG}>
          <RootNavigator />
          <NeuralHandshake 
            visible={handshakeVisible} 
            referrerName={referrerName}
            onComplete={() => setHandshakeVisible(false)}
          />
        </NavigationContainer>
        <NotchUploadPill />
      </View>
    </SafeAreaProvider>
  );
}
