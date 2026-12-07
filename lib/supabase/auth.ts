import "server-only";

import { createClient } from "./server";
import { supabaseRest } from "@/lib/server/supabase-rest";

export async function getCurrentUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

export async function getCurrentClaims() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) return null;
  return data.claims;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Authentication required.");
  return user;
}

export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Authentication required.");

  const claims = await getCurrentClaims();
  const metadata = claims?.app_metadata;
  const claimRole =
    metadata && typeof metadata === "object"
      ? (metadata as Record<string, unknown>).role
      : null;

  if (claimRole === "admin" || claimRole === "owner") {
    return { user, claims, role: claimRole };
  }

  const rows = await supabaseRest<Array<{ user_id: string; role: "admin" | "owner" }>>({
    path: "admin_users?user_id=eq." + encodeURIComponent(user.id) + "&select=user_id,role&limit=1",
  });

  const row = rows[0];
  if (!row) throw new Error("Admin access required.");

  return { user, claims, role: row.role };
}
