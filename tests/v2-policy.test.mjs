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
