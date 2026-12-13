const vm=require('vm'),fs=require('fs');
const napi=require('../tests/runtime.cjs');
for(let f of ['Regular','Medium'])napi.GlobalFonts.registerFromPath('vendor/Onest-'+f+'.ttf','Onest');
globalThis.fflate=require('../vendor/zip.js');
globalThis.PDFLib=require('pdf-lib');
for(let file of ['fonts','type','collage','editorial','specimen','effects','render','plates','imprint','archive','botany','nocturne','tracing','flow-source','reading','contrary','knockout','impact','broadsheet','collection','progress','fault-stage','cartography','retouch','map','vector','export'])vm.runInThisContext(fs.readFileSync('src/'+file+'.js','utf8'));
(async()=>{
 let bytes=fs.readFileSync('vendor/Montage.pdf'),pdf=await PDFEngine.open(bytes);
 docs=[{pdf,bytes,name:'Montage.pdf'}];
globalThis.onestPdfBytes=fs.readFileSync('vendor/Onest-Regular.ttf');
const source=[2,3,2,0,4,4,1,3,4,2,4,0,4,2,4,3,0,0];
const makeUnit=(j,n)=>({part:{d:0,i:j,w:1136,h:804},spread:true,s:recipe(n)});
units=source.map((id,i)=>makeUnit(id,i<16?i+16:0));units[17].s.read='on';
const path='build/reader/';fs.mkdirSync(path,{recursive:true});
const info=[];
for(let i=0;i<units.length;i++){
 const u=units[i],buf=await prepare(u,i,1600);
 const im=material(buf,u,1600);
 fs.writeFileSync(path+'tile'+i+'.jpg',jpegThumb(im,600,500).split(',')[1],'base64');
 const data=getStories(buf.input,u);
 const detail={title:COLLECTION[u.s.edition][0],intensity:u.s.power,idx:u.s.edition,report:buf.readReport,paragraphs:data.map(a=>a.paragraphs.map(p=>p.text))};
 console.log(i,detail.title,detail.report.map(r=>[r.words,r.pt?.toFixed(1)]));
 info.push(detail);
}
fs.writeFileSync(path+'notes.json',JSON.stringify(info));
const result=await exportArt(units.map((u,i)=>({u,i})),'pdf',96,false);
fs.writeFileSync(path+'rendered.pdf',new Uint8Array(await result.blob.arrayBuffer()));
const check=await PDFEngine.open(fs.readFileSync(path+'rendered.pdf'));
for(let i=0;i<units.length;i++){
 const inp=await check.render(i,480);
 const expected=info[i].paragraphs.flat().join('').replace(/\s/g,'').length;
 const actual=inp.lines.map(p=>p.text).join('').replace(/\s/g,'').length;
 console.log(i,expected,actual,inp.lines.length)
}
await check.close();await pdf.close();
})().catch(e=>{console.error(String(e),e.stack?.slice(0,500));process.exitCode=1})
