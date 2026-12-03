import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanBackup,encryptBackup,decryptBackup} from '../lib/encrypted-backup.mjs';
const chats=[{id:'old',title:'Test',messages:[{role:'user',content:'नमस्ते'}],updatedAt:1}];
test('encrypted local backup round-trip and tamper detection',async()=>{
 const password='correct-test-passphrase';
 const bytes=await encryptBackup(chats,['Hindi'],password);
 assert.equal(new TextDecoder().decode(bytes).includes('नमस्ते'),false);
 const restored=await decryptBackup(bytes,password);
 assert.equal(restored.chats[0].messages[0].content,'नमस्ते');assert.equal(restored.chats[0].id,undefined);assert.deepEqual(restored.notes,['Hindi']);
 bytes[bytes.length-1]^=1;
 await assert.rejects(decryptBackup(bytes,password),/damaged backup/);
});
test('reject malformed attachments and unsupported backup versions',()=>{
 assert.throws(()=>cleanBackup({version:1,chats,notes:[]}));
 assert.throws(()=>cleanBackup({version:2,chats:[{...chats[0],messages:[{role:'user',content:'x',images:[{mime:'image/svg+xml',data:'AAAA'}]}]}],notes:[]}));
});
