import "server-only";
import { supabaseRest } from "@/lib/server/supabase-rest";
import { requireAdmin } from "@/lib/supabase/auth";

export async function listEmbeddingConfigs(){
  await requireAdmin();
  return supabaseRest({path:"embedding_configs?select=id,name,base_url,model,secret_ref,dimensions,enabled,created_at,updated_at&order=updated_at.desc"});
}

export async function createEmbeddingConfig(input:{name:string;baseUrl:string;model:string;secretRef:string;dimensions?:number|null;enabled?:boolean}){
  const {user}=await requireAdmin();
  const rows=await supabaseRest<Array<{id:string}>>({
    path:"embedding_configs",
    method:"POST",
    body:{
      name:input.name.trim(),base_url:input.baseUrl.trim().replace(/\/$/,""),model:input.model.trim(),
      secret_ref:input.secretRef.trim(),dimensions:input.dimensions??null,enabled:input.enabled??true
    }
  });
  await supabaseRest({path:"audit_logs",method:"POST",body:{
    actor_user_id:user.id,action:"embedding_config.create",resource_type:"embedding_config",
    resource_id:rows?.[0]?.id??null,metadata:{name:input.name,model:input.model,dimensions:input.dimensions??null}
  }});
  return rows;
}

export async function updateEmbeddingConfig(id:string,values:Record<string,unknown>){
  const {user}=await requireAdmin();
  const rows=await supabaseRest<Array<{id:string}>>({path:"embedding_configs?id=eq."+encodeURIComponent(id),method:"PATCH",body:values});
  await supabaseRest({path:"audit_logs",method:"POST",body:{actor_user_id:user.id,action:"embedding_config.update",resource_type:"embedding_config",resource_id:id,metadata:values}});
  return rows;
}

export async function validateEmbeddingConfig(input:{baseUrl:string;secretRef:string;model:string}){
  const apiKey=process.env[input.secretRef];
  if(!apiKey) throw new Error("Embedding secret reference is not configured on the server.");
  const response=await fetch(input.baseUrl.replace(/\/$/,"")+"/embeddings",{
    method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+input.apiKey},
    body:JSON.stringify({model:input.model,input:["AbhiAI embedding validation"]}),cache:"no-store"
  });
  if(!response.ok) throw new Error("Embedding provider validation failed.");
  const json=await response.json() as {data?:Array<{embedding?:number[]}>};
  const vector=json.data?.[0]?.embedding;
  if(!Array.isArray(vector)||!vector.length) throw new Error("Embedding provider returned no vector.");
  return {dimensions:vector.length};
}
