import { NextResponse } from "next/server";
import { assertAdmin } from "@/lib/ai/admin-service";
import { checkAllModelHealth } from "@/lib/ai/health-checker";

export async function POST(request: Request) {
  try {
    await assertAdmin(request.headers.get("x-abhi-user-id") ?? undefined);
    return NextResponse.json({ results: await checkAllModelHealth() });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Request failed" }, { status: 400 });
  }
}
