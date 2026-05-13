import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { supabase } from '../utils/supabase';
import Constants from 'expo-constants';

// Configure how notifications should be handled when the app is running
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

console.log('[Neural Link] Notification Protocol Manifested.');

const notificationService = {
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
        trigger: { seconds },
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

  // Feature 1: Trigger remote push notification for calls
  async sendPushNotification(receiverId, title, body, data = {}, actorId = null) {
    try {
      console.log(`[Neural Link] Sending Push Notification to ${receiverId}: ${title}`);
      
      // Map actorId to both actor_id and sender_id for RLS parity
      const { error } = await supabase.from('notifications').insert({
        user_id: receiverId,
        actor_id: actorId,
        sender_id: actorId, // Added for RLS parity
        type: data.type || 'message',
        message: `${title}: ${body}`,
        metadata: data,
        is_read: false
      });

      if (error) throw error;
    } catch (error) {
      console.error('[Neural Link] Push Transmission Failed:', error);
      throw error; // Rethrow so caller can handle UI feedback
    }
  }
};

export { notificationService };
