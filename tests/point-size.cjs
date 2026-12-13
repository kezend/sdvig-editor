'use strict';
const {assert,run,tap,input,sel,frame,ready,err,bad}=require('./editor-fixture.cjs');
const live=()=>run('liveScene(current(),buffer)');
const state=()=>run('JSON.stringify(st())');
const values=()=>run('[pagePoint(current(),0),pagePoint(current(),1)]');
const check=(j,value)=>{
 const box=sel('#sizeOn'+j);
 box.checked=value;box.onchange({target:box})
};
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' differs from '+b);
function compare(base,after,pt){
 const counts=[0,0];
 assert.equal(base.items.length,after.items.length);
 for(const [i,a] of base.items.entries()){
  const b=after.items[i];
  assert.equal(b.type,a.type);
  if(a.type!=='text'){
   if(!a.readPaper&&!a.paperBand)assert.deepEqual([a.x,a.y,a.w,a.h,a.angle,a.color],[b.x,b.y,b.w,b.h,b.angle,b.color]);
   continue
  }
  const j=+(a.x+a.w/2>=(base.fold||.5));
  if(!pt[j]||a.role!=='body'||a.pinned||a.locked||a.generated||a.sourceFolio){
   assert.deepStrictEqual(a,b);continue
  }
  counts[j]++;
  for(const key of ['uid','text','font','weight','angle','tracking','color','align','readForm','frameNo','rowNo','blockId','clip'])assert.deepEqual(b[key],a[key],key);
  near(b.px*after.h,pt[j]);near(b.w/b.px,a.w/a.px);
  if(!a.align||a.align==='left'){near(b.x,a.x);near(b.baseline,a.baseline)}
 }
 return counts
}
(async()=>{
 await ready();
 assert(!sel('#allType13'));
 const orig=live();const settings=state();
 tap('#uniformBody');input('#uniformPt13','10,25');await frame();
 assert.deepEqual(values(),[10.25,10.25]);assert.equal(settings,state());
 assert(compare(orig,live(),values()).some(Boolean));
 assert(sel('#sizeOn0').checked&&sel('#sizeOn1').checked);
 assert.equal(+sel('#sizePt1').value,10.25);
 check(0,false);assert.deepEqual(values(),[null,10.25]);
 assert.equal(sel('#uniformBody').getAttribute('aria-pressed'),'mixed');
 compare(orig,live(),values());check(1,false);compare(orig,live(),values());
 // Each reading layout is composed once at its preset size. Numeric controls
 // must not change its line plan, the opposite page or the reading mode.
 for(const mode of ['cut','steps','margin','arc','twins','ribbon']){
  tap('[data-read="'+mode+'"]');await frame();
  const base=live(),before=state();
  check(0,true);assert(values()[0]>0);compare(base,live(),values());
  input('#sizePt0','8.5');const left=live();compare(base,left,[8.5,null]);
  check(1,true);input('#sizePt1','11,75');const both=live();
  const changed=compare(base,both,[8.5,11.75]);
  assert(changed.some(Boolean));assert.equal(before,state());
  // The left side of the demo often contains only headings and notes.
  for(const [j,n] of changed.entries()){
   assert.equal(both.readReport[j].pt,n?[8.5,11.75][j]:base.readReport[j].pt);
   assert.equal(!!both.pointReport13[j].min,!!n)
  }
  input('#uniformPt13','12.5');assert.deepEqual(values(),[12.5,12.5]);
  assert.equal(sel('#uniformBody').getAttribute('aria-pressed'),'true');
  compare(base,live(),values());tap('#uniformBody');
  compare(base,live(),[null,null]);assert.deepEqual(values(),[null,null])
 }
 tap('[data-side="1"]');await frame();const right=live();
 tap('#uniformBody');input('#uniformPt13','10');
 assert.deepEqual(values(),[null,10]);compare(right,live(),values());
 sel('#uniformPt13').onkeydown({key:'ArrowUp',preventDefault(){}});
 assert.deepEqual(values(),[null,10.5]);sel('#uniformPt13').onblur();
 input('#uniformPt13',200);assert.deepEqual(values(),[null,10.5]);
 tap('[data-side="both"]');await frame();
 input('#uniformPt13','9.25');await frame();
 assert.deepEqual(values(),[9.25,9.25]);
 input('#sizePt0',96);await frame();
 assert.deepEqual(values(),[96,9.25]);assert(sel('#sizeNote12').classList.contains('sizeAlert'));
 tap('#undo');await ready();assert.deepEqual(values(),[9.25,9.25]);
 run('globalThis.pointProject=projectData()');
 await run("loadFiles([{name:'Type.sdvig',arrayBuffer:async()=>new Uint8Array(pointProject).buffer}],false,false,true)");
 await ready();assert.deepEqual(values(),[9.25,9.25]);assert.equal(sel('#uniformBody').getAttribute('aria-pressed'),'true');
 assert.equal(+sel('#uniformPt13').value,9.25);
 tap('#uniformBody');assert.deepEqual(values(),[null,null]);
 // Formatted sheets have different normalisation factors for stock and print.
 const fit=run("(()=>{const u=clone(current());u.s.size=[190,320];for(const j of [0,1]){setUniform(u,j,'spread');setPagePoint(u,j,11)}const scene=liveScene(u,buffer),p=baseSize(u);const h=containBox(p.w,p.h,scene.w,scene.h,'contain')[3];return [scene.items.filter(q=>q.pointSized13).map(q=>q.px*scene.h),scene.stock.filter(q=>q.pointSized13).map(q=>q.px*h)]})()");
 for(const list of fit){assert(list.length);list.forEach(n=>near(n,11))}
 const protectedRows=run("(()=>{const u=clone(current()),s=liveScene(current(),buffer),q=s.items.find(r=>r.role==='body');setUniform(u,0,'spread');setUniform(u,1,'spread');for(const j of [0,1])setPagePoint(u,j,30);s.items=['pinned','locked','bookFurniture','timelineAnchor','generated'].map(k=>({...q,[k]:true}));const next=uniformScene(u,s);return next.items.every((row,i)=>row===s.items[i])})()");
 assert(protectedRows);assert.deepEqual(bad,[]);
 console.log('Point controls preserve layout, reading modes, type anchors, scope, locks, print units and undo');process.exit(0)
})().catch(e=>{err(e.stack.slice(0,900));process.exit(1)})
