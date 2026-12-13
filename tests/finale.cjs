'use strict';
// Regression for the 100% end of Разлом using the actual poster source
// shipped inside the app. Tests drawing commands and restoration, not a JPG.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
require('./runtime.cjs');
globalThis.PDFLib=require('pdf-lib');
globalThis.fflate=require('../vendor/zip.js');
const js=[...fs.readFileSync('Sdvig.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
(async()=>{
 const bytes=fs.readFileSync('vendor/Montage.pdf'),pdf=await PDFEngine.open(bytes);
 docs=[{pdf,bytes,name:'Montage.pdf'}];index=0;
 const {width:w,height:h}=await pdf.size(0);
 const u={part:{d:0,i:0,w,h},spread:true,s:recipe(1,{...fresh(),keep:true})};
 units=[u];
 const buf=await prepare(u,0,1050,true);
 const scene=()=>liveScene(u,buf),draw=()=>renderLiveScene(scene(),800).toBuffer('image/png');
 const base=draw(),runs=scene().stock;
 const title=runs.find(l=>l.liveName==='orn-12-end-title');
 assert.equal(title.text,'Поле');assert.equal(title.font,'Literata');
 assert(title.x<0&&title.x+title.w>.49&&title.w>.5&&title.px>.2);
 assert(runs.some(l=>l.liveName==='orn-12-end-sub'&&/контур/i.test(l.text)));
 assert(runs.filter(q=>q.type==='line').length>15);
 assert(runs.filter(l=>l.liveName?.startsWith('tear-end')).length>20);
 assert(runs.some(q=>q.role!=='accent'&&q.x>.7&&q.text?.includes('Контур')));
 assert.equal(runs.filter(q=>q.type==='image'&&!q.background).length,buf.input.images.length);
 assert(runs.every(l=>l.bitmap!==buf.input.canvas));
 for(const t of [60,75,95,100,125]){
  u.s.power=t;
  const items=scene().stock;
  assert(items.every(q=>q.type!=='text'||Number.isFinite(q.x+q.baseline+q.px+q.w)));
  assert.equal(draw().equals(base),t===100)
 }
 // A small movement of text antialiasing cannot pass as a new layout.
 // Check the geometry of both canonical objects and display type.
 // Single-copy layout follows each leaf in turn. Compare in source
 // block order so line wrapping and folio placement are immaterial.
 const source=t=>t.filter(a=>a.type==='text'&&a.role!=='accent')
  .sort((a,b)=>a.blockId-b.blockId||a.rowNo-b.rowNo).map(a=>a.text).join('').replace(/\s/gu,'');
 const pictures=t=>t.filter(q=>q.type==='image'&&!q.background).map(q=>q.uid).sort();
 for(const noDup of [false,true]){
  u.s.noDup=noDup;
  const frames=new Set();
  for(const strength of [80,82,84,86,88,90,92,94,96,97,98,99,99.9,100]){
   u.s.power=strength;
   const stock=scene().stock;
   assert.equal(source(stock),source(runs),'lost text at '+strength);
   assert.deepEqual(pictures(stock),pictures(runs));
   if(noDup)assert(!stock.some(q=>q.role==='accent'));
   const q=stock.find(q=>q.liveName==='orn-12-end-title'||noDup&&q.text==='Поле');
   assert(q);
   if(strength===88&&!noDup)assert.equal(q.angle,-90);
   frames.add([q.x,q.baseline,q.w,q.px,q.angle].map(x=>x.toFixed(4)).join(' '));
   for(const t of stock)if(t.type==='text'){
    assert(Number.isFinite(t.baseline+t.x+t.w+t.px+t.angle));
    assert(t.w>0&&t.px>0);
    if(t.role!=='accent'){
     assert(t.x>=-.00001&&t.x+t.w<=1.00001,'escaped trim '+strength);
    }
   }
  }
  assert.equal(frames.size,14);
 }
 u.s.noDup=false;
 assert(draw().equals(base));
 u.s.power=100;u.s.variant=1234;
 assert(!draw().equals(base));assert(!scene().stock.some(q=>q.liveName==='orn-12-end-title'));
 delete u.s.variant;
 assert(draw().equals(base));
 // Two physical leaves. Vary one and verify that the geometry on the
 // other one survives, even with the first sheet's display type cut through.
 const part=j=>({d:0,i:0,cut:j?'R':'L',w:w/2,h});
 const pair={part:part(0),right:part(1),prev:[0,1].map(j=>({part:part(j),s:{...fresh(),keep:true}})),s:u.s,spread:true};
 const side=()=>liveScene(pair,buf).items.filter(q=>q.side===1&&q.role!=='accent'&&q.type==='text').map(q=>[q.uid,q.text,q.x,q.y,q.w]);
 const right=side();assert(right.length);
 pair.prev[0].s.variant=123;assert.deepEqual(side(),right);
 pair.prev[0].s.variant=0;assert.deepEqual(side(),right);
 pair.prev[0].s=recipe(1,u.s);pair.prev[0].local=true;
 pair.prev[1].s=recipe(1,u.s);pair.prev[1].local=true;
 assert.equal(liveScene(pair,buf).items.filter(q=>q.liveName==='orn-12-end-title').length,2);
 await pdf.close();
 console.log('Finale OK · wide source, progressive cuts, reset, separate leaves')
})().catch(error=>{console.error(String(error.stack).slice(-610));process.exitCode=1});
