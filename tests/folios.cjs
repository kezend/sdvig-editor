'use strict';
// Use the same embedded PDF decoder and the same scene as the editor.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
require('./runtime.cjs');
globalThis.PDFLib=require('pdf-lib');
globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync('Sdvig.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
const editions=Array.from({length:8},(_,i)=>61+i);
const letters=s=>s.normalize('NFKC').replace(/[\s\u00ad\u200b\u2060\ufeff]/gu,'');
const rows=scene=>scene.items.filter(q=>q.uid?.includes('@text.'));
const photos=scene=>scene.items.filter(q=>q.uid?.includes('@photo.'));
// Ink or a new decorative layer alone must not count as a new composition.
const coords=items=>JSON.stringify(items.map(q=>[q.uid,...[q.x,q.y,q.w,q.h].map(v=>+v.toFixed(5))]));
function inspect(u,b,label){
 const scene=liveScene(u,b);
 assert(scene,label+' has no live scene');
 const report=collateInspect(u,b,scene);
 assert.equal(report.unchecked,0,label+' could not be compared to source');
 assert.deepEqual(report.issues,[],label+' '+JSON.stringify(report.issues.slice(0,2)));
 assert(report.blocks>0&&report.photos>0,label+' should contain both words and photos');
 const lines=rows(scene),pictures=photos(scene);
 assert.equal(pictures.length,report.photos,label+' photo count');
 assert.equal(new Set(pictures.map(q=>q.uid)).size,pictures.length,label+' repeated photo');
 assert(lines.length>=report.blocks,label+' text blocks');
 assert.equal(new Set(lines.map(q=>q.uid)).size,lines.length,label+' each line must be individually editable');
 assert(!scene.items.some(q=>q.bitmap&&q.bitmap===b.input.canvas),label+' screenshot layer');
 for(const q of [...lines,...pictures]){
  assert([q.x,q.y,q.w,q.h].every(Number.isFinite)&&q.w>0&&q.h>0,label+' bounds for '+q.uid);
  if(q.type==='text')assert(q.text&&q.px>0&&Number.isFinite(q.baseline),label+' type '+q.uid);
  else assert(q.type==='image'&&q.bitmap?.width&&q.bitmap?.height,label+' asset '+q.uid)
 }
 return {text:coords(lines),photo:coords(pictures),report,lines}
}
async function exported(jobs){
 const result=await exportArt(jobs,'pdf',72,false);
 const bytes=new Uint8Array(await result.blob.arrayBuffer()),copy=await PDFEngine.open(bytes);
 try{
  assert.equal(copy.count,jobs.length);
  for(const [n,{u,i}] of jobs.entries()){
   const b=await prepare(u,i,Math.round(Math.max(u.part.w,u.part.h)),true);
   const {lines}=inspect(u,b,'export '+n);
   const page=await copy.render(n,620),printed=letters(page.lines.map(q=>q.text).join(''));
   // Check individual runs as PDF readers can interleave adjacent columns.
   const expected=lines.map(q=>letters(q.text)).filter(t=>t.length>=6);
   assert(expected.length>=4);
   const missing=expected.filter(t=>!printed.includes(t));
   assert.deepEqual(missing,[],'unselectable text on page '+(n+1)+' '+missing.slice(0,3).join(' / '))
  }
 }finally{await copy.close()}
}
(async()=>{
 const bytes=fs.readFileSync('vendor/Montage.pdf'),pdf=await PDFEngine.open(bytes);
 docs=[{pdf,bytes,name:'Montage.pdf'}];index=0;
 try{
  const {width:w,height:h}=await pdf.size(1);
  const page={part:{d:0,i:1,w,h},spread:true,s:{...fresh(),keep:true,power:0}};
  const leaf=cut=>({part:{d:0,i:0,w:w/2,h,cut},spread:false,s:{...fresh(),keep:true}});
  const left=leaf('L'),right=leaf('R');
  const pair={part:left.part,right:right.part,spread:true,prev:[left,right],s:recipe(editions[0])};
  units=[page,pair];pubRefreshIndex();
  const buf=await prepare(page,0,810,true),both=await prepare(pair,1,810,true);
  const before=inspect(page,buf,'original');
  const texts=new Set(),images=new Set();
  for(const n of editions){
   const s=recipe(n);
   assert.equal(s.a,n-1);
   assert.equal(REFS[s.a][0],COLLECTION[n][0]);
   const name=COLLECTION[n][0],moves=new Set(),positions=new Set();
   for(const power of [0,27,65,100]){
    const u={...page,s:{...s,power}},state=inspect(u,buf,name+' '+power);
    if(!power){
     assert.equal(state.text,before.text,name+' zero text');
     assert.equal(state.photo,before.photo,name+' zero images')
    }
    moves.add(state.text);positions.add(state.photo);
    if(power===100){texts.add(state.text);images.add(state.photo)}
   }
   assert.equal(moves.size,4,name+' must change live type as strength increases');
   assert(positions.size>=3,name+' must move source photos through intermediate layouts');
   const quiet=inspect({...pair,s:{...s,power:100,graphics:false,noDup:true}},both,name+' facing pages');
   assert.equal(quiet.report.accents,0,name+' decorative words are disabled')
  }
  assert.equal(texts.size,8,'duplicate typesetting');
  assert.equal(images.size,8,'duplicate photo layouts');
  const mix={...recipe(61),power:72};
  addPresetLayer(mix,68);setPresetShare(mix,1,44);
  assert.equal(activePresetLayers(mix).length,2);
  const paragraph=collateSources(page,buf.input).find(q=>q.role==='body'&&q.text.length>100);
  assert(paragraph);
  const draft={...page,s:mix,textEdits:[{rows:paragraph.rows,text:'Смена ритма. '+paragraph.text,lines:{}}]};
  const modified=inspect(draft,buf,'edited two-preset mixture');
  assert.equal(modified.report.changes.length,1);
  assert(letters(modified.lines.map(q=>q.text).join('')).includes('Сменаритма.'));
  units=[{...page,s:{...recipe(62),power:100}},{...page,s:{...recipe(65),power:100}},draft];
  pubRefreshIndex();
  await exported(units.map((u,i)=>({u,i})));
  console.log('8 reference layouts, 4 strengths, facing pages, text edits, mixing and selectable PDF verified.')
 }finally{await pdf.close()}
})().catch(e=>{console.error(String(e.stack).slice(0,1200));process.exitCode=1});
