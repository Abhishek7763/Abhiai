import test from 'node:test';
import assert from 'node:assert/strict';
import { candidates, brandedMessages, identityInstruction, chat } from '../lib/gateway.mjs';
import { streamChat } from '../lib/stream-gateway.mjs';

const freeEnv={OPENROUTER_API_KEY:'test-only',OPENROUTER_MODEL:'example/model:free',AI_ALLOW_PAID:'true',OPENAI_API_KEY:'test-only',OPENAI_MODEL:'example-model',GEMINI_API_KEY:'test-only',GEMINI_MODEL:'example-model'};
const messages=[{role:'user',content:'Who are you?'}];

test('paid override cannot enable unverified providers',()=>{
  assert.deepEqual(candidates(freeEnv).map(p=>p.id),['openrouter']);
  assert.deepEqual(candidates({...freeEnv,OPENROUTER_MODEL:'example/model'}),[]);
});

test('identity is a separate system instruction',()=>{
  const result=brandedMessages(messages);
  assert.equal(result[0].role,'system');
  assert.match(result[0].content,/AbhiAI/);
  assert.match(result[0].content,/Abhishek Kumar/);
  assert.deepEqual(result[1],messages[0]);
});

test('non-streaming gateway sends identity and only free model',async()=>{
  const request=async(url,opts)=>{
    assert.match(url,/^https:\/\/openrouter\.ai\//);
    const body=JSON.parse(opts.body);
    assert.equal(body.model,'example/model:free');
    assert.equal(body.messages[0].content,identityInstruction);
    return Response.json({choices:[{message:{content:'Mock response'}}]});
  };
  assert.equal(await chat(messages,{env:freeEnv,request}),'Mock response');
});

test('streaming gateway sends the same identity',async()=>{
  const request=async(url,opts)=>{
    const body=JSON.parse(opts.body);
    assert.equal(body.model,'example/model:free');
    assert.equal(body.messages[0].content,identityInstruction);
    assert.equal(body.stream,true);
    return new Response('data: '+JSON.stringify({choices:[{delta:{content:'Mock response'}}]})+'\n\ndata: [DONE]\n\n');
  };
  let output='';
  for await(const delta of streamChat(messages,{env:freeEnv,request})) output+=delta;
  assert.equal(output,'Mock response');
});

test('streaming retries only eligible free models before first output',async()=>{
  const calls=[];
  const env={OPENROUTER_API_KEY:'test',OPENROUTER_MODEL:'stream-primary:free',OPENROUTER_FALLBACK_MODELS:'paid,stream-secondary:free'};
  const request=async(url,opts)=>{
    calls.push(JSON.parse(opts.body).model);
    if(calls.length===1)return new Response(null,{status:429});
    return new Response('data: '+JSON.stringify({choices:[{delta:{content:'fallback'}}]})+'\n\ndata: [DONE]\n\n');
  };
  let output='';
  for await(const delta of streamChat(messages,{env,request}))output+=delta;
  assert.equal(output,'fallback');
  assert.deepEqual(calls,['stream-primary:free','stream-secondary:free']);
});

test('streaming never silently switches models after emitting text',async()=>{
  const calls=[];
  const env={OPENROUTER_API_KEY:'test',OPENROUTER_MODEL:'partial:free',OPENROUTER_FALLBACK_MODELS:'other:free'};
  const request=async(url,opts)=>{
    calls.push(JSON.parse(opts.body).model);
    return new Response('data: '+JSON.stringify({choices:[{delta:{content:'partial'}}]})+'\n\ndata: '+JSON.stringify({error:{message:'interrupted'}})+'\n\n');
  };
  let output='';
  await assert.rejects(async()=>{for await(const delta of streamChat(messages,{env,request}))output+=delta;});
  assert.equal(output,'partial');
  assert.deepEqual(calls,['partial:free']);
});
