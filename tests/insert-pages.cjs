const {assert,run,sel,tap,input,submit,ready,frame,err,bad}=require('./editor-fixture.cjs');
const {createCanvas,loadImage}=require('./runtime.cjs');
const scene=()=>run('liveScene(current(),buffer)');
const label=i=>run('leafLabel('+i+')');
const faces=()=>run('pubIndex().faces.length');
const content=()=>run('JSON.stringify(units.filter(u=>!created18(u)))');
async function pdfOf(format='pdf'){
 const out=await run("exportArt([{u:current(),i:index}],'"+format+"',90,false,()=>{},{lossless:true})");
 return run('PDFEngine').open(new Uint8Array(await out.blob.arrayBuffer()))
}

(async()=>{
 await ready();
 const n=run('units.length'),total=faces();
 // Two adjacent source pages with a saved layout, a manual background, a
 // chapter destination and an explicit tracing-paper reference.
 run("setPageColor(units[1],0,'#4040ff');units[1].s.power=73;units[1].work11={status:1};saved=[{i:1,u:clone(units[1])}];publication.toc=[{key:pubKey(units[1]),title:'Тест',level:1}];units[0].s.back=1");
 const stable=run('JSON.stringify(units.slice(1))');
 tap('#add');tap('#dismiss');
 assert.equal(run('units.length'),n);
 tap('#add');assert(sel('#pdf18'));input('#color18','#ffeedd');
 assert.equal(sel('#strip18 .inserted18 span').textContent,'03');
 await submit();await ready();
 assert.deepEqual(run('[index,objectMode,created18(current()),current().spread]'),[1,true,true,false]);
 assert.equal(faces(),total+1);assert.equal(label(2),'04–05');
 assert.equal(run('JSON.stringify(units.slice(2))'),stable);
 assert.deepEqual(run('[units[0].s.back,saved[0].i,pubContents()[0].idx]'),[2,2,4]);
 assert.equal(run('pageColor(current())'),'#ffeedd');
 assert.equal(run('buffer.input.lines.length'),0);
 assert.deepEqual(run('dimensions(current())'),run('({w:dimensions(units[0]).w/2,h:dimensions(units[0]).h})'));
 tap('#undo');await ready();
 assert.equal(faces(),total);assert.equal(run('index'),0);
 assert.deepEqual(run('[units[0].s.back,saved[0].i,pubContents()[0].idx]'),[1,1,3]);
 tap('#redo');await ready();
 assert.equal(faces(),total+1);
 tap('#elements');tap('#textAdd');input('#words','Вставка');await frame();tap('#doneObj');
 assert(scene().items.some(q=>q.manual&&q.text==='Вставка'));
 const origin=run('originKey(current())');
 run("changeView('grid')");
 assert.equal(sel('[data-leaf="3"]').textContent.trim(),'04–05');
 input('#pickRanges','3');sel('#rangeForm').onsubmit({preventDefault(){}});
 assert.deepEqual(run('[index,units[1].picked,units[2].picked,pickedFaces18()]'),[1,true,false,1]);
 input('#pickRanges','5');sel('#rangeForm').onsubmit({preventDefault(){}});
 assert.deepEqual(run('[units[1].picked,units[2].picked,pickedFaces18(),rangesOfPicked()]'),[false,true,2,'4–5']);
 tap('#pickNone');tap('[data-x="1"]');await ready();
 assert.equal(run('originKey(current())'),origin);
 const pdf=await pdfOf();
 assert.equal(pdf.count,1);assert.equal((await pdf.size(0)).width,run('dimensions(current()).w'));
 assert.deepEqual((await pdf.lines(0)).map(q=>q.text.trim()),['Вставка']);await pdf.close();

 // A full spread is one canvas, with two sides. It must also keep the
 // original chapter and pages intact when placed *before* the first page.
 tap('#pubOpen');tap('#pubCreate18');tap('[data-insert18=pair]');
 input('#where18','before');input('#anchor18',0);input('#count18',2);input('#color18','#dedede');
 assert.equal(sel('#strip18 .inserted18 span').textContent,'01–04');
 await submit();await ready();
 assert.equal(run('units.length'),n+3);assert.equal(faces(),total+5);
 assert.equal(label(0),'01–02');assert.equal(label(1),'03–04');
 assert.equal(run('new Set(pubIndex().faces.map(f=>f.key)).size'),total+5);
 assert.equal(run('originKey(units[3])'),origin);
 assert.deepEqual(run('[units[2].s.back,saved[0].i,pubContents()[0].idx]'),[4,4,8]);
 assert.equal(run('pageColor(current(),1)'),'#dedede');
 assert.equal(run('JSON.stringify(units.slice(4),(k,v)=>k==="picked"&&!v?undefined:v)'),stable);
 tap('#textAdd');input('#words','Макет');input('#o-x',12);await frame();
 globalThis.decode18=loadImage;run('assetFromBytes=async bytes=>decode18(Buffer.from(bytes))');
 const img=createCanvas(60,77);img.getContext('2d').fillRect(0,0,60,77);
 tap('#imgAdd');await sel('#photoFile').onchange({target:{files:[{arrayBuffer:()=>img.toBuffer('image/png')}]}});
 input('#o-x',54);await frame();tap('#doneObj');
 assert(scene().items.some(q=>q.manual&&q.type==='image'));
 assert(scene().items.some(q=>q.manual&&q.text==='Макет'));
 const two=await pdfOf('split');assert.equal(two.count,2);
 assert((await two.lines(0)).some(q=>q.text.trim()==='Макет'));await two.close();
 const keys=run('units.map(originKey)');
 run('globalThis.archive18=projectData()');
 await run("loadFiles([{name:'Canvas.sdvig',arrayBuffer:async()=>new Uint8Array(archive18).buffer}],false,false,true)");
 await ready();assert.deepEqual(run('units.map(originKey)'),keys);
 assert(scene().items.some(q=>q.manual&&q.type==='image'));
 assert(scene().items.some(q=>q.manual&&q.text==='Макет'));
 assert.equal(run('pageColor(current(),1)'),'#dedede');assert.equal(run('pubContents()[0].idx'),8);
 await run('go(3)');await ready();assert(scene().items.some(q=>q.manual&&q.text==='Вставка'));
 assert.equal(run('pageColor(current())'),'#ffeedd');
 const original=content();
 tap('#pubOpen');tap('[data-pub=order]');tap('[data-order="0"] [data-forget]');tap('#pubApplyOrder');await ready();
 assert.equal(faces(),total+3);assert.equal(run('pubContents()[0].idx'),6);assert.equal(run('created18(current())'),true);
 tap('#undo');await ready();assert.equal(content(),original);assert.equal(faces(),total+5);

 // A true pair made from two separate PDF pages must remain joined and
 // editable after insertion. Use the gallery entry point and a locked pair.
 run("units=units.slice(4,8).map(v=>makeUnit(v.part));units=[units[0],joinUnits(units[1],units[2]),units[3]];units[1].locked=true;index=1;publication=readPublication();saved=[];changeView('grid')");
 const locked=run('JSON.stringify(units[1])');
 tap('#createPage18');input('#where18','before');await submit();await ready();
 assert.equal(run('JSON.stringify(units[2])'),locked);assert.equal(label(2),'03–04');
 tap('#add');input('#anchor18',3);await submit();await ready();
 assert.equal(run('index'),4);assert.equal(faces(),6);assert.equal(label(4),'06');
 assert.deepEqual(bad,[]);
 console.log('Single pages, facing pairs, PDF sources, text, photos, background, undo, chapter links, locks, print and project roundtrip passed.');
 process.exit(0)
})().catch(e=>{err(e.stack.slice(0,900));process.exit(1)});
