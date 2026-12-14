// A manual title is a set of hard lines at the existing heading's anchor.
// Keep the underlying layout intact, including the number next to the title.
function hasTitles17(u){
 return !!(u.titleLines17||u.prev?.some(c=>c.titleLines17))
}
function titleText17(leaf,id){
 const value=leaf.titleLines17?.[id];
 if(value!=null)return value;
 const edit=leaf.textEdits?.find(e=>e.rows[0]===id&&(e.role==='head'||e.heading));
 if(edit?.text?.includes('\n'))return edit.text
}
function setTitle17(leaf,id,text){
 if(!Number.isInteger(id))return;
 if(text==null){
  if(!leaf.titleLines17)return;
  delete leaf.titleLines17[id];
  if(!Object.keys(leaf.titleLines17).length)delete leaf.titleLines17
 }else (leaf.titleLines17??={})[id]=text.replace(/\r\n?/g,'\n')
}
function titleScene17(u,scene){
 if(!scene||!hasTitles17(u)&&!styleNodes11(u).some(n=>n.textEdits?.some(e=>e.text?.includes('\n'))))return scene;
 const page=baseSize(u),[,,fw,fh]=containBox(page.w,page.h,scene.w,scene.h,u.s.fit==='cover'?'contain':u.s.fit);
 function replace(list,aspect){
  const groups=new Map(),changed=new Map();
  for(const q of list){
   if(q.type!=='text'||q.role==='accent'||q.generated||q.detached||!q.uid?.includes('@text.'))continue;
   const key=pinKey(q.uid),id=q.blockId;
   const text=titleText17(powerOwner(u,key),id);
   if(text==null)continue;
   if(!groups.has(key))groups.set(key,{text,rows:[]});
   groups.get(key).rows.push(q)
  }
  if(!groups.size)return list;
  for(const [key,{text,rows}] of groups){
   if(rows.some(q=>q.pinned||q.locked||q.timelineAnchor||q.bookFurniture||isPinnedUid(u,q.uid)))continue;
   const first=rows.reduce((a,b)=>b.rowNo<a.rowNo?b:a);
   const measure=copyMeasure(first.font,first.weight,first.tracking||0);
   const t=(first.angle||0)*Math.PI/180,c=Math.cos(t),s=Math.sin(t);
   const pct=first.printLeading||110;
   const align=first.align==='right'?1:first.align==='center'?.5:0;
   const [left,,width]=first.clip||[0,0,1,1];
   const anchor=first.x+first.w*align;
   const limit=align===1?anchor-left:align?2*Math.min(anchor-left,left+width-anchor):left+width-anchor;
   const lines=[];
   for(const [i,part] of text.split('\n').entries()){
    const str=part.trim();
    if(!str)continue;
    const natural=measure(str)*first.px/aspect;
    const w=Math.max(.00001,Math.min(natural*(first.sx||1),t||limit<=0?Infinity:limit));
    const along=(first.w-w)*align,down=first.px*pct*(i-(lines[0]?.titleLine17??i))/100;
    const dy=along*s*aspect+down*c;
    const row={...first,uid:key+lines.length,rowNo:lines.length,titleLine17:i,text:str,
     w,x:first.x+along*c-down*s/aspect,y:first.y+dy,baseline:first.baseline+dy,
     sx:w/Math.max(.00001,natural),justify:false,printLeading:pct};
    delete row.gaps;delete row.proPiece;delete row.proSplit;
    lines.push(row)
   }
   if(!lines.length)continue;
   changed.set(key,{rows,lines,first})
  }
  const result=[];
  for(const q of list){
   const g=changed.get(pinKey(q.uid));
   if(g&&g.rows.includes(q)){
    if(q===g.first)result.push(...g.lines);
    continue
   }
   if((q.readPaper||q.paperBand)&&q.bandRows?.some(uid=>changed.has(pinKey(uid)))){
    const keys=[...new Set(q.bandRows.map(pinKey))];
    if(q.bandRows.length===1){
     const {first,rows,lines}=changed.get(keys[0]);
     if(q.bandRows[0]!==first.uid)continue;
     const margin=first.readForm==='margin';
     const padX=Math.max(0,first.x-q.x),padY=Math.max(0,first.y-q.y);
     const after=rows.length>1?Math.max(padY,q.y+q.h-first.y-first.h):padY;
     for(const line of lines)result.push({...q,x:line.x-padX,y:line.y-padY,
      w:margin?Math.max(q.w,line.w+2*padX):line.w+2*padX,h:line.h+padY+after,bandRows:[line.uid]})
    }else{
     const lines=keys.flatMap(key=>changed.get(key)?.lines||[]);
     const rect=blockEnvelope([q,...lines.map(line=>liveBox(line,aspect))]);
     result.push({...q,...rect,bandRows:[...q.bandRows.filter(uid=>!changed.has(pinKey(uid))),...lines.map(r=>r.uid)]})
    }
   }else result.push(q)
  }
  return result
 }
 return {...scene,items:replace(scene.items,scene.w/scene.h),stock:replace(scene.stock,fw/fh)}
}

