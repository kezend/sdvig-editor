'use strict';
const {assert,run,sel,tap,input,ready,frame,err,bad}=require('./editor-fixture.cjs');
const scene=()=>run('liveScene(current(),buffer)');
const inspect=id=>run('inspectAt11(0,0,'+JSON.stringify(id)+')');
const near=(a,b)=>assert(Math.abs(a-b)<1e-5,a+' vs '+b);
const row=(id,s=scene())=>s.items.find(q=>q.uid===id);
const pts=id=>{const s=scene();return row(id,s).px*s.h};
const master=()=>run('publication.typeShelf[0]');
const open=async()=>{
 run('globalThis.file14=projectData()');
 await run("loadFiles([{name:'Styles.sdvig',arrayBuffer:async()=>new Uint8Array(file14).buffer}],false,false,true)");
 await ready()
};
(async()=>{
 await ready();tap('[data-read="steps"]');await frame();
 const base=scene(),source=base.items.find(q=>q.role==='body'&&q.uid),head=base.stock.find(q=>q.role==='head'&&q.rowNo===1&&q.readForm);
 const key=run('pinKey')(head.uid);
 const group=s=>s.items.filter(q=>q.uid?.startsWith(key)&&q.type==='text');
 const other=s=>s.items.filter(q=>q.type==='text'&&!q.uid?.startsWith(key));
 const protectedRows=s=>s.items.filter(q=>q.type==='text'&&!['body','manual'].includes(q.role));
 assert(source&&head);
 input('#uniformPt13',11);
 assert.deepStrictEqual(protectedRows(base),protectedRows(scene()));
 inspect(source.uid);
 input('#ip11_size',16);input('#ip11_leading',120);
 input('#ipFont11','Literata');input('#ipWeight11',600);input('#ip11_tracking',2.5);
 input('#ipColor11','#134685');input('#ipAlign11','center');
 tap('#styleNew14');input('#styleName14',' ');tap('#styleSave14');
 assert(sel('#styleError14').textContent);assert(!master());
 tap('#styleCancel14');assert(sel('#styleForm14').hidden);
 tap('#styleNew14');input('#styleName14','Основной 16');tap('#styleSave14');
 const saved=master(),id=saved.id,btn='[data-text-style="'+id+'"]';
 assert.equal(saved.mode,'para');assert.equal(saved.name,'Основной 16');
 assert.deepEqual([saved.style.font,saved.style.weight,saved.style.pt,saved.style.leading,saved.style.track,saved.style.ink,saved.style.align],['Literata',600,16,120,2.5,'#134685','center']);
 assert.equal(sel(btn).getAttribute('aria-pressed'),'true');
 near(pts(source.uid),16);
 tap('#styleNew14');input('#styleName14','основной 16');tap('#styleSave14');
 assert(sel('#styleError14').textContent);assert.equal(run('publication.typeShelf.length'),1);
 tap('#styleCancel14');tap('#doneObj');
 inspect(head.uid);
 const before=scene(),wording=sel('#ipCopy11').value,width=sel('#ip11_width').value;
 tap(btn);const after=scene();
 assert.equal(sel('#ipCopy11').value,wording);assert.equal(sel('#ip11_width').value,width);
 assert.deepStrictEqual(other(before),other(after));
 assert.deepStrictEqual(group(before).map(q=>q.text),group(after).map(q=>q.text));
 const runs=group(after);assert(runs.length>1);
 for(const [i,q] of runs.entries()){
  near(q.px*after.h,16);
  assert.deepEqual([q.printLeading,q.tracking,q.align,q.font,q.weight,q.color],[120,2.5,'center','Literata',600,'#134685']);
  if(i&&runs[i-1].frameNo===q.frameNo)near((q.baseline-runs[i-1].baseline)*after.h,19.2)
 }
 tap('#doneObj');tap('#undo');await ready();assert.deepEqual(group(scene()),group(before));
 tap('#redo');await ready();assert.deepEqual(group(scene()),runs);
 input('#uniformPt13',17);near(pts(source.uid),17);assert.deepEqual(group(scene()),runs);
 inspect(source.uid);tap(btn);near(pts(source.uid),16);
 input('#ip11_leading',133);assert.equal(row(source.uid).printLeading,133);assert.equal(master().style.leading,120);
 input('#ip11_size',14);near(pts(source.uid),14);near(pts(head.uid),16);
 tap(btn);near(pts(source.uid),16);assert.equal(row(source.uid).printLeading,120);
 tap('#doneObj');await open();assert.equal(master().id,id);
 near(pts(source.uid),16);near(pts(head.uid),16);
 inspect(head.uid);assert.equal(+sel('#ip11_leading').value,120);assert.equal(+sel('#ip11_size').value,16);
 input('#ip11_size',640);await frame();assert(sel('#ipSummary11').classList.contains('ipWarn11'));
 tap('#ipUndo11');assert.equal(sel(btn).getAttribute('aria-pressed'),'false');tap('#doneObj');
 run('index=1;refresh()');await ready();
 const dest=scene().stock.find(q=>q.role==='body'&&q.uid&&!q.generated);
 assert(dest);inspect(dest.uid);tap(btn);near(pts(dest.uid),16);
 assert.equal(run('linkedUsage11(publication.typeShelf[0].id).active.length'),2);
 tap('#doneObj');run('activateObjects(true)');tap('#textAdd');input('#words','Строка один\nСтрока два');
 tap(btn);const extra=run('selection.lockId');near(pts(extra),16);
 const fresh=scene(),parts=fresh.items.filter(q=>q.uid===extra);assert.equal(parts.length,2);
 near((parts[1].baseline-parts[0].baseline)*fresh.h,19.2);
 assert.equal(parts[1].color,'#134685');assert.equal(parts[1].font,'Literata');
 tap('#doneObj');await open();near(pts(extra),16);
 // Apply the style to a paragraph assembled with Shift and Command-G.
 inspect(extra);tap('#splitLines12');await frame();
 const ids=run('objects().filter(q=>q.lineSet).map(rowUid12)');
 assert.equal(ids.length,2);
 run('toggleRow12(objects().filter(q=>q.lineSet)[1])');
 tap('#joinLines12');input('#ip11_size',11);input('#ip11_leading',105);
 tap(btn);
 const joined=scene(),pair=ids.map(id=>row(id,joined));
 for(const q of pair){near(q.px*joined.h,16);assert.equal(q.color,'#134685');assert.equal(q.weight,600)}
 near((pair[1].baseline-pair[0].baseline)*joined.h,19.2);
 tap('#splitLines12');tap('#doneObj');await open();
 for(const id of ids)near(pts(id),16);
 // Editing the master changes the linked PDF paragraphs. The loose lines
 // retain their local values, including the typeface weight.
 await run('openProType('+JSON.stringify({uid:dest.uid,role:'body'})+')');
 assert.equal(sel('#ptShelf').value,'0');
 tap('#ptEditMaster');input('#ptSize',15);input('#ptLeading',125);
 await sel('#ptApply').onclick();assert(sel('#bulkReview11'));tap('#brApply11');await ready();
 near(pts(dest.uid),15);assert.equal(row(dest.uid).printLeading,125);
 for(const id of ids)near(pts(id),16);
 const out=await run("exportArt([{u:current(),i:index}],'pdf',96,false,()=>{},{lossless:true})");
 const pdf=await run('PDFEngine').open(new Uint8Array(await out.blob.arrayBuffer()));
 const h=(await pdf.size(0)).height,lines=await pdf.lines(0);
 for(const n of [15,16])assert(lines.some(q=>Math.abs(q.sourceSize*h-n)<.01));
 await pdf.close();
 run('index=0;refresh()');await ready();near(pts(source.uid),15);
 assert.deepEqual(bad,[]);
 console.log('Text styles, precise leading, source selection, local overrides, page sizes, archive, undo, free text and PDF verified');
 process.exit(0)
})().catch(e=>{err(e.stack.slice(0,830));process.exit(1)});
