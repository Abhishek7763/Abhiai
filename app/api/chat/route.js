import {publicChatAllowed,demoConfigured} from '../../../lib/demo-policy.mjs';
import {adminSessionAuthorized} from '../../../lib/admin-auth.mjs';
import {hasImages} from '../../../lib/attachments.mjs';
import {reserveGuest} from '../../../lib/guest-quota.mjs';
import {webSearch,searchContext} from '../../../lib/web-search.mjs';
import {allowPreviewRequest} from '../../../lib/preview-limit.mjs';
import {streamChat} from '../../../lib/stream-gateway.mjs';
import {discoverFreeEnv} from '../../../lib/free-model-catalog.mjs';
import {runtimeEnv} from '../../../lib/provider-store.mjs';
import {chat,validateMessages,candidates} from '../../../lib/gateway.mjs';
export const runtime='nodejs';
export const maxDuration=60;
export async function POST(req){
if(req.headers.has('authorization')||req.headers.has('x-abhiai-owner-session'))return Response.json({error:'Use the admin login or public chat'},{status:401});
if(!allowPreviewRequest())return Response.json({error:'Too many requests'},{status:429,headers:{'Retry-After':'60','Cache-Control':'no-store'}});
if(!req.headers.get('content-type')?.startsWith('application/json'))return Response.json({error:'JSON required'},{status:415});
let messages,provider,stream,search,guest;
try{const reader=req.body.getReader();let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1700000){await reader.cancel();return Response.json({error:'Request too large'},{status:413})}chunks.push(Buffer.from(value))}const payload=JSON.parse(Buffer.concat(chunks).toString('utf8'));const adminRequested=payload.privateOnly===true;if(adminRequested&&!adminSessionAuthorized(req))return Response.json({error:'Admin session expired. Sign in again.'},{status:401});guest=!adminRequested;if(guest&&!demoConfigured())return Response.json({error:'Public AI is not configured yet'},{status:503});messages=validateMessages(payload.messages);provider=payload.provider??'auto';stream=payload.stream===true;search=payload.search===true;if(provider!=='auto'&&typeof provider!=='string')throw Error('Invalid provider')}catch{return Response.json({error:'Invalid request'},{status:400})}
try{let env={...await runtimeEnv()};if(guest){if(!publicChatAllowed(messages,{search}))return Response.json({error:'Public context limit exceeded or admin-only feature requested'},{status:403});provider='auto';env.AI_ALLOW_PAID='false';if(!await reserveGuest())return Response.json({error:'Daily guest limit reached'},{status:429});}env=await discoverFreeEnv(env,{image:hasImages(messages)});if(search){const last=messages.at(-1);if(hasImages(messages)||last.content.length>400)return Response.json({error:'Search requires a short text query'},{status:400});const results=await webSearch(last.content,{env});const enriched=searchContext(last.content,results);messages=[...messages.slice(0,-1),{...last,content:enriched}];while(messages.reduce((n,m)=>n+m.content.length,0)>48000&&messages.length>1)messages.shift();while(messages[0]?.role==='assistant')messages.shift();}if(stream){const iterator=streamChat(messages,{provider,env,signal:req.signal,maxTokens:guest?1536:4096});const encoder=new TextEncoder();const body=new ReadableStream({async pull(controller){try{const {done,value}=await iterator.next();controller.enqueue(encoder.encode(JSON.stringify(done?{done:true}:{delta:value})+'\n'));if(done)controller.close()}catch{controller.enqueue(encoder.encode(JSON.stringify({error:'AI stream unavailable'})+'\n'));controller.close()}},async cancel(){await iterator.return()}});return new Response(body,{headers:{'Content-Type':'application/x-ndjson','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}return Response.json({answer:await chat(messages,{provider,env,maxTokens:guest?1536:4096})},{headers:{'Cache-Control':'no-store'}})}catch{return Response.json({error:'AI service unavailable'},{status:503})}
}

export async function GET(req){if(new URL(req.url).searchParams.get('mode')!=='admin'||!adminSessionAuthorized(req))return Response.json({error:'Admin access required'},{status:401});try{return Response.json({providers:candidates(await discoverFreeEnv({...await runtimeEnv()})).filter((p,i,all)=>all.findIndex(x=>x.id===p.id)===i).map(({id,model})=>({id,model}))},{headers:{'Cache-Control':'no-store'}})}catch{return Response.json({error:'Configuration unavailable'},{status:503})}}
