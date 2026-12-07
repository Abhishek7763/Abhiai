import "server-only";
import { createClient } from "@/lib/supabase/server";
import { embedTexts } from "./embeddings";
import { estimateTokens, getIntelligenceBudget, type TokenMode } from "@/lib/ai/token-intelligence";

export async function retrieveKnowledge(input:{query:string;mode:TokenMode;workspaceId?:string|null;documentIds?:string[];contextWindow:number}){
  const [embedding]=await embedTexts([input.query]);
  if(!embedding.length) return {chunks:[],context:"",estimatedTokens:0};
  const supabase=await createClient();
  const matchCount=input.mode==="saver"?4:input.mode==="quality"?10:7;
  const args={query_embedding:embedding,query_text:input.query,match_count:matchCount,filter_workspace_id:input.workspaceId??null,filter_document_ids:input.documentIds?.length?input.documentIds:null};
  const {data,error}=await supabase.rpc("hybrid_match_knowledge_chunks",args);
  if(error){
    const fallback=await supabase.rpc("match_knowledge_chunks",{query_embedding:embedding,match_count:matchCount,filter_workspace_id:input.workspaceId??null,filter_document_ids:input.documentIds?.length?input.documentIds:null});
    if(fallback.error)throw new Error(fallback.error.message);
    return pack(fallback.data??[],input);
  }
  return pack(data??[],input);
}

function pack(rows:any[],input:{mode:TokenMode;contextWindow:number}){
  const budget=getIntelligenceBudget(input.mode,"normal",input.contextWindow);
  const max=Math.floor(budget.maxInputTokens*0.35);
  let used=0;
  const selected=rows.filter((c:any)=>{const t=estimateTokens(String(c.content??""));if(used+t>max)return false;used+=t;return true;});
  const context=selected.map((c:any,i:number)=>{
    const page=c.metadata?.page??c.metadata?.pageNumber??null;
    const locator=page?" | page "+page:" | chunk "+(c.chunk_index??0);
    return "[Source "+(i+1)+": "+(c.document_name??"document")+locator+"]\n"+c.content;
  }).join("\n\n");
  return {chunks:selected,context,estimatedTokens:used};
}
