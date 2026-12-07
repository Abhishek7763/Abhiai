import { getIntelligenceBudget, type TokenMode } from "./token-intelligence";

export interface TokenBudget {
  maxInputTokens: number;
  maxOutputTokens: number;
  reserveTokens: number;
}

export function getTokenBudget(
  complexity: "simple" | "normal" | "complex",
  mode: TokenMode = "balanced",
): TokenBudget {
  return getIntelligenceBudget(mode, complexity);
}

export function trimText(input: string, maxCharacters: number): string {
  if (input.length <= maxCharacters) return input;
  return input.slice(0, maxCharacters) + "\n\n[Context trimmed by AbhiAI Token Optimizer]";
}
