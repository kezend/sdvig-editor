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
const until=async f=>{for(let i=0;i<180&&!f();i++)await new Promise(r=>setTimeout(r,30));assert(f(),'timeout '+f)};
const frame=async()=>await new Promise(r=>setTimeout(r,170));
const ready=async()=>{await until(()=>run('!!buffer&&!opening'));await frame()};
const sel=s=>doc.querySelector(s),tap=s=>{assert(sel(s),'missing '+s);sel(s).click()};
const input=(s,n)=>{let e=sel(s);e.value=String(n);e.oninput?.({target:e});e.onchange?.({target:e})};
const submit=async()=>await sel('#modal form').onsubmit({preventDefault(){}});
const fields=(s,v)=>{input(s,v);sel(s).dispatchEvent(new win.Event('change',{bubbles:true}))};

globalThis.FontFace=class{
 constructor(alias,bytes){this.alias=alias;this.bytes=bytes}
 async load(){assert(GlobalFonts.register(Buffer.from(this.bytes),this.alias));return this}
};
doc.fonts.add=()=>{};
const checkIt=(id,value)=>{const el=sel(id);el.checked=value;el.onchange({target:el})};
const upload=async(id,path)=>{
 const file={name:path,arrayBuffer:async()=>new Uint8Array(fs.readFileSync(path)).buffer};
 await sel(id).onchange({target:{files:[file]}})
};
const stock=()=>run("liveScene(current(),buffer).stock");
const rows=()=>stock().filter(l=>l.type==='text'&&l.role!=='accent').map(q=>[q.uid,q.text]).sort();
const accents=()=>stock().filter(l=>l.role==='accent');
const photo=()=>stock().filter(l=>l.uid&&l.type==='image').length;
(async()=>{
 await ready();
 const otherPages=run('JSON.stringify(units.slice(1))');
 const q=(i,d)=>'[data-layer="'+i+'"] '+d;
 const part=(i,k)=>q(i,'[data-part12="'+k+'"]');
 const row=()=>run('presetRows(st())');
 const ids=()=>stock().filter(l=>l.uid&&l.role!=='accent').map(l=>l.uid);
 const geo=()=>JSON.stringify(stock().filter(l=>l.uid&&l.role!=='accent').map(l=>[l.uid,l.x,l.y,l.w,l.h,l.text]));
 const preview=()=>JSON.stringify(stock().map(l=>[l.type,l.role,l.uid,l.x,l.y,l.w,l.h,l.color,l.text]));
 const apply=(i,keys)=>{
  tap(q(i,'.expand12'));
  tap(q(i,'[data-set12="none"]'));
  for(const k of keys)tap(part(i,k));
  assert.deepEqual(row()[i].parts12,keys)
 };
 const n=photo();
 console.log('Test editions',run('[st().edition,40,62].map(i=>COLLECTION[i]?.[0])'));
 tap('[data-pane12="text"]');assert.equal(sel('#inspector').dataset.pane,'text');
 tap('[data-pane12="mix"]');tap('#addPreset');
 for(const k of [40,62])tap('[data-choose12="'+k+'"]');
 assert.equal(sel('#addMany12').disabled,false);
 tap('#addMany12');assert.equal(row().length,3);
 assert.equal(sel('#mixN12').textContent,3);
 tap('#undo');await ready();assert.equal(row().length,1);
 tap('#redo');await ready();assert.equal(row().length,3);
 tap('#equal12');assert.deepEqual(row().map(r=>r.weight),[34,33,33]);
 apply(0,['grid','head','marks','texture']);
 apply(1,['body','photo','shapes']);
 apply(2,['palette','accent']);
 input(q(1,'[data-adjust="power"]'),65);
 input(q(0,'[data-num="power"]'),85);
 input('#input12',80);
 assert.equal(run('st().power'),80);
 assert.deepEqual(row().map(r=>r.power),[85,65,100]);
 assert.deepEqual(run('activePresetLayers(st()).sort((a,b)=>a.key-b.key).map(p=>Math.round(p.s.power))'),[68,52,80]);
 const base=geo(),look=preview();
 assert(n>0);assert.equal(photo(),n);assert.equal(ids().length,new Set(ids()).size);
 tap(part(2,'palette'));assert.equal(base,geo());assert.notEqual(look,preview());tap(part(2,'palette'));
 input(q(2,'[data-adjust="weight"]'),75);assert.equal(row()[2].weight,75);
 assert.equal(row().reduce((a,b)=>a+b.weight,0),100);
 assert.equal(geo(),base);
 input(q(2,'[data-adjust="power"]'),0);
 assert.equal(geo(),base,'zero palette strength changed the layout');
 input(q(2,'[data-adjust="power"]'),100);
 assert.equal(geo(),base);
 tap('[data-at12="0"]');assert.equal(run('activePresetLayers(st()).length'),0);assert.notEqual(base,geo());
 tap('[data-at12="100"]');assert.equal(run('st().power'),100);
 tap(part(0,'grid'));const unchanged=geo();assert.equal(photo(),n);assert.notEqual(base,unchanged);
 tap(part(0,'grid'));
 const fx=sel(q(1,'[data-level12]'));
 if(fx){
  const k=fx.dataset.level12;checkIt(q(1,'[data-fx12="'+k+'"]'),true);input(q(1,'[data-level12="'+k+'"]'),42);
  assert.equal(row()[1].fx12[k],42)
 }
 const before=preview(),config=JSON.stringify(row().map(x=>[x.parts12,x.fx12,x.power,x.weight]));
 assert.equal(run('JSON.stringify(units.slice(1))'),otherPages);
 run("globalThis.got=[];download=(blob,name)=>got.push({name,arrayBuffer:()=>blob.arrayBuffer()});saveProject()");
 await until(()=>got.length);await run('openDocs([got[0]])');await ready();
 assert.equal(config,JSON.stringify(row().map(x=>[x.parts12,x.fx12,x.power,x.weight])));
 assert.equal(before,preview());
 assert.deepEqual(bad,[]);
 console.log('PASS · simultaneous selection, role isolation, normalisation, history, project restore, live text + photos');
 process.exit(0)
})().catch(e=>{console.error(e.stack);process.exit(1)})

