import {adminSessionAuthorized} from '../../../../lib/admin-auth.mjs';
import {runtimeEnv} from '../../../../lib/provider-store.mjs';
import {createLimiter} from '../../../../lib/preview-limit.mjs';
import {checkOpenRouterKey} from '../../../../lib/provider-diagnostics.mjs';
export const runtime='nodejs';
const allow=createLimiter({limit:6,windowMs:60000});
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function POST(req){
  if(!adminSessionAuthorized(req))return reply({error:'Unauthorized'},401);
  if(!allow())return reply({error:'Too many checks. Retry in a minute.'},429);
  try{return reply(await checkOpenRouterKey(await runtimeEnv()))}
  catch{return reply({error:'Configuration unavailable'},503)}
}
