const fs=require('fs'),vm=require('vm'),assert=require('assert');
const {parseHTML}=require('linkedom');
const {createCanvas,GlobalFonts}=require('../tests/runtime.cjs');
GlobalFonts.registerFromPath('vendor/Onest-Regular.ttf','Onest');
const html=fs.readFileSync(process.env.SDVIG_HTML||'Sdvig.html','utf8');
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
const bad=[];let err=console.error;console.error=(...a)=>{bad.push(String(a[0]));err(...a.map(i=>String(i).slice(0,1200)))};
run(js.replaceAll('jpegThumb(sheet)','jpegThumb(sheet.realCanvas)'));
const until=async f=>{for(let i=0;i<400&&!f();i++)await new Promise(r=>setTimeout(r,30));assert(f(),'timeout '+f)};
const frame=async()=>await new Promise(r=>setTimeout(r,170));
const ready=async()=>{await until(()=>run('!!buffer&&!opening'));await frame()};
const sel=s=>doc.querySelector(s),tap=s=>{assert(sel(s),'missing '+s);sel(s).click()};
const input=(s,n)=>{let e=sel(s);e.value=String(n);e.oninput?.({target:e});e.onchange?.({target:e})};

globalThis.FontFace=class{
 constructor(alias,bytes){this.alias=alias;this.bytes=bytes}
 async load(){assert(GlobalFonts.register(Buffer.from(this.bytes),this.alias));return this}
};
doc.fonts.add=()=>{};
const checkIt=(id,value)=>{const el=sel(id);el.checked=value;el.onchange({target:el})};

(async()=>{
 await ready();
 const original=run('JSON.stringify(units)');
 for(const [mode] of run("directionModes")){
  assert.equal(run('directionTime(0,"'+mode+'")'),0);
  assert.equal(run('directionTime(1,"'+mode+'")'),1)
 }
 assert.equal(run('directionTime(.3,"hold")'),0);
 assert.equal(run('directionTime(1/3,"repeat",2)'),1);
 assert.equal(run('directionTime(2/3,"repeat",2)'),0);
 assert(run('directionPower(.65,"peak",150)')>1.49);
 const fingerprint=(x,bg='white')=>{
  const c=createCanvas(300,210),g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);
  if(x!=null){g.fillStyle=bg==='white'?'black':'white';g.fillRect(x,15,85,180)}
  return run('directionMeasure')(c)
 };
 const left=fingerprint(25),right=fingerprint(185),white=fingerprint(null);
 assert.equal(white.density,0);assert.equal(white.space,100);
 assert.equal(run('directionSimilarity')(white,white),100);
 assert.equal(run('directionSimilarity')(left,left),100);
 assert(run('directionSimilarity')(left,right)<50);
 assert(Math.abs(fingerprint(25,'black').density-left.density)<=1);
 assert.equal(run('directionPlan({from:2,to:1}).length'),0);
 assert.deepEqual(run("directionPlan({from:0,to:2,picked:true},units.slice(0,3).map((v,i)=>({...v,picked:i!==1}))).map(j=>j.skip)"),['Образец','Вне выделения','Образец']);
 assert.equal(run('directionPlan({from:0,to:2},[units[0],{...units[1],locked:true},units[2]])[1].skip'),'Заблокировано');
 assert.deepEqual(run("directionMix(recipe(40),recipe(1),.5).map(x=>[x.edition,x.weight])"),[[40,50],[1,50]]);
 assert.equal(run("directionMix({...recipe(1),power:20},{...recipe(1),power:80},.5)[0].power"),50);
 assert.deepEqual(run("directionMix(fresh(),recipe(40),.5).map(q=>q.power)"),[0,100]);
 assert.equal(run('directionDraft(units[2],{...recipe(1),paper:"color",tone:"#ffffff"},{...recipe(40),paper:"color",tone:"#000000"},.5,{paper:true}).s.tone'),'#808080');
 run("openDirection()");
 await until(()=>!!sel('#dirProgress').textContent.includes('Готово'));
 assert(!sel('#dirProgress').textContent.includes('Ошибок'),sel('#dirProgress').textContent);
 assert(sel('#dirChart svg'));assert(+sel('#dirInk').textContent.slice(0,-1)>0);
 input('#dirThreshold',2);assert(!sel('#dirFind').disabled);
 tap('#dirFind');assert.equal(+sel('#dirIndex').value,2);
 tap('#dirZoomOut');tap('#dirZoomIn');
 tap('#dirDemo');input('#dirB',5);input('#dirMode','line');
 assert.equal(run('JSON.stringify(units)'),original);
 tap('#dirBefore');tap('#dirAfter');
 input('#dirIndex',3);
 await until(()=>!!sel('[data-dir-card="2"] img:not([hidden])'));
 tap('#dirApply');
 assert.equal(run('view'),'grid');assert.equal(run('index'),2);
 const weights=run('units.slice(0,5).map(u=>presetRows(u.s).map(q=>q.weight))');
 assert.deepStrictEqual(weights,[[100],[75,25],[50,50],[25,75],[100]]);
 assert.equal(run('units[0].s.edition'),40);assert.equal(run('units[4].s.edition'),1);
 const src=JSON.parse(original);
 assert.deepEqual(run('units.map(q=>q.part)'),src.map(q=>q.part));
 assert.deepEqual(run('units.slice(5)'),src.slice(5));
 const audit=await run('(async()=>{const u=units[2],buf=await prepare(u,2,500);return collateInspect(u,buf,liveScene(u,buf)).issues.map(q=>q.code)})()');
 assert.deepEqual(audit,[]);
 tap('#undo');assert.equal(run('JSON.stringify(units)'),original);
 tap('#redo');assert.equal(run('units[2].s.stack[0].weight'),50);
 run("globalThis.got=[];download=(blob,name)=>got.push({name,arrayBuffer:()=>blob.arrayBuffer()});saveProject()");
 await run('openDocs([got[0]])');await ready();
 assert.equal(run('units[2].s.stack[0].weight'),50);
 assert.equal(run('units[2].s.stack[0].power'),100);
 run("units=Array.from({length:125},(_,i)=>clone(units[i%8]));openDirection()");
 assert(doc.querySelectorAll('[data-dir-card]').length<16,'virtualized');
 input('#dirIndex',120);
 assert(sel('[data-dir-card="119"]'));assert(!sel('[data-dir-card="1"]'));
 tap('#dismiss');await frame();
 assert.deepEqual(bad,[]);
 console.log('Direction · profiles, timing, virtual strip, transitions, source audit, undo and project restore passed.');
 process.exit(0)
})().catch(e=>{console.log(e.stack?.split('\n').map(t=>t.slice(0,210)).join('\n'));process.exit(1)})

