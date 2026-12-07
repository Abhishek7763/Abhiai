import { analyzeTask } from "./task-analyzer";
import { getTokenBudget } from "./token-optimizer";
import { selectModel } from "./router";
import { capabilityModels } from "./catalog";

export function planRequest(input: string) {
  const task = analyzeTask(input);
  const budget = getTokenBudget(task.complexity);
  const model = selectModel(capabilityModels, task.capabilities);

  return {
    task,
    budget,
    model,
    needsProvider: Boolean(model),
  };
}