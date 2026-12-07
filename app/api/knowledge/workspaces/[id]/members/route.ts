import {NextRequest} from "next/server";
import {getCurrentUser} from "@/lib/supabase/auth";
import {addWorkspaceMember,listWorkspaceMembers} from "@/lib/documents/service";

export const dynamic="force-dynamic";

export async function GET(_request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const user=await getCurrentUser();if(!user)return Response.json({error:"Authentication required."},{status:401});
  try{const {id}=await params;return Response.json({members:await listWorkspaceMembers(id,user.id)});}
  catch(error){return Response.json({error:error instanceof Error?error.message:"Failed to load members."},{status:400});}
}
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const user=await getCurrentUser();if(!user)return Response.json({error:"Authentication required."},{status:401});
  try{const {id}=await params;const body=await request.json();const role=body.role==="editor"?"editor":"viewer";if(typeof body.userId!=="string")return Response.json({error:"userId is required."},{status:400});return Response.json({member:await addWorkspaceMember(id,user.id,body.userId,role)},{status:201});}
  catch(error){return Response.json({error:error instanceof Error?error.message:"Failed to add member."},{status:400});}
}
