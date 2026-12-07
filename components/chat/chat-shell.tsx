"use client";

import { FormEvent, useState } from "react";

export function ChatShell() {
  const [input, setInput] = useState("");
  const [answer, setAnswer] = useState("");
  const [status, setStatus] = useState<"idle" | "streaming" | "error">("idle");

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = input.trim();
    if (!message || status === "streaming") return;

    setInput("");
    setAnswer("");
    setStatus("streaming");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });

      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "AI request failed.");
      }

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
              setAnswer((current) => current + delta);
            }
          } catch {
            // Ignore incomplete/non-JSON SSE frames.
          }
        }
      }

      setStatus("idle");
    } catch (error) {
      setStatus("error");
      setAnswer(error instanceof Error ? error.message : "Something went wrong.");
    }
  }

  return (
    <main className="min-h-screen bg-[#050505] text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-4 md:px-6">
        <header className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <p className="text-lg font-semibold tracking-tight">AbhiAI</p>
            <p className="text-xs text-white/45">Created by Abhishek</p>
          </div>
          <div className="rounded-full border border-white/10 px-3 py-1 text-xs text-white/55">
            AbhiAI Default
          </div>
        </header>

        <section className="flex flex-1 flex-col justify-center py-10">
          <div className="mx-auto w-full max-w-3xl">
            <p className="mb-3 text-sm text-white/40">
              {status === "streaming" ? "Thinking…" : "AI control system"}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight md:text-5xl">
              What can I help you build today?
            </h1>

            {answer && (
              <div className="mt-8 whitespace-pre-wrap rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm leading-7 text-white/80">
                {answer}
              </div>
            )}

            <form
              className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-2"
              onSubmit={sendMessage}
            >
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Message AbhiAI..."
                className="min-h-28 w-full resize-none bg-transparent p-3 text-sm outline-none placeholder:text-white/25"
              />
              <div className="flex items-center justify-between px-2 pb-1">
                <span className="text-xs text-white/30">
                  {status === "error"
                    ? "Provider error"
                    : "AI calls stay server-side."}
                </span>
                <button
                  type="submit"
                  disabled={!input.trim() || status === "streaming"}
                  className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-black disabled:cursor-not-allowed disabled:opacity-30"
                >
                  {status === "streaming" ? "Thinking…" : "Send"}
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
