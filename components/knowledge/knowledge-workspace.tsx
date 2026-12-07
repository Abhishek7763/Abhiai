"use client";

import {useCallback,useEffect,useRef,useState} from "react";
import {ResumableKnowledgeUpload} from "./resumable-upload";

type Workspace={id:string;name:string;owner_id:string;created_at:string};
type Doc={id:string;name:string;file_type:string;mime_type:string;size_bytes:number;status:string;metadata:any;created_at:string;processed_at:string|null;workspace_id:string|null};

export function KnowledgeWorkspace(){
  const [workspaces,setWorkspaces]=useState<Workspace[]>([]);
  const [workspaceId,setWorkspaceId]=useState("");
  const [docs,setDocs]=useState<Doc[]>([]);
  const [drag,setDrag]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [progress,setProgress]=useState<Record<string,number>>({});
  const [members,setMembers]=useState<any[]>([]);
  const [memberUserId,setMemberUserId]=useState("");
  const [memberRole,setMemberRole]=useState<"editor"|"viewer">("viewer");
  const inputRef=useRef<HTMLInputElement>(null);

  const load=useCallback(async()=>{
    const [w,d]=await Promise.all([
      fetch("/api/knowledge/workspaces",{cache:"no-store"}).then(r=>r.json()),
      fetch("/api/documents"+(workspaceId?"?workspaceId="+encodeURIComponent(workspaceId):""),{cache:"no-store"}).then(r=>r.json())
    ]);
    if(Array.isArray(w.workspaces)){setWorkspaces(w.workspaces);if(!workspaceId&&w.workspaces[0])setWorkspaceId(w.workspaces[0].id);}
    if(Array.isArray(d.documents))setDocs(d.documents);
  },[workspaceId]);

  useEffect(()=>{load().catch(()=>setError("Could not load knowledge workspace."));},[load]);
  useEffect(()=>{if(!workspaceId)return;fetch("/api/knowledge/workspaces/"+workspaceId+"/members",{cache:"no-store"}).then(r=>r.json()).then(d=>{if(Array.isArray(d.members))setMembers(d.members)}).catch(()=>undefined)},[workspaceId]);

  async function addMember(){if(!workspaceId||!memberUserId.trim())return;const r=await fetch("/api/knowledge/workspaces/"+workspaceId+"/members",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({userId:memberUserId.trim(),role:memberRole})});const d=await r.json();if(!r.ok){setError(d.error??"Could not add member.");return;}setMembers(x=>[...x,d.member]);setMemberUserId("");setNotice("Member added.");}

  async function createWorkspace(){
    const name=window.prompt("Workspace name"); if(!name?.trim())return;
    const r=await fetch("/api/knowledge/workspaces",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name})});
    const d=await r.json(); if(!r.ok){setError(d.error??"Could not create workspace.");return;}
    setWorkspaceId(d.workspace.id);setWorkspaces(x=>[d.workspace,...x]);setNotice("Workspace created.");
  }

  async function upload(files:FileList|File[]){
    const list=Array.from(files); if(!list.length)return; setBusy(true);setError("");setNotice("");
    for(const file of list){
      const form=new FormData();form.append("file",file);if(workspaceId)form.append("workspaceId",workspaceId);
      try{
        await new Promise<void>((resolve,reject)=>{
          const xhr=new XMLHttpRequest();
          xhr.open("POST","/api/documents/upload");
          xhr.upload.onprogress=(event)=>{if(event.lengthComputable)setProgress(p=>({...p,[file.name]:Math.round(event.loaded/event.total*100)}));};
          xhr.onload=async()=>{try{const d=JSON.parse(xhr.responseText||"{}");if(xhr.status<200||xhr.status>=300)throw new Error(d.error??"Upload failed.");setProgress(p=>({...p,[file.name]:100}));setNotice(file.name+" processed.");resolve()}catch(e){reject(e)}};
          xhr.onerror=()=>reject(new Error("Upload failed."));
          xhr.send(form);
        });
      }catch(e){setError((e instanceof Error?e.message:"Upload failed.")+" ("+file.name+")");}
    }
    setBusy(false);await load();
  }

  async function remove(id:string){
    if(!window.confirm("Delete this document?"))return;
    const r=await fetch("/api/documents/"+id,{method:"DELETE"});const d=await r.json();
    if(!r.ok){setError(d.error??"Delete failed.");return;}setDocs(x=>x.filter(v=>v.id!==id));
  }

  async function retry(id:string){
    const r=await fetch("/api/documents/"+id+"/retry",{method:"POST"});const d=await r.json();
    if(!r.ok){setError(d.error??"Retry failed.");return;}setNotice("Retry started.");await load();
  }

  async function download(id:string){
    const r=await fetch("/api/documents/"+id+"?download=1");const d=await r.json();
    if(!r.ok){setError(d.error??"Download failed.");return;}window.open(d.url,"_blank","noopener,noreferrer");
  }

  return <main className="min-h-screen bg-[#050505] text-white">
    <div className="mx-auto max-w-6xl px-4 py-8 md:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div><a href="/" className="text-xs text-white/40">← AbhiAI</a><h1 className="mt-2 text-3xl font-semibold">Knowledge Workspace</h1><p className="mt-1 text-sm text-white/40">Private documents, semantic memory and RAG.</p></div>
        <button onClick={createWorkspace} className="rounded-xl bg-white px-4 py-2 text-sm font-medium text-black">+ Workspace</button>
      </header>
      {(error||notice)&&<div className="mt-5 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm text-white/65">{error||notice}</div>}
      <section className="mt-6 flex flex-wrap gap-2">
        <select value={workspaceId} onChange={e=>setWorkspaceId(e.target.value)} className="rounded-xl border border-white/10 bg-black px-3 py-2 text-sm">{workspaces.length?workspaces.map(w=><option key={w.id} value={w.id}>{w.name}</option>):<option value="">Personal</option>}</select>
        <button onClick={()=>inputRef.current?.click()} disabled={busy} className="rounded-xl border border-white/10 px-4 py-2 text-sm">{busy?"Processing…":"Upload documents"}</button>
        <ResumableKnowledgeUpload workspaceId={workspaceId||null} onComplete={()=>load()} onProgress={(name,percent)=>setProgress(p=>({...p,[name]:percent}))}/>
        <input ref={inputRef} type="file" multiple className="hidden" onChange={e=>e.target.files&&upload(e.target.files)} accept=".pdf,.doc,.docx,.txt,.md,.markdown,.csv,.xls,.xlsx,.ppt,.pptx,.json,.xml,.html,.htm,.png,.jpg,.jpeg,.webp,.gif"/>
      </section>
      <section className="mt-5 rounded-2xl border border-white/10 bg-white/[0.02] p-4"><div className="flex flex-wrap items-center gap-2"><span className="text-xs text-white/40">Workspace members</span><input value={memberUserId} onChange={e=>setMemberUserId(e.target.value)} placeholder="User UUID" className="min-w-64 rounded-lg border border-white/10 bg-black px-3 py-2 text-xs"/><select value={memberRole} onChange={e=>setMemberRole(e.target.value as "editor"|"viewer")} className="rounded-lg border border-white/10 bg-black px-3 py-2 text-xs"><option value="viewer">Viewer</option><option value="editor">Editor</option></select><button onClick={addMember} className="rounded-lg bg-white px-3 py-2 text-xs text-black">Add</button></div><div className="mt-3 flex flex-wrap gap-2">{members.map(m=><span key={m.user_id} className="rounded-full border border-white/10 px-2 py-1 text-[11px] text-white/45">{m.user_id} · {m.role}</span>)}</div></section>
      <div onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);upload(e.dataTransfer.files)}} className={"mt-5 rounded-3xl border border-dashed p-10 text-center "+(drag?"border-white/50 bg-white/5":"border-white/10 bg-white/[0.02]")}>
        <p className="font-medium">Drop multiple documents here</p><p className="mt-1 text-sm text-white/35">PDF, Word, Excel, PowerPoint, text, data and images · 50 MB/file</p>
      </div>
      <section className="mt-7 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
        <div className="grid grid-cols-[1fr_100px_120px_150px] gap-3 border-b border-white/10 px-4 py-3 text-xs uppercase tracking-wide text-white/30"><span>Document</span><span>Type</span><span>Status</span><span>Actions</span></div>
        {docs.length?docs.map(d=><div key={d.id} className="grid grid-cols-[1fr_100px_120px_150px] items-center gap-3 border-b border-white/5 px-4 py-4 text-sm last:border-0"><div><p className="truncate">{d.name}</p><p className="text-xs text-white/30">{Math.round(d.size_bytes/1024)} KB · {new Date(d.created_at).toLocaleString()}</p></div><span className="text-xs text-white/50">{d.file_type.toUpperCase()}</span><span className="text-xs">{d.status}</span><div className="flex gap-2 text-xs"><button onClick={()=>download(d.id)} className="text-white/65 hover:text-white">Open</button>{d.status==="failed"&&<button onClick={()=>retry(d.id)} className="text-white/65 hover:text-white">Retry</button>}<button onClick={()=>remove(d.id)} className="text-red-300/70 hover:text-red-300">Delete</button></div></div>):<div className="p-10 text-center text-sm text-white/30">No documents in this workspace yet.</div>}
      </section>
    </div>
  </main>;
}
