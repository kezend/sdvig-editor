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
 const rest=run('JSON.stringify(units.slice(1))'),original=run('JSON.stringify(st())');
 const textKeys=()=>stock().filter(q=>q.type==='text'&&q.role!=='accent').map(q=>q.uid);
 const plus=n=>{tap('#addPreset');tap('[data-add-edition="'+n+'"]')};
 const field=(i,k)=>'[data-layer="'+i+'"] [data-adjust="'+k+'"]';
 const action=(i,k)=>'[data-layer="'+i+'"] [data-action="'+k+'"]';
 const getInk=()=>run("liveScene(current(),buffer).stock.filter(q=>classifyGenerated(q)).length");
 const signature=()=>JSON.stringify(stock().filter(q=>q.uid&&q.role!=='accent').map(q=>[q.text,q.x,q.y,q.w,q.h]));
 const initial=signature(),n=photo(),a=accents().length;
 assert(getInk()>0);tap('#showGraphics');assert.equal(getInk(),0);
 assert.equal(photo(),n);assert.equal(initial,signature());assert.equal(accents().length,a);
 tap('#showGraphics');assert(getInk()>0);
 tap('#graphicSettings');checkIt('[data-decor="hideMarks"]',false);
 assert(!run("liveScene(current(),buffer).stock.some(q=>classifyGenerated(q)==='marks')"));
 checkIt('[data-decor="hideMarks"]',true);
 checkIt('[data-decor="hideAccents"]',false);assert.equal(accents().length,0);
 checkIt('[data-decor="hideAccents"]',true);assert.equal(accents().length,a);
 tap('#addPreset');assert.equal(doc.querySelectorAll('[data-add-edition]').length,49);
 for(let i=41;i<=60;i++)assert(!sel('[data-preset-item="'+i+'"]'));
 for(const term of ['Микроскоп','Споры','Геном','№42','61','Витраж']){
  input('#mixFind',term);assert.equal(+sel('#mixCount').textContent,0)
 }
 input('#mixFind','62');assert.equal(+sel('#mixCount').textContent,1);
 assert(!sel('[data-preset-item="61"]').hidden);input('#mixFind','');
 tap('[data-like="40"]');tap('[data-mix-tab="liked"]');assert.equal(doc.querySelectorAll('[data-preset-item]:not([hidden])').length,1);
 tap('[data-add-edition="40"]');assert.equal(sel('#modal').open,false);
 const weights=()=>run('presetRows(st()).map(r=>r.weight)');
 assert.deepEqual(weights(),[50,50]);assert.notEqual(initial,signature());
 const ink1=signature();input(field(1,'power'),54);assert.notEqual(ink1,signature());
 assert.equal(run('st().power'),100);assert.equal(run('st().stack[0].power'),54);
 input(field(0,'weight'),67);assert.deepEqual(weights(),[67,33]);
 assert.equal(photo(),n);assert.equal(new Set(textKeys()).size,textKeys().length);
 const dual=signature();input(field(1,'weight'),0);assert.deepEqual(weights(),[100,0]);assert.equal(initial,signature());
 input(field(0,'weight'),67);assert.equal(dual,signature());
 tap(action(1,'mute'));assert.equal(initial,signature());
 tap(action(1,'mute'));assert.equal(dual,signature());
 plus(61);assert.equal(run('st().stack.length'),2);assert.equal(weights().reduce((a,b)=>a+b),100);
 input(field(2,'weight'),70);assert.equal(weights()[2],70);
 assert.equal(weights().reduce((a,b)=>a+b),100);
 tap(action(1,'art'));assert.equal(run('st().stack[0].graphics'),false);
 tap('#showGraphics');assert.equal(getInk(),0);
 assert.equal(photo(),n);assert.equal(new Set(textKeys()).size,textKeys().length);
 const sig=signature();tap('#showGraphics');assert.equal(sig,signature());
 tap(action(2,'remove'));assert.equal(run('st().stack.length'),1);
 tap('#undo');await ready();assert.equal(run('st().stack.length'),2);
 assert.equal(rest,run('JSON.stringify(units.slice(1))'));
 run("globalThis.got=[];download=(blob,name)=>got.push({name,arrayBuffer:()=>blob.arrayBuffer()});saveProject()");
 await until(()=>got.length);await run('openDocs([got[0]])');await ready();
 assert.equal(run('st().stack.length'),2);assert.equal(run('st().stack[0].graphics'),false);
 assert.equal(sig,signature());
 tap('#alone');assert.equal(signature(),initial);assert(!run('st().stack'));
 run("changeView('grid')");tap('[data-stack-page="1"]');
 await until(()=>sel('#modal').open&&!!sel('[data-preset-item]'));tap('[data-add-edition="1"]');
 assert.equal(run('index'),1);assert.equal(run('units[1].s.stack.length'),1);assert(!run('units[0].s.stack'));
 tap(action(0,'remove'));assert(!run('st().stack'));assert.equal(run('st().edition'),1);
 if(fs.existsSync('Sdvig-Mix.sdvig')){
  globalThis.exampleFile=fs.readFileSync('Sdvig-Mix.sdvig');
  await run("dirty=false;openDocs([{name:'Sdvig-Mix.sdvig',arrayBuffer:async()=>new Uint8Array(exampleFile).buffer}])");await ready();
  assert.equal(run('units.length'),6);assert.equal(run('index'),2);assert.deepEqual(weights(),[70,30]);
  assert(run('units[1].s.graphics===false'));
 }
 const report=await run(`(async()=>{
  const orig=units[0], part=orig.part;
  const leaf=cut=>({part:{...part,cut,w:part.w/2},spread:false,s:{...fresh(),keep:true}});
  const a=leaf('L'),b=leaf('R');
  const u={part:a.part,right:b.part,prev:[a,b],spread:true,s:{...recipe(1),keep:true,power:100,baseWeight:70,stack:[{edition:40,power:90,weight:30}]}};
  const buf=await prepare(u,0,690,true);
  const m=liveScene(u,buf);u.s.graphics=false;
  const n=liveScene(u,buf);
  const ids=sc=>sc.stock.filter(q=>q.uid&&q.role!=='accent').map(q=>q.uid);
  return {left:m.stock.some(q=>q.type==='text'&&q.role!=='accent'&&q.side===0),right:m.stock.some(q=>q.type==='text'&&q.role!=='accent'&&q.side===1),first:ids(m),second:ids(n),gfx:n.stock.filter(q=>classifyGenerated(q)).length}
 })()`);
 assert(report.left&&report.right);assert.equal(report.gfx,0);assert.deepEqual(report.first,report.second);
 assert.deepEqual(bad,[]);
 console.log('Graphics, cards, gallery, shares, base and third preset, editing, local scope, seed, undo and project verified');process.exit(0)
})().catch(e=>{console.log(e.stack?.slice(-950));process.exit(1)})
