const tags=new Set('main section article aside header footer nav div span p h1 h2 h3 h4 h5 h6 strong em b i small mark pre code blockquote ul ol li dl dt dd table thead tbody tfoot tr th td caption hr br figure figcaption details summary'.split(' '));
const blocked=new Set(['script','style','iframe','object','embed','svg','math','template','link','meta','base','form','input','button','select','textarea','video','audio','img']);
const attrs=new Set(['class','id','title','aria-label','colspan','rowspan']);
export const SOURCE_LIMIT=80000;
export function staticPreview(html,css){
 if(typeof html!=='string'||typeof css!=='string'||html.length+css.length>SOURCE_LIMIT)throw Error('Source exceeds 80,000 characters');
 if(/</.test(css))throw Error('CSS must not contain literal < characters');
 const input=document.createElement('template');input.innerHTML=html;const output=document.implementation.createHTMLDocument('');
 function append(node,parent,depth){
  if(depth>40)return;
  if(node.nodeType===3){parent.appendChild(output.createTextNode(node.textContent||''));return}
  if(node.nodeType!==1)return;
  const tag=node.localName.toLowerCase();if(blocked.has(tag))return;
  if(!tags.has(tag)){for(const child of node.childNodes)append(child,parent,depth+1);return}
  const el=output.createElement(tag);
  for(const attr of node.attributes)if(attrs.has(attr.name))el.setAttribute(attr.name,attr.value.slice(0,300));
  parent.appendChild(el);for(const child of node.childNodes)append(child,el,depth+1)
 }
 for(const child of input.content.childNodes)append(child,output.body,0);
 return '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:16px;font:16px system-ui;overflow-wrap:anywhere}'+css+'</style></head><body>'+output.body.innerHTML+'</body></html>';
}
export function exportSource(html,css){
 if(html.length+css.length>SOURCE_LIMIT||/</.test(css))throw Error('Invalid source');
 return '<!doctype html>\n<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>\n'+css+'\n</style></head><body>\n'+html+'\n</body></html>';
}
