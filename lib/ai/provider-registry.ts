import "server-only";

import { supabaseRest } from "@/lib/server/supabase-rest";
import type { Capability, ModelDefinition } from "./types";

type ProviderRow = {
  id: string;
  name: string;
  slug: string;
  kind: "gateway" | "api-key" | "custom";
  base_url: string | null;
  enabled: boolean;
};

type ModelRow = {
  id: string;
  provider_id: string;
  model_key: string;
  label: string;
  capabilities: string[];
  context_window: number | null;
  enabled: boolean;
  priority: number;
};

type ProviderKeyRow = {
  id: string;
  provider_id: string;
  label: string;
  secret_ref: string;
  enabled: boolean;
};

export type RuntimeModel = ModelDefinition & {
  modelKey: string;
  contextWindow: number | null;
  providerName: string;
  providerSlug: string;
  baseUrl: string;
  apiKey: string;
  adapter: "gemini" | "openrouter" | "openai-compatible";
};

function normalizeBaseUrl(baseUrl: string, adapter: RuntimeModel["adapter"]) {
  const clean = baseUrl.replace(/\\/$/, "");
  if (adapter === "gemini" && !clean.endsWith("/v1beta/openai")) {
    return clean.endsWith("/v1beta") ? clean + "/openai" : clean + "/v1beta/openai";
  }
  if (adapter === "openrouter" && !clean.endsWith("/api/v1")) {
    return clean + "/api/v1";
  }
  return clean;
}

function resolveSecret(secretRef: string) {
  const value = process.env[secretRef];
  if (!value) throw new Error("Provider secret reference is not configured on the server.");
  return value;
}

export async function getRuntimeModels(): Promise<RuntimeModel[]> {
  const [providers, models, keys] = await Promise.all([
    supabaseRest<ProviderRow[]>({ path: "providers?enabled=eq.true&select=*" }),
    supabaseRest<ModelRow[]>({ path: "models?enabled=eq.true&select=*&order=priority.asc" }),
    supabaseRest<ProviderKeyRow[]>({ path: "provider_keys?enabled=eq.true&select=*" }),
  ]);

  const providerMap = new Map(providers.map((p) => [p.id, p]));
  const keyMap = new Map<string, ProviderKeyRow>();
  for (const key of keys) if (!keyMap.has(key.provider_id)) keyMap.set(key.provider_id, key);

  return models.flatMap((model) => {
    const provider = providerMap.get(model.provider_id);
    const key = keyMap.get(model.provider_id);
    if (!provider || !key || !provider.base_url) return [];
    try {
      const adapter = provider.slug === "gemini"
        ? "gemini"
        : provider.slug === "openrouter"
          ? "openrouter"
          : "openai-compatible";
      return [{
        id: model.id,
        providerId: provider.id,
        label: model.label,
        capabilities: model.capabilities as Capability[],
        enabled: model.enabled,
        priority: model.priority,
        modelKey: model.model_key,
        contextWindow: model.context_window,
        providerName: provider.name,
        providerSlug: provider.slug,
        baseUrl: normalizeBaseUrl(provider.base_url, adapter),
        apiKey: resolveSecret(key.secret_ref),
        adapter,
      }];
    } catch {
      return [];
    }
  });
}

export async function selectRuntimeModel(required: Capability[]) {
  const models = await getRuntimeModels();
  return models.find((model) => required.every((cap) => model.capabilities.includes(cap))) ?? null;
}
