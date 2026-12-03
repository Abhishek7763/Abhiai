import {mkdir,copyFile,cp,access} from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve('node_modules/pdfjs-dist');
const dest=path.resolve('public/vendor/pdfjs');
await mkdir(dest,{recursive:true});
for(const name of ['pdf.mjs','pdf.worker.mjs']){
 await copyFile(path.join(root,'legacy','build',name),path.join(dest,name));
}
for(const folder of ['cmaps','standard_fonts','wasm']){
 const source=path.join(root,folder);
 try{await access(source)}catch{continue}
 await cp(source,path.join(dest,folder),{recursive:true});
}
console.log('PDF.js local assets prepared');
