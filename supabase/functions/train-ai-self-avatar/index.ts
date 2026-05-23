import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";
import {
  createPhotoAvatar,
  getAvatarGroup,
  listAvatarLooks,
  sleep,
  type HeyGenPhotoCreateResult,
} from "../_shared/heygen.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const TRAINING_BUCKET = "training_data";
const POLL_INTERVAL_MS = 5000;
const MAX_POLL_ATTEMPTS = 72; // ~6 minutes

function logLine(message: string): string {
  return `[${new Date().toISOString()}] ${message}`;
}

async function appendTrainingState(
  admin: ReturnType<typeof createClient>,
  selfId: string,
  userId: string,
  patch: Record<string, unknown>,
) {
  const { error } = await admin
    .from("ai_selves")
    .update(patch)
    .eq("id", selfId)
    .eq("user_id", userId);

  if (error) throw new Error(error.message);
}

async function pushLog(
  admin: ReturnType<typeof createClient>,
  selfId: string,
  userId: string,
  logs: string[],
  message: string,
  extra: Record<string, unknown> = {},
) {
  logs.push(logLine(message));
  await appendTrainingState(admin, selfId, userId, { logs, ...extra });
}

async function signedUrlsForPaths(
  admin: ReturnType<typeof createClient>,
  paths: string[],
): Promise<string[]> {
  const urls: string[] = [];
  for (const path of paths) {
    const { data, error } = await admin.storage
      .from(TRAINING_BUCKET)
      .createSignedUrl(path, 7200);
    if (error || !data?.signedUrl) {
      throw new Error(`Could not sign training image "${path}": ${error?.message || "unknown"}`);
    }
    urls.push(data.signedUrl);
  }
  return urls;
}

async function pollHeyGenGroup(
  admin: ReturnType<typeof createClient>,
  selfId: string,
  userId: string,
  groupId: string,
  logs: string[],
): Promise<{ lookId: string; voiceId: string | null; previewUrl: string | null }> {
  let progress = 45;

  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
    const group = await getAvatarGroup(groupId);
    const status = (group.status || "processing").toLowerCase();
    progress = Math.min(92, 45 + Math.floor((attempt / MAX_POLL_ATTEMPTS) * 45));

    if (attempt % 3 === 0) {
      await pushLog(admin, selfId, userId, logs, `[HEYGEN] Group status: ${status}`, {
        training_progress: progress,
        status: "training",
      });
    }

    if (status === "failed") {
      const detail = group.error?.message || "HeyGen avatar training failed.";
      throw new Error(detail);
    }

    if (status === "completed") {
      const looks = await listAvatarLooks(groupId);
      const readyLook = looks.find((l) => (l.status || "completed") === "completed") || looks[0];
      const lookId = readyLook?.id;
      if (!lookId) {
        throw new Error("HeyGen training completed but no look id was returned.");
      }
      return {
        lookId,
        voiceId: readyLook?.default_voice_id || group.default_voice_id || null,
        previewUrl: readyLook?.preview_image_url || group.preview_image_url || null,
      };
    }

    await sleep(POLL_INTERVAL_MS);
  }

  throw new Error("HeyGen avatar training timed out. Retry from Creator Studio.");
}

