'use strict';
// Optional local integration test. No manuscript pages are written to disk.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const source=process.env.BOOK||'build/research-125.pdf';
if(!fs.existsSync(source)){
 console.log('pathways — локальный PDF не найден, проверка пропущена');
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
 const untilReady=()=>until(()=>run('!!buffer&&!opening'));
 tap('#bookEdits');set('#bulkScope','book');await loaded();
 await comparePreview(()=>set('#bulkHead','Unbounded'));
 await comparePreview(()=>set('#bulkHeadSpace',23));tap('#bulkBlack');await submit();
 assert(run("units.every(({s})=>s.headSpace===23&&s.inkHead==='#000000'&&s.inkArt==='#000000'&&s.inkBody==='#000000'&&s.applyHead&&s.headFamily==='Unbounded')"));
 tap('[data-view="edit"]');await untilReady();await run('go(2)');await untilReady();
 tap('#typeButton');set('#tp-headSpace',16);set('#tpScope','book');await submit();assert(run("units.every(u=>u.s.headSpace===16)"));
 tap('#typeButton');set('#tp-headSpace',23);set('#tpScope','book');await submit();assert(run("units.every(u=>u.s.headSpace===23)"));
 run('openTextAt(.28,.225)');
 assert.equal(doc.querySelectorAll('[data-rhythm]').length,68);
 tap('[data-rhythm="42"]');set('#paraAmt',80);
 await until(()=>sel('#paragraphImage img').src);tap('#paraApply');
 const same=run('current().comps[0].rows.length');
 assert(same>=8);assert(run('sourceEdition(current(),buffer).input.lines[4].x!==buffer.input.lines[4].x'));
 run('openTextAt(.5,.29)');assert.equal(+sel('#paraAmt').value,80);
 tap('#dismiss'); tap('#mapSetup');set('#mapKind',41);set('#bc-mapWarp',70);
 await until(()=>sel('#mapLive').src);tap('#mapApply');assert.equal(run('st().mapWarp'),70);
 assert.equal(run('st().a'),41);assert.equal(run('st().inkArt'),'#000000');
 assert.equal(run('st().headSpace'),23);
 assert(run('usesFrames(st())'));
 const pos=run('(()=>{const q=sourceEdition(current(),buffer).input.lines.find(q=>q.blockId===2&&q.w>.03);return [q.x+q.w/2,q.y+q.h/2]})()');
 run('openTextAt('+pos.join(',')+')');assert.equal(+sel('#paraAmt').value,80);tap('#dismiss');
 tap('[data-flow="warp"]');assert(!run('usesFrames(st())'));
 const pt=run('pageField(st(),.5,false).point(.5,.29)');
 run('openTextAt('+pt.join(',')+')');assert.equal(+sel('#paraAmt').value,80);tap('#dismiss');
 tap('[data-flow="preset"]');assert(run('usesFrames(st())'));
 const saved=snapshot();
 tap('#mapSetup');set('#mapKind',45);tap('#mapExpand');assert.equal(run('st().a'),41);tap('#dismiss');assert(snapshot()===saved);
 tap('#batch');set('#spreadMode','paths');set('#pathGroup',2);set('#weak',0);set('#strong',150);
 await submit();assert(run('units[0].s.a===45&&units.at(-1).s.a===49&&units.at(-1).s.power===150&&units[0].s.power===0'));
 assert(run('units.every(u=>u.s.keep&&u.s.headSpace===23&&u.s.inkArt==="#000000")'));
 run('globalThis.got=[];download=(b,n)=>got.push([b,n]);saveProject()');
 await run('openDocs([{name:got[0][1],arrayBuffer:()=>got[0][0].arrayBuffer()}])');
 assert(run('units[2].comps[0].rows.length')===same);assert.equal(run('units[2].s.headSpace'),23);assert.equal(run('units[2].s.inkArt'),'#000000');
 console.log('Scope · role ink, spacing, 60 paragraph choices, warped hit, stages, 125 page path ramp, reload all OK');process.exit(0);
})().catch(e=>{console.log(e.stack?.slice(0,1100));process.exit(1)});
