import { withSupabase } from "npm:@supabase/server@1";

type QueueMessage = {
  msg_id: number;
  read_ct: number;
  message: { job_id: string; document_id: string; owner_id: string };
};

const DEFAULT_BATCH = 5;
const MAX_BATCH = 10;
const DEFAULT_VISIBILITY = 120;
const MAX_VISIBILITY = 900;
const MAX_ATTEMPTS = 5;

function backoffSeconds(readCount: number) {
  return Math.min(900, 30 * (2 ** Math.max(0, readCount - 1)));
}

async function callWorker(workerUrl: string, workerSecret: string, payload: Record<string, unknown>) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90_000);
  try {
    return await fetch(workerUrl + "/process", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-abhi-worker-secret": workerSecret,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

export default {
  fetch: withSupabase({ auth: "secret" }, async (req, ctx) => {
    if (req.method !== "POST") {
      return Response.json({ error: "Method not allowed." }, { status: 405 });
    }

    const workerUrl = Deno.env.get("ABHIAI_WORKER_URL")?.replace(/\/$/, "");
    // Keep one canonical secret name across the Edge consumer and external worker.
    // The legacy name remains accepted during migration.
    const workerSecret =
      Deno.env.get("ABHIAI_DOCUMENT_WORKER_SECRET") ??
      Deno.env.get("ABHIAI_WORKER_SECRET");

    if (!workerUrl || !workerSecret) {
      return Response.json({ error: "Worker configuration is missing." }, { status: 503 });
    }

    const url = new URL(req.url);
    const batchSize = Math.min(
      Math.max(Number(url.searchParams.get("batch") ?? DEFAULT_BATCH), 1),
      MAX_BATCH,
    );
    const visibility = Math.min(
      Math.max(Number(url.searchParams.get("visibility") ?? DEFAULT_VISIBILITY), 30),
      MAX_VISIBILITY,
    );

    const { data: messages, error } = await ctx.supabaseAdmin.rpc(
      "read_document_ingestion_messages",
      {
        visibility_timeout_seconds: visibility,
        batch_size: batchSize,
      },
    );

    if (error) return Response.json({ error: error.message }, { status: 500 });

    const results: Array<Record<string, unknown>> = [];

    for (const row of (messages ?? []) as QueueMessage[]) {
      const payload = row.message;

      try {
        const response = await callWorker(workerUrl, workerSecret, {
          messageId: row.msg_id,
          jobId: payload.job_id,
          documentId: payload.document_id,
          ownerId: payload.owner_id,
        });

        if (!response.ok) {
          const body = await response.text().catch(() => "");

          if (row.read_ct >= MAX_ATTEMPTS) {
            const { error: archiveError } = await ctx.supabaseAdmin.rpc(
              "archive_document_ingestion_message",
              { message_id: row.msg_id },
            );
            results.push({
              messageId: row.msg_id,
              status: "archived",
              readCount: row.read_ct,
              error: body || response.statusText,
              archiveError: archiveError?.message ?? null,
            });
          } else {
            const delay = backoffSeconds(row.read_ct);
            const { error: retryError } = await ctx.supabaseAdmin.rpc(
              "set_document_ingestion_visibility",
              {
                message_id: row.msg_id,
                visibility_seconds: delay,
              },
            );
            results.push({
              messageId: row.msg_id,
              status: "retry",
              readCount: row.read_ct,
              retryInSeconds: delay,
              error: body || response.statusText,
              retryError: retryError?.message ?? null,
            });
          }
          continue;
        }

        const { error: deleteError } = await ctx.supabaseAdmin.rpc(
          "delete_document_ingestion_message",
          { message_id: row.msg_id },
        );

        results.push({
          messageId: row.msg_id,
          status: deleteError ? "processed_delete_failed" : "completed",
          error: deleteError?.message ?? null,
        });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.name === "AbortError"
              ? "Worker request timed out."
              : error.message
            : "Worker request failed.";

        if (row.read_ct >= MAX_ATTEMPTS) {
          const { error: archiveError } = await ctx.supabaseAdmin.rpc(
            "archive_document_ingestion_message",
            { message_id: row.msg_id },
          );
          results.push({
            messageId: row.msg_id,
            status: "archived",
            readCount: row.read_ct,
            error: message,
            archiveError: archiveError?.message ?? null,
          });
        } else {
          const delay = backoffSeconds(row.read_ct);
          const { error: retryError } = await ctx.supabaseAdmin.rpc(
            "set_document_ingestion_visibility",
            {
              message_id: row.msg_id,
              visibility_seconds: delay,
            },
          );
          results.push({
            messageId: row.msg_id,
            status: "retry",
            readCount: row.read_ct,
            retryInSeconds: delay,
            error: message,
            retryError: retryError?.message ?? null,
          });
        }
      }
    }

    return Response.json({
      processed: results.length,
      batchSize,
      visibility,
      results,
    });
  }),
};
