// Files remain local. Use a private alias rather than trusting a font's
// family name as CSS. A family's public label is the value stored in layouts.
const {importCustomFont,customFamilies,packCustomFonts,restoreCustomFonts}=(()=>{
 const bundled=new Set(families),pool=new Map();
 const names=new Set(['font','sourceFont','tocFont','headFamily','bodyFamily']);
 const russian='АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
 const bad=()=>Error('Не удалось прочитать шрифт. Выбери файл TTF или OTF с таблицей Unicode.');
 const familyList=()=>families.filter(f=>!bundled.has(f));
 const clean=s=>String(s).normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._·()+-]/gu,' ').replace(/\s+/g,' ').trim().slice(0,72);
 // A stable content key also works for file:// where crypto.subtle may be
 // unavailable. Identical keys are always checked against the original bytes.
 function fileID(bytes){
  let a=0x811c9dc5,b=0x9e3779b9;
  for(const byte of bytes){a=Math.imul(a^byte,16777619);b=Math.imul(b+byte,0x85ebca6b);b^=b>>>13}
  return 'font'+[bytes.length,a,b].map(n=>(n>>>0).toString(16).padStart(8,'0')).join('')
 }
 function inspect(bytes){
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const read=p=>dv.getUint16(p),long=p=>dv.getUint32(p),format=long(0)===0x4f54544f?'OTF':'TTF';
  if(![0x00010000,0x74727565,0x4f54544f].includes(long(0)))throw bad();
  const tables=Object.create(null);
  for(let p=12;p<12+read(4)*16;p+=16){
   const tag=String.fromCharCode(...bytes.subarray(p,p+4)),start=long(p+8),n=long(p+12);
   if(start+n>bytes.length)throw bad();
   tables[tag]={start,n}
  }
  if(tables.CFF2)throw Error('Этот шрифт использует CFF2. Выбери статическое начертание TTF или OTF.');
  const dict=new Map(),info=tables.name;
  if(info){
   const end=info.start+info.n;
   for(let i=0;i<read(info.start+2);i++){
    const p=info.start+6+i*12;
    if(p+12>end)throw bad();
    const platform=read(p),language=read(p+4),key=read(p+6);
    if(![1,2,16,17].includes(key)||![0,1,3].includes(platform))continue;
    const from=info.start+read(info.start+4)+read(p+10),size=read(p+8);
    if(!size||size>1000||from+size>end)continue;
    const score=(platform===3?4:platform===0?3:0)+(language===0x409?2:language===0x419?1:0);
    if(dict.has(key)&&dict.get(key).score>=score)continue;
    const value=clean(new TextDecoder(platform===1?'macintosh':'utf-16be').decode(bytes.subarray(from,from+size)));
    if(value)dict.set(key,{value,score})
   }
  }
  const name=key=>dict.get(key)?.value;
  let family=name(16)||name(1);
  if(!family)throw bad();
  const os=tables['OS/2'],head=tables.head;
  const weight=Math.max(100,Math.min(900,(os?.n>=6?read(os.start+4):0)||400));
  const style=name(17)||name(2)||String(weight);
  const italic=(os?.n>=64&&!!(read(os.start+62)&513))||(head?.n>=46&&!!(read(head.start+44)&2))||/(?:italic|oblique|курсив)/i.test(style);
  if(italic&&!/(?:italic|oblique|курсив)/i.test(family))family+=' Italic';
  const width=os?.n>=8?read(os.start+6):5;
  if(width>0&&width<10&&width!==5&&!/condensed|extended|expanded|narrow|wide/i.test(family))
   family+=' '+['','Ultra Condensed','Extra Condensed','Condensed','Semi Condensed','','Semi Expanded','Expanded','Extra Expanded','Ultra Expanded'][width];
  if(bundled.has(family))family+=' · Свой';
  // Use the PDF parser itself as a preflight. A canvas-only registration
  // would otherwise silently replace a malformed face during PDF export.
  const map=onestVectorLayer({context:{}}).inspectFont(bytes);
  if(!map?.size)throw bad();
  const hasCyrillic=[...russian+russian.toLowerCase()].every(ch=>map.has(ch));
  return {baseFamily:family,weight,custom:true,styleLabel:style,format,hasCyrillic,italic:!!italic,variable:!!tables.fvar,group:'custom'}
 }
 async function load(bytes,expected){
  if(!(bytes instanceof Uint8Array)||bytes.length<64)throw bad();
  const id=fileID(bytes),prior=localFaceBytes.get(id);
  if(expected&&id!==expected)throw Error('Данные шрифта в проекте повреждены.');
  if(prior){
   if(!prior.every((n,i)=>n===bytes[i]))throw Error('Не удалось отличить два файла шрифтов.');
   return pool.get(id)
  }
  let info;
  try{info=inspect(bytes)}catch(e){throw e instanceof RangeError?bad():e}
  if(!globalThis.FontFace||!document.fonts?.add)throw Error('Браузер не поддерживает загрузку шрифтов из файлов.');
  const alias='SvUser'+id.slice(4);
  // Do not request italic synthesis. The physical slant is already in
  // the outlines. Variable TrueType is displayed at its default instance.
  let font;
  try{font=await new FontFace(alias,bytes,{weight:String(info.weight)}).load()}
  catch{throw Error('Браузер не открыл этот шрифт. Попробуй статическое начертание TTF или OTF.')}
  if(!pool.has(id)){
   document.fonts.add(font);
   localFaceBytes.set(id,bytes);
   pool.set(id,{...info,id,alias})
  }
  return pool.get(id)
 }
 function install(meta,family){
  if(!families.includes(family))families.push(family);
  const face={...meta,family};
  typeFiles.push(face);
  return face
 }
 function vacant(base,weight){
  let name=base;
  for(let n=2;families.includes(name);n++){
   if(weight&&!bundled.has(name)&&!typeFiles.some(f=>f.family===name&&f.weight===weight))return name;
   name=base+' · '+n
  }
  return name
 }
 async function upload(file){
  if(!file?.arrayBuffer)throw bad();
  const meta=await load(new Uint8Array(await file.arrayBuffer()));
  return typeFiles.find(q=>q.id===meta.id)||install(meta,vacant(meta.baseFamily,meta.weight))
 }
 function visit(state,fn){
  const pending=[state.units,state.saved,state.publication,state.jacketProfile,state.pairEntries],seen=new Set();
  while(pending.length){
   const item=pending.pop();
   if(!item||typeof item!=='object'||seen.has(item))continue;
   seen.add(item);
   for(const [k,v] of Object.entries(item)){
    if(typeof v==='string'&&names.has(k))fn(item,k,v);
    else if(v&&typeof v==='object')pending.push(v)
   }
  }
 }
 function save(state,entries){
  const used=new Set(),files=[];
  visit(state,(_,key,value)=>used.add(value));
  // Include all weights of a referenced family. Some presets use a bold
  // weight or a different cut only when the strength slider is moved.
  for(const f of typeFiles){
   if(!f.custom||!used.has(f.family))continue;
   entries[f.id+'.font']=localFaceBytes.get(f.id);
   files.push({family:f.family,id:f.id})
  }
  if(files.length)state.fonts=files;
  else delete state.fonts
 }
 async function restore(state,entries){
  if(!state.fonts)return;
  if(!Array.isArray(state.fonts))throw bad();
  const groups=new Map(),rename=new Map();
  for(const row of state.fonts){
   if(!row||typeof row.family!=='string'||!row.family||bundled.has(row.family)||!/^font[a-f0-9]{24}$/.test(row.id))throw bad();
   const meta=await load(entries[row.id+'.font'],row.id);
   let list=groups.get(row.family);
   if(!list)groups.set(row.family,list=[]);
   if(list.some(f=>f.weight===meta.weight)||list[0]&&list[0].baseFamily!==meta.baseFamily)throw bad();
   list.push(meta)
  }
  for(const [prior,list] of groups){
   // Avoid silently changing a project when the session already contains
   // a different version of its font under the same family name.
   const match=familyList().find(name=>{
    const faces=typeFiles.filter(f=>f.family===name);
    return faces.length===list.length&&list.every(m=>faces.some(f=>f.id===m.id))
   });
   const family=match||vacant(list[0].baseFamily);
   if(!match)for(const m of list)install(m,family);
   if(prior!==family)rename.set(prior,family)
  }
  if(rename.size)visit(state,(o,k,v)=>{if(rename.has(v))o[k]=rename.get(v)})
 }
 return {importCustomFont:upload,customFamilies:familyList,packCustomFonts:save,restoreCustomFonts:restore}
})();
