import "server-only";

import { supabaseRest } from "@/lib/server/supabase-rest";
import type { Capability } from "./types";
import { getRuntimeModels, type RuntimeModel } from "./provider-registry";

type GroupRow = { id:string; slug:string; enabled:boolean };
type MemberRow = { group_id:string; model_id:string; priority:number };
type HealthRow = { model_id:string; healthy:boolean; latency_ms:number|null; error_rate:number };

export type RoutingDecision = {
  model: RuntimeModel;
  reason: string;
  fallback: boolean;
};

function score(model: RuntimeModel, health: HealthRow|undefined, memberPriority:number) {
  const healthPenalty = health && !health.healthy ? 10000 : 0;
  const latencyPenalty = health?.latency_ms ? Math.min(500, Math.floor(health.latency_ms / 10)) : 0;
  const errorPenalty = health?.error_rate ? Math.floor(health.error_rate * 1000) : 0;
  return model.priority + memberPriority + healthPenalty + latencyPenalty + errorPenalty;
}

export async function routeModel(required: Capability[], preferredGroup = "abhi-default"): Promise<RoutingDecision|null> {
  const [models, groups, members, health] = await Promise.all([
    getRuntimeModels(),
    supabaseRest<GroupRow[]>("model_groups?enabled=eq.true&select=id,slug,enabled"),
    supabaseRest<MemberRow[]>("model_group_members?select=group_id,model_id,priority"),
    supabaseRest<HealthRow[]>("model_health?select=model_id,healthy,latency_ms,error_rate"),
  ]);

  const group = groups.find((g) => g.slug === preferredGroup) ?? groups.find((g) => g.slug === "abhi-default");
  const healthMap = new Map(health.map((h) => [h.model_id, h]));
  const modelMap = new Map(models.map((m) => [m.id, m]));

  const candidates = members
    .filter((m) => !group || m.group_id === group.id)
    .map((m) => ({ model: modelMap.get(m.model_id), memberPriority: m.priority }))
    .filter((x): x is {model:RuntimeModel; memberPriority:number} => Boolean(x.model))
    .filter((x) => required.every((cap) => x.model.capabilities.includes(cap)));

  const ranked = candidates
    .sort((a,b) => score(a.model, healthMap.get(a.model.id), a.memberPriority) - score(b.model, healthMap.get(b.model.id), b.memberPriority));

  if (ranked[0]) return { model: ranked[0].model, reason: "capability+priority+health", fallback: false };

  const fallback = models
    .filter((m) => required.every((cap) => m.capabilities.includes(cap)))
    .sort((a,b) => a.priority - b.priority)[0];

  return fallback ? { model:fallback, reason:"global capability fallback", fallback:true } : null;
}
