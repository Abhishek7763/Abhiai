import "server-only";
import { createClient } from "@/lib/supabase/server";
import { embedTexts } from "./embeddings";
import { estimateTokens, getIntelligenceBudget, type TokenMode } from "@/lib/ai/token-intelligence";

export async function retrieveKnowledge(input:{query:string;mode:TokenMode;workspaceId?:string|null;documentIds?:string[];contextWindow:number}){
  const [embedding]=await embedTexts([input.query]);
  if(!embedding.length) return {chunks:[],context:"",estimatedTokens:0};
  const supabase=await createClient();
  const {data,error}=await supabase.rpc("match_knowledge_chunks",{
    query_embedding:embedding,match_count:input.mode==="saver"?4:input.mode==="quality"?10:7,
    filter_workspace_id:input.workspaceId??null,filter_document_ids:input.documentIds?.length?input.documentIds:null
  });
  if(error) throw new Error(error.message);
  const budget=getIntelligenceBudget(input.mode,"normal",input.contextWindow);
  let used=0;
  const selected=(data??[]).filter((c:any)=>{const t=estimateTokens(String(c.content??""));if(used+t>Math.floor(budget.maxInputTokens*.35))return false;used+=t;return true;});
  const context=selected.map((c:any,i:number)=>`[Source ${i+1}: ${c.document_name??"document"} | chunk ${c.chunk_index??0}]\n${c.content}`).join("\n\n");
  return {chunks:selected,context,estimatedTokens:used};
}
