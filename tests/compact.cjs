'use strict';
// Exercise the exact PDF codecs included in the offline app, not a server
// implementation. Source image samples, masks and colour metadata must survive.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
globalThis.fflate=require('../vendor/zip.js');
vm.runInThisContext(fs.readFileSync('vendor/pdf-lib.js','utf8'));
vm.runInThisContext(fs.readFileSync('src/pdf-compact.js','utf8'));
const {PDFDocument,PDFName,PDFRawStream}=PDFLib, N=k=>PDFName.of(k);
function armor(raw){
 let result='';
 for(let i=0;i<raw.length;i+=4){
  let x=0,g='';
  for(let j=0;j<4;j++)x=x*256+(raw[i+j]||0);
  if(!x&&i+4<=raw.length){result+='z';continue}
  for(let j=0;j<5;j++){g=String.fromCharCode(33+x%85)+g;x=Math.floor(x/85)}
  result+=g.slice(0,Math.min(5,raw.length-i+1))
 }
 return new Uint8Array(Buffer.from(result.match(/.{1,59}/g).join('\r\n')+'~>'))
}
async function fixture(){
 const pdf=await PDFDocument.create(),ctx=pdf.context,page=pdf.addPage([250,270]);
 const add=(data,options)=>ctx.register(ctx.stream(data,options));
 const filters={Filter:['ASCII85Decode','FlateDecode']};
 const image={Type:'XObject',Subtype:'Image',Width:48,Height:48,BitsPerComponent:8,ColorSpace:'DeviceRGB'};
 const gray={...image,ColorSpace:'DeviceGray'};
 const alpha=Uint8Array.from({length:2304},(_,i)=>i%256);
 const mask=add(alpha,gray);
 const colors=Uint8Array.from({length:6912},(_,i)=>(i*11)%256);
 const compressed=fflate.zlibSync(colors,{level:0});
 const wrapped=armor(compressed);
 const make=(extra={})=>add(wrapped,{...image,SMask:mask,...filters,...extra});
 const first=make(),twin=make(),different=make({Decode:[1,0,1,0,1,0]});
 const decode=[null,{Predictor:1,Colors:3,Columns:48,BitsPerComponent:8}];
 const predictor=make({DecodeParms:decode});
 const hex=add(new Uint8Array(Buffer.from(Buffer.from(alpha).toString('hex')+'>')),{...gray,Filter:'ASCIIHexDecode'});
 const tagged=make({StructParent:9});
 const resources=ctx.obj({XObject:{first,twin,different,predictor,hex,tagged}});
 page.node.set(N('Resources'),resources);
 const group=ctx.register(ctx.obj([twin,first]));
 pdf.catalog.set(N('TestImages'),group);
 page.node.set(N('Contents'),add(new Uint8Array(Buffer.from('q 96 0 0 96 15 25 cm /first Do Q\nq 96 0 0 96 15 145 cm /twin Do Q\n')),{}));
 const bytes=await pdf.save({useObjectStreams:false});
 return {bytes,colors,alpha}
}
function raw(stream){
 const f=stream.dict.lookup(N('Filter'));
 return f?fflate.unzlibSync(stream.getContents()):stream.getContents()
}
async function untouched(bytes,why){
 const res=await compactPDF(bytes);
 assert.equal(res.reason,why);assert.equal(res.changed,false);
 assert.equal(res.bytes,bytes);assert.equal(res.saved,0)
}
(async()=>{
 const {bytes,colors,alpha}=await fixture();
 const copy=bytes.slice();
 const events=[];
 const out=await compactPDF(bytes,async(n,total)=>events.push(n/total));
 assert(out.changed&&out.size<bytes.length/2);
 assert.equal(out.merged,2);assert.equal(out.unwrapped,6);assert(out.compressed>0);
 assert.equal(out.originalSize,bytes.length);assert.equal(out.saved,bytes.length-out.size);
 assert.deepEqual(bytes,copy);assert.equal(events[0],0);assert.equal(events.at(-1),1);
 assert(events.every((n,i)=>!i||n>=events[i-1]));
 const parsed=await PDFDocument.load(out.bytes,{updateMetadata:false});
 const dict=parsed.getPage(0).node.Resources().lookup(N('XObject'));
 const get=k=>dict.lookup(N(k));
 assert.equal(dict.get(N('first')),dict.get(N('twin')));
 assert.equal(parsed.catalog.lookup(N('TestImages')).get(0),dict.get(N('first')));
 for(const k of ['different','tagged','predictor'])assert.notEqual(dict.get(N(k)),dict.get(N('first')));
 assert.equal(get('different').dict.get(N('Decode')).toString(),'[ 1 0 1 0 1 0 ]');
 for(const k of ['first','twin','different','tagged','predictor']){
  const obj=get(k);
  assert.deepEqual(raw(obj),colors);
  assert.equal(obj.dict.get(N('ColorSpace')),N('DeviceRGB'));
  assert.deepEqual(raw(obj.dict.lookup(N('SMask'))),alpha)
 }
 assert.deepEqual(raw(get('hex')),alpha);
 assert.equal(get('predictor').dict.lookup(N('DecodeParms')).get(0).get(N('Columns')).asNumber(),48);
 const stop=new Error('cancel');
 await assert.rejects(compactPDF(bytes,n=>{if(n>0)throw stop}),x=>x===stop);
 await untouched(new Uint8Array([97,98,99]),'unsafe');
 for(const reason of ['signed','encrypted']){
  const doc=await PDFDocument.create();
  doc.addPage();
  if(reason==='signed')doc.catalog.set(N('AcroForm'),doc.context.obj({Fields:[{FT:'Sig'}]}));
  else doc.context.trailerInfo.Encrypt=doc.context.register(doc.context.obj({Filter:'Standard'}));
  await untouched(await doc.save(),reason)
 }
 const empty=await PDFDocument.create();empty.addPage();
 await untouched(await empty.save(),'optimal');
 const demo=new Uint8Array(fs.readFileSync('vendor/Montage.pdf'));
 const jpeg=async data=>(await PDFDocument.load(data)).context.enumerateIndirectObjects().map(([,obj])=>obj)
  .filter(obj=>obj instanceof PDFRawStream&&String(obj.dict.lookup(N('Filter'))).includes('DCTDecode'))
  .map(obj=>obj.getContents());
 const before=await jpeg(demo);assert(before.length);
 const result=await compactPDF(demo);assert(result.size<=demo.length);
 assert.deepEqual(await jpeg(result.bytes),before);
 console.log('Compact PDF OK · identical JPEG bytes and Flate samples, masks, filters, deduplication, cancellation and signed/encrypted fallback')
})().catch(err=>{console.error(err.stack?.slice(0,650));process.exitCode=1});
