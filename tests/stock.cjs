'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {PDFEngine,createCanvas}=require('../tests/runtime.cjs');
vm.runInThisContext(fs.readFileSync('vendor/pdf-lib.js','utf8'));
globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync('Sdvig.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
const near=(a,b)=>assert(Math.abs(a-b)<.0001,a+' should equal '+b);
(async()=>{
 const raw=stockLeaf({kind:'fold',width:100,height:190,flap:260,holeW:78,x:196,show:123});
 assert.equal(raw.flap,100);assert.equal(raw.x,121);assert.equal(raw.show,100);
 assert.equal(readStock([null,null]),null);
 const bytes=fs.readFileSync('vendor/Montage.pdf'),src=await PDFEngine.open(bytes);
 docs=[{name:'Montage.pdf',bytes,pdf:src}];
 const cfg=pressSettings({marks:true,inner:2,outer:4,top:3,bottom:4});
 units=[0,1].map(i=>({part:{d:0,i,w:1136,h:804},spread:true,s:{...fresh(),keep:true}}));
 pubRefreshIndex();
 const f=stockLeaf({width:144,height:212,holes:'ellipse',x:12,y:32,holeW:66,holeH:78,paper:'vellum',show:50,kind:'fold',flap:42});
 units[0].stock=readStock([null,f]);units[1].stock=readStock([stockReverse(f),stockLeaf({width:113,height:198,kind:'insert'})]);
 const book=stockPages(units,cfg),faces=book.pages;
 assert.equal(faces.length,4);assert.equal(book.spreads.length,2);
 assert.equal(faces[1].below,faces[3]);assert.equal(faces[1].back,faces[2]);assert.deepEqual(stockWarning(faces[1]),[]);
 assert.equal(faces[1].c.flap,42);assert.equal(faces[2].c.x,108);
 assert.equal(faces[0].c.kind,'sheet');assert.equal(faces[3].c.kind,'insert');
 const singles=stockPages(Array.from({length:5},()=>({part:{d:0,i:0,w:568,h:804},spread:false,s:fresh()})),cfg);
 assert.deepEqual(singles.pages.map(t=>t.side),[1,0,1,0,1]);
 const films=new Map();
 for(const a of faces){
  const im=createCanvas(100,100),g=im.getContext('2d');g.fillStyle=a.idx===3?'#cc1122':'#fff';g.fillRect(0,0,100,100);films.set(a,im)
 }
 const {boxes,out}=stockPreview(book.spreads[0],faces,films,true,true);
 const {x,y,scale}=boxes[1],ctx=out.getContext('2d');
 const center=ctx.getImageData(x+45*scale,y+71*scale,1,1).data;
 assert(Math.abs(center[1]-17)<=1,'Die-cut must show underlying artwork');
 const far=ctx.getImageData(x+90*scale,y+96*scale,1,1).data;
 assert(far[1]>17&&far[1]<255,'Vellum admits partial ink from next recto');
 const closed=stockPreview(book.spreads[0],faces,films,false,false);
 near(closed.boxes[1].width/closed.boxes[1].scale,144);
 const risk=stockDamage(faces[1],{items:[{type:'text',x:.2,y:.2,w:.2,h:.05},{type:'text',x:.7,y:.2,w:.2,h:.05},{type:'image',x:.2,y:.2,w:.2,h:.1}]});
 assert.equal(risk.length,3,'Die and crease hits should appear in the report');
 const before=JSON.stringify(units);
 const pack=await stockPackage(faces,cfg);
 const files=fflate.unzipSync(new Uint8Array(await pack.arrayBuffer()));
 assert.deepEqual(Object.keys(files),['Book.pdf','Dielines.pdf','Notes.txt']);
 const b=await PDFLib.PDFDocument.load(files['Book.pdf']),d=await PDFLib.PDFDocument.load(files['Dielines.pdf']);
 assert.equal(b.getPageCount(),4);assert.equal(d.getPageCount(),4);
 for(const [i,a] of faces.entries()){
  const p=b.getPage(i),die=d.getPage(i);
  const trim=p.getTrimBox();
  near(trim.width,pts(stockWidth(a.c)));near(trim.height,pts(a.c.height));
  near(p.getBleedBox().width,trim.width+pts(6));near(p.getBleedBox().height,trim.height+pts(7));
  assert.deepEqual(die.getTrimBox(),trim);assert.deepEqual(die.getMediaBox(),p.getMediaBox())
 }
 const body=await PDFEngine.open(files['Book.pdf']);
 const text=(await body.lines(0)).map(q=>q.text).join(' ');
 assert(text.includes('Поле'),text);
 assert(!(await body.lines(1)).map(q=>q.text).join(' ').includes('Поле Контур'));
 assert(fflate.strFromU8(files['Notes.txt']).includes('калька'));
 assert.equal(JSON.stringify(units),before);
 if(process.env.STOCK_PROOF)for(const [k,v] of Object.entries(files))fs.writeFileSync('build/sk-'+k,v);
 await body.close();await src.close();console.log('Physical edition · vellum, windows, mixed sizes, folded extension, synchronized PDF boxes and live text OK.');
})().catch(e=>{console.error(e.stack?.slice(-1100));process.exitCode=1})

