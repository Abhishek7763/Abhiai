'use client';
import {useState,useRef} from 'react';
import MessageContent from '../../components/message-content';
import {recentContext} from '../../lib/chat-context.mjs';
import {login,logout,conversations,messages,createConversation,addMessage,deleteConversation} from '../../lib/private-client.mjs';
export default function PrivateChat(){
 const [session,setSession]=useState(null),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[rows,setRows]=useState([]),[id,setId]=useState(null),[thread,setThread]=useState([]),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[unsaved,setUnsaved]=useState('');
 const lock=useRef(false);
 async function run(fn){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn()}catch(e){setError(e.message||'Operation failed')}finally{lock.current=false;setBusy(false)}}
 function reset(){setSession(null);setRows([]);setId(null);setThread([]);setDraft('');setUnsaved('')}
 async function refresh(s=session){setRows(await conversations(s.token))}
 async function signIn(){
  let s;
  try{s=await login(email,password);const check=await fetch('/api/owner/session',{headers:{'X-AbhiAI-Owner-Session':s.token},cache:'no-store'});if(!check.ok)throw Error('Owner access is not configured or this account is not authorized');await refresh(s);setSession(s)}
  catch(e){if(s)await logout(s.token).catch(()=>{});throw e}
  finally{setPassword('')}
 }
 async function answer(nextId,next){
  const response=await fetch('/api/chat',{method:'POST',headers:{'X-AbhiAI-Owner-Session':session.token,'Content-Type':'application/json'},body:JSON.stringify({messages:recentContext(next),privateOnly:true,stream:false})});
  const data=await response.json();if(!response.ok||typeof data.answer!=='string')throw Error('AI request failed; your message is saved. Use Retry answer.');
  try{await addMessage(session,nextId,'assistant',data.answer)}
  catch{setUnsaved(data.answer);throw Error('Reply received, but saving failed. Copy the unsaved response before reloading.')}
  setThread([...next,{role:'assistant',content:data.answer}]);
 }
 return <main className="admin-shell"><a href="/">← AbhiAI Chat</a><h1>Private Owner Workspace</h1><p>Cloud chat is available only to the configured Supabase owner. Sessions are held in memory and are not stored in browser history.</p>{error&&<p role="alert">{error}</p>}
 {!session?<form onSubmit={e=>{e.preventDefault();run(signIn)}}><label>Email<input type="email" autoComplete="username" required value={email} disabled={busy} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" autoComplete="current-password" required value={password} disabled={busy} onChange={e=>setPassword(e.target.value)}/></label><button disabled={busy}>Sign in</button></form>:<>
 <div><button disabled={busy} onClick={()=>run(async()=>{try{await logout(session.token)}finally{reset()}})}>Sign out</button><button disabled={busy||!!unsaved} onClick={()=>{setId(null);setThread([]);setDraft('')}}>New chat</button><button disabled={busy||!!unsaved} onClick={()=>run(()=>refresh())}>Refresh history</button></div>
 <div className="admin-grid">{rows.map(row=><article key={row.id}><button disabled={busy||!!unsaved} onClick={()=>run(async()=>{setThread(await messages(session.token,row.id));setId(row.id);setDraft('')})}>{row.title}</button><button disabled={busy||!!unsaved} onClick={()=>{if(confirm('Delete this cloud chat?'))run(async()=>{await deleteConversation(session.token,row.id);if(id===row.id){setId(null);setThread([])}await refresh()})}}>Delete</button></article>)}</div>
 <section className="thread">{thread.map((m,i)=><article className={'message '+m.role} key={m.id||i}><strong>{m.role==='user'?'You':'AbhiAI'}</strong>{m.role==='assistant'?<MessageContent content={m.content}/>:<p style={{whiteSpace:'pre-wrap'}}>{m.content}</p>}</article>)}</section>
 {unsaved&&<section><h2>Unsaved reply</h2><textarea readOnly value={unsaved}/><button onClick={()=>{if(confirm('Discard this unsaved reply?'))setUnsaved('')}}>Dismiss</button></section>}
 {id&&thread.at(-1)?.role==='user'&&!unsaved&&<button disabled={busy} onClick={()=>run(()=>answer(id,thread))}>Retry answer</button>}
 <form onSubmit={e=>{e.preventDefault();run(async()=>{const prompt=draft.trim();if(!prompt||unsaved)return;const nextId=id||await createConversation(session,prompt);setId(nextId);await addMessage(session,nextId,'user',prompt);const next=[...thread,{role:'user',content:prompt}];setThread(next);setDraft('');await answer(nextId,next);await refresh()})}}><label>Message<textarea required maxLength={12000} value={draft} disabled={busy||!!unsaved} onChange={e=>setDraft(e.target.value)}/></label><button disabled={busy||!!unsaved||!draft.trim()}>Send</button></form></>}
 <footer>Cloud access still depends on verified database row-level policies and configuration. If a session expires, sign out and sign in again.</footer></main>
}
