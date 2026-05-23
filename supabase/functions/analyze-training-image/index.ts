import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";
import { callOpenAIResponses, extractResponsesOutputText } from "../_shared/openaiResponses.ts";
import type { ChatMessage } from "../_shared/openaiTypes.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const TRAINING_BUCKET = "training_data";

const ANALYSIS_PROMPT =
  "Analyze this portrait for AI twin training. Reply as JSON only with keys: " +
  "summary (1 sentence), apparent_age_range, hair, skin_tone, distinctive_features (array), " +
  "runway_motion_prompt (short cinematic motion prompt), heygen_style_hint (short likeness note).";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const openaiApiKey = Deno.env.get("OPENAI_API_KEY") ?? Deno.env.get("OPENAI");
    if (!openaiApiKey) {
      throw new Error("OPENAI_API_KEY is not configured.");
    }

    const { imageUrl, imageBase64, mediaType = "image/jpeg", storagePath, selfId, prompt } =
      await req.json();

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let resolvedImageUrl = imageUrl as string | undefined;

    if (!resolvedImageUrl && imageBase64) {
      resolvedImageUrl = `data:${mediaType};base64,${imageBase64}`;
    }

    if (!resolvedImageUrl && (storagePath || selfId)) {
      const admin = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      );

      let path = storagePath as string | undefined;
      if (!path && selfId) {
        const { data: row } = await admin
          .from("ai_selves")
          .select("training_images")
          .eq("id", selfId)
          .eq("user_id", user.id)
          .maybeSingle();
        path = Array.isArray(row?.training_images) ? row.training_images[0] : undefined;
      }

      if (!path) throw new Error("No training image path found.");
      const { data, error } = await admin.storage.from(TRAINING_BUCKET).createSignedUrl(path, 3600);
      if (error || !data?.signedUrl) throw new Error(error?.message || "Could not sign training image.");
      resolvedImageUrl = data.signedUrl;
    }

    if (!resolvedImageUrl) {
      throw new Error("imageUrl, imageBase64, storagePath, or selfId is required.");
    }

    const messages: ChatMessage[] = [{
      role: "user",
      content: [
        { type: "input_text", text: prompt || ANALYSIS_PROMPT },
        { type: "input_image", image_url: resolvedImageUrl },
      ],
    }];

    const result = await callOpenAIResponses("gpt-4.1-mini", messages, openaiApiKey);
    if (!result.ok) {
      const err = result.data as { error?: { message?: string } };
      throw new Error(err?.error?.message || result.bodyText || "Vision analysis failed.");
    }

    const rawText = extractResponsesOutputText(result.data);
    let analysis: Record<string, unknown> = { raw: rawText };
    try {
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) analysis = JSON.parse(jsonMatch[0]);
    } catch {
      analysis.summary = rawText;
    }

    if (selfId) {
      const admin = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      );
      const { data: row } = await admin
        .from("ai_selves")
        .select("config")
        .eq("id", selfId)
        .eq("user_id", user.id)
        .maybeSingle();
      const cfg = (row?.config && typeof row.config === "object") ? row.config : {};
      await admin.from("ai_selves").update({
        config: { ...cfg, vision_analysis: analysis },
      }).eq("id", selfId).eq("user_id", user.id);
    }

    return new Response(
      JSON.stringify({ analysis, text: rawText }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error?.message || "Analysis failed" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
    );
  }
});
