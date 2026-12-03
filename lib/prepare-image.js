const supported=['image/png','image/jpeg','image/webp'];
const dataLimit=440000;
export async function prepareImage(file){
  if(!supported.includes(file.type)||file.size>15*1024*1024)throw Error('Use JPEG, PNG or WebP under 15 MB');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();
    await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Image could not be decoded'));img.src=url});
    if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>40000000)throw Error('Image dimensions too large');
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Image compression unavailable');
    const originalScale=Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight));
    for(const scale of [1,.8,.6,.45]){
      canvas.width=Math.max(1,Math.round(img.naturalWidth*originalScale*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*originalScale*scale));
      ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
      for(const quality of [.9,.76,.62]){
        const data=canvas.toDataURL('image/jpeg',quality).split(',')[1];
        if(data&&data.length<=dataLimit)return {mime:'image/jpeg',data,name:file.name.slice(0,120)};
      }
    }
    throw Error('Image could not fit the upload limit');
  }finally{URL.revokeObjectURL(url)}
}
