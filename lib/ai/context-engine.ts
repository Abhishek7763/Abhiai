import "server-only";

import type { Message } from "@/lib/chat/service";
import { estimateTokens, type TokenMode, getIntelligenceBudget } from "./token-intelligence";

export type ContextPlan = {
  messages: Message[];
  estimatedTokens: number;
  summarized: boolean;
  droppedMessages: number;
};

export function buildContext(
  history: Message[],
  currentInput: string,
  mode: TokenMode,
  contextWindow: number,
): ContextPlan {
  const complexity = currentInput.length > 12000 ? "complex" : currentInput.length > 2500 ? "normal" : "simple";
  const budget = getIntelligenceBudget(mode, complexity, contextWindow);
  const currentTokens = estimateTokens(currentInput);
  const selected: Message[] = [];
  let used = currentTokens;
  let droppedMessages = 0;

  for (let i = history.length - 1; i >= 0; i--) {
    const message = history[i];
    const tokens = estimateTokens(message.content);
    if (used + tokens > budget.maxInputTokens) {
      droppedMessages++;
      continue;
    }
    selected.unshift(message);
    used += tokens;
  }

  return {
    messages: selected,
    estimatedTokens: used,
    summarized: false,
    droppedMessages,
  };
}
