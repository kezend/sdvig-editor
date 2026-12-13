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
 run("globalThis.got=[];download=(blob,name)=>got.push({name,arrayBuffer:()=>blob.arrayBuffer()})");
 const n=run('units.length'),orig=run('pubRefreshIndex().faces.length');
 const open=k=>{tap('#pubOpen');assert.equal(doc.querySelectorAll('[data-pub]').length,19);tap('[data-pub="'+k+'"]')};
 for(const route of ['pairs','locks','cover','versions','timeline','press','search','check']){
  open(route);assert(sel('#pubBack'),route);tap('#pubBack');assert(sel('#pubTools'),route);tap('#dismiss')
 }
 open('widows');input('#pubMinimum',3);await submit();assert.equal(run('publication.widows'),3);
 open('order');input('#pubQty',2);tap('#pubInsert');tap('#pubApplyOrder');await ready();
 assert.equal(run('units.length'),n+2);assert.equal(run('current().special'),'blank');
 assert.equal(run('pubIndex().faces.length'),orig+2);assert.equal(await run('raw(current(),180).then(f=>f.lines.length)'),0);
 tap('#undo');await ready();assert.equal(run('units.length'),n);tap('#redo');await ready();
 open('masters');input('#pubTemplate','lines');input('#pubMtop','{книга} / {номер}');input('#pubMbook','Проверка');
 tap('[data-mtab=paging]');checkIt('#pubNums',true);input('#pubNumberStyle','01');tap('#pubAssign');await ready();
 assert.equal(run('publication.master'),'lines');assert.equal(run('pubPage(3)'),'03');
 assert.equal(run("pubFurnish(current(),dimensions(current())).length"),0);
 assert(run("pubFurnish(units[0],dimensions(units[0])).some(q=>q.text==='Проверка / 02')"));
 const foil=run("publicationScene(units[0],{},{items:[{type:'text',uid:'sheet#old',text:'40',x:.016,y:.97,h:.02,w:.02,px:.018,role:'accent'},{type:'text',uid:'sheet#kept',text:'100',x:.06,y:.2,h:.1,w:.4,px:.12,role:'accent'}]}).items.map(q=>q.uid)");
 assert(!foil.includes('sheet#old')&&foil.includes('sheet#kept'),'replace decorative folios while keeping expressive numerals');
 open('masters');input('#pubTemplate','band');input('#pubScope','range');input('#pubRanges','2');tap('#pubAssign');await ready();
 assert.equal(run('pubParts(units[0])[1].master.id'),'band');
 assert.equal(run('pubParts(units[0])[0].master.id'),'lines');
 open('toc');await until(()=>!sel('#pubScan').disabled);
 const auto=doc.querySelectorAll('.pubEntry').length;assert(auto>0,'automatic titles');
 tap('#pubTclear');input('#pubTtarget',1);input('#pubTtitle','Пролог');tap('#pubTadd');
 input('#pubTtarget',5);input('#pubTtitle','Вторая глава');tap('#pubTadd');
 tap('#pubTgo');await ready();assert.equal(run('current().special'),'toc');
 assert.deepEqual(run('pubContents().map(q=>q.idx)'),[2,6]);
 assert(run('pubFurnish(current(),dimensions(current())).some(q=>q.text==="Вторая глава")'));
 open('order');tap('[data-order="1"] [data-down]');tap('#pubApplyOrder');await ready();
 assert.deepEqual(run('pubContents().map(q=>q.idx)'),[3,6]);
 const originalMarks=run("pubFurnish(current(),dimensions(current())).map(q=>q.text)");
 tap('#lockPage');await ready();
 assert.deepEqual(run("pubFurnish(current(),dimensions(current())).map(q=>q.text)"),originalMarks);
 tap('#saveFile');assert.equal(got.length,1);
 await run('openDocs([got[0]])');await ready();
 assert.equal(run('units.length'),n+3);
 assert.deepEqual(run("pubFurnish(current(),dimensions(current())).map(q=>q.text)"),originalMarks);
 assert.deepEqual(run('pubContents().map(q=>q.idx)'),[3,6]);
 assert.equal(run('pubParts(units[2])[1].master.id'),'band');
 assert.equal(run('publication.widows'),3);
 const bytes=await run("(async()=>{const art=await exportArt(units.slice(0,5).map((u,i)=>({u,i})),'pdf',100,false,()=>{},{lossless:true});return new Uint8Array(await art.blob.arrayBuffer())})()");
 const pdf=await PDFLib.PDFDocument.load(bytes);assert.equal(pdf.getPageCount(),5);
 assert(pdf.getPage(0).node.Annots()?.size()>=4,'links to both spreads');
 const check=await run('PDFEngine').open(bytes);
 assert((await check.lines(0)).some(t=>t.text.includes('Пролог')));
 assert(!(await check.lines(1)).length);
 open('toc');tap('#pubTdelete');await ready();
 assert.equal(run('units.length'),n+2);
 assert.deepEqual(bad,[]);
 console.log('Masters, folios, template ranges, blank leaves, '+auto+' headings, links, order and restore OK.');
 process.exit(0)
})().catch(e=>{console.log(e.stack?.split('\n').map(s=>s.slice(0,220)).join('\n'));process.exit(1)})

