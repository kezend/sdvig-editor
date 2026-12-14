// A paragraph keeps its identity across line breaks. Two different source
// paragraphs or two photo placements may intentionally look identical.
function collateSources(leaf,input,source=false){
 return detectTextBlocks(input).flatMap(b=>{
  const key=b.rows[0],lines=b.rows.map(k=>input.lines[k]),original=joinBlockText(lines);
  if(!original)return [];
  const edit=leaf.textEdits?.find(e=>e.rows[0]===key);
  const corrected=lines.map((q,i)=>({text:edit?.lines?.[i]?.text??leaf.titles?.[b.rows[i]]??q.text}));
  const text=(!source?leaf.titleLines17?.[key]:null)??edit?.lineCopy??edit?.text??joinBlockText(corrected);
  const role=edit?.heading?'head':edit?.role||b.role;
  return [{...b,key,role,original,text,edited:text!==original}]
 })
}
function collateEmpty(){
 return {blocks:0,photos:0,accents:0,changes:[],items:[],issues:[],unchecked:0}
}
function collateInspect(u,buf,scene,jobSide=null){
 const report=collateEmpty();
 if(u?.special)return report;
 const messages={
  noSource:'Нет текстового слоя. Слова внутри изображений и контуров не проверены',
  flat:'Страница сведена или содержит свободный текст. Нужна ручная сверка',
  unverified:'Не получилось сопоставить объекты с оригиналом',
  noImage:'Не удалось извлечь фото для сравнения',
  textLost:'Нет исходного абзаца',
  textShort:'В абзаце пропала часть текста',
  textRepeat:'Повтор исходного текста',
  textOther:'Текст отличается от набора. Проверь вручную',
  imageLost:'Нет исходного изображения',
  imageRepeat:'Лишняя копия изображения',
  hidden:'Объект полностью за пределами видимой области',
  manual:'Вместо исходного объекта вставлен другой',
  missingId:'У текста нет связи с исходной строкой'
 };
 const single=(code,message=messages[code])=>{
  const r=collateEmpty();
  r.unchecked=1;r.items=r.issues=[{code:'copy-'+code,severity:'info',message}];return r
 };
 if(!scene?.items||!buf?.input)return single('flat');
 const compact=s=>String(s).normalize('NFKC').replace(/[\s\u00AD\u200B\u2060\uFEFF]/gu,'').toLowerCase();
 const short=s=>{const t=String(s).replace(/\s+/gu,' ').trim();return t.length>102?t.slice(0,100)+'…':t};
 const brief=s=>s.length>39?s.slice(0,37)+'…':s;
 const example=q=>q?.original?'«'+brief(q.original)+'»':'';
 const groups=new Map();
 function note(side,code,source,actual,severity='warn'){
  const entry={side,code:'copy-'+code,severity,message:messages[code],uid:source?.uid,
   original:short(source?.original||''),actual:short(actual||'')};
  if(['noSource','unverified','noImage'].includes(code))report.unchecked++;
  report.items.push(entry);
  const id=side+'/'+code;
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(entry)
 }
 try{
  const dual=!!u.prev;
  const virtual=!dual&&u.spread&&u.halves?.map(c=>sideVisible(u,c));
  const local=virtual?.some?.(Boolean);
  const activeSide=dual&&[0,1].includes(jobSide)?jobSide:null;
  const entries=[];
  if(dual){
   u.prev.forEach((leaf,j)=>{
    if(!leaf.special&&(activeSide==null||j===activeSide))entries.push({leaf,input:leafBuffer(buf,u,j).input,side:j})
   })
  }else{
   if(!local||!virtual.every(Boolean))entries.push({leaf:u,input:buf.input,side:null,shared:local});
   if(local)u.halves.forEach((leaf,j)=>{
    if(virtual[j]&&!leaf.special)entries.push({leaf,input:leafBuffer(buf,u,j).input,side:j})
   })
  }
  const known=new Set(entries.map(({leaf})=>partKey(leaf.part)));
  const actual=new Map();
  for(const q of scene.items){
   if(!q||(q.background&&!q.photoPaper19)||q.bookFurniture||(q.generated||q.timelineAnchor)&&!q.uid)continue;
   if(q.role==='accent'||q.uid?.includes('#')){if(q.type==='text'&&q.opacity!==0)report.accents++;continue}
   if(!['text','image'].includes(q.type))continue;
   const match=/^(.*?)@(text|photo)\.(\d+)(?:\.(\d+))?$/u.exec(q.uid||'');
   if(!match){
    if(q.type==='text'&&!q.manual&&q.blockId!=null&&q.role!=='folio'&&(!dual||activeSide==null||activeSide===q.side))
     note(dual?q.side:null,'missingId',null,q.text);
    continue
   }
   const [,key,kind,k,line]=match;
   if(!known.has(key)||q.type!==(kind==='text'?'text':'image'))continue;
   const side=dual?q.side??u.prev.findIndex(c=>partKey(c.part)===key):'';
   if(activeSide!=null&&side!==activeSide)continue;
   const id=side+'|'+key+'@'+kind+'.'+k;
   if(!actual.has(id))actual.set(id,[]);
   const rect=liveCropBox(q,scene.w/scene.h);
   const visible=q.opacity!==0&&rect.w>0&&rect.h>0&&rect.x+rect.w>0&&rect.y+rect.h>0&&rect.x<1&&rect.y<1;
   actual.get(id).push({line:q.photoOrder19??(Number(line)||0),visible,q})
  }
  for(const {leaf,input,side,shared} of entries){
   const prefix=partKey(leaf.part)+'@',tag=(dual?side:'')+'|'+prefix;
   const belongs=b=>!shared||!virtual[Number(b.x+b.w*.5>=.5)];
   const blocks=collateSources(leaf,input).filter(belongs);
   if(!blocks.length&&!input.lines?.some(t=>t.text?.trim()))note(side,'noSource',null,null,'info');
   for(const block of blocks){
    report.blocks++;
    const k='text.'+block.key;
    const src={uid:prefix+k+'.0',original:block.original};
    if(scene.replacedFolios?.includes(src.uid)&&/^[-–—\s\[\]().0-9IVXLCDMivxlcdm]+$/u.test(src.original))continue;
    const placements=actual.get(tag+k)||[];
    const live=placements.filter(a=>a.visible).sort((a,b)=>a.line-b.line);
    const expected=compact(block.text);
    if(block.edited)report.changes.push({side,original:short(block.original),actual:short(block.text),uid:src.uid,message:'Отредактированный текст'});
    if(!expected)continue;
    if(!live.length){
     note(side,placements.length?'hidden':'textLost',src,'','error');continue
    }
    const lines=live.map(a=>a.q),text=joinBlockText(lines);
    const result=compact(text);
    // Hyphenated words may shift. Accept either source spelling or the
    // compositor's explicit removal of discretionary line-end hyphens.
    if(result===expected||compact(lines.map(q=>q.text).join(''))===expected)continue;
    const sameId=new Set();
    const repeat=live.some(({line,q})=>{
     const key=line+' '+compact(q.text);
     if(sameId.has(key))return true;
     sameId.add(key);return false
    });
    const copies=result.length>expected.length&&result.split(expected).length>=3;
    const manual=live.some(({q})=>q.role==='manual');
    const lost=expected.length>result.length;
    const code=repeat||copies?'textRepeat':manual?'manual':lost?'textShort':'textOther';
    note(side,code,{...src,original:block.text},text,lost&&!manual?'error':'warn')
   }
   for(const [index,p] of (input.images||[]).entries()){
    if(!belongs(p))continue;
    report.photos++;
    const k='photo.'+(p.sourceIndex??p.from??index);
    const src={uid:prefix+k,original:'Фото '+(index+1)+(p.sourceWidth?' · '+p.sourceWidth+' × '+p.sourceHeight+' px':'')};
    const placements=actual.get(tag+k)||[],live=placements.filter(a=>a.visible&&a.q.bitmap);
    if(p.extractionError||!p.bitmap){note(side,'noImage',src,'');continue}
    if(!live.length){note(side,placements.length?'hidden':'imageLost',src,'','error');continue}
    if(live.length>1)note(side,'imageRepeat',src,live.length+' шт.');
    if([...(u.objects||[]),...(leaf!==u?leaf.objects||[]:[])].some(o=>o.asset&&o.liveId===src.uid&&!o.hide))
     report.changes.push({side,original:src.original,actual:'Фото заменено',uid:src.uid,message:'Изменено вручную'})
   }
  }
  for(const items of groups.values()){
   const {side,uid,code,severity,message}=items[0];
   report.issues.push({side,code,severity,uid,message:message+(items.length>1?' · '+items.length:'')+
     (example(items[0])?' · '+example(items[0]):'')})
  }
  return report
 }catch{return single('unverified')}
}

