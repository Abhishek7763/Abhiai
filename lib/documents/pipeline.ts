import type { DocumentInput, DocumentChunk } from "./types";
import { chunkText } from "./chunker";
import { detectDocumentKind, supportsTextPipeline } from "./mime";

export type ParsedDocument = {
  kind: ReturnType<typeof detectDocumentKind>;
  text: string;
  chunks: DocumentChunk[];
  needsOcr: boolean;
  needsBinaryParser: boolean;
};

export async function parseDocument(input: DocumentInput): Promise<ParsedDocument> {
  const kind = detectDocumentKind(input.name, input.mimeType);
  const text = input.text?.trim() ?? "";

  return {
    kind,
    text,
    chunks: chunkText(text),
    needsOcr: kind === "pdf" || kind === "image",
    needsBinaryParser: !supportsTextPipeline(kind) && kind !== "image",
  };
}
