import "server-only";
import { createClient } from "@/lib/supabase/server";
import { chunkDocumentByPages } from "./chunker";
import { detectDocument } from "./detector";
import { parseDocument } from "./parser";
import { embedTexts } from "./embeddings";
import { createIngestionJob, enqueueIngestionJob, logDocumentStage, updateIngestionJob } from "./jobs";

const BUCKET="abhiai-documents";

export async function ensureKnowledgeBucket(){
  const url=process.env.SUPABASE_URL?.replace(/\/$/,"");
  const key=process.env.SUPABASE_SECRET_KEY??process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key) throw new Error("Supabase server configuration is missing.");
  const r=await fetch(url+"/storage/v1/bucket",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({id:BUCKET,name:BUCKET,public:false,file_size_limit:250*1024*1024}),cache:"no-store"});
  if(!r.ok&&r.status!==409) throw new Error("Unable to initialize document storage.");
  if(r.status===409){
    const patch=await fetch(url+"/storage/v1/bucket/"+BUCKET,{method:"PATCH",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({public:false,file_size_limit:250*1024*1024}),cache:"no-store"});
    if(!patch.ok&&patch.status!==404) throw new Error("Unable to update document storage limits.");
  }
}

export async function ingestDocument(input:{file:File;workspaceId?:string|null;userId:string}){
  const detection=detectDocument(input.file.name,input.file.type);
  if(!detection.supported) throw new Error("Unsupported document format.");
  const bytes=Buffer.from(await input.file.arrayBuffer());
  if(bytes.length>250*1024*1024) throw new Error("Document exceeds the 250 MB upload limit.");
  const supabase=await createClient();
  const workspaceId=input.workspaceId??null;
  if(workspaceId){
    const {data,error}=await supabase.from("knowledge_workspaces").select("id").eq("id",workspaceId).maybeSingle();
    if(error) throw new Error(error.message); if(!data) throw new Error("Workspace not found or not accessible.");
  }
  await ensureKnowledgeBucket();
  const safeName=input.file.name.replace(/[^a-zA-Z0-9._-]+/g,"_");
  const storagePath=`${input.userId}/${workspaceId??"personal"}/${crypto.randomUUID()}-${safeName}`;
  const {error:uploadError}=await supabase.storage.from(BUCKET).upload(storagePath,bytes,{contentType:input.file.type||"application/octet-stream",upsert:false});
  if(uploadError) throw new Error(uploadError.message);

  const {data:document,error}=await supabase.from("knowledge_documents").insert({
    owner_id:input.userId,workspace_id:workspaceId,name:input.file.name,mime_type:input.file.type||detection.mimeType,
    file_type:detection.type,size_bytes:bytes.length,storage_path:storagePath,status:"processing",metadata:{ingestion:"queued"}
  }).select("*").single();
  if(error){await supabase.storage.from(BUCKET).remove([storagePath]).catch(()=>undefined);throw new Error(error.message);}
  const job=await createIngestionJob(document.id,input.userId);
  try{await enqueueIngestionJob(job.id,document.id,input.userId);}
  catch(error){
    await supabase.from("knowledge_documents").update({status:"failed",metadata:{error:"Unable to enqueue ingestion job."}}).eq("id",document.id);
    await updateIngestionJob(job.id,{status:"failed",error_message:error instanceof Error?error.message:"Queue unavailable",finished_at:new Date().toISOString()}).catch(()=>undefined);
    throw error;
  }
  await logDocumentStage(document.id,input.userId,"upload","completed",undefined,{bytes:bytes.length,fileType:detection.type});
  await logDocumentStage(document.id,input.userId,"ingestion","started","Queued for background processing.");
  return {document,chunkCount:0,embeddedCount:0,detection,warnings:[],queued:true,jobId:job.id};
}

