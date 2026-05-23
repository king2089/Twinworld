import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import {
  callOpenAIResponses,
  extractResponsesOutputText,
  messagesHaveImages,
} from "../_shared/openaiResponses.ts";
import type { ChatMessage } from "../_shared/openaiTypes.ts";

const RESPAN_BASE_URL = "https://api.respan.ai/api";
const OPENAI_BASE_URL = "https://api.openai.com/v1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type ProviderResult = {
  ok: boolean;
  status: number;
  data: unknown;
  provider: "respan" | "openai";
  bodyText?: string;
};

const isValidMessage = (message: unknown): message is ChatMessage => {
  if (!message || typeof message !== "object") return false;
  const candidate = message as Partial<ChatMessage>;
  return (
    typeof candidate.role === "string" &&
    ["system", "user", "assistant", "tool"].includes(candidate.role) &&
    candidate.content !== undefined
  );
};

const extractProviderContent = (data: unknown) => {
  const response = data as {
    choices?: Array<{ message?: { content?: unknown } }>;
    content?: unknown;
    message?: unknown;
  };

  if (typeof response.content === "string") return response.content;
  if (typeof response.message === "string") return response.message;

  const choiceContent = response.choices?.[0]?.message?.content;
  if (typeof choiceContent === "string") return choiceContent;

  throw new Error("Provider returned an unreadable chat response.");
};

const providerErrorDetail = (data: unknown, fallback: string) => {
  const payload = data as { error?: unknown; message?: unknown; detail?: unknown };
  if (typeof payload?.error === "string") return payload.error;
  if (typeof payload?.message === "string") return payload.message;
  if (typeof payload?.detail === "string") return payload.detail;
  return fallback;
};

/** Respan gateway rejects multimodal arrays, tool roles, and some model IDs. */
const sanitizeMessagesForRespan = (messages: ChatMessage[]): ChatMessage[] => {
  const allowedRoles = new Set(["system", "user", "assistant"]);

  return messages
    .filter((msg) => allowedRoles.has(msg.role))
    .map((msg) => {
      if (Array.isArray(msg.content)) {
        const parts = msg.content as Array<{ type?: string; text?: string }>;
        const text = parts
          .filter((p) => p?.type === "text" && typeof p.text === "string")
          .map((p) => p.text)
          .join("\n");
        const hasImage = parts.some((p) => p?.type === "image_url");
        let content = text || "(message)";
        if (hasImage) {
          content += "\n[Image attachment omitted for Respan gateway]";
        }
        return { role: msg.role, content };
      }

      if (typeof msg.content !== "string") {
        return { role: msg.role, content: String(msg.content ?? "") };
      }

      return msg;
    });
};

const respanModelFor = (model: string) => {
  // Respan often 400s on gpt-4o routing; mini is the stable default.
  if (model === "gpt-4o") return "gpt-4o-mini";
  return model;
};

const shouldFallbackToOpenAI = (status: number) =>
  status === 400 || status === 401 || status === 403 || status === 404 || status === 422;

async function callOpenAI(
  model: string,
  messages: ChatMessage[],
  openaiApiKey: string,
): Promise<ProviderResult> {
  const response = await fetch(`${OPENAI_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${openaiApiKey}`,
    },
    body: JSON.stringify({ model, messages }),
  });

  const bodyText = await response.text();
  let data: unknown = {};
  try {
    data = bodyText ? JSON.parse(bodyText) : {};
  } catch {
    data = { message: bodyText };
  }

  return {
    ok: response.ok,
    status: response.status,
    data,
    provider: "openai",
    bodyText,
  };
}

async function callRespan(
  model: string,
  messages: ChatMessage[],
  respanApiKey: string,
  openaiApiKey: string,
): Promise<ProviderResult> {
  const response = await fetch(`${RESPAN_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${respanApiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      customer_credentials: {
        openai: { api_key: openaiApiKey },
      },
      credential_override: {
        [model]: { api_key: openaiApiKey },
      },
    }),
  });

  const bodyText = await response.text();
  let data: unknown = {};
  try {
    data = bodyText ? JSON.parse(bodyText) : {};
  } catch {
    data = { message: bodyText };
  }

  return {
    ok: response.ok,
    status: response.status,
    data,
    provider: "respan",
    bodyText,
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed." }),
      { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }

  try {
    const respanApiKey = Deno.env.get("RESPAN_AI_API_KEY") ?? Deno.env.get("RESPAN_AI");
    const openaiApiKey = Deno.env.get("OPENAI_API_KEY") ?? Deno.env.get("OPENAI");
    const providerPreference = (Deno.env.get("TWIN_AI_PROVIDER") ?? "auto").toLowerCase();

    if (!openaiApiKey && !respanApiKey) {
      throw new Error("Twin AI provider credentials are not configured.");
    }

    const { model = "gpt-4o-mini", messages } = await req.json();

    if (!Array.isArray(messages) || messages.length === 0 || !messages.every(isValidMessage)) {
      return new Response(
        JSON.stringify({ error: "Validation failed: messages must be a non-empty chat message array." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    let result: ProviderResult | null = null;
    const hasImages = messagesHaveImages(messages);

    if (hasImages) {
      if (!openaiApiKey) {
        throw new Error("OPENAI_API_KEY is required for image/vision requests.");
      }
      const visionResult = await callOpenAIResponses(model, messages, openaiApiKey);
      if (!visionResult.ok) {
        const visionErr = visionResult.data as { error?: { message?: string } };
        return new Response(
          JSON.stringify({
            error: visionErr?.error?.message || "OpenAI vision request failed.",
            upstream_status: visionResult.status,
            upstream_body: visionResult.bodyText,
          }),
          { status: visionResult.status >= 400 ? visionResult.status : 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const content = extractResponsesOutputText(visionResult.data);
      return new Response(
        JSON.stringify({ content, provider: "openai-responses" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const shouldUseOpenAIOnly =
      providerPreference === "openai" || !respanApiKey;

    if (shouldUseOpenAIOnly) {
      if (!openaiApiKey) {
        throw new Error("OPENAI_API_KEY is required when Respan is disabled.");
      }
      result = await callOpenAI(model, messages, openaiApiKey);
    } else {
      const respanMessages = sanitizeMessagesForRespan(messages);
      const respanModel = respanModelFor(model);
      result = await callRespan(
        respanModel,
        respanMessages,
        respanApiKey!,
        openaiApiKey ?? "",
      );

      if (!result.ok && openaiApiKey && shouldFallbackToOpenAI(result.status)) {
        console.warn(
          `[twin-ai-chat] Respan returned ${result.status}; falling back to OpenAI (${model}).`,
        );
        result = await callOpenAI(model, messages, openaiApiKey);
      }
    }

    if (!result.ok) {
      return new Response(
        JSON.stringify({
          error: "Upstream provider error.",
          provider: result.provider,
          upstream_status: result.status,
          upstream_body: result.bodyText ?? providerErrorDetail(result.data, "Provider rejected the Twin AI request."),
        }),
        { status: result.status >= 400 && result.status < 600 ? result.status : 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const content = extractProviderContent(result.data);

    return new Response(
      JSON.stringify({ content, provider: result.provider }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Twin AI edge runtime failure.";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
