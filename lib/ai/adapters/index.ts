import "server-only";

import geminiAdapter from "./gemini";
import openrouterAdapter from "./openrouter";
import openaiCompatibleAdapter from "./openai-compatible";
import type { ProviderAdapter } from "./types";
import type { ProviderRuntimeConfig } from "../server-provider";

const adapters: ProviderAdapter[] = [
  geminiAdapter,
  openrouterAdapter,
  openaiCompatibleAdapter,
];

export function getProviderAdapter(config: ProviderRuntimeConfig): ProviderAdapter {
  const adapter = adapters.find((candidate) => candidate.matches(config));
  if (!adapter) {
    throw new Error(`No provider adapter registered for "${config.adapter}".`);
  }
  return adapter;
}