export async function processQueuedDocument(documentId:string,ownerId:string,jobId:string){
  const {supabaseRest}=await import("@/lib/server/supabase-rest");
  const docs=await supabaseRest<Array<{id:string;name:string;storage_path:string;mime_type:string;file_type:string;workspace_id:string|null;owner_id:string}>>({
    path:"knowledge_documents?id=eq."+encodeURIComponent(documentId)+"&owner_id=eq."+encodeURIComponent(ownerId)+"&select=id,name,storage_path,mime_type,file_type,workspace_id,owner_id&limit=1"
  });
  const doc=docs[0]; if(!doc) throw new Error("Document not found.");

  // Queue delivery is at-least-once. If a previous worker attempt already
  // completed this document, make the retry idempotent and acknowledge it.
  const existingJobs=await supabaseRest<Array<{status:string}>>({
    path:"document_ingestion_jobs?document_id=eq."+encodeURIComponent(documentId)+"&id=eq."+encodeURIComponent(jobId)+"&select=status&limit=1"
  });
  if(existingJobs[0]?.status==="completed") return {status:"ready",chunkCount:0,embeddedCount:0,alreadyProcessed:true};

  const base=process.env.SUPABASE_URL?.replace(/\/$/,""); const key=process.env.SUPABASE_SECRET_KEY??process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!base||!key) throw new Error("Supabase server configuration is missing.");
  const storage=await fetch(base+"/storage/v1/object/"+BUCKET+"/"+doc.storage_path,{headers:{apikey:key,Authorization:"Bearer "+key},cache:"no-store"});
  if(!storage.ok) throw new Error("Unable to download document for processing.");
  const bytes=Buffer.from(await storage.arrayBuffer());
  const detection=detectDocument(doc.name,doc.mime_type);
  await supabaseRest({path:"document_ingestion_jobs?id=eq."+encodeURIComponent(jobId),method:"PATCH",body:{status:"processing",progress:15,started_at:new Date().toISOString()}});
  await supabaseRest({path:"document_processing_logs",method:"POST",body:{document_id:documentId,owner_id:ownerId,stage:"parse",status:"started",metadata:{type:detection.type}}});
  try{
    const parsed=await parseDocument(bytes,detection);
    await supabaseRest({path:"document_processing_logs",method:"POST",body:{document_id:documentId,owner_id:ownerId,stage:"parse",status:"completed",metadata:{type:detection.type,pageCount:parsed.metadata.pageCount??null}}});
    const chunks=chunkDocumentByPages(parsed.text,{metadata:{fileName:doc.name,type:detection.type}});
    await supabaseRest({path:"document_ingestion_jobs?id=eq."+encodeURIComponent(jobId),method:"PATCH",body:{progress:45}});
    await supabaseRest({path:"document_processing_logs",method:"POST",body:{document_id:documentId,owner_id:ownerId,stage:"embedding",status:"started",metadata:{chunkCount:chunks.length}}});
    const embeddings=await embedTexts(chunks.map(c=>c.content));
    if(embeddings.length && embeddings.length!==chunks.length) throw new Error("Embedding provider returned an incomplete batch.");
    await supabaseRest({path:"knowledge_chunks?document_id=eq."+encodeURIComponent(documentId),method:"DELETE"});
    if(chunks.length){
      const rows=chunks.map((chunk,i)=>({document_id:documentId,chunk_index:i,content:chunk.content,metadata:{...chunk.metadata,page:chunk.metadata.page??null},embedding:embeddings[i]?.length?embeddings[i]:null}));
      await supabaseRest({path:"knowledge_chunks",method:"POST",body:rows,prefer:"return=minimal"});
    }
    const status=embeddings.length===chunks.length&&chunks.length>0?"ready":"awaiting_embedding";
    await supabaseRest({path:"knowledge_documents?id=eq."+encodeURIComponent(documentId),method:"PATCH",body:{status,metadata:{...parsed.metadata,warnings:parsed.warnings,tableCount:parsed.tables.length,attachmentCount:parsed.attachments.length},processed_at:new Date().toISOString()}});
    await supabaseRest({path:"document_ingestion_jobs?id=eq."+encodeURIComponent(jobId),method:"PATCH",body:{status:"completed",progress:100,finished_at:new Date().toISOString()}});
    await supabaseRest({path:"document_processing_logs",method:"POST",body:{document_id:documentId,owner_id:ownerId,stage:"index",status:"completed",metadata:{chunkCount:chunks.length,embeddedCount:embeddings.length}}});
    await supabaseRest({path:"document_ingestion_queue?job_id=eq."+encodeURIComponent(jobId),method:"PATCH",body:{status:"completed",updated_at:new Date().toISOString(),locked_at:null,locked_by:null}});
    return {status,chunkCount:chunks.length,embeddedCount:embeddings.length};
  }catch(error){
    const message=error instanceof Error?error.message:"Ingestion failed.";
    await supabaseRest({path:"knowledge_documents?id=eq."+encodeURIComponent(documentId),method:"PATCH",body:{status:"failed",metadata:{error:message}}}).catch(()=>undefined);
    await supabaseRest({path:"document_ingestion_jobs?id=eq."+encodeURIComponent(jobId),method:"PATCH",body:{status:"failed",progress:100,error_message:message,finished_at:new Date().toISOString()}}).catch(()=>undefined);
    await supabaseRest({path:"document_processing_logs",method:"POST",body:{document_id:documentId,owner_id:ownerId,stage:"ingestion",status:"failed",message}}).catch(()=>undefined);
    await supabaseRest({path:"document_ingestion_queue?job_id=eq."+encodeURIComponent(jobId),method:"PATCH",body:{status:"failed",last_error:message,updated_at:new Date().toISOString(),locked_at:null,locked_by:null}}).catch(()=>undefined);
    throw error;
  }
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


