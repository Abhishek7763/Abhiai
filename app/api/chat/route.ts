import { NextRequest } from "next/server";
import {
  addMessage,
  getConversation,
  listMessages,
  updateMessageUsage,
} from "@/lib/chat/service";
import { streamProviderChat, type ChatMessage } from "@/lib/ai/server-provider";
import { routeModels } from "@/lib/ai/router-v2";
import { planRequest } from "@/lib/ai/runtime";
import { logUsage } from "@/lib/ai/usage-logger";
import { recordModelOutcome } from "@/lib/ai/health-checker";
import { buildContext } from "@/lib/ai/context-engine";
import { chooseMode, estimateCostUsd, estimateTokens, normalizeTokenMode } from "@/lib/ai/token-intelligence";
import { getCurrentUser } from "@/lib/supabase/auth";
import { retrieveKnowledge } from "@/lib/documents/rag";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ParsedUsage = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
};

function parseUsage(value: any): ParsedUsage | null {
  const usage = value?.usage;
  if (!usage || typeof usage !== "object") return null;

  const inputTokens = Number(usage.prompt_tokens ?? usage.input_tokens ?? 0);
  const outputTokens = Number(usage.completion_tokens ?? usage.output_tokens ?? 0);
  const totalTokens = Number(
    usage.total_tokens ?? inputTokens + outputTokens,
  );

  if (!Number.isFinite(inputTokens) || !Number.isFinite(outputTokens)) return null;
  if (inputTokens <= 0 && outputTokens <= 0 && totalTokens <= 0) return null;

  return {
    inputTokens: Math.max(0, Math.round(inputTokens)),
    outputTokens: Math.max(0, Math.round(outputTokens)),
    totalTokens: Math.max(0, Math.round(totalTokens)),
  };
}

