const vm=require('vm'),fs=require('fs'),assert=require('assert'),crypto=require('crypto');
const napi=require('../tests/runtime.cjs');globalThis.PDFLib=require('pdf-lib');globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync('Sdvig.html','utf8'),js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
(async()=>{const bytes=fs.readFileSync(process.env.BOOK||'vendor/Montage.pdf');const pdf=await PDFEngine.open(bytes);docs=[{pdf,bytes,name:'book.pdf'}];
const part=async i=>{const {width:w,height:h}=await pdf.size(i);return {d:0,i,w,h}};
const prep=async (i,edge,single=false)=>{const u={part:await part(i),...((!single&&i)?{right:await part(i+1),spread:true}:{spread:false}),s:fresh()};units=[u];const buf=await prepare(u,0,edge);console.log('book',i,buf.input.lines.length,buf.input.images.length,buf.input.canvas.width,buf.input.canvas.height);return [u,buf]};

const cover=!!process.env.BOOK;
const [u,buf]=await prep(0,715,true);
const hash=c=>crypto.createHash('sha256').update(c.data()).digest('hex');
const render=(s,more={})=>material(buf,{...u,s,...more},715);
const rawHash=hash(render(fresh()));
const [spread,pair]=await prep(1,560,!cover);
const model={...fresh(),a:0,b:12,mix:50,power:20.3};
assert.equal(stageAmount(model),.1015);
const userPreview=render(model);
assert.equal(hash(userPreview),hash(render({...model,a:12,b:0})));
assert.equal(hash(userPreview),hash(render({...model,series:true})));
assert.equal(hash(userPreview),hash(render({...model,mix:100,power:10.15})));
const selected=traceObjects(buf.input,model).filter(q=>q.type==='text');
if(cover){
 const word='дизайн',wordOf=power=>traceObjects(buf.input,{...model,power}).filter(a=>a.text===word&&!a.stroke).sort((a,b)=>b.h-a.h)[0];
 const path=[10,20.3,50,100,150,200].map(wordOf);
 assert(path.every(q=>q&&q.h>0&&q.w>0));
 console.log('title movement',path.map(q=>[q.x.toFixed(2),q.y.toFixed(2),q.h.toFixed(3)]));
 for(let j=1;j<path.length;j++)assert(path[j].h>path[j-1].h);
 const original=wordOf(20.3),target=wordOf(150);
 const o={...original,source:original,follow:true,origin:{kind:'text',text:word},anchor:stageAnchor(model),kind:'text',angle:0,rewrite:true,size:.02};
 const live=projectEdits(buf,{...u,objects:[o],s:{...model,power:150}})[0];
 assert(Math.abs(live.x-target.x)<.00001);assert(Math.abs(live.y-target.y)<.00001);
}
const o={kind:'text',x:.2,y:.3,w:.26,h:.08,angle:0,size:.03,text:'Тест',anchor:stageAnchor(model),follow:true};
const layerRun=power=>projectEdits(buf,{...u,objects:[o,{...o,follow:false}],s:{...model,power}});
assert.notEqual(layerRun(150)[0].x,o.x);assert.equal(layerRun(150)[1].x,o.x);assert.equal(layerRun(20.3)[0].x,o.x);
for(let a=1;a<REFS.length;a++){
 const state={...fresh(),a,power:0};
 assert.equal(hash(render(state)),rawHash);
 const paths=new Set([20,50,100,150].map(power=>hash(render({...state,power}))));
 assert.equal(paths.size,4,REFS[a][0]);
}
for(let n=0;n<COLLECTION.length;n++){
 const settings=recipe(n);
 const a=material(pair,{...spread,s:{...settings,power:46.2,series:true}},560);
 const b=material(pair,{...spread,s:{...settings,power:46.2,series:false}},560);
 assert.equal(hash(a),hash(b),COLLECTION[n][0]);
 assert.equal(hash(a),hash(material(pair,{...spread,s:{...settings,power:46.2}},560)),COLLECTION[n][0]);
}
console.log('All references, all series modes, deterministic reverse and linked text pass.');
if(cover){
 units=[20.3,50,100,200].map(power=>({...u,s:{...model,power}})).concat([.01,20,50,99.9,100,150,200].map(power=>({...spread,s:{...recipe(33),power}})));
 const result=await exportArt(units.map((u,i)=>({u,i})),'pdf',80,false);
 const check=await PDFEngine.open(new Uint8Array(await result.blob.arrayBuffer()));
 assert.equal(check.count,11);
 const signatures=new Set(),words=[];
 for(let i=0;i<check.count;i++){const q=await check.render(i,640);signatures.add(hash(q.canvas));if(i>=4)words.push(q.lines.map(l=>l.text).join(' ').replace(/\s/g,'').length)}
 console.log('export',check.count,'unique',signatures.size,'protected letters by spread',words);
 assert.equal(signatures.size,11);assert(words.every(n=>n>500));await check.close();
}
await pdf.close()})().catch(e=>{console.error(e.stack.slice(0,1400));process.exit(1)})
