import test from 'node:test';
import assert from 'node:assert/strict';
import {settingsDB} from '../lib/settings-db.mjs';
import {publicChatAllowed,demoConfigured} from '../lib/demo-policy.mjs';
import {recentContext} from '../lib/chat-context.mjs';
import {issueSession} from '../lib/admin-session.mjs';
import {adminSessionAuthorized} from '../lib/admin-auth.mjs';
test('settings database rejects attendance and arbitrary hosts',()=>{
 for(const host of ['crynwkavvdkjlafpssvh','jjkqvamllflsbfjjpjnm'])assert.equal(settingsDB({ABHIAI_SUPABASE_URL:'https://'+host+'.supabase.co',ABHIAI_SUPABASE_SECRET_KEY:'sb_secret_mock'}),null);
 assert.equal(settingsDB({ABHIAI_SUPABASE_URL:'https://other.test',ABHIAI_SUPABASE_SECRET_KEY:'sb_secret_mock'}),null);
 const env={ABHIAI_SUPABASE_URL:'https://abcdefghijklmnopqrst.supabase.co',ABHIAI_SUPABASE_SECRET_KEY:'sb_secret_mock'};
 assert.equal(settingsDB(env).headers.Authorization,undefined);assert.equal(demoConfigured({...env,AI_PUBLIC_GUEST:'true'}),true);
});
test('public context supports longer messages and validated image turns but rejects privileged search',()=>{
 const msgs=[{role:'user',content:'x'.repeat(12000),images:[{mime:'image/png',data:'example'}]}];
 assert.equal(publicChatAllowed(msgs),true);assert.equal(publicChatAllowed(msgs,{search:true}),false);
 assert.equal(publicChatAllowed(Array(13).fill({role:'user',content:'hi'})),false);
 assert.equal(publicChatAllowed(Array(4).fill({role:'user',content:'x'.repeat(12000)})),false);
 const context=recentContext(Array(30).fill({role:'user',content:'hello'}),{maxMessages:12,maxText:36000});assert.equal(context.length,12);
});
test('admin privilege requires valid cookie and same-origin POST',()=>{
 const env={AI_ADMIN_TOKEN:'a'.repeat(40)};const cookie='__Host-abhiai-admin='+issueSession(env);
 const make=(origin,value=cookie)=>new Request('https://example.test/api/chat',{method:'POST',headers:{origin,cookie:value}});
 assert.equal(adminSessionAuthorized(make('https://example.test'),env),true);
 assert.equal(adminSessionAuthorized(make('https://other.test'),env),false);
 assert.equal(adminSessionAuthorized(make('https://example.test','__Host-abhiai-admin=fake'),env),false);
});
