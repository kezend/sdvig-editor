// Source block IDs survive wrapping, line edits and all changes to the press.
// The inspector uses them directly, even when an accent covers a whole column.
function openLayerList(keepTab,scroll=0,search=""){
 if(!buffer||opening||view!=='edit')return;
 const u=current(),groups=textLeaves(u,buffer),scene=liveScene(u,buffer);
 const all=groups.flatMap(entry=>entry.blocks.map(block=>({entry,block})));
 const source=[],art=[],photos=[],positions=new Map(),runs=new Map();
 const aspect=scene?scene.w/scene.h:1,roles={head:'Заголовок',body:'Абзац',note:'Подпись',folio:'Номер'};
 const side=i=>u.prev&&i!=null?(i?'Правая · ':'Левая · '):'';
 const key=(side,id)=>(side||0)+'/'+id;
 const visible=q=>q.w>0&&q.h>0&&q.x<1&&q.y<1&&q.x+q.w>0&&q.y+q.h>0;
 for(const q of scene?.items||[]){
  if(!q.uid||q.background||q.opacity===0||!(q.type==='image'||q.type==='text'))continue;
  const box=liveCropBox(q,aspect);
  if(!visible(box))continue;
  if(!positions.has(q.uid))positions.set(q.uid,[]);
  positions.get(q.uid).push(box);
  if(q.blockId!=null&&q.role!=='accent'){
   const id=key(q.side,q.blockId);
   if(!runs.has(id))runs.set(id,[]);
   runs.get(id).push(box)
  }
 }
 for(const [n,{entry,block}] of all.entries()){
  const separated=(u.objects||[]).map((o,obj)=>({o,obj})).filter(({o})=>
   o.freeLine&&o.liveBlock===block.rows[0]&&(o.liveSide||0)===(entry.i||0));
  if(separated.length){
   for(const {o,obj} of separated)source.push({obj,uid:o.liveId,detached:true,txt:o.text,
    label:side(entry.i)+'Строка '+(1+o.liveRow)+(o.hide?' · скрыта':''),boxes:positions.get(o.liveId)||[]});
   continue
  }
  const edit=entry.leaf.textEdits?.find(e=>e.rows.includes(block.rows[0]));
  const rows=blockRowIds(entry.print,block).map(i=>entry.print.lines[i]).filter(Boolean);
  const txt=edit?.lineCopy??edit?.text??joinBlockText(rows);
  if(!txt&&!rows.length)continue;
  const row=rows[0],role=edit?.role||row?.role||block.role;
  source.push({label:side(entry.i)+(roles[role]||'Текст'),txt:txt||'Пустой блок',n,
   boxes:runs.get(key(entry.i,block.rows[0]))||[]})
 }
 const byId=new Map((u.objects||[]).filter(o=>o.liveId).map(o=>[o.liveId,o]));
 const seen=new Set();
 for(const q of scene?.stock||[]){
  if(!q.uid||q.background||seen.has(q.uid)||!positions.has(q.uid))continue;
  if(q.type!=='image'&&!(q.type==='text'&&q.role==='accent'))continue;
  const obj=byId.get(q.uid);
  if(obj?.hide)continue;
  seen.add(q.uid);
  const data={uid:q.uid,boxes:positions.get(q.uid)};
  if((obj?.kind||q.type)==='image'){
   const img=(obj?.asset&&assets[obj.asset])||q.sourceBitmap||q.bitmap;
   if(img)photos.push({...data,img,label:side(q.side)+'Изображение',txt:'Фото '+(photos.length+1)})
  }else art.push({...data,label:side(q.side)+'Надпись',txt:(obj?.text??q.text)||'Пустая надпись'})
 }
 // Added objects have no source ID. Keep the actual object index instead
 // of trying to infer a link from its text or its overlapping neighbours.
 for(const [n,o] of (u.objects||[]).entries()){
  if(o.liveId||o.hide)continue;
  const data={obj:n,boxes:[]};
  if(o.kind==='text')art.push({...data,label:'Добавленный текст',txt:o.text||'Пустая надпись'});
  if(o.kind==='image'&&o.asset&&assets[o.asset])photos.push({...data,img:assets[o.asset],label:'Добавлено',txt:'Фото '+(photos.length+1)})
 }
 const sections={source,art,photos},names={source:'Текст',art:'Акценты',photos:'Фото'};
 const pictureOnly=!source.length;
 const embedded=groups.some(g=>g.input.images?.some(p=>p.w*p.h>.4));
 const emptySide=groups.find(g=>!g.blocks.length);
 const note=pictureOnly?'Текстовый слой PDF не найден. Буквы внутри скана или в кривых нельзя редактировать по отдельности.':
  emptySide?(emptySide.i?'Справа':'Слева')+' нет текстового слоя PDF.':
  embedded?'Часть листа занимает изображение. Надписи внутри него останутся частью картинки.':'';
 const preview=scene?renderLiveScene(scene,810):null;
 showDialog(u.spread?'Слои разворота':'Слои страницы',
  '<div id="layerBody"><div id="layerControls"><div class="switch" role="group" aria-label="Тип слоя">'+
  Object.keys(sections).map(k=>'<button type="button" data-layer-tab="'+k+'">'+names[k]+' <b>'+sections[k].length+'</b></button>').join('')+
  '</div><input type="search" id="layerQuery" aria-label="Найти слой" placeholder="Найти текст или номер фото">'+
  '<div class="scroll" id="layerChoices"></div></div>'+
  '<div id="layerExample"><div id="layerStage"'+(preview?'':' hidden')+'><div id="layerPage"><img alt="Текущая вёрстка"><div id="layerLocate"></div></div></div>'+
  '<p id="layerAction"></p>'+(note?'<p id="layerScan">'+note+'</p>':'')+
  (pictureOnly?'<button type="button" id="layerAddText" class="soft">'+icon('plus',15)+'Добавить текст</button>':'')+
  '</div></div>',true);
 modal.classList.add('layerDialog');
 if(preview)$('#layerPage img').src=preview.toDataURL('image/png');
 if($('#layerAddText'))click('#layerAddText',()=>{modal.close();activateObjects(true);$('#textAdd').click()});
 const query=$('#layerQuery'),list=$('#layerChoices'),target=$('#layerLocate'),hint=$('#layerAction');
 const tabs=$$('[data-layer-tab]');
 let tab=source.length?'source':photos.length?'photos':art.length?'art':'source';
 if(typeof keepTab==='string'&&sections[keepTab]){tab=keepTab;query.value=search}
 const clean=v=>v.toLocaleLowerCase('ru').replaceAll('ё','е').replace(/\s+/gu,' ').trim();
 const show=item=>{
  target.innerHTML=item?.boxes.map(q=>{
   const x=clamp(q.x),y=clamp(q.y),w=clamp(q.x+q.w)-x,h=clamp(q.y+q.h)-y;
   return '<i style="left:'+x*100+'%;top:'+y*100+'%;width:'+w*100+'%;height:'+h*100+'%"></i>'
  }).join('')||'';
 };
 const pinOf=item=>describeLayer(item,all,u);
 function pinButton(item,i){
  if(item.detached||typeof togglePin!=='function'||u.special)return '';
  const pinned=isPinnedUid(u,pinOf(item).uid);
  const label=(pinned?'Снять защиту':'Защитить')+' · '+escapeText(item.label);
  return '<button type="button" data-pin-layer="'+i+'" aria-pressed="'+pinned+'" title="'+label+'" aria-label="'+label+'"'+(isUnitLocked(u)?' disabled':'')+'>'+lockGlyph(pinned)+'</button>'
 }
 function edit(item){
  if(typeof togglePin==='function'&&(isUnitLocked(u)||isPinnedUid(u,pinOf(item).uid))){
   hint.textContent=isUnitLocked(u)?'Сначала сними защиту всего листа.':'Нажми замок у слоя, чтобы вернуть редактирование.';return
  }
  if(item.n!=null){
   openBlockEditor(u,groups,all,item.n,0,'block');
   $('#blockText')?.focus();
   return
  }
  modal.close();
  if(item.obj!=null){
   activateObjects(true);selection=objects()[item.obj];renderProps();$('#words')?.focus()
  }else if(!pickLiveAt(0,0,item.uid))notify('Выбери элемент на листе')
 }
 function draw(){
  for(const t of tabs){
   const chosen=t.dataset.layerTab===tab;
   t.classList.toggle('chosen',chosen);t.setAttribute('aria-pressed',String(chosen))
  }
  const needle=clean(query.value);
  const found=sections[tab].filter(d=>!needle||clean(d.label+' '+d.txt).includes(needle));
  list.innerHTML=found.map((d,i)=>'<div class="pinRow"><button type="button" data-layer-row="'+i+'"><span class="llIcon">'+
    (d.img?'<img alt="">':icon(tab==='art'?'edit':'type',17))+'</span><span class="llItem"><small>'+escapeText(d.label)+'</small>'+
    '<span>'+escapeText(d.img?d.txt:d.txt.slice(0,180))+'</span></span>'+icon('right',15)+'</button>'+pinButton(d,i)+'</div>').join('')||
    '<p>'+(needle?'Совпадений нет':tab==='source'?'Текстовых блоков нет':tab==='art'?'Отдельных надписей нет':'Отдельных изображений нет')+'</p>';
  list.scrollTop=0;
  hint.textContent=tab==='source'?'Выбери блок, чтобы изменить абзац или отдельную строку.':tab==='art'?'Выбери надпись, чтобы изменить её текст, форму и положение.':'Выбери изображение, чтобы переместить, кадрировать или заменить его.';
  const mark=(item,button)=>{
   list.querySelector('.currentLayer')?.classList.remove('currentLayer');
   button?.classList.add('currentLayer');show(item)
  };
  const rows=[...list.querySelectorAll('[data-layer-row]')];
  for(const [i,btn] of rows.entries()){
   const item=found[i];
   const pin=list.querySelector('[data-pin-layer="'+i+'"]');
   if(pin){
    pin.onmouseenter=pin.onfocus=()=>mark(item,btn);
    pin.onclick=()=>togglePin(u,pinOf(item),()=>openLayerList(tab,list.scrollTop,query.value))
   }
   if(item.img){
    const thumb=btn.querySelector('img');
    thumb.src=item.thumb??=jpegThumb(item.img,104,104)
   }
   btn.onmouseenter=btn.onfocus=()=>mark(item,btn);btn.onclick=()=>edit(item)
  }
  mark(found[0],rows[0]);
  query.onkeydown=e=>{if(e.key==='Enter'&&found.length){e.preventDefault();edit(found[0])}}
 }
 for(const t of tabs)t.onclick=()=>{tab=t.dataset.layerTab;query.value='';draw()};
 query.oninput=draw;
 draw();list.scrollTop=scroll
}
click('#liveLayers',openLayerList);
