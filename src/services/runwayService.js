import { supabase } from '../utils/supabase';

/**
 * Image-to-video via Runway (server-side RUNWAY_API_KEY).
 */
export const runwayService = {
  generateMotionPreview: async ({
    selfId,
    imageUrl,
    promptText,
    waitForResult = true,
  } = {}) => {
    const { data, error } = await supabase.functions.invoke('runway-generate', {
      body: {
        selfId,
        imageUrl,
        promptText,
        waitForResult,
      },
    });

    if (error) {
      throw new Error(error.message || 'Runway gateway unreachable.');
    }
    if (data?.error) {
      throw new Error(data.error);
    }
    return data;
  },
};
