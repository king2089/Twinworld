import { Platform } from 'react-native';

let setAudioModeAsync;
try {
  ({ setAudioModeAsync } = require('expo-audio'));
} catch (_) {
  setAudioModeAsync = null;
}

/** Route mic + speaker through Agora during peer calls (iOS/Android). */
export async function configureCallAudioSession() {
  if (!setAudioModeAsync) return;
  try {
    await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
      interruptionModeAndroid: 'doNotMix',
    });
  } catch (e) {
    console.warn('[CallAudio] Session configuration failed:', e?.message);
  }
}

export async function restoreDefaultAudioSession() {
  if (!setAudioModeAsync || Platform.OS === 'web') return;
  try {
    await setAudioModeAsync({
      allowsRecording: false,
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
      interruptionModeAndroid: 'duckOthers',
    });
  } catch (_) {}
}
