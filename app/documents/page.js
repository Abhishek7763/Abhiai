'use client';
import {useRef,useState} from 'react';
import {readDocument,DOCUMENT_ACCEPT} from '../../lib/read-document';
import {recognizeImage} from '../../lib/local-ocr';

export default function DocumentStudio(){
 const [file,setFile]=useState(null),[mode,setMode]=useState('document'),[language,setLanguage]=useState('eng+hin'),[result,setResult]=useState(''),[notice,setNotice]=useState(''),[error,setError]=useState(''),[progress,setProgress]=useState(''),[busy,setBusy]=useState(false),[copied,setCopied]=useState(false);
 const lock=useRef(false);
 function clear(){setFile(null);setResult('');setNotice('');setError('');setCopied(false)}
 async function extract(){
  if(!file||lock.current)return;
  lock.current=true;setBusy(true);setResult('');setError('');setNotice('');setCopied(false);setProgress('Preparing…');
  try{
   if(mode==='document'){
    const doc=await readDocument(file);setResult(doc.text);setNotice(doc.details+(doc.truncated?' · Partial extraction. Only the displayed text is available.':''));
   }else{
    const out=await recognizeImage(file,language,p=>setProgress(p.status+' · '+Math.round(p.progress*100)+'%'));
    setResult(out.text);setNotice('OCR estimate'+(out.confidence!==null?': '+out.confidence+'% confidence':'')+' · Verify extracted names and numbers.');
   }
  }catch(e){setError(e.message||'Extraction failed. Try a smaller file.')}
  finally{lock.current=false;setBusy(false);setProgress('')}
 }
 async function copy(){try{await navigator.clipboard.writeText(result);setCopied(true)}catch{setError('Copy failed; select and copy the text manually.')}}
 function download(){const url=URL.createObjectURL(new Blob([result],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='abhiai-extracted.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 return <main className="studio-shell document-studio">
 <header><a href="/">← AbhiAI Chat</a><span className="studio-pill">On-device tools</span></header>
 <h1>Document Studio</h1><p>Extract and review text before sharing it with an AI model. Your file is processed in this browser.</p>
 <div className="studio-actions"><button aria-pressed={mode==='document'} disabled={busy} onClick={()=>{clear();setMode('document')}}>Documents</button><button aria-pressed={mode==='ocr'} disabled={busy} onClick={()=>{clear();setMode('ocr')}}>Image OCR</button></div>
 <section className="studio-controls">
 {mode==='ocr'?<label>Recognition language<select value={language} disabled={busy} onChange={e=>setLanguage(e.target.value)}><option value="eng+hin">Hindi + English</option><option value="eng">English</option><option value="hin">Hindi</option></select></label>:<p>PDF, Word (.docx), Excel (.xlsx), TXT, Markdown, CSV, JSON. Documents up to 10 MiB; extraction capped at 9,000 characters.</p>}
 <label className="studio-upload">Choose {mode==='ocr'?'an image':'a document'}<input key={mode} type="file" disabled={busy} accept={mode==='ocr'?'image/png,image/jpeg,image/webp':DOCUMENT_ACCEPT} onChange={e=>{clear();setFile(e.target.files?.[0]||null);e.target.value=''}}/></label>
 {file&&<p>{file.name} · {Math.ceil(file.size/1024)} KiB</p>}
 <button className="studio-download" disabled={!file||busy} onClick={extract}>{busy?'Extracting…':'Extract text'}</button>
 {busy&&<p role="status">{progress}</p>}{error&&<p role="alert">{error}</p>}
 {notice&&<p role="status">{notice}</p>}
 {result&&<><label>Extracted text (editable)<textarea rows={12} value={result} onChange={e=>{setResult(e.target.value);setCopied(false)}}/></label><div className="studio-actions"><button onClick={copy}>{copied?'Copied ✓':'Copy text'}</button><button onClick={download}>Download TXT</button><a href="/">Return to chat</a></div></>}
 </section>
 <footer>Scanned PDFs need OCR: convert individual pages to images first. Old DOC/XLS files, ZIP archive browsing, full-document retrieval and layout-preserving conversion are not supported yet. Large OCR models load from this site on first use.</footer>
 </main>
}
