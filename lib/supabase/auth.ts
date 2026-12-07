import "server-only";

import { createClient } from "./server";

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
  const claims = await getCurrentClaims();
  const metadata = claims?.app_metadata;
  const role =
    metadata && typeof metadata === "object"
      ? (metadata as Record<string, unknown>).role
      : null;

  if (role !== "admin" && role !== "owner") {
    throw new Error("Admin access required.");
  }

  return { claims, role };
}
