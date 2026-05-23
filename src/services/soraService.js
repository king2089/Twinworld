import { supabase } from '../utils/supabase';

/**
 * OpenAI Sora 2 video jobs via sora-generate-video (server-side OPENAI_API_KEY).
 */
export const soraService = {
  generatePreview: async ({
    selfId,
    prompt,
    model = 'sora-2',
    seconds = '4',
    size = '720x1280',
    imageUrl,
    waitForResult = true,
  } = {}) => {
    const { data, error } = await supabase.functions.invoke('sora-generate-video', {
      body: { selfId, prompt, model, seconds, size, imageUrl, waitForResult },
    });

    if (error) throw new Error(error.message || 'Sora gateway unreachable.');
    if (data?.error) throw new Error(data.error);
    return data;
  },
};
