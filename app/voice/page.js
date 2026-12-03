'use client';
import {useState,useRef,useEffect} from 'react';
import {recentContext} from '../../lib/chat-context.mjs';
export default function Voice(){
 const [lang,setLang]=useState('hi-IN'),[adminMode,setAdminMode]=useState(false),[phase,setPhase]=useState('idle'),[draft,setDraft]=useState(''),[thread,setThread]=useState([]),[error,setError]=useState(''),[autoSpeak,setAutoSpeak]=useState(true);
 const rec=useRef(null),request=useRef(null),generation=useRef(0),locked=useRef(false);
 function stop(){generation.current++;const r=rec.current;rec.current=null;try{r?.abort()}catch{}request.current?.abort();request.current=null;window.speechSynthesis?.cancel();locked.current=false;setPhase('idle')}
 useEffect(()=>{const hide=()=>{if(document.hidden)stop()};setAdminMode(new URLSearchParams(window.location.search).get('mode')==='admin');document.addEventListener('visibilitychange',hide);return()=>{generation.current++;try{rec.current?.abort()}catch{}request.current?.abort();window.speechSynthesis?.cancel();document.removeEventListener('visibilitychange',hide)}},[]);
 function listen(){
  if(locked.current)return;
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Speech){setError('Speech recognition is unavailable in this browser. Use typed input.');return}
  stop();setError('');const seq=generation.current;const r=new Speech();rec.current=r;locked.current=true;r.lang=lang;r.continuous=false;r.interimResults=true;
  r.onresult=e=>{if(seq!==generation.current)return;setDraft(Array.from(e.results).map(x=>x[0].transcript).join(' ').slice(0,12000))};
  r.onerror=e=>{if(seq!==generation.current)return;setError('Microphone: '+e.error);locked.current=false;setPhase('idle')};
  r.onend=()=>{if(seq!==generation.current)return;rec.current=null;locked.current=false;setPhase('idle')};
  try{r.start();setPhase('listening')}catch{locked.current=false;setPhase('idle');setError('Could not start microphone')}
 }
 function speak(text,seq=generation.current){
  if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){setError('Speech playback is unavailable');return}
  window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text.slice(0,6000));u.lang=lang;
  u.onend=()=>{if(seq===generation.current){locked.current=false;setPhase('idle')}};
  u.onerror=()=>{if(seq===generation.current){locked.current=false;setPhase('idle');setError('Voice playback unavailable')}};
  locked.current=true;setPhase('speaking');try{window.speechSynthesis.speak(u)}catch{locked.current=false;setPhase('idle');setError('Voice playback unavailable')}
 }
 async function send(e){
  e.preventDefault();if(locked.current||!draft.trim())return;
  const seq=++generation.current,controller=new AbortController();request.current=controller;locked.current=true;setPhase('thinking');setError('');
  const next=[...thread,{role:'user',content:draft.trim()}];
  try{const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:recentContext(next,adminMode?{}:{maxMessages:12,maxText:36000}),privateOnly:adminMode,stream:false}),signal:controller.signal});const data=await r.json();if(!r.ok||typeof data.answer!=='string')throw Error(data.error||'AI unavailable');if(seq!==generation.current)return;setThread([...next,{role:'assistant',content:data.answer}]);setDraft('');locked.current=false;setPhase('idle');if(autoSpeak)speak(data.answer,seq)}
  catch(e){if(seq===generation.current){setError(e.message||'Request failed');locked.current=false;setPhase('idle')}}
  finally{if(request.current===controller)request.current=null}
 }
 return <main className="studio-shell voice-shell"><header><a href="/">← AbhiAI Chat</a><span className="studio-pill">Voice workspace</span></header><h1>Talk to AbhiAI</h1><p>Tap to speak, review your words, then send. Browser speech services may process audio remotely. No additional paid voice API.</p><div className={'voice-orb '+phase}><img src="/branding/abhiai-official-mark.svg" width="88" height="80" alt="AbhiAI"/></div><p role="status" className="voice-status">{phase==='listening'?'Listening…':phase==='thinking'?'Thinking…':phase==='speaking'?'Speaking…':'Ready'}</p><section className="studio-controls"><label>Language<select disabled={phase!=='idle'} value={lang} onChange={e=>setLang(e.target.value)}><option value="hi-IN">Hindi</option><option value="en-IN">English (India)</option><option value="en-US">English (US)</option></select></label><label>Private preview token<input type="password" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)} disabled={phase!=='idle'}/></label><label><span><input type="checkbox" checked={autoSpeak} onChange={e=>setAutoSpeak(e.target.checked)}/> Read replies aloud</span></label><div className="studio-actions"><button disabled={phase!=='idle'} onClick={listen}>Start microphone</button><button disabled={phase==='idle'} onClick={stop}>Stop</button><button disabled={phase!=='idle'} onClick={()=>{setThread([]);setDraft('');setError('')}}>Clear session</button></div><form className="voice-form" onSubmit={send}><label>Your message<textarea value={draft} disabled={phase!=='idle'} maxLength={12000} onChange={e=>setDraft(e.target.value)} placeholder="Speak or type your message"/></label><button className="studio-download" disabled={phase!=='idle'||!draft.trim()}>Send</button></form>{error&&<p role="alert">{error}</p>}</section><section className="voice-thread">{thread.map((m,i)=><article className="message" key={i}><strong>{m.role==='user'?'You':'AbhiAI'}</strong><p style={{whiteSpace:'pre-wrap'}}>{m.content}</p>{m.role==='assistant'&&<button disabled={phase!=='idle'} onClick={()=>speak(m.content)}>Read aloud</button>}</article>)}</section><footer>Turn-based voice, not realtime audio streaming. This session is not saved to chat history. Browser and installed voice availability vary.</footer></main>
}
