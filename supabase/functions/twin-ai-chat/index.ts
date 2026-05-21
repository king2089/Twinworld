import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const RESPAN_BASE_URL = "https://api.respan.ai/api";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: unknown;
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

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed." }),
      { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  try {
    const respanApiKey = Deno.env.get("RESPAN_AI_API_KEY") ?? Deno.env.get("RESPAN_AI");
    const openaiApiKey = Deno.env.get("OPENAI_API_KEY") ?? Deno.env.get("OPENAI");

    if (!respanApiKey || !openaiApiKey) {
      throw new Error("Twin AI provider credentials are not configured.");
    }

    const { model = "gpt-4o-mini", messages } = await req.json();

    if (!Array.isArray(messages) || messages.length === 0 || !messages.every(isValidMessage)) {
      return new Response(
        JSON.stringify({ error: "Validation failed: messages must be a non-empty chat message array." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const providerResponse = await fetch(`${RESPAN_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${respanApiKey}`
      },
      body: JSON.stringify({
        model,
        messages,
        customer_credentials: {
          openai: { api_key: openaiApiKey }
        },
        credential_override: {
          [model]: { api_key: openaiApiKey }
        }
      })
    });

    const providerData = await providerResponse.json().catch(() => ({}));

    if (!providerResponse.ok) {
      const detail =
        typeof providerData?.error === "string"
          ? providerData.error
          : typeof providerData?.message === "string"
            ? providerData.message
            : "Provider rejected the Twin AI request.";

      return new Response(
        JSON.stringify({ error: detail }),
        { status: providerResponse.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const content = extractProviderContent(providerData);

    return new Response(
      JSON.stringify({ content }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Twin AI edge runtime failure.";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
