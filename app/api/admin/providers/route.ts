import { NextRequest, NextResponse } from "next/server";
import { assertAdmin, listAdminProviders, writeAuditLog } from "@/lib/ai/admin-service";

export async function GET(request: NextRequest) {
  try {
    const userId = request.headers.get("x-abhi-user-id") ?? undefined;
    await assertAdmin(userId);
    return NextResponse.json(await listAdminProviders());
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Forbidden" }, { status: 403 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = request.headers.get("x-abhi-user-id") ?? undefined;
    await assertAdmin(userId);
    const body = await request.json();
    if (!body.name || !body.slug || !body.baseUrl) return NextResponse.json({ error: "name, slug and baseUrl are required" }, { status: 400 });
    const result = await fetch(process.env.SUPABASE_URL!.replace(/\/$/, "") + "/rest/v1/providers", {
      method: "POST",
      headers: {
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
        Authorization: "Bearer " + process.env.SUPABASE_SERVICE_ROLE_KEY!,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify({
        name: body.name,
        slug: body.slug,
        base_url: body.baseUrl,
        enabled: body.enabled ?? true,
      }),
      cache: "no-store",
    });
    if (!result.ok) throw new Error((await result.text()).slice(0, 400));
    const created = await result.json();
    if (userId) await writeAuditLog(userId, "provider.create", "provider", created?.[0]?.id, { slug: body.slug });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Request failed" }, { status: 400 });
  }
}
