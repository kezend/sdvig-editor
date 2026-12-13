function openJacket(){
 if(!units.length)return;
 const active=units[index]||units[0];
 let s=jacketSettings(jacketProfile)||jacketDefaults(active,docs[active.part.d]?.name,pressProfile);
 const staged=Object.create(null),bytes=Object.create(null);
 let section='format',side='front',place='wrap',currentResult,visible=true,raf,busy=false,loading=false;
 const fieldNum=(id,title,value,min,max,step=.1)=>field(id,title,'<input id="'+id+'" type="number" step="'+step+'" min="'+min+'" max="'+max+'" value="'+value+'">');
 const fieldInk=(id,title,value)=>field(id,title,'<input type="color" id="'+id+'" value="'+value+'">');
 const row=(...html)=>'<div class="jkRow">'+html.join('')+'</div>';
 const switches=[['format','Формат'],['text','Текст'],['art','Оформление']];
 showDialog('Обложка',
  '<div id="jkLayout">'+
   '<div id="jkReview">'+
   '<div class="row"><strong>Внешняя сторона</strong><button type="button" id="jkGuides" class="link active">Разметка</button></div>'+
   '<div id="jkSpace"><div id="jkWrap"><img id="jkSheet" alt="Цельная обложка"><svg id="jkOverlay" aria-hidden="true"></svg></div></div>'+
   '<div id="jkParts" aria-label="Части обложки"></div>'+
   '<div class="jkKeys"><span>Обрез</span><span>Сгиб</span><span>Поля</span></div>'+
   '<div id="jkMeasures"></div></div>'+
   '<div id="jkRight"><div id="jkTabs" class="switch">'+switches.map(([n,label])=>'<button data-jk-tab="'+n+'">'+label+'</button>').join('')+'</div>'+
   '<div id="jkScroll"><fieldset class="form" id="jkForm"></fieldset>'+
   '<p id="jkIssues" role="status"></p></div>'+
   '<p id="jkInfo" aria-live="polite"></p>'+
   '<div class="jkRow"><button class="soft" id="jkSave">Применить</button><button class="accent" id="jkExport">'+icon('down',16)+'Скачать PDF</button></div></div>'+
  '</div>',true);
 modal.classList.add('jkDialog');
 const root=$('#jkLayout'),formEl=$('#jkForm'),space=$('#jkSpace'),wrap=$('#jkWrap'),sheet=$('#jkSheet'),svg=$('#jkOverlay'),save=$('#jkSave'),exportBtn=$('#jkExport'),issues=$('#jkIssues'),status=$('#jkInfo');
 function here(){return modal.open&&root.isConnected}
 function assetMap(){return Object.assign(Object.create(null),assets,staged)}
 function widthText(n){return String(+n.toFixed(2)).replace('.',',')}
 function resize(){
  if(!currentResult)return;
  const b=currentResult.plan.box;
  const f=Math.min((space.clientWidth-26)/b.mw,(space.clientHeight-24)/b.mh);
  if(f>0){wrap.style.width=f*b.mw+'px';wrap.style.height=f*b.mh+'px'}
 }
 function overlay(){
  const {box:b,parts,folds}=currentResult.plan;
  svg.setAttribute('viewBox','0 0 '+b.mw+' '+b.mh);
  const rect=(x,y,w,h,color,dash=false)=>w>0&&h>0?'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" stroke="'+color+'" vector-effect="non-scaling-stroke" fill="none" '+(dash?'stroke-dasharray="5 3"':'')+'/>':'';
  const mark=([a,y,c,d],color,w)=>'<line x1="'+a+'" y1="'+y+'" x2="'+c+'" y2="'+d+'" stroke="'+color+'" stroke-width="'+w+'" vector-effect="non-scaling-stroke"/>';
  const guides=rect(b.x,b.y,b.width,b.height,'#da524d')+
   folds.map(x=>mark([b.gap+x,b.gap,b.gap+x,b.mh-b.gap],'#624dff',1)).join('')+
   parts.map(r=>rect(r.x+r.pad+b.gap,b.y+r.vertical,r.w-r.pad*2,r.h-r.vertical*2,'#00977b',true)).join('');
  svg.innerHTML=b.marks.map(m=>mark(m,'#000',.7)).join('')+(visible?guides:'');
  $('.jkKeys').hidden=!visible
 }
 function state(){
  save.disabled=busy||loading;
  exportBtn.disabled=busy||loading||!!currentResult?.errors.length;
  formEl.disabled=busy;
  for(const b of root.querySelectorAll('[data-jk-tab],[data-jk-part]'))b.disabled=busy
 }
 function paint(){
  if(!here())return;
  currentResult=jacketScene(s,assetMap(),pressProfile);
  const {plan:{box:b,parts},scene,errors,warnings,sizeMap}=currentResult;
  const canvas=renderLiveScene(scene,Math.min(2200,Math.max(1350,(space.clientWidth||0)*2.25)));
  sheet.src=canvas.toDataURL('image/png');canvas.width=canvas.height=1;
  sheet.style.left=100*b.gap/b.mw+'%';sheet.style.top=100*b.gap/b.mh+'%';
  sheet.style.width=100*b.bw/b.mw+'%';sheet.style.height=100*b.bh/b.mh+'%';
  resize();overlay();
  $('#jkParts').innerHTML=parts.map(p=>'<button type="button" class="link'+(section==='text'&&side.replace('Note','')===p.key?' active':'')+'" data-jk-part="'+p.key+'">'+p.name+' · '+pressMM(p.w)+'</button>').join('');
  for(const b of root.querySelectorAll('[data-jk-part]'))b.onclick=()=>{side=b.dataset.jkPart;show('text')};
  $('#jkMeasures').innerHTML=[['После реза',b.width,b.height],['С вылетами',b.bw,b.bh],['Лист PDF',b.mw,b.mh]].map(([t,w,h])=>'<div><span>'+t+'</span><b>'+pressSize(w,h)+'</b></div>').join('');
  issues.textContent=[...errors,...warnings].join('\n');
  issues.hidden=!issues.textContent;
  issues.classList.toggle('jkError',!!errors.length);
  status.textContent=errors.length?'Проверь размеры и текст.':warnings.length?'Замечания · '+warnings.length+' · подробности в конце настроек.':'Отдельный PDF · 1 лист';
  if($('#jkActual'))$('#jkActual').textContent=sizeMap[side]?'Кегль на обложке · '+widthText(sizeMap[side])+' пт':'';
  state()
 }
 function next(){cancelAnimationFrame(raf);raf=requestAnimationFrame(paint)}
 function partList(){
  return jacketPanels.filter(([k])=>k==='front'||k==='back'||s[k]>0)
 }
 function bind(id,target,key,after){
  const el=$('#'+id);
  if(!el)return;
  const change=()=>{
   if(el.type==='number'){
    if(!el.value||!Number.isFinite(+el.value))return;
    target[key]=clamp(+el.value,+el.min,+el.max);
   }else if(el.type==='checkbox')target[key]=el.checked;
   else target[key]=key==='weight'?+el.value:el.value;
   if(after)after();next()
  };
  if(el.type==='checkbox'||el.tagName==='SELECT')el.onchange=change;
  else{
   el.oninput=change;
   el.onchange=()=>{change();if(el.type==='number')el.value=target[key]}
  }
 }
 function format(){
  const number=(k,t,a,b)=>fieldNum('jk-'+k,t,s[k],a,b);
  formEl.innerHTML='<div class="row"><h3>Одна сторона, мм</h3><button type="button" class="link active" id="jkBookSize">Из книги</button></div>'+
   row(number('width','Ширина',20,1200),number('height','Высота',20,1500))+
   row(number('spine','Корешок',0,250),number('left','Левый клапан',0,700),number('right','Правый клапан',0,700))+
   '<p>Уточни толщину корешка и размеры клапанов в типографии. Ноль отключает часть обложки. Ширина одной стороны берётся с текущего листа.</p>'+
   '<h3>Подготовка к печати</h3>'+
   row(number('bleed','Вылеты, мм',0,30),number('margin','Поля, мм',0,150))+
   check('jk-marks','Метки реза',s.marks)+check('jk-folds','Метки сгибов',s.folds)+
   '<p>Метки печатаются за вылетами. Цветные направляющие видны только в редакторе. Настройки цвета берутся из «В печать».</p>';
  for(const k of ['width','height','spine','left','right','bleed','margin','marks','folds']){
   const el=$('#jk-'+k);
   if(el.type==='checkbox')el.checked=s[k];
   bind('jk-'+k,s,k)
  }
  click('#jkBookSize',()=>{[s.width,s.height]=jacketBookSize(active);show('format')})
 }
 function typography(){
  const ids=Object.keys(jacketLabels).filter(k=>partList().some(([key])=>k.replace('Note','')===key));
  if(!ids.includes(side))side='front';
  const v=s.text[side],spine=side==='spine';
  const weights=()=>typeFiles.filter(f=>f.family===v.font).sort((a,b)=>a.weight-b.weight).map(f=>[f.weight,fontWeightName(f)]);
  const num=(k,t,min,max,step)=>fieldNum('jkT-'+k,t,v[k],min,max,step);
  formEl.innerHTML=select('jkBlock','Блок',ids.map(k=>[k,jacketLabels[k]]),side)+
   '<textarea id="jkCopy" rows="3" maxlength="10000" placeholder="Введи текст" aria-label="Текст обложки"></textarea>'+
   row(select('jkT-font','Шрифт',families.map(f=>[f,f]),v.font),select('jkT-weight','Начертание',weights(),faceFor(v.font,v.weight).weight))+
   fontPickerMarkup('jkLoadFont','Свой шрифт')+
   row(num('size','Кегль, пт',2,700),...(spine?[]:[num('leading','Интерлиньяж, %',65,300,1)]),num('tracking','Трекинг, %',-12,80))+
   row(fieldInk('jkT-ink','Цвет',v.ink),select('jkT-align','Выравнивание',[['left','По левому краю'],['center','По центру'],['right','По правому краю']],v.align))+
   (spine?check('jkReverse','Читать снизу вверх',s.reverse):'')+
   row(num('width','Ширина, %',5,100,1),num('x','Позиция X, %',0,100,1),num('y','Позиция Y, %',0,100,1))+
   '<p id="jkActual"></p><p>Текст умещается автоматически. Положение задаётся в свободном пространстве. Для сдвига по X уменьши ширину рамки.</p>';
  $('#jkCopy').value=v.text;
  $('#jkBlock').onchange=e=>{side=e.target.value;show('text')};
  bind('jkCopy',v,'text');
  for(const k of ['weight','size','leading','tracking','ink','align','width','x','y'])bind('jkT-'+k,v,k);
  bind('jkT-font',v,'font',()=>{v.weight=faceFor(v.font,v.weight).weight;$('#jkT-weight').innerHTML=opts(weights(),v.weight)});
  bindFontPicker('jkLoadFont',()=>side==='front'?'head':'body',face=>{
   v.font=face.family;v.weight=face.weight;
   $('#jkT-font').innerHTML=opts(families.map(f=>[f,f]),v.font);
   $('#jkT-weight').innerHTML=opts(weights(),v.weight);next()
  });
  if(spine){$('#jkReverse').checked=s.reverse;bind('jkReverse',s,'reverse')}
 }
 function art(){
  const locations=[['wrap','Вся обложка'],...partList()];
  if(!locations.some(([key])=>key===place))place='wrap';
  const p=s.photos[place];
  formEl.innerHTML='<h3>Фон</h3>'+
   row(fieldInk('jk-paper','Бумага',s.paper),fieldInk('jk-spineInk','Корешок',s.spineInk),fieldInk('jk-tint','Линии',s.tint))+
   (s.spine?check('jk-continuous','Без плашки на корешке',s.continuous):'')+
   row(select('jk-motif','Графика',[['off','Без графики'],['route','Траектории'],['pleat','Складки']],s.motif),fieldNum('jk-density','Число линий',s.density,4,96,1))+
   '<h3>Фотография</h3>'+
   select('jkPlace','Расположение',locations,place)+
   '<input hidden id="jkFile" type="file" accept="image/jpeg,image/png,image/webp,image/avif">'+
   row('<button type="button" class="soft" id="jkAdd">'+icon('photo',16)+(p?'Заменить':'Загрузить фото')+'</button>',...(p?['<button type="button" class="soft" id="jkRemove">Убрать фото</button>']:[]))+
   (p?select('jkP-fit','Кадрирование',[['cover','Заполнить'],['inside','Вписать']],p.fit)+
    row(fieldNum('jkP-zoom','Масштаб, %',p.zoom,100,450,1),fieldNum('jkP-x','Фокус X, %',p.x,0,100,1),fieldNum('jkP-y','Фокус Y, %',p.y,0,100,1)):'')+
   '<p>Можно положить одну фотографию на всю обложку или загрузить свою для каждой части. Убери плашку, чтобы продлить рисунок через корешок. В PDF используется полное разрешение фотографии.</p>';
  if(s.spine){
   const toggle=$('#jk-continuous');
   toggle.checked=s.continuous;$('#jk-spineInk').disabled=s.continuous;
   bind('jk-continuous',s,'continuous',()=>{$('#jk-spineInk').disabled=s.continuous})
  }
  for(const k of ['paper','spineInk','tint','motif','density'])bind('jk-'+k,s,k);
  $('#jkPlace').onchange=e=>{place=e.target.value;show('art')};
  if(p){
   for(const k of ['fit','x','y','zoom'])bind('jkP-'+k,p,k);
   click('#jkRemove',()=>{delete s.photos[place];show('art')})
  }
  click('#jkAdd',()=>{$('#jkFile').value='';$('#jkFile').click()});
  $('#jkFile').onchange=async e=>{
   const file=e.target.files?.[0],dest=place;if(!file||busy||loading)return;
   loading=true;state();status.textContent='Читаю фотографию…';
   try{
    const raw=new Uint8Array(await file.arrayBuffer());
    const image=await assetFromBytes(raw);
    if(!here())return;
    const id='img'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);
    staged[id]=image;bytes[id]=raw;s.photos[dest]={asset:id,fit:'cover',x:50,y:50,zoom:100};
    if(section==='art')show('art');else next()
   }catch{if(here())status.textContent='Не удалось открыть изображение. Попробуй PNG, WebP или JPEG.'}
   finally{loading=false;if(here())state()}
  }
 }
 function show(nextTab){
  section=nextTab;
  for(const b of root.querySelectorAll('[data-jk-tab]'))b.classList.toggle('chosen',b.dataset.jkTab===section);
  if(section==='format')format();else if(section==='text')typography();else art();
  $('#jkScroll').scrollTop=0;next()
 }
 function commit(){
  const next=jacketSettings(s);
  if(JSON.stringify(next)===JSON.stringify(jacketProfile))return;
  record();
  for(const {asset} of Object.values(next.photos))if(staged[asset]){assets[asset]=staged[asset];assetData[asset]=bytes[asset]}
  jacketProfile=next
 }
 save.onclick=()=>{if(!busy&&!loading){commit();modal.close();notify('Обложка добавлена в проект')}};
 exportBtn.onclick=async()=>{
  if(busy||loading)return;
  cancelAnimationFrame(raf);paint();if(currentResult.errors.length)return;
  busy=true;state();status.textContent='Собираю PDF…';
  try{
   const blob=await jacketPDF(s,assetMap(),pressProfile);
   if(!here())return;
   commit();download(blob,'Sdvig-Cover.pdf');status.textContent='PDF собран. Обложка сохранена в проекте.'
  }catch(e){if(here())status.textContent=e.message||'Не удалось собрать обложку.'}
  finally{busy=false;if(here())state()}
 };
 for(const b of root.querySelectorAll('[data-jk-tab]'))b.onclick=()=>show(b.dataset.jkTab);
 click('#jkGuides',e=>{visible=!visible;e.currentTarget.classList.toggle('active',visible);if(currentResult)overlay()});
 wrap.onclick=e=>{
  if(!currentResult||busy)return;
  const {box,parts}=currentResult.plan,bounds=wrap.getBoundingClientRect();
  if(!bounds.width||!bounds.height)return;
  const x=(e.clientX-bounds.left)*box.mw/bounds.width-box.gap;
  const r=parts.find(v=>x>=v.x&&x<=v.x+v.w);
  if(!r)return;
  if(section==='art'){place=r.key;show('art');return}
  const y=(e.clientY-bounds.top)*box.mh/bounds.height-box.gap;
  const hit=currentResult.scene.items.find(q=>q.type==='text'&&!q.angle&&q.jacketKey.startsWith(r.key)&&y>=q.y*box.bh&&y<=(q.y+q.h)*box.bh);
  side=hit?.jacketKey||r.key;show('text')
 };
 wrap.title='Нажми на часть обложки, чтобы выбрать её';
 const watcher=new ResizeObserver(resize);watcher.observe(space);
 modal.addEventListener('close',function stop(){
  if(here())return;
  modal.removeEventListener('close',stop);watcher.disconnect?.();cancelAnimationFrame(raf)
 });
 show('format')
}
