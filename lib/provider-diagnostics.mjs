import {candidates} from './gateway.mjs';
import {visionEligible} from './attachments.mjs';
import {health} from './provider-health.mjs';
export function providerStatus(env,ids){
  const eligible=candidates(env);
  return {paidEnabled:false,discoveryEnabled:env.OPENROUTER_AUTO_DISCOVERY==='true',providers:ids.map(id=>{
    const prefix=id.toUpperCase(),configured=Boolean(env[prefix+'_API_KEY']),model=env[prefix+'_MODEL']||null;
    const models=eligible.filter(p=>p.id===id).map(p=>({id:p.model,vision:visionEligible(p,env),health:health(p.id+':'+p.model)}));
    const discoveryReady=id==='openrouter'&&configured&&env.OPENROUTER_AUTO_DISCOVERY==='true';
    return {id,keyConfigured:configured,model,eligible:models.length>0,discoveryReady,models,health:health(id),policy:id!=='openrouter'?'blocked-unverified':!configured?'missing-key':models.length?'free-model-configured':discoveryReady?'discovery-ready':'no-free-model'};
  })};
}
const numeric=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
export async function checkOpenRouterKey(env,{request=fetch}={}){
  const key=env.OPENROUTER_API_KEY;
  if(!key)return {status:'missing-key'};
  const start=Date.now();
  try{
    const r=await request('https://openrouter.ai/api/v1/key',{headers:{Authorization:'Bearer '+key},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
    const latencyMs=Date.now()-start;
    if(!r.ok)return {status:[401,403].includes(r.status)?'rejected':r.status===429?'rate-limited':'unavailable',latencyMs};
    const {data}=await r.json();
    if(!data||typeof data.is_free_tier!=='boolean')return {status:'unavailable',latencyMs};
    return {status:'verified-key',latencyMs,freeTier:data.is_free_tier,usageDaily:numeric(data.usage_daily),usageMonthly:numeric(data.usage_monthly),creditLimit:numeric(data.limit),creditRemaining:numeric(data.limit_remaining)};
  }catch{return {status:'unavailable',latencyMs:Date.now()-start}}
}
