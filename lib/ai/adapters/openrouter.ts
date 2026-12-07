import "server-only";

import type { ProviderAdapter } from "./types";
import { streamOpenAICompatibleChat } from "./openai-chat";

const openrouterAdapter: ProviderAdapter = {
  id: "openrouter",
  matches: (config) => config.adapter === "openrouter",
  streamChat: (messages, config) => streamOpenAICompatibleChat(messages, config),
};

export default openrouterAdapter;
