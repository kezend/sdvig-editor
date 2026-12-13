const vm=require('vm'),fs=require('fs');
const napi=require('../tests/runtime.cjs');
for(let f of ['Regular','Medium'])napi.GlobalFonts.registerFromPath('vendor/Onest-'+f+'.ttf','Onest');
globalThis.fflate=require('../vendor/zip.js');
globalThis.PDFLib=require('pdf-lib');
for(let file of ['fonts','type','collage','editorial','specimen','effects','render','plates','imprint','archive','botany','nocturne','tracing','flow-source','reading','contrary','knockout','impact','broadsheet','collection','progress','fault-stage','cartography','retouch','map','vector','export'])vm.runInThisContext(fs.readFileSync('src/'+file+'.js','utf8'));
(async()=>{
 let bytes=fs.readFileSync('vendor/Montage.pdf'),pdf=await PDFEngine.open(bytes);
 docs=[{pdf,bytes,name:'Montage.pdf'}];
const save=(name,c,q=92)=>fs.writeFileSync('build/guide/'+name+'.jpg',c.toBuffer('image/jpeg',q));
const unit={part:{d:0,i:0,w:1136,h:804},spread:true,s:fresh()};
const buf=await prepare(unit,0,1160);
for(let i=0;i<COLLECTION.length;i++){
 const c=material(buf,{...unit,s:recipe(i)},770);
 save('index'+i,c,89)
}
const full=await prepare(unit,0,1640);
for(let p of [0,1,5,25,50,75,100,125,150,200]){
 let s={...recipe(0),power:p};
 const c=material(full,{...unit,s},1200);
 save('p'+p,c,92)
}
const leaves=['L','R'].map(cut=>({part:{...unit.part,w:568,cut},s:fresh(),spread:false,local:true}));
const pair={part:leaves[0].part,right:leaves[1].part,s:fresh(),prev:leaves,spread:true};
const joined=await prepare(pair,0,1620);
for(let [l,r,name] of [[2,-1,'left'],[-1,3,'right'],[2,3,'both'],[0,0,'same']]){
 leaves[0].s=l<0?fresh():recipe(l);leaves[1].s=r<0?fresh():recipe(r);
 save(name,material(joined,pair,1300));
}
save('shared',material(joined,{...pair,prev:leaves.map(c=>({...c,local:false})),s:recipe(0)},1300));
await pdf.close()
})().catch(e=>{console.error(String(e),e.stack?.slice(0,600));process.exitCode=1})
