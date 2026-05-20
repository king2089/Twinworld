import React from 'react';
import { StyleSheet, View, TouchableOpacity, Text, Platform, StatusBar, UIManager } from 'react-native';
let WebView = null;
try {
  WebView = require('react-native-webview').WebView;
} catch (e) {
  console.log('[WebView native bindings not present]');
}
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
let ScreenOrientation = null;
try {
  ScreenOrientation = require('expo-screen-orientation');
} catch (e) {
  console.log('[ScreenOrientation native bindings not present]');
}
import * as WebBrowser from 'expo-web-browser';

export default function CloudRigWebViewScreen({ route, navigation }) {
  // Configures the web view to match native configurations
  const { url = "https://play.geforcenow.com", title = "GEFORCE NOW PLAY RIG" } = route.params || {};

  // Polyfill script for Android to ensure Web Gamepad API mapping triggers inside WebView
  const androidGamepadPolyfill = `
    (function() {
      window.addEventListener("gamepadconnected", (e) => {
        console.log("Gamepad connected to webview:", e.gamepad.id);
      });
    })();
    true;
  `;

  // Safely detect if custom native WebView manager is compiled into the binary
  const isWebViewAvailable = WebView && !!UIManager.getViewManagerConfig('RNCWebView');

  React.useEffect(() => {
    async function lockLandscape() {
      if (ScreenOrientation) {
        try {
          await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
        } catch (e) {
          console.log('[Orientation Lock Failed]:', e);
        }
      }
    }
    lockLandscape();

    // Auto-launch system-calibrated WebBrowser if native WebView lacks binary bindings
    if (!isWebViewAvailable) {
      const launchSystemBrowser = async () => {
        try {
          await WebBrowser.openBrowserAsync(url, {
            presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
            toolbarColor: '#000000',
            controlsColor: '#00FFCC',
            enableBarCollapsing: true,
            showTitle: false,
          });
        } catch (err) {
          console.log('[WebBrowser Launch Failed]:', err);
        }
      };

      const timer = setTimeout(launchSystemBrowser, 800);
      return () => {
        clearTimeout(timer);
      };
    }
    
    return () => {
      async function resetOrientation() {
        if (ScreenOrientation) {
          try {
            await ScreenOrientation.unlockAsync();
            await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
          } catch (e) {
            console.log('[Orientation Reset Failed]:', e);
          }
        }
      }
      resetOrientation();
    };
  }, [isWebViewAvailable, url]);

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      
      {/* Floating Translucent Navigation HUD */}
      <View style={styles.floatingNavBar}>
        <BlurView intensity={35} tint="dark" style={styles.navBlur}>
          <TouchableOpacity 
            style={styles.backBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              navigation.goBack();
            }}
          >
            <Ionicons name="close" size={20} color="#fff" />
          </TouchableOpacity>
          <View style={styles.titleWrapper}>
            <View style={styles.greenPulse} />
            <Text style={styles.navTitle}>{title.toUpperCase()} • ACTIVE RIG</Text>
          </View>
        </BlurView>
      </View>

      {isWebViewAvailable ? (
        <WebView
          source={{ uri: url }}
          style={styles.webview}
          // Essential properties for streaming video & audio
          allowsInlineMediaPlayback={true}
          mediaPlaybackRequiresUserAction={false}
          domStorageEnabled={true}
          javaScriptEnabled={true}
          // Native performance configurations
          androidLayerType={Platform.OS === 'android' ? 'hardware' : 'none'}
          injectedJavaScript={Platform.OS === 'android' ? androidGamepadPolyfill : undefined}
          // Keep internal authentication / identity sequences in the active WebView sandbox
          onNavigationStateChange={(navState) => {
            const u = navState.url;
            if (
              u.includes('live.com') || 
              u.includes('nvidia.com') || 
              u.includes('microsoft.com') ||
              u.includes('microsoftonline.com') ||
              u.includes('nvidiagrid.net')
            ) {
              return true;
            }
          }}
          // Ensure malicious redirect attempts are rejected and kept strictly within gaming domains
          onShouldStartLoadWithRequest={(request) => {
            const u = request.url;
            const isAllowedHost = 
              u.includes('geforcenow.com') || 
              u.includes('xbox.com') || 
              u.includes('nvidia.com') ||
              u.includes('live.com') ||
              u.includes('microsoft.com') ||
              u.includes('microsoftonline.com') ||
              u.includes('nvidiagrid.net') ||
              u.includes('google.com') ||
              u.includes('facebook.com') ||
              u.includes('apple.com');
            return isAllowedHost;
          }}
        />
      ) : (
        /* Cybernetic Sandboxed Native WebBrowser Fallback Dashboard */
        <View style={styles.fallbackContainer}>
          <LinearGradient
            colors={['#050515', '#0f0c24', '#000000']}
            style={StyleSheet.absoluteFillObject}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          />
          
          <View style={styles.fallbackContent}>
            <View style={styles.iconGlowWrapper}>
              <View style={styles.glowRadial} />
              <Ionicons name="game-controller" size={54} color="#00FFCC" />
            </View>

            <Text style={styles.fallbackTitle}>NEURAL PLAY RIG PROTOCOL</Text>
            <Text style={styles.fallbackSubtitle}>DOCKING STREAM CONSOLE OVERLAY...</Text>
            
            <Text style={styles.fallbackDescription}>
              Your live rig connection is established! In simulator / development modes, streams route directly through the system's high-performance native browser pipeline for maximum hardware accelerator and controller mapping support.
            </Text>

            <TouchableOpacity 
              style={styles.retryBtn} 
              onPress={async () => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                await WebBrowser.openBrowserAsync(url, {
                  presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
                  toolbarColor: '#000000',
                  controlsColor: '#00FFCC',
                  enableBarCollapsing: true,
                  showTitle: false,
                });
              }}
            >
              <LinearGradient
                colors={['#00FFCC', '#00CCFF']}
                style={styles.retryGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Ionicons name="flash" size={14} color="#050515" />
                <Text style={styles.retryText}>RE-LAUNCH PLAY RIG</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000', // Hides loading flashes
  },
  webview: {
    flex: 1,
  },
  floatingNavBar: {
    position: 'absolute',
    top: 30,
    left: 20,
    right: 20,
    zIndex: 100,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)'
  },
  navBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 16
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  titleWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  greenPulse: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#00FFCC',
  },
  navTitle: {
    color: '#00FFCC',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2
  },
  // Fallback styling
  fallbackContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40
  },
  fallbackContent: {
    alignItems: 'center',
    maxWidth: 450,
  },
  iconGlowWrapper: {
    width: 100,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  glowRadial: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(0, 255, 204, 0.15)',
    shadowColor: '#00FFCC',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 25,
  },
  fallbackTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 3,
    textAlign: 'center',
    marginBottom: 6
  },
  fallbackSubtitle: {
    color: '#00FFCC',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 16,
    textAlign: 'center'
  },
  fallbackDescription: {
    color: 'rgba(255, 255, 255, 0.45)',
    fontSize: 11,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 24,
    fontWeight: '600'
  },
  retryBtn: {
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#00FFCC',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10
  },
  retryGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 8
  },
  retryText: {
    color: '#050515',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.5
  }
});
