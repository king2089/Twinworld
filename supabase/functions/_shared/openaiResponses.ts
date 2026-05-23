import type { ChatMessage } from "./openaiTypes.ts";

const OPENAI_BASE_URL = "https://api.openai.com/v1";

export function messagesHaveImages(messages: ChatMessage[]): boolean {
  return messages.some((msg) => {
    if (!Array.isArray(msg.content)) return false;
    return msg.content.some((part) => {
      const p = part as { type?: string };
      return p.type === "image_url" || p.type === "input_image";
    });
  });
}

function mapContentPart(part: { type?: string; text?: string; image_url?: { url?: string } }) {
  if (part.type === "text" && typeof part.text === "string") {
    return { type: "input_text", text: part.text };
  }
  if (part.type === "image_url" && part.image_url?.url) {
    return { type: "input_image", image_url: part.image_url.url };
  }
  if (part.type === "input_image" && (part as { image_url?: string }).image_url) {
    return { type: "input_image", image_url: (part as { image_url: string }).image_url };
  }
  if (part.type === "input_text" && typeof part.text === "string") {
    return { type: "input_text", text: part.text };
  }
  return null;
}

export function messagesToResponsesInput(messages: ChatMessage[]): Array<Record<string, unknown>> {
  const input: Array<Record<string, unknown>> = [];
  let systemPrefix = "";

  for (const msg of messages) {
    if (msg.role === "system") {
      const text = typeof msg.content === "string"
        ? msg.content
        : Array.isArray(msg.content)
        ? msg.content.map((p) => (p as { text?: string }).text).filter(Boolean).join("\n")
        : String(msg.content ?? "");
      systemPrefix += `${text}\n`;
      continue;
    }

    if (msg.role !== "user" && msg.role !== "assistant") continue;

    const contentParts: Array<Record<string, unknown>> = [];
    if (systemPrefix && msg.role === "user") {
      contentParts.push({ type: "input_text", text: systemPrefix.trim() });
      systemPrefix = "";
    }

    if (typeof msg.content === "string") {
      contentParts.push({ type: "input_text", text: msg.content });
    } else if (Array.isArray(msg.content)) {
      for (const part of msg.content) {
        const mapped = mapContentPart(part as { type?: string; text?: string; image_url?: { url?: string } });
        if (mapped) contentParts.push(mapped);
      }
    }

    if (contentParts.length > 0) {
      input.push({ role: msg.role, content: contentParts });
    }
  }

  if (systemPrefix) {
    input.unshift({
      role: "user",
      content: [{ type: "input_text", text: systemPrefix.trim() }],
    });
  }

  return input;
}

export function extractResponsesOutputText(data: unknown): string {
  const payload = data as {
    output_text?: string;
    output?: Array<{
      type?: string;
      content?: Array<{ type?: string; text?: string }>;
    }>;
  };

  if (typeof payload.output_text === "string" && payload.output_text.length > 0) {
    return payload.output_text;
  }

  const chunks: string[] = [];
  for (const item of payload.output ?? []) {
    if (item.type === "message" && Array.isArray(item.content)) {
      for (const block of item.content) {
        if (block.type === "output_text" && block.text) chunks.push(block.text);
      }
    }
  }

  if (chunks.length > 0) return chunks.join("\n");
  throw new Error("OpenAI Responses API returned no output text.");
}

export type OpenAIResponsesOptions = {
  /** Plain-text `input` for the Responses API (overrides message mapping). */
  input?: string;
  reasoning?: { effort?: "low" | "medium" | "high" };
};

export async function callOpenAIResponses(
  model: string,
  messages: ChatMessage[],
  apiKey: string,
  options: OpenAIResponsesOptions = {},
): Promise<{ ok: boolean; status: number; data: unknown; bodyText?: string }> {
  const hasImages = messagesHaveImages(messages);
  const resolvedModel = options.input
    ? model
    : hasImages
    ? (model === "gpt-4o" || model === "gpt-4.1" ? "gpt-4.1-mini" : (model.includes("gpt-4") ? model : "gpt-4.1-mini"))
    : model;

  const body: Record<string, unknown> = {
    model: resolvedModel,
    input: options.input ?? messagesToResponsesInput(messages),
  };
  if (options.reasoning) {
    body.reasoning = options.reasoning;
  }

  const response = await fetch(`${OPENAI_BASE_URL}/responses`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  const bodyText = await response.text();
  let data: unknown = {};
  try {
    data = bodyText ? JSON.parse(bodyText) : {};
  } catch {
    data = { message: bodyText };
  }

  return { ok: response.ok, status: response.status, data, bodyText };
}
