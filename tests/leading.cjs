'use strict';
const {assert,run,sel,tap,input,ready,submit,frame,err,bad}=require('./editor-fixture.cjs');
const scene=()=>run('liveScene(current(),buffer)');
const inspect=id=>run('inspectAt11(0,0,'+JSON.stringify(id)+')');
const near=(a,b,tol=.0001)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
const group=q=>q.uid?.replace(/(@text\.\d+\.)\d+$/,'$1');
const block=(s,id)=>s.items.filter(q=>q.type==='text'&&group(q)===id).sort((a,b)=>a.rowNo-b.rowNo);
const positions=items=>items.map(q=>[q.uid,q.text,q.x,q.baseline,q.px,q.angle,q.color,q.font]);
const body=q=>q.type==='text'&&q.role==='body'&&!q.generated;
const reopen=async()=>{
 run('globalThis.saved17=projectData()');
 await run("loadFiles([{name:'Leading.sdvig',arrayBuffer:async()=>new Uint8Array(saved17).buffer}],false,false,true)");
 await ready()
};
function check(before,after,pct){
 for(const k of ['items','stock']){
  const a=before[k],b=after[k];
  const untouched=v=>positions(v.filter(q=>q.type==='text'&&!body(q)));
  assert.deepEqual(untouched(a),untouched(b));
  const copy=v=>v.filter(body).map(q=>[q.uid,q.text,q.x,q.px,q.frameNo]);
  assert.deepEqual(copy(a),copy(b));
  let gaps=0;
  const last=new Map(),sides=new Set();
  for(const q of b.filter(body)){
   const key=group(q)+'/'+q.frameNo;
   const p=last.get(key);
   if(p){
    near((q.baseline-p.baseline)/p.px,pct/100);
    sides.add(q.x<.5?0:1);gaps++
   }else near(q.baseline,a.find(r=>r.uid===q.uid).baseline);
   last.set(key,q)
  }
  assert(gaps>8);assert.equal(sides.size,2)
 }
}
(async()=>{
 await ready();run('index=1;refresh()');await ready();
 const button='#uniformLeading17',field='#uniformPct17';
 assert.equal(sel('#uniformTool13').nextElementSibling.id,'uniformLeadTool17');
 tap('[data-read="steps"]');await frame();
 const raw=scene(),q=raw.items.find(r=>body(r)&&r.rowNo===1),id=group(q);
 inspect(q.uid);input('#ip11_leading',140);await frame();
 const local=scene();
 const rest=s=>positions(s.items.filter(r=>r.type==='text'&&group(r)!==id));
 assert.deepEqual(rest(raw),rest(local));
 const [p1,p2]=block(local,id);
 near((p2.baseline-p1.baseline)/p1.px,1.4);
 near(p1.baseline,block(raw,id)[0].baseline);
 input(field,'125,5');await frame();check(raw,scene(),125.5);
 assert.equal(+sel('#ip11_leading').value,125.5);
 tap(button);await frame();assert.deepEqual(positions(local.items),positions(scene().items));
 tap('#doneObj');input('#uniformPt13',14);const base=scene();
 let style=run('JSON.stringify(st())');
 input(field,140);await frame();check(base,scene(),140);
 assert.equal(sel(button).getAttribute('aria-pressed'),'true');
 assert.equal(run('JSON.stringify(st())'),style);
 input(field,500);assert.equal(run('pageLead17(current(),0).pct'),140);
 tap('#undo');await ready();assert.deepEqual(positions(base.items),positions(scene().items));
 tap('#redo');await ready();check(base,scene(),140);
 run('chooseSide(1)');input(field,130);check(base,scene(),130);
 run('chooseSide(null)');input(field,140);input('#uniformPt13',17);
 let [first,second]=block(scene(),id);near((second.baseline-first.baseline)*scene().h,23.8);
 input('#uniformPt13',14);await reopen();check(base,scene(),140);
 assert.equal(+sel(field).value,140);
 // The same percentage in the two dialogs must not enable another preset.
 style=run('JSON.stringify(st())');
 run('openFonts()');tap('[data-role="body"]');input('#tp-lead',155);await submit();await frame();
 check(base,scene(),155);assert.equal(run('JSON.stringify(st())'),style);
 tap('#openRead');input('#lead',140);await submit();await frame();check(base,scene(),140);
 run('openSmart()');input('#smlead',145);tap('#smApply');await ready();
 check(base,scene(),145);assert(!run('smartEnabled(current())'));
 input(field,'140%');await frame();check(base,scene(),140);
 const head=scene().stock.find(q=>q.role==='head'&&q.text.length>=3),key=group(head);
 const title='Типографика: общий ритм\nи форма букв';
 const other=s=>positions(s.items.filter(q=>q.type==='text'&&group(q)!==key));

 inspect(head.uid);input('#ipCopy11',title.replace('\n',' '));
 const untouched=other(scene());
 const box=sel('#ipCopy11');
 Object.defineProperty(box,'selectionStart',{value:title.indexOf('\n')});
 tap('#breakTitle17');await frame();
 assert.deepEqual(other(scene()),untouched);
 assert.deepEqual(block(scene(),key).map(q=>q.text),title.split('\n'));
 input('#ip11_leading',135);tap('#doneObj');await reopen();
 assert.deepEqual(block(scene(),key).map(q=>q.text),title.split('\n'));
 inspect(head.uid);assert.equal(sel('#ipCopy11').value,title);
 const before=scene();tap('#splitLetters17');await frame();
 const letters=block(scene(),key);
 assert.equal(letters.map(r=>r.text).join(''),title.replace(/\s/g,''));
 assert.deepEqual(other(before),other(scene()));
 const n=+sel('#o-x').value;input('#o-x',n+2);
 const moved=block(scene(),key);
 assert(moved[0].x>letters[0].x);assert.deepEqual(positions(moved.slice(1)),positions(letters.slice(1)));
 tap('#doneObj');await reopen();inspect(moved[0].uid);tap('#joinLines12');
 assert.equal(sel('#ipCopy11').value,title);
 tap('#splitLines12');assert.equal(run('objects().filter(q=>q.freeLine).length'),2);
 input('#words','Типографика:\nобщий ритм');
 assert.equal(run('objects().filter(q=>q.freeLine).length'),3);
 tap('#joinLines12');assert.equal(sel('#ipCopy11').value,'Типографика:\nобщий ритм\nи форма букв');
 input('#ipCopy11',title);tap('#doneObj');
 const source=scene(),bodyLines=block(source,id).slice(0,2);
 const out=await run("exportArt([{u:current(),i:index}],'pdf',96,false,()=>{},{lossless:true})");
 const pdf=await run('PDFEngine').open(new Uint8Array(await out.blob.arrayBuffer()));
 const h=(await pdf.size(0)).height,rows=await pdf.lines(0);
 for(const t of title.split('\n'))assert(rows.some(q=>q.text.trim()===t));
 const find=q=>rows.find(r=>r.text.trim()===q.text.trim());
 const [a,b]=bodyLines.map(find);
 assert(a&&b);near(a.sourceSize*h,14,.02);
 near(Math.abs(b.sourceBaseline-a.sourceBaseline)*h,19.6,.02);
 await pdf.close();
 run('activateObjects(true)');tap('#textAdd');input('#words','Один\nДва\nТри');
 input('#o-leading',115);const manual=run('selection.lockId');
 const manualRuns=()=>scene().items.filter(q=>q.uid===manual);
 const pair=(rows,pct)=>near((rows[1].baseline-rows[0].baseline)/rows[0].px,pct/100);
 pair(manualRuns(),115);input(field,150);pair(manualRuns(),150);
 tap('#splitLines12');const ids=run('objects().filter(q=>q.lineSet).map(rowUid12)');
 const loose=()=>scene().items.filter(q=>ids.includes(q.uid));
 const fixed=positions(loose());input(field,142);assert.deepEqual(positions(loose()),fixed);
 run('toggleRow12(objects().filter(q=>q.lineSet)[1])');tap('#joinLines12');
 input('#ip11_leading',120);pair(loose(),120);input(field,147);pair(loose(),147);
 tap('#doneObj');
 assert(untouched.length>5);assert.deepEqual(bad,[]);
 console.log('Final baselines, local edits, two-page leading, undo, reload, hard heading breaks, letters and vector PDF verified');
 process.exit(0)
})().catch(e=>{err(e.stack.slice(0,320),e.stack.slice(-240));process.exit(1)});
