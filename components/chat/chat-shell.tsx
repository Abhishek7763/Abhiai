"use client";

import { FormEvent, useEffect, useState } from "react";
import { KnowledgePicker } from "@/components/knowledge/knowledge-picker";

type Conversation = {
  id: string;
  title: string | null;
  model_group_slug: string | null;
  created_at: string;
  updated_at: string;
};

type Message = {
  id: string;
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  sources?: Array<{documentId:string;documentName:string;chunkIndex:number;similarity:number;page:number|null}>;
};

export function ChatShell({
  user,
  initialConversations,
}: {
  user: { id: string; email: string };
  initialConversations: Conversation[];
}) {
  const [conversations, setConversations] = useState(initialConversations);
  const [activeId, setActiveId] = useState<string | null>(initialConversations[0]?.id ?? null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"idle" | "streaming" | "error">("idle");
  const [error, setError] = useState("");
  const [knowledgeWorkspaceId, setKnowledgeWorkspaceId] = useState<string | null>(null);
  const [knowledgeDocumentIds, setKnowledgeDocumentIds] = useState<string[]>([]);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }

    fetch("/api/conversations/" + activeId + "/messages")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.messages)) setMessages(data.messages);
      })
      .catch(() => setError("Could not load conversation."));
  }, [activeId]);

  async function newConversation() {
    const response = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "New conversation", modelGroupSlug: "abhi-default" }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error ?? "Could not create conversation.");
      return;
    }

    setConversations((current) => [data.conversation, ...current]);
    setActiveId(data.conversation.id);
    setMessages([]);
    setError("");
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = input.trim();
    if (!message || status === "streaming") return;

    let conversationId = activeId;
    if (!conversationId) {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: message.slice(0, 60), modelGroupSlug: "abhi-default" }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Could not create conversation.");
        return;
      }
      conversationId = data.conversation.id;
      setConversations((current) => [data.conversation, ...current]);
      setActiveId(conversationId);
    }

    setInput("");
    setError("");
    setStatus("streaming");
    setMessages((current) => [
      ...current,
      { id: "local-user-" + Date.now(), role: "user", content: message },
      { id: "local-assistant-" + Date.now(), role: "assistant", content: "" },
    ]);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, conversationId, workspaceId: knowledgeWorkspaceId, documentIds: knowledgeDocumentIds }),
      });

      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "AI request failed.");
      }

      const sourceHeader = response.headers.get("X-AbhiAI-RAG-Sources");
      let ragSources: Message["sources"] = [];
      if (sourceHeader) { try { ragSources = JSON.parse(decodeURIComponent(sourceHeader)); } catch {} }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;

          try {
            const json = JSON.parse(payload);
            const delta = json.choices?.[0]?.delta?.content;
            if (typeof delta === "string") {
              setMessages((current) => {
                const copy = [...current];
                const last = copy.length - 1;
                if (last >= 0 && copy[last].role === "assistant") {
                  copy[last] = { ...copy[last], content: copy[last].content + delta };
                }
                return copy;
              });
            }
          } catch {
            // Ignore non-JSON SSE frames.
          }
        }
      }

      setMessages((current) => { const copy=[...current]; const last=copy.length-1; if(last>=0 && copy[last].role==="assistant") copy[last]={...copy[last],sources:ragSources}; return copy; });

      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === conversationId
            ? { ...conversation, updated_at: new Date().toISOString(), title: conversation.title === "New conversation" ? message.slice(0, 60) : conversation.title }
            : conversation,
        ),
      );
      setStatus("idle");
    } catch (error) {
      setStatus("error");
      setError(error instanceof Error ? error.message : "Something went wrong.");
    }
  }

  async function signOut() {
    await fetch("/auth/signout", { method: "POST" });
  }

  return (
    <main className="min-h-screen bg-[#050505] text-white">
      <div className="flex min-h-screen">
        <aside className="hidden w-72 shrink-0 border-r border-white/10 bg-black/20 p-4 md:flex md:flex-col">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold">AbhiAI</p>
              <p className="text-xs text-white/40">Created by Abhishek</p>
            </div>
            <button onClick={newConversation} className="rounded-lg border border-white/10 px-2 py-1 text-xs">+</button>
          </div>

          <button
            onClick={newConversation}
            className="mt-6 rounded-xl border border-white/10 px-3 py-2 text-left text-sm hover:bg-white/5"
          >
            + New conversation
          </button>

          <div className="mt-4 flex-1 space-y-1 overflow-y-auto">
            {conversations.map((conversation) => (
              <button
                key={conversation.id}
                onClick={() => setActiveId(conversation.id)}
                className={"w-full truncate rounded-xl px-3 py-2 text-left text-sm " + (activeId === conversation.id ? "bg-white/10" : "text-white/60 hover:bg-white/5")}
              >
                {conversation.title || "New conversation"}
              </button>
            ))}
          </div>

          <div className="border-t border-white/10 pt-4">
            <p className="truncate text-xs text-white/40">{user.email}</p>
            <button onClick={signOut} className="mt-2 text-xs text-white/55 hover:text-white">Sign out</button>
          </div>
        </aside>

        <section className="mx-auto flex min-h-screen w-full max-w-4xl flex-1 flex-col px-4 py-4 md:px-8">
          <header className="flex items-center justify-between border-b border-white/10 pb-4">
            <div>
              <p className="text-lg font-semibold">AbhiAI</p>
              <p className="text-xs text-white/40">Your AI control system</p>
            </div>
            <div className="rounded-full border border-white/10 px-3 py-1 text-xs text-white/55">
              AbhiAI Default
            </div>
          </header>

          <div className="flex-1 space-y-5 overflow-y-auto py-8">
            {messages.length === 0 && (
              <div className="flex min-h-[50vh] items-center justify-center text-center">
                <div>
                  <p className="text-sm text-white/40">Welcome back</p>
                  <h1 className="mt-2 text-3xl font-semibold">What can I help you build today?</h1>
                </div>
              </div>
            )}

            {messages.map((message) => (
              <div key={message.id} className={message.role === "user" ? "ml-auto max-w-2xl rounded-2xl bg-white/10 p-4" : "max-w-3xl rounded-2xl border border-white/10 bg-white/[0.03] p-4"}>
                <p className="mb-2 text-xs uppercase tracking-wide text-white/30">{message.role}</p>
                <div className="whitespace-pre-wrap text-sm leading-7 text-white/80">{message.content}</div>
                {message.sources?.length ? <div className="mt-3 flex flex-wrap gap-2">{message.sources.map((source)=><a key={source.documentId+"-"+source.chunkIndex} href={"/knowledge/documents/"+source.documentId+"?chunk="+source.chunkIndex} className="rounded-full border border-white/10 px-2 py-1 text-[11px] text-white/45 hover:bg-white/5 hover:text-white">{source.documentName} · {source.page ? "page "+source.page : "chunk "+(source.chunkIndex+1)}</a>)}</div> : null}
              </div>
            ))}
          </div>

          <form className="rounded-2xl border border-white/10 bg-white/[0.03] p-2" onSubmit={sendMessage}>
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Message AbhiAI..."
              className="min-h-24 w-full resize-none bg-transparent p-3 text-sm outline-none placeholder:text-white/25"
            />
            <div className="flex items-center justify-between px-2 pb-1">
              <div className="flex items-center gap-2"><KnowledgePicker onChange={(workspaceId,documentIds)=>{setKnowledgeWorkspaceId(workspaceId);setKnowledgeDocumentIds(documentIds)}} /><span className="text-xs text-white/35">{error || (status === "streaming" ? "Thinking…" : "AI calls stay server-side.")}</span></div>
              <button disabled={!input.trim() || status === "streaming"} className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-black disabled:opacity-30">
                {status === "streaming" ? "Thinking…" : "Send"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
