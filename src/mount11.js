// The pasteboard is a workspace tool. A parked object is an identity and
// a small label, never a saved crop of the rendered book or a raster layer.
const mountState11={open:false,stamp:null,owner:null,buffer:null,drop:null,ghost:null};
function mountEntries11(u=current()){
 return [u,...(u?.prev||[])].flatMap(page=>{
  const list=page?.work11?.mount;
  return Array.isArray(list)?list.filter(i=>i&&typeof i.id==='string').map(item=>({page,item})):[]
 })
}
function mountInset11(){
 return mountState11.open&&view==='edit'?Math.round(clamp(stage.clientWidth*.21,118,196)):0
}
function mountFrame11(){
 let panel=$('#mount11');
 if(panel)return panel;
 panel=document.createElement('aside');panel.id='mount11';panel.hidden=true;
 panel.setAttribute('aria-label','Монтажный стол');
 panel.innerHTML='<div class="row"><strong>За листом</strong><button type="button" class="icon sm" title="Свернуть стол" aria-label="Свернуть монтажный стол">'+icon('close',15)+'</button></div>'+
  '<div id="mountList11" class="scroll"></div><button type="button" class="soft" id="mountAll11">Вернуть всё</button><p>В печать не попадёт</p>';
 $('#workspace').append(panel);
 panel.querySelector('.icon').onclick=()=>toggleMount11(false);
 $('#mountAll11').onclick=()=>mountRestore11(mountEntries11());
 return panel
}
function mountActivate11(){
 activateObjects(true);
 // In the pasteboard the default pointer moves a whole paragraph. The
 // explicit «Строка» tool is still available for a single line.
 if(objectMode&&typeof inspectorState11!=='undefined')inspectorState11.inline=true
}
function toggleMount11(on){
 if(!units.length||view!=='edit')return;
 const m=mountState11;
 m.open=typeof on==='boolean'?on:!m.open;
 if(!m.open)mountStop11();
 if(m.open&&buffer&&!objectMode&&!isUnitLocked(current()))mountActivate11();
 m.stamp=null;refreshMount11();fit();
 if(m.open&&zoom>1)setZoom(1)
}
function mountPhoto11(el,page,item,photos){
 if(!buffer)return;
 const obj=page.objects?.find(o=>o.parked11===item.id);
 let src=obj?.asset&&assets[obj.asset];
 if(!src&&item.uid)src=photos().get(item.uid);
 if(!src)return;
 const w=src.naturalWidth||src.width,h=src.naturalHeight||src.height;
 if(w&&h){
  const k=Math.min(1,280/w,208/h),c=canvas(Math.max(1,w*k),Math.max(1,h*k));
  c.getContext('2d').drawImage(src,0,0,c.width,c.height);
  const img=document.createElement('img');img.alt='';img.draggable=false;img.src=c.toDataURL('image/png');el.replaceChildren(img)
 }
}
function mountPosition11(panel,width){
 stage.style.setProperty('--mount-width',width+'px');
 Object.assign(panel.style,{top:(stage.offsetTop+7)+'px',left:(stage.offsetLeft+4)+'px',width:(width-8)+'px',height:Math.max(0,stage.clientHeight-14)+'px'})
}
new ResizeObserver(()=>{
 const panel=$('#mount11'),width=mountInset11();
 if(width&&panel&&!panel.hidden)mountPosition11(panel,width)
}).observe(stage);
function refreshMount11(){
 const m=mountState11,button=$('#toolMount11'),u=current();
 if(!u)return;
 const list=mountEntries11(u);
 if(button){
  const title='Монтажный стол'+(list.length?' · '+list.length+' за листом':'');
  button.setAttribute('aria-pressed',String(m.open));button.classList.toggle('active',m.open);
  button.setAttribute('aria-label',title);button.title=title;
  if(list.length)button.dataset.parked=String(list.length);else delete button.dataset.parked
 }
 if(!m.open&&!$('#mount11'))return;
 const panel=mountFrame11(),width=mountInset11();
 panel.hidden=!width;
 stage.classList.toggle('withMount11',!!width);
 if(!width)return;
 mountPosition11(panel,width);
 const locked=isUnitLocked(u);
 const stamp=JSON.stringify([list.map(({item})=>item.id),locked]);
 if(stamp===m.stamp&&u===m.owner&&buffer===m.buffer)return;
 m.stamp=stamp;m.owner=u;m.buffer=buffer;
 const stack=$('#mountList11'),restore=$('#mountAll11');
 restore.hidden=list.length===0;restore.disabled=locked||!buffer;
 stack.innerHTML='';
 if(!list.length){
  stack.innerHTML='<div class="mountEmpty11">'+icon('layers',22)+'<p>Перетащи сюда текст или фото с листа</p></div>';return
 }
 let cache;
 const photos=()=>cache??=new Map((baseLiveScene(u,buffer)?.stock||[]).filter(q=>q.type==='image'&&q.uid).map(q=>[q.uid,q.bitmap]));
 for(const [i,entry] of list.entries()){
  const {page,item}=entry,photo=item.kind==='image';
  const card=document.createElement('div');card.className='mountCard11';
  const title=photo?'Фото':item.group?'Абзац':'Текст';
  card.innerHTML='<button class="mountMove11" type="button"><span></span></button>'+
   '<button class="mountBack11" type="button">'+icon('undo',13)+'Вернуть</button>';
  const move=card.firstChild,back=card.lastChild,caption=move.firstChild;
  const label=String(item.text||title).slice(0,220);
  caption.textContent=photo?title:label;
  const hint='Перетащи на лист или нажми, чтобы вернуть на место';
  move.title=hint;move.setAttribute('aria-label',title+' '+(i+1)+'. '+hint);back.title='Вернуть в макет';
  move.disabled=back.disabled=locked||!buffer;
  if(photo)mountPhoto11(caption,page,item,photos);
  move.onpointerdown=e=>mountPickup11(e,entry);
  move.onclick=e=>{if(!e.detail)mountRestore11([entry])};
  back.onclick=()=>mountRestore11([entry]);
  stack.append(card)
 }
}
function mountOffer11(o){
 const props=$('#props');
 if(!o||!props||o.hide||lockedObject(o)||$('#putOnMount11'))return;
 const b=document.createElement('button');b.type='button';b.id='putOnMount11';b.className='soft';
 b.innerHTML=icon('layers',16)+'На монтажный стол';
 b.title='Временно снять с листа и оставить в проекте';
 b.onclick=()=>{if(selection===o)mountPark11(o,snapshot(),objects().indexOf(o))};
 if($('#copyObj'))props.insertBefore(b,$('#copyObj').parentElement);else props.append(b)
}
function mountFloat11(e,kind,text){
 let chip=mountState11.ghost;
 if(!chip){
  chip=document.createElement('div');chip.id='mountGhost11';chip.setAttribute('aria-hidden','true');
  chip.innerHTML=icon(kind==='image'?'photo':'type',16)+'<span></span>';
  chip.lastChild.textContent=String(kind==='image'?'Фото':text||'Текст').slice(0,55);
  document.body.append(chip);mountState11.ghost=chip
 }
 chip.style.transform='translate3d('+(e.clientX+12)+'px,'+(e.clientY+10)+'px,0)'
}
function mountStop11(){
 mountState11.ghost?.remove();mountState11.ghost=null;mountState11.drop=null;
 $('#mount11')?.classList.remove('canDrop11');holder.classList.remove('canDrop11')
}
function mountInside11(e){
 const {x,y,width,height}=holder.getBoundingClientRect();
 const board=$('#mount11')?.getBoundingClientRect?.();
 if(board&&board.width&&e.clientX>=board.left&&e.clientX<board.right&&e.clientY>=board.top&&e.clientY<board.bottom)return false;
 return e.clientX>=x&&e.clientY>=y&&e.clientX<=x+width&&e.clientY<=y+height
}
function mountDrag11(e){
 if(!mountState11.open||!grab||grab.resize||!grab.orig||!selection)return false;
 if(mountInside11(e)){if(mountState11.drop)mountStop11();return false}
 mountState11.drop=grab;
 $('#mount11')?.classList.add('canDrop11');
 mountFloat11(e,grab.orig.kind,grab.orig.text);
 mark.hidden=true;return true
}
function mountRollback11(){
 const u=current(),old=JSON.parse(grab.before).units[index];
 if(!old)return;
 const restore=(a,b)=>{
  for(const key of ['objects','textEdits','textMoves15','comps','titles']){
   if(key in b)a[key]=b[key];else delete a[key]
  }
 };
 restore(u,old);
 for(const name of ['prev','halves'])u[name]?.forEach((a,j)=>{if(old[name]?.[j])restore(a,old[name][j])});
 editableLayers=null
}
function mountDrop11(){
 if(!grab||mountState11.drop!==grab)return false;
 const {orig,before}=grab,pos=objects().indexOf(selection);
 mountStop11();mountRollback11();grab=null;selection=null;
 mountPark11(orig,before,pos);
 return true
}
function mountSync11(){
 mountState11.stamp=null;mountStop11();selection=null;mark.hidden=true;
 if(objectMode)mountActivate11();
 refreshMount11();fit();requestPaint()
}
function mountPark11(o,before,pos){
 const u=current();
 if(!o||!buffer||o.hide||lockedObject(o))return;
 const old=u.objects?.[pos];
 // A duplicated object may share the source's live ID. Hide just the manual
 // instance in that case so the source remains visible in the book.
 const uid=o.erase==='none'?'':o.liveId||'';
 const group=!!(o.para11&&uid.includes('@text.'));
 if(uid&&mountEntries11(u).some(({item})=>item.uid&&(item.uid===uid||item.group&&pinKey(item.uid)===pinKey(uid))))return;
 record(before);
 const id='paste-'+Date.now().toString(36)+'-'+mountEntries11(u).length;
 const para=group?targets.filter(t=>pinKey(t.liveId)===pinKey(uid)).sort((a,b)=>a.rowNo-b.rowNo).map(t=>t.text).join(' '):'';
 const item={id,uid,kind:o.kind,group,text:String(para||o.text||'').slice(0,220),side:o.liveSide,block:o.liveBlock};
 if(typeof inspectorState11!=='undefined')inspectorState11.pending=null;
 const state=u.work11??={};(state.mount??=[]).push(item);
 if(group){
  for(const q of u.objects||[])if(!q.hide&&q.erase!=='none'&&pinKey(q.liveId)===pinKey(uid)){q.hide=true;q.parked11=id}
 }else if(old){
  old.hide=true;old.parked11=id
 }else if(!uid){
  // A free-form crop uses the existing reversible erasure tool. The
  // original remains in the PDF and is reinstated when returned.
  const source=clone(o);source.hide=true;source.parked11=id;
  item.temporary=true;(u.objects??=[]).push(source)
 }
 mountState11.open=true;mountSync11()
}
function mountPickup11(e,entry){
 if(e.button!==0||!buffer||isUnitLocked(current()))return;
 e.preventDefault();
 const el=e.currentTarget,owner=current(),start=[e.clientX,e.clientY];
 el.setPointerCapture(e.pointerId);
 let moved=false;
 const stop=()=>{el.onpointermove=el.onpointerup=el.onpointercancel=el.onlostpointercapture=null;mountStop11()};
 el.onpointermove=p=>{
  if(p.pointerId!==e.pointerId)return;
  if(!moved&&Math.hypot(p.clientX-start[0],p.clientY-start[1])<4)return;
  moved=true;mountFloat11(p,entry.item.kind,entry.item.text);holder.classList.toggle('canDrop11',mountInside11(p))
 };
 el.onpointercancel=el.onlostpointercapture=stop;
 el.onpointerup=p=>{
  if(p.pointerId!==e.pointerId)return;
  stop();
  if(current()!==owner||!buffer)return;
  if(!moved)mountRestore11([entry]);
  else if(mountInside11(p))mountRestore11([entry],pointerPos(p))
 }
}
function mountRestore11(entries,point){
 const u=current();
 if(!buffer||!entries.length||isUnitLocked(u))return;
 const list=entries.filter(({item,page})=>page.work11?.mount?.includes(item));
 if(!list.length)return;
 record();
 let place=null;
 for(const {page,item} of list){
  page.work11.mount=page.work11.mount.filter(v=>v!==item);
  if(!page.work11.mount.length)delete page.work11.mount;
  const manual=(page.objects||[]).filter(o=>o.parked11===item.id);
  for(const o of manual){o.hide=false;delete o.parked11}
  if(!point&&item.temporary)page.objects=page.objects.filter(o=>!manual.includes(o));
  if(!point||page!==u)continue;
  const visible=spreadTargets();
  if(item.group){
   const rows=visible.filter(q=>pinKey(q.liveId)===pinKey(item.uid));
   if(rows.length&&typeof moveParagraph11==='function'){
    const x=Math.min(...rows.map(q=>q.x)),y=Math.min(...rows.map(q=>q.y));
    const w=Math.max(...rows.map(q=>q.x+q.w))-x,h=Math.max(...rows.map(q=>q.y+q.h))-y;
    const a=rows[0];
    const obj={x,y,w,h,para11:true,kind:'text',liveId:item.uid,liveSide:a.side??item.side,liveBlock:a.blockId??item.block};
    moveParagraph11(obj,clamp(point[0]-w/2,0,Math.max(0,1-w))-x,clamp(point[1]-h/2,0,Math.max(0,1-h))-y)
   }
  }else{
   place=manual[0];
   if(!place&&item.uid){
    const src=visible.find(q=>q.liveId===item.uid);
    if(src){place=elementOf(src);(u.objects??=[]).push(place)}
   }
   if(place){
    if(place.liveId&&place.follow){
     const page=baseSize(u),src=liveScene(u,buffer)?.stock?.find(q=>q.uid===place.liveId);
     if(src)Object.assign(place,liveFollowObject(place,src,page.w/page.h))
    }
    place.x=clamp(point[0]-place.w*.5,0,Math.max(0,1-place.w));
    place.y=clamp(point[1]-place.h*.5,0,Math.max(0,1-place.h));
    place.anchor=stageAnchor(u.s)
   }
  }
 }
 mountSync11()
}
// Keep drag-to-board available after a page change or undo, even if the
// general editor has dismissed its object inspector on navigation.
holder.addEventListener('pointerdown',e=>{
 if(!mountState11.open||objectMode||e.button!==0||e.altKey||compare||selMode||!buffer||modal.open||
   view!=='edit'||isUnitLocked(current())||current().special||!$('#noteBox11')?.hidden||
   e.target.closest?.('[data-pin11]'))return;
 mountActivate11()
},true);
holder.addEventListener('pointercancel',()=>{
 if(!grab||mountState11.drop!==grab)return;
 mountRollback11();grab=null;mountSync11()
},true);
