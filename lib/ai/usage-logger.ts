import "server-only";

import { supabaseRest } from "@/lib/server/supabase-rest";

export async function logUsage(input: {
  userId?: string;
  modelId?: string;
  providerId?: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs?: number;
  status: "success" | "error";
  estimatedCostUsd?: number;
  tokenMode?: "saver" | "balanced" | "quality";
}) {
  await supabaseRest({
    path: "usage_logs",
    method: "POST",
    body: {
      user_id: input.userId ?? null,
      model_id: input.modelId ?? null,
      provider_id: input.providerId ?? null,
      input_tokens: input.inputTokens ?? 0,
      output_tokens: input.outputTokens ?? 0,
      latency_ms: input.latencyMs ?? null,
      status: input.status,
      estimated_cost_usd: input.estimatedCostUsd ?? 0,
    },
  });
}
