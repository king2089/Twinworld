import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";
import {
  createImageToVideo,
  extractTaskOutputUrl,
  pollRunwayTask,
} from "../_shared/runway.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const TRAINING_BUCKET = "training_data";

async function signedUrl(
  admin: ReturnType<typeof createClient>,
  path: string,
): Promise<string> {
  const { data, error } = await admin.storage.from(TRAINING_BUCKET).createSignedUrl(path, 7200);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || `Could not sign image: ${path}`);
  }
  return data.signedUrl;
}

async function runGeneration(
  userId: string,
  opts: {
    selfId?: string;
    imageUrl?: string;
    promptText?: string;
    model?: string;
    ratio?: string;
    duration?: number;
  },
) {
  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  let promptImage = opts.imageUrl;

  if (!promptImage && opts.selfId) {
    const { data: row, error } = await admin
      .from("ai_selves")
      .select("training_images, config")
      .eq("id", opts.selfId)
      .eq("user_id", userId)
      .maybeSingle();

    if (error || !row) throw new Error("AI self not found.");
    const paths = Array.isArray(row.training_images) ? row.training_images : [];
    if (paths.length === 0) {
      throw new Error("Upload a training photo before Runway generation.");
    }
    promptImage = await signedUrl(admin, paths[0]);
  }

  if (!promptImage) {
    throw new Error("imageUrl or selfId with training photos is required.");
  }

  let promptText = opts.promptText;
  if (!promptText && opts.selfId) {
    const { data: row } = await admin
      .from("ai_selves")
      .select("config")
      .eq("id", opts.selfId)
      .eq("user_id", userId)
      .maybeSingle();
    const analysis = (row?.config as { vision_analysis?: { runway_motion_prompt?: string } })?.vision_analysis;
    if (analysis?.runway_motion_prompt) {
      promptText = analysis.runway_motion_prompt;
    }
  }

  const started = await createImageToVideo({
    promptImage,
    promptText,
    model: opts.model,
    ratio: opts.ratio,
    duration: opts.duration,
  });

  const taskId = started.id;
  if (!taskId) throw new Error("Runway did not return a task id.");

  const completed = await pollRunwayTask(taskId);
  const videoUrl = extractTaskOutputUrl(completed);

  if (opts.selfId && videoUrl) {
    const { data: row } = await admin
      .from("ai_selves")
      .select("config, logs")
      .eq("id", opts.selfId)
      .eq("user_id", userId)
      .maybeSingle();

    const cfg = (row?.config && typeof row.config === "object") ? row.config : {};
    const logs = Array.isArray(row?.logs) ? [...row.logs] : [];
    logs.push(`[${new Date().toISOString()}] [RUNWAY] Motion preview ready.`);

    await admin.from("ai_selves").update({
      config: { ...cfg, runway_preview_url: videoUrl, runway_task_id: taskId },
      logs,
    }).eq("id", opts.selfId).eq("user_id", userId);
  }

  return { taskId, status: completed.status, videoUrl };
}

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

    const body = await req.json();
    const {
      selfId,
      imageUrl,
      promptText,
      model,
      ratio,
      duration,
      waitForResult = true,
    } = body || {};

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

    const genOpts = { selfId, imageUrl, promptText, model, ratio, duration };

    if (!waitForResult) {
      const started = await createImageToVideo({
        promptImage: imageUrl || "",
        promptText,
        model,
        ratio,
        duration,
      });
      if (!started.id) throw new Error("Runway did not return a task id.");
      return new Response(
        JSON.stringify({ taskId: started.id, status: started.status || "PENDING" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // @ts-ignore EdgeRuntime.waitUntil for long polls
    const edgeRuntime = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;
    const job = runGeneration(user.id, genOpts);

    if (edgeRuntime?.waitUntil) {
      edgeRuntime.waitUntil(job.catch(async (err) => {
        if (!selfId) return;
        const admin = createClient(
          Deno.env.get("SUPABASE_URL") ?? "",
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
        );
        const { data: row } = await admin.from("ai_selves").select("logs, config").eq("id", selfId).maybeSingle();
        const logs = Array.isArray(row?.logs) ? [...row.logs] : [];
        logs.push(`[${new Date().toISOString()}] [RUNWAY] ${err?.message || "failed"}`);
        const cfg = (row?.config && typeof row.config === "object") ? row.config : {};
        await admin.from("ai_selves").update({
          logs,
          config: { ...cfg, runway_status: "failed" },
        }).eq("id", selfId).eq("user_id", user.id);
      }));
      return new Response(
        JSON.stringify({ accepted: true, selfId }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const result = await job;
    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error?.message || "Runway request failed" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
    );
  }
});
