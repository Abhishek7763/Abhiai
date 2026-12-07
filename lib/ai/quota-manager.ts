import "server-only";

import { supabaseRest } from "@/lib/server/supabase-rest";

export type QuotaSnapshot = {
  userId: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
};

export async function getUserQuotaSnapshot(userId: string): Promise<QuotaSnapshot> {
  const rows = await supabaseRest<Array<{
    user_id: string | null;
    input_tokens: number;
    output_tokens: number;
  }>>({
    path: `usage_logs?user_id=eq.${encodeURIComponent(userId)}&select=user_id,input_tokens,output_tokens`,
  });

  return rows.reduce(
    (acc, row) => ({
      ...acc,
      inputTokens: acc.inputTokens + Number(row.input_tokens || 0),
      outputTokens: acc.outputTokens + Number(row.output_tokens || 0),
      totalTokens: acc.totalTokens + Number(row.input_tokens || 0) + Number(row.output_tokens || 0),
    }),
    { userId, inputTokens: 0, outputTokens: 0, totalTokens: 0, estimatedCostUsd: 0 },
  );
}
