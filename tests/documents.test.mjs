import test from 'node:test';
import assert from 'node:assert/strict';
import {zipSync,strToU8} from 'fflate';
import {readDocument,DOCUMENT_LIMIT} from '../lib/read-document.js';
const file=(name,text)=>new File([text],name);
test('plain text preserves Hindi and English',async()=>{
 const doc=await readDocument(file('notes.txt','नमस्ते AbhiAI'));
 assert.equal(doc.text,'नमस्ते AbhiAI');assert.equal(doc.truncated,false);
});
test('large text extraction is explicitly truncated',async()=>{
 const doc=await readDocument(file('notes.md','x'.repeat(DOCUMENT_LIMIT+20)));
 assert.equal(doc.text.length,DOCUMENT_LIMIT);assert.equal(doc.truncated,true);
});
test('unsupported, empty and oversized documents are rejected',async()=>{
 for(const f of [file('test.exe','abc'),file('empty.txt',''),file('blank.txt','   '),file('large.txt','a'.repeat(512*1024+1))])await assert.rejects(readDocument(f));
});
test('oversized office XML is rejected before decompression',async()=>{
 const data=zipSync({'word/document.xml':strToU8('a'.repeat(4*1024*1024+1))});
 await assert.rejects(readDocument(new File([data],'large.docx')),/expanded size/);
});
test('office file must contain a supported main XML entry',async()=>{
 const data=zipSync({'unrelated.xml':strToU8('<doc/>')});
 await assert.rejects(readDocument(new File([data],'bad.docx')),/Invalid DOCX/);
});
