import {createLimiter} from './preview-limit.mjs';
export const allowOwnerVerification=createLimiter({limit:30});
const host='https://bpvochmjcxhsmftncdvv.supabase.co';
export async function ownerAuthorized(req,{env=process.env,request=fetch}={}){
 const token=req.headers.get('x-abhiai-owner-session')||'';
 const id=env.AI_OWNER_USER_ID,key=env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!id||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)||!key||!token||token.length>8192||!/^[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+$/.test(token))return false;
 try{
  if(new URL(env.NEXT_PUBLIC_SUPABASE_URL).origin!==host)return false;
  const r=await request(host+'/auth/v1/user',{headers:{apikey:key,Authorization:'Bearer '+token},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000)});
  if(!r.ok)return false;
  const user=await r.json();
  return user.id===id&&user.is_anonymous!==true;
 }catch{return false}
}