async function runHeyGenTraining(selfId: string, userId: string) {
  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  const { data: row, error: fetchError } = await admin
    .from("ai_selves")
    .select("*")
    .eq("id", selfId)
    .eq("user_id", userId)
    .maybeSingle();

  if (fetchError || !row) {
    throw new Error("AI self not found for training.");
  }

  const paths = Array.isArray(row.training_images) ? row.training_images.filter(Boolean) : [];
  if (paths.length === 0) {
    throw new Error("Upload at least one training photo before HeyGen likeness training.");
  }

  const logs: string[] = Array.isArray(row.logs) ? [...row.logs] : [];
  const existingConfig = (row.config && typeof row.config === "object") ? row.config : {};

  await pushLog(admin, selfId, userId, logs, "[HEYGEN] Preparing signed URLs for training photos...", {
    training_progress: 15,
    status: "training",
    training_started_at: row.training_started_at || new Date().toISOString(),
    config: { ...existingConfig, heygen_status: "preparing" },
  });

  const signedUrls = await signedUrlsForPaths(admin, paths.slice(0, 3));
  await pushLog(admin, selfId, userId, logs, `[HEYGEN] Uploading ${signedUrls.length} reference photo(s) to avatar group...`, {
    training_progress: 28,
    config: { ...existingConfig, heygen_status: "uploading" },
  });

  let groupId: string | null = existingConfig.heygen_group_id || null;
  let lastCreate: HeyGenPhotoCreateResult | null = null;

  for (let i = 0; i < signedUrls.length; i += 1) {
    const photoName = `${row.name} — ref ${i + 1}`;
    lastCreate = await createPhotoAvatar(photoName, signedUrls[i], groupId);
    groupId = lastCreate.avatar_group?.id || groupId || lastCreate.avatar_item?.group_id || null;

    if (!groupId) {
      throw new Error("HeyGen did not return an avatar group id.");
    }

    await pushLog(
      admin,
      selfId,
      userId,
      logs,
      `[HEYGEN] Photo ${i + 1}/${signedUrls.length} submitted (group ${groupId}).`,
      {
        training_progress: 35 + i * 5,
        config: {
          ...existingConfig,
          heygen_group_id: groupId,
          heygen_status: "processing",
        },
      },
    );
  }

  await pushLog(admin, selfId, userId, logs, "[HEYGEN] Waiting for photorealistic likeness synthesis...", {
    training_progress: 42,
  });

  const { lookId, voiceId, previewUrl } = await pollHeyGenGroup(admin, selfId, userId, groupId, logs);

  const nextConfig = {
    ...existingConfig,
    heygen_group_id: groupId,
    heygen_look_id: lookId,
    avatar_id: lookId,
    heygen_voice_id: voiceId,
    heygen_status: "completed",
    voice_profile: existingConfig.voice_profile || "Warm Ethereal",
    hype_rate: existingConfig.hype_rate ?? 50,
    chill_rate: existingConfig.chill_rate ?? 50,
    brainwave_sync: existingConfig.brainwave_sync ?? 80,
  };

  await pushLog(admin, selfId, userId, logs, `[HEYGEN] Look ready: ${lookId}. Binding Live Avatar session id.`, {
    training_progress: 98,
  });

  await appendTrainingState(admin, selfId, userId, {
    status: "ready",
    training_progress: 100,
    model_id: lookId,
    model_weights_url: `heygen://look/${lookId}`,
    avatar_url: previewUrl || row.avatar_url,
    training_error: null,
    training_completed_at: new Date().toISOString(),
    logs: [...logs, logLine(`[SYSTEM] AI Twin "${row.name}" is ONLINE with HeyGen likeness.`)],
    config: nextConfig,
  });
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

    const { selfId } = await req.json();
    if (!selfId || typeof selfId !== "string") {
      throw new Error("selfId is required.");
    }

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

    // @ts-ignore Deno EdgeRuntime.waitUntil keeps training alive after ACK
    const edgeRuntime = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;
    const trainingPromise = runHeyGenTraining(selfId, user.id).catch(async (err) => {
      const message = err?.message || "HeyGen training failed";
      console.error("[train-ai-self-avatar]", message);
      try {
        const admin = createClient(
          Deno.env.get("SUPABASE_URL") ?? "",
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
        );
        const { data: row } = await admin.from("ai_selves").select("logs, config").eq("id", selfId).maybeSingle();
        const logs = Array.isArray(row?.logs) ? [...row.logs] : [];
        logs.push(logLine(`[ERROR] ${message}`));
        const cfg = (row?.config && typeof row.config === "object") ? row.config : {};
        await admin.from("ai_selves").update({
          status: "failed",
          training_error: message,
          logs,
          config: { ...cfg, heygen_status: "failed" },
        }).eq("id", selfId).eq("user_id", user.id);
      } catch (patchErr) {
        console.error("[train-ai-self-avatar] Failed to persist error:", patchErr);
      }
    });

    if (edgeRuntime?.waitUntil) {
      edgeRuntime.waitUntil(trainingPromise);
    } else {
      await trainingPromise;
    }

    return new Response(
      JSON.stringify({ accepted: true, selfId }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error?.message || "Training request failed" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
    );
  }
});
