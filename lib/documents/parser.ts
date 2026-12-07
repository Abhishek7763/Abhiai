import "server-only";
import { OfficeParser } from "officeparser";
import xlsx from "node-xlsx";
import type { DocumentDetection, ParsedDocument } from "./types";

function textFromBinary(buffer: Buffer) { return buffer.toString("utf8").replace(/\u0000/g, "").trim(); }

export async function parseDocument(buffer: Buffer, detection: DocumentDetection): Promise<ParsedDocument> {
  if (!detection.supported) throw new Error("Unsupported document format.");
  if (detection.needsConversion) throw new Error(`Legacy .${detection.extension.toUpperCase()} files require a conversion worker before ingestion.`);

  if (["txt","json","xml","html"].includes(detection.type)) {
    return { text: textFromBinary(buffer), metadata: { parser:"native-text", type:detection.type }, tables:[], attachments:[], warnings:[] };
  }
  if (detection.type === "xls") {
    const sheets = xlsx.parse(buffer);
    const text = sheets.map((sheet) => [`[Sheet: ${sheet.name}]`, ...(sheet.data as unknown[][]).map((r)=>r.map((v)=>String(v ?? "")).join("\t"))].join("\n")).join("\n\n");
    return { text, metadata:{parser:"node-xlsx",sheetCount:sheets.length}, tables:sheets.map(s=>({title:s.name,rows:s.data as unknown[][]})), attachments:[], warnings:[] };
  }

  const ast = await OfficeParser.parseOffice(new Uint8Array(buffer), {
    fileType: detection.extension,
    ocr: detection.type === "pdf" || detection.type === "image",
    extractAttachments: true,
    ocrConfig: { preserveLayout: true },
  } as never);
  const rendered = await ast.to("text", { includeImages:true, textConfig:{ preserveLayout:true, renderNotes:true } } as never);
  const tables: Array<{ title?: string; rows: unknown[][] }> = [];
  const walk = (nodes: any[]) => {
    for (const node of nodes ?? []) {
      if (node?.type === "table") {
        const rows = (node.content ?? node.children ?? [])
          .filter((r: any) => r?.type === "row")
          .map((r: any) => (r.content ?? r.children ?? [])
            .filter((cell: any) => cell?.type === "cell")
            .map((cell: any) => String(cell.text ?? cell.content ?? "")));
        if (rows.length) tables.push({ title: node.metadata?.title, rows });
      }
      if (Array.isArray(node?.content)) walk(node.content);
      if (Array.isArray(node?.children)) walk(node.children);
    }
  };
  walk(Array.isArray((ast as any).content) ? (ast as any).content : []);

  const rawAttachments = Array.isArray((ast as any).attachments) ? (ast as any).attachments : [];
  const attachments = rawAttachments.map((a:any)=>({
    name:String(a.name ?? "attachment"), mimeType:String(a.mimeType ?? "application/octet-stream"),
    data:a.data ? Uint8Array.from(Buffer.from(a.data,"base64")) : new Uint8Array(),
    ...(a.ocrText ? {ocrText:String(a.ocrText)} : {}),
    ...(a.chartData ? {chartData:a.chartData} : {}),
  }));
  const warnings = Array.isArray((ast as any).warnings) ? (ast as any).warnings.map((w:any)=>String(w?.message ?? w)) : [];
  return {
    text:String((rendered as any).value ?? ""),
    metadata:{ parser:"officeparser", type:detection.type, title:(ast as any).metadata?.title ?? null, author:(ast as any).metadata?.author ?? null, pageCount:(ast as any).pages?.length ?? null },
    tables, attachments, warnings,
  };
}
