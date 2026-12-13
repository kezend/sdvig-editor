'use strict';
// Optional local integration test. No manuscript pages are written to disk.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const source=process.env.BOOK||'build/research-125.pdf';
if(!fs.existsSync(source)){
 console.log('live — локальный PDF не найден, проверка пропущена');
 process.exit(0)
}
const {parseHTML}=require('linkedom');
const {createCanvas,GlobalFonts}=require('./runtime.cjs');
GlobalFonts.registerFromPath('vendor/Onest-Regular.ttf','Onest');
const html=fs.readFileSync('Sdvig.html','utf8'), doc=parseHTML(html).document,native=globalThis.document.createElement.bind(globalThis.document);
const win=doc.defaultView;
globalThis.document=doc;
globalThis.addEventListener=()=>{};
globalThis.ResizeObserver=class{observe(){}};
globalThis.IntersectionObserver=class{observe(){}unobserve(){}disconnect(){}};
doc.fonts={load:()=>Promise.resolve()};
win.HTMLElement.prototype.scrollIntoView=()=>{};
win.HTMLElement.prototype.showModal=function(){this.open=true};
win.HTMLElement.prototype.close=function(){this.open=false};
Object.defineProperty(win.HTMLSelectElement.prototype,'value',{get(){return this.querySelector('[selected]')?.value??this.querySelector('option').value},set(v){for(let opt of this.querySelectorAll('option'))opt.toggleAttribute('selected',opt.value==v)}});
for(let attr of ['max','min'])Object.defineProperty(win.HTMLInputElement.prototype,attr,{get(){return this.getAttribute(attr)}});
for(let [key,val] of [['clientWidth',840],['clientHeight',620]])Object.defineProperty(doc.querySelector('#stage'),key,{value:val});
let old=doc.createElement.bind(doc);doc.createElement=(tag,...a)=>tag==='canvas'?native('canvas'):old(tag,...a);
for(let el of doc.querySelectorAll('canvas')){
 const c=createCanvas(300,150);
 for(let attr of ['width','height'])Object.defineProperty(el,attr,{get(){return c[attr]},set(v){c[attr]=v}});
 el.getContext=(...a)=>c.getContext(...a);el.toBuffer=(...a)=>c.toBuffer(...a);el.realCanvas=c
}
globalThis.fflate=require('../vendor/zip.js');globalThis.PDFLib=require('pdf-lib');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
const run=(s)=>vm.runInThisContext(s);
const bad=[];let err=console.error;console.error=(...a)=>{bad.push(String(a[0]));err(...a.map(i=>String(i).slice(0,200)))};
run(js.replaceAll('jpegThumb(sheet)','jpegThumb(sheet.realCanvas)'));
const until=async f=>{for(let i=0;i<400&&!f();i++)await new Promise(r=>setTimeout(r,30));assert(f(),'timeout '+f)};
const sel=s=>doc.querySelector(s);
const tap=s=>{const el=sel(s);assert(el,'Missing '+s);el.click()};
const set=(s,value)=>{
 const e=sel(s);assert(e,'Missing '+s);
 e.value=String(value);e.oninput?.({target:e});e.onchange?.({target:e});
 assert.equal(e.value,String(value),s)
};
const ready=()=>until(()=>run('!!buffer&&!opening'));
(async()=>{
 await ready();
 globalThis.SVGTextContentElement=class{};
 globalThis.testPDF=new Uint8Array(fs.readFileSync(source));
 await run("openDocs([{name:'Книга.pdf',data:testPDF}])");
 delete globalThis.testPDF;
 assert.equal(run('units.length'),125);
 tap('[data-view="edit"]');await ready();
 await run("units=[joinUnits(units[53],units[54])];units[0].s={...recipe(1),power:27,variant:1,keep:true};go(0)");
 await ready();
 const list=()=>run('liveScene(current(),buffer).stock');
 const texts=()=>run("liveScene(current(),buffer).items.filter(q=>q.type==='text').map(q=>q.text).join(' ').replace(/\\s+/g,' ')");
 const paint=()=>run('material(buffer,current(),buffer.edge,sheet)');
 const pick=item=>run("openTextAt("+(item.x+item.w/2)+","+(item.y+item.h/2)+",false,'','block',"+JSON.stringify(item.uid)+")");
 paint();
 const rows=list().filter(q=>q.type==='text');
 assert.equal(rows.length,doc.querySelectorAll('#liveSheet text').length);
 assert.equal(doc.querySelectorAll('#liveSheet image').length,2);
 assert.equal(new Set(rows.map(q=>q.uid)).size,rows.length);
 console.log('SVG',rows.length,'строк, 2 фото');
 const para=rows.find(q=>q.role==='body'&&q.side===0&&q.text.length>16);
 assert(para);pick(para);
 assert(sel('#modal').open);
 assert(sel('#blockText').value.includes(para.text.slice(0,8)));
 const phrase='Проверка абзаца. Каждая глава книги начинается с новой карты.';
 set('#blockText',phrase);
 tap('#paraApply');assert(!sel('#modal').open,sel('#blockNotice')?.textContent);
 assert(texts().includes(phrase),texts().slice(0,150));
 const line=list().find(q=>q.role==='body'&&q.side===1&&q.text.length>16);
 pick(line);tap('[data-text-mode="line"]');
 assert.equal(sel('#blockText').value,line.text);
 set('#blockText','Сюжет главы');tap('#paraApply');
 assert(texts().includes('Сюжет главы'));
 const initial=JSON.stringify(list().map(q=>[q.x,q.y,q.w]));
 tap('#shuffleLayout');paint();
 assert.equal(run('current().s.power'),27);
 assert.notEqual(initial,JSON.stringify(list().map(q=>[q.x,q.y,q.w])));
 assert(texts().includes(phrase));assert(texts().includes('Сюжет главы'));
 assert(!list().some(q=>q.role==='accent'||q.generated));
 // A deliberately selected plate still has editable accents. Its text
 // correction must be retained when the next book layout hides that plate.
 tap('#restoreLayout');paint();
 const accent=list().find(q=>q.role==='accent');
 assert(accent);pick(accent);assert(sel('#words'));set('#words','ДРУГОЙ МАРШРУТ');tap('#doneObj');
 assert(texts().includes('ДРУГОЙ МАРШРУТ'));
 tap('#shuffleLayout');paint();assert(!texts().includes('ДРУГОЙ МАРШРУТ'));
 const photo=list().find(q=>q.type==='image'&&!q.background);
 pick(photo);assert(sel('#imgReplace'));const x=+sel('#o-x').value;
 set('#o-x',+(x+1).toFixed(2));tap('#doneObj');
 const imgs=run("liveScene(current(),buffer).items.filter(q=>q.type==='image')");
 assert.equal(imgs.length,2);
 assert(Math.abs(imgs.find(q=>q.uid===photo.uid).x-photo.x-.01)<.0002);
 console.log('Абзац, строка, рандом, акцент, перенос фото');
 const other=list().find(q=>q.role==='body'&&q.side===1&&q.text.length>17&&q.text.indexOf('Сюжет главы')<0);
 tap('#elements');tap('[data-tool="text"]');
 run("selection=elementOf(targets.find(q=>q.liveId==="+JSON.stringify(other.uid)+"));renderProps()");
 set('#words','Третий маршрут');tap('#doneObj');paint();
 assert(texts().includes('Третий маршрут'));
 assert(texts().includes('Сюжет главы'));
 for(let j=0;j<4;j++){tap('#shuffleLayout');paint();assert.equal(run('current().s.power'),27);assert(texts().includes('Третий маршрут'));assert(texts().includes('Сюжет главы'));assert(texts().includes(phrase));assert(!texts().includes('ДРУГОЙ МАРШРУТ'))}
 run('download=(b,n)=>globalThis.proj={name:n,arrayBuffer:()=>b.arrayBuffer()};saveProject()');
 await run('openDocs([proj])');await ready();paint();
 assert(texts().includes(phrase));assert(texts().includes('Третий маршрут'));assert(texts().includes('Сюжет главы'));
 const exported=await run("exportArt([{u:current(),i:0}],'pdf',88,false)");
 globalThis.proofBytes=new Uint8Array(await exported.blob.arrayBuffer());
 const pdf=await run('PDFEngine.open(proofBytes)');
 const out=await pdf.render(0,1200);
 // PDF extraction sorts the whole sheet by y. A line from the facing
 // page can sit between the two lines of a single edited phrase.
 const actual=side=>out.lines.filter(q=>+(q.x>=.5)===side).map(q=>q.text).join(' ').replace(/\s+/gu,'');
 assert(actual(0).includes('Проверкаабзаца'));assert(actual(1).includes('Третиймаршрут'));
 assert(actual(1).includes('Сюжетглавы'));assert.equal(out.images.length,2);
 console.log('Повторное открытие проекта, проверка заменённых фраз в PDF и двух снимков пройдены');
 await pdf.close();assert.deepEqual(bad,[]);process.exit(0)
})().catch(e=>{console.error(String(e.stack).slice(-850));process.exit(1)})
