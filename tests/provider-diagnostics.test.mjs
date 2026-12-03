import test from 'node:test';
import assert from 'node:assert/strict';
import {providerStatus,checkOpenRouterKey} from '../lib/provider-diagnostics.mjs';

test('status reports real policy rather than legacy paid flag',()=>{
 const data=providerStatus({AI_ALLOW_PAID:'true',GEMINI_API_KEY:'secret',GEMINI_MODEL:'gemini-test',OPENROUTER_API_KEY:'secret',OPENROUTER_MODEL:'primary:free',OPENROUTER_FALLBACK_MODELS:'backup:free,paid',OPENROUTER_VISION_MODELS:'backup:free'},['gemini','openrouter']);
 assert.equal(data.paidEnabled,false);
 assert.equal(data.providers[0].policy,'blocked-unverified');
 assert.equal(data.providers[0].eligible,false);
 assert.deepEqual(data.providers[1].models.map(x=>[x.id,x.vision]),[['primary:free',false],['backup:free',true]]);
 assert.ok(!JSON.stringify(data).includes('secret'));
});
test('discovery readiness is not reported as verified availability',()=>{
 const data=providerStatus({OPENROUTER_AUTO_DISCOVERY:'true',OPENROUTER_API_KEY:'secret'},['openrouter']);
 assert.equal(data.providers[0].discoveryReady,true);
 assert.equal(data.providers[0].eligible,false);
});
test('connection check uses read-only endpoint and strips sensitive fields',async()=>{
 const data=await checkOpenRouterKey({OPENROUTER_API_KEY:'secret'},{request:async(url,opts)=>{
  assert.equal(url,'https://openrouter.ai/api/v1/key');
  assert.equal(opts.headers.Authorization,'Bearer secret');
  assert.equal(opts.method,undefined);
  assert.equal(opts.redirect,'error');
  return Response.json({data:{is_free_tier:true,usage_daily:0,usage_monthly:0,limit:5,limit_remaining:5,label:'secret',creator_user_id:'private-id'}});
 }});
 assert.equal(data.status,'verified-key');
 assert.equal(data.freeTier,true);
 assert.equal(data.usageDaily,0);
 assert.equal(data.creditRemaining,5);
 assert.ok(!JSON.stringify(data).includes('secret'));
 assert.ok(!JSON.stringify(data).includes('private-id'));
});
test('missing and rejected keys do not expose upstream details',async()=>{
 assert.deepEqual(await checkOpenRouterKey({},{request:()=>assert.fail('Unexpected request')}),{status:'missing-key'});
 const data=await checkOpenRouterKey({OPENROUTER_API_KEY:'secret'},{request:async()=>new Response('secret',{status:401})});
 assert.equal(data.status,'rejected');
 assert.ok(!JSON.stringify(data).includes('secret'));
});
