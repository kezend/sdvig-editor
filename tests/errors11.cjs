const fs=require('fs'),vm=require('vm'),assert=require('assert');
const {parseHTML}=require('linkedom');
const {createCanvas,GlobalFonts}=require('../tests/runtime.cjs');
GlobalFonts.registerFromPath('vendor/Onest-Regular.ttf','Onest');
const html=fs.readFileSync('Sdvig.html','utf8');
const doc=parseHTML(html).document,native=globalThis.document.createElement.bind(globalThis.document);
const win=doc.defaultView;
globalThis.document=doc;
globalThis.addEventListener=()=>{};
globalThis.ResizeObserver=class{observe(){}};
globalThis.IntersectionObserver=class{constructor(f){this.f=f}observe(e){}unobserve(){}disconnect(){}};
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
const until=async f=>{for(let i=0;i<1100&&!f();i++)await new Promise(r=>setTimeout(r,30));assert(f(),'timeout '+f)};
const frame=async()=>await new Promise(r=>setTimeout(r,170));
const ready=async()=>{await until(()=>run('!!buffer&&!opening'));await frame()};
const sel=s=>doc.querySelector(s),tap=s=>{assert(sel(s),'missing '+s);sel(s).click()};
const input=(s,n)=>{let e=sel(s);e.value=String(n);e.oninput?.({target:e});e.onchange?.({target:e})};
const submit=async()=>await sel('#modal form').onsubmit({preventDefault(){}});

(async()=>{
 await ready();
 const report=run(`(()=>{
  const u=current(),i=index,scene=liveScene(u,buffer),cfg=pressSettings({...pressProfile,minPt:30,minPpi:1200});
  const plan=pressPlan([{u,i}],cfg),photo=scene.items.find(q=>q.type==='image'&&q.uid?.includes('@photo.'));
  const text=scene.items.find(q=>q.type==='text'&&q.uid?.includes('@text.'));
  const items=scene.items.filter(q=>q!==photo).concat({...text,uid:'manual-title',x:text.x+.0001});
  const probe={...scene,items,smartReport:{issues:[{code:'overflow',message:'Не поместилось',side:0}]}};
  return collectErrors11({...u,work11:{mount:[{uid:photo.uid}]}},i,buffer,probe,plan,cfg)
 })()`);
 for(const name of ['copy-imageLost','textOverlap','overflow','small','parked'])assert(report.some(e=>e.code===name),name);
 assert(report.find(e=>e.code==='textOverlap').rect.w>0);
 const initial=run('JSON.stringify(units)');
 const done=()=>until(()=>sel('#qaStatus11').textContent.startsWith('Проверено'));
 run('pressProfile.minPt=30;openErrors11("current")');
 await done();assert.equal(sel('#qaStatus11').textContent,'Проверено · 1 / 1');
 input('#qaKind11','text');await frame();
 assert(sel('[data-issue11]'));assert(!sel('#qaShot11').hidden);
 assert(!sel('#qaSpot11').hidden);assert.equal(run('JSON.stringify(units)'),initial);
 const message=sel('#qaInfo11 h3').textContent;tap('#qaAccept11');
 assert.equal(run('current().work11.accepted.length'),1);
 tap('[data-qa11="accepted"]');assert.equal(sel('#qaInfo11 h3').textContent,message);
 tap('#qaRun11');await done();assert.equal(sel('#qaInfo11 h3').textContent,message);
 tap('#qaAccept11');assert.equal(run('current().work11.accepted.length'),0);
 tap('[data-qa11="open"]');
 input('#qaScope11','all');tap('#qaRun11');assert(sel('#qaStatus11').textContent.startsWith('Остановлено'));
 input('#qaScope11','current');await done();
 tap('#qaEdit11');await until(()=>sel('#qaRecheck11'));assert(!sel('#qaFlag11').hidden);
 tap('#qaRecheck11');await done();assert.equal(sel('#qaScope11').value,'current');
 assert(!sel('#qaFlag11'));assert.deepEqual(bad,[]);
 console.log('Merged review · overlap, text, native images, pasteboard, overflow, accept/reopen, cancel and targeted recheck OK');
 process.exit(0)
})().catch(e=>{err(e.stack?.slice(-800),sel('#qaStatus11')?.textContent);process.exit(1)});
