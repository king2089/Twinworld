import { supabase } from '../utils/supabase';
import { uriToDataUrl } from '../utils/mediaDataUrl';

export const openaiVisionService = {
  /**
   * OpenAI Responses API vision (gpt-4.1-mini) — server-side OPENAI_API_KEY.
   */
  analyzeTrainingImage: async ({
    imageUrl,
    imageUri,
    storagePath,
    selfId,
    prompt,
    mediaType = 'image/jpeg',
  } = {}) => {
    const body = { imageUrl, storagePath, selfId, prompt, mediaType };

    if (imageUri && !imageUrl) {
      const dataUrl = await uriToDataUrl(imageUri);
      const base64Part = dataUrl.split(',')[1];
      if (base64Part) body.imageBase64 = base64Part;
      const mimeMatch = dataUrl.match(/^data:([^;]+);/);
      if (mimeMatch) body.mediaType = mimeMatch[1];
    }

    const { data, error } = await supabase.functions.invoke('analyze-training-image', { body });
    if (error) throw new Error(error.message || 'Vision analysis failed.');
    if (data?.error) throw new Error(data.error);
    return data;
  },
};
