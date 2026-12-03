import {parseMemory} from './personal-memory.mjs';
const MAGIC=new TextEncoder().encode('ABHIAI2\n');
const LIMIT=12*1024*1024;
export const BACKUP_FILE_LIMIT=LIMIT+64;
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
function checkPassword(password){if(typeof password!=='string'||password.length<12||password.length>256)throw Error('Use a passphrase of 12–256 characters')}
async function derive(password,salt){
 checkPassword(password);
 const material=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
function cleanImage(image){
 if(!image||!['image/png','image/jpeg','image/webp'].includes(image.mime)||typeof image.data!=='string'||image.data.length>1400000||image.data.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(image.data))throw Error('Invalid backup image');
 const bytes=atob(image.data.slice(0,16)),b=Array.from(bytes,c=>c.charCodeAt(0));
 const valid=image.mime==='image/png'?[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v):image.mime==='image/jpeg'?b[0]===255&&b[1]===216&&b[2]===255:bytes.slice(0,4)==='RIFF'&&bytes.slice(8,12)==='WEBP';
 if(!valid||Math.floor(image.data.length*3/4)>1048578)throw Error('Invalid backup image signature');
 return {mime:image.mime,data:image.data,name:typeof image.name==='string'?image.name.slice(0,120):'Attached image'};
}
export function cleanBackup(data){
 if(!data||data.version!==2||!Array.isArray(data.chats)||data.chats.length>200||!Array.isArray(data.notes))throw Error('Unsupported backup format or size');
 const chats=data.chats.map(c=>{
  if(!c||typeof c.title!=='string'||!Array.isArray(c.messages)||!c.messages.length||c.messages.length>500)throw Error('Invalid chat');
  const messages=c.messages.map(m=>{
   if(!m||!['user','assistant'].includes(m.role)||typeof m.content!=='string'||m.content.length>48000)throw Error('Invalid message');
   if(m.images!==undefined&&(!Array.isArray(m.images)||m.image!==undefined))throw Error('Invalid attachments');
   const imgs=m.images??(m.image?[m.image]:[]);
   if(imgs.length>3||(imgs.length&&m.role!=='user'))throw Error('Invalid attachments');
   const images=imgs.map(cleanImage);if(images.reduce((n,i)=>n+i.data.length,0)>1400000)throw Error('Image budget exceeded');
   return {role:m.role,content:m.content,...(images.length?{images}:{})};
  });
  return {title:c.title.slice(0,100),messages,updatedAt:Number.isFinite(c.updatedAt)?c.updatedAt:Date.now()};
 });
 return {version:2,chats,notes:parseMemory(JSON.stringify(data.notes))};
}
export async function encryptBackup(chats,notes,password){
 const clean=cleanBackup({version:2,chats,notes});const plain=enc.encode(JSON.stringify(clean));
 if(plain.length>LIMIT)throw Error('Backup exceeds 12 MiB. Export smaller history groups.');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await derive(password,salt);
 const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:MAGIC},key,plain));
 const out=new Uint8Array(MAGIC.length+16+12+cipher.length);out.set(MAGIC);out.set(salt,MAGIC.length);out.set(iv,MAGIC.length+16);out.set(cipher,MAGIC.length+28);return out;
}
export async function decryptBackup(bytes,password){
 if(!(bytes instanceof Uint8Array)||bytes.length<MAGIC.length+44||bytes.length>BACKUP_FILE_LIMIT||!MAGIC.every((x,i)=>bytes[i]===x))throw Error('Invalid encrypted AbhiAI backup');
 const salt=bytes.slice(MAGIC.length,MAGIC.length+16),iv=bytes.slice(MAGIC.length+16,MAGIC.length+28),cipher=bytes.slice(MAGIC.length+28);
 const key=await derive(password,salt);let plain;
 try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:MAGIC},key,cipher)}catch{throw Error('Incorrect passphrase or damaged backup')}
 if(plain.byteLength>LIMIT)throw Error('Backup exceeds 12 MiB');
 return cleanBackup(JSON.parse(dec.decode(plain)));
}