export async function getKnowledgeDocument(id:string){
  const supabase=await createClient();
  const {data,error}=await supabase.from("knowledge_documents").select("*").eq("id",id).maybeSingle();
  if(error) throw new Error(error.message);
  return data;
}

export async function deleteKnowledgeDocument(id:string){
  const supabase=await createClient();
  const {data,error}=await supabase.from("knowledge_documents").select("id,storage_path").eq("id",id).maybeSingle();
  if(error) throw new Error(error.message);
  if(!data) throw new Error("Document not found.");
  const {error:removeError}=await supabase.storage.from(BUCKET).remove([data.storage_path]);
  if(removeError && !/not found/i.test(removeError.message)) throw new Error(removeError.message);
  const {error:deleteError}=await supabase.from("knowledge_documents").delete().eq("id",id);
  if(deleteError) throw new Error(deleteError.message);
}

export async function createKnowledgeDownloadUrl(id:string){
  const supabase=await createClient();
  const {data,error}=await supabase.from("knowledge_documents").select("storage_path").eq("id",id).maybeSingle();
  if(error) throw new Error(error.message);
  if(!data) throw new Error("Document not found.");
  const serviceUrl=process.env.SUPABASE_URL?.replace(/\/$/,"");
  const serviceKey=process.env.SUPABASE_SECRET_KEY??process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!serviceUrl||!serviceKey) throw new Error("Supabase server configuration is missing.");
  const response=await fetch(serviceUrl+"/storage/v1/object/sign/"+BUCKET+"/"+data.storage_path,{
    method:"POST",
    headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,"Content-Type":"application/json"},
    body:JSON.stringify({expiresIn:300}),
    cache:"no-store"
  });
  if(!response.ok) throw new Error("Unable to create document download URL.");
  const json=await response.json() as {signedURL?:string};
  if(!json.signedURL) throw new Error("Storage did not return a signed URL.");
  return serviceUrl+"/storage/v1"+json.signedURL;
}

export async function listDocumentLogs(id:string){
  const supabase=await createClient();
  const {data,error}=await supabase.from("document_processing_logs").select("*").eq("document_id",id).order("created_at",{ascending:false}).limit(100);
  if(error) throw new Error(error.message);
  return data??[];
}

export async function getDocumentJob(id:string){
  const supabase=await createClient();
  const {data,error}=await supabase.from("document_ingestion_jobs").select("*").eq("document_id",id).order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(error) throw new Error(error.message);
  return data;
}

