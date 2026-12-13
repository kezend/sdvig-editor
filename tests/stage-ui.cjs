'use strict';
// Exercise the same dialog, preview queue and undo stack as the desktop editor.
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

const stops=()=>[...doc.querySelectorAll('.faultStops [data-stage]')];
const values=()=>stops().map(b=>Number(b.dataset.stage));
const cards=()=>[...doc.querySelectorAll('[data-stage]')];
const enter=state=>{
 run('Object.assign(st(),'+JSON.stringify(state)+')');
 tap('#stages');
 assert(sel('#modal').open);
 const percentages=cards().map(el=>Number(el.dataset.stage));
 assert.equal(new Set(percentages).size,percentages.length,'no repeated tiles');
 assert(percentages.every(p=>p>=0&&p<=200));
 assert.equal(sel('[data-stage][aria-current]')?.dataset.stage,String(run('st().power')));
 assert([0,10,20,35,50,75,100,125,150,200].every(n=>percentages.includes(n)))
};
(async()=>{
 await ready();
 enter({a:12,b:0,mix:0,flow:'preset',power:100});
 assert.deepEqual(values(),[80,84,88,92,96,100]);
 const names=['Сдвиг','Ступени','Просвет','Негатив','Осколки','Разлом'];
 stops().forEach((b,i)=>assert(b.textContent.includes(names[i])));
 await until(()=>stops().every(b=>b.dataset.done==='1'));
 assert.equal(new Set(stops().map(b=>b.querySelector('img').src)).size,6);
 assert.equal(run('st().power'),100);
 tap('[data-stage="92"]');await frame();
 assert.equal(run('st().power'),92);
 assert.equal(sel('#power').value,'92');
 tap('#undo');await ready();assert.equal(run('st().power'),100);
 enter({read:'on',power:89.2});
 assert.equal(stops().length,6);
 tap('#dismiss');
 enter({variant:3,read:'auto',power:96});
 assert.equal(stops().length,6);
 tap('#dismiss');
 enter({variant:0,a:0,b:12,mix:50});
 assert.deepEqual(values(),[160,168,176,184,192,200]);
 tap('#dismiss');
 enter({mix:80});
 assert.deepEqual(values(),[100,105,110,115,120,125]);
 tap('[data-stage="115"]');await frame();
 assert.equal(run('st().power'),115);
 assert.equal(run('st().mix'),80);
 for(const patch of [{mix:49},{a:12,b:0,mix:0,flow:'warp'},{a:1,flow:'preset'}]){
  enter(patch);assert.equal(stops().length,0);tap('#dismiss')
 }
 await frame();
 assert(!sel('#modal').open);assert.deepEqual(bad,[]);
 console.log('Stage gallery OK · six named previews, original controls, undo, selection and mixed percentages');
 process.exit(0)
})().catch(e=>{err(e.stack?.slice(-650));process.exit(1)})
