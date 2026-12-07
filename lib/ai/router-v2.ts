import "server-only";

import { supabaseRest } from "@/lib/server/supabase-rest";
import type { Capability } from "./types";
import { getRuntimeModels, type RuntimeModel } from "./provider-registry";

type GroupRow = { id: string; slug: string; enabled: boolean };
type MemberRow = { group_id: string; model_id: string; priority: number };
type RouterSettingRow = { key: string; value: { max_retries?: number } };
type RoutingRuleRow = {
  id: string;
  name: string;
  enabled: boolean;
  required_capabilities: Capability[];
  preferred_group_id: string | null;
  max_input_tokens: number | null;
  max_output_tokens: number | null;
  priority: number;
};
type HealthRow = {
  model_id: string;
  healthy: boolean;
  latency_ms: number | null;
  error_rate: number;
};

export type RoutingDecision = {
  model: RuntimeModel;
  reason: string;
  fallback: boolean;
};

function score(model: RuntimeModel, health: HealthRow | undefined, memberPriority: number) {
  const healthPenalty = health && !health.healthy ? 10000 : 0;
  const latencyPenalty = health?.latency_ms ? Math.min(500, Math.floor(health.latency_ms / 10)) : 0;
  const errorPenalty = health?.error_rate ? Math.floor(health.error_rate * 1000) : 0;
  return model.priority + memberPriority + healthPenalty + latencyPenalty + errorPenalty;
}

export async function routeModels(
  required: Capability[],
  preferredGroup = "abhi-default",
  limit = 4,
  options?: { mode?: "saver" | "balanced" | "quality"; estimatedInputTokens?: number },
): Promise<RoutingDecision[]> {
  const [models, groups, members, health, settings, routingRules] = await Promise.all([
    getRuntimeModels(),
    supabaseRest<GroupRow[]>({
      path: "model_groups?enabled=eq.true&select=id,slug,enabled",
    }),
    supabaseRest<MemberRow[]>({
      path: "model_group_members?select=group_id,model_id,priority",
    }),
    supabaseRest<HealthRow[]>({
      path: "model_health?select=model_id,healthy,latency_ms,error_rate",
    }),
    supabaseRest<RouterSettingRow[]>({
      path: "system_settings?key=eq.router&select=key,value",
    }),
    supabaseRest<RoutingRuleRow[]>({
      path: "routing_rules?enabled=eq.true&select=*&order=priority.asc",
    }),
  ]);

  const maxRetries = Math.max(0, Math.min(5, Number(settings[0]?.value?.max_retries ?? 2)));
  const mode = options?.mode ?? "balanced";
  const estimatedInputTokens = options?.estimatedInputTokens ?? 0;
  const defaultGroup = groups.find((g) => g.slug === "abhi-default");
  const matchedRule = preferredGroup === "abhi-default"
    ? routingRules.find((rule) =>
        rule.required_capabilities.every((cap) => required.includes(cap)) &&
        (rule.max_input_tokens == null || estimatedInputTokens <= rule.max_input_tokens)
      )
    : null;
  const routedGroupId = matchedRule?.preferred_group_id ?? null;
  const group = groups.find((g) => g.slug === preferredGroup && (!routedGroupId || g.id === routedGroupId)) ??
    groups.find((g) => g.id === routedGroupId) ??
    defaultGroup;
  const healthMap = new Map(health.map((h) => [h.model_id, h]));
  const modelMap = new Map(models.map((m) => [m.id, m]));

  const groupCandidates = members
    .filter((m) => !group || m.group_id === group.id)
    .map((m) => ({ model: modelMap.get(m.model_id), memberPriority: m.priority }))
    .filter(
      (x): x is { model: RuntimeModel; memberPriority: number } => Boolean(x.model),
    )
    .filter((x) => required.every((cap) => x.model.capabilities.includes(cap)))
    .sort(
      (a, b) =>
        score(a.model, healthMap.get(a.model.id), a.memberPriority) -
        score(b.model, healthMap.get(b.model.id), b.memberPriority),
    );

  const modeAdjusted = (model: RuntimeModel) => {
    const capabilityPenalty = mode === "saver" && model.capabilities.includes("reasoning") ? 40 : 0;
    const qualityBonus = mode === "quality" && model.capabilities.includes("reasoning") ? -40 : 0;
    const contextPenalty = estimatedInputTokens > 0 && (model.contextWindow ?? 128000) < estimatedInputTokens ? 100000 : 0;
    return capabilityPenalty + qualityBonus + contextPenalty;
  };
  const rankedScore = (candidate: { model: RuntimeModel; memberPriority: number }) =>
    score(candidate.model, healthMap.get(candidate.model.id), candidate.memberPriority) + modeAdjusted(candidate.model);

  const globalCandidates = models
    .filter((m) => required.every((cap) => m.capabilities.includes(cap)))
    .sort(
      (a, b) =>
        rankedScore({ model: a, memberPriority: 0 }) -
        rankedScore({ model: b, memberPriority: 0 }),
    )
    .map((model) => ({ model, memberPriority: 0 }));

  const seen = new Set(groupCandidates.map((candidate) => candidate.model.id));
  groupCandidates.sort((a,b) => rankedScore(a) - rankedScore(b));
  const ranked = [
    ...groupCandidates,
    ...globalCandidates.filter((candidate) => !seen.has(candidate.model.id)),
  ];

  return ranked.slice(0, Math.min(Math.max(1, limit), maxRetries + 1)).map((candidate, index) => ({
    model: candidate.model,
    reason: groupCandidates.length && index < groupCandidates.length
      ? `group:${preferredGroup}:rank:${index + 1}:capability+priority+health`
      : `global-fallback:rank:${index + 1}:capability+priority+health`,
    fallback: index > 0,
  }));
}

export async function routeModel(
  required: Capability[],
  preferredGroup = "abhi-default",
  options?: { mode?: "saver" | "balanced" | "quality"; estimatedInputTokens?: number },
): Promise<RoutingDecision | null> {
  return (await routeModels(required, preferredGroup, 4, options))[0] ?? null;
}
