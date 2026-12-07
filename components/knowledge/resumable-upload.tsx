"use client";

import {useState} from "react";
import * as tus from "tus-js-client";
import {createClient} from "@/lib/supabase/client";

export function ResumableKnowledgeUpload({workspaceId,onComplete,onProgress}:{workspaceId:string|null;onComplete:()=>void;onProgress?:(name:string,percent:number)=>void}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");

  async function upload(file:File){
    setBusy(true);setError("");
    try{
      const init=await fetch("/api/documents/resumable/start",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:file.name,mimeType:file.type,size:file.size,workspaceId})});
      const meta=await init.json();if(!init.ok)throw new Error(meta.error??"Unable to initialize resumable upload.");
      const supabase=createClient();
      const {data:{session}}=await supabase.auth.getSession();
      if(!session?.access_token)throw new Error("Authentication session unavailable.");
      await new Promise<void>((resolve,reject)=>{
        const upload=new tus.Upload(file,{
          endpoint:meta.uploadEndpoint,
          retryDelays:[0,3000,5000,10000,20000],
          chunkSize:6*1024*1024,
          headers:{authorization:"Bearer "+session.access_token,apikey:process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,"x-upsert":"false"},
          uploadDataDuringCreation:true,
          removeFingerprintOnSuccess:true,
          metadata:{bucketName:meta.bucket,objectName:meta.path,contentType:file.type||"application/octet-stream",cacheControl:"3600"},
          onProgress(uploaded,total){onProgress?.(file.name,Math.round(uploaded/total*100));},
          onError(err){reject(err);},
          async onSuccess(){
            try{
              const done=await fetch("/api/documents/resumable/complete",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:meta.path,name:file.name,mimeType:file.type,size:file.size,workspaceId})});
              const body=await done.json();if(!done.ok)throw new Error(body.error??"Unable to finalize upload.");
              resolve();
            }catch(err){reject(err);}
          }
        });
        upload.findPreviousUploads().then(previous=>{if(previous.length)upload.resumeFromPreviousUpload(previous[0]);upload.start();}).catch(reject);
      });
      onProgress?.(file.name,100);onComplete();
    }catch(e){setError(e instanceof Error?e.message:"Resumable upload failed.");}
    finally{setBusy(false);}
  }

  return <div className="space-y-2">
    <label className={"inline-flex cursor-pointer items-center rounded-xl border border-white/10 px-4 py-2 text-sm "+(busy?"pointer-events-none opacity-50":"")}>
      {busy?"Uploading…":"Large file upload"}
      <input type="file" className="hidden" onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f)}} accept=".pdf,.doc,.docx,.txt,.md,.markdown,.csv,.xls,.xlsx,.ppt,.pptx,.json,.xml,.html,.htm,.png,.jpg,.jpeg,.webp,.gif"/>
    </label>
    {error&&<p className="text-xs text-red-300">{error}</p>}
  </div>;
}
