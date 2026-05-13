import React, { useEffect, useState } from 'react';
import { View, StyleSheet, StatusBar } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, Inter_400Regular, Inter_700Bold } from '@expo-google-fonts/inter';
import { Outfit_600SemiBold, Outfit_700Bold } from '@expo-google-fonts/outfit';
import { useAuthStore } from './src/store/useAuthStore';
import { useThemeStore } from './src/store/useThemeStore';
import { notificationService } from './src/services/notificationService';
import RootNavigator from './src/gates/RootNavigator';
import NeuralHandshake from './src/components/NeuralHandshake';
import GlobalPulseBanner from './src/components/GlobalPulseBanner';
import * as Linking from 'expo-linking';
import { supabase } from './src/utils/supabase';
import { LinearGradient } from 'expo-linear-gradient';
import { getRuntimeConfig } from './src/services/runtimeConfig';
import { appleMusicService } from './src/services/appleMusicService';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// Keep the splash screen visible
SplashScreen.preventAutoHideAsync();

const LINKING_CONFIG = {
  prefixes: ['twinworld://', 'https://twinworld.app', 'https://twinmobile.tech'],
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
      NeuralLab: 'lab',
      VideoDetail: 'video/:videoId',
      Wallet: 'wallet',
    },
  },
};

export default function App() {
  const { initializeTheme, setVibeColor } = useThemeStore();
  const profile = useAuthStore(state => state.profile);
  const authLoading = useAuthStore(state => state.loading);
  const isSyncingVersion = useAuthStore(state => state.isSyncingVersion);
  const initializeAuth = useAuthStore(state => state.initialize);
  
  const [handshakeVisible, setHandshakeVisible] = useState(false);
  const [referrerName, setReferrerName] = useState('');
  const [activeNotification, setActiveNotification] = useState(null);
  
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_700Bold,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });

  useEffect(() => {
    const setupApp = async () => {
      try {
        await initializeTheme();
        await initializeAuth();
        const user = useAuthStore.getState().user;
        if (user?.id) {
          const config = await getRuntimeConfig(user.id);
          useAuthStore.getState().setRemoteConfig(config);
        }
      } catch (e) {
        console.error('Boot Error:', e);
      }
    };
    if (fontsLoaded) setupApp();
  }, [fontsLoaded]);

  useEffect(() => {
    if (profile?.id) {
      console.log('[Neural Pulse] Subscribing to pulses for:', profile.id);
      const channel = supabase
        .channel(`global-pulses-${profile.id}`)
        .on('postgres_changes', { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'messages',
          filter: `receiver_id=eq.${profile.id}`
        }, async (payload) => {
          console.log('[Neural Pulse] Intercepted incoming manifestation:', payload.new.id);
          const { data: sender } = await supabase
            .from('profiles')
            .select('username, avatar_url')
            .eq('id', payload.new.sender_id)
            .single();

          setActiveNotification({
            id: payload.new.id,
            senderName: sender?.username || 'Twin Node',
            senderAvatar: sender?.avatar_url || 'https://i.pravatar.cc/150',
            content: payload.new.content,
            sender_id: payload.new.sender_id
          });
        })
        .subscribe((status) => {
          console.log('[Neural Pulse] Connection Status:', status);
        });
      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [profile?.id]);

  useEffect(() => {
    async function hideSplash() {
      if (fontsLoaded && !authLoading && !isSyncingVersion) {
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
        <NavigationContainer linking={LINKING_CONFIG}>
          <RootNavigator />
          <NeuralHandshake 
            visible={handshakeVisible} 
            referrerName={referrerName}
            onComplete={() => setHandshakeVisible(false)}
          />
          <GlobalPulseBanner 
            notification={activeNotification}
            onDismiss={() => setActiveNotification(null)}
            onAction={(n) => console.log('Pulse Action:', n)}
          />
        </NavigationContainer>
      </View>
    </SafeAreaProvider>
  );
}
