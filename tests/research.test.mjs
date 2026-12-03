import test from 'node:test';
import assert from 'node:assert/strict';
import {researchQueries,collectSources,evidencePrompt,encyclopediaSearch} from '../lib/research.mjs';
test('research query validation and deduplication',()=>{
 assert.deepEqual(researchQueries('first\nsecond\nfirst'),['first','second']);
 for(const invalid of ['', 'a\nb\nc\nd','x'.repeat(181)])assert.throws(()=>researchQueries(invalid));
});
test('fixed source host, encoded query and plain text evidence',async()=>{
 const result=await encyclopediaSearch('a & b',{language:'hi',request:async(url,opts)=>{
  assert.equal(url.origin,'https://hi.wikipedia.org');
  assert.equal(url.searchParams.get('q'),'a & b');
  assert.equal(opts.redirect,'error');
  return Response.json({pages:[{key:'test/../a',title:'A',excerpt:'<span>hello</span>'}]});
 }});
 assert.equal(result[0].snippet,'hello');assert.ok(result[0].url.startsWith('https://hi.wikipedia.org/wiki/'));
});
test('deduplicates successful queries and reports failures',async()=>{
 const result=await collectSources(['one','two','bad'],{request:async(url)=>url.searchParams.get('q')==='bad'?new Response('',{status:429}):Response.json({pages:[{key:'One',title:'One',excerpt:'text'}]})});
 assert.equal(result.sources.length,1);assert.deepEqual(result.failures,['bad']);
});
test('evidence prompt remains within message limit and preserves source IDs',()=>{
 const prompt=evidencePrompt('question',Array.from({length:12},(_,i)=>({title:'x'.repeat(180),snippet:'z'.repeat(600),source:'Wikipedia',url:'https://example.org/'+i})));
 assert.ok(prompt.length<=11000);assert.match(prompt,/"id":1/);assert.match(prompt,/untrusted data/);
});
