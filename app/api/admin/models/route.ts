import { NextRequest, NextResponse } from "next/server";
import { assertAdmin, listAdminModels, upsertModel, writeAuditLog } from "@/lib/ai/admin-service";

export async function GET(request: NextRequest) {
  try {
    await assertAdmin(request.headers.get("x-abhi-user-id") ?? undefined);
    return NextResponse.json(await listAdminModels());
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Forbidden" }, { status: 403 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = request.headers.get("x-abhi-user-id") ?? undefined;
    await assertAdmin(userId);
    const body = await request.json();
    const result = await upsertModel(body);
    if (userId) await writeAuditLog(userId, "model.create", "model", result?.[0]?.id, { modelKey: body.key });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Request failed" }, { status: 400 });
  }
}
