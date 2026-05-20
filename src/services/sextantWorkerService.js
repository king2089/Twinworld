// Sextant V3 Background Node Processing Worker Service
// Listens to public.ai_casts, simulates GPU generation state loops, and streams updates.

import { supabase } from '../utils/supabase';
import { reverbMatcherService } from './reverbMatcherService';

class SextantWorkerService {
  constructor() {
    this.subscription = null;
    this.activeJobs = new Set();
  }

  /**
   * Starts listening for new pending AI video creations in real time.
   */
  startListening() {
    if (this.subscription) return;

    console.log('[Sextant V3 Worker] Initializing real-time listener on public.ai_casts...');

    this.subscription = supabase
      .channel('public:ai_casts:pending')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'ai_casts', filter: 'status=eq.pending' },
        (payload) => {
          if (payload.new && payload.new.id) {
            this.processCast(payload.new.id);
          }
        }
      )
      .subscribe();

    // Check for any missed pending jobs on startup
    this.sweepPendingJobs();
  }

  /**
   * Stops listening to the real-time channel.
   */
  stopListening() {
    if (this.subscription) {
      supabase.removeChannel(this.subscription);
      this.subscription = null;
      console.log('[Sextant V3 Worker] Suspended listener.');
    }
  }

  /**
   * Queries the database for any pending jobs missed during offline intervals.
   */
  async sweepPendingJobs() {
    try {
      const { data, error } = await supabase
        .from('ai_casts')
        .select('id')
        .eq('status', 'pending');

      if (error) throw error;
      if (data) {
        data.forEach(job => this.processCast(job.id));
      }
    } catch (err) {
      console.error('[Sextant V3 Worker] Sweep failed:', err.message);
    }
  }

  /**
   * Runs the simulated GPU synthesis pipeline state machine for a specific cast ID.
   */
  async processCast(castId) {
    if (this.activeJobs.has(castId)) return;
    this.activeJobs.add(castId);

    console.log(`[Sextant V3 Worker] Engaged processing node for job: ${castId}`);

    try {
      // 1. Transition to 'processing'
      await this.updateStatus(castId, 'processing', 15);
      await this.delay(1500);

      // 2. Incremental rendering progress
      await this.updateStatus(castId, 'processing', 35);
      await this.delay(1500);

      // 3. Transition to 'rendering_audio'
      await this.updateStatus(castId, 'rendering_audio', 60);
      
      // Execute high-fidelity Reverb lipsync matching simulation
      const mockVideoUrl = `https://assets.twinworld.ai/renders/stage_spectral_${castId}.mp4`;
      const mockVocalUrl = `https://assets.twinworld.ai/vocals/voice_take_${castId}.mp3`;
      const syncResult = await reverbMatcherService.syncVocalsAndVideo(
        mockVideoUrl,
        mockVocalUrl,
        { width: 12, length: 18, height: 5 },
        'wood'
      );
      
      await this.delay(1000);

      // 4. Frame assembly rendering completion
      await this.updateStatus(castId, 'rendering_audio', 85);
      await this.delay(1000);

      // 5. Finalize completed video upload
      const { error } = await supabase
        .from('ai_casts')
        .update({
          status: 'completed',
          progress_percent: 100,
          video_url: syncResult.masterAssetUrl
        })
        .eq('id', castId);

      if (error) throw error;
      console.log(`[Sextant V3 Worker] Dynamic rendering complete for job: ${castId}`);

    } catch (err) {
      console.error(`[Sextant V3 Worker] Generation failed on job ${castId}:`, err.message);
      await supabase
        .from('ai_casts')
        .update({
          status: 'failed',
          progress_percent: 0,
          error_message: err.message
        })
        .eq('id', castId)
        .catch(console.error);
    } finally {
      this.activeJobs.delete(castId);
    }
  }

  /**
   * Updates job status and progress parameters inside Supabase.
   */
  async updateStatus(castId, status, progress) {
    const { error } = await supabase
      .from('ai_casts')
      .update({ status, progress_percent: progress })
      .eq('id', castId);

    if (error) throw error;
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export const sextantWorkerService = new SextantWorkerService();
