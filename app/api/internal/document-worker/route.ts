import {NextRequest} from "next/server";
import {processQueuedDocument} from "@/lib/documents/service";
import {supabaseRest} from "@/lib/server/supabase-rest";

export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function POST(request:NextRequest){
  const expected=process.env.ABHIAI_DOCUMENT_WORKER_SECRET;
  const provided=request.headers.get("x-abhi-worker-secret");
  if(!expected||!provided||provided!==expected)return Response.json({error:"Unauthorized."},{status:401});

  const body=await request.json().catch(()=>null) as {
    messageId?:number;jobId?:string;documentId?:string;ownerId?:string
  }|null;

  if(!body?.jobId||!body.documentId||!body.ownerId){
    return Response.json({error:"Invalid worker payload."},{status:400});
  }

  try{
    const result=await processQueuedDocument(body.documentId,body.ownerId,body.jobId);
    await supabaseRest({
      path:"document_ingestion_queue?job_id=eq."+encodeURIComponent(body.jobId),
      method:"PATCH",
      body:{status:"completed",updated_at:new Date().toISOString(),locked_at:null,locked_by:null,last_error:null}
    }).catch(()=>undefined);
    return Response.json({processed:true,jobId:body.jobId,messageId:body.messageId??null,...result});
  }catch(error){
    const message=error instanceof Error?error.message:"Worker failed.";
    await supabaseRest({
      path:"document_ingestion_queue?job_id=eq."+encodeURIComponent(body.jobId),
      method:"PATCH",
      body:{status:"failed",last_error:message,updated_at:new Date().toISOString(),locked_at:null,locked_by:null}
    }).catch(()=>undefined);
    return Response.json({processed:false,jobId:body.jobId,messageId:body.messageId??null,error:message},{status:500});
  }
}