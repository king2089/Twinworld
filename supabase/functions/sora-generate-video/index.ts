import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";
import {
  createAndPollSoraVideo,
  downloadSoraVideoMp4,
  type SoraVideoJob,
} from "../_shared/openaiSora.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const TRAINING_BUCKET = "training_data";
const OUTPUT_BUCKET = "videos";

async function signedTrainingUrl(
  admin: ReturnType<typeof createClient>,
  path: string,
): Promise<string> {
  const { data, error } = await admin.storage.from(TRAINING_BUCKET).createSignedUrl(path, 7200);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || `Could not sign training image: ${path}`);
  }
  return data.signedUrl;
}

async function runSoraJob(
  userId: string,
  opts: {
    selfId?: string;
    prompt?: string;
    model?: string;
    seconds?: string;
    size?: string;
    imageUrl?: string;
  },
) {
  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  let prompt = opts.prompt ||
    "Cinematic portrait of a digital twin, subtle natural motion, soft studio lighting, vertical social video.";
  let referenceImageUrl = opts.imageUrl;

  if (opts.selfId) {
    const { data: row, error } = await admin
      .from("ai_selves")
      .select("training_images, config, name")
      .eq("id", opts.selfId)
      .eq("user_id", userId)
      .maybeSingle();

    if (error || !row) throw new Error("AI self not found.");

    const cfg = (row.config && typeof row.config === "object") ? row.config : {};
    const analysis = cfg.vision_analysis as {
      runway_motion_prompt?: string;
      summary?: string;
    } | undefined;

    if (!opts.prompt) {
      if (analysis?.runway_motion_prompt) {
        prompt = analysis.runway_motion_prompt;
      } else if (analysis?.summary) {
        prompt = `Portrait video of ${row.name}: ${analysis.summary}. Subtle motion, photorealistic.`;
      }
    }

    if (!referenceImageUrl) {
      const paths = Array.isArray(row.training_images) ? row.training_images : [];
      if (paths.length > 0) {
        referenceImageUrl = await signedTrainingUrl(admin, paths[0]);
      }
    }
  }

  const appendSoraLog = async (line: string, patch: Record<string, unknown> = {}) => {
    if (!opts.selfId) return;
    const { data: row } = await admin.from("ai_selves").select("logs, config").eq("id", opts.selfId).maybeSingle();
    const logs = Array.isArray(row?.logs) ? [...row.logs] : [];
    logs.push(`[${new Date().toISOString()}] ${line}`);
    const cfg = (row?.config && typeof row.config === "object") ? row.config : {};
    await admin.from("ai_selves").update({
      logs,
      config: { ...cfg, ...patch },
    }).eq("id", opts.selfId).eq("user_id", userId);
  };

  let videoId = "";

  const onProgress = async (job: SoraVideoJob) => {
    if (job.id) videoId = job.id;
    const status = job.status || "unknown";
    const progress = typeof job.progress === "number" ? job.progress : 0;
    if (opts.selfId && (status === "queued" || status === "in_progress" || progress > 0)) {
      await appendSoraLog(`[SORA] ${status} (${progress}%)`, {
        sora_video_id: videoId,
        sora_status: status,
        sora_progress: progress,
      });
    }
  };

  const video = await createAndPollSoraVideo({
    prompt,
    model: opts.model || "sora-2",
    seconds: opts.seconds || "4",
    size: opts.size || "720x1280",
    referenceImageUrl,
    onProgress,
  });

  videoId = video.id || videoId;
  if (!videoId) throw new Error("Sora did not return a video job id.");

  if ((video.status || "").toLowerCase() !== "completed") {
    throw new Error(`Sora video creation failed. Status: ${video.status || "unknown"}`);
  }

  await appendSoraLog(`[SORA] completed (${video.model || "sora-2"})`, {
    sora_video_id: videoId,
    sora_status: "completed",
    sora_progress: 100,
  });

  const mp4 = await downloadSoraVideoMp4(videoId);

  const storagePath = opts.selfId
    ? `ai_selves/${userId}/${opts.selfId}_sora_${Date.now()}.mp4`
    : `ai_selves/${userId}/sora_${Date.now()}.mp4`;

  const { error: uploadError } = await admin.storage
    .from(OUTPUT_BUCKET)
    .upload(storagePath, mp4, { contentType: "video/mp4", upsert: true });

  if (uploadError) {
    throw new Error(`Could not store Sora MP4: ${uploadError.message}`);
  }

  const { data: pub } = admin.storage.from(OUTPUT_BUCKET).getPublicUrl(storagePath);
  const videoUrl = pub?.publicUrl;

  if (opts.selfId && videoUrl) {
    const { data: row } = await admin.from("ai_selves").select("logs, config").eq("id", opts.selfId).maybeSingle();
    const logs = Array.isArray(row?.logs) ? [...row.logs] : [];
    logs.push(`[${new Date().toISOString()}] [SORA] Preview ready.`);
    const cfg = (row?.config && typeof row.config === "object") ? row.config : {};
    await admin.from("ai_selves").update({
      logs,
      config: {
        ...cfg,
        sora_video_id: videoId,
        sora_preview_url: videoUrl,
        sora_status: "completed",
      },
    }).eq("id", opts.selfId).eq("user_id", userId);
  }

  return { videoId, videoUrl, status: "completed" };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (Deno.env.get("SORA_PREVIEW_ENABLED") !== "true") {
      return new Response(
        JSON.stringify({ skipped: true, reason: "Set SORA_PREVIEW_ENABLED=true to enable Sora previews." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    const { selfId, prompt, model, seconds, size, imageUrl, waitForResult = true } = body;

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

    const jobOpts = { selfId, prompt, model, seconds, size, imageUrl };

    // @ts-ignore EdgeRuntime.waitUntil
    const edgeRuntime = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;

    if (waitForResult && edgeRuntime?.waitUntil) {
      edgeRuntime.waitUntil(runSoraJob(user.id, jobOpts).catch(async (err) => {
        if (!selfId) return;
        const admin = createClient(
          Deno.env.get("SUPABASE_URL") ?? "",
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
        );
        const { data: row } = await admin.from("ai_selves").select("logs, config").eq("id", selfId).maybeSingle();
        const logs = Array.isArray(row?.logs) ? [...row.logs] : [];
        logs.push(`[${new Date().toISOString()}] [SORA] ${err?.message || "failed"}`);
        const cfg = (row?.config && typeof row.config === "object") ? row.config : {};
        await admin.from("ai_selves").update({
          logs,
          config: { ...cfg, sora_status: "failed" },
        }).eq("id", selfId).eq("user_id", user.id);
      }));

      return new Response(
        JSON.stringify({ accepted: true, selfId }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const result = await runSoraJob(user.id, jobOpts);
    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error?.message || "Sora request failed" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
    );
  }
});
