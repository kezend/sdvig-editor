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
for(let attr of ['max','min'])Object.defineProperty(win.HTMLInputElement.prototype,attr,{get(){return this.getAttribute(attr)},set(v){this.setAttribute(attr,String(v))}});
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
const until=async f=>{for(let i=0;i<1200&&!f();i++)await new Promise(r=>setTimeout(r,30));assert(f(),'timeout '+f)};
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
(async()=>{
 await ready();
 const visit=async()=>{
  tap('#pubOpen');tap('[data-pub="pro"]');await until(()=>sel('#ptInfo').textContent.includes('Абзацев'));
 };
 await visit();
 const boxes=Array.from(doc.querySelectorAll('[data-textidx]'));
 assert(boxes.length>4,'paragraph targets');
 boxes[0].click();boxes.at(-1).click();
 assert.equal(sel('#ptRole').value,'keys');
 input('#ptWidth',88);input('#ptHeight',108);input('#ptGrid',5);input('#ptOptical',55);input('#ptTracking',1);
 tap('#ptSave');input('#ptName','Детали');tap('#ptStore');
 await sel('#ptApply').onclick();await ready();
 assert.equal(run("publication.typeShelf[0].name"),'Детали');
 assert.equal(run("current().proType.rules[0].style.width"),88);
 assert(run('liveScene(current(),buffer).items.filter(q=>q.proApplied).length'));
 tap('#undo');await ready();assert(!run("current().proType"));
 tap('#redo');await ready();
 await visit();input('#ptRole','all');input('#ptWidth',100);input('#ptHeight',100);input('#ptGrid',0);
 tap('[data-pmode="char"]');input('#ptWord','о');input('#ptInk','#4200ff');sel('#ptTint').checked=true;
 await sel('#ptApply').onclick();await ready();
 assert(run('liveScene(current(),buffer).items.some(q=>q.proPiece&&q.text==="о"&&q.color==="#4200ff")'));
 assert(run('proHyphens("перестройка").length>=2'));
 const lines=run("JSON.stringify(current().proType)");
 run("globalThis.got=[];download=(blob,name)=>got.push({name,arrayBuffer:()=>blob.arrayBuffer()});saveProject()");
 await run('openDocs([got[0]])');await ready();
 assert.equal(run("JSON.stringify(current().proType)"),lines);
 const vf=process.env.TEST_VF||'/System/Library/Fonts/Supplemental/STIXTwoText.ttf';
 if(fs.existsSync(vf)){
  await visit();await upload('#ptUploadFile',vf);
  const axis=sel('[data-axis="wght"]');assert(axis,'axes');
  input('#ptRole','all');tap('[data-pmode="para"]');
  input('[data-axis="wght"]',632);await sel('#ptApply').onclick();
  assert(!sel('#modal').open,sel('#ptStatus')?.textContent);await ready();
  assert.equal(run('current().proType.rules.at(-1).style.weight'),632);
  const id=run('faceFor(current().proType.rules.at(-1).style.font).id');
  assert.equal(run('proAxes.axes(localFaceBytes.get("'+id+'")).length'),0);
  run("saveProject()");await run("openDocs([got[1]])");await ready();
  assert.equal(run("faceFor(current().proType.rules.at(-1).style.font).id"),id)
 }
 assert(run(`(()=>{
  const model={s:{},prev:[0,1].map(i=>({s:{},part:{d:0,i}}))};
  const weight=(i,role)=>proMatch(model,{type:'text',uid:partKey(model.prev[i].part)+'@text.2.3',role,text:'Слово',px:.1})?.weight;
  const rule=(role,w)=>({role,word:'',style:proStyle({weight:w})});
  proSet(model,rule('head',720));proSet(model.prev[1],rule('body',480));
  proSet(model.prev[1],rule('head',670));
  if(weight(0,'head')!==720||weight(1,'head')!==670||weight(1,'body')!==480)return false;
  proSet(model,rule('head',810));
  return weight(0,'head')===810&&weight(1,'head')===810&&weight(1,'body')===480
 })()`),'facing-page typography overrides');
 assert.deepEqual(bad,[]);
 console.log('Selection, styles, range, undo, archive, axis instancing OK.');
 process.exit(0)
})().catch(e=>{console.log(e.stack?.split('\n').map(s=>s.slice(0,220)).join('\n'));process.exit(1)})
