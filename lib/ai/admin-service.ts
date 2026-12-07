import "server-only";

import { supabaseRest } from "../server/supabase-rest";
import { getCurrentUser, requireAdmin } from "@/lib/supabase/auth";

export type AdminModelInput = {
  providerId: string;
  key: string;
  displayName: string;
  capabilities?: string[];
  contextWindow?: number;
  priority?: number;
  enabled?: boolean;
};

export async function assertAdmin() {
  await requireAdmin();
  const user = await getCurrentUser();
  if (!user) throw new Error("Authentication required.");
  return user;
}

export async function listAdminProviders() {
  await assertAdmin();
  return supabaseRest({ path: "providers?select=*&order=created_at.desc" });
}

export async function listAdminModels() {
  await assertAdmin();
  return supabaseRest({ path: "models?select=*&order=priority.asc,created_at.asc" });
}

export async function listAdminGroups() {
  await assertAdmin();
  return supabaseRest({ path: "model_groups?select=*&order=created_at.asc" });
}

export async function upsertModel(input: AdminModelInput) {
  const user = await assertAdmin();
  const result = await supabaseRest({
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

  await writeAuditLog(user.id, "model.upsert", "model", undefined, {
    provider_id: input.providerId,
    model_key: input.key,
  });

  return result;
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
