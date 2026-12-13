const layerChoices16=[
 [-2,'На задний план','['],[-1,'На слой назад','⌘['],
 [1,'На слой вперёд','⌘]'],[2,'На передний план',']']
];
function layerAllowed16(o){
 return !!(o&&!o.hide&&!o.scope15&&(o.rows12||o.art11||o.liveId||o.lockId||o.asset||o.kind==='text'))
}
function layerButtons16(o){
 if(!layerAllowed16(o))return;
 const bar=document.createElement('div');
 bar.id='layerOrder16';bar.setAttribute('role','group');bar.setAttribute('aria-label','Порядок слоёв');
 for(const [by,name,key] of layerChoices16){
  const b=document.createElement('button');
  b.type='button';b.title=name+' · '+key;b.setAttribute('aria-label',name);
  b.setAttribute('aria-keyshortcuts',(Math.abs(by)===1?'Meta+':'')+(by<0?'[':']'));
  b.dataset.layerStep=by;
  b.innerHTML=by===-2?'<kbd>[</kbd> На задний':by===2?'На передний <kbd>]</kbd>':
   '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="'+
   (by<0?'M3 6l5 5 5-5':'M3 10l5-5 5 5')+'" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  b.onclick=()=>changeLayer16(by);
  bar.appendChild(b)
 }
 objPanel.insertBefore(bar,$('#properties'))
}
function changeLayer16(by){
 const u=current(),o=selection;
 if(!buffer||!objectMode||!layerAllowed16(o)||lockedObject(o)||grab||modal.open||view!=='edit')return;
 const group=o.rows12||[o],before=snapshot();
 const ids=group.map(a=>{
  if(a.art11)return 'shape@'+a.art11;
  if(a.para11)return pinKey(a.liveId);
  if(a.liveId&&a.erase!=='none')return a.liveId;
  // An added photo or copied image needs its own key. Do not turn a
  // source photo into a manual correction just to change its z-order.
  if(editableLayers){u.objects=editableLayers;editableLayers=null}
  const field=a.liveId?'layerId16':'lockId';
  return a[field]??='manual@'+Date.now()+'-'+objects().indexOf(a)
 }).filter(Boolean);
 if(!ids.length)return;
 const move={ids,by},scene=liveScene(u,buffer);
 if(!scene||!scene.items.some(q=>!q.background)){
  notify('Эта страница сведена в одно изображение');return
 }
 const items=scene.items;
 if(!o.art11&&shiftedLayers16(items,move)===items){
  const exists=items.some(q=>ids.includes(layerToken16(q))||ids.includes(pinKey(layerToken16(q))));
  notify(!exists?'Выбери элемент на листе':by>0?'Уже на переднем плане':'Уже на заднем плане');return
 }
 record(before);
 (u.layerMoves16??=[]).push(move);
 requestPaint();markBox(o);
 notify(layerChoices16.find(a=>a[0]===by)[1]+'  ·  Отменить ⌘Z')
}
function layerShortcut16(e){
 if(!objectMode||!layerAllowed16(selection)||e.altKey||e.isComposing||e.target.isContentEditable||view!=='edit'||grab)return false;
 const mod=e.metaKey||e.ctrlKey;
 // Physical bracket keys on Russian keyboards produce Х/Ъ. Some
 // keyboards expose only the localized character or the shifted brace.
 const dir=e.code==='BracketLeft'||['[','{','х','Х'].includes(e.key)?-1:
  e.code==='BracketRight'||[']','}','ъ','Ъ'].includes(e.key)?1:
  !mod&&['e','E','е','Е'].includes(e.key)?-1:0;
 if(!dir)return false;
 e.preventDefault();
 const step=mod&&!e.shiftKey;
 if(lockedObject(selection))notify('Сначала сними защиту элемента');
 else if(step||!e.repeat)changeLayer16(dir*(step?1:2));
 return true
}
