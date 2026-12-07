import "server-only";

import type { ChatMessage, ProviderRuntimeConfig } from "../server-provider";
import type { ProviderStreamResult } from "./types";

export async function streamOpenAICompatibleChat(
  messages: ChatMessage[],
  config: ProviderRuntimeConfig,
): Promise<ProviderStreamResult> {
  const response = await fetch(config.baseUrl.replace(/\/$/, "") + "/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + config.apiKey,
      ...(config.adapter === "openrouter"
        ? {
            "HTTP-Referer": process.env.ABHIAI_APP_URL ?? "https://abhiai.local",
            "X-Title": "AbhiAI",
          }
        : {}),
    },
    body: JSON.stringify({
      model: config.model,
      messages,
      stream: true,
      ...(config.adapter !== "gemini"
        ? { stream_options: { include_usage: true } }
        : {}),
    }),
    cache: "no-store",
  });

  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `[${config.adapter}] Provider request failed (${response.status}): ${detail.slice(0, 500)}`,
    );
  }

  return { body: response.body, provider: config.adapter };
}
