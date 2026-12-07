import "server-only";
import { supabaseRest } from "@/lib/server/supabase-rest";

type EmbeddingResponse = { data?: Array<{ embedding?: number[]; index?: number }> };

type EmbeddingConfig = {base_url:string;model:string;secret_ref:string;dimensions:number|null;enabled:boolean};

async function config():Promise<{baseUrl:string;apiKey:string;model:string;dimensions:number|null}|null>{
  try{
    const rows=await supabaseRest<EmbeddingConfig[]>({
      path:"embedding_configs?enabled=eq.true&select=base_url,model,secret_ref,dimensions,enabled&order=updated_at.desc&limit=1"
    });
    const db=rows[0];
    if(db){
      const apiKey=process.env[db.secret_ref];
      if(apiKey) return {baseUrl:db.base_url.replace(/\/$/,""),apiKey,model:db.model,dimensions:db.dimensions};
    }
  }catch{}
  const baseUrl=process.env.ABHIAI_EMBEDDING_BASE_URL?.replace(/\/$/,"");
  const apiKey=process.env.ABHIAI_EMBEDDING_API_KEY;
  const model=process.env.ABHIAI_EMBEDDING_MODEL;
  return baseUrl&&apiKey&&model?{baseUrl,apiKey,model,dimensions:null}:null;
}

export async function embedTexts(texts:string[]):Promise<number[][]>{
  if(!texts.length)return [];
  const c=await config(); if(!c) throw new Error("Embedding provider is not configured.");
  const response=await fetch(c.baseUrl+"/embeddings",{
    method:"POST",
    headers:{"Content-Type":"application/json",apikey:c.apiKey,Authorization:"Bearer "+c.apiKey},
    body:JSON.stringify({model:c.model,input:texts}),
    cache:"no-store"
  });
  if(!response.ok)throw new Error("Embedding provider request failed.");
  const json=await response.json() as EmbeddingResponse;
  const vectors=(json.data??[]).sort((a,b)=>(a.index??0)-(b.index??0)).map(x=>x.embedding??[]);\n  if(vectors.length!==texts.length || vectors.some(v=>v.length===0)) throw new Error("Embedding provider returned an incomplete vector batch.");
  if(c.dimensions && vectors.some(v=>v.length!==c.dimensions)){
    throw new Error(`Embedding dimension mismatch: configured ${c.dimensions}.`);
  }
  return vectors;
}

export async function getEmbeddingConfig(){
  return config();
}

export async function embeddingConfigured(){
  return Boolean(await config());
}
