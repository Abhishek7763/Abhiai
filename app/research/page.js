'use client';
import {useRef,useState,useEffect} from 'react';
import MessageContent from '../../components/message-content';
export default function Research(){
 const [query,setQuery]=useState(''),[language,setLanguage]=useState('en'),[result,setResult]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const active=useRef(null);
 useEffect(()=>()=>active.current?.abort(),[]);
 async function run(summarize){
  if(active.current||!query.trim())return;
  const controller=new AbortController();active.current=controller;setBusy(true);setError('');setResult(null);
  try{const r=await fetch('/api/research',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,language,summarize}),signal:controller.signal});const d=await r.json();if(!r.ok)throw Error(d.error||'Research unavailable');if(!controller.signal.aborted)setResult(d)}
  catch(e){if(!controller.signal.aborted)setError(e.message||'Request failed')}
  finally{if(active.current===controller){active.current=null;setBusy(false)}}
 }
 return <main className="studio-shell document-studio"><header><a href="/">← AbhiAI Chat</a><span className="studio-pill">Source research</span></header><h1>Research Workspace</h1><p>Collect up to three queries from Hindi or English Wikipedia. Review the excerpts and optionally request a free-model summary. This is encyclopedia research, not full-web or live-news research.</p><section className="studio-controls"><label>Private preview token<input type="password" autoComplete="off" value={token} disabled={busy} onChange={e=>setToken(e.target.value)}/></label><label>Search language<select value={language} disabled={busy} onChange={e=>setLanguage(e.target.value)}><option value="en">English Wikipedia</option><option value="hi">Hindi Wikipedia</option></select></label><label>Search queries (one per line, maximum 3)<textarea rows={4} maxLength={600} disabled={busy} value={query} onChange={e=>setQuery(e.target.value)}/></label><div className="studio-actions"><button disabled={busy||!query.trim()} onClick={()=>run(false)}>Find sources</button><button disabled={busy||!query.trim()} onClick={()=>run(true)}>Find and summarize</button><button disabled={!busy} onClick={()=>active.current?.abort()}>Stop</button></div>{busy&&<p role="status">Collecting sources…</p>}{error&&<p role="alert">{error}</p>}</section>{result&&<section className="studio-controls">{result.failures?.length>0&&<p>Some queries failed: {result.failures.join(', ')}</p>}{result.summaryError&&<p role="alert">{result.summaryError}</p>}{result.answer&&<><h2>AI summary</h2><MessageContent content={result.answer}/></>}<h2>Retrieved sources ({result.sources.length})</h2>{result.sources.map((s,i)=><article key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">[{i+1}] {s.title}</a><p>{s.snippet}</p><small>{s.source}</small></article>)}</section>}<footer>Wikipedia excerpts are attributed to their linked articles (CC BY-SA, subject to applicable terms). Search terms go to Wikipedia; AI summaries send the retrieved excerpts and question to the selected AI provider.</footer></main>
}
