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
 console.log('opened',run('units.length'),sel('#name').textContent,sel('#nOn').textContent);
 fs.writeFileSync('build/initial.jpg',sel('#sheet').toBuffer('image/jpeg',90));

 const eventAt=(x,y)=>({clientX:x*1136,clientY:y*804,button:0,preventDefault(){},target:sel('#holder')});
 async function gesture(x,y,x2,y2){
  let el=sel('#holder');el.onpointerdown(eventAt(x,y));el.onpointermove(eventAt(x2,y2));el.onpointerup();await frame();
 }
 tap('#elements');console.log('mixed targets',run('targets.length'));
 tap('#doneObj');tap('#reset');await frame();tap('#elements');tap('[data-tool="text"]');
 const hit1=run('targets.filter(t=>t.type==="text").sort((a,b)=>b.h-a.h)[0]');
 assert(hit1,'no text');console.log('text',hit1.text);
 let x=hit1.x+hit1.w*.45,y=hit1.y+hit1.h*.42;
 await gesture(x,y,x+.085,y+.12);
 assert(sel('#words'));input('#words','СДВИГ');
 input('#o-angle',-6);input('#o-alpha',89);input('#o-grain',52);await frame();
 assert(run('current().objects[0].text==="СДВИГ"'));
 tap('[data-tool="image"]');
 let img=run('targets.filter(t=>t.type==="image").sort((a,b)=>b.h-a.h)[0]');
 x=img.x+img.w*.55;y=img.y+img.h*.55;await gesture(x,y,x+.04,y+.08);
 assert.equal(run('objects().length'),2);
 input('#o-crop',190);input('#o-panY',-33);
 tap('[data-tool="rect"]');await gesture(.38,.40,.56,.63);
 assert(sel('#asOther'));tap('#asOther');input('#words','Текст');await frame();assert.equal(run('objects().length'),3);
 tap('#textAdd');input('#words','Новая строка');await frame();assert.equal(run('objects().length'),4);
 const src=createCanvas(65,65);src.getContext('2d').fillRect(0,0,65,65);
 globalThis.decodeTest=require('@napi-rs/canvas').loadImage;run('assetFromBytes=async bytes=>decodeTest(Buffer.from(bytes))');
 const f=src.toBuffer('image/png');run("objectImgAction='add'");
 await sel('#photoFile').onchange({target:{files:[{arrayBuffer:()=>f}]}});await frame();
 assert.equal(run('objects().length'),5);input('#o-contrast',137);input('#o-x',72);
 await frame();
 fs.writeFileSync('build/objects.jpg',sel('#sheet').toBuffer('image/jpeg',85));
 assert(sel('#objFollow').hasAttribute('checked'));assert(run('selection.follow'));
 sel('#objFollow').onchange({target:{checked:false}});
 tap('#doneObj');tap('#ref-b');tap('[data-choice="12"]');input('#power',20.3);await frame();
 const edited=run('projectEdits(buffer,current())');
 assert.equal(edited[4].x,.72);assert.notEqual(edited[3].x,.30);
 tap('#elements');tap('[data-layer="3"]');
 assert.equal(run('selection.x'),edited[3].x);
 tap('#doneObj');tap('#variant');
 run('globalThis.got=[];download=(b,n)=>got.push([b,n]);saveProject()');
 await run('openDocs([{name:got[0][1],arrayBuffer:()=>got[0][0].arrayBuffer()}])');await ready();
 console.log('reopened objects',run('objects().length'),run('Object.keys(assets).length'));
 assert.equal(run('objects().length'),5);assert.equal(run('Object.keys(assets).length'),1);
 assert.equal(run('projectEdits(buffer,current())[3].x'),edited[3].x);
 assert.equal(run('projectEdits(buffer,current())[4].x'),.72);
 tap('#export');input('#quality',96);await submit();
 assert.equal(globalThis.got[1][1],'Sdvig-01.pdf');
 fs.writeFileSync('build/objects.pdf',new Uint8Array(await globalThis.got[1][0].arrayBuffer()));
 globalThis.realPDF=await require('./book-fixture.cjs')();
 await run("openDocs([{name:'A.pdf',data:realPDF},{name:'B.pdf',data:realPDF}])");tap('[data-view="edit"]');await ready();
 console.log('uploaded',run('units.length'));assert.equal(run('units.length'),250);
 tap('#layout');input('#op','join');await submit();await ready();assert.equal(run('units.length'),249);
 console.log('joined',run('dimensions(current())'));
 tap('#elements');console.log('pair targets',run('targets.length'));assert(run('targets.length>1'));
 console.log('errors',bad);process.exit(bad.length?1:0)
})().catch(e=>{err(String(e),String(e.stack).slice(0,780),sel('#modal')?.textContent.slice(0,150));process.exit(1)})
