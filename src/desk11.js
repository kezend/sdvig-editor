// A second view of the live document. Only pinned board coordinates are
// retained in the project. Neither the export geometry nor page order moves.
let desk11Active=null;
function openDesk11(){
 if(!units.length||opening)return;
 if(desk11Active?.alive()){desk11Active.focus();return}
 closeDesk11();
 let pop=null;
 try{
  pop=window.open('about:blank','_blank','popup=yes,width=1320,height=880,resizable=yes,scrollbars=no');
  if(pop&&pop!==window&&!pop.closed){
   const doc=pop.document;doc.title='Холст · Сдвиг';doc.documentElement.lang='ru';
   // Copy just the two UI fonts and scoped board styles, never the entire
   // editor, PDF workers, embedded manuscript or third-party scripts.
   const st=doc.createElement('style'),pieces=[];
   for(const s of document.querySelectorAll('style')){
    const text=s.textContent;
    const start=text.indexOf('/* sd11desk-start */'),stop=text.indexOf('/* sd11desk-end */');
    if(start>=0&&stop>start)pieces.push(text.slice(start,stop));
    pieces.push(...(text.match(/@font-face\s*\{\s*font-family:\s*Onest\s*;[^}]*\}/g)||[]))
   }
   st.textContent=pieces.join('\n');doc.head.append(st)
  }else pop=null
 }catch{
  if(pop&&pop!==window)try{pop.close()}catch{}
  pop=null
 }
 desk11Active=desk11Mount(pop||window,!!pop)
}
function refreshDesk11(){desk11Active?.queue()}
function closeDesk11(){desk11Active?.close()}
function desk11Mount(win,popped){
 const d=win.document,oldFocus=document.activeElement;
 const root=d.createElement('div');root.className='sd11desk';root.tabIndex=-1;
 root.setAttribute('role',popped?'application':'dialog');root.setAttribute('aria-label','Бесконечный холст');
 if(!popped)root.setAttribute('aria-modal','true');
 const button=(id,text,title,cls='')=>'<button type="button" data-dk="'+id+'" title="'+title+'" aria-label="'+title+'" class="'+cls+'">'+text+'</button>';
 root.innerHTML='<div class="sd11view" data-dk="view" role="listbox" aria-label="Макеты книги"></div>'+
 '<div class="sd11bar sd11head"><div class="sd11brand">'+icon('layers',22)+'<span>Холст</span><output data-dk="count"></output></div>'+
 button('grid',icon('grid',16)+'<span class="sd11word">По сетке</span>','Сбросить позиции на холсте и расставить по сетке')+
 button('all',icon('expand',16)+'<span class="sd11word">Показать всё</span>','Вписать все макеты · 1')+
 '<span class="sd11divider"></span>'+button('out',icon('minus'),'Отдалить','sd11icon')+
 button('zoom','100%','Масштаб 100% · 0')+button('in',icon('plus'),'Приблизить','sd11icon')+
 '<span class="sd11divider"></span>'+button('help','?','Управление холстом','sd11icon')+
 button('close',icon('close'),'Закрыть холст · Esc','sd11icon')+'</div>'+
 '<div data-dk="info" role="status" class="sd11info"></div>'+
 '<div class="sd11bar sd11foot"><div class="sd11pager">'+button('prev',icon('left'),'Предыдущий макет','sd11icon')+
 button('current','','Вписать выбранный макет · 2')+button('next',icon('right'),'Следующий макет','sd11icon')+'</div>'+
 '<span class="sd11divider"></span><select data-dk="preset" aria-label="Пресет выбранного макета"></select>'+
 '<label class="sd11power" data-dk="control"><span>Смелость</span><input type="range" min="0" max="200" step="0.1" data-dk="power" aria-label="Смелость выбранного макета"><output data-dk="amount"></output></label>'+
 '<span data-dk="warning" hidden></span>'+button('edit',icon('edit',16)+'В редактор','Открыть выбранный макет в редакторе · Enter','sd11primary')+'</div>';
 d.body.append(root);
 const find=key=>root.querySelector('[data-dk="'+key+'"]'),viewEl=find('view'),preset=find('preset'),power=find('power');
 const option=(value,text)=>{const opt=d.createElement('option');opt.value=String(value);opt.textContent=text;preset.append(opt)};
 option(-1,'Свои настройки');preset.firstElementChild.disabled=true;
 const choices=editionOrder();
 for(const k of choices)option(k,COLLECTION[k][0]);
 const listeners=[];
 function on(target,event,fn,options){target.addEventListener(event,fn,options);listeners.push(()=>target.removeEventListener(event,fn,options))}
 let disposed=false,baseBook=null,selected=index,ownerIndex=index,frame=0,syncTimer=0,infoTimer=0,paintTimer=0,inFlight=false;
 let list=[],zoom=1,panX=0,panY=0,grab=null,space=false,sliding=null;
 const nodes=new Map(),touches=new Map();
 let pinch=null;
 const alive=()=>{try{return !disposed&&!win.closed&&win.document===d&&root.isConnected}catch{return false}};
 const size=()=>({w:root.clientWidth||win.innerWidth||1200,h:root.clientHeight||win.innerHeight||780});
 function focus(){try{win.focus?.();root.focus?.({preventScroll:true})}catch{}}
 function close(closePopup=true){
  if(disposed)return;
  disposed=true;
  clearTimeout(syncTimer);clearTimeout(infoTimer);clearTimeout(paintTimer);win.cancelAnimationFrame?.(frame);
  for(const undo of listeners)try{undo()}catch{}
  nodes.clear();list=[];root.remove();desk11Active=null;
  if(popped&&closePopup)try{win.close()}catch{}
  if(!popped)oldFocus?.focus?.({preventScroll:true})
 }
 function info(str,ms=3400){
  clearTimeout(infoTimer);find('info').textContent=str;
  infoTimer=setTimeout(()=>{if(alive())find('info').textContent=''},ms)
 }
 function help(){
  info('Перетаскивай макеты свободно. Порядок в книге сохранится. Пробел с перетаскиванием двигает холст. ⌘ / Ctrl с прокруткой меняет масштаб. Двойной клик открывает редактор.',7200)
 }
 const selectedItem=()=>list[selected];
 const colCount=n=>Math.ceil(Math.sqrt(n*(n>10?1.22:1)));
 function buildList(){
  const cols=colCount(units.length);
  // Constant row height, variable trim ratios. Reserve headroom for
  // unscaled page numbers even when the camera is far away.
  let leaf=1;
  return units.map((u,i)=>{
   const dim=dimensions(u),ratio=clamp(dim.w/dim.h,.09,12),w=Math.min(550,370*ratio),h=w/ratio;
   const pos=u.work11?.desk,valid=pos&&[pos.x,pos.y].every(v=>Number.isFinite(v)&&Math.abs(v)<=1e7);
   const x=valid?pos.x:i%cols*628+(550-w)*.5,y=valid?pos.y:Math.floor(i/cols)*502+(370-h)*.5;
   const label=num(leaf)+(u.prev?'–'+num(leaf+1):'');leaf+=u.prev?2:1;
   return {i,u,x,y,w,h,label,key:originKey(u)}
  })
 }
 function disableReason(u){
  if(modal.open||opening)return 'Заверши действие в основном окне';
  if(isUnitLocked(u))return 'Вёрстка защищена';
  if(selected===index&&view==='edit'&&(objectMode||focusSide!=null))return 'Открыта локальная правка';
  if(u.special||u.prev?.some(c=>c.special))return 'Служебный лист';
  if(spreadParts(u)?.some(c=>sideVisible(u,c)))return 'Разные настройки полос';
  return ''
 }
 function controls(){
  const item=selectedItem();if(!item)return;
  const {u,label}=item;
  find('prev').disabled=!selected;find('next').disabled=selected>=list.length-1;
  find('current').textContent=label;
  find('count').textContent=(selected+1)+' / '+list.length;
  const reason=disableReason(u);
  find('warning').hidden=!reason;find('warning').textContent=reason;
  preset.hidden=!!reason;
  preset.value=choices.includes(u.s.edition)?String(u.s.edition):'-1';
  preset.firstElementChild.textContent=choices.includes(u.s.edition)?'Свои настройки':seriesLabel(u.s);
  find('control').hidden=!!reason||!eff({...u.s,power:100})||!!u.s.baseMuted;
  if(!sliding){power.value=String(u.s.power);find('amount').textContent=u.s.power+'%'}
  find('edit').disabled=modal.open||opening
 }
 function change(kind,value){
  const e=selectedItem();
  if(!e||units[selected]!==e.u||disableReason(e.u)){sync();return}
  const u=e.u;
  if(kind==='edition'&&(!choices.includes(value)||u.s.edition===value)||kind==='power'&&(!Number.isFinite(value)||u.s.power===value))return;
  record();
  if(kind==='edition'){
   clearPresetVariation(u);Object.assign(u.s,recipe(value,u.s),{power:u.s.power||100})
  }else u.s.power=clamp(value,0,200);
  // A single commit on release is one normal undo step in the owning app.
  if(typeof verifyStatus11==='function')verifyStatus11(u);
  if(selected===index&&view==='edit'&&buffer&&!objectMode&&focusSide==null){
   renderControls();sideUI();mixStrip();requestPaint()
  }else if(view==='edit')renderList();
  else gallery();
  sync()
 }
 function zoomAt(z,x,y){
  const {w,h}=size();x=x??w/2;y=y??h/2;
  const next=clamp(z,.005,9);
  panX=x-(x-panX)*next/zoom;panY=y-(y-panY)*next/zoom;zoom=next;drawSoon()
 }
 function fitItems(items){
  if(!items.length)return;
  const {w,h}=size(),T=100,B=Math.max(86,(root.querySelector('.sd11foot').offsetHeight||0)+35);
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
  for(const q of items){l=Math.min(l,q.x);t=Math.min(t,q.y);r=Math.max(r,q.x+q.w);b=Math.max(b,q.y+q.h)}
  zoom=clamp(Math.min((w-74)/(r-l),(h-T-B)/(b-t)),.005,3);
  panX=(w-(l+r)*zoom)*.5;panY=(h+T-B-(t+b)*zoom)*.5;drawSoon()
 }
 function select(i,center=false){
  selected=clamp(i,0,list.length-1);sliding=null;controls();
  const q=selectedItem(),{w,h}=size();
  if(center&&q){
   panX=w/2-(q.x+q.w/2)*zoom;panY=h/2-(q.y+q.h/2)*zoom
  }
  drawSoon()
 }
 function edit(){
  if(opening||modal.open||!units[selected])return info('Заверши действие в основном окне');
  if(!popped)close();
  goto11(selected);
  if(popped)window.focus?.()
 }
 function drawSoon(){
  if(!frame&&alive())frame=win.requestAnimationFrame(()=>{frame=0;draw()})
 }
 function sync(){
  clearTimeout(syncTimer);syncTimer=0;
  if(!alive()){close(false);return}
  if(!units.length){close();return}
  if(opening||grab||pinch){queue();return}
  const reset=baseBook!==docs;
  const prev=list,oldIndex=selected;
  list=buildList();
  const changed=reset||list.length!==prev.length||list.some((e,i)=>e.key!==prev[i].key||e.w!==prev[i].w||e.h!==prev[i].h);
  const jumped=ownerIndex!==index;
  if(jumped||changed){selected=index;sliding=null}
  else selected=clamp(selected,0,list.length-1);
  ownerIndex=index;baseBook=docs;
  if(changed){
   for(const node of nodes.values())node.el.remove();
   nodes.clear();fitItems(list);
   // For a long book, open at readable card size near the active spread.
   // The all-pages fit is always one click or key 1 away.
   if(zoom<.24){
    const {w,h}=size();
    zoom=clamp(Math.min(w/1860,(h-145)/1060),.265,.72);
    const q=selectedItem(),boxW=w/zoom,boxH=Math.max(250,h-172)/zoom;
    const cx=clamp(q.x+q.w/2,boxW*.5-34,Math.max(boxW*.5-34,Math.max(...list.map(b=>b.x+b.w))-boxW*.5+34));
    const cy=clamp(q.y+q.h/2,boxH*.5-40,Math.max(boxH*.5-40,Math.max(...list.map(b=>b.y+b.h))-boxH*.5+40));
    panX=w/2-cx*zoom;panY=h/2-cy*zoom;
    if(q.x*zoom+panX<0||q.y*zoom+panY<64)select(selected,true)
   }
  }
  else if(jumped&&oldIndex!==selected)select(selected,true);
  for(const [i,node] of nodes){
   const e=list[i],key=miniKey(e.u,i);
   if(node.key!==key){node.key=key;node.edge=0;node.failed=false}
  }
  controls();drawSoon()
 }
 function queue(){
  if(!alive()){close(false);return}
  if(!syncTimer)syncTimer=setTimeout(sync,85)
 }
 function tile(q){
  const el=d.createElement('div'),img=d.createElement('img'),label=d.createElement('span'),meta=d.createElement('small'),msg=d.createElement('span');
  el.className='sd11tile';el.dataset.tile=String(q.i);el.setAttribute('role','option');el.setAttribute('aria-label','Макет '+q.label);
  img.alt='';img.draggable=false;img.decoding='async';label.className='sd11label';label.textContent=q.label;label.append(meta);
  const dot=d.createElement('i');dot.className='sd11dot';label.prepend(dot);
  msg.className='sd11msg';msg.textContent='…';el.append(img,label,msg);viewEl.append(el);
  const node={el,img,dot,label,meta,msg,edge:0,key:miniKey(q.u,q.i)};
  nodes.set(q.i,node);return node
 }
 function draw(){
  if(!alive())return;
  const {w,h}=size();
  let grid=36*zoom;while(grid<13)grid*=2;while(grid>32)grid/=2;
  viewEl.style.backgroundSize=grid+'px '+grid+'px';
  viewEl.style.backgroundPosition=(panX-grid/2)%grid+'px '+(panY-grid/2)%grid+'px';
  find('zoom').textContent=(zoom<.1?(zoom*100).toFixed(1):Math.round(zoom*100))+'%';
  for(const q of list){
   const x=panX+q.x*zoom,y=panY+q.y*zoom,W=q.w*zoom,H=q.h*zoom;
   let node=nodes.get(q.i);
   if(x+W< -70||x>w+70||y+H< -70||y>h+70){
    if(node){node.el.remove();nodes.delete(q.i)}
    continue
   }
   if(!node)node=tile(q);
   const active=q.i===selected;
   node.el.style.cssText='transform:translate('+x+'px,'+y+'px);width:'+W+'px;height:'+H+'px';
   node.el.setAttribute('aria-selected',String(active));
   node.label.hidden=!active&&zoom<.18;
   if(!node.label.hidden){
    const status=q.u.work11?.status||0;
    node.dot.style.background=typeof colors11==='undefined'?'#b8b8c2':colors11[status];
    node.dot.title=typeof labels11==='undefined'?'':labels11[status]
   }
   node.meta.hidden=W<130;
   if(!node.meta.hidden){
    const n=typeof unresolved11==='function'?unresolved11(q.u):0;
    const note=(q.u.work11?.section?.title||seriesLabel(q.u.s))+(levelName(q.u)?' · '+levelName(q.u):'')+(n?' · ✎ '+n:'');
    if(note!==node.meta.textContent)node.meta.textContent=note
   }
   node.msg.hidden=W<100||!!node.edge||!!node.img.getAttribute('src');
   const size=Math.max(W,H)*clamp(win.devicePixelRatio||1,1,2);
   node.want=clamp(Math.ceil(size/128)*128,192,1920);
   node.priority=active?-1:(x+W/2-w/2)**2+(y+H/2-h/2)**2
  }
  clearTimeout(paintTimer);
  if(!grab&&!pinch)paintTimer=setTimeout(pump,42)
 }
 async function pump(){
  if(!alive()||inFlight||grab||pinch||opening)return;
  let node;
  for(const n of nodes.values())if(!n.failed&&n.want>n.edge&&(!node||n.priority<node.priority))node=n;
  if(!node)return;
  inFlight=true;
  const i=+node.el.dataset.tile,key=node.key,edge=node.want,book=docs;
  const valid=()=>alive()&&nodes.get(i)===node&&key===node.key&&book===docs;
  try{
   const url=await preview11(i,edge);
   if(valid()&&url&&units[i]&&key===miniKey(units[i],i)){
    node.img.src=url;node.edge=edge;node.msg.hidden=true
   }else if(valid())queue()
  }catch{
   if(valid()){node.failed=true;node.msg.hidden=false;node.msg.textContent='Повторить';node.msg.onclick=()=>{node.failed=false;node.msg.textContent='…';drawSoon()}}
  }finally{
   inFlight=false;
   if(alive()&&!grab&&!pinch){clearTimeout(paintTimer);paintTimer=setTimeout(pump,12)}
  }
 }
 function bind(name,fn){find(name).onclick=fn}
 bind('in',()=>zoomAt(zoom*1.25));bind('out',()=>zoomAt(zoom/1.25));
 bind('zoom',()=>zoomAt(1));bind('all',()=>fitItems(list));bind('current',()=>fitItems([selectedItem()]));
 bind('prev',()=>select(selected-1,true));bind('next',()=>select(selected+1,true));
 bind('close',()=>close());bind('help',help);bind('edit',edit);
 bind('grid',()=>{
  if(opening||modal.open)return info('Заверши действие в основном окне');
  if(units.some(u=>u.work11?.desk)){
   record();
   for(const u of units)if(u.work11?.desk)delete u.work11.desk;
   sync();info('Макеты расставлены по порядку. Отменить можно через ⌘Z')
  }
  fitItems(list)
 });
 preset.onchange=()=>change('edition',+preset.value);
 power.oninput=()=>{sliding=selectedItem()?.u;find('amount').textContent=power.value+'%'};
 power.onchange=()=>{
  const allowed=!sliding||sliding===selectedItem()?.u;
  sliding=null;
  if(allowed)change('power',+power.value);else sync()
 };
 on(viewEl,'wheel',e=>{
  e.preventDefault();if(grab||pinch)return;
  const k=e.deltaMode===1?17:e.deltaMode===2?size().h:1;
  if(e.ctrlKey||e.metaKey||e.altKey)zoomAt(zoom*Math.exp(-clamp(e.deltaY*k,-130,130)*.009),e.clientX,e.clientY);
  else{panX-=(e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX)*k;if(!e.shiftKey||e.deltaX)panY-=e.deltaY*k;drawSoon()}
 },{passive:false});
 function duo(){
  const [a,b]=[...touches.values()];
  return {d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2}
 }
 function revert(){
  if(grab?.q){grab.q.x=grab.ox;grab.q.y=grab.oy}
  grab=null;viewEl.classList.remove('panning');drawSoon()
 }
 on(viewEl,'pointerdown',e=>{
  if(e.button>1||e.target.closest('.sd11msg'))return;
  const x=e.clientX,y=e.clientY;
  if(e.pointerType==='touch')touches.set(e.pointerId,{x,y});
  if(touches.size>=2){
   viewEl.setPointerCapture?.(e.pointerId);
   revert();pinch=duo();return
  }
  if(grab||pinch)return;
  const tile=e.target.closest('[data-tile]');
  const q=tile&&!space&&!e.button?list[+tile.dataset.tile]:null;
  if(q)select(q.i);
  // Capture on the card itself to preserve dblclick dispatch in Chromium.
  (tile||viewEl).setPointerCapture?.(e.pointerId);root.focus?.({preventScroll:true});
  grab={id:e.pointerId,x,y,q,ox:q?q.x:panX,oy:q?q.y:panY,moved:false};
  if(!q)viewEl.classList.add('panning')
 });
 on(viewEl,'pointermove',e=>{
  if(touches.has(e.pointerId))touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&touches.size>1){
   const t=duo();
   zoomAt(zoom*t.d/pinch.d,pinch.x,pinch.y);panX+=t.x-pinch.x;panY+=t.y-pinch.y;pinch=t;return
  }
  if(!grab||e.pointerId!==grab.id)return;
  const dx=e.clientX-grab.x,dy=e.clientY-grab.y;
  if(!grab.moved&&Math.hypot(dx,dy)<4)return;
  grab.moved=true;
  if(grab.q){
   grab.q.x=clamp(grab.ox+dx/zoom,-1e7,1e7);grab.q.y=clamp(grab.oy+dy/zoom,-1e7,1e7)
  }else{panX=grab.ox+dx;panY=grab.oy+dy}
  drawSoon()
 });
 function end(e){
  touches.delete(e.pointerId);
  if(pinch){
   if(touches.size>=2)pinch=duo();
   else{pinch=null;drawSoon()}
  }
  if(!grab||e.pointerId!==grab.id)return;
  const q=grab.q;
  if(e.type!=='pointerup'||q&&(opening||modal.open||units[q.i]!==q.u)){revert();return}
  if(grab.moved&&q){
   record();
   (q.u.work11??={}).desk={x:q.x,y:q.y};
   const node=nodes.get(q.i);if(node)node.key=miniKey(q.u,q.i)
  }
  grab=null;viewEl.classList.remove('panning');drawSoon()
 }
 on(viewEl,'pointerup',end);on(viewEl,'pointercancel',end);on(viewEl,'lostpointercapture',end);
 on(viewEl,'dblclick',e=>{
  if(space)return;
  const hit=e.target.closest('[data-tile]');
  if(hit){select(+hit.dataset.tile);edit()}
 });
 on(win,'blur',()=>{
  touches.clear();pinch=null;space=false;viewEl.classList.remove('panready');if(grab)revert()
 });
 on(win,'keydown',e=>{
  if(!popped&&e.key==='Tab'){
   const chain=[...root.querySelectorAll('button,input,select')].filter(n=>!n.disabled&&!n.closest('[hidden]'));
   const at=chain.indexOf(d.activeElement);
   if(at<0||at===(e.shiftKey?0:chain.length-1)){
    e.preventDefault();chain[e.shiftKey?chain.length-1:0]?.focus?.()
   }
  }
  if(!popped)e.stopPropagation();
  if(e.key==='Escape'){e.preventDefault();if(grab)revert();else close();return}
  if((e.metaKey||e.ctrlKey)&&!modal.open&&!opening){
   if(e.code==='KeyS'){e.preventDefault();saveProject();return}
   if(e.code==='KeyZ'){
    e.preventDefault();
    historyGo(e.shiftKey?historyNext:historyBack,e.shiftKey?historyBack:historyNext);queue();return
   }
  }
  if(e.target?.matches?.('input,select')||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.target?.matches?.('button')&&['Enter',' '].includes(e.key))return;
  switch(e.key){
   case ' ':space=true;viewEl.classList.add('panready');break;
   case '1':fitItems(list);break;
   case '2':fitItems([selectedItem()]);break;
   case '0':zoomAt(1);break;
   case '=':case '+':zoomAt(zoom*1.25);break;
   case '-':zoomAt(zoom/1.25);break;
   case 'ArrowRight':select(selected+1,true);break;
   case 'ArrowLeft':select(selected-1,true);break;
   case 'Enter':edit();break;
   case '?':help();break;
   default:return
  }
  e.preventDefault()
 },true);
 on(win,'keyup',e=>{if(e.code==='Space'||e.key===' '){space=false;viewEl.classList.remove('panready')}},true);
 on(win,'resize',drawSoon);
 on(win,'pagehide',()=>close(false));
 if(popped)on(window,'pagehide',()=>close());
 on(win,'focus',queue);
 sync();focus();
 return {alive,queue,close,focus}
}
