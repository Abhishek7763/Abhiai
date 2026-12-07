import {getCurrentUser} from "@/lib/supabase/auth";
import {getKnowledgeChunk,getKnowledgeDocument} from "@/lib/documents/service";

export const dynamic="force-dynamic";

export default async function KnowledgeDocumentPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{chunk?:string}>}){
 const user=await getCurrentUser();if(!user)return <main className="p-8 text-white">Authentication required.</main>;
 const {id}=await params;const query=await searchParams;const doc=await getKnowledgeDocument(id);
 if(!doc)return <main className="min-h-screen bg-[#050505] p-8 text-white"><p>Document not found or not accessible.</p></main>;
 const chunkIndex=query.chunk?Math.max(0,Number.parseInt(query.chunk,10)):0;
 const chunk=Number.isFinite(chunkIndex)?await getKnowledgeChunk(id,chunkIndex):null;
 return <main className="min-h-screen bg-[#050505] p-6 text-white md:p-10"><div className="mx-auto max-w-4xl">
   <a href="/knowledge" className="text-xs text-white/40">← Knowledge Workspace</a>
   <div className="mt-5 rounded-3xl border border-white/10 bg-white/[0.03] p-6">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-2xl font-semibold">{doc.name}</h1><p className="mt-1 text-xs text-white/35">{doc.file_type.toUpperCase()} · {Math.round(doc.size_bytes/1024)} KB · {doc.status}</p></div><a href={"/api/documents/"+id+"?download=1"} className="rounded-xl border border-white/10 px-4 py-2 text-sm">Open file</a></div>
    {chunk&&<section className="mt-8"><p className="text-xs uppercase tracking-wide text-white/30">Retrieved source · chunk {chunk.chunk_index+1}{chunk.metadata?.page?" · page "+chunk.metadata.page:""}</p><pre className="mt-3 whitespace-pre-wrap rounded-2xl border border-white/10 bg-black/30 p-5 text-sm leading-7 text-white/75">{chunk.content}</pre></section>}
    {!chunk&&<p className="mt-8 text-sm text-white/40">No chunk selected.</p>}
   </div>
 </div></main>;
}
