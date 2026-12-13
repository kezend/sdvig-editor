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
globalThis.IntersectionObserver=class{constructor(f){this.f=f}observe(e){this.f([{target:e,isIntersecting:true}])}unobserve(){}disconnect(){}};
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
 const gallery=async()=>await until(()=>doc.querySelectorAll('#trTiles [data-rendered]').length===12);
 const shot=n=>sel('[data-tr-pick="'+n+'"] img').src;
 const base=run('JSON.stringify(current().s)');
 const native=()=>{
  assert(run("current().alt.book&&current().alt.fault"));
  const items=run('liveScene(current(),buffer).stock');
  assert(items.some(q=>q.liveName==='orn-12-end-title'&&q.px>.22));
  assert(items.some(q=>q.liveName?.includes('rail-')&&q.angle===-90));
  assert(items.some(q=>q.liveName?.includes('echo-')&&q.stroke));
  assert(items.some(q=>q.printBacking));
  assert(!items.some(q=>q.liveName?.startsWith('form-')))
 };
 tap('#treeQuick');await gallery();
 assert.equal(doc.querySelectorAll('[data-tr-flag]').length,7);
 assert(!sel('[data-tr-flag="6"]').checked);
 assert.equal(doc.querySelectorAll('[data-rendered=failed]').length,0);
 assert.equal(new Set(Array.from({length:12},(_,i)=>shot(i+1))).size,12);
 tap('[data-tr-pick="6"]');tap('[data-tr-star="6"]');
 const first=shot(6);
 for(const n of [0,2,3,5,6])checkIt('[data-tr-flag="'+n+'"]',false);
 tap('#trBranch');await gallery();
 assert.equal(new Set(Array.from({length:12},(_,i)=>shot(13+i))).size,12);
 tap('[data-tr-pick="16"]');tap('#trView');
 await until(()=>!sel('#trZoom img').hidden);tap('#trView');
 tap('#trApply');await ready();
 assert.equal(run("current().tree.active"),16);
 native();
 assert.equal(run("JSON.stringify(current().s)"),base);
 assert.deepEqual(run("treeAncestors(current().tree,2)"),[6]);
 assert.deepEqual(run("current().tree.stars"),[6]);
 assert(run("[0,2,3,5,6].every(k=>current().alt.keys[k]===treeNode(current().tree,6).keys[k])"));
 assert(run("current().alt.keys[1]!==treeNode(current().tree,6).keys[1]"));
 assert(run("liveScene(current(),buffer).items.some(q=>q.uid?.includes('@text.'))"));
 tap('#undo');await ready();assert(!run("current().tree"));tap('#redo');await ready();
 tap('#saveFile');await run('openDocs([got[0]])');await ready();
 assert.equal(run("current().tree.active"),16);
 native();
 assert.deepEqual(run("current().alt"),run("treeNode(current().tree,16)"));
 tap('#treeQuick');tap('#trStars');await until(()=>shot(6));assert.equal(shot(6),first);
 tap('#trBranch');tap('#trSave');
 assert.equal(run('current().tree.batches.length'),3);
 assert.equal(run('current().tree.active'),16);
 tap('#treeQuick');tap('[data-tr-step="0"]');tap('#trApply');await ready();
 assert(!run("current().alt"));assert.equal(run("current().tree.batches.length"),3);
 run('current().s.power=27');tap('#treeQuick');tap('#trFresh');await gallery();
 const last=+sel('[data-tr-pick]').dataset.trPick;
 tap('[data-tr-pick="'+last+'"]');tap('#trApply');await ready();
 assert.equal(run('current().s.power'),27);
 const widths=run("current().tree.batches.at(-1).rolls.map(alt=>liveScene({...current(),alt},buffer).items.filter(q=>q.uid?.includes('@text.')).map(q=>[q.x,q.y,q.text].join('/')).join('#'))");
 assert.equal(new Set(widths).size,12);
 const bytes=await run("(async()=>{const art=await exportArt([{u:current(),i:index}],'pdf',96,false,()=>{},{lossless:true});return new Uint8Array(await art.blob.arrayBuffer())})()");
 const parsed=await run("PDFEngine").open(bytes);assert((await parsed.lines(0)).length>6);
 const frozen=run("(()=>{const u=current(),t=u.tree; const parent=treeNode(t,t.active); const n=treeGrow(t,t.active,[true,false,false,false,false,false,false],random32(172)); const a=liveScene(u,buffer),b=liveScene({...u,alt:treeNode(t,n)},buffer);const angles=s=>s.items.filter(q=>q.role==='accent').map(q=>[q.uid,q.x,q.y,q.angle]);const photos=s=>s.items.filter(q=>q.type==='image'&&q.uid).map(q=>[q.uid,q.w,q.h]).sort();return [angles(a),angles(b),photos(a),photos(b)]})()");
 assert.deepEqual(frozen[0],frozen[1]);assert.deepEqual(frozen[2],frozen[3]);
 tap('#shuffleLayout');await ready();
 assert(!run('current().alt'));assert(run('current().tree.batches.length>=3'));
 tap('#undo');await ready();assert(run('current().alt'));
 run('selectEdition(40)');await ready();
 assert(!run('current().alt'));assert(run('current().tree.batches.length>=3'));
 tap('#lockPage');await ready();tap('#treeQuick');assert(!sel('#trRoot'));tap('#dismiss');
 assert.deepEqual(bad,[]);
 console.log('12 distinct alternatives, selected knobs, branches, stars, fixed 27%, live PDF, undo and project roundtrip OK.');
 process.exit(0)
})().catch(e=>{console.log(e.stack?.split('\n').map(s=>s.slice(0,220)).join('\n'));process.exit(1)})
