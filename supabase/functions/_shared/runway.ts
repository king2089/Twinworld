const RUNWAY_API_BASE = "https://api.dev.runwayml.com/v1";
export const RUNWAY_API_VERSION = "2024-11-06";

export type RunwayTask = {
  id?: string;
  status?: string;
  failure?: string;
  failureCode?: string;
  output?: string[] | string;
  progress?: number;
};

function apiKey(): string {
  const key = Deno.env.get("RUNWAY_API_KEY") || Deno.env.get("RUNWAYML_API_SECRET");
  if (!key) {
    throw new Error("RUNWAY_API_KEY is not configured on the server.");
  }
  return key;
}

async function parseRunwayResponse(res: Response): Promise<unknown> {
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { error: text };
  }
  if (!res.ok) {
    const err = json as { error?: string; message?: string; detail?: string };
    const msg = err.error || err.message || err.detail || text || res.statusText;
    throw new Error(`Runway ${res.status}: ${msg}`);
  }
  return json;
}

export async function runwayRequest(path: string, init: RequestInit = {}): Promise<unknown> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${apiKey()}`);
  headers.set("X-Runway-Version", RUNWAY_API_VERSION);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${RUNWAY_API_BASE}${path}`, { ...init, headers });
  return parseRunwayResponse(res);
}

export async function createImageToVideo(input: {
  promptImage: string;
  promptText?: string;
  model?: string;
  ratio?: string;
  duration?: number;
}): Promise<RunwayTask> {
  const body = {
    model: input.model || "gen4_turbo",
    promptImage: input.promptImage,
    promptText: input.promptText || "Subtle natural motion, cinematic portrait, soft lighting",
    ratio: input.ratio || "720:1280",
    duration: input.duration ?? 5,
  };
  return (await runwayRequest("/image_to_video", {
    method: "POST",
    body: JSON.stringify(body),
  })) as RunwayTask;
}

export async function getRunwayTask(taskId: string): Promise<RunwayTask> {
  return (await runwayRequest(`/tasks/${taskId}`, { method: "GET" })) as RunwayTask;
}

export function extractTaskOutputUrl(task: RunwayTask): string | null {
  if (!task?.output) return null;
  if (Array.isArray(task.output)) return task.output[0] || null;
  if (typeof task.output === "string") return task.output;
  return null;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function pollRunwayTask(
  taskId: string,
  opts: { maxAttempts?: number; intervalMs?: number } = {},
): Promise<RunwayTask> {
  const maxAttempts = opts.maxAttempts ?? 60;
  const intervalMs = opts.intervalMs ?? 5000;

  for (let i = 0; i < maxAttempts; i += 1) {
    const task = await getRunwayTask(taskId);
    const status = (task.status || "").toUpperCase();

    if (status === "SUCCEEDED" || status === "COMPLETED") {
      return task;
    }
    if (status === "FAILED" || status === "CANCELLED") {
      throw new Error(task.failure || `Runway task ${status}`);
    }

    await sleep(intervalMs);
  }

  throw new Error("Runway generation timed out.");
}
