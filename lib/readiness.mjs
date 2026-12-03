import {demoConfigured} from './demo-policy.mjs';
export function readiness(env=process.env){
 const present=k=>typeof env[k]==='string'&&Boolean(env[k].trim());
 const preview=present('AI_PREVIEW_TOKEN')&&env.AI_PREVIEW_TOKEN.length>=32;
 const admin=present('AI_ADMIN_TOKEN')&&env.AI_ADMIN_TOKEN.length>=32&&env.AI_ADMIN_TOKEN!==env.AI_PREVIEW_TOKEN;
 let cloud=false;try{cloud=new URL(env.NEXT_PUBLIC_SUPABASE_URL).origin==='https://bpvochmjcxhsmftncdvv.supabase.co'&&present('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY')}catch{}
 return {preview,admin,cloud,owner:cloud&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(env.AI_OWNER_USER_ID||''),openrouter:present('OPENROUTER_API_KEY'),discovery:env.OPENROUTER_AUTO_DISCOVERY==='true',encryptedStorage:env.AI_DATABASE_PROVIDERS==='true'&&present('SUPABASE_SERVICE_ROLE_KEY')&&/^[0-9a-f]{64}$/i.test(env.AI_KEY_ENCRYPTION_KEY||''),guestRequested:env.AI_PUBLIC_GUEST==='true',guestConfigured:demoConfigured(env),searchRequested:env.AI_WEB_SEARCH==='true',paidRouting:false};
}
