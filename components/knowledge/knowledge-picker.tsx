"use client";

import {useEffect,useState} from "react";

type Workspace={id:string;name:string};
type Doc={id:string;name:string;status:string;workspace_id:string|null};

export function KnowledgePicker({onChange}:{onChange:(workspaceId:string|null,documentIds:string[])=>void}){
  const [open,setOpen]=useState(false);const [workspaces,setWorkspaces]=useState<Workspace[]>([]);const [docs,setDocs]=useState<Doc[]>([]);
  const [workspaceId,setWorkspaceId]=useState("");const [selected,setSelected]=useState<string[]>([]);
  useEffect(()=>{fetch("/api/knowledge/workspaces",{cache:"no-store"}).then(r=>r.json()).then(d=>{if(Array.isArray(d.workspaces))setWorkspaces(d.workspaces)}).catch(()=>undefined)},[]);
  useEffect(()=>{const q=workspaceId?"?workspaceId="+encodeURIComponent(workspaceId):"";fetch("/api/documents"+q,{cache:"no-store"}).then(r=>r.json()).then(d=>{if(Array.isArray(d.documents))setDocs(d.documents)}).catch(()=>undefined)},[workspaceId]);
  function toggle(id:string){setSelected(x=>x.includes(id)?x.filter(v=>v!==id):[...x,id])}
  function apply(){onChange(workspaceId||null,selected);setOpen(false)}
  return <div className="relative">
    <button type="button" onClick={()=>setOpen(v=>!v)} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-white/60 hover:bg-white/5">Knowledge {selected.length ? "· "+selected.length : ""}</button>
    {open&&<div className="absolute bottom-10 left-0 z-30 w-80 rounded-2xl border border-white/10 bg-[#0b0b0b] p-4 shadow-2xl">
      <p className="text-sm font-medium">Knowledge sources</p>
      <select value={workspaceId} onChange={e=>{setWorkspaceId(e.target.value);setSelected([])}} className="mt-3 w-full rounded-xl border border-white/10 bg-black px-3 py-2 text-xs">
        <option value="">Personal / all accessible</option>{workspaces.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}
      </select>
      <div className="mt-3 max-h-48 space-y-1 overflow-y-auto">
        {docs.map(d=><label key={d.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-xs hover:bg-white/5">
          <input type="checkbox" disabled={d.status!=="ready"} checked={selected.includes(d.id)} onChange={()=>toggle(d.id)}/>
          <span className="min-w-0 flex-1 truncate">{d.name}</span><span className="text-white/25">{d.status}</span>
        </label>)}
        {!docs.length&&<p className="p-3 text-xs text-white/30">No documents available.</p>}
      </div>
      <div className="mt-3 flex justify-between"><a href="/knowledge" className="text-xs text-white/40 hover:text-white">Manage knowledge</a><button type="button" onClick={apply} className="rounded-lg bg-white px-3 py-1.5 text-xs text-black">Apply</button></div>
    </div>}
  </div>
}
