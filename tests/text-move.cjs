'use strict';
const {assert,run,tap,input,sel,frame,ready,err,bad}=require('./editor-fixture.cjs');
const scene=()=>run('liveScene(current(),buffer)');
const get=(s,id)=>s.items.find(q=>q.uid===id);
const close=(a,b)=>assert(Math.abs(a-b)<.00001,a+' vs '+b);
const key=id=>run('pinKey')(id);
const inspect=id=>run('inspectAt11(0,0,'+JSON.stringify(id)+')');
const match=q=>q.type==='text'&&q.readForm&&q.rowNo===1&&q.x>.5&&q.uid&&q.w>.02;
const left='[data-nudge15="left"]';
function drag(id,x,y,shiftKey=false){
 run('mountLive(liveScene(current(),buffer))');
 const holder=sel('#holder'),target=sel('#liveSheet text[data-unit="'+id+'"]');
 assert(target);
 const start={target,button:0,pointerId:7,clientX:750,clientY:367,metaKey:true,shiftKey,preventDefault(){}};
 const end={...start,clientX:start.clientX+x,clientY:start.clientY+y};
 holder.onpointerdown(start);holder.onpointermove(end);
 const moving=get(scene(),id);holder.onpointerup(end);
 return moving
}
function moved(a,b,dx,dy,s){
 close((b.x-a.x)*s.w*25.4/72,dx);close((b.y-a.y)*s.h*25.4/72,dy);
 if(a.type==='text')close((b.baseline-a.baseline)*s.h*25.4/72,dy);
 for(const k of ['text','w','h','px','font','tracking','weight','angle','color','opacity'])assert.deepStrictEqual(a[k],b[k],String(k))
}
const save=async()=>{
 run('globalThis.bookFile15=projectData()');
 await run("loadFiles([{name:'Shift.sdvig',arrayBuffer:async()=>new Uint8Array(bookFile15).buffer}],false,false,true)");
 await ready()
};
(async()=>{
 await ready();tap('[data-read="steps"]');input('#uniformPt13',14);await frame();
 const s=scene(),id=s.items.find(match).uid,k=key(id);
 const runs=v=>v.items.filter(q=>q.type==='text'&&key(q.uid)===k);
 const orig=runs(s);assert(orig.length>1);
 const level=run('JSON.stringify(st())');
 const dx=-46/run('sheetGeometry11().w')*s.w*25.4/72,before=run('historyBack.length');
 const mid=drag(id,-46,6,true);
 assert(run('selection.para11'));close(mid.x,get(scene(),id).x);close(mid.y,get(scene(),id).y);
 assert.equal(run('historyBack.length'),before+1);
 const p=scene();
 for(const [i,q] of runs(p).entries())moved(orig[i],q,dx,0,p);
 assert.deepEqual(s.items.filter(q=>q.type==='text'&&key(q.uid)!==k),p.items.filter(q=>q.type==='text'&&key(q.uid)!==k));
 assert.equal(run('JSON.stringify(st())'),level);assert(!run('current().textEdits'));
 tap('#moveReset15');assert.deepEqual(runs(scene()),orig);
 input('#moveX15','−12,5');input('#moveY15',2.25);
 const next=scene();for(const [i,q] of runs(next).entries())moved(orig[i],q,-12.5,2.25,next);
 const papers=a=>a.items.filter(q=>q.readPaper&&q.bandRows?.includes(id));
 assert(papers(s).length);moved(papers(s)[0],papers(next)[0],-12.5,2.25,s);
 tap('[data-band-mode="word"]');const plates=v=>v.items.filter(q=>q.bandFor===id);
 const bands=plates(scene());assert(bands.length);tap(left);
 const aligned=scene();for(const [i,b] of plates(aligned).entries())moved(bands[i],b,-1,0,s);
 run("objectKey({key:'ArrowRight',shiftKey:true})");
 close(get(scene(),id).x,get(aligned,id).x+10/run('sheetGeometry11().w'));
 tap('#moveReset15');tap('#resetBand12');tap('[data-move15="right"]');
 input('#moveCopy15','read');input('#moveX15',-18);
 const half=scene();
 for(const [i,q] of s.items.entries()){
  const r=half.items[i];
  if(q.type==='text')moved(q,r,q.readForm&&q.x>.5?-18:0,0,s);
  if(q.type==='image')assert.deepEqual([q.x,q.y,q.w,q.h],[r.x,r.y,r.w,r.h])
 }
 tap('[data-move15="both"]');input('#moveCopy15','all');
 const prev=scene();drag(id,-23,0);const whole=scene();
 let n=0;
 for(const [i,q] of prev.items.entries()){
  if(q.type!=='text')continue;
  const move=run('movable15')(run('current()'),q);
  if(move)n++;
  moved(q,whole.items[i],move?dx*.5:0,0,prev)
 }
 assert(n>20);
 tap('[data-move15="para"]');assert.equal(sel('#ipCopy11')?.tagName,'TEXTAREA');
 tap('#doneObj');tap('#undo');await ready();assert.deepEqual(runs(scene()),runs(half));
 tap('#redo');await ready();assert.deepEqual(runs(scene()),runs(whole));
 await save();assert.deepEqual(runs(scene()),runs(whole));
 tap('#moveAll15');assert.equal(run('selection.scope15'),'both');tap('#moveReset15');
 tap('[data-move15="right"]');input('#moveCopy15','read');tap('#moveReset15');tap('#doneObj');
 assert.deepStrictEqual(runs(scene()),orig);
 // A newly inserted multiline block is translated exactly once, and the
 // remaining paragraphs keep their positions relative to one another.
 run('activateObjects(true)');tap('#textAdd');input('#words','Строка один\nСтрока два');
 input('#linePt13',14);const extra=run('selection.lockId');
 tap('#doneObj');await frame();const added=scene();
 tap('#moveAll15');input('#moveX15','-6.5');const shifted=scene();
 moved(get(added,extra),get(shifted,extra),-6.5,0,s);moved(get(added,id),get(shifted,id),-6.5,0,s);
 tap('#doneObj');await save();moved(get(added,extra),get(scene(),extra),-6.5,0,s);
 inspect(extra);tap('#splitLines12');run('toggleRow12(objects().filter(q=>q.lineSet)[1])');tap('#joinLines12');
 const ids=run('selection.rows12.map(rowUid12)');tap('#doneObj');const joined=scene();
 tap('#moveAll15');tap(left);
 const shiftedPair=scene();for(const row of ids)moved(get(joined,row),get(shiftedPair,row),-1,0,s);
 tap('#doneObj');await frame();
 inspect(id);
 const allKey=new (require('linkedom').Event)('keydown',{bubbles:true,cancelable:true});
 Object.assign(allKey,{code:'KeyA',key:'ф',metaKey:true});
 sel('#holder').dispatchEvent(allKey);assert(allKey.defaultPrevented);
 assert.equal(run('selection.scope15'),'both');
 tap('#doneObj');
 assert.deepEqual(bad,[]);console.log('Dragging, millimetres, scopes, text plates, Shift, undo, free lines and portable project OK');
 process.exit(0)
})().catch(e=>{err(e.stack.slice(0,800));process.exit(1)})
