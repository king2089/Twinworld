import { twinAIService } from './twinAIService';
import { voiceService } from './voiceService';

class NeuralAudioService {
  /**
   * GENERATE PODCAST SEGMENT
   * Generates a dynamic script via the twinAIService based on custom personality modifiers,
   * compiles the script into an uncompressed voice audio stream via ElevenLabs/Speech,
   * and plays the resulting broadcast segment.
   */
  async generatePodcastSegment(topic, name, voiceProfile, hypeRate, chillRate) {
    console.log(`[NeuralAudio] Compiling synthetic podcast for ${name} on: "${topic}"`);
    
    // 1. Ask twinAIService to write a customized monologue script matching our Hype/Chill calibrations
    const prompt = `Write a short, highly-engaging spoken podcast segment (exactly 2 or 3 sentences max) about the topic "${topic}". 
    Do NOT write intro/outro credits. Write ONLY the exact verbal words spoken by "${name}".`;
    
    const messages = [{ role: 'user', content: prompt }];
    
    try {
      const script = await twinAIService.getChatCompletion(
        messages,
        'default',
        {
          customAiSelf: {
            name,
            voice_profile: voiceProfile,
            hype_rate: hypeRate,
            chill_rate: chillRate,
            brainwave_sync: 100
          }
        }
      );

      console.log(`[NeuralAudio] Compiled Podcast Script: "${script}"`);

      // 2. Synthesize and play voice broadcast
      const player = await voiceService.speak(script);

      return {
        script,
        player
      };
    } catch (err) {
      console.error('[NeuralAudio] Synthetic podcast generation failed:', err);
      throw err;
    }
  }
}

export const neuralAudioService = new NeuralAudioService();
