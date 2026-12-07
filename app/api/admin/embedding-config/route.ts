import { NextRequest, NextResponse } from "next/server";
import { createEmbeddingConfig,listEmbeddingConfigs,updateEmbeddingConfig,validateEmbeddingConfig } from "@/lib/documents/admin";
import { requireAdmin } from "@/lib/supabase/auth";

export async function GET(){try{await requireAdmin();return NextResponse.json({configs:await listEmbeddingConfigs()});}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Admin access denied."},{status:403});}}
export async function POST(request:NextRequest){
  try{await requireAdmin();const body=await request.json();if(body.action==="validate"){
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
