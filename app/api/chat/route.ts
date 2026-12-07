import { NextRequest } from "next/server";
import { addMessage, getConversation, listMessages } from "@/lib/chat/service";
import { streamProviderChat } from "@/lib/ai/server-provider";
import { routeModel } from "@/lib/ai/router-v2";
import { planRequest } from "@/lib/ai/runtime";
import { logUsage } from "@/lib/ai/usage-logger";
import { getCurrentUser } from "@/lib/supabase/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const started = Date.now();

  try {
    const user = await getCurrentUser();
    if (!user) return Response.json({ error: "Authentication required." }, { status: 401 });

    const body = await request.json();
    const input = typeof body?.message === "string" ? body.message.trim() : "";
    const conversationId =
      typeof body?.conversationId === "string" ? body.conversationId : "";

    if (!input) return Response.json({ error: "Message is required." }, { status: 400 });
    if (!conversationId) {
      return Response.json({ error: "Conversation id is required." }, { status: 400 });
    }

    const conversation = await getConversation(conversationId);
    if (!conversation) return Response.json({ error: "Conversation not found." }, { status: 404 });

    const previous = await listMessages(conversationId);
    await addMessage({ conversationId, role: "user", content: input });

    const plan = planRequest(input);
    const decision = await routeModel(plan.task.capabilities, conversation.model_group_slug ?? plan.preferredGroup);
    if (!decision) return Response.json({ error: "No compatible AI model is configured." }, { status: 503 });

    const messages = previous
      .filter((message) => message.role !== "tool")
      .slice(-30)
      .map((message) => ({ role: message.role === "system" ? "system" : message.role, content: message.content }));

    messages.push({ role: "user", content: input });

    const upstream = await streamProviderChat(
      [
        { role: "system", content: "You are AbhiAI, an assistant created by Abhishek. Be helpful, accurate, and concise." },
        ...messages,
      ],
      { baseUrl: decision.model.baseUrl, apiKey: decision.model.apiKey, model: decision.model.modelKey },
    );

    const reader = upstream.getReader();
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    let buffer = "";
    let assistantText = "";

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            buffer += chunk;

            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";

            for (const line of lines) {
              if (!line.startsWith("data:")) continue;
              const payload = line.slice(5).trim();
              if (!payload || payload === "[DONE]") continue;

              try {
                const json = JSON.parse(payload);
                const delta = json.choices?.[0]?.delta?.content;
                if (typeof delta === "string") assistantText += delta;
              } catch {
                // Keep streaming even when an upstream frame is incomplete.
              }
            }

            controller.enqueue(encoder.encode(chunk));
          }

          if (assistantText.trim()) {
            await addMessage({
              conversationId,
              role: "assistant",
              content: assistantText,
              modelId: decision.model.id,
            });
          }

          await logUsage({
            userId: user.id,
            modelId: decision.model.id,
            providerId: decision.model.providerId,
            latencyMs: Date.now() - started,
            status: "success",
          }).catch(() => undefined);

          controller.close();
        } catch (error) {
          controller.error(error);
        }
      },
    });

    return new Response(stream, {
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
