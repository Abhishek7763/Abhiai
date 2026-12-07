import "server-only";
import { createClient } from "@/lib/supabase/server";
import { chunkDocument } from "./chunker";
import { detectDocument } from "./detector";
import { parseDocument } from "./parser";
import { embedTexts } from "./embeddings";

const BUCKET="abhiai-documents";

async function ensureBucket(){
  const url=process.env.SUPABASE_URL?.replace(/\/$/,"");
  const key=process.env.SUPABASE_SECRET_KEY??process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key) throw new Error("Supabase server configuration is missing.");
  const r=await fetch(url+"/storage/v1/bucket",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({id:BUCKET,name:BUCKET,public:false,file_size_limit:52428800}),cache:"no-store"});
  if(!r.ok&&r.status!==409) throw new Error("Unable to initialize document storage.");
}

export async function ingestDocument(input:{file:File;workspaceId?:string|null;userId:string}){
  const detection=detectDocument(input.file.name,input.file.type);
  if(!detection.supported) throw new Error("Unsupported document format.");
  const bytes=Buffer.from(await input.file.arrayBuffer());
  if(bytes.length>50*1024*1024) throw new Error("Document exceeds the 50 MB ingestion limit.");
  const supabase=await createClient();
  const workspaceId=input.workspaceId??null;
  if(workspaceId){
    const {data,error}=await supabase.from("knowledge_workspaces").select("id").eq("id",workspaceId).maybeSingle();
    if(error) throw new Error(error.message); if(!data) throw new Error("Workspace not found or not accessible.");
  }
  await ensureBucket();
  const safeName=input.file.name.replace(/[^a-zA-Z0-9._-]+/g,"_");
  const path=`${input.userId}/${workspaceId??"personal"}/${crypto.randomUUID()}-${safeName}`;
  const {error:uploadError}=await supabase.storage.from(BUCKET).upload(path,bytes,{contentType:input.file.type||"application/octet-stream",upsert:false});
  if(uploadError) throw new Error(uploadError.message);

  let parsed;
  try { parsed=await parseDocument(bytes,detection); } catch(error) { await supabase.storage.from(BUCKET).remove([path]).catch(()=>undefined); throw error; }
  const chunks=chunkDocument(parsed.text,{metadata:{fileName:input.file.name,type:detection.type}});
  const embeddings=await embedTexts(chunks.map(c=>c.content));
  const {data:document,error}=await supabase.from("knowledge_documents").insert({
    owner_id:input.userId,workspace_id:workspaceId,name:input.file.name,mime_type:input.file.type||detection.mimeType,
    file_type:detection.type,size_bytes:bytes.length,storage_path:path,status:embeddings.length===chunks.length&&chunks.length>0?"ready":"awaiting_embedding",
    metadata:{...parsed.metadata,warnings:parsed.warnings,tableCount:parsed.tables.length,attachmentCount:parsed.attachments.length}
  }).select("*").single();
  if(error){await supabase.storage.from(BUCKET).remove([path]).catch(()=>undefined);throw new Error(error.message);}
  if(chunks.length){
    const rows=chunks.map((c,i)=>({document_id:document.id,chunk_index:i,content:c.content,metadata:c.metadata,embedding:embeddings[i]?.length?embeddings[i]:null}));
    const {error:chunkError}=await supabase.from("knowledge_chunks").insert(rows);
    if(chunkError) throw new Error(chunkError.message);
  }
  await supabase.from("knowledge_documents").update({processed_at:new Date().toISOString()}).eq("id",document.id);
  return {document,chunkCount:chunks.length,embeddedCount:embeddings.length,detection,warnings:parsed.warnings};
}
export async function listKnowledgeDocuments(workspaceId?:string|null){
  const supabase=await createClient(); let query=supabase.from("knowledge_documents").select("id,name,file_type,mime_type,size_bytes,status,metadata,created_at,processed_at,workspace_id").order("created_at",{ascending:false});
  if(workspaceId) query=query.eq("workspace_id",workspaceId);
  const {data,error}=await query; if(error) throw new Error(error.message); return data??[];
}
export async function createWorkspace(name:string,userId:string){
  const supabase=await createClient();
  const {data,error}=await supabase.from("knowledge_workspaces").insert({owner_id:userId,name:name.trim().slice(0,120)||"My Knowledge"}).select("*").single();
  if(error) throw new Error(error.message);
  const {error:memberError}=await supabase.from("knowledge_workspace_members").insert({workspace_id:data.id,user_id:userId,role:"owner"});
  if(memberError) throw new Error(memberError.message);
  return data;
}
export async function listWorkspaces(){
  const supabase=await createClient();
  const {data,error}=await supabase.from("knowledge_workspaces").select("id,name,owner_id,created_at").order("created_at",{ascending:false});
  if(error) throw new Error(error.message); return data??[];
}
