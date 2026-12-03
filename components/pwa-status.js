'use client';
import {useState,useEffect,useRef} from 'react';
export default function PwaStatus({blocked=false}){
 const [online,setOnline]=useState(true),[install,setInstall]=useState(null),[waiting,setWaiting]=useState(false),[notice,setNotice]=useState('');
 const registration=useRef(null),reload=useRef(false);
 useEffect(()=>{
  let live=true,observed=null;
  const connectivity=()=>setOnline(navigator.onLine);
  const prompt=e=>{e.preventDefault();setInstall(e)};
  const installed=()=>{setInstall(null);setNotice('App installed')};
  const changed=()=>{if(reload.current)window.location.reload()};
  const watch=()=>{if(live)setWaiting(Boolean(registration.current?.waiting));const worker=registration.current?.installing;if(worker&&worker!==observed){observed=worker;worker.addEventListener('statechange',watch)}};
  connectivity();window.addEventListener('online',connectivity);window.addEventListener('offline',connectivity);window.addEventListener('beforeinstallprompt',prompt);window.addEventListener('appinstalled',installed);
  if('serviceWorker'in navigator){navigator.serviceWorker.addEventListener('controllerchange',changed);navigator.serviceWorker.register('/sw.js').then(r=>{if(!live)return;registration.current=r;r.addEventListener('updatefound',watch);watch();r.update().catch(()=>{})}).catch(()=>{})}
  return()=>{live=false;window.removeEventListener('online',connectivity);window.removeEventListener('offline',connectivity);window.removeEventListener('beforeinstallprompt',prompt);window.removeEventListener('appinstalled',installed);if('serviceWorker'in navigator)navigator.serviceWorker.removeEventListener('controllerchange',changed);registration.current?.removeEventListener('updatefound',watch);observed?.removeEventListener('statechange',watch)}
 },[]);
 async function installApp(){if(!install)return;try{await install.prompt();const choice=await install.userChoice;setNotice(choice.outcome==='accepted'?'Install accepted':'Install dismissed')}catch{setNotice('Install from the browser menu instead')}finally{setInstall(null)}}
 function update(){const worker=registration.current?.waiting;if(blocked||!worker)return;if(!window.confirm('Reload AbhiAI now? Unsaved drafts and temporary settings will be lost.'))return;reload.current=true;worker.postMessage({type:'ABHIAI_ACTIVATE'});setNotice('Applying update…')}
 return <div className="pwa-status"><span className={online?'online-dot':'offline-dot'} aria-hidden="true"/><small>{online?'Online':'Offline · saved chats only'}</small>{install&&<button type="button" disabled={blocked} onClick={installApp}>Install</button>}{waiting&&<button type="button" disabled={blocked} onClick={update}>Update</button>}{notice&&<small role="status">{notice}</small>}</div>
}
