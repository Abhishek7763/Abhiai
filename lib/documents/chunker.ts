import "server-only";
import type { DocumentChunk } from "./types";

export function chunkDocument(text: string, options?: { targetTokens?: number; overlapTokens?: number; metadata?: Record<string, unknown> }): DocumentChunk[] {
  const target = Math.max(200, options?.targetTokens ?? 650);
  const overlap = Math.max(0, Math.min(target - 50, options?.overlapTokens ?? 90));
  const chars = target * 4;
  const overlapChars = overlap * 4;
  const clean = text.replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").trim();
  if (!clean) return [];
  const chunks: DocumentChunk[] = [];
  let start = 0, index = 0;
  while (start < clean.length) {
    let end = Math.min(clean.length, start + chars);
    if (end < clean.length) {
      const boundary = Math.max(clean.lastIndexOf("\n\n", end), clean.lastIndexOf(". ", end));
      if (boundary > start + Math.floor(chars * 0.55)) end = boundary + (clean[boundary] === "." ? 1 : 2);
    }
    const content = clean.slice(start, end).trim();
    if (content) chunks.push({ index, content, metadata: { ...(options?.metadata ?? {}), chunkIndex: index } });
    index++;
    if (end >= clean.length) break;
    start = Math.max(0, end - overlapChars);
  }
  return chunks;
}


export function chunkDocumentByPages(
  text: string,
  options?: { targetTokens?: number; overlapTokens?: number; metadata?: Record<string, unknown> },
): DocumentChunk[] {
  const pages = text.split(/\f/g);
  if (pages.length <= 1) return chunkDocument(text, options);
  const chunks: DocumentChunk[] = [];
  for (let pageIndex = 0; pageIndex < pages.length; pageIndex++) {
    const pageText = pages[pageIndex]?.trim();
    if (!pageText) continue;
    const pageChunks = chunkDocument(pageText, {
      ...options,
      metadata: { ...(options?.metadata ?? {}), page: pageIndex + 1, pageNumber: pageIndex + 1 },
    });
    chunks.push(...pageChunks.map((chunk) => ({
      ...chunk,
      index: chunks.length + chunk.index,
      metadata: { ...chunk.metadata, page: pageIndex + 1, pageNumber: pageIndex + 1 },
    })));
  }
  return chunks;
}
