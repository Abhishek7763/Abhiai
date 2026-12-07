import "server-only";

export type SupportedDocumentType =
  | "pdf" | "doc" | "docx" | "txt" | "md" | "csv" | "xls" | "xlsx"
  | "ppt" | "pptx" | "json" | "xml" | "html" | "image" | "unknown";

export type DocumentDetection = {
  type: SupportedDocumentType;
  mimeType: string;
  extension: string;
  supported: boolean;
  needsConversion?: boolean;
};

export type ParsedDocument = {
  text: string;
  metadata: Record<string, unknown>;
  tables: Array<{ title?: string; rows: unknown[][] }>;
  attachments: Array<{ name: string; mimeType: string; data: Uint8Array; ocrText?: string; chartData?: unknown }>;
  warnings: string[];
};

export type DocumentChunk = {
  index: number;
  content: string;
  metadata: Record<string, unknown>;
};
