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
const until=async f=>{for(let i=0;i<1100&&!f();i++)await new Promise(r=>setTimeout(r,30));assert(f(),'timeout '+f)};
const frame=async()=>await new Promise(r=>setTimeout(r,170));
const ready=async()=>{await until(()=>run('!!buffer&&!opening'));await frame()};
const sel=s=>doc.querySelector(s),tap=s=>{assert(sel(s),'missing '+s);sel(s).click()};
const input=(s,n)=>{let e=sel(s);e.value=String(n);e.oninput?.({target:e});e.onchange?.({target:e})};
const submit=async()=>await sel('#modal form').onsubmit({preventDefault(){}});

if(!js.includes('function collateInspect(')||process.env.COLLATE_SRC)run(fs.readFileSync('src/collate.js','utf8')+'\n'+fs.readFileSync('src/collate-ui.js','utf8'));
(async()=>{
 await ready();
 const original=run("JSON.stringify(units)");
 const summary=await run('(async()=>{const result=[];for(const [i,u] of units.entries()){const b=await prepare(u,i,560,true),s=liveScene(u,b);result.push(collateInspect(u,b,s))}return result})()');
 assert(summary.length>=3);assert(summary.every(r=>r.blocks>0&&r.photos>0&&r.issues.length===0),JSON.stringify(summary.flatMap(r=>r.issues).slice(0,3)));
 const broken=run('(()=>{const u=current(),a=liveScene(u,buffer),text=a.items.find(q=>q.type==="text"&&q.role!=="accent"&&q.uid?.includes("@text.")),photo=a.items.find(q=>q.type==="image"&&q.uid?.includes("@photo.")),check=arr=>collateInspect(u,buffer,{...a,items:arr}).issues.map(q=>q.code);return [check([...a.items,text,photo]),check(a.items.filter(q=>q!==text&&q!==photo)),check([...a.items,{...text,role:"accent"},{...photo,generated:true,uid:undefined}]),collateInspect(u,buffer,null).unchecked]})()');
 assert(broken[0].includes('copy-textRepeat'));assert(broken[0].includes('copy-imageRepeat'));
 assert(broken[1].includes('copy-imageLost'));assert(broken[1].some(v=>v==='copy-textLost'||v==='copy-textShort'));
 assert.deepEqual(broken[2],[]);assert.equal(broken[3],1);
 const pair=await run('(async()=>{const src=units[0].part;const leaf=cut=>({part:{...src,cut,w:src.w/2},s:{...fresh(),keep:true},spread:false});const a=leaf("L"),b=leaf("R"),u={part:a.part,right:b.part,prev:[a,b],s:{...recipe(40),keep:true},spread:true};const buf=await prepare(u,0,700,true),sc=liveScene(u,buf);const l=collateInspect(u,buf,sc,0),r=collateInspect(u,buf,sc,1),z=collateInspect(u,buf,sc);return {left:l.blocks,right:r.blocks,total:z.blocks,issues:z.issues,removed:collateInspect(u,buf,{...sc,items:sc.items.filter(q=>q.side!==1)},0).issues}})()');
 assert(pair.left&&pair.right);assert.equal(pair.left+pair.right,pair.total);
 assert.deepEqual(pair.issues,[]);assert.deepEqual(pair.removed,[]);
 assert.equal(run('collateMatches([{text:"Фраза фраза ФРАЗАм"}],"фраза",{whole:true}).length'),2);
 assert.equal(run('collateMatches([{text:"При.мер и пример"}],"При.мер").length'),1);
 assert.equal(run('collateMatches([{text:"$[x] и $[x]"}],"$[x]").length'),2);
 assert.equal(run('collateMatches([{text:"Абзац\\nтекста"}],"абзац текста").length'),1);
 assert.equal(run('collateMatches([{text:"Фраза фраза ФРАЗА"}],"Фраза",{sensitive:true}).length'),1);
 assert.equal(run('collateMatches([{text:"Текст",locked:true}],"Текст")[0].selected'),false);
 run('openCollate()');
 await until(()=>sel('#ccReport')&&!sel('#ccReport').disabled);
 assert(sel('#ccStatus').textContent.includes('С замечаниями · 0'),sel('#ccStatus').textContent);
 input('#ccFilter','all');assert.equal(doc.querySelectorAll('[data-cc-row]').length,summary.length);
 tap('#ccSource');await until(()=>!sel('#ccImage').hidden);
 tap('#ccNext');tap('#ccResult');tap('#dismiss');
 const phrase=await run('(async()=>{const a=await collateSearchPage({u:current(),i:0});return a.find(v=>v.text.length>25).text.split(" ").slice(0,3).join(" ")})()');
 run('openBookSearch()');input('#ccQuery',phrase);
 await sel('#ccFinder').onsubmit({preventDefault(){}});
 assert(sel('[data-cc-hit]'),sel('#ccFound').textContent);
 input('#ccQuery','');assert(!sel('[data-cc-hit]'));
 input('#ccQuery',phrase);await sel('#ccFinder').onsubmit({preventDefault(){}});
 input('#ccReplacement','Замена123');tap('#ccNone');
 assert(sel('#ccApply').disabled);
 const first=sel('[data-cc-hit]');first.checked=true;first.onchange();assert(!sel('#ccApply').disabled);tap('#ccApply');await ready();
 const after=run('liveScene(units[0],buffer).items.filter(q=>q.type==="text"&&q.role!=="accent").map(q=>q.text).join(" ")');
 assert(after.includes('Замена123'),after.slice(0,180));
 const checked=run('collateInspect(current(),buffer,liveScene(current(),buffer))');
 assert(checked.changes.length===1,JSON.stringify(checked.changes));assert.deepEqual(checked.issues,[]);
 tap('#undo');await ready();assert.equal(run('JSON.stringify(units)'),original);
 assert.deepEqual(bad,[]);
 console.log('Book audit, missing and repeated rows and images, uncheckable mode, selected halves, literal Unicode search, replacement and undo verified');
 process.exit(0)
})().catch(e=>{console.log(e.stack?.slice(0,1020));process.exit(1)})
