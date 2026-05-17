import { notificationService } from '../src/services/notificationService';

/**
 * Neural Notification Test Manifest
 * 
 * Initiates a high-fidelity test frequency to verify the 
 * notification protocol manifestation.
 */
const initiateTestFrequency = async () => {
  console.log('[Neural Link] Initiating Notification Test Frequency...');
  
  try {
    await notificationService.scheduleNeuralNotification(
      'Neural Handshake [TEST]',
      'Twin World 2.0 [v1.1] notification protocol is ACTIVE.',
      3, // Manifest in 3 seconds
      { type: 'TEST_SYNC' }
    );
    console.log('[Neural Link] Test Frequency Scheduled (3s). Witness your device.');
  } catch (error) {
    console.error('[Neural Link] Test Manifestation Failed:', error.message);
  }
};

initiateTestFrequency();
