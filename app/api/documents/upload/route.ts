import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { ingestDocument } from "@/lib/documents/service";
export const runtime="nodejs"; export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
  const user=await getCurrentUser(); if(!user)return Response.json({error:"Authentication required."},{status:401});
  try{const form=await request.formData();const file=form.get("file");const workspaceId=typeof form.get("workspaceId")==="string"?String(form.get("workspaceId")):null;
    if(!(file instanceof File))return Response.json({error:"file is required."},{status:400});
    return Response.json(await ingestDocument({file,workspaceId,userId:user.id}),{status:201});
  }catch(error){return Response.json({error:error instanceof Error?error.message:"Document ingestion failed."},{status:400});}
}
