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
 assert.equal(run('catalogEditions.length'),49);assert.equal(run('catalogReferences.length'),48);
 assert(run('units.every(u=>catalogEditions.includes(u.s.edition))'));
 // Saved layouts still need the original renderer, even when unavailable for new selections.
 assert(run('Array.from({length:20},(_,k)=>41+k).every(i=>{const s=validatedState(recipe(i));return s.edition===i&&s.a===i-1&&!catalogReferences.includes(s.a)})'));
 assert.deepEqual(run('catalogPaths'),[39,60,61,62,63,64,65,66,67]);
 assert.equal(sel('#readToggle').checked,run('readingOn(st())'));
 // Exercise the legacy free-composition story editor as well as native type.
 assert.equal(run('st().keep'),true);
 assert(run('liveScene(current(),buffer).items.some(o=>o.type==="text")'));
 run("st().keep=false");
 tap('#allstyles');
 const gallery=()=>Array.from(doc.querySelectorAll('[data-edition]:not([hidden])'));
 assert.deepEqual(gallery().map(b=>+b.dataset.edition),[61,62,63,64,65,66,67,68]);
 assert(gallery().every(b=>b.querySelector('.editionNote').textContent.length>10));
 await until(()=>gallery().every(b=>b.dataset.done==='1'&&b.querySelector('img').src));
 tap('[data-tab="4"]');assert.equal(gallery().length,9);
 tap('[data-tab="3"]');assert.equal(gallery().length,49);
 assert(gallery().every(b=>+b.dataset.edition<41||+b.dataset.edition>60));
 assert(sel('[data-edition="40"]').textContent.includes('Изолинии'));
 assert(sel('[data-edition="61"]').textContent.includes('Разговор'));
 tap('[data-tab="0"]');tap('[data-edition="0"]');await frame();
 assert(!sel('#readToggle').checked);
 sel('#readToggle').checked=true;sel('#readToggle').onchange({target:sel('#readToggle')});await frame();
 assert.equal(run('buffer.readReport.length'),2);
 tap('#openRead');await frame();console.log('label',sel('#readReport').textContent);
 input('#placeBody','two');input('#bodyPt',15);input('#lead',148);
 const custom='Начало абзаца. '+'Слова расположены в порядке чтения. '.repeat(85)+'Последняя строка.';
 input('#story',custom);await frame();tap('[data-page="1"]');input('#story','Правая сторона. Слово и буква.');await frame();
 console.log('fit',sel('#readReport').textContent);await submit();await frame();
 assert(run('current().story[0].endsWith("Последняя строка.")'));assert.equal(run('st().placement'),'two');
 tap('#allstyles');tap('[data-edition="21"]');await frame();
 assert.equal(run('current().story[0]'),custom);assert(sel('#readToggle').checked);
 run('globalThis.got=[];download=(b,n)=>got.push([b,n]);saveProject()');
 await run('openDocs([{name:got[0][1],arrayBuffer:()=>got[0][0].arrayBuffer()}])');await ready();
 assert.equal(run('current().story[0]'),custom);
 tap('#export');input('#kind','split');input('#quality',96);await submit();assert.equal(got.length,2);
 const pdf=await PDFEngine.open(new Uint8Array(await got[1][0].arrayBuffer()));
 assert.equal(pdf.count,2);
 const left=await pdf.render(0,680),right=await pdf.render(1,680);
 function clean(s){return s.replace(/\s/g,'')}
 assert.equal(clean(left.lines.map(l=>l.text).join('')).length,clean(custom).length);
 assert.equal(clean(right.lines.map(l=>l.text).join('')),clean('Правая сторона. Слово и буква.'));
 const media=await pdf.size(0);
 assert(left.lines.filter(q=>q.text.trim().length>5).every(q=>Math.abs(q.sourceSize*media.height-15)<.02),'Pasted text must keep its point size');
 console.log('custom, reload and split vector PDF verified',left.lines.length,right.lines.length);
 await pdf.close();
 tap('#batch');input('#readSeries','on');input('#spreadMode','copy');input('#seriesPreset',0);await submit();await frame();
 assert(run('units.every(u=>u.s.read==="on")'));assert(run('units.slice(1).every(u=>!u.story)'));
 tap('[data-view="edit"]');await ready();
 for(let i of [0,1,4,6]){
  await run('go('+i+')');await ready();
  const test=run(`(()=>{let u=current(),a=getStories(buffer.input,u),runs=0;
   for(let j=0;j<40;j++)for(let side of [0,1])for(let placement of ['auto','two','outside','below','center']){
    const s={...recipe(j),placement,lead:132,bodyPt:17},src=a[side].paragraphs;
    const plan=flowLayout(src,s,bodyArea(s,side),568,804);if(!plan)throw Error('failed layout');
    let actual=plan.frames.flatMap(z=>z.rows.map(r=>r.text)).join('').replace(/\\s/g,'');
    let expected=src.map(p=>p.text).join('').replace(/\\s/g,'');
    if(actual!==expected)throw Error('lost data '+j);
    for(let f of plan.frames)for(let r of f.rows)if(r.x<0||r.y<0||r.x+r.w>568.01||r.y>804)throw Error('out of page');
    runs++
   }return runs})()`);
   console.log('page',i,test);
 }
 tap('#allstyles');tap('[data-edition="68"]');await frame();
 assert.equal(run('st().a'),67);tap('#mapSetup');
 assert.equal(sel('#mapKind').value,'67');
 assert.equal(sel('#bc-mapInk').value,run('folioPalette(67).ink'));
 assert.equal(sel('#bc-mapDot').value,run('folioPalette(67).accent'));
 assert(!sel('#bc-mapWarp').parentElement.hidden&&!sel('#bc-mapType').parentElement.hidden);
 assert(!sel('#carriageModes').hidden);
 for(const mode of [1,2,0]){
  tap('#carriageModes [data-mode="'+mode+'"]');tap('#mapApply');await frame();
  assert.equal(run('st().carriage'),mode);tap('#mapSetup');
  assert.equal(sel('#carriageModes [data-mode="'+mode+'"]').getAttribute('aria-pressed'),'true');
 }
 assert.equal(sel('#mapKind').querySelectorAll('option').length,9);
 input('#mapKind',39);assert(sel('#carriageModes').hidden);
 assert.equal(sel('#bc-mapScale').parentElement.querySelector('.row span').textContent,'Масштаб');
 input('#mapKind',64);input('#bc-mapScale',44);
 assert.equal(sel('#bc-mapScale').parentElement.querySelector('.row span').textContent,'Масштаб фото');
 tap('#mapApply');await frame();
 assert.equal(run('st().mapScale'),44);assert.equal(run('st().edition'),65);
 console.log('errors',bad);process.exit(bad.length?1:0)
})().catch(e=>{err(String(e).slice(0,500),String(e.stack).slice(-600),sel('#modal')?.textContent.slice(0,150));process.exit(1)})
