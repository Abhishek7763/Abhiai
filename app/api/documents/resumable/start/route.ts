import {NextRequest} from "next/server";
import {getCurrentUser} from "@/lib/supabase/auth";
import {createClient} from "@/lib/supabase/server";
import {detectDocument} from "@/lib/documents/detector";
import {ensureKnowledgeBucket} from "@/lib/documents/service";

const BUCKET="abhiai-documents";
export async function POST(request:NextRequest){
  const user=await getCurrentUser();if(!user)return Response.json({error:"Authentication required."},{status:401});
  try{
    const body=await request.json();
    const name=typeof body.name==="string"?body.name.trim():"";
    const mimeType=typeof body.mimeType==="string"?body.mimeType:"application/octet-stream";
    const size=Number(body.size);
    const workspaceId=typeof body.workspaceId==="string"?body.workspaceId:null;
    if(!name||!Number.isFinite(size)||size<=0||size>250*1024*1024)return Response.json({error:"Invalid file metadata or 250 MB limit exceeded."},{status:400});
    const detection=detectDocument(name,mimeType);if(!detection.supported)return Response.json({error:"Unsupported document format."},{status:400});
    const supabase=await createClient();
    if(workspaceId){const {data,error}=await supabase.from("knowledge_workspaces").select("id").eq("id",workspaceId).maybeSingle();if(error)throw new Error(error.message);if(!data)return Response.json({error:"Workspace not found or not accessible."},{status:403});}
    await ensureKnowledgeBucket();
    const safe=name.replace(/[^a-zA-Z0-9._-]+/g,"_");
    const path=`${user.id}/${workspaceId??"personal"}/${crypto.randomUUID()}-${safe}`;
    const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,"");
    if(!url)throw new Error("Supabase URL is not configured.");
    const ref=new URL(url).hostname.split(".")[0];
    return Response.json({bucket:BUCKET,path,projectRef:ref,uploadEndpoint:`https://${ref}.storage.supabase.co/storage/v1/upload/resumable`,fileType:detection.type});
  }catch(error){return Response.json({error:error instanceof Error?error.message:"Unable to initialize upload."},{status:400});}
}
