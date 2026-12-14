const {assert,run,sel,tap,input,ready,submit,frame,err,bad}=require('./editor-fixture.cjs');
const {createCanvas,loadImage}=require('./runtime.cjs');
const scene=()=>run('liveScene(current(),buffer)');
const proof=()=>run("renderLiveScene(liveScene(current(),buffer),680).toBuffer('image/png')");
const compact=text=>text.normalize('NFKC').replace(/[\s\u00ad\u200b\u2060\ufeff]/gu,'');
const photos=items=>items.filter(q=>q.type==='image'&&!q.background);
const hero=(s,j)=>s.items.find(q=>q.photoHero19&&(j==null||q.side===j));
const rows=(s,j)=>s.items.filter(q=>q.photoRow19&&(j==null||q.side===j));
const overlap=(a,b)=>a.x+a.w>b.x+.00001&&b.x+b.w>a.x+.00001&&a.y+a.h>b.y+.00001&&b.y+b.h>a.y+.00001;
const pixels=(s,j)=>{
 const c=run('renderLiveScene')(s,840),w=c.width/2;
 return Buffer.from(c.getContext('2d').getImageData(w*j+1,0,w-2,c.height).data)
};
// The visible half of a wide PDF can differ from the original x coordinate.
// Check content per source paragraph and photo identity, not just totals.
function contents(s,j){
 const out={};
 for(const q of s.items){
  if(q.background||q.role==='accent'||!['text','image'].includes(q.type)||q.opacity===0)continue;
  const b=run('liveCropBox')(q,s.w/s.h);
  if(j!=null&&+(b.x+b.w*.5>=.5)!==j)continue;
  const id=run('pinKey')(q.uid);
  out[id]=(out[id]||'')+(q.type==='text'?compact(q.text):'image')
 }
 return out
}
function check(s){
 const {w,h}=s;
 assert(hero(s),'expected a photo');
 const boxes=s.items.filter(q=>q.photoRow19||q.photoHero19!=null||q.bookFurniture||q.role==='folio')
  .map(q=>({...(q.photoRow19?q:run('liveCropBox')(q,w/h)),item:q}));
 for(const [i,b] of boxes.entries()){
  const q=b.item;
  assert(b.x>=-1e-6&&b.y>=-1e-6&&b.x+b.w<=1.000001&&b.y+b.h<=1.000001,'untrimmed '+q.uid);
  if(q.photoRow19||q.photoHero19!=null){
   const cut=s.photoReport19.pages.length>1?.5:1;
   assert(b.x>=(q.side?cut:0)-1e-6&&b.x+b.w<=(q.side?1:cut)+1e-6,'wrong page '+q.uid)
  }
  for(const a of boxes.slice(i+1)){
   if(!overlap(a,b))continue;
   const picture=q.photoHero19?q:a.item.photoHero19?a.item:null;
   assert(picture&&(a.item.photoRow19||q.photoRow19)&&!run('photoState19().pages')[picture.side]?.contain,
    'unexpected overlap '+q.uid+' '+a.item.uid)
  }
 }
 for(const p of photos(s.items).filter(q=>q.photoHero19!=null)){
  const ratio=(p.bitmap.naturalWidth||p.bitmap.width)/(p.bitmap.naturalHeight||p.bitmap.height);
  assert(Math.abs(p.w*w/(p.h*h)-ratio)<.00001)
 }
 for(const [j,p] of s.photoReport19.pages.entries())if(p.key)assert.equal(rows(s,j).length,p.lines);
 const issues=run('pressInspect')(s,{width:w,height:h});
 assert(!issues.some(q=>['trim','overprint','clip'].includes(q.code)&&rows(s).some(r=>r.uid===q.uid)),JSON.stringify(issues))
}
async function exportPDF(format){
 const out=await run("exportArt([{u:current(),i:index}],'"+format+"',96,false,()=>{},{lossless:true})");
 return run('PDFEngine').open(new Uint8Array(await out.blob.arrayBuffer()))
}
function checkMontage(){
 const detect=run('photoSeam19'),layout=run('photoMontagePlan19');
 const place=run('photoMontageHero19'),paint=run('photoPaint19');
 const flat=createCanvas(900,300),source=createCanvas(900,300),ctx=source.getContext('2d');
 ctx.fillStyle='#280408';ctx.fillRect(0,0,450,300);
 ctx.fillStyle='#040822';ctx.fillRect(450,0,450,300);
 ctx.fillStyle='#ffffff';ctx.fillRect(444,0,12,300);
 const pic={source,side:0,q:{type:'image',uid:'plate'},ratio:3};
 assert.equal(detect({...pic,source:flat}),0);
 assert(Math.abs(detect(pic)-.5)<.004);
 assert.equal(detect({...pic,ratio:1.2}),0);
 const strip=createCanvas(80,400),ink=strip.getContext('2d');
 for(const y of [16,154,288])ink.fillRect(12,y,56,94);
 ink.fillRect(0,139,80,2);
 const ends=run('photoSpecimen19')(strip);
 assert.equal(ends.length,3);
 assert(ends[0]>.275&&ends[0]<.3475&&ends[1]>.62&&ends[1]<.72&&ends[2]===1);
 const cuts=run('photoEdgesFor19')(1,1,0,ends);
 assert(!cuts.vertical&&cuts.steps.length===3);
 const page={x:10,y:12,w:566,h:760,side:0},scene={w:1172,h:804};
 for(const end of [false,true])for(const power of [0,100,200])for(let form=0;form<6;form++){
  const opt={montage:true,end,pan:end?100:0};
  const plan=layout(page,[],pic,[],opt,form,power);
  const main=place(pic,plan,scene,opt),parts=paint([main]);
  assert.equal(!!plan.seam,power>0&&form!==2&&form!==5);
  assert.equal(parts.length>1,power>0);
  assert.strictEqual(paint(parts),parts);
  let area=0;
  const src=[],dst=[];
  for(const p of parts){
   assert.strictEqual(p.bitmap,source);
   const [x,y,w,h]=p.clip;
   assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=.5&&y+h<=1);
   const box={x:(x-p.x)/p.w,y:(y-p.y)/p.h,w:w/p.w,h:h/p.h};
   assert(box.x>=-1e-6&&box.y>=-1e-6&&box.x+box.w<=1.000001&&box.y+box.h<=1.000001);
   assert(!src.some(other=>overlap(box,other))&&!dst.some(other=>overlap({x,y,w,h},other)));
   src.push(box);dst.push({x,y,w,h});area+=box.w*box.h
  }
  if(plan.seam)assert(Math.abs(1-area)<1e-6,'both frames must remain complete')
 }
}
(async()=>{
 await ready();
 checkMontage();
 assert(!run('photoSettings19({pages:[{pan:50},null]}).pages[0].montage'));
 const old=scene(),before=proof(),preset=run('JSON.stringify(current().s)');
 tap('#photoFocus');await frame();
 const a=scene();check(a);
 assert.equal(sel('#photoFocus').getAttribute('aria-pressed'),'true');
 assert.equal(sel('#photoMontage19').getAttribute('aria-pressed'),'true');
 assert(hero(a,0).photoCuts19.length>1);
 tap('#photoFill19');await frame();
 assert(!hero(scene(),0).photoCuts19);
 assert(pixels(a,1).equals(pixels(scene(),1)));
 tap('#photoMontage19');await frame();
 assert(pixels(a,0).equals(pixels(scene(),0)));
 for(const j of [0,1]){
  assert.deepStrictEqual(contents(a,j),contents(old,j));
  assert(hero(a,j).clip[2]>.29&&hero(a,j).clip[3]>.65)
 }
 assert.equal(a.items.filter(q=>q.role==='accent').length,old.items.filter(q=>q.role==='accent').length);
 assert.equal(a.items.filter(q=>q.type==='line').length,old.items.filter(q=>q.type==='line').length);
 assert(!run('units[1].photoFocus'));
 const originalRight=pixels(a,1);
 const pick=Array.from(sel('#photoList19').children).find(b=>b.dataset.key!==hero(a,0).uid);
 const chosen=pick.dataset.key;pick.click();await frame();
 assert.equal(hero(scene(),0).uid,chosen);
 assert(originalRight.equals(pixels(scene(),1)));
 input('#photoPosition19',5);await frame();
 assert.equal(run('current().photoFocus.pages[0].pan'),5);
 tap('#photoRight19');await frame();
 const originalLeft=pixels(scene(),0),geometry=new Set();
 for(let i=0;i<6;i++){
  tap('[data-form19="'+i+'"]');await frame();
  const b=scene();check(b);
  assert.equal(b.photoReport19.pages[1].form,i);
  geometry.add(JSON.stringify([hero(b,1).clip,rows(b,1).map(q=>[q.x,q.y,q.w])]));
  assert(originalLeft.equals(pixels(b,0)));assert.deepStrictEqual(contents(old,1),contents(b,1))
 }
 assert.equal(geometry.size,6);
 tap('#photoWhole19');await frame();
 const c=scene();check(c);
 assert(sel('#photoPan19').hidden);
 assert(originalLeft.equals(pixels(c,0)));
 tap('#photoFlip19');await frame();check(scene());
 const cycle=c.photoReport19.pages.map(p=>new Set([p.form]));
 for(let i=0;i<5;i++){
  const prev=scene().photoReport19.pages.map(p=>p.form);
  tap('#shuffleLayout');await frame();const b=scene();check(b);
  assert(b.photoReport19.pages.every((p,j)=>p.form!==prev[j]));
  b.photoReport19.pages.forEach((p,j)=>cycle[j].add(p.form));
  assert.equal(hero(b,0).uid,chosen);
  assert.equal(run('JSON.stringify(current().s)'),preset)
 }
 assert(cycle.every(set=>set.size===6));
 tap('#restoreLayout');await frame();
 run('shuffleLayouts([{u:current(),i:index}])');await frame();
 assert.equal(run('JSON.stringify(current().s)'),preset);
 run('restoreLayouts([{u:current(),i:index}])');await frame();
 assert.equal(run('current().photoFocus.pages[0].form'),null);
 assert.equal(hero(scene(),0).uid,chosen);
 tap('#photoFocus');await frame();assert(before.equals(proof()));
 tap('#undo');await ready();assert.equal(hero(scene(),0).uid,chosen);
 tap('#redo');await ready();assert(before.equals(proof()));
 tap('#elements');
 run("selection=elementOf(targets.find(o=>o.type==='image'));renderProps()");
 const key=run('selection.liveId');tap('#focusObject19');await frame();
 assert(!run('objectMode'));assert.equal(hero(scene()).uid,key);
 assert.equal(scene().items.filter(q=>q.photoHero19).length,1);
 tap('#photoFocus');await frame();
 // No imported spread may lose text, borrow images or repaint its neighbour.
 for(let i=0;i<8;i++){
  if(i){await run('go('+i+')');await ready()}
  const normal=scene();
  for(const j of [0,1]){
   tap('[data-side="'+j+'"]');tap('#photoFocus');await frame();
   const local=scene();
   assert(pixels(normal,1-j).equals(pixels(local,1-j)),'facing page '+i+'/'+j);
   assert.deepStrictEqual(contents(normal,j),contents(local,j));
   if(!local.photoReport19.pages[j].count){
    assert(!hero(local));assert(pixels(normal,j).equals(pixels(local,j)))
   }
   tap('#photoFocus');await frame()
  }
  tap('[data-side="both"]');tap('#photoFocus');await frame();const focus=scene();check(focus);
  for(const j of [0,1])assert.deepStrictEqual(contents(focus,j),contents(normal,j));
  assert.deepStrictEqual(run('collateInspect(current(),buffer,liveScene(current(),buffer)).issues').map(q=>q.code),[])
 }
 // A long pasted story remains on one page. Even when the opposite page
 // has space available it must never accept a continuation.
 await run('go(0)');await ready();
 const text='Сдвиг — это и её работа. Один шаблон, много состояний. '.repeat(310)+'Конец.';
 globalThis.pasted19=text;
 run("current().story=[pasted19,'Только правая.'];applyPageLead17(current(),null,140)");
 for(const end of [false,true]){
  run('current().photoFocus.pages[0].end='+end);
  const long=scene();check(long);
  assert.equal(compact(rows(long,0).map(q=>q.text).join('')),compact(text));
  assert.equal(compact(rows(long,1).map(q=>q.text).join('')),compact('Только правая.'));
  assert(rows(long).every(q=>Math.abs(q.printLeading-140)<1e-6))
 }
 run("current().story=['Сюжет АЛЬФА слева.','Сюжет ОМЕГА справа.']");
 const pdf=await exportPDF('split');
 assert.equal(pdf.count,2);
 const left=compact((await pdf.lines(0)).map(q=>q.text).join(''));
 const right=compact((await pdf.lines(1)).map(q=>q.text).join(''));
 assert(left.includes('АЛЬФА')&&!right.includes('АЛЬФА')&&right.includes('ОМЕГА')&&!left.includes('ОМЕГА'));
 await pdf.close();
 run("delete current().story;applyPageLead17(current(),null,null);current().s.noPaperBands=true");
 assert(!scene().items.some(q=>q.paperBand&&!q.manual));
 run("current().s.noPaperBands=false;current().photoFocus={key:'"+chosen+"',end:true,pan:22,contain:true}");
 assert.equal(hero(scene()).side,0);
 assert.equal(hero(scene()).uid,chosen);
 // Inserted pages, custom assets, flip and a full project round trip.
 tap('#add');await submit();await ready();
 tap('#textAdd');input('#words','Проверка строки — я и её текст.\nВторая строка');await frame();tap('#doneObj');
 tap('#photoFocus');await frame();
 assert(sel('#photoStatus19').textContent.includes('Добавь'));
 globalThis.decode19=loadImage;run('assetFromBytes=async bytes=>decode19(Buffer.from(bytes))');
 const img=createCanvas(120,70);img.getContext('2d').fillRect(0,0,120,70);
 tap('#photoAdd19');await sel('#photoFile').onchange({target:{files:[{arrayBuffer:()=>img.toBuffer('image/png')}]}});
 await frame();tap('#photoWhole19');await frame();
 const single=scene();check(single);
 assert(!run('current().spread'));assert(hero(single).clip[2]>.93);
 assert(rows(single).every(q=>q.y>hero(single).clip[1]+hero(single).clip[3]));
 tap('#photoFlip19');await frame();const bottom=scene();check(bottom);
 assert(rows(bottom).every(q=>q.y+q.h<hero(bottom).clip[1]));
 assert.deepEqual(contents(single),contents(bottom));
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
 assert(dense.photoReport19.pages[0].scale<1);
 assert.equal(compact(rows(dense).map(q=>q.text).join('')),compact(run('current().objects[0].text')));
 assert(!bad.length,bad.join('\n'));console.log('Photo focus · page identity, native graphics, six compositions, crop, undo, project, print and split PDF OK');process.exit(0)
})().catch(e=>{err(e.stack?.slice(0,1700)+' '+e.stack?.slice(-365));process.exit(1)});
