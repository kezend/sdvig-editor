'use strict';
const {assert,run,tap,sel,frame,ready,err,bad}=require('./editor-fixture.cjs');
const live=()=>run('liveScene(current(),buffer)');
const fit=run('edgeScene20'),set=run('setEdgeFit20'),on=run('edgeFit20');
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' != '+b);
const row=(uid,x,y,w,j=0,more={})=>({
 type:'text',role:'body',uid,text:'Текущая строка',x,y,w,px:.021,h:.023,baseline:y+.01722,
 side:j,clip:[j*.5,0,.5,1],...more
});
function within(q,j,scene){
 const b=run('edgeBox20')(q,scene.w/scene.h),fold=scene.spine13;
 assert(b.x>=(j?fold:0)-1e-7&&b.x+b.w<=(j?1:fold)+1e-7&&b.y>=-1e-7&&b.y+b.h<=1.0000001,JSON.stringify(b))
}
function undoKey(selector,redo=false){
 const e=new (require('linkedom').Event)('keydown',{bubbles:true,cancelable:true});
 Object.assign(e,{key:'z',code:'KeyZ',metaKey:true,shiftKey:redo});
 sel(selector).dispatchEvent(e);
 return e.defaultPrevented
}
function geometry(){
 const unit=structuredClone(run('current()'));
 const a=row('test@text.1.0',-.08,.15,.23),b=row('test@text.1.1',.01,.18,.16);
 const plate={type:'rect',bandFor:a.uid,x:-.09,y:.149,w:.25,h:.03};
 const paper={type:'rect',paperBand:true,bandRows:[a.uid,b.uid],x:-.09,y:.14,w:.28,h:.08};
 const normal=row('test@text.2.0',.18,.08,.23);
 const right=row('test@text.3.0',.84,.36,.25,1);
 const gutterL=row('test@text.4.0',.44,.3,.2);
 const gutterR=row('test@text.5.0',.44,.4,.19,1);
 const wide=row('test@text.6.0',-.02,.62,.65);
 const turned=row('test@text.7.0',.95,.99,.14,1,{angle:46});
 const locked=row('test@text.8.0',-.04,.25,.16,0,{pinned:true});
 const img={type:'image',x:-.04,y:0,w:.36,h:.5};
 const top=row('test@text.9.0',.27,-.02,.16),end=row('test@text.10.0',.61,.993,.16,1);
 const src={w:1136,h:804,spine13:.5,items:[a,b,plate,paper,normal,right,gutterL,gutterR,wide,turned,locked,img,top,end]};
 const saved=structuredClone(src);
 assert.equal(fit(unit,src),src);
 set(unit,0,true);
 const left=fit(unit,src),list=left.items,dx=list[0].x-a.x;
 assert(dx>0);close(list[1].x-b.x,dx);close(list[2].x-plate.x,dx);close(list[3].x-paper.x,dx);
 close(list[1].baseline-list[0].baseline,b.baseline-a.baseline);
 for(const i of [0,1,6,8,12])within(list[i],0,left);
 for(const i of [4,5,7,9,10,11,13])assert.equal(list[i],src.items[i]);
 assert.equal(left.edgeReport20[0].locked,1);
 assert(list[8].w<wide.w);assert.equal(list[8].px,wide.px);
 set(unit,1,true);
 const both=fit(unit,src);
 for(const i of [5,7,9,13])within(both.items[i],1,both);
 assert.equal(both.items[5].w,right.w);assert.equal(both.items[5].px,right.px);
 assert.deepEqual(src,saved);
 for(const j of [0,1])set(unit,j,false);
 assert.equal(fit(unit,src),src);
 const children={spread:true,prev:[{},{}]};
 set(children,1,true);assert(!on(children,0)&&on(children.prev[1],0));set(children,1,false);
 assert(!children.prev[1].edgeFit20);
 const buf={},free={kind:'text',x:.97,y:.94,w:.24,h:.16,angle:18,size:.015};
 set(unit,1,true);
 const moved=run('edgeFree20')(unit,free,buf,0);
 assert(moved.x<free.x&&moved.y<free.y&&buf.edgeTargets20.has(0));
 const rows=[{q:1,x:-9,y:16,w:120,size:14},{q:1,x:4,y:33,w:110,size:14}];
 set(unit,0,true);
 run('edgeStories20')(unit,[{w:.5,plan:{frames:[{rows}]}}],1136,804,run('edgeReport20()'));
 assert(rows[0].x>=0);close(rows[1].x-rows[0].x,13);close(rows[1].y-rows[0].y,17)
}
(async()=>{
 await ready();geometry();
 const original=live().items.filter(q=>q.type==='text').map(q=>[q.x,q.y,q.w,q.px]);
 const power=run('current().s.power'),seed=run('current().s.seed');
 tap('[data-side="0"]');tap('#edgeFit20');await frame();
 assert(on(run('current()'),0)&&!on(run('current()'),1));
 tap('[data-side="both"]');assert(sel('#edgeFit20').indeterminate);
 tap('#edgeFit20');await frame();assert(sel('#edgeFit20').checked);
 assert.equal(run('current().s.power'),power);assert.equal(run('current().s.seed'),seed);
 assert(!undoKey('#uniformPt13'));
 assert(undoKey('#edgeFit20'));await ready();assert(!on(run('current()'),1));
 assert(undoKey('#edgeFit20',true));await ready();assert(on(run('current()'),1));
 tap('#edgeFit20');await frame();
 assert.deepEqual(live().items.filter(q=>q.type==='text').map(q=>[q.x,q.y,q.w,q.px]),original);
 run('units[1].locked=true');
 tap('#pageMenu20');assert(!sel('#pageTools20').hidden);
 tap('#edgeAll20');await frame();
 assert(run('units.every((u,i)=>i===1?!hasEdgeFit20(u):edgeFit20(u,0)&&edgeFit20(u,1))'));
 assert(undoKey('#edgeAll20'));await ready();assert(!sel('#edgeAll20').checked);
 assert(undoKey('#edgeAll20',true));await ready();assert(sel('#edgeAll20').checked);
 tap('#moreMenu20');assert(sel('#pageTools20').hidden&&!sel('#workbar11').hidden);
 tap('#moreMenu20');assert(sel('#workbar11').hidden);
 tap('#undo');await ready();assert(run('units.every(u=>!hasEdgeFit20(u))'));
 run(`current().objects=[0,1].map(j=>({
  ...elementOf({type:'text',text:j?'ОМЕГА':'АЛЬФА',...objectRect(j?.99:-.066,.64,.20,.045)},false),
  lockId:'manual@12112-'+j,fit:false,size:.028,home15:j
 }))`);
 tap('#edgeFit20');await frame();
 const s=live(),manual=s.items.filter(q=>q.manual);
 assert.equal(manual.length,2);
 for(const [j,q] of manual.entries())within(q,j,s);
 assert.equal(run('buffer.edgeTargets20?.size'),2);
 tap('#elements');await frame();
 assert(run("objectTool='text';hit(.008,.65)?.text==='АЛЬФА'"));
 assert(run("hit(.992,.65)?.text==='ОМЕГА'"));
 tap('#doneObj');
 run('globalThis.saved20=projectData()');
 await run("loadFiles([{name:'Edge.sdvig',arrayBuffer:async()=>new Uint8Array(saved20).buffer}],false,false,true)");
 await ready();
 assert(run('edgeFit20(current(),0)&&edgeFit20(current(),1)'));
 assert.equal(run('current().objects[0].x'),-.066);
 const out=await run("exportArt([{u:current(),i:index}],'split',96,false,()=>{},{lossless:true})");
 const pdf=await run('PDFEngine').open(new Uint8Array(await out.blob.arrayBuffer()));
 assert.equal(pdf.count,2);
 const read=async n=>(await pdf.lines(n)).map(q=>q.text).join('').replace(/\s+/g,'');
 const l=await read(0),r=await read(1);await pdf.close();
 assert(l.includes('АЛЬФА')&&!l.includes('ОМЕГА')&&!r.includes('АЛЬФА')&&r.includes('ОМЕГА'));
 assert(!bad.length,bad.join('\n'));
 console.log('Edge fit: page bounds, plates, typing, mixed scope, locked pages, undo, project and split PDF OK');
 process.exit(0)
})().catch(e=>{err(e.stack.slice(0,800));process.exit(1)});
