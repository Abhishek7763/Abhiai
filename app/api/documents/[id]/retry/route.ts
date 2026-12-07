import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { retryKnowledgeDocument } from "@/lib/documents/service";
export const runtime="nodejs";
export async function POST(_request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const user=await getCurrentUser(); if(!user)return Response.json({error:"Authentication required."},{status:401});
  try{const {id}=await params;return Response.json(await retryKnowledgeDocument(id,user.id));}
  catch(error){return Response.json({error:error instanceof Error?error.message:"Retry failed."},{status:400});}
}
