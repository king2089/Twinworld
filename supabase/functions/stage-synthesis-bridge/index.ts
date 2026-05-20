// Deno/TypeScript Supabase Edge Function: stage-synthesis-bridge
// Serves as the secure pipeline gateway verifying auth tokens and auditing prompt input.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

// List of banned prompt segments for real-time content moderation
const BANNED_PATTERNS = [
  "nsfw",
  "explicit",
  "abuse",
  "violence",
  "gore",
  "hatespeech",
  "dox",
  "hack"
];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

serve(async (req) => {
  // Handle CORS Preflight Options request
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authentication bearer token." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 1. Initialize secure Supabase client
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } }
    });

    // 2. Validate Authorization JWT with Supabase Auth
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: `Unauthorized session access: ${authError?.message}` }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 3. Parse and validate parameters
    const { prompt, cast_members, is_viral } = await req.json();
    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return new Response(
        JSON.stringify({ error: "Validation failed: Prompt input is empty or invalid." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 4. Content Moderation & Auditing
    const cleanPrompt = prompt.toLowerCase().trim();
    const containsBanned = BANNED_PATTERNS.some((term) => cleanPrompt.includes(term));
    if (containsBanned) {
      return new Response(
        JSON.stringify({ 
          error: "Node Moderation Block: Prompt contains terms violating Twin World community guidelines." 
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 5. Insert directly into public.ai_casts to trigger the background Sextant processing engine
    const { data: castRecord, error: insertError } = await supabase
      .from("ai_casts")
      .insert([
        {
          user_id: user.id,
          prompt: prompt,
          cast_members: cast_members ?? [],
          status: "pending",
          progress_percent: 0,
          is_viral: !!is_viral
        }
      ])
      .select()
      .single();

    if (insertError) {
      throw insertError;
    }

    // 6. Return response payload indicating dynamic queue registry success
    return new Response(
      JSON.stringify({
        success: true,
        message: "Neural prompt authorized. Sextant V3 Synthesis Bridge engaged.",
        cast: castRecord
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message ?? "Bridge interface runtime error." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
