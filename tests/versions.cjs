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
// Minimal request/transaction double for Node; data survives a new book load.
// Clone writes like IndexedDB. A simulated quota abort rolls back all stores.
const tables={bytes:new Map(),heads:new Map(),states:new Map()};
let quota=false;
const factory={
 transaction(keys,mode){
  const write=mode==='readwrite';
  const local=write?Object.fromEntries(Object.entries(tables).map(([k,v])=>[k,new Map(v)])):tables;
  const tx={objectStore(name){
   const m=local[name];
   function request(result){
    const req={result:structuredClone(result)};
    queueMicrotask(()=>{
     req.onsuccess();
     if(!write||tx.stopped)return;
     if(quota){tx.error={name:'QuotaExceededError'};tx.onabort();return}
     Object.assign(tables,local);tx.oncomplete()
    });
    return req
   }
   return {
    getAll:()=>request([...m.values()]),get:id=>request(m.get(id)),
    put:(v,id)=>m.set(id,structuredClone(v)),delete:id=>m.delete(id)
   }
  },abort(){tx.stopped=true;tx.onabort()}};
  return tx
 }
};
globalThis.indexedDB={open:()=>{const req={result:factory};queueMicrotask(()=>req.onsuccess());return req}};
run(js.replaceAll('jpegThumb(sheet)','jpegThumb(sheet.realCanvas)'));
const until=async f=>{for(let i=0;i<450&&!f();i++)await new Promise(r=>setTimeout(r,35));assert(f(),'timeout '+f)};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const sel=s=>doc.querySelector(s),tap=s=>{assert(sel(s),'missing '+s);sel(s).click()};
const ready=async()=>{await until(()=>run('!!buffer&&!opening'));await wait(130)};
const paired=()=>sel('#vrA')&&!sel('#vrA').disabled&&doc.querySelectorAll('.vrArt img').every(el=>!!el.src&&!el.hidden);
const stored=kind=>[...tables.heads.values()].filter(h=>h.kind===kind);
const stateOf=h=>JSON.parse(tables.states.get(h.id));
(async()=>{
 await ready();
 run("globalThis.got=[];download=(blob,name)=>got.push({name,arrayBuffer:()=>blob.arrayBuffer()})");
 const initial=run("snapshot()"),power0=run('units[0].s.power');
 run("record(); units[0].s.power=29; units[1].s.power=61");
 await until(()=>stored('before').length===1&&stored('draft').length===1);
 const firstBefore=stored('before')[0],draft=stored('draft')[0];
 assert.equal(stateOf(firstBefore).units[0].s.power,power0);
 assert.equal(stateOf(draft).units[0].s.power,29);
 assert.equal(tables.bytes.size,1,'one PDF for all local versions');
 const persistent=run("snapshot()");
 run("openVersions()");
 await until(paired);
 assert.equal(run('snapshot()'),persistent,'comparison must not change editor');
 assert.equal(sel('#vrA').value,firstBefore.id);
 assert.equal(doc.querySelectorAll('[data-vr-page]').length,2);
 sel('#vrTitle').value='Перед акцентами';
 tap('#vrAdd');await until(()=>stored('named').length===1&&paired());
 const named=stored('named')[0];
 assert.equal(named.label,'Перед акцентами');
 assert.equal(sel('#vrA').value,named.id);
 tap('#vrExport');
 assert.equal(got[0].name,'Sdvig-Version.sdvig');
 const saved=fflate.unzipSync(new Uint8Array(await got[0].arrayBuffer()));
 assert.equal(fflate.strFromU8(saved['book.json']),tables.states.get(named.id));
 assert(Buffer.from(saved['0.pdf']).equals(fs.readFileSync('vendor/Montage.pdf')));
 sel('#vrA').value=firstBefore.id;await sel('#vrA').onchange();
 assert(!sel('#vrUsePage').disabled,'original matching spread should be available');
 tap('#vrUsePage');await ready();
 assert.equal(run('units[0].s.power'),power0);
 assert.equal(run('units[1].s.power'),61);
 tap('#undo');await ready();
 assert.equal(run('units[0].s.power'),29);
 run("record(); units[0].s.power=7");
 await until(()=>stateOf(draft).units[0].s.power===7);
 run("openVersions()");await until(paired);
 sel('#vrA').value=named.id;await sel('#vrA').onchange();
 tap('#vrUse');assert(!sel('#vrConfirm').hidden);tap('#vrYes');
 await until(()=>run('units[0].s.power===29&&!opening'));await ready();
 assert.equal(run('units[1].s.power'),61);
 assert.equal(stateOf(draft).units[0].s.power,7,'restoring a copy leaves prior draft intact');
 run("record(); units[0].s.power=43");
 await until(()=>stored('draft').some(h=>h.id!==draft.id&&stateOf(h).units[0].s.power===43));
 const secondDraft=stored('draft').find(r=>r.session!==draft.session);
 assert.equal(stateOf(secondDraft).units[0].s.power,43);
 assert.equal(tables.bytes.size,1);
 quota=true;
 run("record(); units[0].s.power=21");
 await until(()=>sel('#saveFile').title.includes('Мало места'));
 assert.equal(stateOf(secondDraft).units[0].s.power,43,'quota failure preserves previous draft');
 quota=false;
 run("record(); units[0].s.power=22");
 await until(()=>stateOf(secondDraft).units[0].s.power===22);
 for(let j=0;j<14;j++)await run("versionCheckpoint('Серия')");
 assert.equal(stored('before').filter(h=>h.session===secondDraft.session).length,12);
 assert(tables.heads.has(named.id));
 run('openVersions()');await until(paired);
 sel('#vrProject').value=draft.session;await sel('#vrProject').onchange();
 sel('#vrA').value=named.id;await sel('#vrA').onchange();
 tap('#vrDelete');assert(!sel('#vrConfirm').hidden);tap('#vrYes');
 await until(()=>!tables.heads.has(named.id)&&paired());
 assert.equal(tables.bytes.size,1,'deleting one version retains shared source');
 assert.deepEqual(bad,[]);
 console.log('Local drafts, atomic storage failure, shared binary store, snapshots, comparison, restoration and isolated sessions passed.');
 process.exit(0)
})().catch(e=>{console.log(String(e.stack).slice(0,850));if(sel('#vrHint'))console.log(sel('#vrHint').textContent);process.exit(1)})
