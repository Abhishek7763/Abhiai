import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { listKnowledgeDocuments } from "@/lib/documents/service";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
  const user=await getCurrentUser(); if(!user)return Response.json({error:"Authentication required."},{status:401});
  try{return Response.json({documents:await listKnowledgeDocuments(request.nextUrl.searchParams.get("workspaceId"))});}
  catch(error){return Response.json({error:error instanceof Error?error.message:"Failed to load documents."},{status:500});}
}
