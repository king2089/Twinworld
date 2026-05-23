import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";
import { fetchLiveAvatarSessionToken } from "../_shared/heygen.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const FALLBACK_AVATAR_ID = "7b888024-f8c9-4205-95e1-78ce01497bda";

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

    const { avatarId, selfId } = await req.json().catch(() => ({}));

    let resolvedAvatarId = avatarId || FALLBACK_AVATAR_ID;

    if (selfId) {
      const userClient = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_ANON_KEY") ?? "",
        { global: { headers: { Authorization: authHeader } } },
      );

      const { data: { user } } = await userClient.auth.getUser();
      if (user) {
        const { data: self } = await userClient
          .from("ai_selves")
          .select("config, model_id")
          .eq("id", selfId)
          .eq("user_id", user.id)
          .maybeSingle();

        const cfg = self?.config || {};
        resolvedAvatarId = cfg.heygen_look_id || cfg.avatar_id || self?.model_id || resolvedAvatarId;
      }
    }

    const sessionToken = await fetchLiveAvatarSessionToken(resolvedAvatarId);
    if (!sessionToken) {
      throw new Error("LiveAvatar returned an empty session token.");
    }

    return new Response(
      JSON.stringify({ session_token: sessionToken, avatar_id: resolvedAvatarId }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error?.message || "Token request failed" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
    );
  }
});
