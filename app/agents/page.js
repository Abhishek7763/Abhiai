'use client';
import {useEffect,useRef,useState} from 'react';
import {parsePlan,executeStep} from '../../lib/local-tools.mjs';
export default function Agents(){
 const [task,setTask]=useState(''),[token,setToken]=useState(''),[plan,setPlan]=useState([]),[results,setResults]=useState({}),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const active=useRef(null);
 useEffect(()=>()=>active.current?.abort(),[]);
 async function propose(){
  if(active.current||!task.trim()||!token)return;
  const controller=new AbortController();active.current=controller;setBusy(true);setError('');setPlan([]);setResults({});
  try{
   const prompt='Create a JSON array of 1–5 proposed steps using ONLY calculator (decimal arithmetic with + - * / % and parentheses) or text_stats (counts words, characters and lines). Each step must be {"tool":"calculator" or "text_stats","input":"literal input"}. Do not reference results of other steps. Return valid JSON only. User task: '+task;
   const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({messages:[{role:'user',content:prompt}]}),signal:controller.signal});const data=await r.json();if(!r.ok)throw Error(data.error||'Plan unavailable');if(!controller.signal.aborted)setPlan(parsePlan(data.answer));
  }catch(e){if(!controller.signal.aborted)setError('Could not obtain a valid supported plan: '+e.message)}
  finally{if(active.current===controller){active.current=null;setBusy(false)}}
 }
 function run(i){try{setResults(old=>({...old,[i]:{result:executeStep(plan[i])}}))}catch(e){setResults(old=>({...old,[i]:{error:e.message}}))}}
 function manual(tool){if(busy)return;setPlan([{tool,input:task}]);setResults({});setError('')}
 return <main className="studio-shell document-studio"><header><a href="/">← AbhiAI Chat</a><span className="studio-pill">Reviewed tool execution</span></header><h1>Agent Workspace</h1><p>Ask AI to propose a bounded plan, review the exact tool inputs, and approve individual steps. Tools execute locally; no autonomous browsing, shell access, external actions or arbitrary code execution.</p><section className="studio-controls"><label>Task or literal tool input<textarea value={task} disabled={busy} maxLength={10000} onChange={e=>setTask(e.target.value)}/></label><label>Private preview token (only needed for AI planning)<input type="password" autoComplete="off" value={token} disabled={busy} onChange={e=>setToken(e.target.value)}/></label><div className="studio-actions"><button disabled={busy||!task.trim()||!token} onClick={propose}>Propose AI plan</button><button disabled={!busy} onClick={()=>active.current?.abort()}>Stop</button><button disabled={busy||!task.trim()} onClick={()=>manual('calculator')}>Calculator</button><button disabled={busy||!task.trim()} onClick={()=>manual('text_stats')}>Text stats</button></div>{error&&<p role="alert">{error}</p>}</section>{plan.length>0&&<section className="studio-controls"><h2>Review steps</h2>{plan.map((step,i)=><article key={i}><strong>{i+1}. {step.tool}</strong><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{step.input}</p><button onClick={()=>run(i)}>Approve and run</button>{results[i]&&<pre style={{whiteSpace:'pre-wrap'}}>{JSON.stringify(results[i],null,2)}</pre>}</article>)}</section>}<footer>AI planning sends the task to the configured free model. Tool execution itself needs no AI service. Only the two listed tools are allowed.</footer></main>
}