export async function retryKnowledgeDocument(id:string, userId:string){
  const supabase=await createClient();
  const {data:doc,error}=await supabase.from("knowledge_documents").select("id,name,storage_path,mime_type,file_type,owner_id").eq("id",id).maybeSingle();
  if(error) throw new Error(error.message);
  if(!doc) throw new Error("Document not found.");
  if(doc.owner_id!==userId) throw new Error("Only the document owner can retry ingestion.");

  const {data:blob,error:downloadError}=await supabase.storage.from(BUCKET).download(doc.storage_path);
  if(downloadError) throw new Error(downloadError.message);

  const job=await createIngestionJob(id,userId);
  await updateIngestionJob(job.id,{status:"processing",started_at:new Date().toISOString(),progress:10});
  await logDocumentStage(id,userId,"retry","started");
  await supabase.from("knowledge_documents").update({status:"processing"}).eq("id",id);

  try{
    const bytes=Buffer.from(await blob.arrayBuffer());
    const detection=detectDocument(doc.name,doc.mime_type);
    await logDocumentStage(id,userId,"parse","started");
    const parsed=await parseDocument(bytes,detection);
    await logDocumentStage(id,userId,"parse","completed",undefined,{type:detection.type});
    const chunks=chunkDocumentByPages(parsed.text,{metadata:{fileName:doc.name,type:detection.type}});
    await updateIngestionJob(job.id,{progress:45});
    const embeddings=await embedTexts(chunks.map(c=>c.content));
    await logDocumentStage(id,userId,"embedding",embeddings.length===chunks.length?"completed":"warning",embeddings.length===chunks.length?undefined:"Embedding provider is not configured or returned fewer vectors.");
    await supabase.from("knowledge_chunks").delete().eq("document_id",id);
    if(chunks.length){
      const rows=chunks.map((c,i)=>({document_id:id,chunk_index:i,content:c.content,metadata:c.metadata,embedding:embeddings[i]?.length?embeddings[i]:null}));
      const {error:chunkError}=await supabase.from("knowledge_chunks").insert(rows);
      if(chunkError) throw new Error(chunkError.message);
    }
    const status=embeddings.length===chunks.length&&chunks.length>0?"ready":"awaiting_embedding";
    await supabase.from("knowledge_documents").update({status,metadata:{...parsed.metadata,warnings:parsed.warnings,tableCount:parsed.tables.length,attachmentCount:parsed.attachments.length},processed_at:new Date().toISOString()}).eq("id",id);
    await updateIngestionJob(job.id,{status:"completed",progress:100,finished_at:new Date().toISOString()});
    await logDocumentStage(id,userId,"retry","completed");
    return {ok:true,status,chunkCount:chunks.length,embeddedCount:embeddings.length};
  }catch(error){
    const message=error instanceof Error?error.message:"Retry failed.";
    await supabase.from("knowledge_documents").update({status:"failed",metadata:{error:message}}).eq("id",id);
    await updateIngestionJob(job.id,{status:"failed",progress:100,error_message:message,finished_at:new Date().toISOString()}).catch(()=>undefined);
    await logDocumentStage(id,userId,"retry","failed",message).catch(()=>undefined);
    throw error;
  }
}

export async function listWorkspaceMembers(workspaceId:string,userId:string){
  const supabase=await createClient();
  const {data,error}=await supabase.from("knowledge_workspaces").select("id").eq("id",workspaceId).eq("owner_id",userId).maybeSingle();
  if(error) throw new Error(error.message);
  if(!data) throw new Error("Only the workspace owner can manage members.");
  const {supabaseRest}=await import("@/lib/server/supabase-rest");
  return supabaseRest({path:"knowledge_workspace_members?workspace_id=eq."+encodeURIComponent(workspaceId)+"&select=workspace_id,user_id,role,created_at&order=created_at.asc"});
}

export async function addWorkspaceMember(workspaceId:string,ownerId:string,memberId:string,role:"editor"|"viewer"){
  const supabase=await createClient();
  const {data,error}=await supabase.from("knowledge_workspaces").select("id").eq("id",workspaceId).eq("owner_id",ownerId).maybeSingle();
  if(error) throw new Error(error.message);
  if(!data) throw new Error("Only the workspace owner can manage members.");
  const {supabaseRest}=await import("@/lib/server/supabase-rest");
  return supabaseRest({path:"knowledge_workspace_members",method:"POST",body:{workspace_id:workspaceId,user_id:memberId,role}});
}

export async function getKnowledgeChunk(documentId:string,chunkIndex:number){
  const supabase=await createClient();
  const {data,error}=await supabase.from("knowledge_chunks").select("id,document_id,chunk_index,content,metadata").eq("document_id",documentId).eq("chunk_index",chunkIndex).maybeSingle();
  if(error)throw new Error(error.message);return data;
}
