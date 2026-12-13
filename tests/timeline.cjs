const fs=require('fs'),vm=require('vm'),assert=require('assert');
const {parseHTML}=require('linkedom');
const {createCanvas,GlobalFonts}=require('../tests/runtime.cjs');
GlobalFonts.registerFromPath('vendor/Onest-Regular.ttf','Onest');
const html=fs.readFileSync(process.env.SDVIG_HTML||'Sdvig.html','utf8');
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
const bad=[];let err=console.error;console.error=(...a)=>{bad.push(String(a[0]));err(...a.map(i=>String(i).slice(0,1200)))};
run(js.replaceAll('jpegThumb(sheet)','jpegThumb(sheet.realCanvas)'));
const until=async f=>{for(let i=0;i<400&&!f();i++)await new Promise(r=>setTimeout(r,30));assert(f(),'timeout '+f)};
const frame=async()=>await new Promise(r=>setTimeout(r,170));
const ready=async()=>{await until(()=>run('!!buffer&&!opening'));await frame()};
const sel=s=>doc.querySelector(s),tap=s=>{assert(sel(s),'missing '+s);sel(s).click()};
const input=(s,n)=>{let e=sel(s);e.value=String(n);e.oninput?.({target:e});e.onchange?.({target:e})};

globalThis.FontFace=class{
 constructor(alias,bytes){this.alias=alias;this.bytes=bytes}
 async load(){assert(GlobalFonts.register(Buffer.from(this.bytes),this.alias));return this}
};
doc.fonts.add=()=>{};
const checkIt=(id,value)=>{const el=sel(id);el.checked=value;el.onchange({target:el})};

