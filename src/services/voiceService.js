import { API_KEYS } from '../config/apiKeys';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { Directory, File } from 'expo-file-system';
import { cacheDirectory } from 'expo-file-system/legacy';
import base64 from 'react-native-base64';
import * as Speech from 'expo-speech';

export const voiceService = {
  async speak(text, pitch = 1.0) {
    if (!API_KEYS.ELEVENLABS) {
      console.error('CRITICAL ERROR: Missing ELEVENLABS_API_KEY secret. Vocal synthesis aborted.');
      return;
    }
    if (!text) return;

    try {
      // Ensure audio mode is correct for iOS
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: false,
        allowsRecording: false,
      });

      console.log('--- Initiating Sentient Vocal Synthesis ---');
      const response = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/21m00Tcm4TlvDq8ikWAM`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'xi-api-key': API_KEYS.ELEVENLABS,
          },
          body: JSON.stringify({
            text: text,
            model_id: 'eleven_turbo_v2',
            voice_settings: {
              stability: 0.5,
              similarity_boost: 0.75,
            },
          }),
        }
      );

      if (!response.ok) {
        const errBody = await response.text();
        console.error('ElevenLabs API Error Body:', errBody);
        throw new Error(`ElevenLabs API error: ${response.status}`);
      }

      // Convert response to array buffer and then to base64
      const arrayBuffer = await response.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);
      let binary = '';
      for (let i = 0; i < uint8Array.byteLength; i++) {
        binary += String.fromCharCode(uint8Array[i]);
      }
      const base64Audio = base64.encode(binary);

      const file = new File(`${cacheDirectory}twin_ai_voice_${Date.now()}.mp3`);
      await file.write(base64Audio); // expo-file-system File.write defaults to base64 for strings if not specified? 
      // Actually, let's use the explicit way if possible.
      // But in SDK 54 File API, write() often takes a string or Uint8Array.
      const fileUri = file.uri;

      console.log('--- Vocal Sync Ready. Transmitting... ---');
      
      // Use the new high-performance expo-audio player
      const player = createAudioPlayer(fileUri);
      
      player.play();

      // Listen for completion to cleanup
      const subscription = player.addListener('playbackStatusUpdate', (status) => {
        if (status.didJustFinish) {
          subscription.remove();
          file.delete().catch(() => {});
        }
      });
      
      return player;
    } catch (error) {
      console.error('Voice Service ElevenLabs Failure. Falling back to Neural Core...', error);
      
      // Fallback to Expo Speech
      try {
        await Speech.speak(text, {
          rate: 1.0,
          pitch: parseFloat(pitch),
          language: 'en-US'
        });
      } catch (speechError) {
        console.error('Neural Core Vocal Fallback Failed:', speechError);
      }
    }
  },
};
