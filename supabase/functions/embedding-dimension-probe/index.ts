import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const model = new Supabase.ai.Session("gte-small");

Deno.serve(async () => {
  const output = await model.run("AbhiAI embedding dimension probe", { mean_pool: true, normalize: true });
  const vector = Array.isArray(output) ? output : (output?.embedding ?? output);
  return Response.json({
    model: "gte-small",
    dimensions: Array.isArray(vector) ? vector.length : null,
    type: Array.isArray(vector) ? typeof vector[0] : typeof vector,
  });
});
