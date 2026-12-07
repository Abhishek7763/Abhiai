import { redirect } from "next/navigation";
import { ChatShell } from "@/components/chat/chat-shell";
import { listConversations } from "@/lib/chat/service";
import { getCurrentUser } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const conversations = await listConversations();

  return (
    <ChatShell
      user={{ id: user.id, email: user.email ?? "" }}
      initialConversations={conversations}
    />
  );
}
