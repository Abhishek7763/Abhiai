import "server-only";

import { supabaseRest } from "../server/supabase-rest";
import { getRuntimeModels, type RuntimeModel } from "./provider-registry";

async function probe(model: RuntimeModel) {
  const started = Date.now();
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
    });
    return {
      healthy: response.ok,
      latencyMs: Date.now() - started,
      errorRate: response.ok ? 0 : 1,
    };
  } catch {
    return { healthy: false, latencyMs: Date.now() - started, errorRate: 1 };
  }
}

export async function checkModelHealth(model: RuntimeModel) {
  const result = await probe(model);
  await supabaseRest({
    path: "model_health",
    method: "POST",
    body: {
      model_id: model.id,
      healthy: result.healthy,
      latency_ms: result.latencyMs,
      error_rate: result.errorRate,
      last_checked_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    prefer: "resolution=merge-duplicates,return=representation",
  });
  return { modelId: model.id, ...result };
}

export async function checkAllModelHealth() {
  const models = await getRuntimeModels();
  const results = [];
  for (const model of models) results.push(await checkModelHealth(model));
  return results;
}
