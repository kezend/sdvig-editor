// Professional typography, including direct manipulation of an individual
// pair. Alt/Option drag on live SVG type has its own transaction.
function proDrag(e){
 const el=e.target;
 if(!e.altKey||e.button!==0||objectMode||selMode||compare||!buffer||el?.localName!=='text')return false;
 const uid=el.getAttribute('data-unit'),u=current();
 const q=visibleScene?.items.find(i=>i.uid===uid&&i.type==='text');
 if(!q||!uid||q.text.length<2||q.proPiece||q.locked||isUnitLocked(u))return false;
 let at;
 try{
  const p=el.ownerSVGElement.createSVGPoint();p.x=e.clientX;p.y=e.clientY;
  const local=p.matrixTransform(el.getScreenCTM().inverse());
  at=el.getCharNumAtPosition(local);
  if(at<0)return false;
  const a=el.getStartPositionOfChar(at),b=el.getEndPositionOfChar(at);
  if(local.x>(a.x+b.x)/2)at++;
  at=clamp([...q.text.slice(0,at)].length,1,[...q.text].length-1)
 }catch{return false}
 const angle=(q.angle||0)*Math.PI/180,sy=holder.getBoundingClientRect().height*q.px*Math.max(.05,q.sx||1);
 const base=snapshot(),before=clone(u.proType),pairs=clone(u.proType?.pairs||{});
 const init={...q.gaps},prior=init[at]||0;
 const badge=document.createElement('div');badge.id='pairBubble';document.body.append(badge);
 const id=e.pointerId;
 e.preventDefault();e.stopPropagation();holder.setPointerCapture?.(id);
 let dirtyPair=false;
 const move=ev=>{
  if(ev.pointerId!==id)return;
  const dx=(ev.clientX-e.clientX)*Math.cos(angle)+(ev.clientY-e.clientY)*Math.sin(angle);
  const n=clamp(Math.round(prior+dx*1000/Math.max(sy,1)),-1000,4000);
  pairs[uid]={text:q.text,gaps:{...init,[at]:n}};
  u.proType={rules:before?.rules||[],pairs};dirtyPair=true;
  badge.textContent=[...q.text].slice(at-1,at+1).join(' · ')+'   '+(n>0?'+':'')+n+' ‰';
  badge.style.left=ev.clientX+12+'px';badge.style.top=ev.clientY-42+'px';
  requestPaint(true)
 };
 const end=ev=>{
  if(ev.pointerId!==id)return;
  holder.removeEventListener('pointermove',move);holder.removeEventListener('pointerup',end);holder.removeEventListener('pointercancel',end);
  badge.remove();
  if(ev.type==='pointercancel'){if(before)u.proType=before;else delete u.proType}
  else if(dirtyPair)record(base);
  requestPaint()
 };
 holder.addEventListener('pointermove',move);holder.addEventListener('pointerup',end);holder.addEventListener('pointercancel',end);return true
}
// Paragraph selection is carried from the inspector using its source key.
function styleOffer11({entry,block,selection,container}){
 if(!container||!block?.rows?.length||!entry?.leaf)return;
 const uid=selection?.liveId||partKey(entry.leaf.part)+'@text.'+block.rows[0]+'.0';
 const rule=proRule11(current(),{uid,role:block.role});
 const master=publication.typeShelf.find(t=>t.id===rule?.styleId);
 const b=document.createElement('button');b.type='button';b.className='soft ptInspect11';
 b.innerHTML=icon('type',16)+'<span>'+escapeText(master?master.name:'Связанные стили')+'</span>'+icon('chev',14);
 b.title=master?'Настроить стиль абзаца или изменить во всех связанных макетах':'Выбрать стиль для абзаца';
 b.onclick=()=>openProType({uid,role:block.role});container.append(b)
}
async function openProType(focus){
 const u=current();if(!u||opening)return;
 let cfg=proStyle(),source=null,active=null,timer,buffer10,pending=false;
 const chosen=new Set(),shelf=clone(publication.typeShelf||[]);
 const ranges=[['one','Этот макет'],...(pickedCount()?[['pick','Выбранные страницы']]:[]),['book','Вся книга']];
 const n=pubRangeInput;
 const cols=(...f)=>'<div class="ptCols">'+f.join('')+'</div>';
 const roleChoices=[['body','Наборный текст'],['head','Заголовки'],['note','Подписи'],['accent','Акцентные надписи'],['all','Весь текст'],['keys','Выбранные абзацы']];
 showDialog('Типографика и стили',
  '<div id="proType"><section id="ptPreview"><div class="row"><span id="ptInfo">Загружаю макет…</span><button class="link" id="ptClear">Снять выбор</button></div>'+
  '<div id="ptScroll"><div id="ptCanvas"><img alt="Пример набора"><div id="ptGuide"></div><div id="ptHit"></div></div></div>'+
  '<div class="row"><p>Нажимай на абзацы для группового выбора. В редакторе зажми ⌥ / Alt и потяни между буквами.</p><button id="ptZoom" class="soft">Увеличить</button></div></section>'+
  '<section id="ptRight"><div class="switch" id="ptModes"><button class="chosen" data-pmode="para">Абзацы</button><button data-pmode="char">Символы</button></div>'+
  '<div class="form scroll" id="ptBody">'+cols(select('ptScope','Область',ranges,'one'),select('ptRole','Применить к',roleChoices,'body'))+
  '<input id="ptWord" hidden type="text" maxlength="140" placeholder="Слово или фрагмент строки" aria-label="Фрагмент для выделения">'+
  cols(select('ptShelf','Связанные стили',[['','Без стиля']],' '),'<button class="soft" id="ptSave">'+icon('plus',14)+'Создать</button>')+
  '<div id="ptLinkCard" hidden><div id="ptLinkedCount"></div><div class="ptLinkRow"><button type="button" id="ptEditMaster" class="link">Изменить везде</button><button type="button" id="ptRevert" class="link">Как в стиле</button><button type="button" id="ptUnlink" class="link">Отвязать</button></div><small id="ptLinkHint"></small></div>'+
  '<div class="ptCols" id="ptNameRow" hidden><input type="text" id="ptName" placeholder="Название стиля" maxlength="72"><button id="ptStore" class="soft">Сохранить</button></div>'+
  '<hr>'+cols(select('ptFamily','Шрифт',[['','Как в макете'],...families.map(v=>[v,v])],''),select('ptWeight','Вес',[[0,'Как в макете'],...[100,200,300,400,500,600,700,800,900].map(n=>[n,n])],0))+
  fontPickerMarkup('ptUpload','Загрузить шрифт')+'<div id="ptAxes" hidden></div><div id="ptSample">Сдвиг Аа 0123</div>'+
  cols(n('ptSize','Кегль, пт',0,0,640,.5),n('ptTracking','Трекинг, %',0,-40,150,.1),
   field('ptInk','Цвет','<div class="flex"><input type="checkbox" id="ptTint" aria-label="Изменить цвет"><input type="color" id="ptInk" value="#17171a"></div>'))+
  cols(n('ptWidth','Ширина, %',100,15,320,1),n('ptHeight','Высота, %',100,15,320,1))+
  '<div class="form" id="ptParagraph">'+cols(n('ptLeading','Интерлиньяж, %',0,0,360,1),n('ptIndent','Отступ, мм',0,-120,120,.5))+
  select('ptAlign','Выравнивание',[['','Как в макете'],['left','Слева'],['center','По центру'],['right','Справа'],['justify','По ширине']],'')+
  cols(n('ptGrid','Базовая сетка, пт',0,0,120,.5),n('ptOptical','Вынос знаков, %',0,0,160,1))+
  check('ptHyph','Переносы русских слов')+check('ptAttach','Связать подписи с фото')+'</div>'+
  '<p>Нулевой кегль и интерлиньяж сохраняют исходные значения. Сетка и вынос отключены при нуле. Вариативные оси поддерживаются для TrueType.</p></div>'+
  '<p id="ptStatus" role="status"></p><div class="ptCols"><button class="soft" id="ptResetStyle">Сбросить на листе</button><button class="accent" id="ptApply">Применить</button></div></section></div>',true);
 modal.classList.add('ptModal');
 const root=$('#proType'),get=k=>$('#pt'+k),status=get('Status'),live=()=>root.isConnected&&modal.open;
 let mode='para',shelfDirty=false,zoom=false,editingMaster=false,previous=null,loaded=null;
 const selectedStyle=()=>get('Shelf').value!==''?shelf[+get('Shelf').value]:null;
 const styleIndex=id=>shelf.findIndex(q=>q.id===id);
 const linkedOnSheet=(t,id)=>styleNodes11(u).some(a=>a.proType?.rules.some(r=>r.styleId===id&&r.word===t.word&&
  (r.role===t.role&&r.role!=='keys'||t.role==='keys'&&t.keys.some(k=>r.keys?.includes(k)||proRule11(u,sceneByKey.get(k)||{uid:k},t.word)?.styleId===id))));
 let sceneByKey=new Map();
 function linkState(t){
  const master=selectedStyle();
  get('Shelf').disabled=get('Role').disabled=get('Word').disabled=get('Save').disabled=editingMaster;
  get('Clear').disabled=editingMaster;
  for(const b of root.querySelectorAll('[data-pmode]'))b.disabled=editingMaster;
  get('Scope').disabled=editingMaster||t.role==='keys';
  get('ResetStyle').textContent=editingMaster?'Отмена':'Сбросить на листе';
  get('LinkCard').hidden=!master;
  get('Apply').textContent='Применить';
  if(!master)return;
  const {active,locked}=linkedUsage11(master.id);
  const changed=Object.keys(styleDiff11(t.style,master.style)).length;
  const onSheet=linkedOnSheet(t,master.id);
  get('LinkedCount').textContent=(editingMaster?'Изменение стиля':'Связано макетов')+' · '+(active.length+locked.length)+(locked.length?'   /   Под защитой · '+locked.length:'');
  get('EditMaster').hidden=editingMaster||!active.length;
  get('Revert').hidden=!changed;
  get('Unlink').hidden=editingMaster||!onSheet||get('Scope').value!=='one'||isUnitLocked(u);
  get('Apply').textContent=editingMaster?'Обновить · '+active.length:onSheet?'Применить':'Связать';
  get('LinkHint').textContent=editingMaster?'Локальные отличия сохранятся. Исключённые макеты будут отвязаны.':
   changed?'Изменённые параметры останутся локальными. Остальные следуют стилю.':
   !publication.typeShelf.some(a=>a.id===master.id)?'Новый стиль сохранится при применении.':
   onSheet?'Меняй параметры здесь или обнови стиль во всей книге.':'Настройки будут связаны с выбранным стилем.'
 }
 const controls={weight:'Weight',pt:'Size',width:'Width',height:'Height',grid:'Grid',leading:'Leading',optical:'Optical',track:'Tracking',indent:'Indent'};
 function refreshShelf(){
  get('Shelf').innerHTML=opts([['','Без стиля'],...shelf.map((t,i)=>[String(i),(t.mode==='char'?'А  ':'¶  ')+t.name])],'')
 }
 function read(){
  const props=Object.fromEntries(Object.entries(controls).map(([k,id])=>[k,+get(id).value]));
  const axes=Object.fromEntries([...root.querySelectorAll('[data-axis]')].map(el=>[el.dataset.axis,+el.value]));
  const family=get('Family').value;
  cfg=proStyle({...props,font:family,sourceFont:source?.family||'',axes,align:get('Align').value,
    ink:get('Tint').checked?get('Ink').value:'',hyphen:get('Hyph').checked,caption:get('Attach').checked});
  if(source&&Number.isFinite(axes.wght))cfg.weight=Math.round(axes.wght);
  const keys=get('Role').value==='keys'?[...chosen]:null;
  const direct=mode==='para'&&keys?.length===1&&proRule11(u,{uid:keys[0]})?.direct14;
  return {style:cfg,keys,role:get('Role').value,word:mode==='char'?get('Word').value:'',
   ...(direct&&simpleStyle14(cfg)?{direct14:nextPointOrder13(u)}:{})}
 }
 function fontOptions(){
  const v=get('Family').value;
  get('Family').innerHTML=opts([['','Как в макете'],...families.map(v=>[v,v])],v)
 }
 function showAxes(vals={}){
  source=typeFiles.find(a=>a.family===get('Family').value&&a.variable)||null;
  const list=source?proAxes.axes(localFaceBytes.get(source.id)):[];
  get('Weight').disabled=list.some(t=>t.tag==='wght');
  get('Axes').hidden=!list.length;
  const names={wght:'Насыщенность',wdth:'Ширина',slnt:'Наклон',ital:'Курсив',opsz:'Оптический размер',GRAD:'Плотность штриха'};
  get('Axes').innerHTML=list.map(({tag,min,max,def})=>'<label><span>'+escapeText(names[tag]||tag)+' <small>'+escapeText(tag)+'</small></span><output></output>'+
   '<input type="range" data-axis="'+escapeText(tag)+'" min="'+min+'" max="'+max+'" value="'+(vals[tag]??def)+'" step="'+((max-min)>50?1:.01)+'"></label>').join('')
 }
 async function staticFace(t){
  if(!source)return t;
  const bytes=localFaceBytes.get(source.id);
  if(proAxes.axes(bytes).every(a=>a.def===t.axes[a.tag]))return t;
  const b=proAxes.instance(bytes,t.axes,source.family);
  const face=await importCustomFont({arrayBuffer:async()=>b.buffer});
  return {...t,font:face.family,weight:face.weight}
 }
 function modeTo(k){
  mode=k;get('Word').hidden=k!=='char';get('Paragraph').hidden=k!=='para';
  for(const el of root.querySelectorAll('[data-pmode]'))el.classList.toggle('chosen',el.dataset.pmode===k)
 }
 function write(s){
  for(const [k,v] of Object.entries(controls))get(v).value=String(s[k]);
  get('Tint').checked=!!s.ink;get('Ink').value=s.ink||'#17171a';get('Hyph').checked=s.hyphen;
  get('Attach').checked=s.caption;get('Family').value=s.sourceFont||s.font;get('Align').value=s.align;
  showAxes(s.axes);plan()
 }
 function hit(scene){
  const lines=scene.items.filter(q=>q.type==='text'&&q.uid&&!q.locked&&!q.timelineAnchor&&!q.bookFurniture);
  sceneByKey=new Map(lines.map(q=>[proKey(q),q]));
  get('Hit').innerHTML=lines.map((q,i)=>{
   const box=liveCropBox(q,scene.w/scene.h);
   return '<button type="button" aria-label="'+escapeText(q.text.trim().slice(0,70))+'" data-textidx="'+i+'" class="'+(chosen.has(proKey(q))?'picked':'')+'" style="left:'+100*box.x+'%;top:'+100*box.y+'%;width:'+100*box.w+'%;height:'+100*box.h+'%"></button>'
  }).join('');
  get('Hit').onclick=e=>{
   const b=e.target.closest('[data-textidx]');if(!b||editingMaster)return;
   const q=lines[+b.dataset.textidx],key=proKey(q);
   if(chosen.has(key))chosen.delete(key);else chosen.add(key);
   get('Role').value='keys';get('Scope').value='one';
   const r=chosen.size===1&&!selectedStyle()&&proRule11(u,sceneByKey.get([...chosen][0])||q);
   if(r?.styleId)loadRule(r);else plan()
  }
 }
 let token=0;
 async function preview(t,id){
  if(!live()||id!==token||!buffer10)return;
  const draft={...u,s:{...u.s},prev:u.prev?.map(l=>({...l})),halves:u.halves?.map(l=>({...l}))};
  try{
   if(editingMaster||(t.role!=='keys'||t.keys.length)&&(mode!=='char'||t.word)){
    if(source){
     const bytes=localFaceBytes.get(source.id),ax=proAxes.axes(bytes);
     if(!ax.every(a=>a.def===t.style.axes[a.tag])){
      const font=await previewInstance(source,t.style.axes);if(!live()||id!==token)return;
      t={...t,style:{...t.style,font:font.family,weight:font.weight}}
     }
    }
    if(editingMaster)rebaseStyle11(draft,selectedStyle(),t.style);else proSet(draft,t)
   }
   const scene=liveScene(draft,buffer10);
   if(!scene){status.textContent='На этой полосе нет доступного текста. Выбери страницу с текстовым слоем.';return}
   const c=renderLiveScene(scene,1550);
   const im=get('Canvas').querySelector('img');im.src=c.toDataURL('image/jpeg',.92);
   get('Canvas').style.aspectRatio=scene.w+'/'+scene.h;
   get('Canvas').style.width=zoom?'160%':'min(100%, '+(scene.w/scene.h*57)+'dvh)';
   const grid=t.style.grid;
   get('Guide').style.background=grid?'repeating-linear-gradient(to bottom,transparent 0 calc('+grid/scene.h*100+'% - .7px),#6252e449 calc('+grid/scene.h*100+'% - .7px) '+grid/scene.h*100+'%)':'none';
   hit(scene);c.width=c.height=1;
   const count=new Set(scene.items.filter(q=>q.type==='text'&&q.uid&&proMember(q,t)).map(proKey)).size;
   get('Info').textContent='Абзацев · '+count+(scene.proReport?.links.length?'   /   Связей с фото · '+scene.proReport.links.length:'')+(scene.proReport?.hyphens?'   /   Переносов · '+scene.proReport.hyphens:'');
   const risk=scene.items.filter(q=>q.proApplied&&!q.angle&&q.role!=='accent'&&(q.x+q.w>1.0005||q.y+q.h>1.0005||q.x<-.0005||q.y<-.0005)).length;
   status.textContent=risk?'За краем полосы · '+risk+' строк. Проверь кегль или перевёрстку.':isUnitLocked(u)?'Этот макет защищён. Изменения здесь показаны для примера.':''
  }catch(e){if(live())status.textContent=e.message}
 }
 // Keep at most one preview face in the font pool. Only chosen static
 // instances are registered permanently by importCustomFont on Apply.
 const previewID='proof10'+Math.random().toString(36).slice(2);
 let previewFace=null,previewFont=null;
 function release(){
  if(previewFace){const k=typeFiles.indexOf(previewFace);if(k>=0)typeFiles.splice(k,1);
   const j=families.indexOf(previewFace.family);if(j>=0)families.splice(j,1);localFaceBytes.delete(previewFace.id)}
  if(previewFont)document.fonts.delete?.(previewFont);
  previewFace=previewFont=null
 }
 async function previewInstance(source,axes){
  const b=proAxes.instance(localFaceBytes.get(source.id),axes,source.family);
  const name=previewID+token,face={...source,id:name,alias:name,family:name,variable:false,weight:Math.round(axes.wght||source.weight)};
  const font=await new FontFace(name,b,{weight:String(face.weight)}).load();
  if(!live()||name!==previewID+token)return face;
  release();document.fonts.add(font);previewFace=face;previewFont=font;
  families.push(name);typeFiles.push(face);localFaceBytes.set(name,b);return face
 }
 modal.addEventListener('close',release,{once:true});
 function plan(){
  const t=read(),a=t.style;linkState(t);if(selectedStyle())t.styleId=selectedStyle().id;
  for(const input of root.querySelectorAll('[data-axis]'))input.previousElementSibling.textContent=String(+input.value);
  if(t.role==='keys')get('Scope').value='one';
  const sample=get('Sample');sample.style.font=fontCSS(source||faceFor(a.font,a.weight||400),31);
  sample.style.color=a.ink||'#17171a';
  sample.style.fontVariationSettings=Object.entries(a.axes).map(([k,v])=>'"'+k.replace(/[^a-z0-9 ]/gi,' ')+'" '+v).join(',')||'normal';
  sample.style.letterSpacing=a.track*.31+'px';
  const id=++token;clearTimeout(timer);timer=setTimeout(()=>preview(t,id),source?175:65)
 }
 refreshShelf();
 function loadRule(rule){
  const id=styleIndex(rule.styleId);get('Shelf').value=id<0?'':String(id);
  loaded=rule.style;modeTo(rule.word?'char':'para');get('Word').value=rule.word;write(rule.style)
 }
 for(const el of root.querySelectorAll('[data-pmode]'))el.onclick=()=>{
  if(mode!==el.dataset.pmode)get('Shelf').value='';
  modeTo(el.dataset.pmode);plan()
 };
 get('Body').oninput=e=>{
  if(e.target===get('Family'))showAxes();
  if(e.target===get('Ink'))get('Tint').checked=true;
  if(e.target!==get('Shelf')&&e.target!==get('Name'))plan()
 };
 get('Family').onchange=()=>{showAxes();plan()};
 get('Role').onchange=()=>{if(get('Role').value!=='keys')chosen.clear();plan()};
 get('Scope').onchange=plan;
 get('Shelf').onchange=()=>{
  const v=get('Shelf').value;
  if(v===''){write(proStyle());return}
  const t=shelf[+v];loaded=t.style;modeTo(t.mode);write(t.style)
 };
 bindFontPicker('ptUpload',()=>get('Role').value,face=>{
  release();fontOptions();get('Family').value=face.family;showAxes();plan()
 });
 get('Save').onclick=()=>{get('NameRow').hidden=false;get('Name').focus()};
 get('Name').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();get('Store').click()}};
 get('Store').onclick=()=>{
  const name=get('Name').value.trim().slice(0,72);if(!name)return;
  if(shelf.length>=96){status.textContent='В проекте уже 96 стилей.';return}
  if(shelf.some(t=>t.name.toLowerCase()===name.toLowerCase()&&t.mode===mode)){
   status.textContent='Уже есть стиль с этим названием. Выбери его в списке или задай другое имя.';return
  }
  loaded=read().style;shelf.push({id:newStyleId11(),name,mode,style:loaded});shelfDirty=true;
  get('NameRow').hidden=true;get('Name').value='';refreshShelf();get('Shelf').value=String(shelf.length-1);
  status.textContent='Стиль сохранится в проекте при применении.';plan()
 };
 get('Zoom').onclick=()=>{zoom=!zoom;get('Zoom').textContent=zoom?'Уместить':'Увеличить';plan()};
 get('Clear').onclick=()=>{chosen.clear();get('Role').value='body';plan()};
 get('EditMaster').onclick=()=>{
  const master=selectedStyle();if(!master||editingMaster)return;
  previous=read().style;editingMaster=true;get('NameRow').hidden=true;
  // Carry new field edits into the master, never the existing local exceptions.
  write({...master.style,...styleDiff11(previous,loaded||master.style)})
 };
 get('Revert').onclick=()=>{if(selectedStyle())write(selectedStyle().style)};
 get('Unlink').onclick=()=>applyRule(true);
 get('ResetStyle').onclick=()=>{
  if(editingMaster){editingMaster=false;write(previous);return}
  if(isUnitLocked(u)||pending)return;
  pubCommit('Сброс типографики',()=>{delete u.proType;u.prev?.forEach(l=>delete l.proType)},false)
 };
 get('Apply').onclick=()=>applyRule(false);
 async function applyRule(unlink){
  if(pending)return;
  const t=read(),master=selectedStyle(),updating=editingMaster&&master;
  if(!updating&&mode==='char'&&!t.word.trim()){status.textContent='Введи фрагмент строки.';return}
  if(!updating&&t.role==='keys'&&!t.keys.length){status.textContent='Выбери на макете хотя бы один абзац.';return}
  const scope=get('Scope').value,usage=updating?linkedUsage11(master.id):null;
  const targets=updating?usage.active.map(i=>({i,u:units[i]})):scope==='one'?[{i:index,u}]:
   scope==='book'?units.map((v,i)=>({i,u:v})):selectedJobs();
  const dest=targets.filter(j=>!j.u.special&&!isUnitLocked(j.u)&&!(j.side!=null&&j.u.prev[j.side]?.special));
  if(!dest.length){status.textContent='Нет доступных макетов. Проверь защиту страниц.';return}
  try{
   pending=true;get('Apply').disabled=true;get('Unlink').disabled=true;
   t.style=await staticFace(t.style);if(!live())return;
   if(t.word)t.word=t.word.trim();
   if(master&&!unlink)t.styleId=master.id;else if(unlink)t.detached=true;
   const publish=readTypeShelf(shelf);
   if(updating||master&&!publication.typeShelf.some(m=>m.id===master.id)&&!Object.keys(styleDiff11(t.style,master.style)).length){
    publish[styleIndex(master.id)].style=t.style
   }
   const indices=dest.map(j=>j.i),sides=new Map(dest.map(j=>[j.i,j.side]));
   const title=updating?'Обновить стиль «'+master.name+'»':unlink?'Отвязать стиль':master?'Связать со стилем «'+master.name+'»':'Типографика';
   const transform=(draft,i)=>{
    if(updating)rebaseStyle11(draft,master,t.style);
    else proSet(sides.get(i)==null?draft:draft.prev[sides.get(i)],t)
   };
   const after=(accepted,unchanged=[])=>{
    if(updating){
     // A deliberate exclusion freezes the displayed values as local type.
     const included=new Set([...accepted,...unchanged]);
     for(const i of indices)if(!included.has(i))for(const leaf of styleNodes11(units[i])){
      if(!leaf.proType)continue;
      for(const rule of leaf.proType.rules)if(rule.styleId===master.id){delete rule.styleId;rule.detached=true}
     }
     // Stored spread pairings are working copies. Historical variants retain
     // the exact style and layout that were saved with them.
     for(const pair of pairStorage.values())rebaseStyle11(pair,master,t.style)
    }
    if(shelfDirty||updating)publication.typeShelf=publish
   };
   release();
   if(indices.length>1&&typeof openBulk11==='function'){
    return await openBulk11({title,indices,transform,after,note:updating?'Исключённые макеты сохранят оформление без связи со стилем.':''})
   }
   pubCommit(title,()=>{
    for(const i of indices)transform(units[i],i);
    after(indices)
   },indices.length>1);
   notify(unlink?'Стиль отвязан. Оформление сохранено.':(updating?'Обновлено':'Применено')+' · '+indices.length)
  }catch(e){status.textContent=e.message}
  finally{pending=false;if(live()){get('Apply').disabled=false;get('Unlink').disabled=false}}
 }
 try{
  buffer10=buffer&&view==='edit'?buffer:await prepare(u,index,1170);
  if(!live())return;
  const old=focus?.uid?proRule11(u,focus):u.proType?.rules?.at(-1);
  if(focus?.uid){
   sceneByKey.set(proKey(focus),focus);
   chosen.add(proKey(focus));get('Role').value='keys';get('Scope').value='one';
   if(old)loadRule(old);else plan()
  }else if(old){
   if(old.keys)for(const k of old.keys)chosen.add(k);
   get('Role').value=old.role;loadRule(old)
  }else plan()
 }catch(e){status.textContent=e.message}
}

