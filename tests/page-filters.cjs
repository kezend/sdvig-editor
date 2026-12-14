'use strict';
const {assert,run,sel,tap,input,submit,ready,frame,err,bad}=require('./editor-fixture.cjs');
const scene=()=>run('liveScene(current(),buffer)');
const cfg=j=>run('filter21(current(),'+j+')');
const key=(form)=>'[data-form21="'+form+'"]';
function pix(s,j){
 const c=run('renderLiveScene')(s,720),w=c.width/2;
 return Buffer.from(c.getContext('2d').getImageData(w*j+1,0,w-2,c.height).data)
}
function verifyGrid(){
 const u=structuredClone(run('current()'));
 const row=(x,y,j,id)=>({type:'text',x,y,w:.15,h:.021,px:.02,baseline:y+.017,role:'body',uid:id,side:j,home15:j});
 const a=row(.045,.15,0,'A@text.1.0'),b=row(.06,.18,0,'A@text.1.1'),c=row(.61,.15,1,'B@text.1.0');
 const plate={type:'rect',bandFor:a.uid,x:.041,y:.149,w:.16,h:.025};
 const d={...row(.24,.4,0,'A@text.2.0'),manual:true};
 const paper={w:1400,h:980,fold:.5,items:[a,b,plate,c,d]};
 const apply=run('axisScene21');
 run('setFilter21')(u,0,{axis:true});
 const moved=apply(u,paper).items;
 const dx=moved[0].x-a.x;
 assert(Math.abs(dx)>.001);
 for(const [k,q] of [a,b,plate].entries())assert(Math.abs(moved[k].x-q.x-dx)<1e-8);
 assert.deepEqual(moved.slice(3),[c,d]);
 assert.equal(moved[0].px,a.px);
 assert.equal(moved[1].baseline,b.baseline);
 const blocked={...row(.003,.149,0,'A@text.3.0'),w:.041,manual:true};
 const other={...row(.198,.149,0,'A@text.4.0'),manual:true};
 assert.equal(apply(u,{...paper,items:[a,blocked,other]}).items[0].x,a.x)
}
(async()=>{
 await ready();verifyGrid();
 const orig=scene(),preset=run('JSON.stringify(current().s)');
 const right=pix(orig,1),left=pix(orig,0);
 tap('#filterToggle21');assert(!sel('#filters21').hidden);
 tap('[data-side="0"]');
 for(const id of ['pause','bleed','columns','glyph','shift']){
  tap(key(id));await frame();
  assert.equal(cfg(0).form,id);assert(!cfg(1).form);
  assert.equal(scene().photoReport19.pages[0].form21,id);
  assert(right.equals(pix(scene(),1)),'facing side changed by '+id);
  const local=pix(scene(),0);
  tap('#shuffleLayout');await frame();
  assert.notDeepEqual(pix(scene(),0),local,'same roll '+id);
  assert.equal(run('JSON.stringify(current().s)'),preset);
  assert(right.equals(pix(scene(),1)));
  tap('#restoreLayout');await frame();
  assert(local.equals(pix(scene(),0)));
 }
 input('#delta21',-2);tap('#shuffleLayout');assert.equal(sel('#mm21').textContent,'-1 мм');
 tap('#restoreLayout');assert.equal(sel('#mm21').textContent,'-2 мм');
 tap(key(''));await frame();assert(left.equals(pix(scene(),0)));assert(!cfg(0).form);
 run("current().work11={section:{title:'Глава теста',level:1}}");
 for(const k of ['axis','violet','folio','running']){
  tap('#'+k+'21');await frame();
  assert(cfg(0)[k]);assert(!cfg(1)[k]);
  assert(right.equals(pix(scene(),1)),'facing side changed by '+k)
 }
 const nav=(s,k)=>s.items.filter(q=>q.navigation21===k);
 assert.equal(nav(scene(),'title')[0].text,'Глава теста');
 assert.equal(nav(scene(),'number').length,1);
 input('#label21','Левый колонтитул');tap(key('glyph'));input('#letter21','Ж');await frame();
 assert.equal(nav(scene(),'title')[0].text,'Левый колонтитул');
 assert(scene().items.some(q=>q.display21&&q.text==='Ж'));
 assert(right.equals(pix(scene(),1)));
 tap('[data-side="both"]');assert(sel('#folio21').indeterminate);
 tap('#folio21');await frame();assert(cfg(0).folio&&cfg(1).folio);
 assert.equal(nav(scene(),'number').length,2);
 assert(nav(scene(),'number')[0].x<.1&&nav(scene(),'number')[1].x>.9);
 tap('[data-side="1"]');tap(key('columns'));await frame();
 assert.equal(cfg(0).form,'glyph');assert.equal(cfg(1).form,'columns');
 tap('#reset21');await frame();assert(!Object.keys(cfg(1)).length);
 tap('#undo');await ready();assert.equal(cfg(1).form,'columns');
 tap('#redo');await ready();assert.equal(cfg(1).form,undefined);
 tap('[data-side="0"]');tap(key('shift'));input('#delta21',-1);
 run('units[2].locked=true');
 tap('#range21');input('#pages21','0');await submit();assert(sel('#modal').open);
 input('#pages21','1–8');sel('#pick21violet').checked=false;sel('#ramp21').checked=true;await submit();await frame();
 assert(!sel('#modal').open);
 assert.equal(run('filter21(units[1],1).mm'),0);
 assert.equal(run('filter21(units[3],1).mm'),1);
 assert(!run('hasFilters21(units[2])'));assert(!run('filter21(units[1],1).violet'));
 assert.equal(run('filter21(units[1],1).label'),'Левый колонтитул');
 tap('#undo');await ready();assert(!run('hasFilters21(units[1])'));
 tap('#redo');await ready();
 tap('[data-side="0"]');tap('#range21');input('#pages21','3–4');
 input('#action21','remove');sel('#pick21form').checked=false;await submit();await frame();
 assert(!run('filter21(units[1],1).folio'));assert.equal(run('filter21(units[1],1).form'),'shift');
 run('delete units[2].locked');
 const filters=run('JSON.stringify(units.map(q=>q.filters21))');
 run('globalThis.saved21=projectData()');
 await run("loadFiles([{name:'Filters.sdvig',arrayBuffer:async()=>new Uint8Array(saved21).buffer}],false,false,true)");
 await ready();assert.equal(run('JSON.stringify(units.map(q=>q.filters21))'),filters);
 run("publication.numbers=true;publication.folioLayout=readFolioLayout({slot:'middle'});publication.first=17;publication.style='001'");
 assert.deepEqual(nav(scene(),'number').map(q=>q.text),['017','018']);
 const out=await run("exportArt([{u:current(),i:index}],'split',96,false,()=>{},{lossless:true})");
 const pdf=await run('PDFEngine').open(new Uint8Array(await out.blob.arrayBuffer()));
 assert.equal(pdf.count,2);
 for(let j=0;j<2;j++){
  const txt=(await pdf.lines(j)).map(q=>q.text.replace(/\s/g,'')).join(' ');
  assert(txt.includes('Левыйколонтитул'));assert(txt.includes(j?'018':'017'))
 }
 await pdf.close();
 const children=await run('physicalHalves(current())');
 const joined=run('joinUnits')(...children);
 for(let j=0;j<2;j++)assert.deepEqual(run('filter21')(joined,j),cfg(j));
 tap('[data-side="both"]');tap('#reset21');tap('#photoFocus');await frame();
 assert.equal(sel('#photoFocus').getAttribute('aria-pressed'),'true');
 tap(key('pause'));await frame();assert.equal(sel('#photoFocus').getAttribute('aria-pressed'),'false');
 tap(key(''));await frame();assert.equal(sel('#photoFocus').getAttribute('aria-pressed'),'true');
 tap(key('glyph'));tap('#photoFocus');await frame();assert(!cfg(0).form&&scene().items.some(q=>q.photoHero19));
 assert.deepEqual(bad,[]);
 console.log('Page filters · compositions, grid, navigation, range, history, persistence, split PDF and photo focus OK');
 process.exit(0)
})().catch(e=>{err(e.stack.slice(0,1200));process.exit(1)});
