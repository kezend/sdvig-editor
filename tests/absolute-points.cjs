'use strict';
const {assert,run,sel,tap,input,ready,frame,err,bad,submit}=require('./editor-fixture.cjs');
const scene=()=>run('liveScene(current(),buffer)');
const inspect=id=>run('inspectAt11(0,0,'+JSON.stringify(id)+')');
const near=(a,b,tol=.00001)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
const actual=id=>{const s=scene();return s.items.find(q=>q.uid===id).px*s.h};
const printed=q=>q.type==='text'&&q.text?.trim()&&!q.generated&&!q.locked&&!q.pinned&&!q.bookFurniture&&q.role!=='folio';
function checkAll(s,n,before){
 const rows=s.items.filter(printed);
 assert(rows.some(q=>q.role==='head'));assert(rows.some(q=>q.role==='accent'));
 const body=rows.filter(q=>['body','manual'].includes(q.role));
 for(const q of body)near(q.px*s.h,n);
 const protectedRows=v=>v.items.filter(q=>printed(q)&&!['body','manual'].includes(q.role));
 assert.deepStrictEqual(protectedRows(s),protectedRows(before));
 return body
}
(async()=>{
 await ready();
 const before=scene(),item=before.stock.find(q=>q.uid&&q.role==='body'&&!q.locked);
 const id=item.uid,key=run('pinKey')(id),group=s=>s.items.filter(q=>q.uid?.startsWith(key));
 const text=q=>[q.uid,q.text,q.angle,q.font,q.weight,q.tracking];
 assert.equal(run('current().s.edition'),1);
 inspect(id);near(+sel('#ip11_size').value,actual(id),.0051);
 for(const n of [11,17]){
  input('#ip11_size',n);
  const s=scene();near(actual(id),n);
  assert.deepEqual(s.items.map(text),before.items.map(text));
  s.items.forEach((q,i)=>{
   if(q.uid?.startsWith(key))near(q.px*s.h,n);
   else assert.deepEqual(q,before.items[i])
  })
 }
 tap('#ipUndo11');near(actual(id),item.px*before.h);tap('#doneObj');
 input('#uniformPt13',11);checkAll(scene(),11,before);
 input('#uniformPt13',17);const all=checkAll(scene(),17,before);
 assert(all.length>=3);assert.deepEqual(group(scene()).map(text),group(before).map(text));
 inspect(id);near(+sel('#ip11_size').value,17);input('#ip11_size',11);near(actual(id),11);
 tap('#ipLine11');input('#linePt13',18.25);near(actual(id),18.25);
 const other=scene().items.find(q=>q.uid!==id&&q.role==='body'&&!q.uid.startsWith(key));
 if(other)near(actual(other.uid),17);
 tap('#doneObj');
 run('activateObjects(true)');tap('#textAdd');input('#words','Дополнительная строка');
 input('#linePt13',13.5);const extra=run('selection.lockId');near(actual(extra),13.5);
 tap('#doneObj');
 input('#uniformPt13',17);checkAll(scene(),17,before);
 tap('#uniformBody');near(actual(extra),13.5);near(actual(id),18.25);
 run('globalThis.pointFile13=projectData()');
 await run("loadFiles([{name:'Point.sdvig',arrayBuffer:async()=>new Uint8Array(pointFile13).buffer}],false,false,true)");
 await ready();near(actual(extra),13.5);near(actual(id),18.25);
 const accent=scene().items.find(q=>q.role==='accent'&&q.type==='text'&&q.uid);
 inspect(accent.uid);input('#linePt13',17);near(actual(accent.uid),17);tap('#doneObj');
 const out=await run("exportArt([{u:current(),i:index}],'pdf',96,false,()=>{},{lossless:true})");
 const pdf=await run('PDFEngine').open(new Uint8Array(await out.blob.arrayBuffer()));
 const h=(await pdf.size(0)).height,lines=await pdf.lines(0);
 for(const n of [13.5,18.25,17])assert(lines.some(q=>Math.abs(q.sourceSize*h-n)<.01),'PDF misses '+n);
 await pdf.close();
 tap('#typeButton');tap('[data-role="body"]');input('#tp-bodyPt',11);await submit();await frame();
 near(actual(id),11);
 tap('#openRead');input('#readMode','steps');input('#bodyPt',17);await submit();await frame();
 const read=scene(),body=read.items.filter(q=>q.readForm&&q.role==='body');
 assert(body.length);for(const q of body)near(q.px*read.h,17);
 assert.deepEqual(bad,[]);console.log('Absolute paragraph, line, new text, display, entire spread, project and exported PDF verified');
 process.exit(0)
})().catch(e=>{err(e.stack.slice(0,710));process.exit(1)});
