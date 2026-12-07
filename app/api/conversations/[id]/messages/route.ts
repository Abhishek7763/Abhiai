import { NextRequest, NextResponse } from "next/server";
import { getConversation, listMessages } from "@/lib/chat/service";
import { getCurrentUser } from "@/lib/supabase/auth";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const { id } = await params;
  const conversation = await getConversation(id);
  if (!conversation) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });

  return NextResponse.json({ messages: await listMessages(id) });
}
