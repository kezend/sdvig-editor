// Print profiles stay in the project asset store. No conversion is performed
// in a regular export, and a failed PDF/X job never falls back silently.
const printICC=(()=>{
 const bad=reason=>{throw Error(reason)};
 const ascii=(bytes,start,length)=>String.fromCharCode(...bytes.subarray(start,start+length));
 const round=n=>Math.round(255*Math.min(1,Math.max(0,n)));
 const clean=s=>s.replace(/[\x00-\x1f\x7f]/g,' ').replace(/\s+/g,' ').trim().slice(0,120);
 const token=bytes=>{
  let a=2166136261,b=0x9e3779b9;
  for(const k of bytes){a=Math.imul(a^k,16777619);b=Math.imul((b+k)^(b>>>13),0x5bd1e995)}
  return 'icc'+[bytes.length,a,b].map(n=>(n>>>0).toString(16).padStart(8,'0')).join('')
 };
 function parse(bytes){
  if(!(bytes instanceof Uint8Array)||bytes.length<132||bytes.length>32*1024*1024)bad('Нужен профиль ICC типографии размером до 32 МБ.');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const d=p=>view.getUint32(p),w=p=>view.getUint16(p),sig=p=>ascii(bytes,p,4);
  if(d(0)!==bytes.length||sig(36)!=='acsp'||![2,4].includes(bytes[8]))bad('Проверь целостность файла ICC версии 2 или 4.');
  if(sig(12)!=='prtr'||sig(16)!=='CMYK'||!['Lab ','XYZ '].includes(sig(20)))bad('Нужен выходной профиль печати CMYK. Профиль экрана или RGB не подходит.');
  const tags=new Map(),count=d(128);
  if(!count||count>4096||132+12*count>bytes.length)bad('Повреждена таблица ICC.');
  for(let j=0;j<count;j++){
   const p=132+j*12,off=d(p+4),n=d(p+8);
   if(off<132+count*12||off%4||n<8||off+n>bytes.length||tags.has(sig(p)))bad('Некорректные данные профиля ICC.');
   tags.set(sig(p),{off,n,type:sig(off)})
  }
  const desc=tags.get('desc');
  if(!desc||!tags.has('wtpt')||!tags.has('A2B0')||!tags.has('B2A0'))bad('В профиле отсутствуют обязательные таблицы преобразования CMYK.');
  let name='';
  if(desc.type==='desc'&&desc.n>=12){
   const len=d(desc.off+8);
   if(len&&len+12<=desc.n)name=ascii(bytes,desc.off+12,Math.min(120,len-1))
  }else if(desc.type==='mluc'&&desc.n>=28&&d(desc.off+8)&&d(desc.off+12)===12){
   const len=d(desc.off+20),p=d(desc.off+24);
   if(p+len<=desc.n)for(let i=0;i+1<Math.min(240,len);i+=2)name+=String.fromCharCode(w(desc.off+p+i))
  }
  const to=tags.get('B2A1')||tags.get('B2A0');
  const supported=(tag,a,b)=>{
   const {type,n,off}=tag;
   if(bytes[off+8]!==a||bytes[off+9]!==b)return false;
   if(type==='mAB '||type==='mBA '){
    if(n<32||type!==(a===4?'mAB ':'mBA '))return false;
    const o=d(off+24);
    if(!o||o+20>n)return false;
    const k=off+o,precision=bytes[k+16];
    let size=b*precision;
    if(precision!==1&&precision!==2)return false;
    for(let i=0;i<a;i++){if(bytes[k+i]<2)return false;size*=bytes[k+i]}
    return o+20+size<=n
   }
   if(type!=='mft1'&&type!=='mft2'||n<52)return false;
   const m=type==='mft1'?1:2,ins=m===1?256:w(off+48),outs=m===1?256:w(off+50),grid=bytes[off+10];
   return grid>=2&&ins>=2&&outs>=2&&(m===1?48:52)+m*(ins*a+outs*b+grid**a*b)<=n
  };
  if(!supported(to,3,4)||!supported(tags.get('B2A0'),3,4)||!supported(tags.get('A2B0'),4,3))bad('Таблицы преобразования ICC повреждены или не поддерживаются.');
  return {bytes,view,tags,version:bytes[8],pcs:sig(20),name:clean(name)||'CMYK',key:token(bytes),to,canConvert:to.type==='mft1'||to.type==='mft2'}
 }
 // Standard sRGB/D50 monitor profile, generated from the sRGB transfer
 // function and D50-adapted primaries. Common TRC data are shared by the tags.
 function srgb(){
  const out=new Uint8Array(3000),v=new DataView(out.buffer);
  const s=(p,text)=>{for(let j=0;j<text.length;j++)out[p+j]=text.charCodeAt(j)};
  const d=(p,n)=>v.setUint32(p,n),w=(p,n)=>v.setUint16(p,n),fx=(p,n)=>v.setInt32(p,Math.round(n*65536));
  d(8,0x02100000);s(12,'mntrRGB XYZ ');w(24,2026);w(26,1);w(28,1);
  s(36,'acsp');s(40,'APPL');d(64,1);
  const white=[.9642,1,.8249];white.forEach((x,i)=>fx(68+4*i,x));
  const names=['desc','cprt','wtpt','rXYZ','gXYZ','bXYZ','rTRC','gTRC','bTRC'];
  d(128,names.length);
  let p=132+12*names.length;
  const tag=(name,type,n,off=p)=>{
   const j=132+12*names.indexOf(name);s(j,name);d(j+4,off);d(j+8,n);s(off,type);
   if(p===off)p+=4*Math.ceil(n/4);
   return off
  };
  const title='Sdvig sRGB D50',rights='Public domain';
  let i=tag('desc','desc',90+title.length+1);
  d(i+8,title.length+1);s(i+12,title);
  i=tag('cprt','text',8+rights.length+1);s(i+8,rights);
  for(const [a,b] of [['wtpt',white],['rXYZ',[.4360747,.2225045,.0139322]],['gXYZ',[.3850649,.7168786,.0971045]],['bXYZ',[.1430804,.0606169,.7141733]]]){
   const t=tag(a,'XYZ ',20);b.forEach((n,j)=>fx(t+8+j*4,n))
  }
  const size=1024,n=12+size*2,t=tag('rTRC','curv',n);
  tag('gTRC','curv',n,t);tag('bTRC','curv',n,t);
  d(t+8,size);
  for(let j=0;j<size;j++)w(t+12+j*2,Math.round(linear(j/(size-1))*65535));
  d(0,p);return out.slice(0,p)
 }
 function linear(t){return t<=.04045?t/12.92:((t+.055)/1.055)**2.4}
 // PCS-to-device lut8Type/lut16Type, ICC.1 BToA1, relative colorimetric.
 // Tetrahedral CLUT interpolation uses six possible orderings of fractions.
 function converter(profile){
  if(!profile.canConvert)bad('В этом ICC таблица mBA. Выбери «PDF/X-4 · оставить RGB» для преобразования цвета в типографии.');
  const {bytes,view,to,pcs}=profile,{off,type}=to;
  const width=type==='mft1'?1:2,grid=bytes[off+10],max=grid-1;
  const input=width===1?256:view.getUint16(off+48),output=width===1?256:view.getUint16(off+50);
  let p=off+(width===1?48:52);
  const table=n=>{
   const data=new Float64Array(n);
   for(let i=0;i<n;i++,p+=width)data[i]=width===1?bytes[p]/255:view.getUint16(p)/65535;
   return data
  };
  if(pcs==='XYZ '){
   for(let j=0;j<9;j++)if(view.getInt32(off+12+j*4)!==(j%4===0?65536:0))bad('Для этой матрицы XYZ выбери режим с сохранением RGB.')
  }
  const ins=table(3*input),cube=table(4*grid**3),outs=table(4*output);
  const curve=(tab,ch,n,t)=>{
   const k=Math.max(0,Math.min(n-1,t*(n-1))),a=Math.min(n-2,k|0),b=a+ch*n;
   return tab[b]+(tab[b+1]-tab[b])*(k-a)
  };
  const gamma=Float64Array.from({length:256},(_,i)=>linear(i/255));
  const f=t=>t>216/24389?Math.cbrt(t):t*841/108+4/29;
  const factor=width===1?1:65280/65535;
  const a=4*grid*grid,b=4*grid,c=4;
  return function map(r,g,bl,dest=new Uint8Array(4),idx=0){
   const rr=gamma[r],gg=gamma[g],bb=gamma[bl];
   let x=.4360747*rr+.3850649*gg+.1430804*bb;
   let y=.2225045*rr+.7168786*gg+.0606169*bb;
   let z=.0139322*rr+.0971045*gg+.7141733*bb;
   if(pcs==='Lab '){
    const fx=f(x/.9642),fy=f(y),fz=f(z/.8249);
    x=(116*fy-16)/100*factor;y=(500*(fx-fy)+128)/255*factor;z=(200*(fy-fz)+128)/255*factor
   }else{x*=32768/65535;y*=32768/65535;z*=32768/65535}
   x=curve(ins,0,input,x)*max;y=curve(ins,1,input,y)*max;z=curve(ins,2,input,z)*max;
   const ix=Math.min(x|0,max-1),iy=Math.min(y|0,max-1),iz=Math.min(z|0,max-1),base=a*ix+b*iy+c*iz;
   x-=ix;y-=iy;z-=iz;
   let sa=a,sb=b,sc=c,temp;
   if(x<y){temp=x;x=y;y=temp;temp=sa;sa=sb;sb=temp}
   if(y<z){temp=y;y=z;z=temp;temp=sb;sb=sc;sc=temp}
   if(x<y){temp=x;x=y;y=temp;temp=sa;sa=sb;sb=temp}
   for(let ch=0;ch<4;ch++){
    const j=base+ch;
    const v=cube[j]*(1-x)+cube[j+sa]*(x-y)+cube[j+sa+sb]*(y-z)+cube[j+sa+sb+sc]*z;
    dest[idx+ch]=round(curve(outs,ch,output,v))
   }
   return dest
  }
 }
 return {parse,srgb,converter}
})();
function printColourLabel(cfg){
 const name=cfg?.iccName||'CMYK';
 if(cfg?.colourMode==='cmyk')return 'PDF/X-4 · CMYK · '+name;
 if(cfg?.colourMode==='rgb')return 'PDF/X-4 · sRGB → '+name+' в типографии';
 return 'PDF · исходные цвета'
}
function printColourProfile(cfg){
 if(!['rgb','cmyk'].includes(cfg?.colourMode))return null;
 const bytes=typeof assetData!=='undefined'?assetData[cfg.icc]:null;
 if(!bytes)throw Error('Загрузи профиль CMYK на вкладке «Дополнительно».');
 const profile=printICC.parse(bytes);
 if(profile.key!==cfg.icc)throw Error('Файл ICC изменён. Загрузи профиль повторно.');
 if(cfg.colourMode==='cmyk'&&!profile.canConvert)throw Error('Для таблицы mBA выбери «PDF/X-4 · оставить RGB».');
 return profile
}
async function printColourPDF(blob,cfg,progress=()=>{}){
 const profile=printColourProfile(cfg);
 if(!profile)return blob;
 const {PDFDocument,PDFName,PDFRef,PDFDict,PDFArray,PDFRawStream,PDFHexString,PDFString,decodePDFRawStream}=PDFLib;
 const doc=await PDFDocument.load(await blob.arrayBuffer(),{updateMetadata:false});
 const ctx=doc.context,cat=doc.catalog,key=PDFName.of,str=PDFHexString.fromText;
 const read=(d,k)=>d?.lookup?.(key(k)),has=(d,k)=>d?.has?.(key(k)),set=(d,k,v)=>d.set(key(k),v);
 const register=o=>ctx.register(ctx.obj(o));
 const log=(msg)=>{throw Error('PDF/X-4. '+msg)};
 const managed=cfg.colourMode==='rgb';
 const rgbSpace=managed?register(['ICCBased',ctx.register(ctx.flateStream(printICC.srgb(),{N:3,Alternate:'DeviceRGB'}))]):null;
 const convert=managed?null:printICC.converter(profile);
 const pages=doc.getPages(),forms=new Map(),images=new Map(),scanned=new Set();
 const pause=async()=>{await new Promise(resolve=>setTimeout(resolve,0))};
 const failCMYK=()=>log('Этот макет содержит сложное цветовое пространство. Выбери режим «Оставить RGB».');
 const numbers=(a,b)=>a.width>0&&a.height>0&&a.x>=b.x-.0001&&a.y>=b.y-.0001&&a.x+a.width<=b.x+b.width+.0001&&a.y+a.height<=b.y+b.height+.0001;
 if(doc.isEncrypted||['OpenAction','AA','AcroForm','OCProperties','Names','Perms','Collection'].some(k=>has(cat,k)))log('В документе есть интерактивные объекты, слои или защита.');
 // Only the standalone writer's resource subset is converted. A source with
 // specialty inks or custom colour spaces must retain its own colour data.
 function visit(res){
  if(!res||scanned.has(res))return;
  if(!(res instanceof PDFDict))log('Не удалось проверить ресурсы PDF.');
  scanned.add(res);
  let cs=read(res,'ColorSpace');
  if(cs&&!(cs instanceof PDFDict))log('Проверь цветовые пространства PDF.');
  if(!managed&&(cs?.entries().length||has(res,'Shading')||has(res,'Pattern')))failCMYK();
  if(managed){
   if(!cs){cs=ctx.obj({});set(res,'ColorSpace',cs)}
   if(!has(cs,'DefaultRGB'))set(cs,'DefaultRGB',rgbSpace);
   else if(!['/ICCBased','/CalRGB'].includes(String(read(cs,'DefaultRGB')?.lookup?.(0))))log('В PDF уже есть несовместимый профиль RGB.')
  }
  const fonts=read(res,'Font');
  for(const [,value] of fonts?.entries?.()||[]){
   const font=ctx.lookup(value);
   if(String(read(font,'Subtype'))==='/Type3'){
    if(!managed)failCMYK();
    visit(read(font,'Resources'))
   }
  }
  for(const group of ['Pattern','XObject']){
   const list=read(res,group);
   for(const [,ref] of list?.entries?.()||[]){
    const obj=ctx.lookup(ref),dict=obj?.dict||obj;
    const type=String(read(dict,'Subtype'));
    if(type==='/Image'){images.set(String(ref),ref);continue}
    if(group==='XObject'&&type!=='/Form')log('Неподдерживаемый внешний объект PDF.');
    if(has(dict,'Ref')||String(read(dict,'Subtype2'))==='/PS')log('Обнаружена внешняя ссылка или PostScript.');
    if(group==='XObject')forms.set(String(ref),ref);
    visit(read(dict,'Resources'))
   }
  }
 }
 for(const [i,p] of pages.entries()){
  const label='Лист '+(i+1)+'. ',node=p.node;
  if(!has(node,'TrimBox')||has(node,'ArtBox')||!numbers(p.getTrimBox(),p.getBleedBox())||!numbers(p.getBleedBox(),p.getCropBox())||!numbers(p.getCropBox(),p.getMediaBox()))log(label+'Проверь границы обрезки и вылетов.');
  if(has(node,'AA')||read(node,'Annots')?.size?.())log(label+'Удали интерактивные объекты.');
  const fontProblem=pressOriginalIssues(doc,p).find(v=>v.code==='fontEmbed'||v.code==='fontCheck');
  if(fontProblem)log(label+fontProblem.message);
  visit(node.Resources());
 }
 for(const [,obj] of ctx.enumerateIndirectObjects()){
  const d=obj?.dict||obj;
  if(!(d instanceof PDFDict))continue;
  const type=String(read(d,'Type')),sub=String(read(d,'Subtype'));
  const group=read(d,'Group');
  if(group&&!managed&&has(group,'CS')&&!['/DeviceGray','/DeviceCMYK'].includes(String(read(group,'CS'))))failCMYK();
  if(obj instanceof PDFRawStream&&(/\/(?:LZWDecode|Crypt)\b/.test(String(read(d,'Filter')))||has(d,'F')))log('Обнаружен неподдерживаемый фильтр или внешний поток.');
  if(['/Action','/EmbeddedFile','/OCG','/Filespec'].includes(type)||has(d,'JS')||has(d,'JavaScript')||has(d,'OPI')||sub==='/PS')log('Найдено вложение, действие или внешняя ссылка.');
  if(type==='/ExtGState'&&(has(d,'TR')||has(d,'HTP')||has(d,'TR2')&&String(read(d,'TR2'))!=='/Default'))log('В PDF есть нестандартная передаточная функция.');
  if(sub==='/Image'&&has(d,'Alternates'))log('В PDF есть альтернативные изображения.')
 }
 // Convert only the graphics operators. Literal strings, glyph codes and
 // comments are opaque: a caption containing "1 0 0 rg" must remain intact.
 const converted=new Set(),pens=new Map();
 function paint(ref){
  if(!(ref instanceof PDFRef)||converted.has(String(ref)))return;
  converted.add(String(ref));
  const obj=ctx.lookup(ref);
  if(obj instanceof PDFArray){obj.asArray().forEach(paint);return}
  if(!(obj instanceof PDFRawStream)||has(obj.dict,'DecodeParms'))failCMYK();
  let bytes;
  try{bytes=decodePDFRawStream(obj).decode()}catch{failCMYK()}
  let s='';
  for(let i=0;i<bytes.length;i+=4096)s+=String.fromCharCode(...bytes.subarray(i,i+4096));
  const nums=[];let last=0,out='',i=0;
  while(i<s.length){
   const ch=s[i];
   if(ch<=' '){i++;continue}
   if(ch==='%'){while(i<s.length&&s[i]!=='\n'&&s[i]!=='\r')i++;continue}
   if(ch==='('){
    let d=1;i++;
    while(i<s.length&&d){if(s[i]==='\\'){i+=2;continue}if(s[i]==='(')d++;if(s[i]===')')d--;i++}
    nums.length=0;continue
   }
   if(ch==='<'&&s[i+1]!=='<'){
    const close=s.indexOf('>',i+1);if(close<0)failCMYK();i=close+1;nums.length=0;continue
   }
   if(ch==='<'&&s[i+1]==='<'){i+=2;nums.length=0;continue}
   if('[]>{}'.includes(ch)){i++;nums.length=0;continue}
   const start=i++;
   while(i<s.length&&s[i]>' '&&!'/[]()<>{}%'.includes(s[i]))i++;
   const cmd=s.slice(start,i);
   if(/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(cmd)){
    nums.push([+cmd,start]);continue
   }
   if(['CS','cs','sc','SC','scn','SCN','sh','BI'].includes(cmd))failCMYK();
   if(cmd==='RG'||cmd==='rg'){
    if(nums.length!==3)failCMYK();
    const rgb=nums.map(([n])=>Math.max(0,Math.min(255,Math.round(n*255)))),id=rgb.join(',');
    if(!pens.has(id))pens.set(id,[...convert(...rgb)].map(n=>String(+(n/255).toFixed(6))).join(' '));
    out+=s.slice(last,nums[0][1])+pens.get(id)+(cmd==='RG'?' K':' k');last=i
   }
   nums.length=0
  }
  if(!last)return;
  out+=s.slice(last);
  const result=Uint8Array.from(out,ch=>ch.charCodeAt(0));
  const stream=ctx.flateStream(result);
  for(const [k,v] of obj.dict.entries())if(!['/Filter','/DecodeParms','/Length'].includes(String(k)))stream.dict.set(k,v);
  ctx.assign(ref,stream)
 }
 async function image(ref){
  const obj=ctx.lookup(ref),d=obj.dict;
  if(String(read(d,'ImageMask'))==='true')return;
  const cs=String(read(d,'ColorSpace'));
  if(cs==='/DeviceGray'||cs==='/DeviceCMYK')return;
  if(cs!=='/DeviceRGB'||String(read(d,'BitsPerComponent'))!=='8'||has(d,'Decode')||has(d,'Mask'))failCMYK();
  const w=read(d,'Width').asNumber(),h=read(d,'Height').asNumber(),pixels=w*h;
  if(!Number.isSafeInteger(pixels)||pixels<=0||pixels>80000000)log('Слишком большое фото для перевода в CMYK. Выбери сохранение RGB.');
  const filter=String(read(d,'Filter'));
  const dp=read(d,'DecodeParms'),predictor=read(dp,'Predictor')?.asNumber?.()||1;
  let data,step=3;
  if(filter==='/DCTDecode'&&typeof createImageBitmap==='function'&&!dp){
   const source=await createImageBitmap(new Blob([obj.getContents()],{type:'image/jpeg'}),{colorSpaceConversion:'none',imageOrientation:'none'});
   const sheet=canvas(w,h);
   try{
    if(source.width!==w||source.height!==h)failCMYK();
    const painter=sheet.getContext('2d');painter.drawImage(source,0,0);
    data=painter.getImageData(0,0,w,h).data;step=4
   }finally{source.close();sheet.width=sheet.height=1}
  }else{
   if(!['undefined','/FlateDecode'].includes(filter)||![1,2].includes(predictor))failCMYK();
   data=filter==='/FlateDecode'?fflate.unzlibSync(obj.getContents()):obj.getContents();
   if(data.length!==pixels*3)failCMYK();
   if(predictor===2){
    if(read(dp,'Colors')?.asNumber?.()!==3||read(dp,'Columns')?.asNumber?.()!==w)failCMYK();
    for(let y=0;y<h;y++)for(let x=y*w*3+3,end=(y+1)*w*3;x<end;x++)data[x]+=data[x-3]
   }
  }
  const output=new Uint8Array(pixels*4),cache=new Uint32Array(32768),tags=new Uint32Array(32768);
  const packed=new Uint32Array(output.buffer);
  for(let n=0,i=0;n<pixels;n++,i+=step){
   const r=data[i],g=data[i+1],b=data[i+2],k=(r<<16)+(g<<8)+b+1,slot=Math.imul(k,0x9e3779b9)>>>17;
   if(tags[slot]===k)packed[n]=cache[slot];
   else{convert(r,g,b,output,n*4);tags[slot]=k;cache[slot]=packed[n]}
   if(n&&!(n%524288)){await progress();await pause()}
  }
  const stream=ctx.flateStream(output);
  for(const [k,v] of d.entries())if(!['/ColorSpace','/Length','/Filter','/DecodeParms'].includes(String(k)))stream.dict.set(k,v);
  set(stream.dict,'ColorSpace',key('DeviceCMYK'));ctx.assign(ref,stream)
 }
 if(!managed){
  for(const p of pages){
   const contents=p.node.get(key('Contents'));
   if(contents instanceof PDFArray)contents.asArray().forEach(paint);else if(contents)paint(contents)
  }
  forms.forEach(paint);
  let n=0;
  for(const ref of images.values()){
   await progress(++n,images.size);await image(ref);
   if(!(n%8))await pause()
  }
 }
 const date=new Date();date.setUTCMilliseconds(0);
 const bytesId=new Uint8Array(16);globalThis.crypto.getRandomValues(bytesId);bytesId[6]=(bytesId[6]&15)|64;bytesId[8]=(bytesId[8]&63)|128;
 const id=[...bytesId].map(v=>v.toString(16).padStart(2,'0')).join('');
 const uuid='uuid:'+id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5');
 const title=doc.getTitle()||'Сдвиг',program='Сдвиг',stamp=date.toISOString();
 const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const xmp='<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>\n'+
 '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">'+
 '<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" xmlns:pdfxid="http://www.npes.org/pdfx/ns/id/" xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/">'+
 '<dc:title><rdf:Alt><rdf:li xml:lang="x-default">'+escape(title)+'</rdf:li></rdf:Alt></dc:title>'+
 '<pdfxid:GTS_PDFXVersion>PDF/X-4</pdfxid:GTS_PDFXVersion><pdf:Trapped>False</pdf:Trapped>'+
 '<xmpMM:DocumentID>'+uuid+'</xmpMM:DocumentID><xmpMM:InstanceID>'+uuid+'</xmpMM:InstanceID><xmpMM:VersionID>1</xmpMM:VersionID><xmpMM:RenditionClass>default</xmpMM:RenditionClass>'+
 '<xmp:CreateDate>'+stamp+'</xmp:CreateDate><xmp:ModifyDate>'+stamp+'</xmp:ModifyDate><xmp:MetadataDate>'+stamp+'</xmp:MetadataDate>'+
 '<xmp:CreatorTool>'+program+'</xmp:CreatorTool><pdf:Producer>'+program+'</pdf:Producer>'+
 '</rdf:Description></rdf:RDF></x:xmpmeta>\n<?xpacket end="w"?>';
 const dest=ctx.register(ctx.flateStream(profile.bytes,{N:4}));
 const intent=register({Type:'OutputIntent',S:'GTS_PDFX',OutputConditionIdentifier:str('CMYK '+profile.key),OutputCondition:str(profile.name),Info:str(profile.name),DestOutputProfile:dest});
 set(cat,'OutputIntents',ctx.obj([intent]));
 set(cat,'Metadata',ctx.register(ctx.stream(new TextEncoder().encode(xmp),{Type:'Metadata',Subtype:'XML'})));
 cat.delete(key('Version'));
 ctx.trailerInfo.ID=ctx.obj([PDFHexString.of(id),PDFHexString.of(id)]);
 const info=ctx.obj({Title:str(title),Producer:str(program),Creator:str(program),CreationDate:PDFString.fromDate(date),ModDate:PDFString.fromDate(date),Trapped:'False',GTS_PDFXVersion:PDFString.of('PDF/X-4')});
 if(ctx.trailerInfo.Info)ctx.assign(ctx.trailerInfo.Info,info);else ctx.trailerInfo.Info=ctx.register(info);
 // pdf-lib always writes a 1.7 marker, even for 1.6-compatible objects.
 // No cross-reference offset moves when changing this single header digit.
 const bytes=await doc.save({useObjectStreams:false,addDefaultPage:false,updateFieldAppearances:false});
 if(String.fromCharCode(...bytes.subarray(0,8))!=='%PDF-1.7')log('Проверь версию PDF.');
 bytes[7]=54;
 return new Blob([bytes],{type:'application/pdf'})
}
