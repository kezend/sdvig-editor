'use strict';
// Exercise the bundled compositor with the actual PDF decoder and font metrics.
// Only source objects participate in the collision test. Underprinting is intentional.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
require('./runtime.cjs');
globalThis.PDFLib=require('pdf-lib');
globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync('Sdvig.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));

const eps=1e-6;
const letters=t=>t.normalize('NFKC').replace(/[\s\u00ad\u200b\u2060\ufeff]/gu,'');
const overlaps=(p,q)=>Math.min(p.x+p.w,q.x+q.w)-Math.max(p.x,q.x)>eps&&
 Math.min(p.y+p.h,q.y+q.h)-Math.max(p.y,q.y)>eps;
const geometry=rows=>JSON.stringify(rows.map(q=>[q.uid,q.text,q.x,q.y,q.w,q.h]));
let checks=0;
function inspect(u,b,label){
 const scene=liveScene(u,b);
 assert(scene,label+' missing live scene');
 const report=collateInspect(u,b,scene);
 assert.equal(report.unchecked,0,label+' source comparison');
 assert.deepEqual(report.issues,[],label+' '+JSON.stringify(report.issues.slice(0,2)));
 const lines=scene.items.filter(q=>q.uid?.includes('@text.'));
 const photos=scene.items.filter(q=>q.uid?.includes('@photo.'));
 const objects=[...lines,...photos];
 assert(report.blocks&&lines.length>=report.blocks,label+' text blocks');
 assert.equal(report.photos,photos.length,label+' number of photos');
 assert.equal(new Set(objects.map(q=>q.uid)).size,objects.length,label+' repeated object ID');
 assert(!scene.items.some(q=>q.bitmap&&q.bitmap===b.input.canvas),label+' page screenshot');
 const sources=new Map();
 for(const [j,leaf] of (u.prev||[u]).entries()){
  const input=u.prev?leafBuffer(b,u,j).input:b.input;
  const side=q=>u.prev?j:Number(q.x+q.w*.5>=.5);
  const key=partKey(leaf.part);
  for(const p of collateSources(leaf,input))sources.set(key+'@text.'+p.key,{side:side(p)});
  for(const [i,p] of input.images.entries())sources.set(key+'@photo.'+(p.sourceIndex??p.from??i),{side:side(p),bitmap:p.bitmap});
 }
 for(const q of objects){
  const msg=label+' '+q.uid;
  assert([q.x,q.y,q.w,q.h].every(Number.isFinite)&&q.w>0&&q.h>0,msg+' invalid box');
  const src=sources.get(q.type==='text'?q.uid.slice(0,q.uid.lastIndexOf('.')):q.uid);
  assert(src,msg+' unrecognised source');
  const x=u.spread?src.side*.5:0,w=u.spread?.5:1;
  assert(q.x>=x-eps&&q.x+q.w<=x+w+eps&&q.y>=-eps&&q.y+q.h<=1+eps,msg+' escapes its leaf');
  if(q.type==='text'){
   assert(q.text&&q.px>0&&Number.isFinite(q.baseline)&&q.opacity!==0,msg+' lost live copy');
   assert(Number.isInteger(q.rowNo)&&Number.isInteger(q.blockId),msg+' missing editing handle');
  }else{
   assert.equal(q.type,'image',msg+' missing image');
   assert(q.bitmap&&q.bitmap===src.bitmap,msg+' expected original bitmap');
   assert.equal(q.opacity??1,1,msg+' original photo must stay opaque');
  }
 }
 for(const [i,p] of photos.entries()){
  const hit=lines.find(q=>overlaps(p,q))||photos.slice(i+1).find(q=>overlaps(p,q));
  assert(!hit,label+' '+p.uid+' overlaps '+hit?.uid);
 }
 checks++;
 return {lines,photos,report}
}
(async()=>{
 const bytes=fs.readFileSync('vendor/Montage.pdf'),pdf=await PDFEngine.open(bytes);
 try{
  docs=[{pdf,bytes,name:'Montage.pdf'}];index=0;
  const s=recipe(68);
  assert.equal(COLLECTION[68][0],'Машинопись');
  const {width:w,height:h}=await pdf.size(0);
  const wide=Array.from({length:pdf.count},(_,i)=>({part:{d:0,i,w,h},spread:true,s}));
  // The last spread also supplies a text-only leaf and a single-photo leaf.
  const half=cut=>({part:{d:0,i:7,w:w/2,h,cut},spread:false,s:{...s}});
  const left=half('L'),right=half('R');
  const pair={part:left.part,right:right.part,spread:true,prev:[left,right],s};
  units=[...wide,left,right,pair];pubRefreshIndex();
  const lengths=[];
  for(const [i,u] of units.entries()){
   const b=await prepare(u,i,730,true);
   if(i<wide.length)lengths.push(b.input.lines.reduce((k,q)=>k+q.text.length,0));
   for(const read of ['auto','on']){
    const shapes=new Set();
    for(const power of [27,60,100]){
     const result=inspect({...u,s:{...s,power,read}},b,'spread '+i+' '+read+' '+power+'%');
     shapes.add(geometry(result.lines));
     if(u===left||u===right)assert.equal(result.photos.length,Number(u===right));
    }
    assert.equal(shapes.size,3,'power must affect typesetting on '+i+' '+read)
   }
   if(i!==1&&i!==7)continue;
   const block=collateSources(u,b.input).find(q=>q.role==='body'&&q.text.length>100);
   assert(block);
   const marker='Проверка набора. ';
   const textEdits=[{rows:block.rows,text:marker+block.text,lines:{}}];
   for(const power of [27,100]){
    const breaks=new Set();let original;
    for(const variant of [0,1,2,3,4,0]){
     const next={...u,s:{...s,power,variant,shapeMode:'form'},textEdits};
     const result=inspect(next,b,'edit '+i+' '+power+'% variant '+variant);
     assert.equal(result.report.changes.length,1);
     const live=result.lines.filter(q=>q.blockId===block.key).sort((a,b)=>a.rowNo-b.rowNo);
     assert(letters(live.map(q=>q.text).join('')).startsWith(letters(marker)),'lost paragraph edit');
     // A translation of the same text silhouette does not change its line breaks.
     breaks.add(JSON.stringify(result.lines.map(q=>[q.blockId,q.rowNo,q.text])));
     if(!variant){
      const layout=geometry([...result.lines,...result.photos]);
      original??=layout;
      assert.equal(layout,original,'returning from random must restore the composition')
     }
    }
    assert(breaks.size>=3,'random must recompose the copy at '+power+'%')
   }
  }
  assert(Math.max(...lengths)>Math.min(...lengths)*4,'cover sparse and dense manuscripts');
  console.log('Машинопись · '+checks+' live layouts, source integrity, opaque photos, leaf edges, edits and rerolls OK')
 }finally{await pdf.close()}
})().catch(e=>{console.error(String(e.stack).slice(0,1000));process.exitCode=1});
