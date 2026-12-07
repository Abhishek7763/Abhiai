import { describe, expect, it } from "vitest";
import { detectDocument } from "@/lib/documents/detector";
import { chunkDocument, chunkDocumentByPages } from "@/lib/documents/chunker";

describe("document intelligence",()=>{
  it("detects supported formats from MIME and extension",()=>{
    expect(detectDocument("report.pdf","application/pdf").type).toBe("pdf");
    expect(detectDocument("data.xlsx").type).toBe("xlsx");
    expect(detectDocument("photo.png","image/png").type).toBe("image");
    expect(detectDocument("notes.md").type).toBe("md");
    expect(detectDocument("legacy.doc").needsConversion).toBe(true);
  });

  it("chunks large content with bounded overlap",()=>{
    const text=Array.from({length:120},(_,i)=>"Paragraph "+i+" contains useful knowledge.").join("\n\n");
    const chunks=chunkDocument(text,{targetTokens:200,overlapTokens:30});
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every(c=>c.content.length>0)).toBe(true);
    expect(chunks[0].metadata.chunkIndex).toBe(0);
    expect(chunks[chunks.length-1].index).toBe(chunks.length-1);
  });

  it("preserves page metadata when page boundaries are available",()=>{
    const chunks=chunkDocumentByPages("Page one content.\fPage two content.",{targetTokens:200,overlapTokens:0});
    expect(chunks.length).toBe(2);
    expect(chunks[0].metadata.page).toBe(1);
    expect(chunks[1].metadata.page).toBe(2);
    expect(chunks[1].metadata.pageNumber).toBe(2);
  });
});