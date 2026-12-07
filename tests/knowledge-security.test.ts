import {describe,expect,it} from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("knowledge security contract",()=>{
  const migration=fs.readFileSync(path.resolve(process.cwd(),"supabase/migrations/20261207190000_document_intelligence.sql"),"utf8");
  const production=fs.readFileSync(path.resolve(process.cwd(),"supabase/migrations/20261207200000_knowledge_workspace_production.sql"),"utf8");

  it("keeps vector retrieval security invoker and grants it only to authenticated",()=>{
    expect(migration).toContain("security invoker");
    expect(migration).toContain("grant execute on function public.match_knowledge_chunks");
    expect(migration).toContain("to authenticated");
    expect(migration).toContain("revoke all on function public.match_knowledge_chunks");
  });

  it("enables RLS on all knowledge tables",()=>{
    expect(migration).toContain("alter table public.knowledge_workspaces enable row level security");
    expect(migration).toContain("alter table public.knowledge_workspace_members enable row level security");
    expect(migration).toContain("alter table public.knowledge_documents enable row level security");
    expect(migration).toContain("alter table public.knowledge_chunks enable row level security");
  });

  it("keeps embedding secrets as references rather than raw keys",()=>{
    expect(production).toContain("secret_ref text not null");
    expect(production).not.toContain("api_key text");
  });
});
