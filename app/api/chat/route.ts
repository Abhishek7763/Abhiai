import { NextRequest } from "next/server";
import { streamProviderChat } from "@/lib/ai/server-provider";
import { selectRuntimeModel } from "@/lib/ai/provider-registry";
import { planRequest } from "@/lib/ai/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = typeof body?.message === "string" ? body.message.trim() : "";

    if (!input) {
      return Response.json({ error: "Message is required." }, { status: 400 });
    }

    const plan = planRequest(input);
    const runtimeModel = await selectRuntimeModel(plan.task.capabilities);

    const upstream = await streamProviderChat(
      [
        {
          role: "system",
          content:
            "You are AbhiAI, an assistant created by Abhishek. Be helpful, accurate, and concise.",
        },
        { role: "user", content: input },
      ],
      runtimeModel
        ? {
            baseUrl: runtimeModel.baseUrl,
            apiKey: runtimeModel.apiKey,
            model: runtimeModel.modelKey,
          }
        : undefined,
    );

    return new Response(upstream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-AbhiAI-Task": plan.task.type,
        "X-AbhiAI-Complexity": plan.task.complexity,
        "X-AbhiAI-Model": runtimeModel?.label ?? "server-fallback",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected AI error.";
    return Response.json({ error: message }, { status: 500 });
  }
}
