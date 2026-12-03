import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,textStats,parsePlan,executeStep} from '../lib/local-tools.mjs';
test('calculator handles precedence and unary minus',()=>{assert.equal(calculate('2+3*(4-1)'),11);assert.equal(calculate('-2*3'),-6);assert.equal(calculate('10%3'),1)});
test('calculator rejects executable syntax and nonfinite results',()=>{for(const x of ['alert(1)','2**3','1/0','1;2','1e99','('.repeat(30)+'1'+')'.repeat(30)])assert.throws(()=>calculate(x))});
test('tool plans allow only explicit tools and literal inputs',()=>{assert.deepEqual(parsePlan('[{"tool":"calculator","input":"2+2"}]'),[{tool:'calculator',input:'2+2'}]);assert.throws(()=>parsePlan('[{"tool":"shell","input":"ls"}]'));assert.equal(executeStep({tool:'calculator',input:'2+2'}).value,4)});
test('text stats handle Unicode and empty strings',()=>{assert.deepEqual(textStats('hi\nनमस्ते'),{characters:9,words:2,lines:2});assert.equal(textStats('').words,0)});
