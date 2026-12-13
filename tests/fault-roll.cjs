'use strict';
// Exercise the user-facing shuffle action. A level, a red title or a stored
// seed alone says nothing about whether the native plate survived the draw.
const {assert,run,tap,input,ready,until,bad,err}=require('./editor-fixture.cjs');
const scene=()=>run('liveScene(current(),buffer)');
const title=a=>a.stock.find(q=>q.liveName==='orn-12-end-title');
// The demo is a single wide PDF. A shuffled grid reads its left and
// right leaves independently, while source IDs keep the original order.
const source=a=>a.stock.filter(q=>q.type==='text'&&q.role!=='accent')
 .sort((a,b)=>a.blockId-b.blockId||a.rowNo-b.rowNo).map(q=>q.text).join('').replace(/\s/gu,'');
function check(a){
 const display=title(a);
 assert(display&&display.px>.22&&display.w>.5,'missing display typography');
 assert(a.stock.some(q=>q.liveName==='orn-12-end-sub'&&q.clip));
 assert(a.stock.some(q=>q.liveName?.includes('rail-')&&q.angle===-90));
 assert(a.stock.some(q=>q.liveName?.includes('echo-')&&q.stroke));
 assert(a.stock.some(q=>q.liveName?.endsWith('black-0')&&q.color==='#fff'));
 assert(a.stock.some(q=>q.printBacking));
 assert(a.stock.filter(q=>q.type==='rect').length>30);
 assert(a.stock.filter(q=>q.type==='line').length>10);
 assert(a.stock.filter(q=>q.type==='text').every(q=>[q.x,q.y,q.w,q.h,q.px].every(Number.isFinite)));
 return [display.x,display.baseline,display.w,a.stock.find(q=>q.liveName?.includes('rail-')).x].join('/')
}
(async()=>{
 await ready();
 const original=scene(),text=source(original);
 assert(title(original));
 const photos=a=>a.stock.filter(q=>q.type==='image'&&q.uid).map(q=>q.uid).sort();
 const captionWords=run(`faultWords([
  {role:'note',side:0,blockId:0,text:'Рис. 2.3в. Автор. Closed Loop, 2017.'},
  {role:'note',side:1,blockId:0,text:'Рис. 2.4. Автор. Memories of Passersby, 2018.'}
 ],q=>q.side)`);
 assert.deepEqual(captionWords,['Closed','Memories']);
 for(const mode of ['book','blocks']){
  input('#rollMode',mode);
  const compositions=new Set(),keys=new Set();
  for(let i=0;i<12;i++){
   tap('#shuffleLayout');
   const a=scene();
   assert.equal(run('st().power'),100);
   assert.equal(run('layoutSettings(st()).a'),12);
   assert.equal(run('validatedState(st()).shapeMode'),mode==='book'?'fault':'faultBlocks');
   assert.equal(source(a),text,'source runs must survive');
   assert.deepEqual(photos(a),photos(original));
   assert.equal(title(a).weight,title(original).weight);
   compositions.add(check(a));keys.add((run('st().variant')-1)%12)
  }
  assert.equal(keys.size,12);assert.equal(compositions.size,12);
  const stamp=check(scene()),key=run('st().variant');
  tap('#redToBlack');
  assert.equal(scene().items.find(q=>q.liveName==='orn-12-end-title').color,'#000000');
  assert.equal(check(scene()),stamp,'the cut must work in one ink');
  tap('#redToBlack');
  input('#power',0);assert(!title(scene()));
  input('#power',27);assert(!scene().stock.some(q=>q.role==='accent'||q.generated));
  input('#power',88);assert.equal(title(scene()).angle,-90);
  input('#power',92);assert(scene().stock.some(q=>q.type==='rect'&&q.w===.5&&q.h===1));
  input('#power',200);assert.notEqual(check(scene()),stamp);
  input('#power',100);assert.equal(check(scene()),stamp);assert.equal(key,run('st().variant'));
  run('st().noDup=true');assert(!scene().stock.some(q=>q.role==='accent'));
  run('st().noDup=false;st().graphics=false');assert(!scene().stock.some(q=>q.generated||q.type==='line'));
  run('delete st().graphics');tap('#restoreLayout');
  assert.deepEqual(title(scene()),title(original));assert(!run('st().variant'))
 }
 // Old book-mode projects keep their saved grid up to the next draw.
 run("Object.assign(st(),{variant:7,shapeMode:'book'})");
 assert(!title(scene()));tap('#shuffleLayout');check(scene());
 // If the local manuscript is available, reproduce the last card in the
 // gallery. The unaffected leaf must keep its pixels on both draw and undo.
 if(process.env.BOOK&&require('fs').existsSync(process.env.BOOK)){
  globalThis.rollPDF=new Uint8Array(require('fs').readFileSync(process.env.BOOK));
  await run("openDocs([{name:'Книга.pdf',data:rollPDF}])");delete globalThis.rollPDF;
  tap('#replace');await until(()=>run('!opening&&units.length===125'));
  run("units=[joinUnits(units[121],units[122]),joinUnits(units[123],units[124])];for(const u of units)u.s={...recipe(1),keep:true,power:100};index=1;refresh()");
  const prev=run('JSON.stringify(units[0])');
  tap('[data-shuffle-page="1"]');
  assert.equal(run('JSON.stringify(units[0])'),prev);
  tap('[data-pencil="1"]');await ready();
  assert.equal(run('st().power'),100);check(scene());
  assert.equal(title(scene()).text,'Источники');
  assert.equal(scene().stock.find(q=>q.liveName==='orn-12-end-sub').text,'[изображений]');
  const half=i=>{
   const canvas=run('renderLiveScene(liveScene(current(),buffer),730)');
   const w=Math.floor(canvas.width/2);
   return Buffer.from(canvas.getContext('2d').getImageData(i*w+2,0,w-4,canvas.height).data)
  };
  const r=half(1),l=half(0);
  run('shuffleLayouts([{u:current(),i:index,side:0}])');
  assert(!half(0).equals(l));assert(half(1).equals(r));
  run('restoreLayouts([{u:current(),i:index,side:0}])');
  assert(half(1).equals(r));
  run('restoreLayouts([{u:current(),i:index}])');
  const left=half(0);
  run('shuffleLayouts([{u:current(),i:index,side:1}])');
  assert(half(0).equals(left))
 }
 assert.deepEqual(bad,[]);
 console.log('Разлом · 12 compositions × 2 modes, original text, masks, power, saved grid and restore OK');
 process.exit(0)
})().catch(e=>{err(e.stack.slice(-1200));process.exit(1)})
