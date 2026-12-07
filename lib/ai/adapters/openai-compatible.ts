import "server-only";

import type { ProviderAdapter } from "./types";
import { streamOpenAICompatibleChat } from "./openai-chat";

const openaiCompatibleAdapter: ProviderAdapter = {
  id: "openai-compatible",
  matches: (config) => config.adapter === "openai-compatible",
  streamChat: (messages, config) => streamOpenAICompatibleChat(messages, config),
};

export default openaiCompatibleAdapter;
