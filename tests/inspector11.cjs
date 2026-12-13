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
win.HTMLElement.prototype.select=()=>{};
win.HTMLElement.prototype.setPointerCapture=()=>{};
doc.querySelector('#holder').getBoundingClientRect=()=>({x:0,y:0,width:1136,height:804});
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
 tap('#allstyles');tap('[data-edition="61"]');await frame();
 const target=run("spreadTargets().find(t=>t.liveId?.includes('@text.')&&t.role==='body'&&t.w>.08)");
 assert(target,'no paragraph');
 const enter=q=>run('inspectAt11('+(q.x+q.w/2)+','+(q.y+q.h/2)+','+JSON.stringify(q.liveId)+')');
 enter(target);await frame();
 assert(sel('#ipCopy11'));assert(!sel('#modal').open);
 const old=sel('#ipCopy11').value;
 input('#ipCopy11','Проверяем вёрстку. '+old);
 input('#ip11_tracking',1.2);input('#ipFont11','Literata');await frame();
 assert(run("liveScene(current(),buffer).stock.some(v=>v.text?.includes('Проверяем'))"));
 assert.equal(run("paragraphInfo11(selection).edit.tracking"),1.2);
 assert.equal(run("paragraphInfo11(selection).edit.font"),'Literata');
 tap('#ipLine11');assert(sel('#words'));tap('#doneObj');
 enter(target);
 sel('#ipAuto11').onchange({target:{checked:true}});
 input('#ipColor11','#cc5544');await frame();
 tap('#doneObj');
 assert(run("isPinnedUid(current(),"+JSON.stringify(target.liveId)+")"));
 enter(target);assert(sel('#unpinObject'));tap('#unpinObject');
 assert(!run("isPinnedUid(current(),"+JSON.stringify(target.liveId)+")"));
 const photo=run("spreadTargets().find(t=>t.type==='image'&&t.liveId)");
 assert(photo,'no photo');
 enter(photo);assert(sel('#imgReplace'));
 const snap=run(`(()=>{const d={orig:{x:.2,y:.2,w:.1,h:.1},geo:sheetGeometry11(),guides:{xs:[.5],ys:[.6],other:[]}};
 const p={x:.402,y:.598,w:.1,h:.1};snap11({},d,p);return p})()`);
 assert(Math.abs(snap.x-.4)<.0001&&Math.abs(snap.y-.6)<.0001);
 assert(sel('#ipGuides11').textContent.includes('мм'));
 run('inspectAt11(-.5,-.5,null,true)');
 assert(!run('objectMode'));assert(!sel('#inspector').hidden);
 const art=run(`(()=>{const scene=liveScene(current(),buffer);
 for(const {q} of artList11(current(),scene)){
  const pt=q.points?.[1]||[q.x+q.w*.5,q.y+q.h*.5];
  if(pt[0]>.01&&pt[1]>.01&&pt[0]<.99&&pt[1]<.99){
   const o=pickArt11(...pt);if(o)return o
  }
 }
 })()`);
 assert(art,'no graphic detected');
 globalThis.artFixture11=art;
 run("activateObjects(true,true);selection=artFixture11;renderProps()");
 assert(sel('#ipArtColor11'));
 input('#ipArtColor11','#773377');input('#o-opacity11',44);await frame();
 assert(run("artList11(current(),liveScene(current(),buffer)).some(f=>f.q.color==='#773377'&&f.q.opacity===.44)"));
 assert(run("readWork11(current().work11).art[selection.art11].opacity===.44"));
 tap('#ipArtUndo11');await frame();
 assert(!run("artList11(current(),liveScene(current(),buffer)).some(f=>f.q.color==='#773377')"));
 assert.deepStrictEqual(bad,[]);
 console.log('Context editing, guides, manual protection and native paragraph checks passed.');
 process.exit(0)
})().catch(e=>{err(String(e.stack).slice(-900));process.exit(1)});
