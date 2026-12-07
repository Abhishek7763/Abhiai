import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { deleteKnowledgeDocument, getKnowledgeDocument, createKnowledgeDownloadUrl } from "@/lib/documents/service";

export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const user=await getCurrentUser(); if(!user)return Response.json({error:"Authentication required."},{status:401});
  try{
    const {id}=await params;
    const doc=await getKnowledgeDocument(id);
    if(!doc)return Response.json({error:"Document not found."},{status:404});
    if(request.nextUrl.searchParams.get("download")==="1"){
      return Response.json({url:await createKnowledgeDownloadUrl(id),document:doc});
    }
    return Response.json({document:doc});
  }catch(error){return Response.json({error:error instanceof Error?error.message:"Failed to load document."},{status:400});}
}

export async function DELETE(_request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const user=await getCurrentUser(); if(!user)return Response.json({error:"Authentication required."},{status:401});
  try{const {id}=await params;await deleteKnowledgeDocument(id);return Response.json({ok:true});}
  catch(error){return Response.json({error:error instanceof Error?error.message:"Delete failed."},{status:400});}
}
