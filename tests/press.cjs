'use strict';
// End-to-end proof of the actual standalone HTML. Use independent PDF.js
// renders of the original and the cropped result for pixel comparisons.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {PDFEngine,createCanvas}=require('./runtime.cjs');
vm.runInThisContext(fs.readFileSync('vendor/pdf-lib.js','utf8'));
globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync('Sdvig.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
const {PDFDocument,PDFName,rgb,StandardFonts}=PDFLib;
const near=(a,b)=>assert(Math.abs(a-b)<1e-5,'Expected '+b+', found '+a);
const pt=x=>72*x/25.4;
const box=(r,x,y,width,height)=>{
 near(r.x,x);near(r.y,y);near(r.width,width);near(r.height,height)
};
const c1=[224,38,36],c2=[33,131,75],c3=[53,76,195],c4=[239,182,24],white=[255,255,255];
const ink=c=>rgb(...c.map(n=>n/255));
function pixel(g,x,y){
 return Array.from(g.getImageData(Math.floor(x),Math.floor(y),1,1).data.slice(0,3))
}
function isColor(actual,c,label){
 assert(c.every((v,i)=>Math.abs(v-actual[i])<=3),label+' expected '+c+', saw '+actual)
}
async function fixture(){
 const file=await PDFDocument.create(),font=await file.embedFont(StandardFonts.Helvetica);
 function side(p,x,w,label,color){
  p.drawRectangle({x,y:0,width:w,height:288,color:ink(color)});
  p.drawRectangle({x:x+30,y:45,width:43,height:82,color:ink(c4)});
  p.drawText(label,{x:x+30,y:195,size:14,font});
 }
 const wide=file.addPage([360,288]);
 side(wide,0,180,'LEFT',c1);side(wide,180,180,'RIGHT',c2);
 // Distinct bands at the *outside* of the source, 6 pt wide. Test mirror
 // orientation as well as the placement and color of each sampled strip.
 for(const x of [0,354])wide.drawRectangle({x,y:36,width:6,height:72,color:ink(c3)});
 side(file.addPage([180,288]),0,180,'FIRST',c3);
 side(file.addPage([216,288]),0,216,'SECOND',c4);
 const turn=file.addPage([260,180]);turn.setCropBox(12,20,192,120);
 turn.node.set(PDFName.of('UserUnit'),file.context.obj(1.5));
 turn.setRotation(PDFLib.degrees(90));
 turn.drawRectangle({x:0,y:0,width:260,height:180,color:ink(c4)});
 turn.drawRectangle({x:12,y:20,width:192,height:120,color:ink(c1)});
 turn.drawRectangle({x:12,y:80,width:192,height:60,color:ink(c2)});
 turn.drawText('ROTATED',{x:50,y:50,size:14,font});
 const photo=createCanvas(180,288),g=photo.getContext('2d');
 g.fillStyle='rgb('+c1.join(',')+')';g.fillRect(0,0,180,288);
 g.fillStyle='rgb('+c3.join(',')+')';g.fillRect(0,180,6,72);
 const image=await file.embedPng(photo.toBuffer('image/png'));
 const last=file.addPage([180,288]);
 last.drawImage(image,{x:0,y:0,width:180,height:288});
 last.drawText('PHOTO',{x:40,y:125,size:13,font});
 return file.save()
}
async function proof(jobs,settings={}){
 const cfg=pressSettings({marks:true,inner:2,outer:5,bottom:3,top:4,...settings});
 const result=await exportArt(jobs,'split',96,false,undefined,{press:cfg});
 assert.equal(result.ext,'pdf');assert.deepEqual(result.press.cfg,cfg);
 const bytes=await result.blob.arrayBuffer();
 const pdf=await PDFDocument.load(bytes),engine=await PDFEngine.open(bytes);
 assert.equal(pdf.getPageCount(),result.press.plan.length);
 assert.equal(pdf.getPageCount(),engine.count);
 return {pdf,engine,...result.press}
}
function inspectPage(page,width,height,left,right,cfg){
 const gap=cfg.marks?pt(8):0,top=pt(cfg.top),bottom=pt(cfg.bottom);
 const Bw=width+pt(left+right),Bh=height+top+bottom;
 box(page.getTrimBox(),gap+pt(left),gap+bottom,width,height);
 box(page.getBleedBox(),gap,gap,Bw,Bh);
 box(page.getMediaBox(),0,0,Bw+gap*2,Bh+gap*2);
 box(page.getCropBox(),0,0,Bw+gap*2,Bh+gap*2);
 assert.equal(page.getRotation().angle,0);
 assert(!page.node.has(PDFName.of('UserUnit')));
 assert(!page.node.has(PDFName.of('ArtBox')))
}
async function inspectArt(result,i,col,word,band=false){
 const page=result.pdf.getPage(i),trim=page.getTrimBox(),bleed=page.getBleedBox();
 const {width,height}=page.getSize(),scale=4;
 const {canvas,lines}=await result.engine.render(i,Math.max(width,height)*scale);
 const g=canvas.getContext('2d'),sx=canvas.width/width,sy=canvas.height/height;
 const sample=(x,y)=>pixel(g,x*sx,(height-y)*sy);
 const l=trim.x,r=l+trim.width,b=trim.y,t=b+trim.height;
 const x0=bleed.x,x1=x0+bleed.width,y0=bleed.y,y1=y0+bleed.height;
 if(word)assert.equal(lines.map(t=>t.text).filter(v=>v.includes(word)).length,1,'Missing or repeated '+word);
 const ink=result.cfg.fill?col:white;
 const test=(x,y,c)=>isColor(sample(x,y),c,'leaf '+i+' at '+x+', '+y);
 test(l+8,t-8,col);test(r-8,b+8,col);
 for(const x of [(x0+l)/2,(x1+r)/2]){
  if(x<=l&&l-x0<.1||x>=r&&x1-r<.1)continue;
  test(x,b+trim.height*.5,ink);
  for(const y of [(y0+b)/2,(y1+t)/2])test(x,y,ink)
 }
 for(const y of [(y0+b)/2,(y1+t)/2])test(l+trim.width*.5,y,ink);
 if(band){
  const x=i===0?l:r,sign=i===0?-1:1;
  test(x+sign*2,b+60,c3);test(x+sign*9,b+60,col)
 }
 if(result.cfg.marks){
  const mark=(x,y,horizontal)=>{
   let darkest=255;
   for(let k=-2;k<=2;k++){
    const v=sample(x+(horizontal?0:k/sx),y+(horizontal?k/sy:0));
    darkest=Math.min(darkest,Math.max(...v))
   }
   assert(darkest<195,'Missing crop mark at '+x+', '+y)
  };
  for(const a of [l,r])for(const k of [pt(4),height-pt(4)])mark(a,k,false);
  for(const a of [b,t])for(const k of [pt(4),width-pt(4)])mark(k,a,true);
  for(const a of [l,r])for(const k of [pt(7.6),height-pt(7.6)])test(a,k,white)
 }
}
async function compareTrim(source,result,expected){
 const reference=await PDFDocument.load(source),target=await PDFDocument.load(await result.pdf.save());
 const pref=await PDFDocument.create();
 const copies=await pref.copyPages(reference,expected.map(([i])=>i));
 for(const [n,[,j]] of expected.entries()){
  const sourcePage=pref.addPage(copies[n]);
  if(j!=null)sourcePage.setCropBox(j*180,0,180,288);
  const p=target.getPage(n),{x,y,width,height}=p.getTrimBox();
  p.setCropBox(x,y,width,height)
 }
 const a=await PDFEngine.open(await pref.save()),b=await PDFEngine.open(await target.save());
 try{
  for(const n of expected.keys()){
   const render=async pdf=>{
    const {canvas}=await pdf.render(n,576,{previewOnly:true});
    return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
   };
   const before=await render(a),after=await render(b);
   assert.equal(before.length,after.length);
   let delta=0;
   for(let k=0;k<before.length;k++)delta+=Math.abs(before[k]-after[k]);
   assert(delta/before.length<.1,'Trimmed content changed on leaf '+n+' by '+(delta/before.length))
  }
 }finally{await a.close();await b.close()}
}
(async()=>{
 const bytes=await fixture(),pdf=await PDFEngine.open(bytes);
 docs=[{pdf,bytes,name:'Four pages.pdf'}];
 const leaf=async i=>{
  const {width:w,height:h}=await pdf.size(i);
  return {part:{d:0,i,w,h},spread:i===0,s:fresh()}
 };
 const [wide,a,b,turn]=await Promise.all([0,1,2,3].map(leaf));
 const pair={part:a.part,right:b.part,prev:[a,b],spread:true,s:fresh()};
 units=[wide,pair,turn];
 const jobs=units.map((u,i)=>({u,i}));
 const initial=JSON.stringify(units);
 const mixed=await proof(jobs);
 assert.equal(mixed.pdf.getPageCount(),5);
 assert.equal(new Set(mixed.pdf.getPages().map(p=>String(p.ref))).size,5);
 assert.deepEqual(mixed.plan.map(p=>p.part),[0,1,0,1,null]);
 for(const [i,[width,left,right,col,word]] of [[180,5,2,c1,'LEFT'],[180,2,5,c2,'RIGHT'],[180,5,2,c3,'FIRST'],[216,2,5,c4,'SECOND'],[180,2,5,c1,'ROTATED']].entries()){
  inspectPage(mixed.pdf.getPage(i),width,288,left,right,mixed.cfg);
  if(i!==4)await inspectArt(mixed,i,col,word,i<2)
 }
 assert(mixed.issues.some(v=>v.code==='wide'));
 assert(mixed.issues.some(v=>v.code==='format'));
 assert(mixed.issues.some(v=>v.code==='fontEmbed'));
 assert(!mixed.issues.some(v=>v.code==='raster'));
 await compareTrim(bytes,mixed,[[0,0],[0,1],[1],[2],[3]]);
 await mixed.engine.close();
 const rightOnly=await proof([{u:wide,i:0,side:1}],{marks:false,fill:false});
 assert.equal(rightOnly.pdf.getPageCount(),1);
 inspectPage(rightOnly.pdf.getPage(0),180,288,2,5,rightOnly.cfg);
 await inspectArt(rightOnly,0,c2,'RIGHT');
 assert(rightOnly.issues.some(v=>v.code==='empty'));
 await rightOnly.engine.close();
 const uncut=await proof([jobs[0]],{wide:false,marks:false});
 assert.equal(uncut.pdf.getPageCount(),1);
 // A wide sheet explicitly treated as one page takes recto/verso margins.
 inspectPage(uncut.pdf.getPage(0),360,288,2,5,uncut.cfg);
 assert.equal(uncut.plan[0].fold,0);
 assert.equal(pressPlan([jobs[2]],uncut.cfg)[0].box.side,0);
 assert.equal(pressPlan([jobs[2]],mixed.cfg)[0].box.side,1);
 await compareTrim(bytes,uncut,[[0]]);
 await uncut.engine.close();
 const selected=await proof([{u:pair,i:1,side:1}],{inner:0});
 inspectPage(selected.pdf.getPage(0),216,288,0,5,selected.cfg);
 await inspectArt(selected,0,c4,'SECOND');await selected.engine.close();
 assert.equal(JSON.stringify(units),initial);
 // Force a real live compositor and a raster fallback through the same
 // proof writer. The former must reuse the image XObject in all 8 strips.
 const photo=await leaf(4),size=[180*25.4/72,288*25.4/72];
 const live={...photo,s:{...fresh(),size,keep:true,power:0}};
 const raster={...photo,s:{...fresh(),size,power:0}};
 units=[live,raster];
 const both=await proof(units.map((u,i)=>({u,i})),{black:true,firstRight:false});
 inspectPage(both.pdf.getPage(0),180,288,5,2,both.cfg);
 inspectPage(both.pdf.getPage(1),180,288,2,5,both.cfg);
 await inspectArt(both,0,c1,'PHOTO',true);
 await inspectArt(both,1,c1,null);
 assert(both.issues.some(v=>v.code==='raster'&&v.n===2));
 assert(both.issues.some(v=>v.code==='ppi'&&v.n===1&&v.message.includes('72 ppi')));
 const first=both.pdf.getPage(0);
 assert.equal(first.node.Resources().lookup(PDFName.of('XObject')).entries().length,1);
 const content=first.node.Contents().asArray().map(ref=>new TextDecoder().decode(
  PDFLib.decodePDFRawStream(both.pdf.context.lookup(ref)).decode()
 )).join('\n');
 assert(content.includes('0 0 0 1 k'),'Missing single-ink black text');
 await both.engine.close();
 await pdf.close();
 console.log('Press proof: trim, marks, sampled outer and inner bleeds, native split, paired pages, rotation, user unit and identical interior verified')
})().catch(e=>{console.error(e.stack?.slice(0,800));process.exitCode=1})
