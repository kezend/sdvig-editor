'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {PDFEngine}=require('./runtime.cjs');
const lib=vm.runInThisContext(fs.readFileSync('vendor/pdf-lib.js','utf8')+';PDFLib');
vm.runInThisContext(fs.readFileSync('src/press-original.js','utf8'));
const key=lib.PDFName.of;
(async()=>{
 const source=await lib.PDFDocument.create(),f=await source.embedFont(lib.StandardFonts.Helvetica);
 const ctx=source.context;
 for(const rotation of [0,90,180,270,-90,450]){
  const p=source.addPage([300,200]);
  p.setMediaBox(-35,-10,300,200);
  p.setCropBox(-12,18,190,142);
  p.setTrimBox(-10,20,180,139);
  p.setBleedBox(-13,17,192,144);
  p.setArtBox(0,20,160,120);
  p.node.set(key('UserUnit'),ctx.obj(1.5));
  p.node.set(key('Rotate'),ctx.obj(rotation));
  p.drawRectangle({x:-35,y:-10,width:300,height:200,color:lib.rgb(1,0,1)});
  p.drawRectangle({x:-12,y:18,width:190,height:142,color:lib.rgb(.94,.94,.94)});
  p.drawRectangle({x:20,y:30,width:140,height:20,color:lib.rgb(1,0,0)});
  p.drawRectangle({x:0,y:100,width:80,height:35,color:lib.rgb(0,.1,.8)});
  p.drawText('PRINT',{x:90,y:125,size:18,font:f,color:lib.rgb(0,0,0)});
  p.node.addAnnot(ctx.register(ctx.obj({Type:'Annot',Subtype:'Link',Rect:[0,0,5,5],Border:[0,0,0]})))
 }
 const blank=source.addPage([220,120]);blank.setCropBox(-50,10,190,150);
 const shared=source.addPage([300,200]);
 for(const k of ['Resources','Contents'])shared.node.set(key(k),source.getPage(0).node.get(key(k)));
 shared.setCropBox(-12,18,190,142);
 const data=await source.save();
 const from=await lib.PDFDocument.load(data),pdf=await lib.PDFDocument.create();
 const original=await PDFEngine.open(data);
 const pages=await pdf.copyPages(from,from.getPageIndices());
 for(const [i,page] of pages.entries()){
  pdf.addPage(page);
  const before=await original.size(i);
  const issues=pressOriginalIssues(pdf,page);
  if(i<6){
   for(const code of ['sourceTrim','annotations','fontEmbed'])assert(issues.some(v=>v.code===code),code);
   assert(issues.find(v=>v.code==='fontEmbed').message.includes('Helvetica'))
  }else if(i===6)assert.deepEqual(issues,[]);
  const box=pressNormalizeOriginal(pdf,page);
  assert.deepEqual(page.getSize(),before);
  assert.deepEqual(page.getCropBox(),{x:0,y:0,...before});
  assert.equal(page.getRotation().angle,0);
  assert.equal(box.width,before.width);
  for(const k of ['Annots','UserUnit','ArtBox','TrimBox','BleedBox'])assert(!page.node.has(key(k)));
 }
 const result=await PDFEngine.open(await pdf.save());
 for(const [i,page] of pages.entries()){
  const w=Math.max(page.getWidth(),page.getHeight())*2;
  const render=async engine=>{
   const {canvas,lines}=await engine.render(i,w);
   if(i!==6)assert.equal(lines.map(t=>t.text).join(''),'PRINT');
   return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
  };
  const a=await render(original),b=await render(result);
  assert.equal(a.length,b.length);
  let sum=0;
  for(let k=0;k<a.length;k++)sum+=Math.abs(a[k]-b[k]);
  assert(sum/a.length<.025,'page '+i+' differs by '+sum/a.length)
 }
 await original.close();await result.close();
 const page=pages[0];
 page.setMediaBox(0,0,305,233);page.setCropBox(0,0,305,233);
 page.translateContent(10,10);
 const shifted=await PDFEngine.open(await pdf.save());
 const {canvas}=await shifted.render(0,610);
 assert.deepEqual([...canvas.getContext('2d').getImageData(11,11,1,1).data],[255,255,255,255]);
 await shifted.close();
 console.log('press-original: 8 pages, rotations, crop, inherited resources, clipping, text and pixels verified');
})().catch(e=>{console.error(e.stack?.slice(-800));process.exit(1)})
