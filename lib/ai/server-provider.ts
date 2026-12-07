import "server-only";

import { getProviderAdapter } from "./adapters";

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type ProviderRuntimeConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
  adapter: "gemini" | "openrouter" | "openai-compatible";
};

export async function streamProviderChat(
  messages: ChatMessage[],
  override?: ProviderRuntimeConfig,
) {
  const config = override ?? getEnvConfig();
  return getProviderAdapter(config).streamChat(messages, config);
}

function getEnvConfig(): ProviderRuntimeConfig {
  const baseUrl = process.env.ABHIAI_PROVIDER_BASE_URL;
  const apiKey = process.env.ABHIAI_PROVIDER_API_KEY;
  const model = process.env.ABHIAI_PROVIDER_MODEL;

  if (!baseUrl || !apiKey || !model) {
    throw new Error(
      "No provider is configured. Configure Supabase provider/model records or the temporary server fallback.",
    );
  }

  return { baseUrl, apiKey, model, adapter: "openai-compatible" };
}
