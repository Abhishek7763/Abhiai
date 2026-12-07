import http from "node:http";

const port = Number(process.env.PORT ?? 8080);
const secret = process.env.ABHIAI_DOCUMENT_WORKER_SECRET;

if (!secret) throw new Error("ABHIAI_DOCUMENT_WORKER_SECRET is required.");

async function processMessage(payload: {
  jobId: string;
  documentId: string;
  ownerId: string;
}) {
  const { processQueuedDocument } = await import("../lib/documents/service.ts");
  return processQueuedDocument(payload.documentId, payload.ownerId, payload.jobId);
}

const server = http.createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/process") {
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "Not found." }));
    return;
  }

  if (req.headers["x-abhi-worker-secret"] !== secret) {
    res.writeHead(401, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "Unauthorized." }));
    return;
  }

  try {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(Buffer.from(chunk));
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
      messageId?: number;
      jobId?: string;
      documentId?: string;
      ownerId?: string;
    };

    if (!body.jobId || !body.documentId || !body.ownerId) {
      res.writeHead(400, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "Invalid worker payload." }));
      return;
    }

    const result = await processMessage({
      jobId: body.jobId,
      documentId: body.documentId,
      ownerId: body.ownerId,
    });

    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({
      processed: true,
      messageId: body.messageId ?? null,
      jobId: body.jobId,
      ...result,
    }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Worker failed.";
    res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ processed: false, error: message }));
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log("AbhiAI document worker listening on", port);
});
