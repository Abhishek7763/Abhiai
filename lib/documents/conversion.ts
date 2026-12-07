import "server-only";
export type ConversionFormat="doc"|"ppt";
export type ConversionJob={documentId:string;sourceFormat:ConversionFormat;targetFormat:"docx"|"pptx";status:"queued"|"processing"|"completed"|"failed";error?:string};
export interface LegacyOfficeConverter{supports(format:string):boolean;convert(input:{buffer:Buffer;format:ConversionFormat}):Promise<{buffer:Buffer;targetFormat:"docx"|"pptx"}>}
export const legacyOfficeConversionAdapter:LegacyOfficeConverter={supports(format){return format==="doc"||format==="ppt";},async convert(){throw new Error("Legacy Office conversion worker is not configured.");}};
