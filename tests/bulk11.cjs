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
const input=(s,n)=>{let e=sel(s);e.value=String(n);e.oninput?.({target:e});e.onchange?.({target:e})};
const submit=async()=>await sel('#modal form').onsubmit({preventDefault(){}});

(async()=>{
 await ready();
 const check=(s,z)=>{const el=sel(s);el.checked=z;el.onchange({target:el})};
 const open=async id=>{tap(id);await until(()=>sel('#bulkReview11')&&!sel('#brAfter11').hidden)};
 const summary=()=>run('JSON.stringify(units.map(u=>u.s))');
 const baseline=summary();
 tap('#multiEdit');input('#bulkScope','book');input('#bulkStock','cream');
 await open('#bulkReview');assert.notEqual(sel('#brBefore11').src,sel('#brAfter11').src);
 assert.equal(summary(),baseline);
 const n=doc.querySelectorAll('[data-br-check]').length;assert(n>1);
 await until(()=>sel('#brProgress11').textContent===n+' / '+n);
 tap('#brNext11');await until(()=>!sel('#brAfter11').hidden);
 tap('#brBack11');assert(!sel('#bulkReview11'));assert(sel('#modal').open);
 assert.equal(sel('#bulkStock').value,'cream');assert.equal(summary(),baseline);
 await open('#bulkReview');check('[data-br-check="1"]',false);tap('#brApply11');
 assert.equal(run("units.filter(u=>u.s.paper==='cream').length"),n-1);
 assert.notEqual(run("units[1].s.paper"),'cream');
 await ready();tap('#undo');await ready();assert.equal(summary(),baseline);
 tap('#allHeadings');input('#bulkHead','Golos Text');await open('#bulkReview');
 tap('#brSelect11');assert(sel('#brApply11').disabled);
 check('[data-br-check="1"]',true);tap('#brApply11');await ready();
 assert(run("units[1].s.headFamily==='Golos Text'&&units[0].s.headFamily==='Onest'"));
 tap('#typeButton');tap('[data-family="Unbounded"]');input('#tpScope','book');await open('#tpReview');
 check('[data-br-check="1"]',false);tap('#brApply11');await ready();
 assert(run("units[1].s.headFamily==='Golos Text'&&units[0].s.headFamily==='Unbounded'"));
 tap('#batch');input('#spreadMode','ramp');input('#weak',10);input('#strong',95);input('#seriesPreset',65);
 await open('#seriesReview');check('[data-br-check="0"]',false);tap('#brApply11');await ready();
 assert(run('units.at(-1).s.power===95&&units[0].s.power!==10&&units[1].s.power>10'));
 const before=summary();
 run("openBulk11({title:'Сравнение',indices:[0,1],transform:(draft,i)=>{draft.s.power=21+i}})");
 assert(sel('#bulkReview11'));
 run("units[1].s.power=14");
 tap('#brApply11');assert(sel('#brMessage11').textContent.includes('Книга изменилась'));
 tap('#brClose11');assert(run("units[1].s.power===14"));
 const diff=run(`(()=>{
  const line=(id,text,y,px=.02)=>({type:'text',uid:'s@text.'+id,role:'body',text,x:.12,y,w:.45,h:.02,px});
  const a=bulkMetrics11({w:600,h:800,items:[line('0.0','Слова и переносы',.1),line('1.0','Следом',.8)]});
  const b=bulkMetrics11({w:600,h:800,items:[line('0.0','Слова',.1,.01),line('0.1','и переносы',.14),line('1.0','Следом',.14)]});
  return bulkDiff11(a,b)
 })()`);
 assert.deepEqual(diff,{smaller:1,breaks:1,minimum:8,collisions:1});
 assert.deepEqual(bad,[]);console.log('Bulk review · before/after, cancel, exclusions, undo, series, typography, stale guard and diagnostics OK');
 process.exit(0)
})().catch(e=>{err(e.stack?.slice(-720));process.exit(1)})
