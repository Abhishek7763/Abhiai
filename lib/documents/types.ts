export type DocumentKind =
  | "pdf" | "doc" | "docx" | "txt" | "md" | "csv" | "xls" | "xlsx"
  | "ppt" | "pptx" | "json" | "xml" | "html" | "image" | "unknown";

export type DocumentInput = {
  name: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  text?: string | null;
};

export type DocumentChunk = {
  index: number;
  content: string;
  metadata: Record<string, unknown>;
};
