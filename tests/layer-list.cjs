'use strict';
// Exercise layer selection on the complete bundled app, including paragraph and object editors.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const {parseHTML}=require('linkedom');
const {createCanvas,GlobalFonts}=require('./runtime.cjs');
GlobalFonts.registerFromPath('vendor/Onest-Regular.ttf','Onest');
const html=fs.readFileSync('Sdvig.html','utf8'), doc=parseHTML(html).document,native=globalThis.document.createElement.bind(globalThis.document);
const win=doc.defaultView;
globalThis.document=doc;
globalThis.addEventListener=()=>{};
globalThis.ResizeObserver=class{observe(){}};
globalThis.IntersectionObserver=class{constructor(f){this.f=f}observe(e){this.f([{target:e,isIntersecting:true}])}unobserve(){}disconnect(){}};
doc.fonts={load:()=>Promise.resolve()};
win.HTMLElement.prototype.scrollIntoView=()=>{};
win.HTMLElement.prototype.select=()=>{};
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
const until=async f=>{for(let i=0;i<180&&!f();i++)await new Promise(r=>setTimeout(r,30));assert(f(),'timeout '+f)};
const frame=async()=>await new Promise(r=>setTimeout(r,170));
const ready=async()=>{await until(()=>run('!!buffer&&!opening'));await frame()};
const sel=s=>doc.querySelector(s),tap=s=>{assert(sel(s),'missing '+s);sel(s).click()};

const count=()=>doc.querySelectorAll('[data-layer-row]').length;
const first='[data-layer-row="0"]';
const find=(v)=>{sel('#layerQuery').value=v;sel('#layerQuery').oninput()};
(async()=>{
 await ready(); tap('#liveLayers');
 assert.equal(count(),run('textLeaves(current(),buffer).reduce((n,a)=>n+a.blocks.length,0)'));
 find('Несуществующий абзац');assert.equal(count(),0);
 find('ПоЛе');assert(count()>0,'source text search');
 assert(sel('#layerLocate i'),'text locator');
 tap(first);assert(/поле/i.test(sel('#blockText').value));
 sel('#blockText').value='Слово';sel('#blockText').oninput();tap('#paraApply');assert(!sel('#modal').open);await frame();
 tap('#liveLayers');find('Слово');assert(count());tap(first);assert.equal(sel('#blockText').value,'Слово');
 tap('#cancelBlock');tap('#undo');await ready();
 tap('#liveLayers');tap('[data-layer-tab="art"]');assert(count()>0,'generated accents');
 tap(first);assert(sel('#words'));assert(run('selection.liveRole==="accent"'));tap('#doneObj');await frame();
 tap('#liveLayers');tap('[data-layer-tab="photos"]');assert.equal(count(),run('buffer.input.images.length'));
 assert(sel(first+' img').src.startsWith('data:image/'));tap(first);assert(sel('#imgReplace'));assert(run('selection.liveId.includes("@photo.")'));tap('#doneObj');
 run('units[index]={...current(),s:{...fresh(),keep:true},prev:null,spread:false};buffer={input:{...buffer.input,lines:[],images:[]}}');
 tap('#liveLayers');assert.equal(count(),0);assert(sel('#layerScan'));tap('#layerAddText');assert(sel('#words'));
 assert(!bad.length);console.log('Layer list, search, locator, paragraph edit, undo, accents, images and empty PDF text layer OK');process.exit(0)
})().catch(e=>{err(e.stack?.slice(0,800));process.exit(1)});
