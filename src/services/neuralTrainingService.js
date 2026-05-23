import { formatSmartTime } from '../utils/timeFormatter';
import { supabase } from '../utils/supabase';
import { runwayService } from './runwayService';
import { openaiVisionService } from './openaiVisionService';
import { soraService } from './soraService';

const TRAIN_AVATAR_FUNCTION = 'train-ai-self-avatar';

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('TRAINING_CANCELLED'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener?.('abort', () => {
      clearTimeout(timer);
      reject(new Error('TRAINING_CANCELLED'));
    }, { once: true });
  });

/**
 * Maps a ready ai_selves row into twinAIService customAiSelf context.
 */
export function buildCustomAiSelfFromRow(self) {
  if (!self) return null;
  const cfg = self.config || {};
  const heygenLookId = cfg.heygen_look_id || cfg.avatar_id || self.model_id;
  return {
    name: self.name,
    voice_profile: cfg.voice_profile || self.voice_profile || 'Warm Ethereal',
    hype_rate: cfg.hype_rate ?? self.hype_rate ?? 50,
    chill_rate: cfg.chill_rate ?? self.chill_rate ?? 50,
    brainwave_sync: cfg.brainwave_sync ?? self.brainwave_sync ?? 80,
    trigger_word: self.trigger_word,
    avatar_id: heygenLookId || self.avatar_id,
    heygen_look_id: heygenLookId,
    rpm_avatar_id: cfg.rpm_avatar_id,
    rpm_avatar_url: cfg.rpm_avatar_url,
  };
}

class NeuralTrainingService {
  constructor() {
    /** @type {Map<string, AbortController>} */
    this.activeJobs = new Map();
  }

  isTrainingActive(selfId) {
    return this.activeJobs.has(selfId);
  }

  cancelTraining(selfId) {
    const controller = this.activeJobs.get(selfId);
    if (controller) {
      controller.abort();
      this.activeJobs.delete(selfId);
    }
  }

  async _invokeHeyGenTraining(selfId) {
    const { data, error } = await supabase.functions.invoke(TRAIN_AVATAR_FUNCTION, {
      body: { selfId },
    });
    if (error) {
      throw new Error(error.message || 'HeyGen training gateway unreachable.');
    }
    if (data?.error) {
      throw new Error(data.error);
    }
    return data;
  }

  /**
   * Creates an ai_selves row and starts HeyGen photo-avatar training (server-side).
   */
  async createAndTrainIdentity(
    userId,
    { name, triggerWord, avatarUrl = null, trainingImages = [], rpmAvatar = null },
    onUpdate,
  ) {
    if (!userId) throw new Error('Authentication required to manifest a neural identity.');
    const trimmedName = (name || '').trim();
    const trimmedTrigger = (triggerWord || '').trim();
    if (!trimmedName || !trimmedTrigger) {
      throw new Error('Name and trigger word are required.');
    }

    const hasPhotos = Array.isArray(trainingImages) && trainingImages.length > 0;
    const initialLogs = hasPhotos
      ? [`[${formatSmartTime()}] [HEYGEN] Queued photo-avatar likeness training.`]
      : [`[${formatSmartTime()}] [SYSTEM] No training photos — running lightweight neural bootstrap.`];

    const { data: row, error } = await supabase
      .from('ai_selves')
      .insert({
        user_id: userId,
        name: trimmedName,
        trigger_word: trimmedTrigger,
        avatar_url: avatarUrl,
        training_images: trainingImages,
        status: 'training',
        training_progress: 10,
        logs: initialLogs,
        training_started_at: new Date().toISOString(),
        config: {
          voice_profile: 'Warm Ethereal',
          hype_rate: 50,
          chill_rate: 50,
          brainwave_sync: 80,
          heygen_status: hasPhotos ? 'queued' : 'skipped',
          ...(rpmAvatar?.avatarId
            ? {
                rpm_avatar_id: rpmAvatar.avatarId,
                rpm_avatar_url: rpmAvatar.url,
              }
            : {}),
        },
      })
      .select('*')
      .single();

    if (error) throw new Error(error.message || 'Failed to manifest AI self.');

    if (hasPhotos) {
      try {
        openaiVisionService.analyzeTrainingImage({ selfId: row.id }).catch((visionErr) => {
          console.warn('[NeuralTrainingService] Vision analysis:', visionErr?.message);
        });
        await this._invokeHeyGenTraining(row.id);
        runwayService.generateMotionPreview({ selfId: row.id }).catch((runwayErr) => {
          console.warn('[NeuralTrainingService] Runway preview:', runwayErr?.message);
        });
        soraService.generatePreview({ selfId: row.id }).catch((soraErr) => {
          if (soraErr?.message && !String(soraErr.message).includes('skipped')) {
            console.warn('[NeuralTrainingService] Sora preview:', soraErr?.message);
          }
        });
        onUpdate?.({ progress: 15, logs: initialLogs, status: 'training' });
      } catch (err) {
        console.error('[NeuralTrainingService] HeyGen invoke failed:', err?.message);
        await this._patchSelf(row.id, userId, {
          status: 'failed',
          training_error: err?.message || 'HeyGen training failed to start.',
        }).catch(() => {});
        throw err;
      }
    } else {
      this.initiateSimulatedTraining(row.id, trimmedName, userId, onUpdate).catch((simErr) => {
        if (simErr?.message !== 'TRAINING_CANCELLED') {
          console.error('[NeuralTrainingService] Simulated training failed:', simErr?.message);
        }
      });
    }

    return row;
  }

