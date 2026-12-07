import { NextRequest } from "next/server";
import { streamProviderChat } from "@/lib/ai/server-provider";
import { routeModel } from "@/lib/ai/router-v2";
import { planRequest } from "@/lib/ai/runtime";
import { logUsage } from "@/lib/ai/usage-logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const started = Date.now();
  try {
    const body = await request.json();
    const input = typeof body?.message === "string" ? body.message.trim() : "";
    if (!input) return Response.json({ error: "Message is required." }, { status: 400 });

    const plan = planRequest(input);
    const decision = await routeModel(plan.task.capabilities, plan.preferredGroup);
    if (!decision) return Response.json({ error: "No compatible AI model is configured." }, { status: 503 });

    const upstream = await streamProviderChat(
      [
        { role: "system", content: "You are AbhiAI, an assistant created by Abhishek. Be helpful, accurate, and concise." },
        { role: "user", content: input },
      ],
      { baseUrl: decision.model.baseUrl, apiKey: decision.model.apiKey, model: decision.model.modelKey },
    );

    await logUsage({
      modelId: decision.model.id,
      providerId: decision.model.providerId,
      latencyMs: Date.now() - started,
      status: "success",
    }).catch(() => undefined);

    return new Response(upstream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-AbhiAI-Task": plan.task.type,
        "X-AbhiAI-Complexity": plan.task.complexity,
        "X-AbhiAI-Model": decision.model.label,
        "X-AbhiAI-Route": decision.reason,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected AI error.";
    return Response.json({ error: message }, { status: 500 });
  }
}