'use strict';
// Verify form variation against the live display list. Positions alone are
// insufficient; glyph runs, frame widths and graphics must also change.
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
 const settings={...recipe(1),flow:'preset',keep:true};
 const u={part:{d:0,i:0,w,h},spread:true,s:settings};units=[u];
 const buf=await prepare(u,0,740,true);
 const stock=s=>liveScene({...u,s},buf).stock;
 const rows=t=>t.filter(q=>q.type==='text'&&q.role!=='accent');
 const content=t=>rows(t).sort((a,b)=>a.blockId-b.blockId||a.rowNo-b.rowNo).map(q=>q.text).join('').replace(/\s/gu,'');
 const ids=t=>t.filter(q=>q.type==='image'&&!q.background).map(q=>q.uid).sort();
 const layout=t=>JSON.stringify(t.map(q=>[q.uid,q.text,q.x,q.y,q.w,q.h,q.px,q.angle,q.points,q.clip]));
 const native=stock(settings);
 assert.equal(layout(native),layout(stock({...settings,shapeMode:'form',variant:0})));
 assert.equal(layout(stock({...settings,variant:8})),layout(stock({...settings,shapeMode:'position',variant:8})));
 for(const power of [27,100]){
  const glyphs=new Set(),profiles=new Set(),names=new Set(),art=new Set();
  for(let variant=1;variant<=12;variant++){
   const s={...settings,power,variant,shapeMode:'form'};
   const view=stock(s),clean=stock({...s,noDup:true});
   assert.equal(content(view),content(native),'source '+variant);
   assert.equal(content(clean),content(native),'source noDup '+variant);
   assert.deepEqual(ids(view),ids(native));
   assert.deepEqual(ids(clean),ids(native));
   assert(!clean.some(q=>q.role==='accent'));
   for(const q of view){
    if(q.type==='line')assert(q.points.length>1&&q.points.every(([a,b])=>Number.isFinite(a+b)));
    else assert(Number.isFinite(q.x+q.y+q.w+q.h)&&q.w>0&&q.h>0);
    if(q.type==='text')assert(Number.isFinite(q.baseline+q.px+(q.angle||0)+q.sx)&&q.px>0);
   }
   const accents=view.filter(q=>q.role==='accent');
   assert(accents.some(q=>q.liveName==='fault-head-0'));
   glyphs.add(JSON.stringify(accents.map(q=>[q.w,q.px,q.angle,q.weight,q.tracking,q.stroke])));
   profiles.add(JSON.stringify(rows(clean).map(q=>[q.colW,q.frameW,q.w,q.px])));
   names.add(randomFormName(s));
   art.add(JSON.stringify(clean.filter(q=>q.type==='line'||q.type==='ellipse'||q.type==='rect').map(q=>[q.type,q.w,q.h,q.points])));
   assert.equal(layout(view),layout(stock({...s,series:true})))
  }
  for(const set of [glyphs,profiles,names,art])assert.equal(set.size,12)
 }
 const envs=[{side:0,wide:true},{side:0,spread:true},{side:1,spread:true},{side:0,wide:false}];
 for(const env of envs)for(const power of [1,27,80,96,100,180])for(const read of ['auto','on']){
  const ctx={...env,page:{w:env.wide?w:w/2,h},folio:1+env.side};
  for(let variant=1;variant<=24;variant++){
   const opt=frameOptions({...settings,power,variant,read,shapeMode:'form'},ctx);
   const all=[opt.stage,...opt.frames];
   for(const [i,[x,y,w,h]] of all.entries()){
    assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=1.0001&&y+h<=1.0001);
    assert(!all.slice(i+1).some(([a,b,c,d])=>x<a+c&&x+w>a&&y<b+d&&y+h>b),'overlap in '+variant);
    for(let t=0;t<10;t++){
     const [l,r]=formInsets(opt,all[i],i,h*t/10,h/10);
     assert(l>=0&&r>=0&&l+r<.68)
    }
   }
  }
 }
 await pdf.close();
 console.log('Forms OK · 12 silhouettes at 27% and 100%, editable type, images, noDup, deterministic series, reading frames')
})().catch(e=>{console.log(String(e.stack).slice(-620));process.exitCode=1})
