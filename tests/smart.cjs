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
 const initial=run('JSON.stringify(units)');
 run('openSmart()');
 await until(()=>!!sel('#smProof img')?.src);
 assert.equal(run('JSON.stringify(units)'),initial);
 tap('#smOld'); await frame();
 tap('#smNew'); input('#smmode','frames'); tap('#smAdd');
 assert.equal(doc.querySelectorAll('[data-smup]').length,3);
 tap('[data-smup="1"]'); tap('[data-smdel="2"]');
 input('#smmode','columns'); input('#smcolumns',2); input('#smmin',10.5);
 checkIt('#smheadArt',false); checkIt('#smheadArt',true);
 tap('#smApply'); await ready();
 assert.equal(run('current().smart.min'),10.5);
 assert.equal(run('current().smart.columns'),2);
 assert.equal(run('current().smart.allow.headArt'),true);
 assert.equal(run('liveScene(current(),buffer).smartReport.overflow'),0);
 assert.equal(run('collateInspect(current(),buffer,liveScene(current(),buffer)).items.length'),0);
 assert(run('textLeaves(current(),buffer).some(l=>l.print.lines.some(q=>q.smartRun))'));
 tap('#undo');await ready();assert.equal(run('JSON.stringify(units)'),initial);
 const right=()=>run("renderLiveScene(liveScene(current(),buffer),640).getContext('2d').getImageData(321,0,319,440).data");
 const beforeSide=right();
 run('openSmart()');input('#smScope','side0');tap('#smApply');await ready();
 assert(run('current().halves[0].smart&&!current().halves[1].smart'));
 assert(run('liveScene(current(),buffer).smartReport.frames.every(f=>!f.side)'));
 const afterSide=right();
 const diff=beforeSide.reduce((n,v,i)=>n+(v!==afterSide[i]),0);
 assert(diff===0,'unrelated pixels changed '+diff);
 tap('#undo');await ready();
 run('units[1].locked=true;openSmart()');input('#smScope','range');input('#smPages','1–3, 5');
 tap('#smCheck');
 await until(()=>sel('#smCheck')?.textContent==='Проверить все');
 tap('#smApply');await ready();
 assert.deepStrictEqual(run('units.flatMap((u,i)=>u.smart?[i]:[])'),[0,2,4]);
 run('openSmart()');input('#smScope','book');tap('#smApply');await ready();
 assert(run('units.every((u,i)=>i===1?!u.smart:u.smart)'));
 run('globalThis.got=[];download=(blob,name)=>got.push({name,arrayBuffer:()=>blob.arrayBuffer()});saveProject()');
 await run('openDocs([got[0]])');await ready();assert.equal(run('current().smart.min'),10);
 run('openSmart()');input('#smScope','book');tap('#smRemove');await ready();assert(run('units.every(u=>!u.smart)'));
 const report=run("("+function(){
  const text='У карты есть свой масштаб, линия берега и направление ветра. '.repeat(14).trim();
  const u={part:{d:0,i:0,w:400,h:500},s:fresh(),smart:readSmart({mode:'columns',columns:2,min:11})};
  const q={type:'text',role:'body',uid:'0:0:@text.0.0',blockId:0,rowNo:0,text,x:.2,y:.1,w:.3,h:.015,baseline:.11,px:.013,font:'Onest',weight:400,color:'#efefef',sx:1};
  const photo={type:'image',uid:'0:0:@photo.0',bitmap:canvas(40,40),x:.1,y:.1,w:.2,h:.24};
  const pinned={...q,uid:'0:0:@text.1.0',text:'Закреплено',locked:true,x:.75,y:.91};
  const s={w:400,h:500,items:[{type:'rect',x:0,y:0,w:1,h:1,color:'#ffffff'},q,pinned,photo]};
  const r=smartScene(u,{},s);
  const lines=r.items.filter(t=>t.smartRun);
  const clean=t=>t.replace(/\s/g,'');
  const exact=clean(lines.map(t=>t.text).join(''))===clean(text);
  const wraps=!lines.some(t=>t.x<photo.x+photo.w&&t.x+t.w>photo.x&&t.y<photo.y+photo.h&&t.y+t.h>photo.y);
  u.smart.mode='frames'; u.smart.frames=[[0,0,4,4]];
  const o=smartScene(u,{},s);
  const pair={prev:[{},{}],smart:u.smart};setSmart(pair,1,null);
  return {pinned:r.items.includes(pinned),overflow:o.smartReport.overflow,kept:o.items.some(t=>t.text===q.text),min:r.smartReport.min,contrast:lines.every(t=>t.color==='#000000'),frames:new Set(lines.map(q=>q.frameNo)).size,exact,wraps,partial:!!pair.prev[0].smart&&!pair.prev[1].smart&&!pair.smart}
 }+")()");
 assert.deepStrictEqual(report,{pinned:true,overflow:1,kept:true,min:11,contrast:true,frames:2,exact:true,wraps:true,partial:true});
 assert.deepStrictEqual(bad,[]);
 console.log('Smart layout OK',report);
 process.exit(0)
})().catch(e=>{console.error(e.stack);process.exit(1)})
