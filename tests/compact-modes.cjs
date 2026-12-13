'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
require('./runtime.cjs');
globalThis.fflate=require('../vendor/zip.js');
for(const f of ['vendor/pdf-lib.js','src/pdf-compact.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'));
const {PDFDocument,PDFName,PDFRawStream}=PDFLib,N=k=>PDFName.of(k);
(async()=>{
 const pdf=await PDFDocument.create(),ctx=pdf.context,page=pdf.addPage([1600,1120]);
 const W=1600,H=1120,raw=new Uint8Array(W*H*3);
 let seed=1;function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>24}
 for(let i=0;i<raw.length;i+=3){
  const g=255-Math.max(0,(random()-127)>>2);raw[i]=raw[i+1]=raw[i+2]=g;
  if(!(i%1131))raw[i+1]=205
 }
 function image(data,w,h,extra={}){
  return ctx.register(ctx.flateStream(data,{Type:'XObject',Subtype:'Image',Width:w,Height:h,BitsPerComponent:8,ColorSpace:'DeviceRGB',...extra}))
 }
 const paper=image(raw,W,H);
 const mono=Uint8Array.from({length:240*240},random);
 const alpha=image(mono,240,240,{ColorSpace:'DeviceGray'});
 const photos=Uint8Array.from({length:240*240*3},random),small=image(photos,240,240);
 const mask=image(photos,240,240,{SMask:alpha});
 page.node.set(N('Resources'),ctx.obj({XObject:{Photo1:paper,Photo2:small,Photo3:mask}}));
 page.node.set(N('Contents'),ctx.register(ctx.flateStream('q 0 0 1600 1120 re W n 1600 0 0 1120 0 0 cm /Photo1 Do Q\nq 200 0 0 200 0 0 cm /Photo2 Do Q\nq 50 0 0 50 210 0 cm /Photo3 Do Q')));
 const bytes=await pdf.save(),copy=bytes.slice();
 for(const mode of ['lossless','paper','screen']){
  const r=await compactPDF(bytes,()=>{},{mode,edge:1024,quality:81});
  assert(r.changed&&r.size<bytes.length);assert.deepEqual(bytes,copy);
  const output=await PDFDocument.load(r.bytes),o=output.context;
  const get=(ref)=>o.lookup(ref,PDFRawStream);
  assert.deepEqual(PDFLib.decodePDFRawStream(get(mask)).decode(),photos);
  assert.deepEqual(PDFLib.decodePDFRawStream(get(alpha)).decode(),mono);
  if(mode==='lossless'){
   assert.equal(r.converted,0);assert.equal(r.packedRGB,1);
   assert.deepEqual(PDFLib.decodePDFRawStream(get(paper)).decode(),raw)
  }else{
   assert.equal(r.converted,mode==='paper'?1:2);
   assert.equal(get(paper).dict.get(N('Width')).asNumber(),1024);
   assert.equal(get(paper).dict.get(N('Filter')),N('DCTDecode'));
   if(mode==='paper')assert.deepEqual(PDFLib.decodePDFRawStream(get(small)).decode(),photos)
  }
  console.log(mode,'OK',bytes.length,'→',r.size)
 }
})().catch(e=>{console.error(e.message.slice(0,410),e.stack.split('\n').slice(-3));process.exit(1)});
