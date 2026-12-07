import {NextRequest} from "next/server";
import {getCurrentUser} from "@/lib/supabase/auth";
import {createClient} from "@/lib/supabase/server";
import {createIngestionJob,enqueueIngestionJob,logDocumentStage} from "@/lib/documents/jobs";
import {detectDocument} from "@/lib/documents/detector";
const BUCKET="abhiai-documents";
export async function POST(request:NextRequest){
 const user=await getCurrentUser();if(!user)return Response.json({error:"Authentication required."},{status:401});
 try{
  const b=await request.json();const path=String(b.path??"");const name=String(b.name??"");const mimeType=String(b.mimeType??"application/octet-stream");const size=Number(b.size);const workspaceId=typeof b.workspaceId==="string"?b.workspaceId:null;
  if(!path.startsWith(user.id+"/"))return Response.json({error:"Invalid storage path."},{status:403});
  if(!name||!Number.isFinite(size))return Response.json({error:"Invalid upload metadata."},{status:400});
  const detection=detectDocument(name,mimeType);if(!detection.supported)return Response.json({error:"Unsupported document format."},{status:400});
  const supabase=await createClient();
  if(workspaceId){const {data}=await supabase.from("knowledge_workspaces").select("id").eq("id",workspaceId).maybeSingle();if(!data)return Response.json({error:"Workspace not found or not accessible."},{status:403});}
  const storageUrl=process.env.SUPABASE_URL?.replace(/\/$/,"");
  const storageKey=process.env.SUPABASE_SECRET_KEY??process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!storageUrl||!storageKey) throw new Error("Supabase server configuration is missing.");
  const objectCheck=await fetch(storageUrl+"/storage/v1/object/"+BUCKET+"/"+path,{method:"HEAD",headers:{apikey:storageKey,Authorization:"Bearer "+storageKey},cache:"no-store"});
  if(!objectCheck.ok) return Response.json({error:"Uploaded object was not found in storage."},{status:400});
  const {data:document,error}=await supabase.from("knowledge_documents").insert({owner_id:user.id,workspace_id:workspaceId,name,mime_type:mimeType,file_type:detection.type,size_bytes:size,storage_path:path,status:"processing",metadata:{ingestion:"queued",upload:"resumable"}}).select("*").single();
  if(error)throw new Error(error.message);
  const job=await createIngestionJob(document.id,user.id);await enqueueIngestionJob(job.id,document.id,user.id);await logDocumentStage(document.id,user.id,"upload","completed",undefined,{resumable:true});
  return Response.json({document,jobId:job.id,queued:true},{status:201});
 }catch(error){return Response.json({error:error instanceof Error?error.message:"Unable to finalize upload."},{status:400});}
}
