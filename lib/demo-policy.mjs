export function demoMessageAllowed(messages,{search=false,privateOnly=false}={}){
 return !search&&!privateOnly&&Array.isArray(messages)&&messages.length<=6&&messages.every(m=>typeof m.content==='string'&&m.content.length<=1200&&!m.image&&(!Array.isArray(m.images)||!m.images.length))&&messages.reduce((n,m)=>n+m.content.length,0)<=5000;
}
export function demoConfigured(env=process.env){
 try{return env.AI_PUBLIC_GUEST==='true'&&new URL(env.NEXT_PUBLIC_SUPABASE_URL).origin==='https://bpvochmjcxhsmftncdvv.supabase.co'&&Boolean(env.SUPABASE_SERVICE_ROLE_KEY)}catch{return false}
}

// Public AI uses the same verified free gateway; context and quota are bounded.
export function publicChatAllowed(messages,{search=false}={}){return !search&&Array.isArray(messages)&&messages.length>0&&messages.length<=12&&messages.every(m=>typeof m.content==='string'&&m.content.length<=12000)&&messages.reduce((n,m)=>n+m.content.length,0)<=36000;}
