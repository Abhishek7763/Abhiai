import type { SupportedDocumentType } from "./types";
import { detectDocument } from "./detector";
export type DocumentKind = SupportedDocumentType;
export function detectDocumentKind(name:string,mimeType?:string|null):DocumentKind{
  return detectDocument(name,mimeType??"").type;
}
export function supportsTextPipeline(kind:DocumentKind){
  return ["txt","md","csv","json","xml","html"].includes(kind);
}
