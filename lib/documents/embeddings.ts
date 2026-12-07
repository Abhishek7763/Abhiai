import "server-only";

type EmbeddingResponse = { data?: Array<{ embedding?: number[]; index?: number }> };
function config() {
  const baseUrl=process.env.ABHIAI_EMBEDDING_BASE_URL?.replace(/\/$/,""), apiKey=process.env.ABHIAI_EMBEDDING_API_KEY, model=process.env.ABHIAI_EMBEDDING_MODEL;
  return baseUrl && apiKey && model ? {baseUrl,apiKey,model} : null;
}
export async function embedTexts(texts:string[]):Promise<number[][]>{
  if(!texts.length) return [];
  const c=config(); if(!c) return [];
  const response=await fetch(c.baseUrl+"/embeddings",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+c.apiKey},body:JSON.stringify({model:c.model,input:texts}),cache:"no-store"});
  if(!response.ok) throw new Error("Embedding provider request failed.");
  const json=await response.json() as EmbeddingResponse;
  return (json.data??[]).sort((a,b)=>(a.index??0)-(b.index??0)).map(x=>x.embedding??[]);
}
export function embeddingConfigured(){return Boolean(config());}
