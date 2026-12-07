import type { Capability, ModelDefinition } from "./types";

export type ProviderKind = "gateway" | "api-key" | "custom";

export interface ProviderDefinition {
  id: string;
  name: string;
  kind: ProviderKind;
  enabled: boolean;
  baseUrl?: string;
  capabilities: Capability[];
  models: ModelDefinition[];
}

export interface ProviderAdapter {
  readonly provider: ProviderDefinition;
  generate: (input: { modelId: string; prompt: string }) => Promise<string>;
}