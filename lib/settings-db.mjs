// Only server-side configuration. The attendance projects must never be used.
const excluded=new Set(['crynwkavvdkjlafpssvh','jjkqvamllflsbfjjpjnm']);
export function settingsDB(env=process.env){
 try{
  const explicit=env.ABHIAI_SUPABASE_URL;
  const url=new URL(explicit||env.NEXT_PUBLIC_SUPABASE_URL);
  const match=/^([a-z0-9]{20})\.supabase\.co$/.exec(url.hostname);
  if(url.protocol!=='https:'||url.username||url.password||url.port||url.pathname!=='/'||url.search||url.hash||!match||excluded.has(match[1]))return null;
  // Preserve the original dedicated AbhiAI project's server configuration only.
  if(!explicit&&match[1]!=='bpvochmjcxhsmftncdvv')return null;
  const key=env.ABHIAI_SUPABASE_SECRET_KEY||env.SUPABASE_SERVICE_ROLE_KEY;
  if(typeof key!=='string'||!key.trim())return null;
  return {origin:url.origin,headers:{apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key}),'Content-Type':'application/json'}};
 }catch{return null}
}