// Query source paragraphs without rasterizing a whole book. Each match
// refers to the current wording, including previous single-line edits.
function collatePattern(query,{sensitive=false,whole=false}={}){
 if(!query?.trim())return null;
 const literal=query.trim().split(/\s+/gu).map(word=>word.replace(/[.*+?^{}$()|[\]\\]/g,'\\$&')).join('\\s+');
 const side='[\\p{L}\\p{M}\\p{N}_]';
 return new RegExp(whole?'(?<!'+side+')'+literal+'(?!'+side+')':literal,sensitive?'gu':'gui')
}
function collateFrozen(u){
 return !!(typeof isUnitLocked==='function'&&isUnitLocked(u))
}
function collatePinned(item){
 const {u,leaf,key,obj}=item;
 if(collateFrozen(u)||leaf!==u&&collateFrozen(leaf))return true;
 if(obj)return typeof isPinnedUid==='function'&&obj.liveId&&isPinnedUid(u,obj.liveId);
 return key!=null&&typeof isPinnedBlock==='function'&&isPinnedBlock(u,leaf,key)
}
async function collateSearchPage(job){
 const {u,i,side}=job,blocks=[];
 if(u.special)return blocks;
 const dual=!!u.prev;
 const virtual=!dual&&u.spread&&u.halves?.map(c=>sideVisible(u,c));
 const local=virtual?.some?.(Boolean);
 const partSide=dual&&[0,1].includes(side)?side:null;
 const children=dual?u.prev:local?[u,...u.halves]:[u];
 const inSlice=q=>side==null||dual||Number(q.x+q.w*.5>=.5)===side;
 for(const [j,leaf] of children.entries()){
  if(leaf.special||dual&&partSide!=null&&j!==partSide)continue;
  if(local&&j&&(!virtual[j-1]||side!=null&&side!==j-1))continue;
  const index=dual?j:local&&j?j-1:null;
  const part=leaf.part;
  let lines=await docs[part.d].pdf.lines(part.i);
  if(part.cut)lines=mapRegions(lines,part.cut==='R'?.5:0,0,.5,1,0,0,1,1);
  const input={lines,canvas:{width:part.w,height:part.h}};
  for(const block of collateSources(leaf,input)){
   if(local&&!j&&virtual[Number(block.x+block.w*.5>=.5)]||!dual&&!j&&!inSlice(block))continue;
   const {rows,key,text,role}=block;
   const slot=dual?j:u.spread?index??Number(block.x+block.w*.5>=.5):0;
   if(role==='body'&&(typeof leaf.story?.[leaf===u?slot:0]==='string'||typeof u.story?.[slot]==='string'))continue;
   const item={u,leaf,i,side:index,key,role,text,rows};
   item.locked=!!collatePinned(item);
   blocks.push(item)
  }
 }
 const owners=[...new Set([u,...children])];
 for(const leaf of owners){
  if(leaf.special)continue;
  const j=leaf===u?null:dual?u.prev.indexOf(leaf):u.halves.indexOf(leaf);
  if(j!=null&&(side!=null&&j!==side||local&&!virtual[j]))continue;
  for(const [slot,text] of (leaf.story||[]).entries()){
   if(!text||leaf===u&&side!=null&&slot!==side)continue;
   const item={u,leaf,i,side:j??(u.spread?slot:null),slot,text,role:'body'};
   item.locked=!!collatePinned(item);blocks.push(item)
  }
  for(const obj of leaf.objects||[]){
   if(obj.kind!=='text'||obj.hide||obj.directText||obj.liveRole==='accent'||!obj.text||obj.liveId&&!obj.rewrite)continue;
   const a=j??(u.spread?Number(obj.x+obj.w*.5>=gutter(u)):null);
   if(side!=null&&side!==a)continue;
   const item={u,leaf,i,side:a,obj,text:obj.text,role:'manual'};
   item.locked=!!collatePinned(item);blocks.push(item)
  }
 }
 return blocks
}
function collateMatches(blocks,query,opts={}){
 const re=collatePattern(query,opts);
 if(!re)return [];
 const result=[];
 for(const block of blocks){
  if(opts.role&&opts.role!=='all'&&block.role!==opts.role)continue;
  for(const m of block.text.matchAll(re))result.push({block,start:m.index,end:m.index+m[0].length,selected:!block.locked})
 }
 return result
}
function collateReplaced(block,matches,value){
 const text=block.text;
 let result='',offset=0;
 for(const {start,end} of matches){
  if(start<offset||end>text.length||end<=start)throw Error('Поиск устарел. Найди совпадения ещё раз.');
  result+=text.slice(offset,start)+value;
  offset=end
 }
 return result+text.slice(offset)
}
function collateApply(matches,value){
 const changes=new Map();
 for(const hit of matches){
  const b=hit.block;
  if(!hit.selected||b.locked||collatePinned(b))continue;
  if(!changes.has(b))changes.set(b,[]);
  changes.get(b).push(hit)
 }
 const writes=[];
 let n=0;
 for(const [b,hits] of changes){
  const {u,i,leaf,obj,key,rows,role,slot}=b;
  if(units[i]!==u)throw Error('Книга изменилась. Повтори поиск.');
  const text=collateReplaced(b,hits,value);
  if(text===b.text)continue;
  n+=hits.length;
  if(obj){writes.push(()=>{obj.text=text;obj.rewrite=true;delete obj.gaps});continue}
  if(slot!=null){writes.push(()=>{leaf.story[slot]=text});continue}
  const previous=leaf.textEdits?.find(e=>e.rows[0]===key);
  const updated={...previous,rows:rows.slice(),role,text};
  delete updated.lineCopy;
  if(updated.lines){
   const lines={};
   for(const [i,props] of Object.entries(updated.lines)){
    const {text,sourceText,...rest}=props;
    if(Object.keys(rest).length)lines[i]=rest
   }
   updated.lines=lines
  }
  if(role==='head')updated.heading=true;
  writes.push(()=>{
   if(leaf.titles){
    rows.forEach(k=>delete leaf.titles[k]);
    if(!Object.keys(leaf.titles).length)delete leaf.titles
   }
   leaf.textEdits=[...(leaf.textEdits||[]).filter(e=>e.rows[0]!==key),updated];
   for(const dest of new Set([u,leaf])){
    if(!dest.objects?.length)continue;
    dest.objects=dest.objects.filter(o=>!o.directText||o.liveBlock!==key||dest===u&&u.prev&&(o.liveSide||0)!==b.side)
   }
   if(eff(u.s))u.s.keep=true;
   if(leaf.local)leaf.s.keep=true
  })
 }
 if(!writes.length)return 0;
 if(typeof versionCheckpoint==='function')versionCheckpoint('Замена текста');
 record();
 for(const write of writes)write();
 return n
}
