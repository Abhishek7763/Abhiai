function openDB(scope='public'){return new Promise((resolve,reject)=>{const r=indexedDB.open(scope==='admin'?'abhiai-admin-local':'abhiai-local',1);r.onupgradeneeded=()=>r.result.createObjectStore('chats',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function run(mode,operation,scope='public'){const db=await openDB(scope);try{return await new Promise((resolve,reject)=>{const tx=db.transaction('chats',mode);const req=operation(tx.objectStore('chats'));tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error)})}finally{db.close()}}
export const listChats=(scope='public')=>run('readonly',s=>s.getAll(),scope);
export const saveChat=(chat,scope='public')=>run('readwrite',s=>s.put(chat),scope);
export const deleteChat=(id,scope='public')=>run('readwrite',s=>s.delete(id),scope);

// Import into a single transaction using add, never overwrite existing chat IDs.
export async function importChats(chats){const db=await openDB();try{await new Promise((resolve,reject)=>{const tx=db.transaction('chats','readwrite');tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error||Error('Restore aborted'));tx.onerror=()=>reject(tx.error||Error('Restore failed'));const store=tx.objectStore('chats');for(const chat of chats)store.add({...chat,id:crypto.randomUUID()})})}finally{db.close()}}
