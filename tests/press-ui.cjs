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
 const trim=run('JSON.stringify(units)');
 run("globalThis.got=[];download=(blob,name)=>got.push({name,arrayBuffer:()=>blob.arrayBuffer()})");
 tap('#pressOpen');
 assert.equal(sel('#ppScope').value,'all');
 assert.equal(sel('#pp-top').value,3);
 input('#pp-top',4.5);assert.equal(sel('#pp-inner').value,4.5);
 tap('#ppLock');input('#pp-inner',0);assert.equal(sel('#pp-outer').value,4.5);
 checkIt('#pp-show',true);checkIt('#pp-marks',true);
 input('#ppScope','current');
 assert(sel('#ppCount').textContent.includes('2'));
 checkIt('#pp-wide',false);assert(sel('#ppCount').textContent.includes('1'));
 checkIt('#pp-wide',true);
 tap('#ppNext');assert.equal(sel('#ppPage').value,2);
 tap('#ppPrev');tap('#ppVisibility');assert.equal(sel('#ppOverlay').innerHTML,'');
 tap('#ppVisibility');assert(sel('#ppOverlay').innerHTML.includes('rect'));
 tap('[data-pp-tab="detail"]');input('#pp-minPt',9);checkIt('#pp-black',true);
 tap('#ppRemember');assert.equal(run('pressProfile.minPt'),9);
 assert(!sel('#pressGuides').hidden);
 assert.equal(run('JSON.stringify(units)'),trim);
 tap('#undo');await ready();assert.equal(run('pressProfile.minPt'),8);
 tap('#redo');await ready();assert.equal(run('pressProfile.inner'),0);
 tap('#saveFile');assert.equal(got.length,1);
 await run('openDocs([got[0]])');await ready();
 assert.equal(run('pressProfile.minPt'),9);
 assert.equal(run('pressProfile.marks'),true);
 tap('#export');tap('#pressLink');
 assert.equal(sel('#ppScope').value,'current');assert.equal(sel('#pp-inner').value,0);
 await frame();
 await until(()=>!sel('#ppThumb').hidden||sel('#ppWait').textContent.includes("удалось"));assert(!sel('#ppThumb').hidden,sel('#ppWait').textContent);
 await sel('#ppBuild').onclick();
 assert.equal(sel('#ppBuild').textContent,'Скачать PDF',sel('#ppStatus').textContent);
 assert(sel('#pp-notes').textContent.includes('Лист'));
 assert(sel('#ppCount').textContent.includes('PDF'));
 await until(()=>!sel('#ppThumb').hidden);
 tap('#ppTrim');assert.equal(sel('#ppOverlay').innerHTML,'');assert(parseFloat(sel('#ppThumb').style.width)>100);
 tap('#ppTrim');assert.equal(sel('#ppThumb').style.width,'100%');
 tap('#ppBuild');tap('#ppRemember');
 assert.equal(got[1].name,'Sdvig-Print.pdf');assert.equal(got[2].name,'Sdvig-Check.txt');
 const pdf=await PDFLib.PDFDocument.load(await got[1].arrayBuffer());
 assert.equal(pdf.getPageCount(),2);
 assert(Math.abs(pdf.getPage(0).getTrimBox().x-12.5*72/25.4)<.001);
 assert(Math.abs(pdf.getPage(1).getTrimBox().x-8*72/25.4)<.001);
 tap('[data-pp-page]');tap('[data-pp-fix]');assert(!sel('#modal').open);
 assert.deepEqual(bad,[]);
 console.log('Settings, spread count, undo, project, proof PDF, preflight notes and editor navigation OK.');
 process.exit(0)
})().catch(e=>{console.log(e.stack?.slice(0,1050));process.exit(1)})
