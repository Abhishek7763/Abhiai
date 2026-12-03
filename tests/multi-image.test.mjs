import test from 'node:test';
import assert from 'node:assert/strict';
import {messageImages,hasImages,providerMessages} from '../lib/attachments.mjs';
import {validateMessages,chat} from '../lib/gateway.mjs';
import {recentContext} from '../lib/chat-context.mjs';
import {exportBackup} from '../lib/history-backup.mjs';

const pic={mime:'image/png',data:Buffer.from([137,80,78,71,13,10,26,10]).toString('base64')};
const user=(content,images)=>({role:'user',content,...(images?{images}:{})});
test('multiple images survive validation and both provider formats',()=>{
 const m=validateMessages([user('compare',[pic,pic])]);
 assert.equal(messageImages(m[0]).length,2);
 assert.equal(providerMessages(m,false)[0].content.length,3);
 assert.equal(providerMessages(m,true)[0].parts.length,3);
 assert.ok(hasImages(m));
 assert.ok(hasImages(validateMessages([{role:'user',content:'legacy',image:pic}])));
});
test('reject excessive, mixed, malformed and assistant images',()=>{
 for(const messages of [[user('too many',[pic,pic,pic,pic])],[{...user('mixed',[pic]),image:pic}],[user('wrong',[{mime:'image/png',data:'AAAA'}])],[{role:'assistant',content:'invalid',images:[pic]},user('ask')],[user('first',[pic,pic]),user('second',[pic,pic])]])assert.throws(()=>validateMessages(messages));
});
test('recent images survive follow-up but respect count and opt-out',()=>{
 const messages=[user('old',[pic,pic]),{role:'assistant',content:'ok'},user('new',[pic,pic]),{role:'assistant',content:'ok'},user('follow up')];
 const context=recentContext(messages);
 assert.equal(context.flatMap(messageImages).length,3);
 assert.equal(messageImages(context[2]).length,2);
 assert.equal(hasImages(recentContext(messages,{includeImages:false})),false);
});
test('vision request never reaches an unverified text-only model',async()=>{
 const env={OPENROUTER_API_KEY:'mock',OPENROUTER_MODEL:'text:free',OPENROUTER_FALLBACK_MODELS:'vision:free',OPENROUTER_VISION_MODEL:'vision:free'};
 const answer=await chat([user('first image',[pic]),{role:'assistant',content:'ok'},user('what about this?')],{env,request:async(url,opts)=>{
 const body=JSON.parse(opts.body);
 assert.equal(body.model,'vision:free');
 assert.equal(body.messages[1].content[1].type,'image_url');
 return Response.json({choices:[{message:{content:'mock vision'}}]});
 }});
 assert.equal(answer,'mock vision');
});
test('portable backup omits embedded images',()=>{
 const raw=exportBackup([{title:'chat',messages:[user('image',[pic])]}]);
 assert.equal(JSON.parse(raw).chats[0].messages[0].images,undefined);
 assert.ok(!raw.includes(pic.data));
});
