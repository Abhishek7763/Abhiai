import test from 'node:test';
import assert from 'node:assert/strict';
import {freeCatalog,discoverFreeEnv} from '../lib/free-model-catalog.mjs';
import {candidates} from '../lib/gateway.mjs';
import {visionEligible} from '../lib/attachments.mjs';

function model(id,{vision=false,pricing={prompt:'0',completion:'0',image:'0',request:'0'},output=['text'],context=8192}={}){
  return {id,pricing,architecture:{input_modalities:vision?['text','image']:['text'],output_modalities:output},context_length:context};
}
const rows=[model('paid'),model('bad:free',{pricing:{prompt:'0',completion:'1'}}),model('missing:free',{pricing:{prompt:'0'}}),model('image-price:free',{vision:true,pricing:{prompt:'0',completion:'0',image:'0.01'}}),model('embedding:free',{output:['embedding']}),model('text:free',{context:32000}),model('vision:free',{vision:true}),model('vision2:free',{vision:true})];

test('catalog rejects paid, incomplete and non-chat models',()=>{
  assert.deepEqual(freeCatalog({data:rows}).map(x=>x.id),['text:free','vision:free','vision2:free']);
  assert.deepEqual(freeCatalog({data:rows},{image:true}).map(x=>x.id),['vision:free','vision2:free']);
});
test('discovery respects configured preference and sends no key',async()=>{
  const env={OPENROUTER_API_KEY:'secret',OPENROUTER_AUTO_DISCOVERY:'true',OPENROUTER_MODEL:'vision2:free'};
  const next=await discoverFreeEnv(env,{image:true,request:async(url,options)=>{
    assert.equal(url,'https://openrouter.ai/api/v1/models');
    assert.equal(options.headers,undefined);
    return Response.json({data:rows});
  }});
  assert.deepEqual(candidates(next).map(p=>p.model),['vision2:free','vision:free']);
  assert.ok(candidates(next).every(p=>visionEligible(p,next)));
});
test('discovery fails closed on empty or unavailable catalog',async()=>{
  const env={OPENROUTER_API_KEY:'secret',OPENROUTER_AUTO_DISCOVERY:'true',OPENROUTER_MODEL:'old:free'};
  assert.deepEqual(candidates(await discoverFreeEnv(env,{request:async()=>Response.json({data:[]})})),[]);
  await assert.rejects(discoverFreeEnv(env,{request:async()=>new Response(null,{status:503})}));
});
test('manual mode is unchanged and does not query catalog',async()=>{
  const env={OPENROUTER_API_KEY:'secret',OPENROUTER_MODEL:'old:free'};
  assert.equal(await discoverFreeEnv(env,{request:()=>assert.fail('Unexpected request')}),env);
});
