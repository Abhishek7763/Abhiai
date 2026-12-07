import type { DocumentChunk } from "./types";

export type ChunkOptions = {
  targetChars?: number;
  overlapChars?: number;
};

export function chunkText(text: string, options: ChunkOptions = {}): DocumentChunk[] {
  const target = Math.max(800, options.targetChars ?? 6000);
  const overlap = Math.min(Math.floor(target / 3), Math.max(0, options.overlapChars ?? 500));
  const normalized = text.replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").trim();
  if (!normalized) return [];

  const chunks: DocumentChunk[] = [];
  let start = 0;
  let index = 0;

  while (start < normalized.length) {
    let end = Math.min(normalized.length, start + target);
    if (end < normalized.length) {
      const boundary = normalized.lastIndexOf("\n\n", end);
      const sentence = normalized.lastIndexOf(". ", end);
      if (boundary > start + target * 0.55) end = boundary;
      else if (sentence > start + target * 0.65) end = sentence + 1;
    }
    const content = normalized.slice(start, end).trim();
    if (content) chunks.push({ index, content, metadata: { start, end, chars: content.length } });
    if (end >= normalized.length) break;
    start = Math.max(end - overlap, start + 1);
    index += 1;
  }

  return chunks;
}
