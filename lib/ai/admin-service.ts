import "server-only";

import { supabaseRest } from "../server/supabase-rest";

export type AdminModelInput = {
  providerId: string;
  key: string;
  displayName: string;
  capabilities?: string[];
  contextWindow?: number;
  priority?: number;
  enabled?: boolean;
};

export async function assertAdmin(userId?: string) {
  if (!userId) throw new Error("Authentication required.");
  const rows = await supabaseRest<Array<{ user_id: string; role: "admin" | "owner" }>>({
    path: "admin_users?user_id=eq." + encodeURIComponent(userId) + "&select=user_id,role&limit=1",
  });
  if (!rows[0]) throw new Error("Admin access required.");
  return rows[0];
}

export async function listAdminProviders() {
  return supabaseRest({ path: "providers?select=*&order=created_at.desc" });
}

export async function listAdminModels() {
  return supabaseRest({ path: "models?select=*&order=priority.asc,created_at.asc" });
}

export async function listAdminGroups() {
  return supabaseRest({ path: "model_groups?select=*&order=created_at.asc" });
}

export async function upsertModel(input: AdminModelInput) {
  return supabaseRest({
    path: "models",
    method: "POST",
    body: {
      provider_id: input.providerId,
      model_key: input.key,
      label: input.displayName,
      capabilities: input.capabilities ?? [],
      context_window: input.contextWindow ?? 128000,
      priority: input.priority ?? 100,
      enabled: input.enabled ?? true,
    },
    prefer: "resolution=merge-duplicates,return=representation",
  });
}

export async function writeAuditLog(
  actorUserId: string,
  action: string,
  resourceType: string,
  resourceId?: string,
  metadata: Record<string, unknown> = {},
) {
  return supabaseRest({
    path: "audit_logs",
    method: "POST",
    body: {
      actor_user_id: actorUserId,
      action,
      resource_type: resourceType,
      resource_id: resourceId ?? null,
      metadata,
    },
  });
}
