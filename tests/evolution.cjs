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
const checkIt=(id,value)=>{const el=sel(id);el.checked=value;el.onchange?.({target:el})};

(async()=>{
 await ready();
 const before=run('JSON.stringify(units)');
 assert.deepStrictEqual(run('readEvolution({oops:[],0:null,888:{lanes:[]}})'),{});
 assert.deepStrictEqual(run('evolutionProfile({lanes:[[156,-5,500,"x"]]}).lanes[0]'),[99,100,100,'linear']);
 assert.deepStrictEqual(run('evolutionValues(evolutionProfile(),32.5).stages'),[1,1,.5,0,0,0,0,0]);
 assert.equal(run('evolutionValues(evolutionProfile(),97).power'),97);
 assert.equal(run('evolutionValues(evolutionProfile(),175).power'),175);
 assert.equal(run('evolutionDrive(current())===current()'),true);
 run('openEvolution()');
 input('#evEdition',1);
 await until(()=>!!sel('#evSheet img')?.src);
 const oldImg=sel('#evSheet img').src;
 input('#evPower',100);
 await until(()=>sel('#evSheet img').src!==oldImg);
 tap('[data-ev-step="5"]');input('#evFrom',53);input('#evTo',74);
 input('#evDepth',77);input('#evEase','ease');
 await until(()=>!sel('.evShots img').hidden);
 tap('#dismiss');
 assert.equal(run('JSON.stringify(units)'),before);
 assert.deepStrictEqual(run('publication.evolution'),{});
 tap('#pubOpen');tap('[data-pub="evolution"]');
 input('#evEdition',40);tap('[data-ev-mode="late"]');
 input('#evEdition',1);tap('[data-ev-mode="normal"]');
 tap('[data-ev-step="5"]');input('#evFrom',53);input('#evTo',74);input('#evEase','ease');
 input('#evPower',64);checkIt('#evUse',true);tap('#evSave');
 await ready();
 assert.deepStrictEqual(run('publication.evolution[1].lanes[5]'),[53,74,100,'ease']);
 assert(run('publication.evolution[40].lanes[2][0]>25'));
 assert.equal(run('current().s.power'),64);
 assert.equal(run('current().s.edition'),1);
 const evBefore=run('JSON.stringify(publication.evolution)');
 run("globalThis.got=[];download=(blob,name)=>got.push({name,arrayBuffer:()=>blob.arrayBuffer()});saveProject()");
 await until(()=>got.length);
 tap('#undo');await frame();
 assert.deepStrictEqual(run('publication.evolution'),{});
 await run('dirty=false;openDocs([got[0]])');await ready();
 assert.equal(run('JSON.stringify(publication.evolution)'),evBefore);
 assert(run('evolutionEnabled(current())'));
 assert(run('liveScene(current(),buffer).evolutionApplied'));
 assert(run('textLeaves(current(),buffer).every(({print})=>print.lines.some(q=>q.uid?.includes("@text.")))'));
 run('openEvolution()');input('#evEdition',1);checkIt('#evEnable',false);tap('#evSave');await ready();
 assert(!run('evolutionEnabled(current())'));
 tap('#undo');await ready();
 assert(run('evolutionEnabled(current())'));
 const result=run('('+function(){
  const u={...current(),s:{...current().s}};
  const render=p=>{u.s.power=p;return liveScene(u,buffer)};
  const eq=(a,b)=>a.items.length===b.items.length&&a.items.every((q,i)=>['uid','type','x','y','w','h','text','color','angle','px','points'].every(k=>JSON.stringify(q[k])===JSON.stringify(b.items[i][k])));
  const legacy=p=>{
   const rules=publication.evolution;
   try{publication.evolution={};return render(p)}finally{publication.evolution=rules}
  };
  const fine=eq(legacy(100),render(100)),start=eq(legacy(0),render(0));
  const text=scene=>scene.items.filter(q=>q.type==='text'&&q.uid&&q.blockId!=null&&q.role!=='accent').map(q=>q.text).join('').replace(/[\s\u00ad-]+/g,'').split('').sort().join('');
  const tests=[0,5,15,19,23,25,27,32,37,44,52,58,64,71,78,82,86,90,93,97,100];
  const poses=tests.map(p=>{
   const baseline=legacy(p),page=render(p);
   const failed=page.items.some(q=>q.uid&&q.blockId!=null&&(!isFinite(q.x)||!isFinite(q.y)||!isFinite(q.px)));
   return {p,failed,mismatch:text(page)!==text(baseline),body:page.items.filter(q=>q.uid&&q.blockId!=null).map(q=>[q.x,q.y,q.w,q.px])}
  });
  const locked={...u,locked:true};
  const skip=evolutionDrive(locked)===locked;
  u.s.stack=[{edition:40,weight:55,power:35}];u.s.power=60;
  const mixed=evolutionDrive(u);
  const mix=mixed.s.power!==60&&mixed.s.stack[0].power!==35&&u.s.stack[0].power===35;
  const scene=render(60);
  return {fine,start,skip,mix,chars:text(scene).length,errors:poses.filter(r=>r.failed||r.mismatch).map(r=>r.p),diff:poses.filter((r,i)=>i&&JSON.stringify(r.body)!==JSON.stringify(poses[i-1].body)).length}
 }.toString()+')()');
 assert(result.fine&&result.start&&result.skip&&result.mix&&result.chars>20&&result.diff>12,JSON.stringify(result));
 assert.deepStrictEqual(result.errors,[]);
 assert(!bad.length,bad.join('\n'));
 console.log('Evolution passed. Custom timings, preview, isolated draft, undo, project, mixed layers and text continuity through 21 positions.');
 process.exit(0)
})().catch(e=>{console.error(e.stack?.slice(0,1200));process.exit(1)});