  async retryHeyGenTraining(selfId, userId, onUpdate) {
    if (!selfId || !userId) return;
    await this._patchSelf(selfId, userId, {
      status: 'training',
      training_progress: 10,
      training_error: null,
      training_started_at: new Date().toISOString(),
    });
    await this._invokeHeyGenTraining(selfId);
    onUpdate?.({ progress: 15, status: 'training' });
  }

  async _patchSelf(selfId, userId, patch) {
    const { data, error } = await supabase
      .from('ai_selves')
      .update(patch)
      .eq('id', selfId)
      .eq('user_id', userId)
      .select('id')
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      throw new Error('Training update rejected — verify ai_selves UPDATE policy is applied.');
    }
  }

  /**
   * Lightweight bootstrap when no reference photos were uploaded.
   */
  async initiateSimulatedTraining(selfId, name, userId, onUpdate) {
    if (!selfId || !userId) return;

    this.cancelTraining(selfId);
    const controller = new AbortController();
    this.activeJobs.set(selfId, controller);
    const { signal } = controller;

    const logs = [];
    let progress = 10;

    const pushLog = async (logText) => {
      if (signal.aborted) return;
      logs.push(`[${formatSmartTime()}] ${logText}`);
      onUpdate?.({ progress, logs, status: 'training' });

      await this._patchSelf(selfId, userId, {
        training_progress: progress,
        logs,
        status: 'training',
        training_error: null,
      });
    };

    try {
      await pushLog('[NEURAL] Bootstrapping chat persona without photo likeness...');
      await sleep(900, signal);
      progress = 55;
      await pushLog('[NEURAL] Voice and trigger-word alignment complete.');
      await sleep(900, signal);
      progress = 100;

      await this._patchSelf(selfId, userId, {
        status: 'ready',
        training_progress: 100,
        model_weights_url: `twinworld://persona/${selfId}`,
        logs: [...logs, `[${formatSmartTime()}] [SYSTEM] AI Twin "${name}" is ONLINE (chat-only).`],
        training_error: null,
        training_completed_at: new Date().toISOString(),
      });

      onUpdate?.({ progress: 100, logs, status: 'ready' });
    } catch (err) {
      if (err?.message === 'TRAINING_CANCELLED') return;
      const message = err?.message || 'Unknown training failure';
      logs.push(`[${formatSmartTime()}] [ERROR] ${message}`);
      await this._patchSelf(selfId, userId, {
        status: 'failed',
        training_progress: progress,
        training_error: message,
        logs,
      }).catch(() => {});
      onUpdate?.({ progress, logs, status: 'failed', error: message });
    } finally {
      this.activeJobs.delete(selfId);
    }
  }

  /** @deprecated Use HeyGen edge training; kept for cancel flow compatibility */
  async initiateIdentityTraining(selfId, name, userId, onUpdate) {
    const { data: row } = await supabase
      .from('ai_selves')
      .select('training_images, config')
      .eq('id', selfId)
      .eq('user_id', userId)
      .maybeSingle();

    const paths = Array.isArray(row?.training_images) ? row.training_images : [];
    if (paths.length > 0) {
      return this.retryHeyGenTraining(selfId, userId, onUpdate);
    }
    return this.initiateSimulatedTraining(selfId, name, userId, onUpdate);
  }

  /**
   * Resumes training for rows stuck in `training` (e.g. after app restart).
   */
  async resumeStaleTraining(self, onUpdate) {
    if (!self?.id || self.status !== 'training' || this.isTrainingActive(self.id)) return;

    const paths = Array.isArray(self.training_images) ? self.training_images : [];
    const cfg = self.config || {};
    const heygenStatus = cfg.heygen_status;

    if (paths.length > 0) {
      if (heygenStatus === 'completed' || heygenStatus === 'processing' || cfg.heygen_group_id) {
        return;
      }
      try {
        await this.retryHeyGenTraining(self.id, self.user_id, onUpdate);
      } catch (err) {
        console.warn('[NeuralTrainingService] HeyGen resume failed:', err?.message);
      }
      return;
    }

    const progress = self.training_progress || 0;
    const logCount = Array.isArray(self.logs) ? self.logs.length : 0;
    if (progress >= 25 && logCount >= 3) return;
    await this.initiateSimulatedTraining(self.id, self.name, self.user_id, onUpdate);
  }
}

export const neuralTrainingService = new NeuralTrainingService();
