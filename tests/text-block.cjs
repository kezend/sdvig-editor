'use strict';
// Optional local integration test. No manuscript pages are written to disk.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const source=process.env.BOOK||'build/research-125.pdf';
if(!fs.existsSync(source)){
 console.log('text-block — локальный PDF не найден, проверка пропущена');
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
const open=()=>{
 run('openTextAt(.28,.225)');
 assert(sel('#modal').open&&sel('#blockText'),'The first paragraph should be editable')
};
const sourceLines=()=>run('clone(buffer.input.lines)');
const printed=()=>run('sourceEdition(current(),buffer).input.lines');
const pagePixels=()=>run('sourceEdition(current(),buffer).input.canvas').toBuffer('image/png');
const state=()=>run('clone(current().textEdits||[])');
const compact=text=>text.replace(/[\s\u00ad]/gu,'');
const joined=rows=>compact(rows.map(q=>q.text).join(''));
// The top full-width paragraph of this page sits between two title lines
// and the two-column region. Its number of typeset lines can change.
const inBlock=q=>q.y>.18&&q.y<.50;
const body=()=>printed().filter(inBlock).sort((a,b)=>a.y-b.y);
const untouched=lines=>lines.filter(q=>!inBlock(q)).map(({text,x,y,w,h})=>[text,x,y,w,h]);
const text='Проверка набора. На странице меняется только один абзац. '+
 'Меняя ширину колонки и размер букв, мы задаём новый ритм. Важно сохранить порядок слов и не потерять окончание. '+
 'Сначала взгляд следует за первой строкой, затем переходит к следующей. Разные интервалы по-разному связывают эти строки. '+
 'Соседние колонки остаются на своих местах вместе с заголовком и номером страницы. Конец проверки.';
const line='новая строка';
const setBlock=()=>{
 set('#blockText',text);set('#blockSize',16);set('#blockWidth',68);set('#blockLeading',135)
};
const fourth=()=>{
 tap('[data-text-mode="line"]');set('#blockLine',3);
 const value=sel('#blockText').value;
 assert(value&&!/[\n\r]/u.test(value),'Line mode must expose one line');
 return value
};
(async()=>{
 await ready();
 globalThis.testPDF=new Uint8Array(fs.readFileSync(source));
 await run("openDocs([{name:'Книга.pdf',data:testPDF}])");
 delete globalThis.testPDF;
 assert.equal(run('units.length'),125);
 tap('[data-view="edit"]');await ready();await run('go(2)');await ready();
 const raw=sourceLines(),before=pagePixels(),snapshot=run('snapshot()');
 const indices=raw.flatMap((q,j)=>inBlock(q)?[j]:[]);
 assert(indices.length>=8);
 open();
 const initial=sel('#blockText').value;
 assert(initial.replace(/[^\p{Script=Cyrillic}]/gu,'').length>400);
 assert(!/[\n\r]/u.test(initial),'Soft PDF wraps must not become paragraph breaks');
 assert.equal(compact(initial),joined(raw.filter(inBlock)));
 setBlock();tap('#dismiss');
 assert(run('snapshot()')===snapshot,'Cancel must leave the whole project unchanged');
 assert(before.equals(pagePixels()));
 open();assert.equal(sel('#blockText').value,initial);setBlock();tap('#paraApply');
 assert(!sel('#modal').open);
 const [edit]=state(),flow=body(),blockPixels=pagePixels();
 assert.deepEqual(edit.rows,indices);
 assert.equal(edit.leading,135);assert.equal(edit.text,text);
 assert(flow.length>=4&&flow.length<indices.length,'A shorter paragraph should reflow');
 assert.equal(joined(flow),compact(text),'The new paragraph should be printed in full');
 assert(!before.equals(blockPixels),'The canvas should show the new paragraph');
 assert.deepEqual(untouched(printed()),untouched(raw));
 const height=run('current().part.h');
 for(const [i,q] of flow.entries()){
  assert(q.w>0&&q.w<=.681&&q.x>=0&&q.x+q.w<=1&&q.h>0&&q.y+q.h<=1);
  if(i)assert(Math.abs((q.y-flow[i-1].y)*height-16*1.35)<1.8,'Leading should reflect 135% of 16 pt')
 }
 open();
 assert.equal(sel('#blockText').value,text);
 assert.equal(+sel('#blockLeading').value,135);
 assert.equal(+sel('#blockSize').value,16);
 assert.equal(+sel('#blockWidth').value,68);
 assert.equal(compact(fourth()),compact(flow[3].text));
 tap('[data-text-mode="block"]');assert.equal(sel('#blockText').value,text);
 fourth();set('#blockText',line);tap('#paraApply');
 const saved=state();
 assert.equal(saved.length,1,'A line override must belong to its paragraph');
 assert.deepEqual(saved[0].rows,indices);
 assert.equal(saved[0].lines[3].text,line);
 const expected=flow.map((q,i)=>i===3?line:q.text);
 assert.deepEqual(body().map(q=>q.text),expected,'Changing line 4 must preserve all other lines');
 assert(!blockPixels.equals(pagePixels()));
 assert.deepEqual(untouched(printed()),untouched(raw));assert.deepEqual(sourceLines(),raw);
 assert(run('units.every((u,i)=>i===2||!u.textEdits?.length)'));
 tap('#undo');await ready();assert.deepEqual(state(),[edit]);assert.equal(joined(body()),compact(text));
 tap('#redo');await ready();assert.deepEqual(state(),saved);
 run('globalThis.testFile=null;download=(blob,name)=>testFile={name,arrayBuffer:()=>blob.arrayBuffer()};saveProject()');
 await run('openDocs([testFile])');delete globalThis.testFile;await ready();
 assert.equal(run('index'),2);assert.equal(run('units.length'),125);
 const [restored]=state();
 assert.deepEqual(restored.rows,indices);assert.equal(restored.text,text);
 assert.equal(restored.leading,135);assert.equal(restored.lines[3].text,line);
 assert.deepEqual(body().map(q=>q.text),expected);
 open();assert.equal(fourth(),line);tap('#dismiss');
 assert.deepEqual(bad,[]);
 console.log('text-block — page 3, paragraph reflow, one-line correction, cancellation, undo/redo and project reload pass');
 process.exit(0)
})().catch(e=>{err(String(e.stack).slice(0,850));process.exit(1)});
