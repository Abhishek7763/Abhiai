import {unzipSync,strFromU8} from 'fflate';
export const DOCUMENT_ACCEPT='.pdf,.docx,.xlsx,.txt,.md,.csv,.json';
export const DOCUMENT_LIMIT=9000;
const FILE_LIMIT=10*1024*1024, XML_LIMIT=4*1024*1024;
const extension=name=>name.toLowerCase().split('.').pop();
function xml(bytes){
 const text=strFromU8(bytes);
 if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('Unsupported XML declarations');
 const doc=new DOMParser().parseFromString(text,'application/xml');
 if(doc.getElementsByTagName('parsererror').length)throw Error('Invalid document XML');
 return doc;
}
const tags=(node,name)=>Array.from(node.getElementsByTagNameNS('*',name));
function unpack(bytes,accept){
 let total=0,count=0;
 return unzipSync(bytes,{filter(entry){
  if(!accept(entry.name))return false;
  total+=entry.originalSize;count++;
  if(count>32||!Number.isSafeInteger(total)||entry.originalSize<0||total>XML_LIMIT)throw Error('Office document expanded size exceeds limit');
  return true;
 }});
}
function result(text,details){
 const clean=text.replace(/\0/g,'').trim();
 if(!clean)throw Error('No readable text found. For scanned pages, use OCR.');
 return {text:clean.slice(0,DOCUMENT_LIMIT),truncated:clean.length>DOCUMENT_LIMIT,details};
}
async function readPDF(file){
 const pdfjs=await import(/* webpackIgnore: true */ '/vendor/pdfjs/pdf.mjs');
 pdfjs.GlobalWorkerOptions.workerSrc='/vendor/pdfjs/pdf.worker.mjs';
 const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,disableFontFace:true,useSystemFonts:false,cMapUrl:'/vendor/pdfjs/cmaps/',cMapPacked:true,standardFontDataUrl:'/vendor/pdfjs/standard_fonts/',wasmUrl:'/vendor/pdfjs/wasm/',enableXfa:false});
 try{
  const doc=await task.promise;
  let text='',pages=0,empty=0;
  for(let i=1;i<=Math.min(doc.numPages,25);i++){
   const page=await doc.getPage(i);
   try{
    const data=await page.getTextContent();
    let part=data.items.map(item=>typeof item.str==='string'?item.str+(item.hasEOL?'\n':' '):'').join('').trim();
    pages++;if(!part){empty++;continue}
    text+='[Page '+i+']\n'+part+'\n\n';
    if(text.length>DOCUMENT_LIMIT)break;
   }finally{page.cleanup()}
  }
  const output=result(text,'PDF: '+pages+' of '+doc.numPages+' pages inspected'+(empty?' · '+empty+' pages had no selectable text':''));
  output.truncated=output.truncated||pages<doc.numPages||empty>0;
  return output;
 }finally{await task.destroy()}
}
function readWord(bytes){
 const zip=unpack(bytes,name=>name==='word/document.xml');
 if(!zip['word/document.xml'])throw Error('Invalid DOCX document');
 const paragraphs=tags(xml(zip['word/document.xml']),'p').map(p=>tags(p,'t').map(t=>t.textContent).join(''));
 return result(paragraphs.join('\n'),'Word: main document text (including table paragraphs; formatting omitted)');
}
function readExcel(bytes){
 const zip=unpack(bytes,name=>name==='xl/sharedStrings.xml'||/^xl\/worksheets\/sheet[1-9]\d{0,3}\.xml$/.test(name));
 const shared=zip['xl/sharedStrings.xml']?tags(xml(zip['xl/sharedStrings.xml']),'si').map(s=>tags(s,'t').map(t=>t.textContent).join('')):[];
 let text='',sheets=0,limited=false;
 const names=Object.keys(zip).filter(n=>n.startsWith('xl/worksheets/')).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 for(const name of names.slice(0,10)){
  const doc=xml(zip[name]);sheets++;
  text+='[Worksheet '+name.split('/').pop().replace('.xml','')+']\n';
  const rows=tags(doc,'row');
  if(rows.length>200)limited=true;
  for(const row of rows.slice(0,200)){
   const cells=tags(row,'c');if(cells.length>50)limited=true;
   const values=cells.slice(0,50).map(cell=>{
    const type=cell.getAttribute('t'),raw=tags(cell,'v')[0]?.textContent||'';
    const value=type==='s'?(shared[Number(raw)]??''):type==='inlineStr'?tags(cell,'t').map(t=>t.textContent).join(''):type==='b'?(raw==='1'?'TRUE':'FALSE'):raw;
    return (cell.getAttribute('r')||'?')+': '+value.replace(/\r?\n/g,' ');
   });
   text+=values.join(' | ')+'\n';
   if(text.length>DOCUMENT_LIMIT){limited=true;break}
  }
  if(text.length>DOCUMENT_LIMIT)break;
 }
 if(!sheets)throw Error('No supported worksheets found');
 const output=result(text,'Excel: '+sheets+' of '+names.length+' worksheets inspected; raw/cached values, not formulas or formatting');
 output.truncated=output.truncated||limited||sheets<names.length;
 return output;
}
export async function readDocument(file){
 const ext=extension(file.name);
 if(!file.size||file.size>FILE_LIMIT)throw Error('Choose a nonempty document under 10 MiB');
 if(ext==='pdf')return readPDF(file);
 if(ext==='docx'||ext==='xlsx'){
  const bytes=new Uint8Array(await file.arrayBuffer());
  return ext==='docx'?readWord(bytes):readExcel(bytes);
 }
 if(['txt','md','csv','json'].includes(ext)){
  if(file.size>512*1024)throw Error('Text document must be under 512 KiB');
  return result(await file.text(),'Plain text');
 }
 throw Error('Supported formats: PDF, DOCX, XLSX, TXT, MD, CSV and JSON');
}
