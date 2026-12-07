import "server-only";

import { supabaseRest } from "@/lib/server/supabase-rest";
import { requireAdmin } from "@/lib/supabase/auth";

export async function assertAdmin() {
  return requireAdmin();
}

export async function listProviders() {
  await assertAdmin();
  return supabaseRest({ path: "providers?select=*&order=created_at.desc" });
}

export async function listProviderKeys() {
  await assertAdmin();
  return supabaseRest({ path: "provider_keys?select=id,provider_id,label,secret_ref,enabled,created_at,updated_at&order=created_at.desc" });
}

export async function listModels() {
  await assertAdmin();
  return supabaseRest({ path: "models?select=*&order=priority.asc,created_at.asc" });
}

export async function listGroups() {
  await assertAdmin();
  return supabaseRest({
    path: "model_groups?select=*,model_group_members(group_id,model_id,priority)&order=created_at.asc",
  });
}

export async function listRoutingRules() {
  await assertAdmin();
  return supabaseRest({
    path: "routing_rules?select=*&order=priority.asc,created_at.asc",
  });
}

export async function listHealth() {
  await assertAdmin();
  return supabaseRest({
    path: "model_health?select=*&order=healthy.desc,latency_ms.asc",
  });
}

export async function listAuditLogs() {
  await assertAdmin();
  return supabaseRest({
    path: "audit_logs?select=*&order=created_at.desc&limit=100",
  });
}

export async function createProvider(input: {
  name: string;
  slug: string;
  kind: "gateway" | "api-key" | "custom";
  baseUrl?: string | null;
  enabled?: boolean;
}) {
  const { user } = await assertAdmin();
  const result = await supabaseRest<Array<{ id: string }>>({
    path: "providers",
    method: "POST",
    body: {
      name: input.name.trim(),
      slug: input.slug.trim().toLowerCase(),
      kind: input.kind,
      base_url: input.baseUrl?.trim() || null,
      enabled: input.enabled ?? true,
    },
  });
  await audit(user.id, "provider.create", "provider", result?.[0]?.id, { slug: input.slug });
  return result;
}

export async function createProviderKey(input: {
  providerId: string;
  label: string;
  secretRef: string;
  enabled?: boolean;
}) {
  const { user } = await assertAdmin();
  const result = await supabaseRest<Array<{ id: string }>>({
    path: "provider_keys",
    method: "POST",
    body: {
      provider_id: input.providerId,
      label: input.label.trim(),
      secret_ref: input.secretRef.trim(),
      enabled: input.enabled ?? true,
    },
  });
  await audit(user.id, "provider_key.create", "provider_key", result?.[0]?.id, {
    provider_id: input.providerId,
    secret_ref: input.secretRef,
  });
  return result;
}

export async function createModel(input: {
  providerId: string;
  modelKey: string;
  label: string;
  capabilities: string[];
  contextWindow?: number | null;
  priority?: number;
  enabled?: boolean;
}) {
  const { user } = await assertAdmin();
  const result = await supabaseRest<Array<{ id: string }>>({
    path: "models",
    method: "POST",
    body: {
      provider_id: input.providerId,
      model_key: input.modelKey.trim(),
      label: input.label.trim(),
      capabilities: input.capabilities,
      context_window: input.contextWindow ?? null,
      priority: input.priority ?? 100,
      enabled: input.enabled ?? true,
    },
  });
  await audit(user.id, "model.create", "model", result?.[0]?.id, {
    provider_id: input.providerId,
    model_key: input.modelKey,
  });
  return result;
}

export async function createGroup(input: {
  slug: string;
  label: string;
  description?: string;
  enabled?: boolean;
}) {
  const { user } = await assertAdmin();
  const result = await supabaseRest<Array<{ id: string }>>({
    path: "model_groups",
    method: "POST",
    body: {
      slug: input.slug.trim().toLowerCase(),
      label: input.label.trim(),
      description: input.description?.trim() || null,
      enabled: input.enabled ?? true,
    },
  });
  await audit(user.id, "model_group.create", "model_group", result?.[0]?.id, { slug: input.slug });
  return result;
}

