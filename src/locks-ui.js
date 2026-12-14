// Local controls and the overview use the same two undoable operations.
function lockGlyph(locked){
 return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="10" width="15" height="11" rx="2.5"/><path d="'+(locked?'M7.5 10V7a4.5 4.5 0 019 0v3':'M7.5 10V7a4.5 4.5 0 019 0')+'M12 14v3"/></svg>'
}
function lockLabel(u){
 return isUnitLocked(u)?'Снять защиту':u.spread?'Защитить разворот':'Защитить страницу'
}
function setSheetLocks(list,on){
 const work=list.filter(u=>isUnitLocked(u)!==on&&!u.special);
 if(!work.length)return;
 if(work.length>1&&typeof versionCheckpoint==='function')versionCheckpoint('Защита вёрстки');
 record();
 if(objectMode)activateObjects(false);
 for(const u of work){
  if(on){
   if(typeof pubFreeze==='function')u.lockBook=pubFreeze(u);
   u.locked=true
  }else for(const a of [u,...(u.prev||[]),...(u.halves||[])]){delete a.locked;delete a.lockBook}
 }
 selMode='';$('#mask').hidden=$('#hint').hidden=true;
 if(modal.open)modal.close();
 refresh();
 notify(on?'Защита включена. Рандом и массовые правки пропустят выбранные листы.':'Защита листа снята. Закреплённые элементы сохранены.')
}
function blockLockedLayout(op,i){
 const scope=op==='join'?units.slice(i,i+2):op==='split'||op==='tag'?[units[i]]:op==='wide'?
  units.filter(u=>!u.special&&!u.right&&!u.part.cut&&u.part.w/u.part.h>1.13):units;
 const locked=scope.find(a=>isUnitLocked(a)||a.pins?.length);
 if(!locked)return false;
 const hint='Сначала сними защиту листа и элементов · '+leafLabel(units.indexOf(locked));
 if($('#pairAlert')){$('#pairAlert').hidden=false;$('#pairAlert').textContent=hint}
 notify(hint);return true
}
function syncLocks(){
 const u=current(),row=$('#bookPresets');if(!u||!row)return;
 let b=$('#lockPage');
 if(!b){
  b=document.createElement('button');b.id='lockPage';b.type='button';b.className='icon';
  row.insertBefore(b,$('#earlier'));
  b.onclick=()=>setSheetLocks([current()],!isUnitLocked(current()))
 }
 const active=isUnitLocked(u);
 b.hidden=!!u.special;b.title=lockLabel(u)+' · '+leafLabel(index);b.setAttribute('aria-label',b.title);
 b.innerHTML=lockGlyph(active);b.setAttribute('aria-pressed',String(active));
 // Keep book-level tools, navigation, preview and export available.
 for(const el of $$('#bookPresets > :not(#lockPage),#master12,#presets > :not(#bookPresets),#settings > :not(#commit,#headShortcut,#inkShortcuts),#redToBlack,#pageBg,#uniformBody,#uniformLeading17,#paper,#elements,#region,#inherit')){
  el.classList.toggle('lockMuted',active);el.inert=active
 }
 for(const id of ['random','reset','power','shuffleLayout','edgeFit20','uniformBody','uniformPt13','uniformLeading17','uniformPct17','earlier','later','elements'])if($('#'+id))$('#'+id).disabled=active
}
function describeLayer(item,all,u){
 if(item.n!=null){
  const {entry,block}=all[item.n];
  return {uid:partKey(entry.leaf.part)+'@text.'+block.rows[0]+'.0',rows:block.rows}
 }
 const obj=u.objects?.[item.obj];
 return {uid:item.uid||obj?.liveId||obj?.lockId,obj}
}
function togglePin(u,{uid,rows,obj},after){
 if(isUnitLocked(u)||!buffer||u!==current())return;
 uid=uid||obj?.liveId||obj?.lockId;
 const before=snapshot(),pinned=pinForUid(u,uid);
 if(pinned){
  u.pins=u.pins.filter(p=>p!==pinned);if(!u.pins.length)delete u.pins
 }else{
  const fresh=obj&&!uid;
  if(fresh){
   if(!objects().includes(obj))return;
   keepObject(obj);uid=obj.lockId='manual@'+Date.now()+'-'+u.objects.indexOf(obj)
  }
  const scene=liveScene(u,buffer);
  if(!rows&&uid?.includes('@text.')){
   const key=pinIdentity(u,scene?.stock.find(q=>q.uid===uid)||{uid});
   for(const entry of textLeaves(u,buffer)){
    const b=entry.blocks.find(b=>key===partKey(entry.leaf.part)+'@text.'+b.rows[0]+'.');
    if(b){rows=b.rows;break}
   }
  }
  const pin=createPin(u,scene,uid,rows);
  if(!pin){
   if(fresh)delete obj.lockId;
   const hint='Слой не виден. Включи «Все элементы PDF» и проверь, что слой не скрыт.';
   if($('#layerAction'))$('#layerAction').textContent=hint;
   notify(hint);return
  }
  (u.pins??=[]).push(pin)
 }
 record(before);
 if(objectMode)activateObjects(false);
 syncLocks();requestPaint();
 notify(pinned?'Элемент снова следует настройкам макета.':'Элемент закреплён. Снять защиту можно в «Слоях».');
 after?.()
}
function openLocks(){
 const u=current();
 if(!u||opening)return;
 const all=units.filter(a=>!a.special),picked=all.filter(hasPicked);
 const rows=[{name:(u.spread?'Разворот ':'Страница ')+leafLabel(index),list:u.special?[]:[u]},
  {name:'Выбор в галерее',list:picked},{name:'Вся книга',list:all}].filter(t=>t.list.length);
 const locked=all.filter(isUnitLocked),pins=u.pins||[];
 const actions=rows.map(({name,list},k)=>{
  const n=list.filter(isUnitLocked).length;
  return '<div class="lockLine"><span>'+name+'<small>Защищено · '+n+' из '+list.length+'</small></span>'+
   '<button class="soft" data-lock-scope="'+k+'"'+(n===list.length?' disabled':'')+'>Защитить</button>'+
   '<button class="soft" data-free-scope="'+k+'"'+(!n?' disabled':'')+'>Снять</button></div>'
 }).join('');
 const layers=view==='edit'&&buffer&&!u.special;
 showDialog('Защита вёрстки','<div id="lockTools"><p>Защищённый лист пропускают серии, рандом, пресеты и массовые правки. Нумерация и служебные элементы книги применяются отдельно.</p>'+
  actions+'<h3>Закреплённые элементы · '+leafLabel(index)+'</h3>'+
  '<p>В «Слоях» нажми замок у абзаца или фото. Положение и оформление сохранятся. После снятия защиты элемент примет текущие настройки макета.</p>'+
  (pins.length?'<div class="scroll lockedList">'+pins.map((pin,k)=>'<div class="lockLine"><span>'+escapeText(pin.label)+'</span><button class="soft" data-free-layer="'+k+'"'+(!layers||isUnitLocked(u)?' disabled':'')+'>Снять</button></div>').join('')+'</div>':'')+
  (layers?'<button id="lockLayers" class="accent">Открыть слои</button>':'<p>Для выбора слоя открой страницу в редакторе.</p>')+
  (locked.length?'<h3>Защищённые листы</h3><div class="scroll lockedList">'+locked.map((a,k)=>'<div class="lockLine"><span>'+(a.spread?'Разворот ':'Страница ')+leafLabel(units.indexOf(a))+'</span><button class="soft" data-free-page="'+k+'">Снять</button></div>').join('')+'</div>':'')+'</div>');
 for(const b of $$('[data-lock-scope]'))b.onclick=()=>setSheetLocks(rows[+b.dataset.lockScope].list,true);
 for(const b of $$('[data-free-scope]'))b.onclick=()=>setSheetLocks(rows[+b.dataset.freeScope].list,false);
 for(const b of $$('[data-free-page]'))b.onclick=()=>setSheetLocks([locked[+b.dataset.freePage]],false);
 for(const b of $$('[data-free-layer]'))b.onclick=()=>togglePin(u,{uid:pins[+b.dataset.freeLayer].key},openLocks);
 if(layers)click('#lockLayers',()=>openLayerList())
}
