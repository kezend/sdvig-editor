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
 assert(sel('#glueToggle').checked);assert(!sel('#noDupToggle').checked);
 assert(accents().length>80);
 const builtins=run('families.length');
 const complete=rows(),n=photo(),initial=run('renderLiveScene(liveScene(current(),buffer),870).toBuffer("image/png")');
 checkIt('#noDupToggle',true);
 const no=run('renderLiveScene(liveScene(current(),buffer),870).toBuffer("image/png")');
 fs.writeFileSync('build/clean82.png',no);
 assert.equal(accents().length,0);assert.deepStrictEqual(rows(),complete);assert.equal(n,photo());
 assert(!initial.equals(no));assert(!run('units[1].s.noDup'));
 tap('#undo');await ready();assert(initial.equals(run('renderLiveScene(liveScene(current(),buffer),870).toBuffer("image/png")')));
 tap('#redo');await ready();assert.equal(accents().length,0);
 checkIt('#glueToggle',false);assert.equal(run('st().glue'),false);
 tap('#allstyles');tap('[data-edition="4"]');
 assert.equal(run('st().glue'),false);assert(run('st().noDup'));
 assert.equal(accents().length,0);
 tap('#allstyles');tap('[data-edition="1"]');checkIt('#glueToggle',true);
 tap('#typeButton');
 await upload('#tpUploadFile','vendor/fonts/Manrope-800.ttf');
 assert(sel('#tpApplyHead').checked);assert(!sel('#tpApplyBody').checked);
 const head=sel('#tpFaceLine strong').textContent;assert(run("customFamilies()").includes(head));
 tap('#tpTabs [data-role="body"]');
 await upload('#tpUploadFile','vendor/fonts/Literata-400.ttf');
 const body=sel('#tpFaceLine strong').textContent;
 assert(sel('#tpApplyBody').checked);assert.notEqual(head,body);
 assert.equal(sel('#tpRight').querySelectorAll('[data-family]').length,builtins+2);
 input('#tpScope','book');await submit();await frame();
 assert(run("units.every(u=>u.s.applyHead&&u.s.applyBody)"));
 assert.equal(run('st().headFamily'),head);assert.equal(run('st().bodyFamily'),body);
 assert(stock().some(l=>l.role==='head'&&l.font===head));
 assert(stock().some(l=>l.role==='body'&&l.font===body));
 run("globalThis.got=[];download=(blob,name)=>got.push({name,arrayBuffer:()=>blob.arrayBuffer()});saveProject()");
 const archive=fflate.unzipSync(new Uint8Array(await got[0].arrayBuffer()));
 assert.equal(Object.keys(archive).filter(f=>f.endsWith('.font')).length,2);
 await run('openDocs([got[0]])');await ready();
 assert(run('st().glue&&st().noDup'));assert.equal(accents().length,0);
 assert.equal(run('st().headFamily'),head);assert.equal(run('st().bodyFamily'),body);
 const output=await run("exportArt([{u:current(),i:index}],'pdf',96,false)");
 const bytes=new Uint8Array(await output.blob.arrayBuffer());
 const pdf=await PDFEngine.open(bytes),sheet=await pdf.render(0,1060);
 const extract=sheet.lines.map(q=>q.text).join(' ').replace(/\s+/gu,'');
 for(const [key,t] of rows())assert(extract.includes(t.replace(/\s+/gu,'')),key+' '+t);
 assert.equal(extract.split('Поле').length,2);
 assert.equal(sheet.images.length,n+1);
 await pdf.close();
 tap('#multiEdit');await upload('#bulkUploadHeadFile','vendor/Onest-Regular.ttf');
 const uploadHead=sel('#bulkHead').value;assert(uploadHead.startsWith('Onest'));
 const bodyMenu=sel('#bulkBody'),headMenu=sel('#bulkHead');
 assert.equal(bodyMenu.value,'');assert.equal(headMenu.value,uploadHead);
 assert([...bodyMenu.querySelectorAll('option')].some(o=>o.value===uploadHead));
 const cmd=bodyMenu.querySelector('option');
 assert(cmd.textContent.includes('Загрузить свой шрифт'));
 let opened=0;sel('#bulkUploadBodyFile').showPicker=()=>opened++;
 input('#bulkBody',cmd.value);assert.equal(opened,1);assert.equal(bodyMenu.value,'');
 const drop=new win.Event('drop',{bubbles:true,cancelable:true});
 const path='vendor/fonts/Forum-400.ttf';
 drop.dataTransfer={files:[{name:path,arrayBuffer:async()=>new Uint8Array(fs.readFileSync(path)).buffer}]};
 bodyMenu.dispatchEvent(drop);
 assert(drop.defaultPrevented);
 await until(()=>bodyMenu.value.startsWith('Forum'));
 assert.equal(headMenu.value,uploadHead);
 const uploadBody=sel('#bulkBody').value;assert(uploadBody.startsWith('Forum'));
 input('#bulkScope','book');input('#bulkGlue','off');await until(()=>!sel('#bulkApply').disabled);await submit();
 await ready();
 for(const s of run('units.map(u=>u.s)')){
  assert.equal(s.headFamily,uploadHead);assert.equal(s.bodyFamily,uploadBody);assert.equal(s.glue,false)
 }
 assert.deepEqual(bad,[]);
 console.log('UI controls, undo, custom type, saved project, PDF copy, one instance per source and book typography OK');
 process.exit(0)
})().catch(e=>{console.log(e.stack?.slice(-660));process.exit(1)})