export async function addGroupMember(input: {
  groupId: string;
  modelId: string;
  priority?: number;
}) {
  const { user } = await assertAdmin();
  const result = await supabaseRest<Array<{ id: string }>>({
    path: "model_group_members",
    method: "POST",
    body: {
      group_id: input.groupId,
      model_id: input.modelId,
      priority: input.priority ?? 100,
    },
  });
  await audit(user.id, "model_group.member_add", "model_group", input.groupId, {
    model_id: input.modelId,
  });
  return result;
}

export async function createRoutingRule(input: {
  name: string;
  requiredCapabilities: string[];
  preferredGroupId?: string | null;
  maxInputTokens?: number | null;
  maxOutputTokens?: number | null;
  priority?: number;
  enabled?: boolean;
}) {
  const { user } = await assertAdmin();
  const result = await supabaseRest<Array<{ id: string }>>({
    path: "routing_rules",
    method: "POST",
    body: {
      name: input.name.trim(),
      required_capabilities: input.requiredCapabilities,
      preferred_group_id: input.preferredGroupId ?? null,
      max_input_tokens: input.maxInputTokens ?? null,
      max_output_tokens: input.maxOutputTokens ?? null,
      priority: input.priority ?? 100,
      enabled: input.enabled ?? true,
    },
  });
  await audit(user.id, "routing_rule.create", "routing_rule", result?.[0]?.id, {
    name: input.name,
  });
  return result;
}

async function audit(
  userId: string,
  action: string,
  resourceType: string,
  resourceId?: string,
  metadata: Record<string, unknown> = {},
) {
  return supabaseRest({
    path: "audit_logs",
    method: "POST",
    body: {
      actor_user_id: userId,
      action,
      resource_type: resourceType,
      resource_id: resourceId ?? null,
      metadata,
    },
  });
}


export async function updateAdminResource(resource: string, id: string, values: Record<string, unknown>) {
  const { user } = await assertAdmin();
  const allowed: Record<string, string> = {
    provider: "providers",
    provider_key: "provider_keys",
    model: "models",
    group: "model_groups",
    routing_rule: "routing_rules",
    health: "model_health",
  };
  const table = allowed[resource];
  if (!table) throw new Error("Unsupported admin resource.");

  const result = await supabaseRest<Array<{ id: string }>>({
    path: table + "?id=eq." + encodeURIComponent(id),
    method: "PATCH",
    body: values,
  });

  await audit(user.id, resource + ".update", resource, id, values);
  return result;
}

export async function deleteAdminResource(resource: string, id: string) {
  const { user } = await assertAdmin();
  const allowed: Record<string, string> = {
    provider: "providers",
    provider_key: "provider_keys",
    model: "models",
    group: "model_groups",
    routing_rule: "routing_rules",
    health: "model_health",
  };
  const table = allowed[resource];
  if (!table) throw new Error("Unsupported admin resource.");

  const result = await supabaseRest<Array<{ id: string }>>({
    path: table + "?id=eq." + encodeURIComponent(id),
    method: "DELETE",
  });

  await audit(user.id, resource + ".delete", resource, id);
  return result;
}

export async function upsertHealth(input: {
  modelId: string;
  healthy: boolean;
  latencyMs?: number | null;
  errorRate?: number;
}) {
  const { user } = await assertAdmin();
  const result = await supabaseRest<Array<{ model_id: string }>>({
    path: "model_health",
    method: "POST",
    body: {
      model_id: input.modelId,
      healthy: input.healthy,
      latency_ms: input.latencyMs ?? null,
      error_rate: input.errorRate ?? 0,
      last_checked_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    prefer: "resolution=merge-duplicates,return=representation",
  });
  await audit(user.id, "model_health.update", "model_health", input.modelId, input);
  return result;
}
