import React from 'react';
import { View, StyleSheet, StatusBar, LogBox, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StripeProvider } from '@stripe/stripe-react-native';
import { STRIPE_PUBLISHABLE_KEY } from '../utils/stripe';
import { useThemeStore } from '../store/useThemeStore';
import AppNavigator from './AppNavigator';
import { NavigationContainer } from '@react-navigation/native';

// Android Diagnostic Gateway
if (Platform.OS === 'android') {
  LogBox.ignoreAllLogs(false);
}

export default function RootNavigator() {
  console.log('[Diagnostic] RootNavigator Manifesting...');
  const isDark = useThemeStore(state => state?.isDark ?? true);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StripeProvider 
          publishableKey={STRIPE_PUBLISHABLE_KEY}
          merchantIdentifier="merchant.com.music.twinwinworld.app"
          urlScheme="twinworld"
        >
          <View style={[styles.container, { backgroundColor: isDark ? '#0a0a0a' : '#FFF' }]}>
            <StatusBar hidden={true} />
            <AppNavigator />
          </View>
        </StripeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
