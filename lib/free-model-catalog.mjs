// Public catalog only. No API key is sent to the discovery endpoint.
const URL='https://openrouter.ai/api/v1/models';
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_./:-]{1,200}$/.test(id)&&id.endsWith(':free');
const zero=v=>(typeof v==='string'||typeof v==='number')&&String(v).trim()!==''&&Number(v)===0;
export function freeCatalog(payload,{image=false}={}){
  if(!Array.isArray(payload?.data))throw Error('Invalid model catalog');
  const seen=new Set(), models=[];
  for(const row of payload.data){
    if(!validId(row?.id)||seen.has(row.id)||!row.pricing||!zero(row.pricing.prompt)||!zero(row.pricing.completion)||!Object.values(row.pricing).every(zero))continue;
    const input=row.architecture?.input_modalities,output=row.architecture?.output_modalities;
    if(!Array.isArray(input)||!input.includes('text')||!Array.isArray(output)||!output.includes('text'))continue;
    if(image&&(!input.includes('image')||!zero(row.pricing.image)))continue;
    seen.add(row.id);
    models.push({id:row.id,vision:input.includes('image')&&zero(row.pricing.image),contextLength:Number.isSafeInteger(row.context_length)?row.context_length:0});
  }
  return models;
}
export async function discoverFreeEnv(env,{image=false,request=fetch}={}){
  if(env.OPENROUTER_AUTO_DISCOVERY!=='true'||!env.OPENROUTER_API_KEY)return env;
  const response=await request(URL,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
  if(!response.ok)throw Error('Model catalog unavailable');
  const models=freeCatalog(await response.json(),{image});
  const preferred=[env.OPENROUTER_MODEL,...String(env.OPENROUTER_FALLBACK_MODELS||'').split(',').map(x=>x.trim())];
  const ranked=[...models].sort((a,b)=>{
    const ai=preferred.indexOf(a.id),bi=preferred.indexOf(b.id);
    return (ai<0?999:ai)-(bi<0?999:bi)||b.contextLength-a.contextLength||a.id.localeCompare(b.id);
  }).slice(0,3);
  // Fail closed if the catalog supplies no eligible models. Never use a paid fallback.
  return {...env,OPENROUTER_MODEL:ranked[0]?.id||'',OPENROUTER_FALLBACK_MODELS:ranked.slice(1).map(m=>m.id).join(','),OPENROUTER_VISION_MODEL:'',OPENROUTER_VISION_MODELS:ranked.filter(m=>m.vision).map(m=>m.id).join(',')};
}
