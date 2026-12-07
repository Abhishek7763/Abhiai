import type { DocumentKind } from "./types";

const extensionMap: Record<string, DocumentKind> = {
  pdf: "pdf", doc: "doc", docx: "docx", txt: "txt", md: "md",
  csv: "csv", xls: "xls", xlsx: "xlsx", ppt: "ppt", pptx: "pptx",
  json: "json", xml: "xml", html: "html", htm: "html",
  png: "image", jpg: "image", jpeg: "image", webp: "image", gif: "image",
};

export function detectDocumentKind(name: string, mimeType?: string | null): DocumentKind {
  const mime = (mimeType ?? "").toLowerCase();
  if (mime === "application/pdf") return "pdf";
  if (mime.includes("word")) return mime.includes("openxml") ? "docx" : "doc";
  if (mime.includes("spreadsheet")) return mime.includes("openxml") ? "xlsx" : "xls";
  if (mime.includes("presentation")) return mime.includes("openxml") ? "pptx" : "ppt";
  if (mime.startsWith("image/")) return "image";
  if (mime === "text/plain") return "txt";
  if (mime === "text/markdown") return "md";
  if (mime === "text/html") return "html";
  if (mime === "text/csv") return "csv";
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return extensionMap[ext] ?? "unknown";
}

export function supportsTextPipeline(kind: DocumentKind) {
  return ["txt", "md", "csv", "json", "xml", "html"].includes(kind);
}