// Use measured advances at the actual tracking, width and rotation. Unicode
// graphemes keep a combining accent attached to the letter it belongs to.
function titleLetters17(rows,aspect,key){
 const glyphs=[],prefixes=[];
 const segment=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ru',{granularity:'grapheme'}):null;
 for(const [line,q] of rows.entries()){
  const chars=segment?Array.from(segment.segment(q.text),v=>v.segment):Array.from(q.text);
  const measure=copyMeasure(q.font,q.weight,q.tracking||0);
  const t=(q.angle||0)*Math.PI/180;
  const total=measure(q.text)+Object.values(q.gaps||{}).reduce((a,n)=>a+n/1000,0);
  const step=q.justify?q.px*(q.sx||1)/aspect:q.w/Math.max(.00001,total);
  const extra=q.justify?(q.w-step*total)/Math.max(1,chars.filter(c=>c===' ').length):0;
  let before='',spaces='',gap=0,stretch=0;
  for(const [i,c] of chars.entries()){
   gap+=(q.gaps?.[i]||0)/1000;
   const start=(measure(before)+gap)*step+stretch;
   before+=c;
   if(!c.trim()){spaces+=c;if(c===' ')stretch+=extra;continue}
   const dy=start*aspect*Math.sin(t),n=glyphs.length;
   const glyph={...q,text:c,x:q.x+start*Math.cos(t),y:q.y+dy,baseline:q.baseline+dy,
    w:Math.max(.00001,measure(c)*step),uid:key+(100000+n),rowNo:n,justify:false};
   delete glyph.gaps;
   glyphs.push(glyph);prefixes.push({line,spaces});spaces=''
  }
 }
 return {glyphs,prefixes}
}
function splitLetters17(){
 const o=selection,u=current();
 if(!o||!objectMode||lockedObject(o)||!o.liveId?.includes('@text.')||o.letter17)return;
 const key=pinKey(o.liveId),page=baseSize(u);
 const rows=liveScene(u,buffer)?.stock.filter(q=>q.type==='text'&&pinKey(q.uid)===key)
  .sort((a,b)=>a.rowNo-b.rowNo)||[];
 if(!rows.length||rows.some(q=>q.locked||q.pinned||q.timelineAnchor||q.bookFurniture))return;
 if(rows.reduce((n,q)=>n+q.text.length,0)>1200)return notify('Выбери более короткий заголовок');
 const {glyphs,prefixes}=titleLetters17(rows,page.w/page.h,key);
 if(glyphs.length<2)return notify('В заголовке одна буква');
 const loose=detachedRows12(u,o,glyphs,key);
 for(const [n,r] of loose.entries())r.letter17=prefixes[n];
 record();
 u.objects=objects().filter(r=>pinKey(r.liveId)!==key).concat(loose);
 editableLayers=null;inspectorState11.pending=null;grab=null;objectTool='pick';
 selection=loose[0];targets=spreadTargets();requestPaint();renderProps();$('#properties').scrollTop=0;
 notify('Заголовок разбит на буквы. Перетаскивай их по отдельности. Собрать обратно — ⌘G')
}
function restoreTitleLetters17(u,rows){
 const lines=[];
 for(const r of rows){
  if(r.hide)continue;
  const {line,spaces}=r.letter17;
  lines[line]=(lines[line]||'')+spaces+r.text
 }
 const first=rows[0];
 setTitle17(powerOwner(u,first.liveId),first.liveBlock,lines.join('\n'))
}
function titleControls17(area,o){
 if(o.liveRole!=='head'||!o.liveId?.includes('@text.')||o.letter17||o.rows12)return;
 const tools=document.createElement('div');
 tools.className='titleActions17';
 if(o.para11){
  const add=document.createElement('button');
  add.type='button';add.id='breakTitle17';add.textContent='Перенос строки';
  add.title='Поставь курсор перед нужным словом и нажми Enter';
  add.onmousedown=e=>e.preventDefault();
  add.onclick=()=>{
   const el=$('#ipCopy11'),at=el.selectionStart??0;
   if(at<=0||at>=el.value.length){
    el.focus();notify('Поставь курсор перед словом, которое должно начать строку');return
   }
   const before=el.value.slice(0,at).trimEnd(),after=el.value.slice(at).trimStart();
   el.value=before+'\n'+after;el.oninput();el.focus();
   el.setSelectionRange?.(before.length+1,before.length+1)
  };
  tools.appendChild(add)
 }
 const split=document.createElement('button');
 split.type='button';split.id='splitLetters17';split.textContent='Разбить на буквы';
 split.title='Каждая буква заголовка станет отдельным элементом';
 split.onclick=splitLetters17;tools.appendChild(split);
 area.insertBefore(tools,area.firstChild)
}

