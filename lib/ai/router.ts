import type { Capability, ModelDefinition } from "./types";

export function selectModel(
  models: ModelDefinition[],
  required: Capability[] = ["chat"],
): ModelDefinition | null {
  return models
    .filter((model) => model.enabled && required.every((capability) => model.capabilities.includes(capability)))
    .sort((a, b) => a.priority - b.priority)[0] ?? null;
}