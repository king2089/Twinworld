const OPENAI_API_BASE = "https://api.openai.com/v1";

export type SoraVideoJob = {
  id?: string;
  status?: string;
  progress?: number;
  error?: { message?: string; code?: string };
  model?: string;
};

function apiKey(): string {
  const key = Deno.env.get("OPENAI_API_KEY") ?? Deno.env.get("OPENAI");
  if (!key) throw new Error("OPENAI_API_KEY is not configured on the server.");
  return key;
}

async function parseJsonResponse(res: Response): Promise<unknown> {
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { message: text };
  }
  if (!res.ok) {
    const err = json as { error?: { message?: string }; message?: string };
    throw new Error(`OpenAI Sora ${res.status}: ${err.error?.message || err.message || text}`);
  }
  return json;
}

export async function createSoraVideo(opts: {
  prompt: string;
  model?: string;
  seconds?: string;
  size?: string;
  referenceImageUrl?: string;
}): Promise<SoraVideoJob> {
  const form = new FormData();
  form.append("model", opts.model || "sora-2");
  form.append("prompt", opts.prompt);
  form.append("seconds", opts.seconds || "4");
  form.append("size", opts.size || "720x1280");

  if (opts.referenceImageUrl) {
    const imgRes = await fetch(opts.referenceImageUrl);
    if (!imgRes.ok) {
      throw new Error(`Could not fetch reference image for Sora (${imgRes.status}).`);
    }
    const blob = await imgRes.blob();
    const type = blob.type || "image/jpeg";
    form.append("input_reference", blob, `reference.${type.includes("png") ? "png" : "jpg"}`);
  }

  const res = await fetch(`${OPENAI_API_BASE}/videos`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey()}` },
    body: form,
  });

  return (await parseJsonResponse(res)) as SoraVideoJob;
}

export async function getSoraVideo(videoId: string): Promise<SoraVideoJob> {
  const res = await fetch(`${OPENAI_API_BASE}/videos/${videoId}`, {
    headers: { Authorization: `Bearer ${apiKey()}` },
  });
  return (await parseJsonResponse(res)) as SoraVideoJob;
}

export async function pollSoraVideo(
  videoId: string,
  opts: {
    maxAttempts?: number;
    intervalMs?: number;
    onProgress?: (job: SoraVideoJob) => void | Promise<void>;
  } = {},
): Promise<SoraVideoJob> {
  const maxAttempts = opts.maxAttempts ?? 120;
  const intervalMs = opts.intervalMs ?? 5000;

  for (let i = 0; i < maxAttempts; i += 1) {
    const job = await getSoraVideo(videoId);
    await opts.onProgress?.(job);
    const status = (job.status || "").toLowerCase();

    if (status === "completed") return job;
    if (status === "failed") {
      throw new Error(job.error?.message || "Sora video generation failed.");
    }

    await new Promise((r) => setTimeout(r, intervalMs));
  }

  throw new Error("Sora video generation timed out.");
}

/** Mirrors openai.videos.createAndPoll() from the Node SDK. */
export async function createAndPollSoraVideo(opts: {
  prompt: string;
  model?: string;
  seconds?: string;
  size?: string;
  referenceImageUrl?: string;
  onProgress?: (job: SoraVideoJob) => void | Promise<void>;
}): Promise<SoraVideoJob> {
  const started = await createSoraVideo(opts);
  const videoId = started.id;
  if (!videoId) {
    throw new Error("Sora did not return a video job id.");
  }

  const completed = await pollSoraVideo(videoId, { onProgress: opts.onProgress });
  return { ...started, ...completed, id: videoId };
}

export async function downloadSoraVideoMp4(videoId: string): Promise<ArrayBuffer> {
  const res = await fetch(`${OPENAI_API_BASE}/videos/${videoId}/content`, {
    headers: { Authorization: `Bearer ${apiKey()}` },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Sora download ${res.status}: ${text}`);
  }

  return res.arrayBuffer();
}
