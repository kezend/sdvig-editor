'use strict';
// Optional local integration test. No manuscript pages are written to disk.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const source=process.env.BOOK||'build/research-125.pdf';
if(!fs.existsSync(source)){
 console.log('bulk — локальный PDF не найден, проверка пропущена');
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
const submit=async()=>sel('#modal form').onsubmit({preventDefault(){}});
const title='#bulkTitles input[data-bulk-title]';
const live=()=>sel('#bulkLive img');
const loaded=()=>until(()=>sel(title)&&!live().hidden&&live().src);
const snapshot=()=>run('snapshot()');
const previous=()=>run('units.map(u=>[u.s.power,u.s.seed,u.s.mix,u.s.a,u.s.b,u.s.read,u.s.headWord,u.s.bodyPt,u.s.lead,u.s.keep,u.s.size])');
async function comparePreview(fn){
 const before=live().src;
 fn();
 await until(()=>!live().hidden&&live().src!==before)
}
(async()=>{
 await until(()=>run('!!buffer&&!opening'));
 globalThis.bulkBytes=new Uint8Array(fs.readFileSync(source));
 await run("openDocs([{name:'Книга.pdf',data:bulkBytes}])");
 delete globalThis.bulkBytes;
 assert.equal(run('view'),'grid');
 assert.equal(run('units.length'),125);
 const before=snapshot(),untouched=previous();
 tap('#bookEdits');set('#bulkScope','book');
 assert.equal(sel('#bulkPage').querySelectorAll('option').length,125);
 await loaded();
 assert(sel('#bulkApply').disabled);
 const coverKey=sel(title).dataset.bulkTitle;
 await comparePreview(()=>set('#bulkHead','Unbounded'));
 await comparePreview(()=>set(title,'Геометрия'));
 tap('#bulkNext');await loaded();
 assert.equal(sel('#bulkPage').value,'1');
 const nextKey=sel(title).dataset.bulkTitle;
 await comparePreview(()=>set('#bulkBody','Manrope'));
 await comparePreview(()=>set(title,'Оглавление'));
 await comparePreview(()=>{set('#bulkStock','color');set('#bulkTone','#f6ddea')});
 tap('#bulkPrev');await loaded();
 assert.equal(sel(title).value,'Геометрия');
 assert(snapshot()===before,'Preview must not modify any actual page');
 await submit();
 assert(!sel('#modal').open);
 assert(run("units.every(({s})=>s.headFamily==='Unbounded'&&s.applyHead&&s.bodyFamily==='Manrope'&&s.applyBody&&s.paper==='color'&&s.tone==='#f6ddea')"));
 assert.deepEqual(previous(),untouched);
 assert.equal(run('units[0].titles')[coverKey],'Геометрия');
 assert.equal(run('units[1].titles')[nextKey],'Оглавление');
 assert(run('units.slice(2).every(u=>!u.titles)'));
 const after=snapshot();
 tap('#undo');assert(snapshot()===before,'All edits must undo in one operation');
 tap('#redo');assert(snapshot()===after,'Redo must restore the title overrides');
 tap('#bookEdits');await loaded();
 assert.equal(sel(title).value,'Геометрия');
 tap('#bulkReset');assert.notEqual(sel(title).value,'Геометрия');
 tap('#bulkCancel');assert(snapshot()===after,'Reset and Cancel must leave the book unchanged');

 // Choose only the right-hand page of the first spread after the cover.
 tap('#bookSetup');set('#op','pairs');set('#pairFrom',2);set('#pairTo',125);await submit();
 assert.equal(run('leafLabel(1)'),'02–03');
 sel('#pickRanges').value='3';
 sel('#rangeForm').onsubmit({preventDefault(){}});
 assert.equal(run('pickedCount()'),1);
 const left=run('JSON.stringify(units[1].prev[0])');
 tap('#bookEdits');await loaded();
 assert.equal(sel('#bulkScope').value,'pick');
 set('#bulkHead','Literata');set(title,'Введение');await submit();
 assert(run('JSON.stringify(units[1].prev[0])')===left,'A right-hand correction changed the left page');
 assert(run("units[1].prev[1].s.headFamily==='Literata'&&Object.values(units[1].prev[1].titles).includes('Введение')"));
 tap('#bookEdits');set('#bulkScope','spreads');set('#bulkBody','Golos Text');await submit();
 assert(run("units[1].prev.every(c=>c.s.bodyFamily==='Golos Text')"));
 assert(run("allLeaves().every((c,j)=>c.s.bodyFamily===([1,2].includes(j)?'Golos Text':'Manrope'))"));
 assert(run("units[1].prev[1].s.headFamily==='Literata'"));
 assert.deepEqual(bad,[]);
 console.log('bulk — 125 pages, independent font roles, titles, paper, preview, cancel, undo, redo and facing-page scopes pass');
 process.exit(0)
})().catch(e=>{err(String(e).slice(0,400),String(e.stack).slice(-580),sel('#bulkLive span')?.textContent);process.exit(1)})
