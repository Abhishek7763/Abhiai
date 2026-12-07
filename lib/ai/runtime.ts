import { analyzeTask } from "./task-analyzer";
import { getTokenBudget } from "./token-optimizer";

export function planRequest(input: string) {
  const task = analyzeTask(input);
  const budget = getTokenBudget(task.complexity);

  const preferredGroup =
    task.capabilities.includes("coding") ? "abhi-code" :
    task.capabilities.includes("reasoning") ? "abhi-think" :
    task.capabilities.includes("vision") || task.capabilities.includes("documents") ? "abhi-vision" :
    task.complexity === "simple" ? "abhi-fast" :
    "abhi-default";

  return { task, budget, preferredGroup };
}