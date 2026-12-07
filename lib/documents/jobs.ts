import "server-only";
import { createClient } from "@/lib/supabase/server";
import { supabaseRest, supabaseRpc } from "@/lib/server/supabase-rest";

export async function createIngestionJob(documentId:string, ownerId:string){
  const supabase=await createClient();
  const {data,error}=await supabase.from("document_ingestion_jobs").insert({
    document_id:documentId,owner_id:ownerId,status:"queued",attempt:1,progress:0
  }).select("*").single();
  if(error) throw new Error(error.message);
  return data;
}

export async function updateIngestionJob(id:string, values:Record<string,unknown>){
  const supabase=await createClient();
  const {data,error}=await supabase.from("document_ingestion_jobs").update(values).eq("id",id).select("*").single();
  if(error) throw new Error(error.message);
  return data;
}

export async function logDocumentStage(documentId:string,ownerId:string,stage:string,status:"started"|"completed"|"failed"|"warning",message?:string,metadata:Record<string,unknown>={}){
  const supabase=await createClient();
  const {error}=await supabase.from("document_processing_logs").insert({
    document_id:documentId,owner_id:ownerId,stage,status,message:message??null,metadata
  });
  if(error) throw new Error(error.message);
}

export async function enqueueIngestionJob(jobId:string,documentId:string,ownerId:string){
  const rows=await supabaseRest<Array<{id:string}>>({
    path:"document_ingestion_queue",
    method:"POST",
    body:{
      job_id:jobId,
      document_id:documentId,
      owner_id:ownerId,
      status:"queued",
      attempts:0,
      max_attempts:5,
      next_attempt_at:new Date().toISOString()
    },
    prefer:"return=representation"
  });
  try{
    const messageId=await supabaseRpc<number>("enqueue_document_ingestion",{
      job_id:jobId,
      document_id:documentId,
      owner_id:ownerId,
      delay_seconds:0
    });
    return {queueId:rows[0]?.id??null,messageId};
  }catch(error){
    if(rows[0]?.id){
      await supabaseRest({path:"document_ingestion_queue?id=eq."+encodeURIComponent(rows[0].id),method:"DELETE"}).catch(()=>undefined);
    }
    throw error;
  }
}