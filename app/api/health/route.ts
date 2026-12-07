import { NextResponse } from "next/server";

export async function GET() {
  const startedAt = Date.now();
  const hasSupabaseUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const hasSupabasePublicKey = Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  return NextResponse.json(
    {
      status: hasSupabaseUrl && hasSupabasePublicKey ? "ok" : "degraded",
      service: "abhiai",
      version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? "local",
      timestamp: new Date().toISOString(),
      checks: {
        runtime: "ok",
        supabase_configured: hasSupabaseUrl && hasSupabasePublicKey,
      },
      latencyMs: Date.now() - startedAt,
    },
    { status: hasSupabaseUrl && hasSupabasePublicKey ? 200 : 503 },
  );
}
