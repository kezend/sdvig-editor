'use strict';
// Run after building Sdvig.html. Test the output objects and sample bytes,
// independently of viewer colour management and anti-aliasing at print size.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {inflateSync}=require('node:zlib');
const {createCanvas}=require('./runtime.cjs');
globalThis.PDFLib=require('pdf-lib');
globalThis.fflate=require('../vendor/zip.js');
const html=fs.readFileSync('Sdvig.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
vm.runInThisContext(js.slice(0,js.indexOf('const $=s=>document.querySelector(')));
const key=PDFLib.PDFName.of;
const val=(stream,name)=>stream.dict.lookup(key(name));
function image(pdf,n){
 const dict=pdf.getPage(n).node.Resources().lookup(key('XObject'));
 const list=dict.entries().map(([,ref])=>[ref,pdf.context.lookup(ref)])
   .filter(([,obj])=>String(val(obj,'Subtype'))==='/Image');
 assert.equal(list.length,1);
 return list[0]
}
function plane(obj,w,h,channels){
 assert.equal(val(obj,'Width').asNumber(),w);
 assert.equal(val(obj,'Height').asNumber(),h);
 assert.equal(val(obj,'BitsPerComponent').asNumber(),8);
 assert.equal(String(val(obj,'Filter')),'/FlateDecode');
 assert.equal(String(val(obj,'ColorSpace')),channels===1?'/DeviceGray':'/DeviceRGB');
 const a=inflateSync(obj.getContents());
 assert.equal(a.length,w*h*channels);
 const parms=val(obj,'DecodeParms');
 if(parms){
  assert.equal(parms.lookup(key('Predictor')).asNumber(),2);
  assert.equal(parms.lookup(key('Colors')).asNumber(),channels);
  assert.equal(parms.lookup(key('Columns')).asNumber(),w);
  for(let row=0;row<h;row++){
   const pitch=w*channels;
   for(let k=row*pitch+channels;k<(row+1)*pitch;k++)a[k]+=a[k-channels]
  }
 }
 return a
}
const W=711,H=383,rgba=new Uint8ClampedArray(W*H*4),rgb=Buffer.alloc(W*H*3),gray=Buffer.alloc(W*H),alpha=Buffer.alloc(W*H);
for(let y=0,n=0;y<H;y++)for(let x=0;x<W;x++,n++){
 const r=x&255,g=y&255,b=(x+y)&255;
 gray[n]=r;alpha[n]=(x^y)&255;
 rgb[3*n]=rgba[4*n]=r;rgb[3*n+1]=rgba[4*n+1]=g;rgb[3*n+2]=rgba[4*n+2]=b;rgba[4*n+3]=255
}
function photo(i){
 const c=createCanvas(W,H),g=c.getContext('2d'),data=g.createImageData(W,H);
 data.data.set(rgba);
 if(i===2)for(let j=0;j<alpha.length;j++)data.data[4*j+3]=alpha[j];
 if(i===3)for(let j=0;j<gray.length;j++)data.data[4*j+1]=data.data[4*j+2]=gray[j];
 g.putImageData(data,0,0);
 if(i===2)c.originalPixels=data.data;
 return c
}
(async()=>{
 // Four decoded objects, the first two equal by content but not identity.
 let flags=[];
 docs=[{pdf:{async render(i,edge,opts){
  flags.push(!!opts.lossless);
  return {canvas:createCanvas(edge,edge),lines:[],images:[{bitmap:photo(i),x:.1,y:.1,w:.8,h:.8,sourceIndex:0}]}
 }}}];
 units=[0,1,2,3].map(i=>({part:{d:0,i,w:120,h:120},spread:false,s:{...fresh(),paper:'cream',keep:true}}));
 const save=async(opts,n=units.length)=>{
  const result=await exportArt(units.slice(0,n).map((u,i)=>({u,i})),'pdf',72,false,undefined,opts);
  return PDFLib.PDFDocument.load(await result.blob.arrayBuffer())
 };
 const pdf=await save({lossless:true});
 assert.deepEqual(flags,[true,true,true,true]);
 const [a,one]=image(pdf,0),[b]=image(pdf,1),[c,two]=image(pdf,2),[,mono]=image(pdf,3);
 assert.equal(String(a),String(b));assert.notEqual(String(a),String(c));
 assert.deepEqual(plane(one,W,H,3),rgb);
 assert.deepEqual(plane(two,W,H,3),rgb);
 assert.deepEqual(plane(val(two,'SMask'),W,H,1),alpha);
 assert.deepEqual(plane(mono,W,H,1),gray);
 const normal=await save(undefined,1);
 assert.equal(flags.at(-1),false);
 assert.equal(String(val(image(normal,0)[1],'Filter')),'/DCTDecode');
 const native=globalThis.CompressionStream;
 try{
  globalThis.CompressionStream=undefined;
  const fallback=await save({lossless:true},1);
  assert.deepEqual(plane(image(fallback,0)[1],W,H,3),rgb);
 }finally{globalThis.CompressionStream=native}
 // Real PDF.js import: an ordinary tiny placed photo retains all 711 x 383
 // pixels even though the artwork is only 120 points wide, rendered at 72 dpi.
 const src=await PDFLib.PDFDocument.create();
 const png=await src.embedPng(photo(0).toBuffer('image/png'));
 const page=src.addPage([120,120]);
 page.drawImage(png,{x:6,y:14,width:60,height:60*H/W});
 const bytes=await src.save(),file=await PDFEngine.open(bytes);
 docs=[{pdf:file,bytes,name:'photo.pdf'}];units=units.slice(0,1);
 const exported=await save({lossless:true});
 assert.deepEqual(plane(image(exported,0)[1],W,H,3),rgb);
 const r=await PDFEngine.open(await exported.save());
 const check=await r.render(0,600,{lossless:true});
 const bitmap=check.images[0].bitmap;
 assert.equal(bitmap.width,W);assert.equal(bitmap.height,H);
 const pixels=bitmap.getContext('2d').getImageData(0,0,W,H).data;
 assert.deepEqual(Buffer.from(pixels),Buffer.from(rgba));
 await r.close();await file.close();
 console.log('Lossless PDF · native dimensions, RGB, alpha, grayscale, dedup, stream fallback, PDF.js roundtrip OK')
})().catch(e=>{console.error(e.stack?.slice(0,1000));process.exitCode=1})
