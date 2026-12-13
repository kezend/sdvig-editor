'use strict';
// Self-contained exercises for the same PDF modules as Sdvig.html. A small
// synthetic LUT makes the conversion test portable. Real press profiles
// on this machine are used solely for verification, never redistributed.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
require('./runtime.cjs');
globalThis.fflate=require('../vendor/zip.js');
vm.runInThisContext(fs.readFileSync('vendor/pdf-lib.js','utf8'));
vm.runInThisContext(['fonts','vector','print-profile','press-original','press'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join(';\n'));
globalThis.assetData={};
const name=PDFLib.PDFName.of;
const get=(obj,k)=>obj.lookup(name(k));
const text=x=>new TextDecoder().decode(x);
const unpack=o=>PDFLib.decodePDFRawStream(o).decode();
function sample(width=1){
 const buf=Buffer.alloc(18000);let start=132+12*7,index=132;
 const put=(p,n)=>buf.writeUInt32BE(n,p),put2=(p,n)=>buf.writeUInt16BE(n,p);
 buf.write('prtrCMYKLab ',12);buf.write('acsp',36);buf[8]=2;buf[9]=0x10;put(128,7);
 function tag(id,type,n,at=start){
  buf.write(id,index);put(index+4,at);put(index+8,n);buf.write(type,at);
  index+=12;if(at===start)start+=4*Math.ceil(n/4);return at
 }
 const p=tag('desc','desc',96);put(p+8,5);buf.write('Test',p+12);
 tag('cprt','text',16);tag('wtpt','XYZ ',20);
 for(const a of [3,4]){
  const b=7-a,len=(width===1?48:52)+width*(256*7+b*2**a);
  const j=tag(a===3?'B2A0':'A2B0','mft'+width,len);
  tag(a===3?'B2A1':'A2B1','mft'+width,len,j);
  buf[j+8]=a;buf[j+9]=b;buf[j+10]=2;
  for(let k of [12,28,44])put(j+k,65536);
  if(width===2){put2(j+48,256);put2(j+50,256)}
  let q=j+(width===1?48:52);
  function sample(n){if(width===1)buf[q]=n;else put2(q,n*257);q+=width}
  for(let c=0;c<a*256;c++)sample(c%256);
  for(let i=0;i<2**a;i++)for(let k=0;k<b;k++)sample(k===3?(i>=4?0:255):0);
  for(let c=0;c<b*256;c++)sample(c%256)
 }
 put(0,start);return new Uint8Array(buf.subarray(0,start))
}
async function documentFixture(){
 const d=await PDFLib.PDFDocument.create(),p=d.addPage([180,270]);
 p.setTrimBox(5,5,170,260);p.setBleedBox(2,2,176,266);
 d.setTitle('Набор & печать');
 const c=document.createElement('canvas');c.width=60;c.height=30;
 const g=c.getContext('2d');g.fillStyle='#72a0b4';g.fillRect(0,0,60,30);
 const scene={w:180,h:270,items:[
  {type:'image',bitmap:c,x:.1,y:.4,w:.75,h:.5},
  {type:'rect',x:.2,y:.25,w:.25,h:.1,color:'#8d46a5',opacity:.5},
  {type:'text',text:'Сдвиг',w:.7,h:.1,x:.12,y:.15,baseline:.22,px:.07,font:'Onest',weight:400,color:'#101012'}
 ]};
 await onestVectorLayer(d,{lossless:true,blackType:true,strictMetrics:true}).drawScene(p,scene,0,180);
 return new Blob([await d.save()],{type:'application/pdf'})
}
(async()=>{
 const orig=await documentFixture(),model=printICC.parse(sample());
 assetData[model.key]=model.bytes;
 assert.throws(()=>printICC.parse(printICC.srgb()),/CMYK/);
 const broken=sample();broken[136]=231;assert.throws(()=>printICC.parse(broken),/ICC/);
 for(const w of [1,2]){
  const map=printICC.converter(printICC.parse(sample(w)));
  assert.equal(map(0,0,0)[3],255);assert(map(255,255,255)[3]<2)
 }
 const apple='/Library/ColorSync/Profiles/Recommended/CoatedFOGRA39.icc';
 if(fs.existsSync(apple)){
  const data=printICC.parse(new Uint8Array(fs.readFileSync(apple)));
  if(data.name==='Coated FOGRA39 (ISO 12647-2:2004)'){
   // Relative colorimetric sRGB reference from LittleCMS.
   const map=printICC.converter(data);
   const tests=[[[0,0,0],[232,201,158,250]],[[180,100,180],[97,181,0,0]],[[0,0,255],[243,193,0,0]]];
   for(const [rgb,out] of tests)assert(map(...rgb).every((n,i)=>Math.abs(n-out[i])<=2))
  }
 }
 assert.equal(await printColourPDF(orig,{}),orig);
 await assert.rejects(()=>printColourPDF(orig,{colourMode:'rgb'}),/CMYK/);
 const invalid=await PDFLib.PDFDocument.create(),sheet=invalid.addPage([70,80]);
 sheet.drawText('Not embedded');sheet.setTrimBox(0,0,70,80);
 const unembedded=new Blob([await invalid.save()]);
 await assert.rejects(()=>printColourPDF(unembedded,{colourMode:'rgb',icc:model.key}),/невстроенные/);
 for(const colourMode of ['rgb','cmyk']){
  const profile=pressSettings({colourMode,icc:model.key,iccName:model.name});
  const out=await printColourPDF(orig,profile);
  const bytes=new Uint8Array(await out.arrayBuffer());
  assert.equal(text(bytes.slice(0,8)),'%PDF-1.6');
  const d=await PDFLib.PDFDocument.load(bytes,{updateMetadata:false});
  const cat=d.catalog,icc=get(get(cat,'OutputIntents').lookup(0),'DestOutputProfile');
  assert.deepEqual(Array.from(unpack(icc)),Array.from(model.bytes));
  const xmp=text(get(cat,'Metadata').getContents());
  assert(xmp.includes('pdfxid:GTS_PDFXVersion>PDF/X-4<'));
  assert(xmp.includes('Набор &amp; печать'));
  assert.equal(d.context.trailerInfo.ID.size(),2);
  const page=d.getPage(0),res=page.node.Resources();
  assert.equal(page.getTrimBox().width,170);assert.equal(page.getBleedBox().height,266);
  const photo=d.context.lookup(get(res,'XObject').entries()[0][1]);
  const commands=page.node.Contents().asArray().map(r=>text(unpack(d.context.lookup(r)))).join(' ');
  assert(commands.includes('0 0 0 1 k'));
  if(colourMode==='rgb'){
   assert.equal(String(get(photo.dict,'ColorSpace')),'/DeviceRGB');
   assert.equal(String(get(get(res,'ColorSpace'),'DefaultRGB').lookup(0)),'/ICCBased');
   assert(commands.includes(' rg'))
  }else{
   assert.equal(String(get(photo.dict,'ColorSpace')),'/DeviceCMYK');
   const ink=unpack(photo);
   assert.equal(ink.length,60*30*4);assert.equal(ink[3],printICC.converter(model)(114,160,180)[3]);
   assert(!commands.includes(' rg'))
  }
  const doc=await PDFEngine.open(bytes);
  const proof=await doc.render(0,400,{previewOnly:true});
  assert(proof.canvas.height===400);
  assert((await doc.lines(0)).map(t=>t.text).join('').includes('Сдвиг'));
  await doc.close()
 }
 console.log('ICC validation, LUT8/LUT16, RGB and CMYK PDF/X-4 structure, vector text, raster conversion, print boxes and rejection of missing fonts OK')
})().catch(err=>{console.error(String(err.stack).slice(0,850));process.exitCode=1})

