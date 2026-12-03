import {mkdir,copyFile,cp,access,readdir} from 'node:fs/promises';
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

const ocr=path.resolve('public/vendor/ocr');
await mkdir(path.join(ocr,'core'),{recursive:true});
await mkdir(path.join(ocr,'lang'),{recursive:true});
for(const name of ['tesseract.min.js','worker.min.js'])await copyFile(path.resolve('node_modules/tesseract.js/dist',name),path.join(ocr,name));
const core=path.resolve('node_modules/tesseract.js-core');
for(const name of await readdir(core)){
 if(/\.wasm(?:\.js)?$/.test(name))await copyFile(path.join(core,name),path.join(ocr,'core',name));
}
for(const lang of ['eng','hin'])await copyFile(path.resolve('node_modules/@tesseract.js-data',lang,'4.0.0_best_int',lang+'.traineddata.gz'),path.join(ocr,'lang',lang+'.traineddata.gz'));
for(const [name,pkg,folder] of [['pdfjs','pdfjs-dist',dest],['tesseract','tesseract.js',ocr],['tesseract-core','tesseract.js-core',ocr],['eng','@tesseract.js-data/eng',ocr],['hin','@tesseract.js-data/hin',ocr]]){
 const dir=path.resolve('node_modules',pkg);
 for(const item of await readdir(dir))if(/^(license|notice|copying)(\.|$)/i.test(item))await copyFile(path.join(dir,item),path.join(folder,name+'-'+item));
}
console.log('OCR local assets prepared');
