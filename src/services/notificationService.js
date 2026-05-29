import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { supabase } from '../utils/supabase';
import Constants from 'expo-constants';
import i18n from '../i18n';

// Configure how notifications should be handled when the app is running
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

console.log('[Neural Link] Notification Protocol Manifested.');

const notificationService = {
  _normalizeLocale(l) {
    const raw = String(l || '').slice(0, 2).toLowerCase();
    return ['en', 'es', 'fr', 'ja'].includes(raw) ? raw : 'en';
  },

  async _getUserLocale(userId) {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('languages')
        .eq('id', userId)
        .maybeSingle();
      const main = Array.isArray(data?.languages) ? data.languages[0] : null;
      return this._normalizeLocale(main);
    } catch (_) {
      return 'en';
    }
  },

  _tForLocale(locale, key, params = {}) {
    const prev = i18n.locale;
    try {
      i18n.locale = this._normalizeLocale(locale);
      return i18n.t(key, params);
    } catch (_) {
      return i18n.t(key, params);
    } finally {
      i18n.locale = prev;
    }
  },

  async registerForPushNotificationsAsync(userId) {
    let token;

    if (!Device.isDevice) {
      console.warn('[Neural Link] Push notifications require a physical device. Manifesting dummy token for UI parity.');
      return 'SIMULATOR_DUMMY_TOKEN';
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.warn('[Neural Link] Permission denied for push notifications.');
      return null;
    }

    try {
      // Get the token from Expo
      const projectId = Constants?.expoConfig?.extra?.eas?.projectId || Constants?.easConfig?.projectId;
      
      token = (await Notifications.getExpoPushTokenAsync({
        projectId: projectId,
      })).data;
      
      console.log('[Neural Link] Push Token Manifested:', token);

      if (userId && token) {
        await this.saveTokenToProfile(userId, token);
      }
    } catch (error) {
      // Handle the "aps-environment" entitlement error gracefully for development
      if (error.message?.includes('aps-environment') || error.message?.includes('entitlement')) {
        console.warn('[Neural Link] Entitlement Audit Failed: Missing "aps-environment". Falling back to latent token.');
        token = 'LATENT_ENTITLEMENT_TOKEN';
      } else {
        console.error('[Neural Link] Push Token Manifestation Failed:', error);
      }
    }

    // Android-specific channel configuration
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF3399',
      });
    }

    return token;
  },

  async saveTokenToProfile(userId, token) {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ 
          push_token: token,
          notifications_enabled: true,
          updated_at: new Date()
        })
        .eq('id', userId);

      if (error) throw error;
      console.log('[Neural Link] Registry Updated: Push Token Synced.');
    } catch (error) {
      console.error('[Neural Link] Registry Sync Failed:', error);
    }
  },

  async scheduleNeuralNotification(title, body, seconds = 5, data = {}) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data,
          sound: true,
          color: '#FF3399',
        },
        trigger: { 
          type: 'timeInterval',
          seconds: seconds,
          repeats: false
        },
      });
    } catch (error) {
      console.error('[Neural Link] Scheduling Failed:', error);
    }
  },

  // Establishes the interaction handshake for incoming frequencies
  setupListeners(onNotificationReceived, onNotificationResponse) {
    // Listener for when a notification is received while the app is in the foreground
    const notificationListener = Notifications.addNotificationReceivedListener(notification => {
      console.log('[Neural Link] Foreground Frequency Received:', notification);
      if (onNotificationReceived) onNotificationReceived(notification);
    });

    // Listener for when a user interacts with a notification (tap)
    const responseListener = Notifications.addNotificationResponseReceivedListener(response => {
      console.log('[Neural Link] Interaction Detected:', response);
      if (onNotificationResponse) onNotificationResponse(response);
    });

    return () => {
      notificationListener.remove();
      responseListener.remove();
    };
  },

  // Calibrates the app icon badge count
  async clearBadgeCount() {
    if (Platform.OS !== 'web') {
      await Notifications.setBadgeCountAsync(0);
      console.log('[Neural Link] Badge Count Calibrated (0).');
    }
  },

  // Feature 1: Trigger remote push notification for calls/messages
  async sendPushNotification(receiverId, title, body, data = {}, actorId = null, options = {}) {
    const { skipExpoPush = false } = options;
    try {
      // If caller passes i18n descriptors, localize to receiver language.
      const receiverLocale = await this._getUserLocale(receiverId);
      const resolvedTitle =
        title && typeof title === 'object' && title.key
          ? this._tForLocale(receiverLocale, title.key, title.params || {})
          : title;
      const resolvedBody =
        body && typeof body === 'object' && body.key
          ? this._tForLocale(receiverLocale, body.key, body.params || {})
          : body;

      console.log(`[Neural Link] Sending Push Notification to ${receiverId}: ${resolvedTitle}`);
      
      // Neural Identity Safeguard: Resolve actorId from session if null
      let finalActorId = actorId;
      if (!finalActorId) {
        const { data: { session } } = await supabase.auth.getSession();
        finalActorId = session?.user?.id;
      }

      const { error } = await supabase.from('notifications').insert({
        user_id: receiverId,
        actor_id: finalActorId,
        sender_id: finalActorId,
        type: data.type || 'message',
        message: `${resolvedTitle}: ${resolvedBody}`,
        metadata: data,
        video_id: data.video_id || null,
        is_read: false
      });

      if (error) throw error;

      // 🚀 Send Actual Off-App Expo Push Notification
      const { data: profile } = await supabase
        .from('profiles')
        .select('push_token, notifications_enabled')
        .eq('id', receiverId)
        .single();

      const { data: { session } } = await supabase.auth.getSession();
      const isSelfNotify = session?.user?.id && receiverId === session.user.id;

      if (
        !skipExpoPush &&
        !isSelfNotify &&
        profile?.push_token &&
        profile.notifications_enabled !== false
      ) {
        // Expo Push API Payload
        const message = {
          to: profile.push_token,
          sound: 'default',
          title: resolvedTitle,
          body: resolvedBody,
          data: data,
        };

        await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Accept-encoding': 'gzip, deflate',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(message),
        });
        console.log(`[Neural Link] Expo Push Transmitted to ${profile.push_token}`);
      }
    } catch (error) {
      console.error('[Neural Link] Push Transmission Failed:', error);
      throw error;
    }
  },

  // ─── STAGE & AI FREQUENCIES ───

  async sendAiCastReadyNotification(userId, castId) {
    return this.sendPushNotification(
      userId,
      'AI Manifestation Complete',
      'Your AI Cast is ready for witness. Enter Stage to view.',
      { type: 'AI_CAST_READY', castId: castId }
    );
  },

  async sendAiTrainingReadyNotification(userId, selfId) {
    return this.sendPushNotification(
      userId,
      'Neural Identity Synthesized',
      'Your Digital Twin is now ready for the Stage.',
      { type: 'AI_SELF_READY', selfId: selfId }
    );
  },

  async sendFriendCastNotification(receiverId, senderUsername, castId) {
    return this.sendPushNotification(
      receiverId,
      'Collaborative Manifestation',
      `@${senderUsername} has cast you in a new AI video!`,
      { type: 'FRIEND_CAST', castId: castId }
    );
  },

  // Feature: Dimensional Frequency Toggle (On/Off)
  async toggleNotificationFrequency(userId, enabled) {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ notifications_enabled: enabled })
        .eq('id', userId);
      
      if (error) throw error;
      console.log(`[Neural Link] Frequency Manifestation: ${enabled ? 'ACTIVE' : 'DORMANT'}`);
    } catch (error) {
      console.error('[Neural Link] Frequency Toggle Failed:', error);
    }
  }
};

export { notificationService };
