'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
require('./runtime.cjs');
globalThis.PDFLib=require('pdf-lib');
globalThis.fflate=require('../vendor/zip.js');
const js=[...fs.readFileSync('Sdvig.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
(async()=>{
 const digest=c=>crypto.createHash('sha256').update(c.data()).digest('hex');
 const bytes=fs.readFileSync('vendor/Montage.pdf'),pdf=await PDFEngine.open(bytes);
 docs=[{pdf,bytes,name:'Montage.pdf'}];index=0;
 const {width:w,height:h}=await pdf.size(0);
 const s={...recipe(1),flow:'preset',keep:true},u={part:{d:0,i:0,w,h},spread:true,s};
 units=[u];
 const buf=await prepare(u,0,710,true);
 const shape=q=>classifyGenerated(q);
 const scene=(s)=>liveScene({...u,s},buf);
 const original=scene(s).stock;
 const look=items=>digest(renderLiveScene({w,h,items},710));
 const keys=items=>items.filter(q=>q.uid).map(q=>[q.uid,q.text,q.role,q.x,q.y,q.w,q.h,q.angle,q.px]);
 const sample=look(original);
 assert.equal(filterGenerated(original,s,w/h),original);
 for(const kind of ['marks','shapes','texture'])assert(original.some(q=>shape(q)===kind));
 for(const [key,kind] of [['hideMarks','marks'],['hideShapes','shapes'],['hideTexture','texture'],['graphics','all']]){
  const config={...s,[key]:key!=='graphics'};
  const cleaned=filterGenerated(original,config,w/h);
  assert(!cleaned.some(q=>kind==='all'?shape(q):shape(q)===kind),kind);
  for(const other of ['marks','shapes','texture'])if(kind!=='all'&&kind!==other)assert(cleaned.some(q=>shape(q)===other));
  assert.deepEqual(keys(cleaned),keys(original));
  assert.notEqual(look(cleaned),sample);
  if(kind==='all'){
   assert(cleaned.every(q=>q.type==='text'||q.type==='image'&&q.uid));
   assert(!cleaned.some(q=>q.type==='text'&&graphicLight(q.color)>.89));
  }
 }
 assert.equal(look(original),sample);
 const native=[{type:'image',background:true,separateArt:true,bitmap:buf.input.canvas},{type:'image',uid:'photo',bitmap:buf.input.images[0].bitmap},{type:'rect',background:true,x:0,y:0,w:1,h:1,color:'#fff'}];
 assert.deepEqual(filterGenerated(native,{graphics:false},w/h),native);
 const synthetic=[{type:'rect',x:0,y:0,w:1,h:1,color:'#fff'},{type:'text',uid:'caption',color:'#000',text:'Слово'}];
 assert.equal(filterGenerated(synthetic,{graphics:false,paper:'color',tone:'#141414'},w/h)[0].color,'#ffffff');
 assert.equal(synthetic[1].color,'#000');
 // The pigment and noise share one raster sheet on most presets. Selective
 // switches must redraw that sheet even when the stock comes from a cache.
 for(const n of [0,1,3,9,23,40]){
  const base={...recipe(n),keep:true,power:n===1?87:100};
  const all=scene(base).stock;
  const input=look(all);
  for(const hide of [{graphics:false},{hideShapes:true},{hideTexture:true},{hideMarks:true},{hideShapes:true,hideMarks:true}]){
   const config={...base,...hide},filtered=filterGenerated(all,config,w/h);
   assert.deepEqual(keys(filtered),keys(all));
   if(hide.graphics===false)assert(!filtered.some(shape));
   const current=scene(config).stock;
   assert.equal(look(filtered),look(filterGenerated(current,config,w/h)),'plate replay '+n+' '+JSON.stringify(hide));
  }
  assert.equal(look(all),input)
 }
 await pdf.close();
 console.log('Graphic controls OK · reversible outlines, shapes and texture, untouched native art, type, photos and legibility');
})().catch(e=>{console.error(e.stack?.slice(-920));process.exitCode=1})