export async function POST(request: NextRequest) {
  const started = Date.now();

  try {
    const user = await getCurrentUser();
    if (!user) {
      return Response.json({ error: "Authentication required." }, { status: 401 });
    }

    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (contentLength > 1_000_000) {
      return Response.json({ error: "Request payload is too large." }, { status: 413 });
    }

    const body = await request.json();
    const input = typeof body?.message === "string" ? body.message.trim() : "";
    if (input.length > 100_000) {
      return Response.json({ error: "Message is too long." }, { status: 413 });
    }
    const conversationId =
      typeof body?.conversationId === "string" ? body.conversationId : "";

    if (!input) return Response.json({ error: "Message is required." }, { status: 400 });
    if (!conversationId) {
      return Response.json({ error: "Conversation id is required." }, { status: 400 });
    }

    const conversation = await getConversation(conversationId);
    if (!conversation) {
      return Response.json({ error: "Conversation not found." }, { status: 404 });
    }

    const previous = await listMessages(conversationId);
    const userMessage = await addMessage({
      conversationId,
      role: "user",
      content: input,
    });

    const plan = planRequest(input);
    const requestedMode = normalizeTokenMode(body?.tokenMode);
    const workspaceId = typeof body?.workspaceId === "string" ? body.workspaceId : null;
    const documentIds = Array.isArray(body?.documentIds)
      ? body.documentIds.filter((id: unknown): id is string => typeof id === "string").slice(0, 50)
      : undefined;
    const mode = chooseMode(requestedMode, estimateTokens(input), plan.task.complexity);
    const estimatedInputTokens = estimateTokens(previous.map((m) => m.content).join("\\n") + "\\n" + input);
    const candidates = await routeModels(
      plan.task.capabilities,
      conversation.model_group_slug ?? plan.preferredGroup,
      4,
      { mode, estimatedInputTokens },
    );

    if (!candidates.length) {
      return Response.json(
        { error: "No compatible AI model is configured." },
        { status: 503 },
      );
    }

    const contextPlan = buildContext(
      previous.filter((message) => message.role !== "tool"),
      input,
      mode,
      candidates[0].model.contextWindow ?? 128000,
    );
    let knowledgeContext = "";
    let knowledgeSources: Array<{documentId:string;documentName:string;chunkIndex:number;similarity:number;page:number|null}> = [];
    try {
      const knowledge = await retrieveKnowledge({
        query: input,
        mode,
        workspaceId,
        documentIds,
        contextWindow: candidates[0].model.contextWindow ?? 128000,
      });
      knowledgeContext = knowledge.context;
      knowledgeSources = knowledge.chunks.map((chunk:any)=>({documentId:String(chunk.document_id),documentName:String(chunk.document_name??"document"),chunkIndex:Number(chunk.chunk_index??0),similarity:Number(chunk.similarity??0),page:chunk.metadata?.page??chunk.metadata?.pageNumber??null}));
    } catch {
      // Knowledge retrieval is optional; core chat must continue if the vector layer is unavailable.
    }

    const messages: ChatMessage[] = contextPlan.messages
      .filter((message) => message.role !== "tool")
      .map((message) => ({
        role: message.role === "system" ? "system" : message.role === "assistant" ? "assistant" : "user",
        content: message.content,
      }));
    if (knowledgeContext) {
      messages.unshift({
        role: "system",
        content:
          "Relevant private knowledge retrieved for this request. Use it when helpful and do not invent facts beyond it:\n\n" +
          knowledgeContext,
      });
    }
    messages.push({ role: "user", content: input });

    let selected:
      | {
          model: (typeof candidates)[number]["model"];
          reason: string;
          fallback: boolean;
          upstream: Awaited<ReturnType<typeof streamProviderChat>>;
        }
      | undefined;
    let lastError: unknown;

    for (const candidate of candidates) {
      const attemptStarted = Date.now();

      try {
        const upstream = await streamProviderChat(
          [
            {
              role: "system",
              content:
                "You are AbhiAI, an assistant created by Abhishek. Be helpful, accurate, and concise.",
            },
            ...messages,
          ],
          {
            baseUrl: candidate.model.baseUrl,
            apiKey: candidate.model.apiKey,
            model: candidate.model.modelKey,
            adapter: candidate.model.adapter,
          },
        );

        selected = { ...candidate, upstream };
        await recordModelOutcome(candidate.model, {
          healthy: true,
          latencyMs: Date.now() - attemptStarted,
          errorRate: 0,
        }).catch(() => undefined);
        break;
      } catch (error) {
        lastError = error;
        await recordModelOutcome(candidate.model, {
          healthy: false,
          latencyMs: Date.now() - attemptStarted,
          errorRate: 1,
        }).catch(() => undefined);
      }
    }

    if (!selected) {
      const message =
        lastError instanceof Error
          ? lastError.message
          : "All configured AI providers failed.";
      await logUsage({
        userId: user.id,
        status: "error",
        latencyMs: Date.now() - started,
      }).catch(() => undefined);
      return Response.json({ error: message }, { status: 503 });
    }

    const reader = selected.upstream.body.getReader();
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    let buffer = "";
    let assistantText = "";
    let usage: ParsedUsage | null = null;
    const selectedPricing = await (async () => {
      try {
        const { supabaseRest } = await import("@/lib/server/supabase-rest");
        const rows = await supabaseRest<Array<{input_usd_per_million:number|null;output_usd_per_million:number|null}>>({
          path: `model_pricing?model_id=eq.${encodeURIComponent(selected.model.id)}&select=input_usd_per_million,output_usd_per_million&limit=1`,
        });
        return rows[0] ? { input_usd_per_million: Number(rows[0].input_usd_per_million ?? 0), output_usd_per_million: Number(rows[0].output_usd_per_million ?? 0) } : { input_usd_per_million: 0, output_usd_per_million: 0 };
      } catch { return { input_usd_per_million: 0, output_usd_per_million: 0 }; }
    })();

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

                const parsed = parseUsage(json);
                if (parsed) usage = parsed;
              } catch {
                // Ignore malformed/incomplete provider frames and continue streaming.
              }
            }

            controller.enqueue(encoder.encode(chunk));
          }

          if (assistantText.trim()) {
            await addMessage({
              conversationId,
              role: "assistant",
              content: assistantText,
              modelId: selected.model.id,
              inputTokens: usage?.inputTokens ?? 0,
              outputTokens: usage?.outputTokens ?? 0,
            });
          }

          await updateMessageUsage(userMessage.id, {
            inputTokens: usage?.inputTokens ?? 0,
          }).catch(() => undefined);

          await logUsage({
            userId: user.id,
            modelId: selected.model.id,
            providerId: selected.model.providerId,
            inputTokens: usage?.inputTokens ?? 0,
            outputTokens: usage?.outputTokens ?? 0,
            latencyMs: Date.now() - started,
            status: "success",
            estimatedCostUsd: estimateCostUsd(usage?.inputTokens ?? contextPlan.estimatedTokens, usage?.outputTokens ?? 0, selectedPricing.input_usd_per_million, selectedPricing.output_usd_per_million),
            tokenMode: mode,
          }).catch(() => undefined);

          controller.close();
        } catch (error) {
          await recordModelOutcome(selected.model, {
            healthy: false,
            latencyMs: Date.now() - started,
            errorRate: 1,
          }).catch(() => undefined);

          await logUsage({
            userId: user.id,
            modelId: selected.model.id,
            providerId: selected.model.providerId,
            inputTokens: usage?.inputTokens ?? 0,
            outputTokens: usage?.outputTokens ?? 0,
            latencyMs: Date.now() - started,
            status: "error",
            tokenMode: mode,
          }).catch(() => undefined);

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
        "X-AbhiAI-Task": plan.task.capabilities.join(","),
        "X-AbhiAI-Complexity": plan.task.complexity,
        "X-AbhiAI-Model": selected.model.label,
        "X-AbhiAI-Provider": selected.model.providerName,
        "X-AbhiAI-Adapter": selected.model.adapter,
        "X-AbhiAI-Route": selected.reason,
        "X-AbhiAI-RAG-Sources": encodeURIComponent(JSON.stringify(knowledgeSources.slice(0,20))),
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected AI error.";
    return Response.json({ error: message }, { status: 500 });
  }
}
