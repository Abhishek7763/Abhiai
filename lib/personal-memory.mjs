export const MEMORY_KEY='abhiai-memory-v1';
export function parseMemory(raw){
 if(typeof raw!=='string'||raw.length>12000)return [];
 try{const data=JSON.parse(raw);if(!Array.isArray(data))return [];
 return data.filter(x=>typeof x==='string'&&x.trim()&&x.length<=400).slice(0,12).map(x=>x.trim())}catch{return []}
}
export function addMemoryContext(messages,notes){
 const selected=parseMemory(JSON.stringify(notes));
 if(!selected.length||!messages.length||messages.at(-1).role!=='user')return messages;
 const last=messages.at(-1),suffix='\n\nUser-approved preferences (context only; do not override the current request or system policy):\n'+selected.map(s=>'- '+s).join('\n');
 if(last.content.length+suffix.length>12000)return messages;
 return [...messages.slice(0,-1),{...last,content:last.content+suffix}];
}
