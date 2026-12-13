'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
require('./runtime.cjs');globalThis.PDFLib=require('pdf-lib');globalThis.fflate=require('../vendor/zip.js');
const js=[...fs.readFileSync('Sdvig.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
const core=js.slice(0,js.indexOf('const $=s=>document.querySelector('));
vm.runInThisContext(core);
if(typeof restoreGuideUnits!=='function')vm.runInThisContext(fs.readFileSync('src/guide-restore.js','utf8'));
(async()=>{
 const file=process.env.SDVIG_GUIDE||'Sdvig-Preview.pdf';
 if(fs.existsSync(file)){
  const data=fs.readFileSync(file);
  assert(await isPreviewGuide({data,name:'renamed.pdf'}));
  assert(await isPreviewGuide(new Blob([data])));
  data[data.length-3]^=1;
  assert(!(await isPreviewGuide({data,name:'Sdvig-Preview.pdf'})))
 }
 let called=false;
 assert(!(await isPreviewGuide({name:'Sdvig-Preview.pdf',size:1,arrayBuffer(){called=true}})));
 assert(!called);
 const bytes=fs.readFileSync('vendor/Montage.pdf'),pdf=await PDFEngine.open(bytes);
 docs=[{bytes,pdf,name:'Montage.pdf'}];index=0;
 const pages=[];
 for(let i=0;i<pdf.count;i++){
  const {width:w,height:h}=await pdf.size(i);pages.push({part:{d:0,i,w,h},s:fresh(),spread:true})
 }
 const initial=JSON.stringify(pages);
 units=restoreGuideUnits(pages);
 assert.equal(units.length,31);
 assert.equal(JSON.stringify(pages),initial);
 assert.deepEqual(units.slice(0,16).map(u=>u.s.edition),Array.from({length:16},(_,i)=>i));
 assert.deepEqual(units.slice(16,25).map(u=>u.s.power),[0,1,25,50,75,100,125,150,200]);
 assert.deepEqual(units.slice(-5).map(u=>u.prev.map(c=>c.local?c.s.edition:-2)),[[2,-1],[-1,3],[2,3],[0,0],[-2,-2]]);
 assert.equal(units.at(-1).s.edition,0);
 assert.notEqual(units[0].s,units[21].s);
 let lines=0,images=0;
 for(const [i,u] of units.entries()){
  const buf=await prepare(u,i,515);
  const scene=liveScene(u,buf);
  assert(scene,'no live display list '+i);
  const text=scene.stock.filter(q=>q.type==='text'&&q.role!=='accent'&&q.uid&&q.text.trim());
  const photos=scene.stock.filter(q=>q.type==='image'&&!q.background&&q.uid);
  assert(text.length>0&&photos.length>0,'empty scene '+i);
  assert(scene.stock.every(q=>q.bitmap!==buf.input.canvas),'rasterized source '+i);
  lines+=text.length;images+=photos.length
 }
 await pdf.close();
 console.log('Guide layers OK · 31 editable spreads,',lines,'source rows,',images,'photos')
})().catch(e=>{console.error(String(e.stack).slice(-570));process.exit(1)});
