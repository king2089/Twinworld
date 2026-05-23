const HEYGEN_API_BASE = "https://api.heygen.com/v3";
const LIVEAVATAR_API_BASE = "https://api.liveavatar.com/v1";

export type HeyGenPhotoCreateResult = {
  avatar_item?: { id?: string; status?: string; preview_image_url?: string; default_voice_id?: string };
  avatar_group?: { id?: string; status?: string; preview_image_url?: string; default_voice_id?: string };
};

export type HeyGenAvatarGroup = {
  id?: string;
  name?: string;
  status?: string;
  preview_image_url?: string;
  default_voice_id?: string;
  error?: { message?: string };
};

export type HeyGenLook = {
  id?: string;
  name?: string;
  status?: string;
  group_id?: string;
  preview_image_url?: string;
  default_voice_id?: string;
};

function apiKey(): string {
  const key = Deno.env.get("HEYGEN_API_KEY");
  if (!key) throw new Error("HEYGEN_API_KEY is not configured on the server.");
  return key;
}

async function parseHeyGenResponse(res: Response): Promise<unknown> {
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { message: text };
  }
  if (!res.ok) {
    const err = json as { message?: string; error?: { message?: string } };
    const msg = err?.error?.message || err?.message || text || res.statusText;
    throw new Error(`HeyGen ${res.status}: ${msg}`);
  }
  const payload = json as { data?: unknown };
  return payload.data ?? json;
}

export async function heygenRequest(path: string, init: RequestInit = {}): Promise<unknown> {
  const headers = new Headers(init.headers);
  headers.set("X-Api-Key", apiKey());
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${HEYGEN_API_BASE}${path}`, { ...init, headers });
  return parseHeyGenResponse(res);
}

export async function createPhotoAvatar(
  name: string,
  imageUrl: string,
  avatarGroupId?: string | null,
): Promise<HeyGenPhotoCreateResult> {
  const body: Record<string, unknown> = {
    type: "photo",
    name,
    file: { type: "url", url: imageUrl },
  };
  if (avatarGroupId) body.avatar_group_id = avatarGroupId;

  return (await heygenRequest("/avatars", {
    method: "POST",
    body: JSON.stringify(body),
  })) as HeyGenPhotoCreateResult;
}

export async function getAvatarGroup(groupId: string): Promise<HeyGenAvatarGroup> {
  const result = await heygenRequest(`/avatars/${groupId}`, { method: "GET" });
  const wrapped = result as { avatar_group?: HeyGenAvatarGroup };
  return wrapped.avatar_group || (result as HeyGenAvatarGroup);
}

export async function listAvatarLooks(groupId: string): Promise<HeyGenLook[]> {
  const result = await heygenRequest(`/avatars/looks?group_id=${encodeURIComponent(groupId)}`, {
    method: "GET",
  });
  if (Array.isArray(result)) return result as HeyGenLook[];
  const wrapped = result as {
    looks?: HeyGenLook[];
    avatar_looks?: HeyGenLook[];
    avatar_items?: HeyGenLook[];
  };
  return wrapped.looks || wrapped.avatar_looks || wrapped.avatar_items || [];
}

export async function fetchLiveAvatarSessionToken(avatarId: string): Promise<string | null> {
  const res = await fetch(`${LIVEAVATAR_API_BASE}/sessions/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Api-Key": apiKey(),
    },
    body: JSON.stringify({ mode: "LITE", avatar_id: avatarId }),
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { message: text };
  }

  if (!res.ok) {
    const err = json as { message?: string };
    throw new Error(`LiveAvatar ${res.status}: ${err.message || text}`);
  }

  const data = (json as { data?: { session_token?: string } }).data;
  return data?.session_token ?? null;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
