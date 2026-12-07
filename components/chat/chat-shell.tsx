"use client";

import { useState } from "react";

export function ChatShell() {
  const [input, setInput] = useState("");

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
            <p className="mb-3 text-sm text-white/40">AI control system</p>
            <h1 className="text-3xl font-semibold tracking-tight md:text-5xl">
              What can I help you build today?
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-white/50">
              Modular foundation for chat, routing, documents, voice, vision, tools and memory.
            </p>

            <form
              className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-2"
              onSubmit={(event) => {
                event.preventDefault();
                setInput("");
              }}
            >
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Message AbhiAI..."
                className="min-h-28 w-full resize-none bg-transparent p-3 text-sm outline-none placeholder:text-white/25"
              />
              <div className="flex items-center justify-between px-2 pb-1">
                <span className="text-xs text-white/30">AI calls will be server-side.</span>
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-black disabled:cursor-not-allowed disabled:opacity-30"
                >
                  Send
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}