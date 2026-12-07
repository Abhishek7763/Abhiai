import { NextRequest, NextResponse } from "next/server";
import { createEmbeddingConfig,listEmbeddingConfigs,updateEmbeddingConfig,validateEmbeddingConfig } from "@/lib/documents/admin";
import { getEmbeddingConfig } from "@/lib/documents/embeddings";
import { requireAdmin } from "@/lib/supabase/auth";

export async function GET(){try{await requireAdmin();return NextResponse.json({configs:await listEmbeddingConfigs()});}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Admin access denied."},{status:403});}}
export async function POST(request:NextRequest){
  try{await requireAdmin();const body=await request.json();if(body.action==="health"){\n    const config=await getEmbeddingConfig();\n    if(!config) throw new Error("Embedding provider is not configured on the server.");\n    const started=Date.now();\n    const response=await fetch(config.baseUrl+"/embeddings",{method:"POST",headers:{"Content-Type":"application/json",apikey:config.apiKey,Authorization:"Bearer "+config.apiKey},body:JSON.stringify({model:config.model,input:["AbhiAI embedding health check"]}),cache:"no-store"});\n    if(!response.ok) throw new Error("Embedding health check failed.");\n    const json=await response.json() as {data?:Array<{embedding?:number[]}>};\n    const vector=json.data?.[0]?.embedding;\n    if(!Array.isArray(vector)||!vector.length) throw new Error("Embedding health check returned no vector.");\n    if(config.dimensions && vector.length!==config.dimensions) throw new Error(`Embedding health dimension mismatch: expected ${config.dimensions}, received ${vector.length}.`);\n    return NextResponse.json({healthy:true,model:config.model,dimensions:vector.length,latencyMs:Date.now()-started});\n  }\n  if(body.action==="validate"){
    return NextResponse.json(await validateEmbeddingConfig({baseUrl:String(body.baseUrl),secretRef:String(body.secretRef),model:String(body.model)}));
  }
  return NextResponse.json({data:await createEmbeddingConfig({
    name:String(body.name),baseUrl:String(body.baseUrl),model:String(body.model),secretRef:String(body.secretRef),
    dimensions:body.dimensions==null?null:Number(body.dimensions),enabled:body.enabled!==false
  })},{status:201});
  }catch(error){const message=error instanceof Error?error.message:"Embedding admin action failed.";return NextResponse.json({error:message},{status:400});}
}
export async function PATCH(request:NextRequest){
  try{await requireAdmin();const body=await request.json();return NextResponse.json({data:await updateEmbeddingConfig(String(body.id),body.values??{})});}
  catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Embedding update failed."},{status:400});}
}
