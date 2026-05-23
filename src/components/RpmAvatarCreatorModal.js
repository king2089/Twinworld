import React, { useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import {
  buildAvatarCreatorUrl,
  buildSubscribeMessage,
  parseRpmWebViewMessage,
} from '../services/readyPlayerMeService';
import { RPM_SUBDOMAIN } from '../config/rpmConfig';

/**
 * Embeds Ready Player Me avatar creator (frameApi) in a WebView.
 * Same integration model as rpm-react-avatar-creator, adapted for React Native.
 */
export default function RpmAvatarCreatorModal({ visible, onClose, onAvatarExported }) {
  const webViewRef = useRef(null);
  const creatorUrl = buildAvatarCreatorUrl(RPM_SUBDOMAIN, {
    clearCache: true,
    bodyType: 'fullbody',
  });

  const handleLoad = useCallback(() => {
    webViewRef.current?.postMessage(buildSubscribeMessage());
  }, []);

  const handleMessage = useCallback(
    (event) => {
      const parsed = parseRpmWebViewMessage(event.nativeEvent.data);
      if (!parsed) return;

      if (parsed.eventName === 'v1.avatar.exported') {
        const payload = parsed.data || {};
        onAvatarExported?.({
          url: payload.url,
          avatarId: payload.avatarId,
          userId: payload.userId,
        });
        onClose?.();
      }
    },
    [onAvatarExported, onClose]
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={styles.root}>
        <SafeAreaView style={styles.safe} edges={['top']}>
          <View style={styles.header}>
            <Text style={styles.title}>Ready Player Me</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={12}>
              <Ionicons name="close" size={26} color="#fff" />
            </TouchableOpacity>
          </View>
        </SafeAreaView>

        <WebView
          ref={webViewRef}
          source={{ uri: creatorUrl }}
          style={styles.webview}
          onLoad={handleLoad}
          onMessage={handleMessage}
          javaScriptEnabled
          domStorageEnabled
          startInLoadingState
          renderLoading={() => (
            <View style={styles.loading}>
              <ActivityIndicator size="large" color="#00FFCC" />
              <Text style={styles.loadingText}>Loading avatar studio…</Text>
            </View>
          )}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#030206',
  },
  safe: {
    backgroundColor: '#030206',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  title: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 1,
  },
  closeBtn: {
    padding: 4,
  },
  webview: {
    flex: 1,
    backgroundColor: '#030206',
  },
  loading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#030206',
  },
  loadingText: {
    color: 'rgba(255,255,255,0.5)',
    marginTop: 12,
    fontSize: 13,
  },
});
