import { NativeModules, Platform } from 'react-native';

const { UploadActivityModule } = NativeModules;

/**
 * iOS Live Activity / Dynamic Island Upload Indicator
 *
 * Wraps the native UploadActivityModule to start, update, and end
 * a Live Activity for video/story uploads. Falls back gracefully
 * on Android and older iOS versions.
 */
const LiveUploadActivity = {
  /**
   * Start a new Live Activity for an upload.
   * @param {string} uploadId - Unique identifier for this upload session.
   * @param {string} fileName - Display name shown in the Dynamic Island.
   */
  start(uploadId, fileName) {
    if (Platform.OS === 'ios' && UploadActivityModule?.startActivity) {
      UploadActivityModule.startActivity(uploadId, fileName);
    }
  },

  /**
   * Update the progress of the current Live Activity.
   * @param {number} progress - Value between 0 and 1 (e.g. 0.45 = 45%).
   * @param {string} status - Status text shown in the Dynamic Island.
   */
  update(progress, status) {
    if (Platform.OS === 'ios' && UploadActivityModule?.updateActivity) {
      UploadActivityModule.updateActivity(progress, status);
    }
  },

  /**
   * End the current Live Activity with a final status message.
   * The activity will auto-dismiss from the Dynamic Island after 4 seconds.
   * @param {string} status - Final status text (e.g. "Manifested! 🍀").
   */
  end(status) {
    if (Platform.OS === 'ios' && UploadActivityModule?.endActivity) {
      UploadActivityModule.endActivity(status);
    }
  },

  /**
   * Start a native background URLSession upload.
   * Returns a promise resolving to { status: 200 } on success.
   */
  startBackgroundUpload(uploadUrl, fileUri, token, contentType) {
    if (Platform.OS === 'ios' && UploadActivityModule?.startBackgroundUpload) {
      return UploadActivityModule.startBackgroundUpload(uploadUrl, fileUri, token, contentType);
    }
    return Promise.reject(new Error("Native background upload not available"));
  },
};

export default LiveUploadActivity;
