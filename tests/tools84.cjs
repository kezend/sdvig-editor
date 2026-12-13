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
 const load=async(button,path)=>{
  tap(button);assert(sel('#headingUpload #bulkUploadHead'));assert(!sel('#bulkOptions #bulkUploadHead'));
  assert.equal(sel('#bulkScope').value,'book');
  const menu=sel('#bulkHead'),file=sel('#bulkUploadHeadFile');
  const action=menu.querySelector('option').value;
  assert(menu.querySelector('option').textContent.includes('Загрузить свой шрифт'));
  assert.equal(menu.value,'');
  let calls=0;
  file.click=()=>calls++;
  input('#bulkHead',action);
  assert.equal(calls,1);assert.equal(menu.value,'');
  assert(sel('#bulkApply').disabled);
  // Emulate a browser that prevents pickers from native select events.
  file.showPicker=()=>{throw Error('NotAllowedError')};
  input('#bulkHead','Manrope');
  input('#bulkHead',action);
  assert(!file.hidden);assert.equal(menu.value,'Manrope');
  await file.onchange({target:{files:[]}});
  assert.equal(menu.value,'Manrope');
  await file.onchange({target:{files:[{name:'bad.ttf',arrayBuffer:async()=>new ArrayBuffer(12)}]}});
  assert(sel('#bulkUploadHeadStatus').classList.contains('warning'));
  assert.equal(menu.value,'Manrope');
  file.showPicker=()=>calls++;
  input('#bulkHead',action);
  assert.equal(calls,2);
  const loading=upload('#bulkUploadHeadFile',path);
  assert(sel('#bulkApply').disabled);assert(sel('#bulkReview').disabled);
  await loading;
  const family=sel('#bulkHead').value;
  assert.notEqual(family,'Manrope');
  assert.equal(menu.querySelector('option').value,action);
  input('#bulkHead',action);assert.equal(menu.value,family);assert.equal(calls,3);
  assert.equal([...menu.querySelectorAll('option')].filter(o=>o.value===family).length,1);
  assert(family,sel('#bulkUploadHeadStatus').textContent);
  await until(()=>!sel('#bulkApply').disabled);
  await submit();await frame();
  assert(run('units.every(u=>u.s.headFamily==='+JSON.stringify(family)+'&&u.s.applyHead)'));
  return family
 };
 const body=run('current().s.bodyFamily');
 const originalBody=stock().filter(q=>q.role==='body').map(q=>q.font);
 const family=await load('#allHeadings','vendor/fonts/Forum-400.ttf');await ready();
 assert.equal(body,run('current().s.bodyFamily'));
 assert(stock().filter(q=>q.role==='body').every(q=>originalBody.includes(q.font)));
 assert(stock().some(q=>q.type==='text'&&q.role==='head'&&q.font===family));
 const before=run('liveScene(current(),buffer).items');
 const ink=q=>q.type==='text'&&['#ed0906','#b82821'].includes(q.color);
 assert(before.some(ink));
 tap('#redToBlack');
 let after=run('liveScene(current(),buffer).items');
 assert(!after.some(ink));assert(after.some(q=>q.type==='text'&&q.color==='#000000'));
 assert.equal(after.filter(q=>q.type==='text').length,before.filter(q=>q.type==='text').length);
 assert(before.filter(q=>q.type==='image'&&q.uid).every(x=>after.some(y=>y.uid===x.uid&&y.bitmap.width===x.bitmap.width)));
 tap('#redToBlack');assert(run('liveScene(current(),buffer).items').some(ink));
 tap('#pageInks');input('#inkScope','left');tap('#makeBlack');after=run('liveScene(current(),buffer).items');
 assert(after.some(ink)&&after.some(q=>q.type==='text'&&q.color==='#000000'));
 tap('#undo');await ready();
 tap('#shuffleLayout');const form1=run('randomFormName(st())');assert(form1);
 tap('#shuffleLayout');assert.notEqual(form1,run('randomFormName(st())'));tap('#restoreLayout');
 run("changeView('grid')");await frame();
 const second=await load('#bookHeadings','vendor/Onest-Regular.ttf');assert.notEqual(family,second);
 tap('#bookInks');assert.equal(sel('#inkScope').value,'book');
 checkIt('#inkSafe',true);tap('#makeBlack');
 assert(run("units.every(u=>u.s.protectPhotos&&u.s.swaps?.some(redSwap))"));
 run("globalThis.got=[];download=(blob,name)=>got.push({name,arrayBuffer:()=>blob.arrayBuffer()});saveProject()");
 await until(()=>got.length);await run('openDocs([got[0]])');await ready();
 assert.equal(run('st().headFamily'),second);assert(run("units.every(u=>u.s.protectPhotos&&u.s.swaps?.some(redSwap))"));
 tap('#export');assert(sel('#outLossless').checked);input('#quality',96);await submit();
 assert.equal(got.length,2);assert(/pdf$/.test(got[1].name));
 const pdf=await PDFEngine.open(new Uint8Array(await got[1].arrayBuffer())),sheet=await pdf.render(0,1000);
 assert(sheet.lines.length>15);await pdf.close();
 if(fs.existsSync('Sdvig-Preview.pdf')){
  globalThis.guideData=fs.readFileSync('Sdvig-Preview.pdf');
  await run("openDocs([{data:guideData,name:'Sdvig-Preview.pdf'}])");
  tap('#rebuildGuide');await until(()=>run('!opening&&units.length===31'));
  assert(run('units[0].s.keep'));
 }
 assert.deepEqual(bad,[]);console.log('Both heading importers, roles, shuffle, scope, substitutions, saved fonts, PDF export and editable guide verified');process.exit(0)
})().catch(e=>{console.log(e.stack?.slice(-800));process.exit(1)})
