// The clipboard carries rules and normalized placement, never words, bitmaps,
// source IDs, page numbers or an edited copy of the source document.
let clipboard11=null;
function clearClipboard11(){clipboard11=null}
const groupsCopy11={
 layout:['edition','style','a','b','mix','method','power','seed','flow','variant','shapeMode','typeRoll16','placement','mask','read','readLast','readSides','noPaperBands',...stackKeys,...mapKeys.filter(k=>!['mapDot','mapInk'].includes(k))],
 type:[...typeKeys.filter(k=>k!=='headWord'),'headSpace','applyHead','applyBody','bodyPt','lead','glue'],
 colors:['paper','tone','ink','inkBody','inkHead','inkArt','mapDot','mapInk','swaps','show'],
 fx:['v','on','noDup','protectPhotos',...graphicsKeys]
};
function copyStyles11(u){
 const v={};
 for(const k of Object.values(groupsCopy11).flat())if(u.s[k]!=null)v[k]=clone(u.s[k]);
 return {s:v,smart:clone(u.smart),alt:clone(u.alt),rules:clone(u.proType?.rules?.filter(r=>r.role!=='keys'&&!r.word)||[])}
}
function readComposition11(){
 const u=current(),source=copyStyles11(u),parts=spreadParts(u);
 source.id=originKey(u);source.label=leafLabel(index);
 source.sides=parts?.map(v=>v.local?copyStyles11(v):null)||[];
 source.slots=textLeaves(u,buffer).map(({leaf,blocks})=>{
  const count={},items=[];
  for(const b of blocks){
   const k=b.role,n=count[k]||0;count[k]=n+1;
   const e=leaf.textEdits?.find(v=>v.rows[0]===b.rows[0]);
   const comp=leaf.comps?.find(v=>v.rows[0]===b.rows[0]);
   if(!e&&!comp)continue;
   const props={};for(const key of ['width','dx','dy','align','indent','tracking','leading','size','weight','font','color'])if(e?.[key]!=null)props[key]=e[key];
   items.push({k,n,props,comp:comp&&{id:comp.id,amount:comp.amount}})
  }
  return items
 });
 const photos=(liveTargets(u,buffer)||[]).filter(t=>t.type==='image');
 source.photos=photos.map(q=>{
  const a=u.objects?.find(o=>o.liveId===q.liveId&&o.kind==='image'&&!o.hide&&o.erase!=='none');
  return a?{x:a.x,y:a.y,w:a.w,h:a.h,angle:a.angle}:null
 });
 return source
}
function applyCopy11(source,unit,parts){
 for(const part of parts)for(const key of groupsCopy11[part]||[]){
  if(key in source.s)unit.s[key]=clone(source.s[key]);else delete unit.s[key]
 }
 if(parts.has('layout')){
  for(const key of ['alt','smart'])if(source[key])unit[key]=clone(source[key]);else delete unit[key];
  unit.s.keep=true
 }
 if(parts.has('type')){
  const rules=unit.proType?.rules?.filter(r=>r.role==='keys'||r.word)||[];
  const pro=readProType({rules:[...source.rules,...rules],pairs:unit.proType?.pairs||{}});
  if(pro)unit.proType=pro;else delete unit.proType
 }
}
function adaptCopy11(source,u,parts,buf){
 applyCopy11(source,u,parts);
 const sides=spreadParts(u);
 if(sides)for(const [j,leaf] of sides.entries()){
  if(source.sides[j]&&parts.has('layout')){
   applyCopy11(source.sides[j],leaf,parts);leaf.local=true
  }else if(parts.has('layout'))leaf.local=false;
  else if(leaf.local)applyCopy11(source.sides[j]||source,leaf,parts)
 }
 if(!parts.has('manual')||!buf)return;
 textLeaves(u,buf).forEach(({leaf,blocks,scale},side)=>{
  for(const item of source.slots[side]||[]){
   const b=blocks.filter(v=>v.role===item.k)[item.n];
   if(!b||isPinnedBlock(u,leaf,b.rows[0]))continue;
   const props={...item.props};
   if(!parts.has('type'))for(const k of ['size','font','weight','tracking','leading'])delete props[k];
   if(!parts.has('colors'))delete props.color;
   if(Object.keys(props).length){
    const target=leaf.textEdits?.find(v=>v.rows[0]===b.rows[0]);
    if(target)Object.assign(target,props);else (leaf.textEdits??=[]).push({rows:b.rows,role:b.role,...props})
   }
   if(item.comp){
    const old=leaf.comps?.find(v=>v.rows[0]===b.rows[0]);
    if(old)Object.assign(old,item.comp);else (leaf.comps??=[]).push({rows:b.rows,...item.comp})
   }
  }
 });
 if(!source.photos.some(Boolean))return;
 const photos=(liveTargets(u,buf)||[]).filter(t=>t.type==='image');
 source.photos.forEach((p,j)=>{
  const q=photos[j];if(!p||!q||isPinnedUid(u,q.liveId)||u.objects?.some(o=>o.liveId===q.liveId))return;
  const k=Math.min(p.w/q.w,p.h/q.h);
  if(!Number.isFinite(k)||k<=0)return;
  const w=q.w*k,h=q.h*k;
  (u.objects??=[]).push({...elementOf(q),anchor:stageAnchor(u.s),x:p.x+(p.w-w)/2,y:p.y+(p.h-h)/2,w,h,angle:p.angle})
 })
}
function copyDialog11(){
 if(!buffer)return;
 if(objectMode)activateObjects(false);
 const here=readComposition11();
 const use=clipboard11&&clipboard11.id!==here.id;
 const next=index<units.length-1?index+1:index-1;
 const choices=[['current','Текущий макет'],['next','Соседний макет'+(next>=0?' · '+leafLabel(next):'')],['range','Номера страниц'],['selected','Выбранные в книге'],['book','Вся книга']];
 showDialog('Копирование композиции','<div class="form" id="copyForm11">'+
 '<div class="row"><span>Макет '+here.label+'</span><button class="soft" id="saveCopy11">'+icon('boardCopy11',15)+'Запомнить</button></div>'+
 select('copySource11','Источник',[[0,'Текущий · '+here.label],...(use?[[1,'Из буфера · '+clipboard11.label]]:[])],use?1:0)+
 select('copyTo11','Куда перенести',choices,use?'current':pickedCount()?'selected':'next')+
 '<input id="copyRange11" placeholder="2, 4–9, 14" aria-label="Номера страниц" hidden>'+
 '<div class="copyGrid11">'+check('copylayout11','Сетка и пресеты',true)+check('copytype11','Типографика',true)+check('copycolors11','Цвета и бумага',true)+check('copyfx11','Эффекты',true)+check('copymanual11','Сдвиги абзацев и фото',true)+'</div>'+
 '<p>На каждом макете останутся его тексты и фотографии. Ручные сдвиги сопоставляются по роли и порядку блоков. При выборе одной страницы пары изменится весь разворот.</p><p id="copyInfo11" role="status"></p><button class="accent" id="copyRun11">Сравнить до и после</button></div>');
 const dest=$('#copyTo11'),root=$('#copyForm11'),info=$('#copyInfo11');
 dest.onchange=()=>$('#copyRange11').hidden=dest.value!=='range';
 click('#saveCopy11',()=>{clipboard11=here;modal.close();notify('Композиция '+here.label+' сохранена. Открой другой макет и нажми «Копировать».')});
 click('#copyRun11',async()=>{
  const src=$('#copySource11').value==='1'?clipboard11:here;
  const parts=new Set(['layout','type','colors','fx','manual'].filter(k=>$('#copy'+k+'11').checked));
  const scope=dest.value;
  const button=$('#copyRun11');
  try{
   if(!parts.size)throw Error('Выбери, что скопировать.');
   const pages=scope==='range'?parseRanges($('#copyRange11').value,allLeaves().length):new Set();
   const indices=units.map((u,i)=>i).filter(i=>{
    const u=units[i];if(u.special||originKey(u)===src.id||isUnitLocked(u))return false;
    return scope==='book'||(scope==='current'?i===index:scope==='next'?i===next:scope==='selected'?hasPicked(u):leavesOf(u).some((_,j)=>pages.has(startNumber(i)+j)))
   });
   if(!indices.length)throw Error('Выбери другой макет без защиты.');
   const manual=parts.has('manual')&&(src.slots.some(v=>v.length)||src.photos.some(Boolean));
   const drafts=new Map();
   button.disabled=true;
   if(manual)for(const [k,i] of indices.entries()){
    if(!modal.open||!root.isConnected)return;
    info.textContent='Сопоставляю блоки · '+(k+1)+' / '+indices.length;
    const draft=clone(units[i]),buf=await prepare(draft,i,624,true);
    adaptCopy11(src,draft,parts,buf);drafts.set(i,draft);
    buf.input.canvas.width=1;if(buf.under)buf.under.canvas.width=1;
    await nextFrame()
   }
   if(!modal.open||!root.isConnected)return;
   info.textContent='';
   openBulk11({title:'Композиция · '+src.label,indices,transform:(draft,i)=>{
    if(!manual)return adaptCopy11(src,draft,parts);
    for(const k of Object.keys(draft))delete draft[k];
    Object.assign(draft,drafts.get(i))
   }})
  }catch(err){info.textContent=err.message}finally{button.disabled=false}
 })
}

