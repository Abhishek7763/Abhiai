export interface TokenBudget {
  maxInputTokens: number;
  maxOutputTokens: number;
}

export function getTokenBudget(complexity: "simple" | "normal" | "complex"): TokenBudget {
  if (complexity === "simple") {
    return { maxInputTokens: 3000, maxOutputTokens: 700 };
  }

  if (complexity === "normal") {
    return { maxInputTokens: 8000, maxOutputTokens: 1400 };
  }

  return { maxInputTokens: 16000, maxOutputTokens: 2400 };
}

export function trimText(input: string, maxCharacters: number): string {
  if (input.length <= maxCharacters) return input;
  return input.slice(0, maxCharacters) + "\n\n[Context trimmed by AbhiAI Token Optimizer]";
}