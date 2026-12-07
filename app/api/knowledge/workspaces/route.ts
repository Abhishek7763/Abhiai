import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { createWorkspace,listWorkspaces } from "@/lib/documents/service";
export const dynamic="force-dynamic";
export async function GET(){const user=await getCurrentUser();if(!user)return Response.json({error:"Authentication required."},{status:401});return Response.json({workspaces:await listWorkspaces()});}
export async function POST(request:NextRequest){const user=await getCurrentUser();if(!user)return Response.json({error:"Authentication required."},{status:401});const body=await request.json().catch(()=>({}));try{return Response.json({workspace:await createWorkspace(String(body?.name??"My Knowledge"),user.id)},{status:201});}catch(error){return Response.json({error:error instanceof Error?error.message:"Failed to create workspace."},{status:400});}}
