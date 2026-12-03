let engine;
function loadEngine(){
 if(window.Tesseract)return Promise.resolve(window.Tesseract);
 if(!engine)engine=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='/vendor/ocr/tesseract.min.js';script.async=true;
  script.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(Error('OCR engine unavailable'));
  script.onerror=()=>reject(Error('OCR engine could not load'));
  document.head.append(script);
 }).catch(e=>{engine=undefined;throw e});
 return engine;
}
export async function recognizeImage(file,language='eng+hin',onProgress=()=>{}){
 if(!['eng','hin','eng+hin'].includes(language))throw Error('Invalid OCR language');
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>15*1024*1024||!file.size)throw Error('Choose a JPEG, PNG or WebP image under 15 MiB');
 const url=URL.createObjectURL(file);
 let worker;
 try{
  const image=new Image();
  await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('Image decode failed'));image.src=url});
  const w=image.naturalWidth,h=image.naturalHeight;
  if(!w||!h||w*h>40000000)throw Error('Image dimensions exceed limit');
  const ratio=Math.min(1,2600/Math.max(w,h));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const Tesseract=await loadEngine();
  worker=await Tesseract.createWorker(language.split('+'),1,{workerPath:'/vendor/ocr/worker.min.js',corePath:'/vendor/ocr/core',langPath:'/vendor/ocr/lang',workerBlobURL:false,logger:event=>onProgress({status:String(event.status||''),progress:Number(event.progress)||0})});
  const {data}=await worker.recognize(canvas);
  const text=String(data.text||'').trim();
  if(!text)throw Error('No text detected. Try a sharper, well-lit image.');
  return {text,confidence:Number.isFinite(data.confidence)?Math.round(data.confidence):null};
 }finally{URL.revokeObjectURL(url);if(worker)await worker.terminate()}
}
