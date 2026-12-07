import "server-only";

import type { ChatMessage, ProviderRuntimeConfig } from "../server-provider";

export type ProviderUsage = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
};

export type ProviderStreamResult = {
  body: ReadableStream<Uint8Array>;
  provider: string;
  usage?: ProviderUsage;
};

export interface ProviderAdapter {
  readonly id: string;
  readonly matches: (config: ProviderRuntimeConfig) => boolean;
  streamChat: (
    messages: ChatMessage[],
    config: ProviderRuntimeConfig,
  ) => Promise<ProviderStreamResult>;
}
