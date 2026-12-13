'use strict';
const {assert,run,tap,input,sel,frame,ready,until,submit,err,bad}=require('./editor-fixture.cjs');
const currentScene=()=>run('liveScene(current(),buffer)');
const art=a=>a.items.filter(q=>q.role==='accent'||q.type==='image'&&q.uid||q.type==='line'||q.role==='folio')
 .map(q=>[q.uid,q.type,q.text,q.x,q.y,q.w,q.h,q.angle,q.color,q.px,q.points,q.opacity,q.clip]);
const copy=a=>a.items.filter(q=>q.type==='text'&&q.uid?.includes('@text.'))
 .sort((x,y)=>x.side-y.side||x.blockId-y.blockId||x.rowNo-y.rowNo).map(q=>q.text).join('').replace(/[\s\u00ad]/gu,'');
const stamp=a=>a.items.filter(q=>q.readForm).map(q=>[q.uid,q.text,q.x,q.y,q.w,q.px,q.color]);
const modes=['cut','steps','margin','arc','twins','ribbon'];
const tick=value=>{const el=sel('#readToggle');el.checked=value;el.onchange({target:el})};
const switchTo=m=>tap('[data-read="'+m+'"]');
function check(a,mode){
 const rows=a.items.filter(q=>q.readForm);
 assert(rows.length>0);
 const seen=new Set();
 for(const q of rows){
  assert(!seen.has(q.uid),'Repeated row '+q.uid);
  seen.add(q.uid);
  const [x,y,w,h]=q.clip;
  assert.equal(q.readForm,mode);assert.equal(q.angle,0);
  assert(q.px>0&&q.w>0&&q.sx>.97,'text squeezed');
  assert(q.x>=x-1e-6&&q.x+q.w<=x+w+1e-6&&q.y>=y&&q.y+q.h<=y+h+1e-6);
  assert(q.printLeading>=115-1e-6);
  const bg=a.items.find(b=>b.readPaper&&b.x<=q.x&&b.x+b.w>=q.x+q.w-1e-6&&b.y<=q.y+.015*q.px&&b.y+b.h>=q.y+q.h-.02*q.px);
  assert(bg,'No backing under '+q.uid);
  const [l,f]=[q.color,bg.color].map(x=>run('graphicLight('+JSON.stringify(x)+')'));
  assert((Math.max(l,f)+.05)/(Math.min(l,f)+.05)>=4.5,'contrast');
  assert(a.stock.some(b=>b.uid===q.uid&&b.text===q.text));
 }
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
  const p=rows[i],q=rows[j];
  assert(!(p.x<q.x+q.w&&q.x<p.x+p.w&&p.y<q.y+q.h&&q.y<p.y+p.h),'overlap')
 }
}
(async()=>{
 await ready();
 let original=currentScene();
 const shape=art(original),wording=copy(original);
 assert(!sel('#readToggle').checked);
 tick(true);await frame();
 assert.equal(run('st().read'),'cut');assert(!sel('#readLayouts').hidden);
 const results=new Set();
 for(const mode of modes){
  switchTo(mode);await frame();
  const a=currentScene();
  assert.equal(sel('[data-read="'+mode+'"]').getAttribute('aria-pressed'),'true');
  assert.equal(run('st().power'),100);assert.equal(run('st().edition'),1);
  assert.deepEqual(art(a),shape);assert.equal(copy(a),wording);check(a,mode);
  assert.equal(run('validatedState(st()).read'),mode);
  results.add(JSON.stringify(stamp(a)))
 }
 assert.equal(results.size,modes.length);
 const ribbon=stamp(currentScene());
 tick(false);await frame();assert.deepEqual(art(currentScene()),shape);assert.equal(stamp(currentScene()).length,0);
 tick(true);await frame();assert.deepEqual(stamp(currentScene()),ribbon);
 switchTo('on');await frame();assert(!currentScene().readReport);
 tap('#undo');await ready();assert.deepEqual(stamp(currentScene()),ribbon);
 tap('#openRead');input('#readMode','steps');input('#bodyPt',14);input('#lead',139);await frame();
 assert(sel('#readReport').textContent.includes('пт'));
 await submit();await frame();check(currentScene(),'steps');
 assert.equal(run('st().lead'),139);
 tap('#shuffleLayout');await frame();check(currentScene(),'steps');
 const visible=art(currentScene());
 tap('#treeQuick');await until(()=>sel('[data-tr-pick="2"] img')?.src);
 const id=run('st().variant');
 const different=Array.from({length:12},(_,n)=>n+1).find(n=>!sel('[data-tr-pick="'+n+'"] b').textContent.includes(sel('#rollName').textContent));
 const pick='[data-tr-pick="'+different+'"]',caption=sel(pick+' b').textContent.split('Разлом').pop();
 await until(()=>sel(pick+' img')?.src);
 tap(pick);tap('#trApply');await ready();
 assert.equal(sel('#rollName').textContent,'Разлом'+caption);
 assert.equal(run('st().variant'),id);assert.notDeepEqual(art(currentScene()),visible);
 check(currentScene(),'steps');
 const saved=stamp(currentScene());
 run("globalThis.testSaved=projectData()");
 await run("loadFiles([{name:'Test.sdvig',arrayBuffer:async()=>new Uint8Array(testSaved).buffer}],false,false,true)");await ready();
 assert.deepEqual(stamp(currentScene()),saved);assert.equal(run('st().read'),'steps');
 const out=await run("exportArt([{i:index,u:current()}],'pdf',96,false,()=>{},{lossless:true})");
 const pdf=await run('PDFEngine').open(new Uint8Array(await out.blob.arrayBuffer()));
 const text=(await pdf.lines(0)).map(q=>q.text).join(' ');
 assert(text.includes('Мольнар')&&text.includes('DeepVecFont'));await pdf.close();
 run('chooseSide(0)');await frame();switchTo('margin');await frame();
 assert.equal(run('readingStyle(current(),0).read'),'margin');
 assert.equal(run('readingStyle(current(),1).read'),'steps');
 assert.equal(run('!!current().halves[0].local'),false);
 assert.deepEqual(stamp(currentScene()).filter(q=>q[2]>.5),saved.filter(q=>q[2]>.5));
 run('chooseSide(null)');switchTo('cut');input('#power',0);assert(!stamp(currentScene()).length);
 input('#power',100);await frame();assert(stamp(currentScene()).length);
 assert.deepEqual(bad,[]);console.log('Readable live type · 6 layouts, contrast, source, plates, tree, undo, side, settings, PDF and reload OK.');
 process.exit(0)
})().catch(e=>{err(e.stack.slice(0,870));process.exit(1)})
