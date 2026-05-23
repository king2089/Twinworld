export type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: unknown;
};
