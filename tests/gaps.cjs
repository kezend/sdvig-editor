const fs=require('fs'),vm=require('vm'),assert=require('assert');
const {parseHTML}=require('linkedom');
const {createCanvas,GlobalFonts}=require('./runtime.cjs');
GlobalFonts.registerFromPath('vendor/Onest-Regular.ttf','Onest');
const html=fs.readFileSync(process.env.GAP_HTML||'Sdvig.html','utf8'), doc=parseHTML(html).document,native=globalThis.document.createElement.bind(globalThis.document);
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
 const shift=(t,changes={},maxW)=>window.gapPlan({text:t,font:'sans',tracking:0,leading:1.1,gaps:changes},maxW);
 const p0=shift('ВИВИ'),p1=shift('ВИВИ',{1:312});
 const positions=p=>p.rows[0].items.map(it=>it.x);
 const delta=positions(p1).map((x,i)=>Math.round(10*(x-positions(p0)[i])));
 assert.deepStrictEqual(delta,[0,312,312,312]);
 assert.equal(shift('е\u0301ж👨‍👩‍👧‍👦').letters.length,3);
 assert.deepStrictEqual(window.remapGaps('абвг','дaбвг',{1:70,2:80,3:90}),{3:80,4:90});
 assert.deepStrictEqual(window.gapValues('аБ\nВг',{0:8,1:25,2:63,3:4090,4:-18,5:42}),{1:25,4:-18});
 const long='Название '+('Так устроен этот длинный текст! '.repeat(20));
 const all=shift(long,{4:4000,8:3000},230);
 assert.equal(all.rows.flatMap(row=>row.items.map(it=>it.ch)).join(''),long);
 assert(!all.rows.some(row=>!Number.isFinite(row.span)));
 const lay={text:'ИИИИ',kind:'text',rewrite:true,fit:false,size:.28,x:0,y:0,w:1,h:1,align:'left',alpha:100,tracking:0,color:'#111111'};
 const tex=createCanvas(1200,500),g=tex.getContext('2d');g.fillStyle='white';g.fillRect(0,0,tex.width,tex.height);
 function segments(gaps){
  const painted=window.drawObjects(tex,[{...lay,gaps}]),bytes=painted.getContext('2d').getImageData(0,0,1200,500).data;
  const runs=[];let prev=false;
  for(let x=0;x<1200;x++){
   let ink=false;
   for(let y=0;y<500;y++)if(bytes[4*(1200*y+x)]<100){ink=true;break}
   if(ink&&!prev)runs.push(x);prev=ink
  }
  return runs
 }
 const a=segments({1:1}),b=segments({1:1,2:500}),c=segments({1:1,2:4000});
 assert.equal(a.length,4);assert.equal(b.length,4);assert.equal(c.length,4);
 for(const [j,x] of b.entries())assert(Math.abs(x-a[j]-(j>=2?70:0))<=1);
 tap('#reset');await frame();tap('#elements');tap('[data-tool="text"]');
 const id=run('targets.filter(t=>t.type==="text").sort((a,b)=>a.y-b.y||a.x-b.x).findIndex(t=>t.text.length>3)');
 assert(id>=0);tap('[data-hit="'+id+'"]');
 tap('#openGaps');assert(sel('[data-gap="1"]'));
 const ev=(n)=>({button:0,pointerId:1,clientX:n,preventDefault(){}});
 const grip=sel('[data-gap="1"]');
 grip.onpointerdown(ev(0));grip.onpointermove(ev(46));grip.onpointerup();
 assert.equal(+sel('#gapNumber').value,50);
 tap('#gapApply');await frame();
 assert.equal(run('objects()[0].gaps[1]'),500);
 tap('#textAdd');input('#words','Сдвиг\nе\u0301жик');
 tap('#openGaps');assert.equal(sel('#gapLine').querySelectorAll('option').length,2);
 input('#gapNumber',-12.5);input('#gapLine',1);
 assert(sel('[data-gap="7"]'));
 input('#gapSlide',48);tap('#gapApply');await frame();
 const value=()=>run('JSON.stringify(current().objects[1].gaps)');
 assert.equal(value(),'{"1":-125,"7":480}');
 tap('#openGaps');input('#gapNumber',23.1);tap('#gapCancel');assert.equal(value(),'{"1":-125,"7":480}');
 tap('#openGaps');tap('#gapZero');tap('#gapApply');assert.equal(value(),'{"7":480}');
 input('#words','Книга. Сдвиг\nе\u0301жик');assert.equal(value(),'{"14":480}');
 tap('#doneObj');run('globalThis.got=[];download=(b,n)=>got.push([b,n]);saveProject()');
 await run('openDocs([{name:got[0][1],arrayBuffer:()=>got[0][0].arrayBuffer()}])');await ready();
 assert.equal(value(),'{"14":480}');assert.equal(run('current().objects[0].gaps[1]'),500);
 tap('#export');input('#quality',96);await submit();
 assert.equal(globalThis.got[1][1],'Sdvig-01.pdf');
 assert(globalThis.got[1][0].size>20000);
 tap('#elements');tap('[data-layer="1"]');tap('#openGaps');tap('#gapClear');tap('#gapApply');
 assert.equal(value(),undefined);
 console.log('Gap drag, per-occurrence advances, multiline Unicode, reset, cancel, project reload and 96 dpi PDF pass.',bad);
 process.exit(bad.length?1:0)
})().catch(e=>{err(String(e),String(e.stack).slice(0,740),sel('#modal')?.textContent.slice(0,160));process.exit(1)})

