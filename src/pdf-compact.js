// Default mode preserves all samples. Re-encoding eligible rasters using
// JPEG requires an explicit choice. Never rasterise a whole page.
async function compactPDF(input,progress=()=>{},options={}){
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
 const originalSize=bytes.length;
 const {PDFDocument,PDFName,PDFArray,PDFDict,PDFRef,PDFRawStream,PDFInvalidObject,PDFNull}=PDFLib;
 const name=k=>PDFName.of(k);
 const get=(dict,k)=>dict.lookup(name(k));
 const same=(a,b)=>{
  if(a.length!==b.length)return false;
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;
  return true
 };
 let packedRGB=0,converted=0,images=0,compressed=0,unwrapped=0,merged=0;
 const result=(reason='',out=bytes)=>({
  bytes:out,originalSize,size:out.length,saved:originalSize-out.length,
  changed:out!==bytes,images,mode,packedRGB:reason?0:packedRGB,converted:reason?0:converted,compressed:reason?0:compressed,unwrapped:reason?0:unwrapped,merged:reason?0:merged,reason
 });
 // Let errors from the caller (including cancellation) escape intact.
 let interrupted=false,lastTick=Date.now();
 async function report(done,total){
  try{await progress(done,total)}catch(error){interrupted=true;throw error}
  if(done<total&&Date.now()-lastTick>=32){
   await new Promise(ok=>setTimeout(ok,0));lastTick=Date.now()
  }
 }
 // Remove ASCII wrapping only when its syntax and terminator are complete.
 // Both decoders are bounded by the length of the original byte stream.
 function unarmor(src,hex){
  const dst=new Uint8Array(src.length);
  let n=0,value=0,group=0,end=false;
  for(let i=0;i<src.length;i++){
   const c=src[i];
   if(c===0||c===9||c===10||c===12||c===13||c===32)continue;
   if(end)return null;
   if(hex){
    if(c===62){
     if(group)dst[n++]=value*16;
     end=true;continue
    }
    const v=c>=48&&c<=57?c-48:c>=65&&c<=70?c-55:c>=97&&c<=102?c-87:-1;
    if(v<0)return null;
    if(group)dst[n++]=value*16+v;else value=v;
    group^=1;continue
   }
   if(c===122){
    if(group)return null;
    n+=4;if(n>=dst.length)return null;
    continue
   }
   if(c===126){
    if(src[++i]!==62||group===1)return null;
    end=true;
    if(!group)continue
   }else{
    if(c<33||c>117)return null;
    value=value*85+c-33;
    if(++group<5)continue
   }
   const count=group-1;
   while(group++<5)value=value*85+84;
   if(value>0xffffffff||n+count>dst.length)return null;
   for(let j=0;j<count;j++)dst[n++]=value>>>(24-j*8);
   value=group=0
  }
  return end&&n&&n<src.length?dst.subarray(0,n):null
 }
 // Limit expansion even for tiny Flate streams declaring enormous images.
 // fflate's streaming inflater does not check the final Adler-32 on its own.
 const limit=12*1024*1024;
 function inflate(src,cap=limit){
  if(src.length<6||(src[0]&15)!==8||src[0]>120||(src[0]*256+src[1])%31||(src[1]&32))return null;
  const chunks=[];let n=0,a=1,b=0;
  const reader=new fflate.Unzlib(part=>{
   n+=part.length;if(n>cap)throw Error('Flate limit');
   for(let i=0;i<part.length;){
    const stop=Math.min(i+5552,part.length);
    while(i<stop){a+=part[i++];b+=a}
    a%=65521;b%=65521
   }
   chunks.push(part)
  });
  for(let k=0;k<src.length;){
   const end=src.length-k<=4100?src.length:k+4096;
   reader.push(src.subarray(k,end),end===src.length);k=end
  }
  if(new DataView(src.buffer,src.byteOffset+src.length-4,4).getUint32(0)!==b*65536+a)return null;
  if(chunks.length===1)return chunks[0];
  const dst=new Uint8Array(n);let at=0;
  for(const c of chunks){dst.set(c,at);at+=c.length}
  return dst
 }
 async function deflate(raw){
  // Use the browser's asynchronous lossless codec for larger streams.
  if(raw.length>2*1024*1024&&typeof CompressionStream!=='undefined'){
   const zipped=new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'));
   return new Uint8Array(await new Response(zipped).arrayBuffer())
  }
  return fflate.zlibSync(raw,{level:9})
 }
 function stripTextFilter(dict,filters,src){
  const first=String(filters[0]);
  if(first!=='/ASCII85Decode'&&first!=='/ASCIIHexDecode')return null;
  const dp=get(dict,'DecodeParms');
  if(dp&&(!(dp instanceof PDFArray)||dp.size()!==filters.length||dp.get(0)!==PDFNull))return null;
  const raw=unarmor(src,first==='/ASCIIHexDecode');
  if(!raw)return null;
  filters.shift();
  if(filters.length)dict.set(name('Filter'),dict.context.obj(filters));
  else dict.delete(name('Filter'));
  if(dp){
   const rest=dp.asArray().slice(1);
   if(rest.length)dict.set(name('DecodeParms'),dict.context.obj(rest));
   else dict.delete(name('DecodeParms'))
  }
  return raw
 }
 // Bound allocations using the pixel geometry. Other streams retain the
 // lower limit. The native reader is cancelled on the first extra byte.
 const mode=['paper','screen'].includes(options.mode)?options.mode:'lossless';
 const quality=Math.min(.98,Math.max(.52,(Number(options.quality)||86)/100));
 const maxEdge=Math.min(5000,Math.max(640,Math.round(+options.edge||1920)));
 const protectedRefs=new Set(),paperRefs=new Set();
 const number=(d,k)=>get(d,k)?.asNumber?.();
 async function expand(data,cap){
  if(cap<2*1024*1024||typeof DecompressionStream==='undefined')return inflate(data,cap);
  const rd=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  const out=new Uint8Array(cap);let offset=0;
  try{
   while(true){
    const {value,done}=await rd.read();if(done)break;
    if(value.byteLength>cap-offset){await rd.cancel();return null}
    out.set(value,offset);offset+=value.byteLength
   }
  }finally{rd.releaseLock()}
  return out.subarray(0,offset)
 }
 // PDF RunLength packets repeat each neutral RGB value three times.
 // Chromatic samples remain literal. A second pass verifies the exact
 // sample stream, including every colour channel, before using new data.
 function packets(rgb){
  const encoded=new Uint8Array(Math.floor(rgb.length*.82)+4);let at=0;
  for(let j=0;j<rgb.length;j+=3){
   if(at+5>encoded.length)return null;
   const r=rgb[j],g=rgb[j+1],b=rgb[j+2];
   if(r===g&&r===b){encoded[at++]=254;encoded[at++]=r}
   else{encoded[at++]=2;encoded[at++]=r;encoded[at++]=g;encoded[at++]=b}
  }
  encoded[at++]=128;
  return encoded.subarray(0,at)
 }
 function verifyPackets(raw,data){
  if(!data)return false;
  let p=0;
  for(let i=0;i<raw.length;i+=3){
   const op=data[p++];
   if(op===254){const x=data[p++];if(raw[i]!==x||raw[i+1]!==x||raw[i+2]!==x)return false}
   else if(op===2){if(data[p++]!==raw[i]||data[p++]!==raw[i+1]||data[p++]!==raw[i+2])return false}
   else return false
  }
  return p+1===data.length&&data[p]===128
 }
 // Identify full sheet XObjects generated by Sdvig with a 1:1 placement.
 // Exclude shared images also used at another size, and images used as masks.
 async function findPaper(doc){
  const blocked=new Set();
  for(const p of doc.getPages()){
   const x=p.node.Resources()?.lookup(name('XObject'));if(!(x instanceof PDFDict))continue;
   const contents=p.node.Contents();
   const list=contents instanceof PDFArray?contents.asArray().map(item=>doc.context.lookup(item)):[contents];
   const {width,height}=p.getSize();const count=new Map(),good=new Set();
   let valid=true;
   for(const stream of list){
    if(!(stream instanceof PDFRawStream)){valid=false;break}
    let data=stream.getContents();
    if(data.length>limit){valid=false;break}
    const f=get(stream.dict,'Filter');
    if(f===name('FlateDecode'))data=inflate(data);
    else if(f){valid=false;break}
    if(!data){valid=false;break}
    const text=new TextDecoder('latin1').decode(data);
    for(const m of text.matchAll(/\/(Photo\d+)\s+Do\b/g)){
     const key=m[1],prefix=text.slice(Math.max(0,m.index-150),m.index);
     count.set(key,(count.get(key)||0)+1);
     const placement=prefix.match(/\bq\s+(?:0\s+0\s+[\d.]+\s+[\d.]+\s+re\s+W\s+n\s+)?(?:\/Alpha\d+\s+gs\s+)?([\d.]+)\s+0\s+0\s+([\d.]+)\s+0\s+0\s+cm\s*$/);
     if(placement&&Math.abs(+placement[1]-width)<.01&&Math.abs(+placement[2]-height)<.01)good.add(key)
    }
   }
   for(const [tag,ref] of x.entries()){
    const key=String(tag).slice(1);
    if(valid&&count.get(key)===1&&good.has(key))paperRefs.add(ref);else blocked.add(ref)
   }
  }
  for(const ref of blocked)paperRefs.delete(ref)
 }
 async function photo(raw,w,h,c){
  const src=document.createElement('canvas');let target=src;
  try{
   src.width=w;src.height=h;
   const pen=src.getContext('2d',{alpha:false}),frame=pen.createImageData(w,h),rgba=frame.data;
   for(let i=0,j=0;i<raw.length;i+=c,j+=4){
    rgba[j]=raw[i];rgba[j+1]=raw[i+(c===1?0:1)];rgba[j+2]=raw[i+c-1];rgba[j+3]=255
   }
   pen.putImageData(frame,0,0);
   const scale=Math.min(1,maxEdge/Math.max(w,h));
   if(scale<1){
    target=document.createElement('canvas');
    target.width=Math.max(1,Math.round(w*scale));target.height=Math.max(1,Math.round(h*scale));
    const g=target.getContext('2d',{alpha:false});
    g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(src,0,0,target.width,target.height)
   }
   const blob=await new Promise(ok=>target.toBlob(ok,'image/jpeg',quality));
   if(!blob||blob.type!=='image/jpeg')return null;
   const data=new Uint8Array(await blob.arrayBuffer());
   if(data[0]!==255||data[1]!==216||data[data.length-2]!==255||data[data.length-1]!==217)return null;
   return {data,w:target.width,h:target.height}
  }finally{src.width=src.height=1;if(target!==src)target.width=target.height=1}
 }
 async function packImage(d,ref,data,plain){
  const w=number(d,'Width'),h=number(d,'Height'),color=String(get(d,'ColorSpace'));
  const c=color==='/DeviceRGB'?3:color==='/DeviceGray'?1:0;
  const expected=w*h*c;
  if(!c||![w,h].every(x=>Number.isInteger(x)&&x>0&&x<=16384)||number(d,'BitsPerComponent')!==8||
     expected>48*1024*1024||expected<16384||data.length<8192||data.length>48*1024*1024)return null;
  const parms=get(d,'DecodeParms');
  if(parms&&!(parms instanceof PDFDict))return null;
  const pred=parms?number(parms,'Predictor')??1:1;
  if(pred!==1&&(pred!==2||number(parms,'Columns')!==w||number(parms,'Colors')!==c||number(parms,'BitsPerComponent')!==8))return null;
  const allowJPEG=(mode==='screen'||(mode==='paper'&&paperRefs.has(ref)))&&
   !protectedRefs.has(ref)&&!['SMask','ImageMask','Mask','SMaskInData','Matte','Decode','Alternates','OPI','StructParent','OC'].some(k=>d.has(name(k)));
  if(!allowJPEG&&(c!==3||pred!==1||data.length>expected*.55))return null;
  const raw=plain?data:await expand(data,expected);
  if(!raw||raw.length!==expected)return null;
  if(allowJPEG){
   if(pred===2){
    if(plain)return null;
    const step=w*c;
    for(let j=0;j<raw.length;j+=step)for(let k=j+c;k<j+step;k++)raw[k]+=raw[k-c]
   }
   let neutral=0,bright=0,n=0;
   for(let i=0;i<raw.length;i+=c*131){
    n++;if(c===1||Math.abs(raw[i]-raw[i+1])+Math.abs(raw[i]-raw[i+2])<8)neutral++;
    if(raw[i]>168)bright++
   }
   if(mode==='screen'||(neutral>.85*n&&bright>.75*n&&Math.max(w,h)>1500)){
    const jpg=await photo(raw,w,h,c);
    if(jpg&&jpg.data.length+120<data.length){
     d.set(name('Filter'),name('DCTDecode'));d.set(name('ColorSpace'),name('DeviceRGB'));
     d.set(name('Width'),d.context.obj(jpg.w));d.set(name('Height'),d.context.obj(jpg.h));
     d.delete(name('DecodeParms'));d.delete(name('DL'));converted++;
     return jpg.data
    }
   }
  }
  if(pred===1&&c===3&&data.length<expected*.55){
   const rle=packets(raw);
   if(rle){
    const zip=await deflate(rle);
    if(zip.length+70<data.length&&verifyPackets(raw,await expand(zip,rle.length))){
     d.set(name('Filter'),d.context.obj([name('FlateDecode'),name('RunLengthDecode')]));
     d.delete(name('DecodeParms'));packedRGB++;return zip
    }
   }
  }
  return null
 }
 async function smaller(stream,ref){
  const dict=stream.dict.clone(),src=stream.getContents();
  if(!src.length||dict.has(name('F'))||dict.has(name('FFilter'))||dict.has(name('FDecodeParms'))||
     ['/Metadata','/EmbeddedFile','/XRef','/ObjStm'].includes(String(get(dict,'Type'))))return stream;
  const filter=get(dict,'Filter');
  const filters=filter instanceof PDFArray?filter.asArray().slice():filter?[filter]:[];
  if(filters.some(f=>!(f instanceof PDFName)))return stream;
  let data=stripTextFilter(dict,filters,src)||src;
  if(data!==src)unwrapped++;
  // Keep PNG/TIFF predictors, masks, /DecodeParms and ICC profiles intact.
  // Repack only the outer Flate layer, never the already-decoded pixels.
  const plain=!filters.length&&!dict.has(name('DecodeParms'));
  const flated=filters.length===1&&String(filters[0])==='/FlateDecode';
  if((plain||flated)&&get(dict,'Subtype')===name('Image')){
   try{
    const d=dict.clone(),q=await packImage(d,ref,data,plain);
    if(q){compressed++;return PDFRawStream.of(d,q)}
   }catch(_){/* Unsupported image. Only try the original lossless route below. */}
  }
  if((plain||flated)&&data.length>=96&&data.length<=limit&&
     !(flated&&data!==src&&data.length>128*1024)){
   try{
    const raw=plain?data:inflate(data);
    if(raw&&raw.length>=96){
     const zipped=await deflate(raw);
     if(zipped.length+(plain?24:0)<data.length&&same(raw,inflate(zipped)||[])){
      data=zipped;
      if(plain)dict.set(name('Filter'),name('FlateDecode'));
      compressed++
     }
    }
   }catch(_){/* Unknown or oversized streams stay in their original encoding. */}
  }
  return data===src?stream:PDFRawStream.of(dict,data)
 }
 // Only anonymous image XObjects can be shared. Never merge tagged,
 // optional-content or named images, pages, fonts or form resources.
 const imageKeys=new Set(['Type','Subtype','Width','Height','ColorSpace','BitsPerComponent','Intent','ImageMask','Mask',
  'Decode','Interpolate','SMask','SMaskInData','Matte','Length','Filter','DecodeParms','DL'].map(k=>'/'+k));
 const known=new Map(),redirect=new Map();
 function share(ref,stream){
  const data=stream.getContents(),fields=[];
  for(const [key,value] of stream.dict.entries()){
   if(!imageKeys.has(String(key)))return;
   if(key!==PDFName.Length)fields.push([String(key),String(value)])
  }
  // A short sample just selects the candidate bucket. An exact byte
  // comparison is required even when dictionaries and sizes are identical.
  let hash=0;
  for(let i=0;i<data.length;i+=Math.max(1,data.length>>>6))hash=(Math.imul(hash,31)+data[i])|0;
  const key=JSON.stringify([fields.sort(),data.length,hash]);
  const target=known.get(key);
  if(!target)known.set(key,{ref,data});
  else if(same(target.data,data))redirect.set(ref,target.ref)
 }
 function walk(object,inspect,relink=false,depth=0){
  if(depth>120)throw Error('PDF depth');
  if(object instanceof PDFRawStream)object=object.dict;
  const array=object instanceof PDFArray;
  if(!array&&!(object instanceof PDFDict))return;
  if(!array&&inspect)inspect(object);
  const entries=array?object.asArray().entries():object.entries();
  for(const [key,value] of entries){
   if(value instanceof PDFRef){
    if(relink&&redirect.has(value))object.set(key,redirect.get(value))
   }else if(value instanceof PDFArray||value instanceof PDFDict)walk(value,inspect,relink,depth+1)
  }
 }
 try{
  const total=1000;
  await report(0,total);
  const doc=await PDFDocument.load(bytes,{updateMetadata:false,throwOnInvalidObject:true});
  if(doc.isEncrypted||doc.context.trailerInfo.Encrypt)return result('encrypted');
  const ctx=doc.context,objects=ctx.enumerateIndirectObjects(),streams=[];
  if(+ctx.header.major!==1||!doc.getPageCount())return result('unsafe');
  let reason='';
  function inspect(dict){
   for(const key of ['SMask','Mask']){const ref=dict.get(name(key));if(ref instanceof PDFRef)protectedRefs.add(ref)}
   if(dict.has(name('ByteRange'))||dict.has(name('Perms'))||get(dict,'FT')===name('Sig')||
      get(dict,'Type')===name('Sig')||get(dict,'Type')===name('DocTimeStamp'))reason='signed';
   else if(dict.has(name('Linearized'))||dict.has(name('XFA')))reason=reason||'unsafe'
  }
  let work=0;
  for(const [ref,obj] of objects){
   if(obj instanceof PDFInvalidObject)return result('unsafe');
   walk(obj,inspect);
   if(obj instanceof PDFRawStream){
    if(get(obj.dict,'Length')?.asNumber()!==obj.getContentsSize())return result('unsafe');
    const image=get(obj.dict,'Subtype')===name('Image');
    if(image)images++;
    const weight=obj.getContentsSize()+8192;
    streams.push({ref,stream:obj,image,weight});work+=weight
   }
  }
  if(reason)return result(reason);
  if(mode==='paper')try{await findPaper(doc)}catch{paperRefs.clear()}
  await report(40,total);
  let done=0,previous=40;
  for(const entry of streams){
   const {ref,image,weight}=entry;
   const stream=await smaller(entry.stream,ref);
   if(stream!==entry.stream)ctx.assign(ref,stream);
   if(image)share(ref,stream);
   done+=weight;
   const step=40+Math.floor(840*done/work);
   if(step>=previous+10||Date.now()-lastTick>=40){
    await report(step,total);previous=step
   }
  }
  if(redirect.size){
   for(const [,obj] of ctx.enumerateIndirectObjects())walk(obj,null,true);
   for(const ref of redirect.keys())ctx.delete(ref);
   merged=redirect.size
  }
  await report(900,total);
  const output=await doc.save({addDefaultPage:false,updateFieldAppearances:false,useObjectStreams:true,objectsPerTick:100});
  await report(total,total);
  return output.length<originalSize?result('',output):result('optimal')
 }catch(error){
  if(interrupted)throw error;
  // The standalone PDFLib bundle transpiles custom errors to plain Error.
  const encrypted=error instanceof PDFLib.EncryptedPDFError||/is encrypted/i.test(error?.message);
  return result(encrypted?'encrypted':'unsafe')
 }
}
