const fs=require('fs'),vm=require('vm'),assert=require('assert');
const {parseHTML}=require('linkedom');
const {createCanvas,GlobalFonts}=require('./runtime.cjs');
GlobalFonts.registerFromPath('vendor/Onest-Regular.ttf','Onest');
const html=fs.readFileSync('Sdvig.html','utf8'), doc=parseHTML(html).document,native=globalThis.document.createElement.bind(globalThis.document);
const win=doc.defaultView;
globalThis.document=doc;
globalThis.addEventListener=()=>{};
globalThis.ResizeObserver=class{observe(){}};
globalThis.IntersectionObserver=class{constructor(f){this.f=f}observe(e){this.f([{target:e,isIntersecting:true}])}unobserve(){}disconnect(){}};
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
(async()=>{
 await ready();
 console.log('opened',run('units.length'),sel('#name').textContent,sel('#nOn').textContent);
 fs.writeFileSync('build/initial.jpg',sel('#sheet').toBuffer('image/jpeg',90));
 tap('#ref-b');assert.equal(doc.querySelectorAll('[data-choice]').length,48);
 assert(!sel('[data-choice="40"]')&&!sel('[data-choice="59"]'));
 input('#choiceSearch','Разговор');assert(!sel('[data-choice="60"]').hidden);
 tap('[data-choice="60"]');assert.equal(run('st().b'),60);
 tap('#ref-b');tap('[data-choice="6"]');input('#blend',67);input('#power',135);
 await frame();assert.equal(run('st().b'),6);assert.equal(run('st().mix'),67);tap('#variant');assert.equal(run('saved.length'),1);
 tap('#stages');
 await until(()=>doc.querySelectorAll('[data-stage][data-done="1"]').length===11);
 assert.equal(run('st().power'),135);
 tap('[data-stage="20"]');await frame();assert.equal(run('st().power'),20);
 tap('#undo');await ready();assert.equal(run('st().power'),135);
 tap('#stages');tap('#dismiss');await frame();assert(!sel('#modal').open);
 tap('#compare');assert(!sel('#before').hidden);tap('#compare');
 tap('[data-filter="all"]');tap('[data-gr="4"]');input('[data-k="rip"] input[type=range]',78);
 assert.equal(run('st().v.rip'),78);
 tap('#paper');input('#size','A5');input('#stock','vellum');input('#show',57);await submit();await ready();console.log(run('st().size'),run('st().paper'));assert.deepEqual(run('st().size'),[296,210]);
 tap('#layout');input('#op','split');await submit();await ready();assert.equal(run('units.length'),9);
 tap('#layout');input('#op','join');await submit();await ready();assert(run('current().right'));
 tap('#undo');await ready();assert.equal(run('units.length'),9);tap('#redo');await ready();assert.equal(run('units.length'),8);
 tap('#batch');input('#spreadMode','mix');await submit();await frame();console.log('gallery',doc.querySelectorAll('.card').length);assert.equal(run('view'),'grid');assert.equal(run('units[7].s.mix'),100);
 tap('[data-view="saved"]');tap('[data-x="0"]');await ready();
 assert.equal(run('st().mix'),67);
 run('globalThis.got=[];download=(b,n)=>got.push([b,n]);saveProject()');
 let [file,n]=globalThis.got[0];console.log(n,file.size);
 await run('openDocs([{name:got[0][1],arrayBuffer:()=>got[0][0].arrayBuffer()}])');await ready();
 assert.equal(run('st().mix'),67);
 tap('#export');input('#quality',96);await submit();assert.equal(globalThis.got.length,2);console.log(globalThis.got[1][1],globalThis.got[1][0].size);
 fs.writeFileSync('build/exported.pdf',new Uint8Array(await globalThis.got[1][0].arrayBuffer()));
 await run('go(3)');await ready();tap('#reset');tap("#allstyles");tap('[data-edition="15"]');await frame();
 console.log('errors',bad);process.exit(bad.length?1:0)
})().catch(e=>{err(String(e),String(e.stack).slice(0,780),sel('#modal')?.textContent.slice(0,100));process.exit(1)})
