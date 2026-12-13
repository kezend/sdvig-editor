'use strict';
// Optional local integration test. No manuscript pages are written to disk.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const source=process.env.BOOK||'build/research-125.pdf';
if(!fs.existsSync(source)){
 console.log('headings-flow — локальный PDF не найден, проверка пропущена');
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
 const firstTitle=joinBlockText(sourceLines().slice(0,2));
 console.log('First',firstTitle);
 const submit=()=>sel('#bulkForm').onsubmit({preventDefault(){}});
 tap('#allHeadings');assert.equal(sel('#bulkScope').value,'book');
 await until(()=>sel('#bulkFound').textContent.startsWith('Страниц'));
 console.log(sel('#bulkFound').textContent,sel('.wholeHeading')?.value);
 assert.equal(sel('.wholeHeading').value,firstTitle);
 set('#bulkFind',firstTitle);set('#bulkReplacement','Карта возможностей');
 await until(()=>!sel('#bulkReplaceAll').disabled);tap('#bulkReplaceAll');
 await until(()=>sel('.wholeHeading')?.value==='Карта возможностей');
 set('#bulkHead','Unbounded');set('#bulkHeadSpace',7);
 await submit();await ready();
 const check=()=>console.log('header',run('current().textEdits?.[0]'),printed().slice(0,2).map(o=>o.text.slice(0,25)));
 check();assert.equal(printed()[0].text,'Карта возможностей');assert(run('units.every(u=>u.s.headFamily==="Unbounded"&&u.s.headSpace===7)'));
 tap('#undo');await ready(); assert.equal(joinBlockText(sourceLines().slice(0,2)),firstTitle);assert(!run('current().textEdits?.length'));
 open();fourth();set('#blockText','Новая проверочная строка');tap('#paraApply');
 assert.equal(body()[3].text,'Новая проверочная строка');
 run('selectEdition(61)');await until(()=>run('usesFrames(st())'));
 const verify=()=>assert(printed().some(q=>q.text.includes('проверочная')));
 verify();
 const row=printed().find(q=>q.text.includes('проверочная'));
 run('openTextAt('+[row.x+row.w/2,row.y+row.h/2].join(',')+')');
 assert(sel('#blockText').value.includes('Новая проверочная строка'));
 tap('[data-block-view="styles"]');tap('[data-rhythm="64"]');tap('[data-block-view="page"]');
 await until(()=>sel('#paragraphImage img').src);
 tap('#paraApply');verify();tap('[data-flow="warp"]');verify();tap('[data-flow="preset"]');verify();
 tap('#openRead');assert(sel('#story').value.includes('Новая проверочная строка'));set('#placeBody','two');
 const whole=sel('#story').value;
 sel('#story').value=whole.replace('проверочная','отредактированная');sel('#story').oninput();
 await until(()=>sel('#readPreview img').src);
 sel('#readingForm').onsubmit({preventDefault(){}});
 assert.equal(run('current().story?.length||0'),0);
 assert.equal((printed().map(q=>q.text).join(' ').match(/отредактированная/gu)||[]).length,1);
 assert(printed().filter(q=>q.role==='body'&&q.px).every(q=>q.colW<.45));
 tap('#allHeadings');await until(()=>sel('.wholeHeading'));
 console.log('Checks: multiline headline + native, preset flow, page preview, line changes retained, undo; OK',bad);assert.deepEqual(bad,[]);
 process.exit(0)
})().catch(e=>{err(String(e.stack).slice(0,850));process.exit(1)});
