export function validateImage(image){if(!image||!['image/jpeg','image/png','image/webp'].includes(image.mime)||typeof image.data!=='string'||image.data.length>1400000||! /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(image.data))throw Error('Invalid image');const b=Buffer.from(image.data,'base64');const valid=image.mime==='image/png'?b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):image.mime==='image/jpeg'?b[0]===255&&b[1]===216&&b[2]===255:b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP';if(!valid||b.length>1048576)throw Error('Invalid image');return {mime:image.mime,data:image.data}}
export function visionEligible(p,env){return ['gemini','openai','openrouter','groq','nvidia'].includes(p.id)&&[env[p.id.toUpperCase()+'_VISION_MODEL'],...String(env[p.id.toUpperCase()+'_VISION_MODELS']||'').split(',').map(x=>x.trim())].includes(p.model)}
export const MAX_IMAGES=3;
export const MAX_IMAGE_DATA=1400000;
export function messageImages(m){return Array.isArray(m?.images)?m.images:m?.image?[m.image]:[]}
export function hasImages(messages){return messages.some(m=>messageImages(m).length>0)}
export function validateMessageImages(m){
  if(m.images!==undefined&&(!Array.isArray(m.images)||m.image!==undefined))throw Error('Invalid images');
  if(m.image!==undefined&&!m.image)throw Error('Invalid image');
  const images=messageImages(m);
  if(images.length>MAX_IMAGES||(images.length&&m.role!=='user'))throw Error('Invalid images');
  return images.map(validateImage);
}
export function providerMessages(messages,native){
  return messages.map(m=>{
    const images=messageImages(m);
    return native?{role:m.role==='assistant'?'model':'user',parts:[{text:m.content},...images.map(image=>({inlineData:{mimeType:image.mime,data:image.data}}))]}:
      {role:m.role,content:images.length?[{type:'text',text:m.content},...images.map(image=>({type:'image_url',image_url:{url:'data:'+image.mime+';base64,'+image.data}}))]:m.content};
  });
}
