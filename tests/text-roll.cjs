'use strict';
const fs=require('fs');
const {assert,run,tap,input,sel,frame,ready,until,err,bad}=require('./editor-fixture.cjs');
const scene=()=>run('liveScene(current(),buffer)');
const rows=(s,j)=>s.items.filter(q=>q.readForm&&(j==null||j===q.side));
const stamp=list=>JSON.stringify(list.map(q=>[q.uid,q.text,q.x,q.y,q.w,q.px,q.frameW,q.frameNo]));
const copy=list=>list.map(q=>q.text).join('').replace(/\s/gu,'');
function check(list,s,pt){
 for(const [i,q] of list.entries()){
  const [l,t,w,h]=q.clip;
  assert(q.x>=l-.0001&&q.y>=t-.0001&&q.x+q.w<=l+w+.0001&&q.y+q.h<=t+h+.0001,q.uid+' clipped');
  if(pt&&q.role==='body')assert(Math.abs(q.px*s.h-pt)<1e-7);
  for(const r of list.slice(i+1))
   assert(!(q.x<r.x+r.w-.00001&&q.x+q.w>r.x+.00001&&q.y<r.y+r.h-.00001&&q.y+q.h>r.y+.00001),'text overlap');
  assert(s.stock.some(v=>v.uid===q.uid&&v.text===q.text));
 }
}
(async()=>{
 await ready();
 tap('[data-read="steps"]');await frame();
 for(const kind of ['steps','cut','arc','twins','margin','ribbon']){
  tap('[data-read="'+kind+'"]');
  const a=new Set(),words=new Set();
  for(let i=0;i<4;i++){
   tap('#shuffleLayout');
   const s=scene(),r=rows(s);
   check(r,s);a.add(stamp(r));words.add(copy(r));
   assert.equal(run('st().power'),100);
   assert(r.length&&r.every(q=>q.readForm===kind))
  }
  assert(a.size>=3);assert.equal(words.size,1)
 }
 const save=stamp(rows(scene()));
 run('globalThis.grid16=projectData()');
 await run("loadFiles([{name:'Test.sdvig',arrayBuffer:async()=>new Uint8Array(grid16).buffer}],false,false,true)");await ready();
 assert.equal(stamp(rows(scene())),save);
 if(process.env.BOOK&&fs.existsSync(process.env.BOOK)){
  globalThis.book16=new Uint8Array(fs.readFileSync(process.env.BOOK));
  await run("openDocs([{name:'Книга.pdf',data:book16}])");
  if(sel('#replace'))tap('#replace');
  await until(()=>run('!opening&&units.length===125'));
  run("units=[joinUnits(units[115],units[116])];units[0].s={...recipe(1),keep:true,power:100,read:'steps'};index=0;changeView('edit')");await ready();
  const start=stamp(rows(scene(),0));
  run("shuffleLayouts([{u:current(),i:index,side:1}])");
  assert.equal(stamp(rows(scene(),0)),start);
  tap('#undo');await ready();
  input('#uniformPt13',14);
  const seen=[new Set(),new Set()],words=[new Set(),new Set()],cols=new Set();
  for(let i=0;i<12;i++){
   tap('#shuffleLayout');
   const s=scene();
   for(let j=0;j<2;j++){
    const list=rows(s,j);check(list,s,14);
    seen[j].add(stamp(list));words[j].add(copy(list));
    if(j)cols.add(new Set(list.map(q=>q.frameNo)).size)
   }
  }
  assert.equal(seen[0].size,12);assert.equal(seen[1].size,12);
  assert.equal(words[0].size,1);assert.equal(words[1].size,1);
  assert([...words[1]][0].length>3500);
  assert.deepEqual([...cols].sort(),[1,2,3]);
  const s=scene(),before=rows(s).map(q=>[q.uid,q.text,q.x,q.baseline]);
  input('#uniformPt13',17);
  assert.deepEqual(rows(scene()).map(q=>[q.uid,q.text,q.x,q.baseline]),before);
  input('#uniformPt13',14);input('#rollMode','blocks');
  for(let i=0;i<4;i++){
   tap('#shuffleLayout');const byBlock=new Map();
   for(const q of rows(scene())){
    const k=run('pinKey')(q.uid);
    if(byBlock.has(k))assert.equal(byBlock.get(k),q.frameNo);
    byBlock.set(k,q.frameNo)
   }
  }
 }
 assert(!bad.length,bad.join(' '));
 console.log('Reading grids, native copy, fixed type, split pages, block mode and project reload OK');
 process.exit(0)
})().catch(e=>{err(e.stack.slice(0,500)+' '+e.stack.slice(-198));process.exit(1)})
