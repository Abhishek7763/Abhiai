import "server-only";

import { supabaseRest } from "../server/supabase-rest";
import { getRuntimeModels, type RuntimeModel } from "./provider-registry";

const HEALTH_TIMEOUT_MS = 15_000;

async function probe(model: RuntimeModel) {
  const started = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);

  try {
    const response = await fetch(model.baseUrl.replace(/\/$/, "") + "/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + model.apiKey,
      },
      body: JSON.stringify({
        model: model.modelKey,
        messages: [{ role: "user", content: "ping" }],
        max_tokens: 1,
      }),
      cache: "no-store",
      signal: controller.signal,
    });

    return {
      healthy: response.ok,
      latencyMs: Date.now() - started,
      errorRate: response.ok ? 0 : 1,
    };
  } catch {
    return {
      healthy: false,
      latencyMs: Date.now() - started,
      errorRate: 1,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function recordModelOutcome(
  model: RuntimeModel,
  input: { healthy: boolean; latencyMs: number; errorRate?: number },
) {
  await supabaseRest({
    path: "model_health",
    method: "POST",
    body: {
      model_id: model.id,
      healthy: input.healthy,
      latency_ms: Math.max(0, Math.round(input.latencyMs)),
      error_rate: input.errorRate ?? (input.healthy ? 0 : 1),
      last_checked_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    prefer: "resolution=merge-duplicates,return=representation",
  });
}

export async function checkModelHealth(model: RuntimeModel) {
  const result = await probe(model);
  await recordModelOutcome(model, result);
  return { modelId: model.id, ...result };
}

export async function checkAllModelHealth() {
  const models = await getRuntimeModels();
  const results = [];
  for (const model of models) results.push(await checkModelHealth(model));
  return results;
}
