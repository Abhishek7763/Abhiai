import { withSupabase } from "npm:@supabase/server@1";

type EmbeddingRequest = { input?: string | string[]; model?: string };
const model = new Supabase.ai.Session("gte-small");

export default {
  fetch: withSupabase({ auth: "secret" }, async (req) => {
    if (req.method !== "POST") return Response.json({ error: "Method not allowed." }, { status: 405 });
    let body: EmbeddingRequest;
    try { body = await req.json(); } catch { return Response.json({ error: "Invalid JSON body." }, { status: 400 }); }
    const inputs = Array.isArray(body.input)
      ? body.input.filter((value): value is string => typeof value === "string").slice(0, 16)
      : typeof body.input === "string" ? [body.input] : [];
    if (!inputs.length) return Response.json({ error: "input must contain text." }, { status: 400 });

    try {
      const data = [];
      for (let index = 0; index < inputs.length; index += 1) {
        const output = await model.run(inputs[index], { mean_pool: true, normalize: true });
        const embedding = Array.isArray(output) ? output : Array.isArray(output?.embedding) ? output.embedding : null;
        if (!embedding?.length) throw new Error("Embedding model returned an invalid vector.");
        data.push({ object: "embedding", index, embedding });
      }
      return Response.json({ object: "list", model: "gte-small", dimensions: data[0]?.embedding.length ?? 0, data });
    } catch (error) {
      return Response.json({ error: error instanceof Error ? error.message : "Embedding generation failed." }, { status: 500 });
    }
  }),
};