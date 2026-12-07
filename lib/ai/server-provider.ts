import "server-only";

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type ProviderConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
};

function getConfig(): ProviderConfig | null {
  const baseUrl = process.env.ABHIAI_PROVIDER_BASE_URL?.replace(/\/$/, "");
  const apiKey = process.env.ABHIAI_PROVIDER_API_KEY;
  const model = process.env.ABHIAI_PROVIDER_MODEL;

  if (!baseUrl || !apiKey || !model) return null;

  return { baseUrl, apiKey, model };
}

/**
 * Minimal OpenAI-compatible server adapter.
 * Provider-specific adapters can be added later without changing the chat route.
 */
export async function streamProviderChat(messages: ChatMessage[]) {
  const config = getConfig();

  if (!config) {
    throw new Error(
      "AI provider is not configured. Add ABHIAI_PROVIDER_BASE_URL, ABHIAI_PROVIDER_API_KEY and ABHIAI_PROVIDER_MODEL on the server."
    );
  }

  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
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
    throw new Error(`Provider request failed (${response.status}): ${detail.slice(0, 500)}`);
  }

  return response.body;
}
