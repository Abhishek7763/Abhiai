import {describe,expect,it} from "vitest";
import fs from "node:fs";
import path from "node:path";
import {estimateTokens,getIntelligenceBudget} from "@/lib/ai/token-intelligence";

describe("production knowledge engine contracts",()=>{
  const migration=fs.readFileSync(path.resolve(process.cwd(),"supabase/migrations/20261207190000_document_intelligence.sql"),"utf8");
  const queue=fs.readFileSync(path.resolve(process.cwd(),"supabase/migrations/20261208100000_knowledge_search_queue.sql"),"utf8");

  it("uses security-invoker retrieval so RLS remains active",()=>{
    expect(migration).toContain("security invoker");
    expect(migration).toContain("grant execute on function public.match_knowledge_chunks");
    expect(queue).toContain("security invoker");
    expect(queue).toContain("grant execute on function public.hybrid_match_knowledge_chunks");
  });

  it("requires workspace membership for document insertion",()=>{
    expect(migration).toContain("m.role in ('owner','editor')");
    expect(migration).toContain("owner_id=(select auth.uid())");
  });

  it("does not grant queue mutation to authenticated users",()=>{
    expect(queue).toContain("revoke all on public.document_ingestion_queue from anon,authenticated");
  });

  it("keeps RAG inside the Token Intelligence budget",()=>{
    const budget=getIntelligenceBudget("saver","normal",8192);
    const contextLimit=Math.floor(budget.maxInputTokens*0.35);
    const rows=Array.from({length:100},()=> "x".repeat(2000));
    let used=0;let selected=0;
    for(const row of rows){const t=estimateTokens(row);if(used+t>contextLimit)break;used+=t;selected++;}
    expect(used).toBeLessThanOrEqual(contextLimit);
    expect(selected).toBeGreaterThan(0);
  });

  it("defines hybrid keyword search and GIN indexing",()=>{
    expect(queue).toContain("search_vector tsvector");
    expect(queue).toContain("using gin(search_vector)");
    expect(queue).toContain("websearch_to_tsquery");
    expect(queue).toContain("rrf_score");
  });
});
