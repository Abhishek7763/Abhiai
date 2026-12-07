import "server-only";

export type OcrRequest={buffer:Buffer;mimeType:string;fileName:string};
export type OcrResult={text:string;confidence?:number;provider:string;warnings:string[]};
export interface OcrAdapter{supports(mimeType:string):boolean;extract(request:OcrRequest):Promise<OcrResult>}
export const officeParserOcrAdapter:OcrAdapter={supports(mimeType){return mimeType.startsWith("image/")||mimeType==="application/pdf";},async extract(){return {text:"",provider:"officeparser-ingestion-path",warnings:["OCR is executed by the document parser for supported scanned PDF/image inputs."]};}};
