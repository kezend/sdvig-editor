// Shift selections live entirely in the inspector. Persistent paragraphs store
// membership on the original rows so shuffling, print and undo use the same
// text runs, with no second copy of the type or the backing rectangles.
let rowTap12=null;
const rowUid12=r=>r?.liveId||r?.lockId;
const sameRow12=(r,t)=>r===t||!!rowUid12(r)&&rowUid12(r)===rowUid12(t);
function canGroup12(r){
 return r?.kind==='text'&&!r.hide&&!r.paragraph12&&!r.rows12&&!lockedObject(r)&&
  !/[\r\n]/.test(r.text)&&(r.liveId?/@text\.\d+\.\d+$/.test(r.liveId):objects().includes(r)&&!r.source&&r.rewrite)
}
function rowSelection12(rows,joined){
 return {kind:'text',rows12:rows,joined12:joined,...blockEnvelope(rows),angle:0,
  text:rows.map(r=>r.text).join('\n')}
}
function expandParagraph12(o){
 if(!o?.paragraph12)return o;
 const rows=objects().filter(r=>r.paragraph12===o.paragraph12&&!r.hide).sort((a,b)=>a.order12-b.order12);
 return rows.length?rowSelection12(rows,o.paragraph12):o
}
function paintRowMarks12(o){
 mark.querySelectorAll('.rowMark12').forEach(n=>n.remove());
 mark.classList.toggle('many12',!!o?.rows12&&!o.joined12);
 mark.classList.toggle('oneBlock12',!!o?.joined12);
 if(!o?.rows12||o.joined12)return;
 for(const r of o.rows12){
  const n=document.createElement('i');n.className='rowMark12';
  Object.assign(n.style,{left:100*(r.x-o.x)/o.w+'%',top:100*(r.y-o.y)/o.h+'%',
   width:100*r.w/o.w+'%',height:100*r.h/o.h+'%',transform:'rotate('+(r.angle||0)+'deg)'});
  mark.appendChild(n)
 }
}
function rowUnder12(x,y,uid){
 const inside=row=>{
  const r=edgePick20(row);
  return rr(x,r.x-.001,r.w+.002)&&rr(y,r.y-.001,r.h+.002)
 };
 const obj=objects().slice().reverse().find(r=>r.kind==='text'&&!r.hide&&(uid?rowUid12(r)===uid:inside(r)));
 if(obj)return obj;
 const t=targets.find(t=>t.type==='text'&&(uid?t.liveId===uid:inside(t)));
 return t&&elementOf(t)
}
function pickAnotherRow12(e){
 if(!buffer||modal.open||!current()||current().special||isUnitLocked(current()))return;
 const fresh=!objectMode;
 if(fresh)activateObjects(true,true);
 if(!objectMode)return;
 const r=rowUnder12(...pointerPos(e),e.target?.getAttribute?.('data-unit'));
 if(!r&&fresh){activateObjects(false);return}
 if(!toggleRow12(r)&&fresh)activateObjects(false)
}
function toggleRow12(r){
 if(!canGroup12(r)){
  notify(r?.paragraph12||r?.text?.includes('\n')?'Сначала разбей этот абзац на строки · ⌘⇧G':'Выбери незакреплённую строку текста');
  return false
 }
 if(selection?.joined12){notify('Разбей выделенный абзац на строки · ⌘⇧G');return false}
 const first=selection?.para11?rowUnder12(0,0,selection.liveId):selection;
 const rows=selection?.rows12?.slice()||(canGroup12(first)?[first]:[]);
 const at=rows.findIndex(t=>sameRow12(t,r));
 if(at===-1)rows.push(r);else rows.splice(at,1);
 if(selection!==first||!rows.includes(first))protectEdit11();
 grab=null;
 selection=rows.length>1?rowSelection12(rows):rows[0]||null;
 renderProps();$('#properties').scrollTop=0;
 return true
}
function persistRows12(){
 if(editableLayers){current().objects=editableLayers;editableLayers=null}
}
function groupRows12(o){
 if(o.joined12||o.rows12.length<2||!o.rows12.every(canGroup12))return;
 const u=current(),replacements=new Map();
 // A Shift-click can target a line still belonging to a typeset paragraph.
 // Freeze that paragraph only at commit. Its other rows stay independent.
 for(const r of o.rows12){
  if(r.freeLine||!r.liveId||replacements.has(pinKey(r.liveId)))continue;
  const key=pinKey(r.liveId),lines=selectedLines12(r);
  replacements.set(key,detachedRows12(u,r,lines,key))
 }
 const rows=o.rows12.map(r=>replacements.get(pinKey(r.liveId))?.find(a=>sameRow12(r,a))||
  (!r.liveId||r.freeLine?r:null));
 if(rows.some(r=>!r))return notify('Часть строк недоступна. Выбери их заново.');
 rows.sort((a,b)=>a.y-b.y||a.x-b.x);
 record();
 const id='group@'+Date.now()+'-'+objects().length;
 const rest=objects().filter(r=>!r.liveId||!replacements.has(pinKey(r.liveId)));
 u.objects=rest.concat(...replacements.values());editableLayers=null;
 rows.forEach((r,i)=>{
  if(!rowUid12(r))r.lockId='manual@'+id.slice(6)+'-'+i;
  r.paragraph12=id;r.order12=i;r.follow=false
 });
 inspectorState11.pending=null;grab=null;objectTool='pick';
 selection=rowSelection12(rows,id);
 targets=spreadTargets();renderProps();requestPaint();$('#properties').scrollTop=0;
 notify('Абзац собран · '+rows.length+' стр. Разбить на строки — ⌘⇧G')
}
function ungroupRows12(o){
 if(!objectMode||lockedObject(o))return;
 record();persistRows12();
 const u=current(),scene=liveScene(u,buffer);
 for(const r of o.rows12){
  const q=scene?.items.find(q=>q.join17===o.joined12&&q.order17===r.order12);
  if(q?.spaced17){
   const page=baseSize(u),[x,y,w,h]=containBox(page.w,page.h,scene.w,scene.h,u.s.fit==='cover'?'contain':u.s.fit);
   r.x=(q.x*scene.w-x)/w;r.y=(q.y*scene.h-y)/h
  }
  delete r.paragraph12;delete r.order12
 }
 setTypeLead17(u,o.joined12,null);
 selection=o.rows12[0];inspectorState11.pending=null;grab=null;
 targets=spreadTargets();renderProps();requestPaint();$('#properties').scrollTop=0;
 notify('Строки разделены. Выбирай несколько через Shift + клик')
}
function translateRows12(o,dx,dy,base=o.rows12){
 persistRows12();
 o.rows12.forEach((r,i)=>{r.x=base[i].x+dx;r.y=base[i].y+dy});
 Object.assign(o,blockEnvelope(o.rows12))
}
// Keep the colours and IDs of unaffected lines when a line break is added
// or removed in the shared textarea. Retired PDF runs stay suppressed.
function rewriteRows12(o,value,leading){
 const rows=o.rows12,text=value.replace(/\r/g,'').split('\n'),u=current();
 const delta=text.length-rows.length;
 if(delta){
  let tail=0;
  while(tail<Math.min(rows.length,text.length)&&rows.at(-tail-1).text===text.at(-tail-1))tail++;
  const at=Math.max(0,Math.min(rows.length,text.length)-tail);
  const ref=rows[Math.max(0,at-1)],step=ref.size*leading;
  if(delta<0){
   for(const r of rows.splice(at,-delta)){
    delete r.paragraph12;delete r.order12;
    if(r.freeLine)r.hide=true;
    else{
     u.objects.splice(u.objects.indexOf(r),1);
     if(u.typeBands)delete u.typeBands[r.lockId]
    }
   }
  }else{
   const style=backingStyle12(u,rowUid12(ref));
   for(let i=0;i<delta;i++){
    const r=elementOf({type:'text',text:text[at+i],x:ref.x,y:ref.y+(i+(at?1:0))*step,w:ref.w,h:ref.h},false);
    r.paragraph12=o.joined12;r.lockId='manual@'+Date.now()+'-'+u.objects.length;
    for(const key of ['size','leading','tracking','color','customInk','font','bold','alpha','angle'])r[key]=ref[key];
    r.follow=false;r.fit=false;fitLoose12(r);
    if(style)(u.typeBands??={})[r.lockId]={...style};
    rows.splice(at+i,0,r);u.objects.push(r)
   }
  }
  for(let i=rows.length-tail;i<rows.length;i++)rows[i].y+=delta*step
 }
 rows.forEach((r,i)=>{
  r.order12=i;
  if(r.text===text[i])return;
  if(r.gaps)r.gaps=window.remapGaps(r.text,text[i],r.gaps);
  textMode(r);r.text=text[i];r.fit=false;fitLoose12(r)
 });
 o.text=value
}
function renderRowPanel12(o,props){
 const rows=o.rows12,first=rows[0],u=current();
 if(!o.joined12){
  const ordered=rows.slice().sort((a,b)=>a.y-b.y||a.x-b.x);
  props.innerHTML='<button type="button" id="joinLines12" aria-keyshortcuts="Meta+G Control+G">Собрать в абзац <kbd>⌘G</kbd></button>'+
   '<small class="rowHint12">Shift + клик добавляет строку или снимает выделение. Порядок в абзаце — сверху вниз.</small>'+
   '<div class="rowList12">'+ordered.map(r=>
    '<button type="button" title="Снять выделение"><span>'+escapeText(r.text||'Пустая строка')+'</span> ×</button>').join('')+'</div>';
  props.querySelectorAll('.rowList12 button').forEach((b,i)=>b.onclick=()=>toggleRow12(ordered[i]));
  $('#joinLines12').onclick=joinSelection12;return
 }
 const H=baseSize(u).h;
 const step=rows.length>1?(rows[1].y-first.y)/first.size:0;
 let leading=displayedLeading17(liveScene(u,buffer),o.joined12,(step>=.5&&step<=3.6?step:first.leading)*100)/100;
 const number=(key,name,v,min,max)=>field(key,name,'<input id="'+key+'" type="number" value="'+(+v.toFixed(2))+'" min="'+min+'" max="'+max+'" step=".5">');
 props.innerHTML='<textarea id="ipCopy11" aria-label="Текст собранного абзаца" lang="ru"></textarea>'+
  '<small class="rowHint12" id="rowCount12"></small><div class="ipGrid11">'+
  select('ipFont11','Гарнитура',families.map(f=>[f,f]),families.includes(first.font)?first.font:'Onest')+
  field('ipColor11','Цвет текста','<input id="ipColor11" type="color" value="'+(inkHex(first.color)||'#171719')+'">')+
  number('ip11_size','Кегль, пт',displayedPoint13(u,buffer,first.liveId||first.lockId,first.size*H),1,640)+number('ip11_leading','Интерлиньяж, %',leading*100,50,360)+
  number('ip11_tracking','Межбуквенное, %',first.tracking*100,-18,130)+
  select('ipAlign11','Выравнивание',[['keep','Как на листе'],['left','Слева'],['center','По центру'],['right','Справа']],'keep')+'</div>';
 const copy=$('#ipCopy11');copy.value=o.text;
 textPanel12(o,props,copy);textStyles14(o,props);
 let last=null;
 const count=()=>{$('#rowCount12').textContent='Строк в абзаце · '+rows.length};
 function change(input,fn){
  if(selection!==o||current()!==u||lockedObject(o))return;
  if(last!==input)record();
  last=input;persistRows12();fn();
  Object.assign(o,blockEnvelope(rows));count();markBox(o);refreshLayers();requestPaint()
 }
 const align=()=>{
  const a=$('#ipAlign11').value;
  if(a==='keep')return;
  const x=o.x,w=Math.max(...rows.map(r=>r.w));
  for(const r of rows)r.x=x+(w-r.w)*(a==='right'?1:a==='center'?.5:0)
 };
 const space=()=>{
  for(const [i,r] of rows.entries()){
   r.leading=leading;
   if(i)r.y=rows[i-1].y+rows[i-1].size*leading
  }
 };
 const bind=(id,fn)=>{
  const el=$(id);
  const apply=()=>{if(el.type!=='number'||el.value!=='')change(el,()=>fn(el.type==='number'?clamp(+el.value,+el.min,+el.max):el.value))};
  if(el.tagName==='SELECT')el.onchange=()=>{apply();last=null};
  else{el.oninput=apply;el.onchange=()=>{last=null}}
  el.onblur=()=>{last=null}
 };
 function type(key,v){
  const order=key==='size'?nextPointOrder13(u):0;
  for(const r of rows){
   if(order)setTypePoint13(u,r.liveId||(r.lockId??='manual@'+Date.now()+'-'+objects().indexOf(r)),v*H,order);
   if(key==='color'){
    r.color=v;r.customInk=true;
    if(r.freeLine){r.freeLine.color=v;r.freeLine.customInk=true}
   }else{
    textMode(r);r.fit=false;r[key]=v;fitLoose12(r)
   }
  }
  if(key==='size')space();
  align()
 }
 bind('#ipCopy11',v=>rewriteRows12(o,v,leading));
 bind('#ipFont11',v=>type('font',v));bind('#ipColor11',v=>type('color',v));
 bind('#ip11_size',v=>type('size',v/H));bind('#ip11_tracking',v=>type('tracking',v/100));
 bind('#ip11_leading',v=>{setTypeLead17(u,o.joined12,v);leading=v/100;space()});bind('#ipAlign11',align);
 count()
}
