const fs=require('fs'),vm=require('vm'),assert=require('assert');
const {parseHTML}=require('linkedom');
const {createCanvas,GlobalFonts}=require('../tests/runtime.cjs');
GlobalFonts.registerFromPath('vendor/Onest-Regular.ttf','Onest');
const html=fs.readFileSync(process.env.LOCK_TEST_FILE||'Sdvig.html','utf8');
const doc=parseHTML(html).document,native=globalThis.document.createElement.bind(globalThis.document);
const win=doc.defaultView;
globalThis.document=doc;
globalThis.addEventListener=()=>{};
globalThis.ResizeObserver=class{observe(){}};
globalThis.IntersectionObserver=class{constructor(f){this.f=f}observe(e){}unobserve(){}disconnect(){}};
doc.fonts={load:()=>Promise.resolve()};
win.HTMLElement.prototype.scrollIntoView=()=>{};
win.HTMLElement.prototype.select=()=>{};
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

(async()=>{
 await ready();
 // Select an entire multi-line block. Source copy and glyph runs should
 // survive both reroll and full reflow even when the line count changes.
 const snap=()=>run("liveScene(current(),buffer).items.filter(q=>q.locked).map(q=>[q.uid,q.text,q.font,q.color,q.x,q.y,q.w,q.h,q.angle,q.bitmap?.width,q.bitmap?.height]).sort()");
 const photo=()=>run("liveScene(current(),buffer).items.find(q=>q.uid&&q.type==='image').bitmap.toDataURL('image/png')");
 const before=photo();
 const blockIndex=run("textLeaves(current(),buffer)[0].blocks.findIndex(b=>b.rows.length>=3)");
 assert(blockIndex>=0);
 tap('#liveLayers');tap('[data-pin-layer="'+blockIndex+'"]');
 assert.equal(sel('[data-pin-layer="'+blockIndex+'"]').getAttribute('aria-pressed'),'true');
 tap('[data-layer-tab="photos"]');tap('[data-pin-layer="0"]');tap('#dismiss');
 assert.equal(run('current().pins.length'),2);
 assert(run('current().pins[0].rows.length>=3'));
 assert(run("isPinnedBlock(current(),current(),current().pins[0].rows[1])"));
 assert.equal(photo()===before,true,'pinning itself should preserve the image pixels');
 const fixed=snap();assert(fixed.length>=3);
 run('selectEdition(61)');assert.deepEqual(snap(),fixed);
 tap('#shuffleLayout');assert(run('st().variant'));assert.deepEqual(snap(),fixed);
 run('chooseSide(0);selectEdition(39);chooseSide(1);selectEdition(40)');
 assert.deepEqual(snap(),fixed,'virtual split should keep the source block and photograph');
 run('chooseSide(null);selectEdition(61)');
 tap('#lockPage');await ready();
 assert(run('isUnitLocked(units[0])'));
 const locked=run('JSON.stringify(current())');
 assert(sel('#random').disabled);
 run('selectEdition(32);shuffleLayouts(shuffleGalleryScope())');
 assert.equal(run('JSON.stringify(current())')===locked,true);
 assert(run('units.slice(1).some(a=>a.s.variant)'));
 tap('#allHeadings');input('#bulkHeadSpace',19);await submit();await ready();
 assert.equal(run('units[1].s.headSpace'),19);
 assert.equal(run('JSON.stringify(current())')===locked,true);
 tap('#batch');fields('#seriesTarget','all');fields('#spreadMode','step');fields('#weak',5);fields('#increment',10);
 assert(sel('#seriesInfo').textContent.includes('Защищено'));
 await submit();
 assert.equal(run('units[1].s.power'),15,'series should retain the original indices');
 assert.equal(run('JSON.stringify(units[0])')===locked,true);
 tap('[data-lock-page="0"]');assert(!run('isUnitLocked(units[0])'));
 tap('[data-lock-page="1"]');assert(run('isUnitLocked(units[1])'));
 run("index=0;changeView('edit')");await ready();
 tap('#allHeadings');input('#bulkHeadSpace',31);await submit();await ready();
 assert.equal(run('units[0].s.headSpace'),31);
 assert.equal(run('units[1].s.headSpace'),19);
 assert.deepEqual(snap(),fixed);
 run("globalThis.got=[];download=(blob,name)=>got.push({name,arrayBuffer:()=>blob.arrayBuffer()});saveProject()");
 await until(()=>got.length);await run('openDocs([got[0]])');await ready();
 assert(run('isUnitLocked(units[1])'));assert.deepEqual(snap(),fixed);
 run('openLocks()');tap('[data-free-layer="0"]');tap('#dismiss');assert.equal(run('current().pins.length'),1);
 tap('#undo');await ready();assert.deepEqual(snap(),fixed);
 tap('#elements');tap('#textAdd');tap('#pinObject');
 assert(run('current().pins.some(a=>a.key.startsWith("manual@"))'));
 const withText=snap();assert(withText.length>fixed.length);
 run('selectEdition(13)');assert.deepEqual(snap(),withText);
 assert.deepEqual(bad,[]);
 console.log('Lock checks passed · paragraph plus photo, added text, random, batch, series, gallery, project, undo');process.exit(0)
})().catch(e=>{console.log(e.stack?.slice(-950));process.exit(1)})
