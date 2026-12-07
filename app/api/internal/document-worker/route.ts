import {NextRequest} from "next/server";
import {supabaseRpc,supabaseRest} from "@/lib/server/supabase-rest";
import {processQueuedDocument} from "@/lib/documents/service";

export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function POST(request:NextRequest){
  const expected=process.env.ABHIAI_DOCUMENT_WORKER_SECRET;
  const provided=request.headers.get("x-abhi-worker-secret");
  if(!expected||!provided||provided!==expected)return Response.json({error:"Unauthorized."},{status:401});
  try{
    const workerId="worker-"+crypto.randomUUID();
    const jobs=await supabaseRpc<Array<{queue_id:string;job_id:string;document_id:string;owner_id:string;attempts:number}>>("claim_document_ingestion_job",{worker_id:workerId});
    const job=jobs?.[0];
    if(!job)return Response.json({processed:false,status:"idle"});
    try{
      const result=await processQueuedDocument(job.document_id,job.owner_id,job.job_id);
      return Response.json({processed:true,jobId:job.job_id,...result});
    }catch(error){
      const message=error instanceof Error?error.message:"Worker failed.";
      const nextAttemptAt=new Date(Date.now()+Math.min(60*60*1000,Math.pow(2,Math.max(0,job.attempts-1))*5000)).toISOString();
      const status=job.attempts>=5?"failed":"queued";
      await supabaseRest({path:"document_ingestion_queue?id=eq."+encodeURIComponent(job.queue_id),method:"PATCH",body:{status,last_error:message,next_attempt_at:nextAttemptAt,locked_at:null,locked_by:null,updated_at:new Date().toISOString()}}).catch(()=>undefined);
      return Response.json({processed:true,jobId:job.job_id,status,error:message},{status:status==="failed"?500:202});
    }
  }catch(error){
    return Response.json({error:error instanceof Error?error.message:"Worker unavailable."},{status:500});
  }
}
