const vm=require('vm'),fs=require('fs');
const napi=require('../tests/runtime.cjs');
for(let f of ['Regular','Medium'])napi.GlobalFonts.registerFromPath('vendor/Onest-'+f+'.ttf','Onest');
globalThis.fflate=require('../vendor/zip.js');
globalThis.PDFLib=require('pdf-lib');
for(let file of ['fonts','type','collage','editorial','specimen','effects','render','plates','imprint','archive','botany','nocturne','tracing','flow-source','reading','contrary','knockout','impact','broadsheet','collection','progress','fault-stage','cartography','retouch','map','vector','export'])vm.runInThisContext(fs.readFileSync('src/'+file+'.js','utf8'));
(async()=>{
 let bytes=fs.readFileSync('vendor/Montage.pdf'),pdf=await PDFEngine.open(bytes);
 docs=[{pdf,bytes,name:'Montage.pdf'}];
for(let page of [0,4,2]){
 const u={part:{d:0,i:page,w:1136,h:804},s:fresh(),spread:true};
 const buf=await prepare(u,0,980);
 const panel=canvas(1440,4*263),g=panel.getContext('2d'); g.fillStyle='#aaa';g.fillRect(0,0,panel.width,panel.height);
 for(let i=0;i<16;i++){
  u.s=recipe(i);
  const im=material(buf,u,980);
  g.drawImage(im,(i%4)*360+2,Math.floor(i/4)*263+2,356,252);
 }
 fs.writeFileSync('build/test'+page+'.jpg',panel.toBuffer('image/jpeg',94));
}
await pdf.close()
})().catch(e=>{console.error(String(e),e.stack?.slice(0,600));process.exitCode=1})
