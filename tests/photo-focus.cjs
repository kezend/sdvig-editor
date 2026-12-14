const {assert,run,sel,tap,input,ready,submit,frame,err,bad}=require('./editor-fixture.cjs');
const {createCanvas,loadImage}=require('./runtime.cjs');
const scene=()=>run('liveScene(current(),buffer)');
const proof=()=>run("renderLiveScene(liveScene(current(),buffer),680).toBuffer('image/png')");
const important=items=>items.filter(q=>q.type==='text'&&q.role!=='accent');
const compact=text=>text.normalize('NFKC').replace(/[\s\u00ad\u200b\u2060\ufeff]/gu,'');
const copy=items=>compact(important(items).map(q=>q.text).join('')).split('').sort().join('');
const photos=items=>items.filter(q=>q.type==='image'&&!q.background);
const hero=s=>s.items.find(q=>q.photoHero19);
const rows=s=>s.items.filter(q=>q.photoRow19);
const overlap=(a,b)=>a.x+a.w>b.x+.00001&&b.x+b.w>a.x+.00001&&a.y+a.h>b.y+.00001&&b.y+b.h>a.y+.00001;
function check(s){
 assert(hero(s),'expected a photo');
 const {w,h}=s;
 const boxes=s.items.filter(q=>q.photoRow19||q.photoHero19!=null||q.bookFurniture||q.role==='folio')
  .map(q=>run('liveCropBox')(q,w/h));
 for(const [i,b] of boxes.entries()){
  assert(b.x>=-1e-6&&b.y>=-1e-6&&b.x+b.w<=1.000001&&b.y+b.h<=1.000001,'untrimmed '+JSON.stringify(b));
  assert(!boxes.slice(i+1).some(a=>overlap(a,b)),'overlap '+JSON.stringify(b))
 }
 for(const p of photos(s.items)){
  const ratio=(p.bitmap.naturalWidth||p.bitmap.width)/(p.bitmap.naturalHeight||p.bitmap.height);
  assert(Math.abs(p.w*w/(p.h*h)-ratio)<.00001)
 }
 assert.equal(rows(s).length,s.photoReport19.lines);
 const issues=run('pressInspect')(s,{width:w,height:h});
 assert(!issues.some(q=>['trim','overprint','clip'].includes(q.code)),JSON.stringify(issues))
}
async function exportPDF(format){
 const out=await run("exportArt([{u:current(),i:index}],'"+format+"',96,false,()=>{},{lossless:true})");
 return run('PDFEngine').open(new Uint8Array(await out.blob.arrayBuffer()))
}
(async()=>{
 await ready();
 const old=scene(),before=proof(),preset=run('JSON.stringify(current().s)');
 tap('#photoFocus');await frame();
 const a=scene();check(a);
 assert.equal(sel('#photoFocus').getAttribute('aria-pressed'),'true');
 assert.equal(copy(old.items),copy(a.items));
 assert.equal(photos(a.items).length,photos(old.items).length);
 assert(hero(a).clip[2]>.46&&hero(a).clip[3]>.89);
 assert(rows(a).every(q=>q.x>.5));
 assert.equal(run('JSON.stringify(current().s)'),preset);
 assert(!run('units[1].photoFocus'));
 const pick=Array.from(sel('#photoList19').children).find(b=>b.dataset.key!==a.photoReport19.key);
 const chosen=pick.dataset.key;pick.click();await frame();
 assert.equal(scene().photoReport19.key,chosen);
 tap('#photoLast19');await frame();
 const b=scene();check(b);assert(rows(b).every(q=>q.x+q.w<.5));
 input('#photoPosition19',5);await frame();const pan=hero(scene());
 assert(pan.x!==hero(b).x||pan.y!==hero(b).y);
 tap('#photoWhole19');await frame();
 const c=scene();check(c);assert(hero(c).x>.5&&hero(c).x+hero(c).w<1);
 assert(sel('#photoPan19').hidden);
 const pdf=await exportPDF('split');
 assert.equal(pdf.count,2);
 const left=compact((await pdf.lines(0)).map(q=>q.text).join(''));
 const right=compact((await pdf.lines(1)).map(q=>q.text).join(''));
 assert(left.includes(compact(rows(c).at(-1).text))&&left.length>300&&right.length<20);
 await pdf.close();
 tap('#photoFocus');await frame();assert(before.equals(proof()));
 tap('#undo');await ready();assert.equal(scene().photoReport19.key,chosen);
 tap('#redo');await ready();assert(before.equals(proof()));
 tap('#elements');
 run("selection=elementOf(targets.find(o=>o.type==='image'));renderProps()");
 const key=run('selection.liveId');tap('#focusObject19');await frame();
 assert(!run('objectMode'));assert.equal(scene().photoReport19.key,key);
 // All sample preset families must retain their source images and text.
 for(let i=1;i<8;i++){
  await run('go('+i+')');await ready();
  const normal=scene();
  tap('#photoFocus');await frame();const focus=scene();check(focus);
  assert.equal(copy(focus.items),copy(normal.items));
  assert.equal(photos(focus.items).length,photos(normal.items).length);
  assert(!run('collateInspect(current(),buffer,liveScene(current(),buffer)).issues').length)
 }
 // A very long pasted story needs a short continuation under the picture.
 // The first and last rows must still follow physical page order.
 const text='Сдвиг — это и её работа. Один шаблон, много состояний. '.repeat(310)+'Конец.';
 globalThis.pasted19=text;
 run("current().story=[pasted19,''];applyPageLead17(current(),null,140)");
 for(const end of [false,true]){
  run('current().photoFocus.end='+end);
  const long=scene();check(long);
  assert(long.photoReport19.continued);
  const copyRows=rows(long);
  assert.equal(compact(copyRows.map(q=>q.text).join('')),compact(text));
  assert(copyRows.every(q=>Math.abs(q.printLeading-140)<1e-6));
  assert(copyRows[0].x<.5&&copyRows.at(-1).x>.5)
 }
 run("delete current().story;applyPageLead17(current(),null,null)");
 // A single inserted page has neither a source image nor a PDF text layer.
 tap('#add');await submit();await ready();
 tap('#textAdd');input('#words','Проверка строки — я и её текст.\nВторая строка');await frame();tap('#doneObj');
 tap('#photoFocus');await frame();
 assert(sel('#photoStatus19').textContent.includes('Добавь'));
 globalThis.decode19=loadImage;run('assetFromBytes=async bytes=>decode19(Buffer.from(bytes))');
 const img=createCanvas(120,70);img.getContext('2d').fillRect(0,0,120,70);
 tap('#photoAdd19');await sel('#photoFile').onchange({target:{files:[{arrayBuffer:()=>img.toBuffer('image/png')}]}});
 await frame();const single=scene();check(single);
 assert(!run('current().spread'));assert(hero(single).clip[2]>.93);
 assert(rows(single).every(q=>q.y>hero(single).clip[1]+hero(single).clip[3]));
 tap('#photoLast19');await frame();const bottom=scene();check(bottom);
 assert(rows(bottom).every(q=>q.y+q.h<hero(bottom).clip[1]));
 assert.equal(copy(single.items),copy(bottom.items));
 const archive=run('JSON.stringify(current().photoFocus)');
 run('globalThis.f19=projectData()');
 await run("loadFiles([{name:'Report.sdvig',arrayBuffer:async()=>new Uint8Array(f19).buffer}],false,false,true)");
 await ready();check(scene());assert.equal(run('JSON.stringify(current().photoFocus)'),archive);
 const page=await exportPDF('pdf');
 assert.equal(page.count,1);
 const words=compact((await page.lines(0)).map(q=>q.text).join(''));
 assert(words.includes('Втораястрока'));await page.close();
 run("current().objects[0].text='И я вижу её — это проверка текста и переносов. '.repeat(130)+' https://example.org/'+ 'xyz'.repeat(66) + ' Конец.'");
 const dense=scene();check(dense);
 assert(dense.photoReport19.scale<1);
 assert.equal(compact(rows(dense).map(q=>q.text).join('')),compact(run('current().objects[0].text')));
 assert(!bad.length,bad.join('\n'));console.log('Photo focus · geometry, complete copy, crop, undo, project, print and split PDF OK');process.exit(0)
})().catch(e=>{err(e.stack?.slice(0,980));process.exit(1)});
