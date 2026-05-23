import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";
import { callOpenAIResponses, extractResponsesOutputText } from "../_shared/openaiResponses.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const GAME_TYPES = new Set(["DODGE", "COLLECT", "RACING", "EXPLORE", "SRPG"]);
const THEMES = new Set(["space", "retro", "cyber"]);

const SYSTEM_PROMPT =
  "You are Twin World Game Forge AI. Given a creator prompt, design a 2D physics mini-game spec. " +
  "Reply with JSON only (no markdown) using exactly these keys: " +
  "title (string), theme (space|retro|cyber), playerIcon (MaterialCommunityIcons name), " +
  "enemyIcon (MaterialCommunityIcons name), playerColor (hex), enemyColor (hex), " +
  "type (DODGE|COLLECT|RACING|EXPLORE|SRPG), speed (2-12), bulletsLimit (1-20), " +
  "cameraHorizonY (0.08-0.45), cameraOrbitX (-60 to 60), cameraRotation (0-30), " +
  "reply (short friendly confirmation for the creator).";

function defaultGame() {
  return {
    title: "Synthetic Cosmos",
    theme: "space",
    playerIcon: "rocket",
    enemyIcon: "alien",
    playerColor: "#00CCFF",
    enemyColor: "#FF3399",
    type: "DODGE",
    speed: 4,
    bulletsLimit: 6,
    cameraHorizonY: 0.25,
    cameraOrbitX: 0,
    cameraRotation: 0,
  };
}

function normalizeGame(raw: Record<string, unknown>) {
  const base = defaultGame();
  const type = GAME_TYPES.has(String(raw.type)) ? String(raw.type) : base.type;
  const theme = THEMES.has(String(raw.theme)) ? String(raw.theme) : base.theme;
  const speed = Math.min(12, Math.max(2, Number(raw.speed) || base.speed));
  const bulletsLimit = Math.min(20, Math.max(1, Number(raw.bulletsLimit) || base.bulletsLimit));

  return {
    title: typeof raw.title === "string" && raw.title.trim()
      ? raw.title.trim().slice(0, 80)
      : base.title,
    theme,
    playerIcon: typeof raw.playerIcon === "string" ? raw.playerIcon : base.playerIcon,
    enemyIcon: typeof raw.enemyIcon === "string" ? raw.enemyIcon : base.enemyIcon,
    playerColor: typeof raw.playerColor === "string" ? raw.playerColor : base.playerColor,
    enemyColor: typeof raw.enemyColor === "string" ? raw.enemyColor : base.enemyColor,
    type,
    speed,
    bulletsLimit,
    activeBullets: bulletsLimit,
    cameraHorizonY: Math.min(0.45, Math.max(0.08, Number(raw.cameraHorizonY) || base.cameraHorizonY)),
    cameraOrbitX: Math.min(60, Math.max(-60, Number(raw.cameraOrbitX) || base.cameraOrbitX)),
    cameraRotation: Math.min(30, Math.max(0, Number(raw.cameraRotation) || base.cameraRotation)),
  };
}

function parseGameJson(text: string): { game: ReturnType<typeof normalizeGame>; reply: string } {
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("Model did not return JSON.");
  const parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
  const game = normalizeGame(parsed);
  const reply = typeof parsed.reply === "string" && parsed.reply.trim()
    ? parsed.reply.trim()
    : `Dimension "${game.title}" compiled (${game.type}).`;
  return { game, reply };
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

    const openaiApiKey = Deno.env.get("OPENAI_API_KEY") ?? Deno.env.get("OPENAI");
    if (!openaiApiKey) {
      throw new Error("OPENAI_API_KEY is not configured.");
    }

    const model = Deno.env.get("GAME_FORGE_MODEL") ?? "gpt-5.5";
    const { prompt, history = [] } = await req.json();
    if (!prompt || typeof prompt !== "string") {
      throw new Error("prompt is required.");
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

    const historyBlock = Array.isArray(history) && history.length > 0
      ? "\n\nRecent forge conversation:\n" +
        history.map((m: { role?: string; text?: string }) =>
          `${m.role === "assistant" ? "Forge" : "Creator"}: ${m.text ?? ""}`
        ).join("\n")
      : "";

    const input =
      `${SYSTEM_PROMPT}\n\nCreator prompt:\n${prompt.trim()}${historyBlock}\n\nReturn JSON only.`;

    const result = await callOpenAIResponses(model, [], openaiApiKey, {
      input,
      reasoning: { effort: "high" },
    });

    if (!result.ok) {
      const err = result.data as { error?: { message?: string } };
      throw new Error(err?.error?.message || result.bodyText || "Game Forge compile failed.");
    }

    const rawText = extractResponsesOutputText(result.data);
    const { game, reply } = parseGameJson(rawText);

    return new Response(
      JSON.stringify({ game, reply, source: "openai", model }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error?.message || "Game Forge compile failed" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
    );
  }
});
