import type { ModelDefinition, ModelGroup } from "./types";
import type { ProviderDefinition } from "./provider";

export const capabilityModels: ModelDefinition[] = [];

export const modelGroups: ModelGroup[] = [
  {
    id: "abhi-default",
    label: "AbhiAI Default",
    description: "Virtual general-purpose profile selected by the router.",
    members: [],
  },
  {
    id: "abhi-code",
    label: "AbhiCode",
    description: "Coding-focused model group.",
    members: [],
  },
  {
    id: "abhi-think",
    label: "AbhiThink",
    description: "Reasoning-focused model group.",
    members: [],
  },
  {
    id: "abhi-learn",
    label: "AbhiLearn",
    description: "Study and explanation-focused model group.",
    members: [],
  },
  {
    id: "abhi-vision",
    label: "AbhiVision",
    description: "Vision and document understanding group.",
    members: [],
  },
  {
    id: "abhi-research",
    label: "AbhiResearch",
    description: "Research and tool-using model group.",
    members: [],
  },
];

export const providers: ProviderDefinition[] = [];