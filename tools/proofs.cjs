const vm=require('vm'),fs=require('fs');
const napi=require('../tests/runtime.cjs');
for(let f of ['Regular','Medium'])napi.GlobalFonts.registerFromPath('vendor/Onest-'+f+'.ttf','Onest');
globalThis.fflate=require('../vendor/zip.js');
globalThis.PDFLib=require('pdf-lib');
for(let file of ['fonts','type','collage','editorial','specimen','effects','render','plates','imprint','archive','botany','nocturne','tracing','flow-source','reading','contrary','knockout','impact','broadsheet','collection','progress','fault-stage','cartography','retouch','map','vector','export'])vm.runInThisContext(fs.readFileSync('src/'+file+'.js','utf8'));
(async()=>{
 let bytes=fs.readFileSync('vendor/Montage.pdf'),pdf=await PDFEngine.open(bytes);
 docs=[{pdf,bytes,name:'Montage.pdf'}];
 units=[0,4,0,0,2,0,4,0,4,1,4,0,4,0,0,4].map((id,i)=>({part:{d:0,i:id,w:1136,h:804},s:recipe(i),spread:true}));
 fs.writeFileSync('build/names.txt',COLLECTION.slice(0,16).map(a=>a[0]).join('|'));
 let result=await exportArt(units.map((u,i)=>({u,i})),'pdf',108,false,(n)=>console.log(n));
 fs.writeFileSync('build/proof.pdf',new Uint8Array(await result.blob.arrayBuffer()));
 await pdf.close()
})().catch(e=>{console.error(String(e),e.stack?.slice(0,600));process.exitCode=1})