// Enter on a heading that has already been detached makes a new editable
// line. Existing neighbours retain both their positions and their IDs.
function breakLooseTitle17(o,words){
 if(!o.freeLine||o.liveRole!=='head'||o.letter17||!words.value.includes('\n'))return false;
 const u=current(),key=pinKey(o.liveId),list=objects();
 const siblings=list.filter(r=>r.freeLine&&pinKey(r.liveId)===key);
 const strings=words.value.replace(/\r/g,'').split('\n');
 const order=o.liveRow,caret=words.value.slice(0,words.selectionStart??words.value.length).split('\n');
 const point=displayedPoint13(u,buffer,o.liveId,o.size*baseSize(u).h);
 const step=point/baseSize(u).h*(o.leading||1.1);
 const angle=(o.angle||0)*Math.PI/180;
 let id=Math.max(...siblings.map(r=>Number(r.liveId.slice(key.length))))+1;
 for(const r of siblings)if(r.liveRow>order)r.liveRow+=strings.length-1;
 const rows=strings.map((text,i)=>{
  const r=i?clone(o):o;
  if(i){
   r.liveId=key+id++;
   r.liveRow=order+i;r.freeLine.uid=r.liveId;r.freeLine.rowNo=r.liveRow;
   r.x=o.x-i*step*Math.sin(angle)*baseSize(u).h/baseSize(u).w;
   r.y=o.y+i*step*Math.cos(angle);
   if(u.typeBands?.[o.liveId])u.typeBands[r.liveId]=clone(u.typeBands[o.liveId]);
   list.push(r)
  }
  textMode(r);r.size=point/baseSize(u).h;r.fit=false;
  r.text=text.trim();delete r.gaps;fitLoose12(r);
  return r
 });
 selection=rows[caret.length-1];
 targets=spreadTargets();requestPaint();renderProps();
 const field=$('#words'),at=Math.min(caret.at(-1).length,field.value.length);
 field.focus();field.setSelectionRange?.(at,at);
 return true
}
