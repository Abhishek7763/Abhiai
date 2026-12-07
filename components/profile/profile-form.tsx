"use client";

import { FormEvent, useState } from "react";

export function ProfileForm({
  email,
  profile,
}: {
  email: string;
  profile: { display_name?: string | null; avatar_url?: string | null } | null;
}) {
  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? "");
  const [message, setMessage] = useState("");

  async function save(event: FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ display_name: displayName, avatar_url: avatarUrl || null }),
    });
    const data = await response.json();
    setMessage(response.ok ? "Profile saved." : (data.error ?? "Could not save profile."));
  }

  return (
    <main className="min-h-screen bg-[#050505] px-4 py-12 text-white">
      <div className="mx-auto max-w-lg rounded-3xl border border-white/10 bg-white/[0.03] p-7">
        <a href="/" className="text-sm text-white/45">← Back to AbhiAI</a>
        <h1 className="mt-5 text-2xl font-semibold">Profile</h1>
        <p className="mt-2 text-sm text-white/45">{email}</p>

        <form onSubmit={save} className="mt-7 space-y-4">
          <label className="block text-sm">
            Display name
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 outline-none"
            />
          </label>

          <label className="block text-sm">
            Avatar URL
            <input
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 outline-none"
            />
          </label>

          <button className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-black">Save profile</button>
          {message && <p className="text-sm text-white/55">{message}</p>}
        </form>
      </div>
    </main>
  );
}