(async()=>{
 await ready();
 const all=run('JSON.stringify(units)'),rest=run('JSON.stringify(units.slice(3))');
 assert.deepStrictEqual(run('timelineCurve([[1,200],[.25,80],[.25,50],["bad",0]])'),[[0,50],[.25,50],[1,100]]);
 assert.equal(run('timelineValue(timelinePair(0,100),.25,"ease")'),15.625);
 assert.equal(run('timelineValue(timelinePair(0,100),.99,"step")'),0);
 assert.equal(run('timelineValue(timelinePair(0,100),1,"step")'),100);
 assert.deepEqual(run('timelineJobs({...timelineExample(3),selected:true},[{picked:true,special:"blank"},{picked:false},{picked:true}]).map(j=>[j.i,!!j.skip])'),[[0,true],[2,false]]);
 assert.equal(run('readTimeline({layers:[null,{edition:1637}]})'),null);
 if(run('typeof isUnitLocked==="function"')){
  assert.strictEqual(run('timelineUnit({...units[0],locked:true},timelineExample(3),0).timeline'),undefined);
  assert.strictEqual(run('timelineJobs(timelineExample(3),[units[0],{...units[1],locked:true},units[2]]).filter(j=>!!j.skip).length'),1)
 }
 const wrap=run('timelineWrap([{type:"text",x:.4,y:.45,w:.33,h:.03,locked:true},{type:"text",x:.4,y:.52,w:.33,h:.03}],{x:.5,y:.4,w:.25,h:.25},{w:800,h:600},0,true)');
 assert.equal(wrap.unresolved.size,1);assert.equal(wrap.changed.size,1);
 assert([...wrap.unresolved][0].locked);
 assert([...wrap.changed.values()][0].x<.2);
 run('openTimeline()');
 input('#tlTo',3);tap('#tlDemo');
 tap('#tlAdd');assert.equal(doc.querySelectorAll('[data-tl-choose]').length,3);
 tap('[data-tl-drop="2"]');
 tap('[data-tl-curve="power0"]');
 input('#tlValue',55);
 const plot=sel('#tlPlot');
 plot.getBoundingClientRect=()=>({left:0,top:0,width:400,height:200});
 const ev=(x,y)=>({clientX:x,clientY:y,target:plot,preventDefault(){},pointerId:1,button:0});
 plot.onpointerdown(ev(200,137));plot.onpointermove(ev(200,83));plot.onpointerup();
 assert.equal(+sel('#tlValue').value,117);
 assert.equal(+sel('#tlPosition').value,2);
 input('#tlAnchor','quote');input('#tlText','Цитата главы');input('#tlWidth',65);
 assert.equal(doc.querySelectorAll('#tlSamples img').length,3);
 await until(()=>!!sel('#tlSamples img:not([hidden])'));
 assert.equal(run('JSON.stringify(units)'),all);
 tap('#tlApply');
 assert.equal(run('JSON.stringify(units.slice(3))'),rest);
 assert.deepStrictEqual(run('units.slice(0,3).map(u=>presetRows(u.s).map(q=>q.weight))'),[[90,10],[50,50],[10,90]]);
 assert.deepStrictEqual(run('units.slice(0,3).map(u=>u.s.power)'),[55,117,100]);
 const scene=(i)=>run('(async()=>{const i='+i+',u=units[i],b=await prepare(u,i,640,true);return liveScene(u,b)})()');
 const before=await scene(0),after=await scene(2);
 const hasQuote=a=>a.items.filter(q=>q.timelineAnchor&&q.type==='text').map(q=>q.text).join(' ');
 assert.equal(hasQuote(before),'Цитата главы');assert.equal(hasQuote(after),'Цитата главы');
 assert(before.timelineBox.x>after.timelineBox.x);
 assert(Math.abs(before.timelineBox.w*before.w-after.timelineBox.w*after.w)<.0001);
 assert(after.items.some(q=>q.generated==='texture'&&q.opacity===.1));
 assert.equal(run('units[0].timeline.anchor.text'),'Цитата главы');
 const exported=await run("exportArt([{u:units[0],i:0}],'pdf',88,false)");
 globalThis.proofBytes=new Uint8Array(await exported.blob.arrayBuffer());
 const pdf=await run('PDFEngine.open(proofBytes)');
 const out=await pdf.render(0,1200);
 assert(out.lines.map(q=>q.text).join(' ').replace(/\s+/gu,'').includes('Цитатаглавы'));
 await pdf.close();
 const original=run('JSON.stringify(units[0].timeline)');
 run("globalThis.got=[];download=(blob,name)=>got.push({name,arrayBuffer:()=>blob.arrayBuffer()});saveProject()");
 await until(()=>got.length);
 tap('#undo');await frame();
 assert(!run('units[0].timeline'));
 await run('dirty=false;openDocs([got[0]])');await ready();
 assert.equal(run('JSON.stringify(units[0].timeline)'),original);
 run('openTimeline()');
 input('#tlAnchor','photo');input('#tlCursor',0);input('#tlWidth',40);
 await sel('#tlPick').onclick();
 assert(sel('#tlPictures button'),sel('#tlPhotoInfo').textContent);
 await sel('#tlPictures button').onclick();
 assert(!sel('#tlApply').disabled);
 tap('#tlApply');
 globalThis.decodeTest=require('@napi-rs/canvas').loadImage;run('assetFromBytes=async bytes=>decodeTest(Buffer.from(bytes))');
 run('got=[];saveProject()');await until(()=>got.length);
 await run('dirty=false;openDocs([got[0]])');await ready();
 const picture0=await scene(0),picture2=await scene(2);
 for(const s of [picture0,picture2]){
  const q=s.items.filter(q=>q.timelineAnchor);
  assert.equal(q.length,1);assert.equal(q[0].type,'image');
  assert(Math.abs(q[0].w*s.w-run('pts(40)'))<.001);
  if(q[0].uid)assert.equal(s.items.filter(item=>item.uid===q[0].uid).length,1)
 }
 assert(picture0.timelineBox.x>picture2.timelineBox.x);
 assert(picture0.items.some(q=>q.timelineAnchor&&q.uid),'First photo must replace its source, not duplicate it');
 if(run('typeof isPinnedUid==="function"')){
  assert(run('timelinePhotoProtected({...units[0],pins:[{key:units[0].timeline.anchor.source}]},units[0].timeline.anchor.source)'))
 }
 const both=await run('(async()=>{const u=joinUnits({...units[0],spread:false},{...units[2],spread:false}),b=await prepare(u,0,600,true);return liveScene(u,b)})()');
 assert.equal(both.items.filter(q=>q.timelineAnchor).length,2);
 run('openTimeline()');checkIt('#tlInherit',true);tap('#tlCancel');
 assert(!run('units[0].timeline.inherit'));
 assert(!bad.length,bad.join('\n'));
 console.log('Timeline: drag, shares, lock, wrap, quote, PDF text, grain, undo, project restore, photo and pairs passed.');
 process.exit(0)
})().catch(e=>{console.error(e.stack?.slice(0,1200));process.exit(1)});

