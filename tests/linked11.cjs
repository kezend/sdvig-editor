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
 const open=async(focus='')=>{
  await run('openProType('+focus+')');
  await until(()=>sel('#ptInfo').textContent.includes('Абзацев'))
 };
 const apply=async()=>{
  await sel('#ptApply').onclick();
  if(sel('#bulkReview11'))tap('#brApply11');
  await ready()
 };
 const update=(id,value)=>{
  input(id,value);sel(id).dispatchEvent(new win.Event('input',{bubbles:true}))
 };
 const n=run('units.length');assert(n>2);
 await open();
 input('#ptScope','book');input('#ptRole','body');update('#ptSize',13);
 tap('#ptSave');input('#ptName','Основной');tap('#ptStore');
 assert.equal(sel('#ptShelf').value,'0');assert(!sel('#ptLinkCard').hidden);
 await sel('#ptApply').onclick();assert(sel('#bulkReview11'));
 assert(!run('current().proType'));tap('#brApply11');await ready();
 assert(run('units.every(u=>u.proType.rules[0].style.pt===13&&u.proType.rules[0].styleId===publication.typeShelf[0].id)'));
 const key=run("liveScene(current(),buffer).items.find(q=>q.type==='text'&&q.uid&&q.role==='body').uid");
 const focus=JSON.stringify({uid:key,role:'body'});
 await open(focus);assert.equal(sel('#ptRole').value,'keys');
 assert.equal(sel('#ptShelf').value,'0');
 update('#ptTracking',4.5);await apply();
 assert.equal(run('current().proType.rules.at(-1).style.track'),4.5);
 await open();
 assert.equal(sel('#ptLinkedCount').textContent,'Связано макетов · '+n);
 tap('#ptEditMaster');assert.equal(+sel('#ptTracking').value,0);
 update('#ptSize',14);update('#ptTracking',1.5);
 await sel('#ptApply').onclick();
 assert(sel('#bulkReview11'));
 tap('#brBack11');await frame();
 assert.equal(run('publication.typeShelf[0].style.pt'),13);
 assert.equal(+sel('#ptSize').value,14);
 await sel('#ptApply').onclick();
 const ex=sel('[data-br-check="1"]');assert(ex);ex.checked=false;ex.onchange();
 tap('#brApply11');await ready();
 assert(run('publication.typeShelf[0].style.pt===14'));
 assert(run('units[1].proType.rules[0].style.pt===13&&!units[1].proType.rules[0].styleId'));
 assert(run('units[2].proType.rules[0].style.pt===14&&units[2].proType.rules[0].style.track===1.5'));
 assert(run('current().proType.rules.at(-1).style.track===4.5&&current().proType.rules.at(-1).style.pt===14'));
 tap('#undo');await ready();assert(run('units[1].proType.rules[0].styleId&&publication.typeShelf[0].style.pt===13'));
 tap('#redo');await ready();assert(run('publication.typeShelf[0].style.pt===14'));
 run('globalThis.got=[];download=(blob,name)=>got.push({name,arrayBuffer:()=>blob.arrayBuffer()});saveProject()');
 await run('openDocs([got[0]])');await ready();
 assert(run('units[2].proType.rules[0].styleId===publication.typeShelf[0].id'));
 await open(focus);assert(!sel('#ptUnlink').hidden);await sel('#ptUnlink').onclick();await ready();
 assert(run('!current().proType.rules.at(-1).styleId&&current().proType.rules.at(-1).style.track===4.5'));
 assert(run(`(()=>{
  const report=publication.typeShelf[0],style=report.style;
  const u={s:{},proType:{rules:[],pairs:{}},textEdits:[{rows:[7],size:12,lines:{0:{color:'#cc2200'}}}]};
  const q={uid:'d@text.7.0',blockId:7,type:'text',rowNo:0,role:'body',px:.02,text:'Слово'};
  const t={role:'body',word:'',styleId:report.id,style};
  proSet(u,t);rebaseStyle11(u,report,{...style,pt:15,ink:'#ff6699'});
  if(proMatch(u,q).pt!==0||proMatch(u,q).ink!=='')return false;
  if(proMatch(u,{...q,rowNo:1}).ink!=='#ff6699')return false;
  u.locked=true;rebaseStyle11(u,report,{...style,pt:18});
  if(u.proType.rules[0].style.pt!==15)return false;
  const detached=readTypeShelf([{name:'архив',style}]);return detached[0].id&&detached[0].style.pt===style.pt
 })()`));
 assert.deepEqual(bad,[]);
 console.log('Linked styles, scope, exclusions, overrides, detaching, undo, archive and locks verified.');
 process.exit(0)
})().catch(e=>{console.log(e.stack?.split('\n').map(s=>s.slice(0,220)).join('\n'));process.exit(1)})
