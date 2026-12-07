import "server-only";

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type ProviderRuntimeConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
};

export async function streamProviderChat(
  messages: ChatMessage[],
  override?: ProviderRuntimeConfig,
) {
  const config = override ?? getEnvConfig();

  const response = await fetch(config.baseUrl.replace(/\/$/, "") + "/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + config.apiKey,
    },
    body: JSON.stringify({
      model: config.model,
      messages,
      stream: true,
    }),
    cache: "no-store",
  });

  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => "");
    throw new Error("Provider request failed (" + response.status + "): " + detail.slice(0, 500));
  }

  return response.body;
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

  return { baseUrl, apiKey, model };
}
