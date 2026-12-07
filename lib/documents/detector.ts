import "server-only";
import type { DocumentDetection, SupportedDocumentType } from "./types";

const mimeMap: Record<string, SupportedDocumentType> = {
  "application/pdf":"pdf","application/msword":"doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":"docx",
  "text/plain":"txt","text/markdown":"md","text/csv":"csv","application/vnd.ms-excel":"xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":"xlsx",
  "application/vnd.ms-powerpoint":"ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation":"pptx",
  "application/json":"json","application/xml":"xml","text/xml":"xml","text/html":"html",
  "image/png":"image","image/jpeg":"image","image/webp":"image","image/gif":"image",
};
const extMap: Record<string, SupportedDocumentType> = {
  pdf:"pdf",doc:"doc",docx:"docx",txt:"txt",md:"md",markdown:"md",csv:"csv",xls:"xls",xlsx:"xlsx",
  ppt:"ppt",pptx:"pptx",json:"json",xml:"xml",html:"html",htm:"html",png:"image",jpg:"image",jpeg:"image",webp:"image",gif:"image",
};
export function detectDocument(name: string, mimeType = ""): DocumentDetection {
  const extension = name.toLowerCase().split(".").pop() ?? "";
  const type = mimeMap[mimeType] ?? extMap[extension] ?? "unknown";
  return { type, mimeType: mimeType || "application/octet-stream", extension, supported: type !== "unknown", needsConversion: type === "doc" || type === "ppt" };
}
