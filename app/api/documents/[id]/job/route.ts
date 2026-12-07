import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getDocumentJob } from "@/lib/documents/service";
export const dynamic="force-dynamic";
export async function GET(_request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const user=await getCurrentUser(); if(!user)return Response.json({error:"Authentication required."},{status:401});
  try{const {id}=await params;return Response.json({job:await getDocumentJob(id)});}
  catch(error){return Response.json({error:error instanceof Error?error.message:"Failed to load job."},{status:400});}
}
