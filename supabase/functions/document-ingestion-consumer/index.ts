import { withSupabase } from "npm:@supabase/server@1";

type QueueMessage = {
  msg_id: number;
  read_ct: number;
  message: { job_id: string; document_id: string; owner_id: string };
};

export default {
  fetch: withSupabase({ auth: "secret" }, async (req, ctx) => {
    if (req.method !== "POST") return Response.json({ error: "Method not allowed." }, { status: 405 });

    const workerUrl = Deno.env.get("ABHIAI_WORKER_URL")?.replace(/\/$/, "");
    const workerSecret = Deno.env.get("ABHIAI_WORKER_SECRET");
    if (!workerUrl || !workerSecret) {
      return Response.json({ error: "Worker configuration is missing." }, { status: 503 });
    }

    const batchSize = Math.min(Math.max(Number(new URL(req.url).searchParams.get("batch") ?? "5"), 1), 10);
    const visibility = Math.min(Math.max(Number(new URL(req.url).searchParams.get("visibility") ?? "120"), 30), 900);

    const { data: messages, error } = await ctx.supabaseAdmin.rpc("read_document_ingestion_messages", {
      visibility_timeout_seconds: visibility,
      batch_size: batchSize,
    });
    if (error) return Response.json({ error: error.message }, { status: 500 });

    const results: Array<Record<string, unknown>> = [];

    for (const row of (messages ?? []) as QueueMessage[]) {
      const payload = row.message;
      try {
        const response = await fetch(workerUrl, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-abhi-worker-secret": workerSecret,
          },
          body: JSON.stringify({
            messageId: row.msg_id,
            jobId: payload.job_id,
            documentId: payload.document_id,
            ownerId: payload.owner_id,
          }),
        });

        if (!response.ok) {
          const body = await response.text().catch(() => "");
          if (row.read_ct >= 5) {
            const { error: archiveError } = await ctx.supabaseAdmin.rpc("archive_document_ingestion_message", {
              message_id: row.msg_id,
            });
            results.push({ messageId: row.msg_id, status: "archived", error: body || response.statusText, archiveError: archiveError?.message ?? null });
          } else {
            await ctx.supabaseAdmin.rpc("set_document_ingestion_visibility", {
              message_id: row.msg_id,
              visibility_seconds: Math.min(900, 30 * (2 ** Math.max(0, row.read_ct - 1))),
            });
            results.push({ messageId: row.msg_id, status: "retry", error: body || response.statusText, readCount: row.read_ct });
          }
          continue;
        }

        const { error: deleteError } = await ctx.supabaseAdmin.rpc("delete_document_ingestion_message", {
          message_id: row.msg_id,
        });
        results.push({ messageId: row.msg_id, status: deleteError ? "processed_delete_failed" : "completed", error: deleteError?.message ?? null });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Worker request failed.";
        if (row.read_ct >= 5) {
          await ctx.supabaseAdmin.rpc("archive_document_ingestion_message", { message_id: row.msg_id });
          results.push({ messageId: row.msg_id, status: "archived", error: message });
        } else {
          await ctx.supabaseAdmin.rpc("set_document_ingestion_visibility", {
            message_id: row.msg_id,
            visibility_seconds: Math.min(900, 30 * (2 ** Math.max(0, row.read_ct - 1))),
          });
          results.push({ messageId: row.msg_id, status: "retry", error: message, readCount: row.read_ct });
        }
      }
    }

    return Response.json({ processed: results.length, results });
  }),
};