import type { Capability } from "./types";

export interface TaskProfile {
  capabilities: Capability[];
  complexity: "simple" | "normal" | "complex";
  maxOutputTokens: number;
}

const codingPattern = /\b(code|coding|debug|bug|typescript|javascript|python|sql|react|next\.js)\b/i;
const reasoningPattern = /\b(why|analyze|reason|compare|architecture|strategy|prove)\b/i;
const visionPattern = /\b(image|screenshot|photo|diagram|scan|pdf|document)\b/i;

export function analyzeTask(input: string): TaskProfile {
  const capabilities: Capability[] = ["chat"];

  if (codingPattern.test(input)) capabilities.push("coding");
  if (reasoningPattern.test(input)) capabilities.push("reasoning");
  if (visionPattern.test(input)) capabilities.push("vision", "documents");

  const complexity =
    input.length > 1600 || capabilities.includes("reasoning")
      ? "complex"
      : input.length > 400
        ? "normal"
        : "simple";

  return {
    capabilities: [...new Set(capabilities)],
    complexity,
    maxOutputTokens: complexity === "simple" ? 700 : complexity === "normal" ? 1400 : 2400,
  };
}