import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ─── Agora Token Builder (AccessToken2 / RTC) ───────────────────────────────
// Pure Deno implementation of Agora's RTC token generation algorithm.

const Role = { Publisher: 1, Subscriber: 2 };

function packUint16(v: number): Uint8Array {
  const b = new Uint8Array(2);
  new DataView(b.buffer).setUint16(0, v, true);
  return b;
}
function packUint32(v: number): Uint8Array {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, v >>> 0, true);
  return b;
}
function packString(s: string): Uint8Array {
  const enc = new TextEncoder().encode(s);
  return new Uint8Array([...packUint16(enc.length), ...enc]);
}
function packTreeMap(m: Map<number, Uint8Array>): Uint8Array {
  const sorted = [...m.entries()].sort((a, b) => a[0] - b[0]);
  let result = new Uint8Array(packUint16(sorted.length));
  for (const [k, v] of sorted) {
    result = new Uint8Array([...result, ...packUint16(k), ...packUint32(v.length), ...v]);
  }
  return result;
}

async function buildToken(
  appId: string,
  appCertificate: string,
  channelName: string,
  uid: number,
  role: number,
  expireTimestamp: number
): Promise<string> {
  const ts = Math.floor(Date.now() / 1000);
  const salt = Math.floor(Math.random() * 0xFFFFFFFF);

  // Privileges map: join=1, publish_audio=2, publish_video=3, publish_data=4
  const privileges = new Map<number, Uint8Array>();
  [1, 2, 3, 4].forEach(p => privileges.set(p, packUint32(expireTimestamp)));
  if (role === Role.Subscriber) {
    // Remove publish privileges for audience
    [2, 3, 4].forEach(p => privileges.delete(p));
  }

  const msg = new Uint8Array([
    ...packUint16(1),          // version
    ...packString(appId),
    ...packString(channelName),
    ...packUint32(uid >>> 0),
    ...packUint32(ts),
    ...packUint32(salt),
    ...packTreeMap(privileges),
  ]);

  const certKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(appCertificate),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', certKey, msg));

  const token = new Uint8Array([
    ...packUint16(1),
    ...packString(appId),
    ...packString(channelName),
    ...packUint32(uid >>> 0),
    ...packUint32(ts),
    ...packUint32(salt),
    ...packTreeMap(privileges),
    ...packUint16(sig.length),
    ...sig,
  ]);

  return '006' + btoa(String.fromCharCode(...token));
}

// ─── Handler ──────────────────────────────────────────────────────────────────
serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { channelName, uid, role } = await req.json();

    if (!channelName) throw new Error('channelName is required');

    const appId = Deno.env.get('AGORA_APP_ID');
    const appCertificate = Deno.env.get('AGORA_APP_CERTIFICATE');

    if (!appId || !appCertificate) {
      // Development fallback: return empty token (App ID mode)
      console.warn('[AgoraToken] Missing credentials — returning empty token (App ID mode)');
      return new Response(
        JSON.stringify({ token: '', mode: 'app_id' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const numericUid = typeof uid === 'number' ? uid : 0;
    const roleInt = role === 'audience' ? Role.Subscriber : Role.Publisher;
    const expireTimestamp = Math.floor(Date.now() / 1000) + 86400; // 24h token

    const token = await buildToken(appId, appCertificate, channelName, numericUid, roleInt, expireTimestamp);

    console.log(`[AgoraToken] Token generated for channel=${channelName} uid=${numericUid} role=${role}`);

    return new Response(
      JSON.stringify({ token, expireTimestamp }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[AgoraToken] Error:', error.message);
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    );
  }
});
