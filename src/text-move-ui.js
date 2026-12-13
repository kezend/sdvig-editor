// The group is a temporary selection. No copy of the paragraphs is added to
// the project, and one gesture always produces one undo step.
function moveSnapshot15(u,o){
 const {mmX,mmY}=moveSurface15(u);
 const value=moveValue15(u,o),manual=[];
 // Free lines already have their own editable coordinates. Translate those
 // coordinates once so splitting a moved group never doubles its offset.
 for(const owner of [u,...u.prev||[]]){
  const half=owner!==u,j=half?u.prev.indexOf(owner):null;
  const width=half?(j?1-gutter(u):gutter(u)):1;
  const rows=half?owner.objects||[]:objects();
  for(const r of rows){
   if(r.kind!=='text'||r.hide||r.liveRole==='folio'||lockedObject(r))continue;
   const side=j??r.home15??itemSide(u,r);
   if(o.para11){
    if(r.freeLine||!r.liveId||pinKey(r.liveId)!==pinKey(o.liveId))continue
   }else if(!groupMatches15(o,side,{role:r.liveRole||'manual',readForm:r.freeLine?.readForm}))continue;
   manual.push({r,x:r.x,y:r.y,width,side})
  }
 }
 return {u,mmX,mmY,value,manual}
}
function setMove15(o,base,next){
 if(!base||base.u!==current()||lockedObject(o)||!next.every(Number.isFinite))return;
 const {u,value,manual,mmX,mmY}=base;
 const {owner,key}=moveSlot15(u,o);
 putMove15(owner,key,next);
 if(manual.length){
  persistRows12();
  for(const {r,x,y,width,side} of manual){
   r.home15=side;r.x=x+(next[0]-value[0])/mmX/width;r.y=y+(next[1]-value[1])/mmY
  }
 }
 if(o===selection&&o.para11){
  markEdit11(o);
  const reset=$('#ipUndo11');if(reset)reset.disabled=false
 }
 delete buffer.frozen;
 if(o===selection)syncMove15(o)
}
function dragMove15(o,base,dx,dy){
 setMove15(o,base,[base.value[0]+dx*base.mmX,base.value[1]+dy*base.mmY])
}
function moveBounds15(u,o){
 const scene=liveScene(u,buffer);
 if(!scene){
  const areas=(buffer.readReport||[]).filter(r=>groupMatches15({...o,copy15:false},r.side||0,{})).flatMap(r=>r.areas||[]);
  return areas.length?blockEnvelope(areas):null
 }
 const {w,h}=moveSurface15(u),x=(scene.w-w)/2,y=(scene.h-h)/2,aspect=scene.w/scene.h;
 const boxes=[];
 for(const q of scene.items){
  if(!movable15(u,q)||!groupMatches15(o,moveSide15(u,q,scene.spine13||scene.fold||gutter(u),aspect),q))continue;
  const b=liveCropBox(q,aspect);
  if(b.w<=0||b.h<=0)continue;
  boxes.push({x:(b.x*scene.w-x)/w,y:(b.y*scene.h-y)/h,w:b.w*scene.w/w,h:b.h*scene.h/h})
 }
 return boxes.length?blockEnvelope(boxes):null
}
function refreshMove15(o){
 const b=moveBounds15(current(),o);
 if(b)Object.assign(o,b);
 markBox(o);syncMove15(o)
}
function selectMove15(scope,from,copy=from?.copy15||false){
 const u=current();
 if(!u||!buffer||isUnitLocked(u))return;
 const uid=from?.return15||from?.para11&&from.liveId;
 if(scope==='para'){
  selection=null;targets=spreadTargets();
  const target=targets.find(q=>q.liveId===uid)||targets.find(q=>pinKey(q.liveId)===pinKey(uid));
  if(target)inspectAt11(target.x,target.y,target.liveId);
  else activateObjects(false);
  return
 }
 const o={kind:'text',scope15:u.spread?scope:'left',return15:uid,copy15:copy,angle:0};
 if(!objectMode)activateObjects(true,true);
 if(!objectMode)return;
 if(from?.para11)protectEdit11();
 const b=moveBounds15(u,o);
 if(!b&&!moveValue15(u,o).some(Boolean)){
  if(!from)activateObjects(false);else renderProps();
  notify('В этой области нет доступного текста');return
 }
 const fold=gutter(u),right=scope==='right';
 Object.assign(o,b||{x:right?fold:0,y:0,w:!u.spread||scope==='both'?1:right?1-fold:fold,h:1});
 selection=o;objectTool='pick';grab=null;
 hideGuides11();renderProps();$('#properties').scrollTop=0;fit()
}
function syncMove15(o){
 const currentValues=moveValue15(current(),o);
 for(const [i,id] of ['#moveX15','#moveY15'].entries()){
  const el=$(id);
  if(el&&el!==document.activeElement)el.value=String(+currentValues[i].toFixed(2)).replace('.',',')
 }
 const clear=$('#moveReset15');if(clear)clear.disabled=!currentValues.some(Boolean)
}
function movePanel15(o,root){
 const u=current(),area=document.createElement('section');
 area.className='move15';area.setAttribute('aria-label','Перемещение текста');
 const scopes=[...(o.para11||o.return15?[['para','Абзац']]:[]),...(u.spread?[['left','Левая'],['right','Правая'],['both','Разворот']]:[['left','Страница']])];
 const active=o.para11?'para':o.scope15;
 const arrow=(key,name,glyph)=>'<button type="button" class="soft" data-nudge15="'+key+'" aria-label="Сдвинуть '+name+'" title="На 1 мм '+name+' · Shift на 10 мм">'+glyph+'</button>';
 const axis=k=>'<label><span>'+k+'</span><input type="text" inputmode="decimal" autocomplete="off" aria-label="Сдвиг по '+k+' в миллиметрах" id="move'+k+'15"></label>';
 area.innerHTML='<div class="row"><strong>'+(o.para11?'Сдвиг текста, мм':'Смещение, мм')+'</strong><button type="button" class="link" id="moveReset15">'+icon('reset',13)+'Сбросить</button></div>'+
  (scopes.length>1?'<div class="switch moveScopes15">'+scopes.map(([k,name])=>'<button type="button" data-move15="'+k+'" class="'+(active===k?'chosen':'')+'" aria-pressed="'+(active===k)+'">'+name+'</button>').join('')+'</div>':'')+
  (o.scope15?select('moveCopy15','Что сдвигать',[
   ['all','Все тексты'],['copy','Основной текст и подписи'],
   ...(o.copy15==='read'||liveScene(u,buffer)?.items.some(q=>q.readForm)?[['read','Блоки «Читаемого текста»']]:[])
  ],o.copy15==='read'?'read':o.copy15?'copy':'all'):'')+
  '<div class="movePad15">'+arrow('left','влево','←')+axis('X')+arrow('right','вправо','→')+arrow('up','вверх','↑')+axis('Y')+arrow('down','вниз','↓')+'</div>'+
  (o.scope15?'<p>Потяни выделение на листе. С Shift можно двигать строго по одной оси.</p><p>Кнопки сдвигают на 1 мм, с Shift на 10 мм. Отрицательный X двигает влево.</p><small>Номера страниц, графика и закреплённые элементы останутся на месте.</small>':'');
 root.insertBefore(area,root.querySelector('.styles14')||root.firstChild);
 for(const b of area.querySelectorAll('[data-move15]'))b.onclick=()=>{
  if(b.dataset.move15!==active)selectMove15(b.dataset.move15,o)
 };
 const copy=$('#moveCopy15');
 if(copy)copy.onchange=()=>selectMove15(active,o,copy.value==='read'?'read':copy.value==='copy');
 function change(next,remember=true){
  if(selection!==o||current()!==u||lockedObject(o)||!next.every(Number.isFinite))return;
  const base=moveSnapshot15(u,o);
  if(next.every((n,i)=>Math.abs(n-base.value[i])<1e-7))return;
  if(remember)record();
  setMove15(o,base,next);
  if(o.para11)refreshParagraph11(o);else refreshMove15(o);
  requestPaint();return true
 }
 function shift(i,d){
  const next=moveValue15(u,o).slice();next[i]+=d;change(next)
 }
 for(const b of area.querySelectorAll('[data-nudge15]'))b.onclick=e=>{
  const dir=b.dataset.nudge15;
  shift(+['up','down'].includes(dir),(e.shiftKey?10:e.altKey?0.1:1)*(['left','up'].includes(dir)?-1:1))
 };
 $('#moveReset15').onclick=()=>change([0,0]);
 for(const [i,el] of [$('#moveX15'),$('#moveY15')].entries()){
  let started=false;
  el.onfocus=()=>{started=false;el.select()};
  el.oninput=()=>{
   const raw=el.value.trim().replace(/^−/,'-').replace(',','.');
   if(!/^[+-]?(?:\d{1,5}(?:\.\d{0,3})?|\.\d{1,3})$/.test(raw)||Math.abs(+raw)>10000)return;
   const next=moveValue15(u,o).slice();next[i]=+raw;
   if(change(next,!started))started=true
  };
  el.onblur=()=>{
   started=false;
   el.value=String(+moveValue15(u,o)[i].toFixed(2)).replace('.',',')
  };
  el.onchange=()=>{started=false};
  el.onkeydown=e=>{
   if(e.key==='Enter'){el.blur();return}
   if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;
   e.preventDefault();
   shift(i,(e.key==='ArrowUp'?1:-1)*(e.shiftKey?10:.1));
   el.value=String(+moveValue15(u,o)[i].toFixed(2)).replace('.',',');el.select()
  }
 }
 syncMove15(o)
}
click('#moveAll15',()=>selectMove15(focusSide===0?'left':focusSide===1?'right':'both'));
