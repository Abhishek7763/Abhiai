'use client';
import {useState,useEffect,useRef} from 'react';
import MessageContent from '../../components/message-content';
export default function Demo(){
 const [status,setStatus]=useState(null),[draft,setDraft]=useState(''),[answer,setAnswer]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const active=useRef(null);
 useEffect(()=>{let mounted=true;fetch('/api/demo/status',{cache:'no-store'}).then(r=>r.json()).then(d=>{if(mounted)setStatus(d.enabled===true)}).catch(()=>{if(mounted)setStatus(false)});return()=>{mounted=false;active.current?.abort()}},[]);
 async function send(e){e.preventDefault();if(active.current||!status||!draft.trim())return;const controller=new AbortController();active.current=controller;setBusy(true);setError('');setAnswer('');
 try{const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:[{role:'user',content:draft.trim()}]}),signal:controller.signal});const d=await r.json();if(!r.ok||typeof d.answer!=='string')throw Error(d.error||'Demo unavailable');if(!controller.signal.aborted)setAnswer(d.answer)}
 catch(e){if(!controller.signal.aborted)setError(e.message||'Demo unavailable')}finally{if(active.current===controller){active.current=null;setBusy(false)}}
 }
 return <main className="studio-shell document-studio"><header><a href="/">← AbhiAI Chat</a><span className="studio-pill">Public demo</span></header><div className="brand-lockup"><img src="/branding/abhiai-official-mark.svg" width="48" height="43" alt="AbhiAI"/></div><h1>Try AbhiAI</h1><p>Short text questions only. No login, attachments, memory, research, or saved history. Messages are sent to the configured free AI model.</p><section className="studio-controls">{status===null?<p role="status">Checking availability…</p>:status===false?<p role="status">Public demo is currently disabled. The owner will enable it after quota and security checks.</p>:<form onSubmit={send} className="voice-form"><label>Ask a question<textarea maxLength={1200} value={draft} disabled={busy} onChange={e=>setDraft(e.target.value)}/></label><small>{draft.length} / 1200 characters</small><div className="studio-actions"><button disabled={busy||!draft.trim()}>Ask AbhiAI</button><button type="button" disabled={!busy} onClick={()=>active.current?.abort()}>Stop</button></div></form>}{error&&<p role="alert">{error}</p>}{answer&&<MessageContent content={answer}/>}</section><footer>Daily usage is shared and limited. Availability is not guaranteed. Do not enter confidential information.</footer></main>
}
