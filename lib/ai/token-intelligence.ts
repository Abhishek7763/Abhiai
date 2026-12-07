import "server-only";

export type TokenMode = "saver" | "balanced" | "quality";

export type TokenBudget = {
  maxInputTokens: number;
  maxOutputTokens: number;
  reserveTokens: number;
};

const BASE: Record<TokenMode, Record<"simple"|"normal"|"complex", TokenBudget>> = {
  saver: {
    simple: { maxInputTokens: 1800, maxOutputTokens: 450, reserveTokens: 150 },
    normal: { maxInputTokens: 4500, maxOutputTokens: 900, reserveTokens: 250 },
    complex: { maxInputTokens: 9000, maxOutputTokens: 1600, reserveTokens: 400 },
  },
  balanced: {
    simple: { maxInputTokens: 3000, maxOutputTokens: 700, reserveTokens: 250 },
    normal: { maxInputTokens: 8000, maxOutputTokens: 1400, reserveTokens: 500 },
    complex: { maxInputTokens: 16000, maxOutputTokens: 2400, reserveTokens: 800 },
  },
  quality: {
    simple: { maxInputTokens: 5000, maxOutputTokens: 1000, reserveTokens: 350 },
    normal: { maxInputTokens: 12000, maxOutputTokens: 2200, reserveTokens: 700 },
    complex: { maxInputTokens: 24000, maxOutputTokens: 4000, reserveTokens: 1200 },
  },
};

export function normalizeTokenMode(value: unknown): TokenMode {
  return value === "saver" || value === "quality" ? value : "balanced";
}

export function getIntelligenceBudget(
  mode: TokenMode,
  complexity: "simple"|"normal"|"complex",
  contextWindow = 128000,
): TokenBudget {
  const budget = BASE[mode][complexity];
  const safeInput = Math.max(256, Math.min(budget.maxInputTokens, Math.floor(contextWindow * 0.75)));
  return { ...budget, maxInputTokens: safeInput };
}

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

export function estimateCostUsd(
  inputTokens: number,
  outputTokens: number,
  inputUsdPerMillion = 0,
  outputUsdPerMillion = 0,
) {
  return (inputTokens / 1_000_000) * inputUsdPerMillion +
    (outputTokens / 1_000_000) * outputUsdPerMillion;
}

export function chooseMode(
  requested: TokenMode,
  estimatedInputTokens: number,
  complexity: "simple"|"normal"|"complex",
): TokenMode {
  if (requested !== "balanced") return requested;
  if (complexity === "simple" && estimatedInputTokens < 1200) return "saver";
  if (complexity === "complex" && estimatedInputTokens > 12000) return "quality";
  return "balanced";
}
