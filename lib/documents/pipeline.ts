import { chunkDocument } from "./chunker";
import { detectDocumentKind, supportsTextPipeline } from "./mime";
import type { DocumentChunk } from "./types";

export type ParsedPipelineDocument = {
  kind: ReturnType<typeof detectDocumentKind>;
  text: string;
  chunks: DocumentChunk[];
  needsOcr: boolean;
  needsBinaryParser: boolean;
};

export async function parsePipelineDocument(input:{name:string;mimeType?:string|null;text?:string|null}):Promise<ParsedPipelineDocument>{
  const kind=detectDocumentKind(input.name,input.mimeType);
  const text=input.text?.trim()??"";
  return {
    kind,text,chunks:chunkDocument(text),
    needsOcr:kind==="pdf"||kind==="image",
    needsBinaryParser:!supportsTextPipeline(kind)&&kind!=="image",
  };
}
