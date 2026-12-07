import { NextResponse } from "next/server";

export async function GET() {
  const startedAt = Date.now();
  const hasSupabaseUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const hasSupabaseAnonKey = Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  return NextResponse.json(
    {
      status: hasSupabaseUrl && hasSupabaseAnonKey ? "ok" : "degraded",
      service: "abhiai",
      version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? "local",
      timestamp: new Date().toISOString(),
      checks: {
        runtime: "ok",
        supabase_configured: hasSupabaseUrl && hasSupabaseAnonKey,
      },
      latencyMs: Date.now() - startedAt,
    },
    { status: hasSupabaseUrl && hasSupabaseAnonKey ? 200 : 503 },
  );
}
