import http from "node:http";

const port = Number(process.env.PORT ?? 8080);
const secret = process.env.ABHIAI_DOCUMENT_WORKER_SECRET;
const maxBodyBytes = 64 * 1024;

if (!secret) throw new Error("ABHIAI_DOCUMENT_WORKER_SECRET is required.");

type WorkerPayload = {
  messageId?: number;
  jobId?: string;
  documentId?: string;
  ownerId?: string;
};

function json(res: http.ServerResponse, status: number, body: Record<string, unknown>) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(body));
}

async function readJson(req: http.IncomingMessage): Promise<WorkerPayload> {
  const chunks: Buffer[] = [];
  let size = 0;

  for await (const chunk of req) {
    const buffer = Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBodyBytes) throw new Error("Request body is too large.");
    chunks.push(buffer);
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) throw new Error("Request body is required.");
  return JSON.parse(raw) as WorkerPayload;
}

async function processMessage(payload: {
  jobId: string;
  documentId: string;
  ownerId: string;
}) {
  const { processQueuedDocument } = await import("../lib/documents/service.ts");
  return processQueuedDocument(payload.documentId, payload.ownerId, payload.jobId);
}

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url ?? "/", "http://worker.local").pathname;

  if (req.method === "GET" && pathname === "/health") {
    json(res, 200, {
      status: "ok",
      service: "abhiai-document-worker",
      timestamp: new Date().toISOString(),
    });
    return;
  }

  if (req.method !== "POST" || pathname !== "/process") {
    json(res, 404, { error: "Not found." });
    return;
  }

  if (req.headers["x-abhi-worker-secret"] !== secret) {
    json(res, 401, { error: "Unauthorized." });
    return;
  }

  try {
    const body = await readJson(req);

    if (!body.jobId || !body.documentId || !body.ownerId) {
      json(res, 400, { error: "Invalid worker payload." });
      return;
    }

    const result = await processMessage({
      jobId: body.jobId,
      documentId: body.documentId,
      ownerId: body.ownerId,
    });

    json(res, 200, {
      processed: true,
      messageId: body.messageId ?? null,
      jobId: body.jobId,
      ...result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Worker failed.";
    json(res, 500, { processed: false, error: message });
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log("AbhiAI document worker listening on", port);
});

function shutdown(signal: string) {
  console.log("AbhiAI document worker shutting down:", signal);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));
