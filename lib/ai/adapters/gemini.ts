import "server-only";

import type { ProviderAdapter } from "./types";
import { streamOpenAICompatibleChat } from "./openai-chat";

const geminiAdapter: ProviderAdapter = {
  id: "gemini",
  matches: (config) => config.adapter === "gemini",
  streamChat: (messages, config) => streamOpenAICompatibleChat(messages, config),
};

export default geminiAdapter;
