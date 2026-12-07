import { NextRequest, NextResponse } from "next/server";
import {
  createConversation,
  deleteConversation,
  listConversations,
  updateConversationTitle,
} from "@/lib/chat/service";
import { getCurrentUser } from "@/lib/supabase/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  return NextResponse.json({ conversations: await listConversations() });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const conversation = await createConversation({
    title: typeof body.title === "string" ? body.title : undefined,
    modelGroupSlug: typeof body.modelGroupSlug === "string" ? body.modelGroupSlug : undefined,
  });

  return NextResponse.json({ conversation }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  if (typeof body.id !== "string" || typeof body.title !== "string") {
    return NextResponse.json({ error: "id and title are required." }, { status: 400 });
  }

  return NextResponse.json({
    conversation: await updateConversationTitle(body.id, body.title),
  });
}

export async function DELETE(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Conversation id is required." }, { status: 400 });

  await deleteConversation(id);
  return NextResponse.json({ ok: true });
}
