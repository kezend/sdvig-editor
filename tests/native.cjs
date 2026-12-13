'use strict';
// Exercise native image decoding and the physical cut path independently
// of the scene transformer. No exported or rasterized page is a fixture.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createCanvas}=require('./runtime.cjs');
const {PDFDocument,rgb,degrees,pushGraphicsState,popGraphicsState,rectangle,clip,endPath}=require('pdf-lib');
if(process.env.NATIVE_ENGINE)require(process.env.NATIVE_ENGINE);
globalThis.canvas=createCanvas;
globalThis.clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(n,hi));
vm.runInThisContext(fs.readFileSync('src/render.js','utf8'));
function pixels(c){return c.originalPixels||c.getContext('2d').getImageData(0,0,c.width,c.height).data}
function raster(width,height,alpha=false){
 const c=createCanvas(width,height),g=c.getContext('2d'),raw=g.createImageData(width,height);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4;
  raw.data[i]=(x*97+y*31)%256;raw.data[i+1]=(x*11+y*85)%256;raw.data[i+2]=(x*23+y*49)%256;
  raw.data[i+3]=alpha?[0,64,128,192,255][x%5]:255
 }
 g.putImageData(raw,0,0);
 return c
}
(async()=>{
 const doc=await PDFDocument.create();
 const original=raster(4211,13),transparent=raster(123,235,true),normal=raster(240,160);
 const add=c=>doc.embedPng(c.toBuffer('image/png'));
 const pic=await add(original),soft=await add(transparent),plain=await add(normal);
 const page=doc.addPage([720,360]);
 page.drawImage(pic,{x:310,y:140,width:100,height:70});
 const colors={Red:[1,0,0],Blue:[0,0,1],Gray:[.5,.5,.5],Black:[0,0,0],Rotated:[0,1,0]};
 for(const [j,[t,val]] of Object.entries(colors).entries()){
  const [x,y]=[[23,335],[23,305],[230,305],[23,275],[575,55]][j];
  page.drawText(t,{x,y,color:rgb(...val),size:18,rotate:degrees(j===4?90:0)})
 }
 const second=doc.addPage([720,360]);
 second.drawImage(soft,{x:240,y:78,width:240,height:124});
 const third=doc.addPage([720,360]);
 third.drawImage(plain,{x:280,y:22,width:120,height:80,rotate:degrees(90)});
 third.pushOperators(pushGraphicsState(),rectangle(388,100,60,80),clip(),endPath());
 third.drawImage(plain,{x:388,y:100,width:120,height:80});
 third.pushOperators(popGraphicsState());
 const bytes=await doc.save(),pdf=await PDFEngine.open(bytes);
 docs=[{pdf,bytes,name:'native.pdf'}];index=0;
 const wide={part:{d:0,i:0,w:720,h:360},s:{paper:'white'},spread:true};
 units=[wide];
 const preview=await prepare(wide,0,196);
 assert(preview.input.images[0].bitmap.width<original.width);
 assert.deepEqual(Object.fromEntries(preview.input.lines.map(q=>[q.text,q.sourceInk])),{
  Red:'#ff0000',Blue:'#0000ff',Black:'#000000',Gray:'#808080',Rotated:'#00ff00'
 });
 assert.equal((await pdf.lines(0)).find(q=>q.text==='Red').sourceInk,'#ff0000');
 const opts={lossless:true};
 const b=await prepare(wide,0,196,true,opts),image=b.input.images[0];
 assert.equal(image.bitmap.width,4211);assert.equal(image.bitmap.height,13);
 assert.deepEqual(pixels(image.bitmap),pixels(original));
 const [left,right]=[0,1].map(j=>leafBuffer(b,wide,j).input.images[0].bitmap);
 assert.equal(left.width+right.width,original.width);
 for(const j of [0,1]){
   const unit={part:{...wide.part,cut:j?'R':'L',w:360},s:wide.s};
   const leaf=await prepare(unit,0,209,true,opts),cut=leaf.input.images[0].bitmap;
   const expected=j?right:left;
   assert.equal(cut.width,expected.width);
   assert.deepEqual(pixels(cut),pixels(expected));
   const base=pixels(original),crop=pixels(cut);
   const offset=j?left.width:0;
   for(let y=0;y<original.height;y++){
    const k=4*(y*original.width+offset);
    assert.deepEqual(crop.subarray(4*y*cut.width,4*(y+1)*cut.width),base.subarray(k,k+cut.width*4));
   }
 }
 const alpha=await pdf.render(1,193,opts);
 const rgba=alpha.images[0].bitmap;
 assert.equal(rgba.width,transparent.width);assert.equal(rgba.height,transparent.height);
 assert(rgba.originalPixels instanceof Uint8ClampedArray);
 const actual=pixels(rgba),expected=pixels(transparent);
 for(let i=3;i<actual.length;i+=4)assert.equal(actual[i],expected[i]);
 const transformed=await pdf.render(2,193,opts);
 assert.deepEqual(transformed.images.map(q=>[q.bitmap.width,q.bitmap.height]),[[160,240],[120,160]]);
 console.log('Native PDF photo samples, alpha, rotation, clipping, odd-width facing cuts and solid text inks OK');
 await pdf.close()
})().catch(e=>{console.error(String(e.stack).slice(0,900));process.exit(1)})
