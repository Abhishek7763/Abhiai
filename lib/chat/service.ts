import "server-only";

import { createClient } from "@/lib/supabase/server";

export type Conversation = {
  id: string;
  user_id: string;
  title: string | null;
  model_group_slug: string | null;
  created_at: string;
  updated_at: string;
};

export type Message = {
  id: string;
  conversation_id: string;
  user_id: string;
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  model_id: string | null;
  input_tokens: number;
  output_tokens: number;
  created_at: string;
};

export async function listConversations(limit = 50) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data ?? []) as Conversation[];
}

export async function getConversation(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data ?? null) as Conversation | null;
}

export async function listMessages(conversationId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as Message[];
}

export async function createConversation(input: {
  title?: string;
  modelGroupSlug?: string;
}) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Authentication required.");

  const { data, error } = await supabase
    .from("conversations")
    .insert({
      user_id: auth.user.id,
      title: input.title ?? "New conversation",
      model_group_slug: input.modelGroupSlug ?? "abhi-default",
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as Conversation;
}

export async function addMessage(input: {
  conversationId: string;
  role: Message["role"];
  content: string;
  modelId?: string | null;
  inputTokens?: number;
  outputTokens?: number;
}) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Authentication required.");

  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: input.conversationId,
      user_id: auth.user.id,
      role: input.role,
      content: input.content,
      model_id: input.modelId ?? null,
      input_tokens: input.inputTokens ?? 0,
      output_tokens: input.outputTokens ?? 0,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  await supabase
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", input.conversationId);

  return data as Message;
}

export async function updateConversationTitle(id: string, title: string) {
  const supabase = await createClient();
  const clean = title.trim().slice(0, 120) || "New conversation";

  const { data, error } = await supabase
    .from("conversations")
    .update({ title: clean, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as Conversation;
}

export async function deleteConversation(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("conversations").delete().eq("id", id);
  if (error) throw new Error(error.message);
}


export async function updateMessageUsage(
  id: string,
  input: { inputTokens?: number; outputTokens?: number },
) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("messages")
    .update({
      input_tokens: input.inputTokens ?? 0,
      output_tokens: input.outputTokens ?? 0,
    })
    .eq("id", id);

  if (error) throw new Error(error.message);
}
