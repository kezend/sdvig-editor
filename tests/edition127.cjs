'use strict';
const {assert,run,tap,input,ready,frame,bad,err,sel}=require('./editor-fixture.cjs');
const scene=()=>run('liveScene(current(),buffer)');
const stamp=a=>a.items.filter(q=>q.type==='image'&&q.uid||q.role==='accent'||q.type==='line').map(q=>[q.uid,q.type,q.x,q.y,q.w,q.h,q.angle,q.color,q.text,q.clip]);
const words=a=>a.items.filter(q=>q.readForm).map(q=>q.text).join('').replace(/\s/gu,'');
const name=a=>a.items.find(q=>q.liveName==='orn-12-end-title');
const papers=a=>a.items.filter(q=>q.paperBand||q.readPaper);
(async()=>{
 await ready();
 assert.deepEqual(run("takeWords('Я и её книга — мой новый опыт')"),['Я и её книга — мой','новый','опыт']);
 assert.deepEqual(run("takeWords('Мы на её стороне – её выбор')"),['Мы на её стороне – её выбор']);
 assert.deepEqual(run("glueRowText(['Вижу я её','страницу и её','начало.'])"),['Вижу','я её страницу','и её начало.']);
 assert.deepEqual(run("glueRowText(['Первый рисунок','— тест слова.'])"),['Первый','рисунок — тест слова.']);
 assert.deepEqual(run("takeWords('Я и её книга — опыт',false)"),['Я','и','её','книга','—','опыт']);
 assert(!sel('#extraFault').hidden);
 const set=new Set();
 for(const id of ['shuffleLayout','extraFault']){
  for(let i=0;i<12;i++){
   tap('#'+id);
   const a=scene(),d=name(a);
   assert.equal(run('st().power'),100);
   assert(d&&d.px>.22&&d.w>.5);
   assert(a.items.some(q=>q.liveName?.includes('rail-')));
   const label=run("randomFormName(st())");
   assert.equal(sel('#rollName').textContent,label);
   set.add(label);
   assert.equal(run('st().shapeMode===validatedState(st()).shapeMode'),true)
  }
 }
 assert.equal(set.size,24);
 for(const power of [33.7,80,88,92,100,123.5,200]){
  input('#power',power);
  for(const b of ['extraFault','shuffleLayout']){
   tap('#'+b);assert.equal(run('st().power'),power);
   const a=scene();
   if(power===88)assert.equal(name(a).angle,-90);
   if(power>=100)assert(name(a).px>.22)
  }
 }
 input('#power',100);tap('#extraFault');await frame();
 const base=scene();assert(papers(base).length>0);
 tap('#noBands');await frame();assert.equal(papers(scene()).length,0);assert.deepEqual(stamp(scene()),stamp(base));
 tap('#noBands');await frame();assert.equal(papers(scene()).length,papers(base).length);
 const placements=new Set();
 let original;
 for(const k of run('readingForms.map(q=>q[0])')){
  tap('[data-read="'+k+'"]');await frame();
  const a=scene();
  assert.deepEqual(stamp(a),stamp(base));assert.equal(run('st().power'),100);
  assert(papers(a).length>0);assert(words(a).length>0);
  if(!original)original=words(a);
  assert.equal(words(a),original);
  placements.add(JSON.stringify(a.readReport.map(p=>p.areas)));
 }
 assert.equal(placements.size,6);
 const key=run('st().variant');tap('#rollText');await frame();assert.notEqual(run('st().read'),'ribbon');assert.equal(run('st().variant'),key);
 tap('#noBands');await frame();
 assert.equal(sel('#noBands').getAttribute('aria-pressed'),'true');
 const flags=scene();
 assert(!papers(flags).length);assert(flags.items.some(q=>q.exposedInk));
 assert.deepEqual(stamp(flags),stamp(base));assert.equal(words(flags),original);
 run("globalThis.issued=projectData()");
 await run("loadFiles([{name:'Copy.sdvig',arrayBuffer:async()=>new Uint8Array(issued).buffer}],false,false,true)");await ready();
 assert(run('st().noPaperBands'));assert.equal(run('st().shapeMode'),'faultExtra');
 assert.equal(papers(scene()).length,0);assert.deepEqual(stamp(scene()),stamp(base));
 const sheet=await run("exportArt([{u:current(),i:index}],'split',120,false,()=>{},{press:pressSettings()})");
 const bytes=new Uint8Array(await sheet.blob.arrayBuffer());
 const proof=run('pressProof');
 const review=await proof(bytes,sheet.press);
 assert.equal(review.boxes,2);assert.equal(review.fonts,2);
 assert(run('pressReport')(sheet.press).includes('TrimBox'));
 const pdf=await PDFLib.PDFDocument.load(bytes);
 pdf.getPage(1).setTrimBox(0,0,15,18);
 await proof(await pdf.save(),sheet.press);
 assert.equal(sheet.press.audit.boxes,1);
 assert(sheet.press.issues.some(q=>q.code==='proofTrimBox'&&q.n===2&&q.severity==='error'));
 const rows=[{type:'text',blockId:1,role:'body',font:'Onest',x:.2,w:.3,h:.02,px:.02,rowNo:0,y:.2,text:'Первая её'},
 {type:'text',blockId:1,role:'body',font:'Onest',x:.2,w:.3,h:.02,px:.02,rowNo:1,y:.25,text:'строка'}];
 const issues=run("pressInspect")({items:rows,w:400,h:600},{offset:0,width:400,height:600});
 assert(issues.some(q=>q.code==='hanging'));
 assert.deepEqual(bad,[]);console.log('24 native cuts, 6 forms, independent paper switch, glue, saved state and final PDF boxes OK.');
 process.exit(0)
})().catch(e=>{err(e.stack.slice(0,870));process.exit(1)})
