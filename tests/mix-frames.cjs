'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
require('./runtime.cjs');
globalThis.PDFLib=require('pdf-lib');
globalThis.fflate=require('../vendor/zip.js');
const script=[...fs.readFileSync('Sdvig.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
const js=script.slice(0,script.indexOf('const $=s=>document.querySelector('));
vm.runInThisContext(js);
const contexts=[
 {side:0,spread:true},{side:1,spread:true},{side:0,wide:true},{side:0,wide:false}
].map(e=>({...e,folio:e.side+1,page:{w:e.wide?800:400,h:600}}));
const state=(n,power=100,variant=0,read='auto')=>({...recipe(n),keep:true,power,variant,shapeMode:'form',read});
const mix=(settings,weights)=>{
 const mixLayers=settings.map((s,key)=>({s,key,share:weights[key]})).sort((a,b)=>b.share-a.share);
 return {...mixLayers[0].s,mixLayers}
};
let checked=0;
function inspect(s,env){
 const opt=frameOptions(s,env);
 const all=[...opt.frames,...opt.stage?[opt.stage]:[]];
 for(const [i,[x,y,w,h]] of all.entries()){
  assert(x>=-1e-6&&y>=-1e-6&&w>0&&h>0&&x+w<=1.00001&&y+h<=1.00001);
  assert(!all.slice(i+1).some(([a,b,c,d])=>x<a+c-1e-7&&x+w>a+1e-7&&y<b+d-1e-7&&y+h>b+1e-7),
   'overlap '+[...s.mixLayers.map(t=>t.s.edition),JSON.stringify(env),JSON.stringify(all)].join(' '));
  if(i>=opt.frames.length)continue;
  for(let j=0;j<4;j++){
   const [l,r]=mixFrameInsets(opt,all[i],i,j*h/4,h/4,j,4,1,j);
   assert(l>=0&&r>=0&&l+r<.7)
  }
 }
 checked++;
}
(async()=>{
 const count=COLLECTION.length;
 for(const env of contexts){
  for(let a=0;a<count;a++)for(let b=0;b<count;b++){
   inspect(mix([state(a,81),state(b,33)],[.57,.43]),env)
  }
  for(let a=0;a<count;a++)for(let variant=1;variant<=12;variant++){
   const read=variant%2?'on':'auto';
   inspect(mix([state(a,96,variant,read),state(21,22,variant,read),state(9,163,variant,read)],[.4,.36,.24]),env)
  }
  const a=state(1),b=state(24),get=s=>frameOptions(s,env);
  assert.deepEqual(get(mix([a,b],[1,0])),get(a));
  assert.deepEqual(get(mix([a,state(24,0)],[.7,.3])),get(a));
  const first=get(mix([a,b],[.68,.32])),second=get(mix([a,b],[.66,.34]));
  assert.notDeepEqual(first.frames,second.frames);
  assert.notEqual(first.gap,second.gap);
  assert.notDeepEqual(first.frames,get(mix([state(1,37),b],[.68,.32])).frames);
  assert.notDeepEqual(first.frames,get(mix([a,state(24,23)],[.68,.32])).frames);
  const safe=get(mix([state(1,60,0,'on'),state(24,75,0,'on')],[.7,.3]));
  assert.deepEqual(mixFrameInsets(safe,safe.frames[0],0,0,.01,0,1,0,0),[0,0])
 }
 const bytes=fs.readFileSync('vendor/Montage.pdf'),pdf=await PDFEngine.open(bytes);
 const {width:w,height:h}=await pdf.size(0),env={...contexts[2],page:{w,h}};
 const input=await pdf.render(0,800),blocks=detectTextBlocks(input);
 const plan=s=>presetPlan(input,blocks,s,env);
 const words=p=>p.lines.map(q=>q.text).join('').replace(/\s/gu,'');
 const photos=p=>p.images.map(q=>q.from).sort();
 const original=plan(state(1));
 for(const powers of [[27,15],[100,100],[150,32]]){
  const s=mix([state(1,powers[0]),state(24,powers[1]),state(32,71)],[.4,.36,.24]);
  const view=plan(s);
  assert.equal(words(view),words(original));
  assert.deepEqual(photos(view),photos(original));
  for(const q of view.images){
   const src=input.images[q.from];assert(Math.abs(q.w/q.h-src.w/src.h)<1e-6)
  }
 }
 await pdf.close();
 console.log('One reading stream, all source images and '+checked+' mixed layouts verified')
})().catch(e=>{console.error(e.stack.slice(0,1200));process.exitCode=1});
