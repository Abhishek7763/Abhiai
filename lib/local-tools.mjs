export function calculate(expression){
 if(typeof expression!=='string'||!expression.trim()||expression.length>180)throw Error('Invalid expression');
 const tokens=expression.match(/\d+(?:\.\d+)?|[()+*/%-]|\s+/g)||[];
 if(tokens.join('')!==expression)throw Error('Only decimal numbers, parentheses and + - * / % are allowed');
 const t=tokens.filter(x=>!/\s/.test(x));let i=0;
 function checked(n){if(!Number.isFinite(n)||Math.abs(n)>1e15)throw Error('Result exceeds numeric limits');return n}
 function atom(depth){if(depth>24)throw Error('Expression nested too deeply');const x=t[i++];if(x==='+'||x==='-')return checked((x==='-'?-1:1)*atom(depth+1));if(x==='('){const n=sum(depth+1);if(t[i++]!==')')throw Error('Missing closing parenthesis');return n}if(!x||!/^\d+(?:\.\d+)?$/.test(x))throw Error('Expected a number');return checked(Number(x))}
 function product(depth){let n=atom(depth);while(['*','/','%'].includes(t[i])){const op=t[i++],v=atom(depth);if((op==='/'||op==='%')&&v===0)throw Error('Division by zero');n=checked(op==='*'?n*v:op==='/'?n/v:n%v)}return n}
 function sum(depth){let n=product(depth);while(['+','-'].includes(t[i])){const op=t[i++],v=product(depth);n=checked(op==='+'?n+v:n-v)}return n}
 const result=sum(0);if(i!==t.length)throw Error('Unexpected token');return result;
}
export function textStats(input){
 if(typeof input!=='string'||input.length>10000)throw Error('Text limit is 10,000 characters');
 return {characters:Array.from(input).length,words:input.trim()?input.trim().split(/\s+/u).length:0,lines:input?input.split(/\r\n|\r|\n/).length:0};
}
export function parsePlan(raw){
 if(typeof raw!=='string'||raw.length>16000)throw Error('Invalid plan');
 const data=JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));
 if(!Array.isArray(data)||!data.length||data.length>5)throw Error('Plan must contain 1–5 steps');
 return data.map(step=>{
  if(!step||!['calculator','text_stats'].includes(step.tool)||typeof step.input!=='string'||step.input.length>(step.tool==='calculator'?180:10000))throw Error('Unsupported tool or input');
  return {tool:step.tool,input:step.input}
 });
}
export function executeStep(step){
 if(step.tool==='calculator')return {value:calculate(step.input)};
 if(step.tool==='text_stats')return textStats(step.input);
 throw Error('Unknown tool');
}
