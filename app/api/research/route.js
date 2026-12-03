import {timingSafeEqual} from 'node:crypto';
import {allowPreviewRequest} from '../../../lib/preview-limit.mjs';
import {researchQueries,collectSources,evidencePrompt} from '../../../lib/research.mjs';
import {runtimeEnv} from '../../../lib/provider-store.mjs';
import {discoverFreeEnv} from '../../../lib/free-model-catalog.mjs';
import {chat} from '../../../lib/gateway.mjs';
export const runtime='nodejs';
export const maxDuration=60;
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function POST(req){
 const secret=process.env.AI_PREVIEW_TOKEN||'',a=Buffer.from(req.headers.get('authorization')||''),b=Buffer.from('Bearer '+secret);
 if(secret.length<32||a.length!==b.length||!timingSafeEqual(a,b))return reply({error:'Private preview access required'},401);
 if(!allowPreviewRequest())return reply({error:'Too many requests'},429);
 let payload,queries;
 try{
  if(!req.headers.get('content-type')?.startsWith('application/json'))return reply({error:'JSON required'},415);
  const reader=req.body.getReader();let size=0;const chunks=[];
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return reply({error:'Request too large'},413)}chunks.push(Buffer.from(value))}
  payload=JSON.parse(Buffer.concat(chunks).toString('utf8'));queries=researchQueries(payload.query);if(!['en','hi'].includes(payload.language))throw Error('Invalid language');
 }catch{return reply({error:'Invalid research request'},400)}
 const {sources,failures}=await collectSources(queries,{language:payload.language});
 if(!sources.length)return reply({sources,failures,error:'No sources found or search unavailable'},503);
 if(payload.summarize!==true)return reply({sources,failures});
 try{const env=await discoverFreeEnv({...await runtimeEnv()});const answer=await chat([{role:'user',content:evidencePrompt(payload.query,sources)}],{env});return reply({sources,failures,answer})}
 catch{return reply({sources,failures,summaryError:'AI summary unavailable; source excerpts are still accessible.'})}
}
