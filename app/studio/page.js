'use client';
import {useEffect,useRef,useState} from 'react';

const supported=['image/jpeg','image/png','image/webp'];
const defaults={brightness:100,contrast:100,saturation:100,rotation:0,flip:false};
export default function ImageStudio(){
 const canvasRef=useRef(null),sourceRef=useRef(null),requestRef=useRef(0);
 const [source,setSource]=useState(null),[settings,setSettings]=useState(defaults),[error,setError]=useState(''),[loading,setLoading]=useState(false),[format,setFormat]=useState('image/png');
 async function load(file){
  if(!file)return;
  const request=++requestRef.current;setError('');setLoading(true);
  if(!supported.includes(file.type)||file.size>15*1024*1024){setError('Select a JPEG, PNG or WebP image under 15 MiB.');setLoading(false);return}
  const url=URL.createObjectURL(file);
  try{
   const image=new Image();
   await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('Image could not be decoded.'));image.src=url});
   if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>40000000)throw Error('Image dimensions are too large.');
   if(request!==requestRef.current)return;
   const ratio=Math.min(1,2400/Math.max(image.naturalWidth,image.naturalHeight));
   sourceRef.current=image;
   setSource({name:file.name.slice(0,120),width:Math.max(1,Math.round(image.naturalWidth*ratio)),height:Math.max(1,Math.round(image.naturalHeight*ratio))});
   setSettings(defaults);
  }catch(e){if(request===requestRef.current)setError(e.message||'Image load failed.')}
  finally{URL.revokeObjectURL(url);if(request===requestRef.current)setLoading(false)}
 }
 useEffect(()=>{
  const canvas=canvasRef.current,image=sourceRef.current;if(!source||!canvas||!image)return;
  const {width,height}=source,{rotation,flip,brightness,contrast,saturation}=settings;
  const swap=rotation%180!==0;
  canvas.width=swap?height:width;canvas.height=swap?width:height;
  const ctx=canvas.getContext('2d');
  if(!ctx){setError('Canvas editing is unavailable.');return}
  ctx.save();ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(rotation*Math.PI/180);ctx.scale(flip?-1:1,1);
  ctx.filter='brightness('+brightness+'%) contrast('+contrast+'%) saturate('+saturation+'%)';
  ctx.drawImage(image,-width/2,-height/2,width,height);ctx.restore();
 },[source,settings]);
 function reset(){setSettings(defaults)}
 function clear(){requestRef.current++;sourceRef.current=null;setSource(null);setSettings(defaults);setError('');setLoading(false)}
 function download(){
  const canvas=canvasRef.current;if(!canvas||!source)return;
  const output=document.createElement('canvas');output.width=canvas.width;output.height=canvas.height;
  const ctx=output.getContext('2d');if(!ctx){setError('Export unavailable.');return}
  if(format==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,output.width,output.height)}
  ctx.drawImage(canvas,0,0);
  output.toBlob(blob=>{if(!blob){setError('Export failed.');return}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='abhiai-edited.'+(blob.type==='image/jpeg'?'jpg':blob.type==='image/webp'?'webp':'png');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)},format,.92);
 }
 const update=(key,value)=>setSettings(old=>({...old,[key]:value}));
 return <main className="studio-shell">
  <header><a href="/">← AbhiAI Chat</a><span className="studio-pill">Local tools</span></header>
  <h1>Image Studio</h1><p>Edit and export your images privately. Files stay in this browser; no AI credits are used.</p>
  <label className="studio-upload">Choose an image<input type="file" accept="image/jpeg,image/png,image/webp" disabled={loading} onChange={e=>{const file=e.target.files?.[0];e.target.value='';load(file)}}/></label>
  {error&&<p role="alert">{error}</p>}{loading&&<p role="status">Preparing image…</p>}
  {source&&<div className="studio-grid"><section className="studio-preview"><p>{source.name} · {source.width} × {source.height} source workspace</p><canvas ref={canvasRef} aria-label="Edited image preview"/></section>
   <section className="studio-controls"><h2>Adjustments</h2>
   {[['brightness','Brightness',0,200],['contrast','Contrast',0,200],['saturation','Saturation',0,200]].map(([key,label,min,max])=><label key={key}>{label} · {settings[key]}%<input type="range" min={min} max={max} value={settings[key]} onChange={e=>update(key,Number(e.target.value))}/></label>)}
   <div className="studio-actions"><button onClick={()=>update('rotation',(settings.rotation+90)%360)}>Rotate 90°</button><button onClick={()=>update('flip',!settings.flip)} aria-pressed={settings.flip}>Flip</button><button onClick={()=>update('saturation',0)}>Grayscale</button><button onClick={reset}>Reset</button></div>
   <label>Export format<select value={format} onChange={e=>setFormat(e.target.value)}><option value="image/png">PNG</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option></select></label>
   <button className="studio-download" onClick={download}>Download edited image</button><button onClick={clear}>Remove image</button>
   </section></div>}
   <footer>AI generation, prompt-based editing and cloud gallery are not enabled yet. Maximum editing resolution: 2400 pixels on the longer edge.</footer>
 </main>
}
