// The editor guides are DOM overlays. Neither the PDF nor PNG renderer sees them.
function pressSafeAreas(p,cfg){
 const {box:b,fold}=p;
 if(!fold)return [[b.safe.left,b.safe.top,b.width-b.safe.left-b.safe.right,b.height-b.safe.top-b.safe.bottom]];
 const m=pts(cfg.margin),k=pts(cfg.spine);
 return [[m,m,fold-m-k,b.height-2*m],[fold+k,m,b.width-fold-k-m,b.height-2*m]]
}
function pressGuides(){
 const el=$('#pressGuides'),u=current(),cfg=pressProfile;
 if(!el)return;
 el.hidden=!u||!cfg?.show;
 if(el.hidden){el.innerHTML='';return}
 const {w,h}=dimensions(u),plan=pressPlan([{u,i:index}],cfg);
 const boxes=[];
 function area(name,x,y,a,b){
  if(a>0&&b>0)boxes.push('<i class="'+name+'" style="left:'+x*100/w+'%;top:'+y*100/h+'%;width:'+a*100/w+'%;height:'+b*100/h+'%"></i>')
 }
 for(const p of plan){
  const b=p.box;
  area('pressTrimLine',b.offset,0,b.width,b.height);
  for(const [x,y,a,h] of pressSafeAreas(p,cfg))area('pressSafeLine',b.offset+x,y,a,h)
 }
 el.innerHTML=boxes.join('')
}
function pressJobs(scope){
 if(scope==='selected')return selectedJobs();
 if(scope==='side'&&sideTarget())return [{u:current(),i:index,side:focusSide}];
 if(scope==='saved')return saved;
 return units.map((u,i)=>({u,i})).filter(({u,i})=>scope==='all'||(scope==='edited'?changed(u):i===index))
}
function pressProtected(jobs,protect){
 const use=u=>({...u,s:{...u.s,protectPhotos:true},prev:u.prev?.map(use),halves:u.halves?.map(use)});
 return protect?jobs.map(j=>({...j,u:use(j.u)})):jobs
}
function pressDialog(requested){
 if(!units.length)return;
 let cfg=pressSettings(pressProfile),busy=false,ready=null,proof=null,seq=0,previewSeq=0,previewTimer,zoomed=false,trimmed=false,active=0;
 let jobs=[],plan=[],tab='layout',before=null;
 const edited=units.filter(changed).length;
 const modes=[['all','Вся книга'],['current',current().spread?'Текущий разворот':'Текущий лист'],
  ...(pickedCount()?[['selected','Выбранные страницы · '+pickedCount()]]:[]),
  ...(sideTarget()?[['side',focusSide?'Правая полоса':'Левая полоса']]:[]),
  ...(edited?[['edited','Только изменённые']]:[]),...(saved.length?[['saved','Сохранённые варианты']]:[])];
 const initial=modes.some(m=>m[0]===requested)?requested:view==='saved'&&saved.length?'saved':pickedCount()&&view==='grid'?'selected':'all';
 const tick=(k,t)=>check('pp-'+k,t,cfg[k]);
 const value=(k,t,low=0,high=30)=>field('pp-'+k,t,'<input id="pp-'+k+'" type="number" step="'+(k==='minPpi'?1:.1)+'" min="'+low+'" max="'+high+'" value="'+cfg[k]+'">');
 const row=(...a)=>'<div class="ppRow">'+a.join('')+'</div>';
 const sub=t=>'<h3>'+t+'</h3>';
 const settings=select('ppScope','Что печатать',modes,initial)+
 row(select('ppSplit','Выпуск PDF',[['yes','По полосам'],['no','Целые листы']],cfg.split?'yes':'no'),select('ppFirst','Первая полоса',[['right','Справа'],['left','Слева']],cfg.firstRight?'right':'left'))+
 '<div id="ppWide">'+tick('wide','Делить широкие листы пополам')+'<p>Для одиночного альбомного листа выключи деление. Собранные пары останутся раздельными.</p></div>'+
 '<div class="row ppBleedTitle">'+sub('Вылеты, мм')+'<button id="ppLock" class="link" type="button"></button></div>'+
 row(value('top','Верх'),value('bottom','Низ'),value('outer','Снаружи'),value('inner','Внутри'))+
 tick('fill','Заполнять вылеты')+tick('marks','Метки реза за вылетами')+
 sub('Безопасные поля, мм')+row(value('margin','По краям',0,100),value('spine','У корешка',0,100))+
 tick('show','Показывать поля в редакторе')+
 '<p>Линии разметки в PDF не попадут. Поля помогают проверить вёрстку и не сдвигают текст.</p>';
 const extras=sub('Цветовой профиль')+select('ppColour','Режим вывода',[['plain','Обычный PDF · исходные цвета'],['rgb','PDF/X-4 · оставить RGB'],['cmyk','PDF/X-4 · перевести RGB в CMYK']],cfg.colourMode||'plain')+
 '<div id="ppIccPanel" hidden><div id="ppIccName"></div><div class="row"><button type="button" class="soft" id="ppIccOpen">'+icon('open',15)+'Загрузить ICC</button><button type="button" class="link" id="ppIccRemove">Убрать</button></div>'+
 '<input type="file" hidden id="ppIccFile" accept=".icc,.icm,application/vnd.iccprofile"><p id="ppIccHelp"></p><p role="alert" id="ppIccError" hidden></p></div>'+
 sub('Пороги проверки')+row(value('minPt','Кегль текста, пт',1,30),value('minPpi','Фото, ppi',50,1200))+
 '<p>Для основного текста проверяем кегль, поля, обрезку и подстановку знаков. У фото учитываем размер на полосе. Декоративные надписи пропускаем.</p>'+
 sub('Цвет и фотографии')+tick('black','Чёрный текст в одну краску · 100% K')+
 '<p>Применяется к почти чёрному нейтральному тексту, набранному в редакторе. При переводе в CMYK цветные фото и графика тоже преобразуются.</p>'+
 tick('protect','Отключить эффекты цвета на фото')+tick('clear','Печатать кальку без подложки')+
 sub('Параметры файла')+
 '<p>Встроенные шрифты для набора, сжатие фото без повторного JPEG. Растровые эффекты до 300 ppi и 5200 пикселей по длинной стороне.</p>'+
 '<p>Вылеты продолжают фон и объекты у края. У фото, исходных PDF и растровых страниц край может отражаться. Проверь рисунок у линии реза.</p>'+
 '<p>Для PDF/X-4 нужен выходной ICC-профиль CMYK от типографии. Перед тиражом проверь файл во внешнем валидаторе. Превью на экране не является цветопробой.</p>';
 showDialog('Подготовка к печати',
 '<section id="pressPanel"><div id="ppPreview">'+
 '<div class="row ppNav"><div><button type="button" class="icon" id="ppPrev" aria-label="Назад">'+icon('left')+'</button><input id="ppPage" type="number" min="1" value="1" aria-label="Лист PDF"><span id="ppCount"></span><button class="icon" id="ppNext" type="button" aria-label="Вперёд">'+icon('right')+'</button></div>'+
 '<div><button type="button" id="ppTrim" class="link" aria-pressed="false">После реза</button><button id="ppZoom" type="button" class="icon" title="Увеличить превью">'+icon('expand')+'</button></div></div>'+
 '<div id="ppStage"><div id="ppCenter"><div id="ppPaper"><img id="ppThumb" alt="Полоса PDF"><svg id="ppOverlay" aria-hidden="true"></svg></div></div><span id="ppWait" hidden>Готовлю просмотр…</span></div>'+
 '<div class="ppLegend"><span>Вылет</span><span>Обрез</span><span>Безопасное поле</span><button type="button" class="link" id="ppVisibility">Скрыть</button></div>'+
 '<div id="ppSizes"></div></div>'+
 '<div id="ppRight"><div class="switch" id="ppTabs"><button data-pp-tab="layout">Формат</button><button data-pp-tab="detail">Дополнительно</button><button data-pp-tab="notes">Проверка</button></div>'+
 '<div id="ppScroll"><fieldset id="ppSetup"><section class="form" id="pp-layout">'+settings+'</section><section class="form" hidden id="pp-detail">'+extras+'</section></fieldset><div id="pp-notes" hidden></div></div>'+
 '<p id="ppStatus" role="status" aria-live="polite"></p><progress id="ppProgress" value="0" hidden></progress>'+
 '<div id="ppFoot"><button type="button" id="ppRemember" class="soft">Применить</button><button type="button" id="ppBuild" class="accent">Проверить и собрать</button></div>'+
 '</div></section>',true);
 modal.classList.add('pressDialog');
 if(typeof stockActive==='function'&&units.some(stockActive)){
  const info=document.createElement('button');info.className='soft';info.type='button';
  info.textContent='Вклейки, раскладушки и высечки → Макет книги';
  info.style.cssText='white-space:normal;text-align:left;color:var(--p);padding:9px 11px';
  info.onclick=()=>openStock();$('#pp-layout').prepend(info)
 }
 const root=$('#pressPanel'),scope=$('#ppScope'),box=$('#ppPaper'),stage=$('#ppStage'),img=$('#ppThumb'),overlay=$('#ppOverlay'),status=$('#ppStatus'),bar=$('#ppProgress'),notes=$('#pp-notes'),build=$('#ppBuild'),remember=$('#ppRemember'),setup=$('#ppSetup');
 const attached=()=>modal.open&&root.isConnected;
 let lock=['bottom','outer','inner'].every(k=>cfg[k]===cfg.top),visible=true;
 const bleeds=['top','bottom','outer','inner'];
 const find=k=>$('#pp-'+k);
 for(const k of Object.keys(cfg))if(typeof cfg[k]==='boolean'&&find(k))find(k).checked=cfg[k];
 function syncLock(){
  $('#ppLock').textContent=lock?'Вместе':'Раздельно';
  $('#ppLock').title=lock?'Настроить каждую сторону':'Связать все стороны';
  $('#ppLock').setAttribute('aria-pressed',String(lock));$('#ppLock').classList.toggle('active',lock)
 }
 function read(k){
  if(lock&&bleeds.includes(k)&&find(k).value!=='')for(const a of bleeds)find(a).value=find(k).value;
  const next={...cfg,colourMode:$('#ppColour').value,split:$('#ppSplit').value==='yes',firstRight:$('#ppFirst').value==='right'};
  for(const key of Object.keys(next)){
   const el=find(key);
   if(el)next[key]=typeof cfg[key]==='boolean'?el.checked:el.value===''?cfg[key]:+el.value
  }
  cfg=pressSettings(next)
 }
 function colourHint(){
  const panel=$('#ppIccPanel');
  panel.hidden=!cfg.colourMode;
  $('#ppIccName').textContent=cfg.icc?cfg.iccName:'Выбери профиль типографии';
  $('#ppIccRemove').hidden=!cfg.icc;
  $('#ppIccHelp').textContent=cfg.colourMode==='cmyk'?
   'Цветные объекты редактора и фото преобразуются из sRGB по таблице ICC. Подходят профили с таблицами LUT8 и LUT16. Уже заданные CMYK и серый сохраняются.':
   'Профиль CMYK встраивается в OutputIntent. Цвет RGB без профиля получает sRGB. Преобразование выполняется при выводе в типографии.'
 }
 function apply(){
  if(JSON.stringify(cfg)===JSON.stringify(pressProfile))return;
  record();pressProfile={...cfg};pressGuides()
 }
 function forget(){
  noteFilter='all';
  const old=proof;proof=null;ready=null;
  if(old)old.close().catch(()=>{})
 }
 function busyMode(on){
  busy=on;bar.hidden=!on;setup.disabled=on;
  remember.disabled=on;
  build.textContent=on?'Отменить сборку':ready?'Скачать PDF':'Проверить и собрать';
  remember.textContent=ready?'Отчёт TXT':'Применить'
 }
 function section(name){
  tab=name;
  for(const b of $$('[data-pp-tab]')){
   const on=b.dataset.ppTab===name;
   b.classList.toggle('chosen',on);b.setAttribute('aria-pressed',String(on));
   $('#pp-'+b.dataset.ppTab).hidden=!on
  }
  setup.hidden=name==='notes';$('#ppScroll').scrollTop=0
 }
 let noteFilter='all';
 function showNotes(){
  const allNotes=ready?ready.press.issues:pressNotes(plan,cfg);
  const list=allNotes.filter(v=>noteFilter==='all'||v.severity===noteFilter);
  const audit=ready?.press.audit;
  const filters=[['all','Все'],['error','Ошибки'],['warn','Проверить'],['info','Справка']];
  const filterBar=allNotes.length?'<div class="ppFilters">'+filters.map(([id,label])=>{
   const count=id==='all'?allNotes.length:allNotes.filter(v=>v.severity===id).length;
   return count?'<button type="button" data-pp-filter="'+id+'" aria-pressed="'+(noteFilter===id)+'">'+label+' · '+count+'</button>':''
  }).join('')+'</div>':'';
  const title=ready?(list.length?'Замечания · '+list.length:'Замечаний не найдено'):'Проверка макета';
  const hint=ready?'Нажми на замечание для просмотра листа. Расстояния до текста приблизительные.':'Проверь размеры и запусти сборку. Здесь появятся замечания по отдельным полосам.';
  notes.innerHTML='<h3>'+title+'</h3>'+(audit?'<div class="ppAudit"><b>Итоговый файл</b><p>'+escapeText(pressProofSummary(audit))+'</p><small>Проверены MediaBox, TrimBox, BleedBox и встраивание шрифтов.</small></div>':'')+
   '<p>'+hint+'</p>'+filterBar+
   list.map(v=>'<div class="ppAlert '+v.severity+'">'+(v.n?'<button class="ppIssue" type="button" data-pp-page="'+(v.n-1)+'"><b>Лист '+v.n+'</b> '+escapeText(v.message)+'</button>':'<div>'+escapeText(v.message)+'</div>')+
    (v.n&&scope.value!=='saved'?'<button type="button" class="link" data-pp-fix="'+v.i+'">К вёрстке '+icon('right',13)+'</button>':'')+'</div>').join('')+
    '<p>'+escapeText(printColourLabel(cfg))+(cfg.colourMode?'. Перед тиражом проверь PDF/X во внешнем валидаторе и согласуй с типографией.':'. В файле возможны RGB и прозрачность.')+'</p>';
  for(const b of $$('[data-pp-filter]'))b.onclick=()=>{noteFilter=b.dataset.ppFilter;showNotes()};
  for(const b of $$('[data-pp-page]'))b.onclick=()=>turn(+b.dataset.ppPage);
  for(const b of $$('[data-pp-fix]'))b.onclick=()=>{
   cfg.show=true;apply();modal.close();onlyPicked=false;index=+b.dataset.ppFix;changeView('edit')
  }
  $('[data-pp-tab="notes"]').textContent=ready&&allNotes.length?'Проверка · '+allNotes.length:'Проверка'
 }
 function sizeBox(){
  const b=plan[active]?.box;if(!b)return;
  const w=trimmed?b.width:b.mw,h=trimmed?b.height:b.mh;
  const z=Math.min((stage.clientWidth-38)/w,(stage.clientHeight-34)/h)*(zoomed?2.4:1);
  if(z>0){box.style.width=w*z+'px';box.style.height=h*z+'px'}
  img.style.width=b.mw/w*100+'%';img.style.height=b.mh/h*100+'%';
  img.style.left=(trimmed?-100*b.x/w:0)+'%';img.style.top=(trimmed?-100*(b.gap+b.bleed.top)/h:0)+'%';
 }
 const resize=new ResizeObserver(sizeBox);resize.observe(stage);
 function guides(p){
  const b=p.box,y=b.gap+b.bleed.top;
  overlay.setAttribute('viewBox','0 0 '+b.mw+' '+b.mh);
  const line=(x,y,w,h,color,dash=false)=>w>0&&h>0?'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="none" vector-effect="non-scaling-stroke" stroke="'+color+'" stroke-width="1" '+(dash?'stroke-dasharray="5 3"':'')+'/>':'';
  overlay.innerHTML=visible&&!trimmed?line(b.gap,b.gap,b.bw,b.bh,'#e54e55')+line(b.x,y,b.width,b.height,'#5342ff')+pressSafeAreas(p,cfg).map(([x,t,w,h])=>line(b.x+x,y+t,w,h,'#00a98a',true)).join(''):'';
  $('#ppSizes').innerHTML=[['После реза',b.width,b.height],['С вылетами',b.bw,b.bh],['Лист PDF',b.mw,b.mh]].map(([text,w,h])=>'<div><span>'+text+'</span><b>'+pressSize(w,h)+'</b></div>').join('')
 }
 // Before building, the proof is a light preview. Once built, the actual
 // output PDF is opened locally and used as the source for every preview.
 async function paint(id,p){
  let out;
  const edge=zoomed?2300:1180,still=()=>id===previewSeq&&attached();
  try{
   if(proof)out=(await proof.render(active,edge,{previewOnly:true})).canvas;
   else{
    const job=jobs[p.job],{u,i}=job,b=p.box,{w,h}=dimensions(u),k=edge/Math.max(b.mw,b.mh);
    if(before?.u!==u||before.edge!==edge){
     const buf=await prepare(u,i,Math.min(edge*1.5,2450));
     if(!still())return;
     const artwork=material(buf,u,Math.min(edge*1.5,2450),null,false,cfg.clear);
     before={u,edge,artwork}
    }
    const a=before.artwork;
    out=canvas(b.mw*k,b.mh*k);const g=out.getContext('2d');
    const top=b.gap+b.bleed.top;
    g.scale(k,k);g.fillStyle='white';g.fillRect(0,0,b.mw,b.mh);
    const tile=(x,y,dx,dy)=>{
     g.save();g.translate(x,y);g.scale(dx,dy);
     g.drawImage(a,b.offset/w*a.width,0,b.width/w*a.width,a.height,0,0,b.width,h);g.restore()
    };
    g.save();g.beginPath();g.rect(b.gap,b.gap,b.bw,b.bh);g.clip();
    if(cfg.fill){
     for(const dx of [-1,0,1])for(const dy of [-1,0,1])if(dx||dy)
      tile(b.x+(dx>0?2*b.width:0),top+(dy>0?2*h:0),dx?-1:1,dy?-1:1)
    }
    tile(b.x,top,1,1);g.restore();
    g.strokeStyle='#151515';g.lineWidth=.35;
    for(const [x,y,r,d] of b.marks){g.beginPath();g.moveTo(x,b.mh-y);g.lineTo(r,b.mh-d);g.stroke()}
   }
   if(still()){img.src=out.toDataURL('image/png');img.hidden=false;$('#ppWait').hidden=true}
  }catch(err){
   if(still())$('#ppWait').textContent='Не удалось показать лист. '+String(err.message||'').slice(0,110)
  }finally{if(out)out.width=out.height=1}
 }
 function turn(j){
  active=clamp(j,0,plan.length-1);
  const p=plan[active];if(!p)return;
  $('#ppPage').value=active+1;$('#ppPage').max=plan.length;
  $('#ppCount').textContent=' / '+plan.length+(proof?' · PDF':' · Эскиз');
  $('#ppPrev').disabled=!active;$('#ppNext').disabled=active===plan.length-1;
  guides(p);sizeBox();
  const id=++previewSeq;clearTimeout(previewTimer);
  $('#ppWait').textContent='Готовлю просмотр…';$('#ppWait').hidden=false;
  img.hidden=true;previewTimer=setTimeout(()=>paint(id,p),90)
 }
 function reset(k,first=false){
  if(busy)return;
  const old=plan[active];forget();read(k);colourHint();
  jobs=pressProtected(pressJobs(scope.value),cfg.protect);
  plan=pressPlan(jobs,cfg);
  if(k==='clear'||k==='protect')before=null;
  $('#ppWide').hidden=!cfg.split||!jobs.some(j=>j.u.spread&&!j.u.prev&&!j.u.right&&j.side==null);
  const chosen=first?index:old?.i;
  const i=plan.findIndex(p=>p.i===chosen&&(old?.part==null||old.part===p.part));
  turn(i<0?Math.max(0,plan.findIndex(p=>p.i===chosen)):i);
  busyMode(false);showNotes();
  const sizes=new Set(plan.map(({box:b})=>pressSize(b.width,b.height)));
  status.textContent='Листов в PDF · '+plan.length+(sizes.size>1?'   /   Разных форматов · '+sizes.size:'   /   '+(cfg.colourMode?'PDF/X-4':'Обычный PDF'))
 }
 async function create(){
  if(busy){seq++;busyMode(false);status.textContent='Сборка отменена';return}
  if(ready){download(ready.blob,cfg.colourMode?'Sdvig-X4-'+cfg.colourMode.toUpperCase()+'.pdf':'Sdvig-Print.pdf');return}
  if(!plan.length)return;
  if(pressNotes(plan,cfg).some(v=>v.code==='safeSize')){section('notes');status.textContent='Уменьши поля перед сборкой';return}
  if(cfg.colourMode)try{printColourProfile(cfg)}catch(e){
   status.textContent=e.message;section('detail');return
  }
  const id=++seq,alive=()=>id===seq&&attached();
  apply();busyMode(true);bar.value=0;bar.max=jobs.length;
  try{
   const result=await exportArt(jobs,cfg.split?'split':'pdf',300,cfg.clear,async(n,t)=>{
    if(!alive())throw Error('Отмена');
    bar.value=n;status.textContent=n===t?'Записываю PDF…':'Проверяю макеты · '+(n+1)+' / '+t;
    await nextFrame()
   },{press:cfg});
   if(!alive())return;
   if(cfg.colourMode){
    status.textContent='Готовлю PDF/X-4…';
    await nextFrame();
    result.blob=await printColourPDF(result.blob,cfg,(n,t)=>{
     if(!alive())throw Error('Отмена');
     if(n)status.textContent='Цветоделение CMYK · '+n+' / '+t
    });
    if(!alive())return
   }
   status.textContent='Проверяю поля, вылеты и шрифты в итоговом PDF…';
   const bytes=new Uint8Array(await result.blob.arrayBuffer());
   await pressProof(bytes,result.press);
   if(!alive())return;
   noteFilter='all';
   const preview=await PDFEngine.open(bytes);
   if(!alive()){await preview.close();return}
   proof=preview;ready=result;before=null;
   const problems=ready.press.issues.filter(v=>v.severity!=='info');
   status.textContent='PDF · '+plan.length+' л. · '+(result.blob.size/1048576).toFixed(1)+' МБ'+(problems.length?' · Проверь замечания':'');
   showNotes();section('notes');turn(active)
  }catch(err){
   if(alive())status.textContent='Сборка прервана. '+String(err.message||err).slice(0,180)
  }finally{if(alive())busyMode(false)}
 }
 for(const b of $$('[data-pp-tab]'))b.onclick=()=>section(b.dataset.ppTab);
 click('#ppPrev',()=>turn(active-1));click('#ppNext',()=>turn(active+1));
 $('#ppPage').onchange=e=>turn(Math.round(+e.target.value)-1);
 click('#ppZoom',()=>{zoomed=!zoomed;turn(active);stage.scrollLeft=(stage.scrollWidth-stage.clientWidth)/2;stage.scrollTop=(stage.scrollHeight-stage.clientHeight)/2});
 click('#ppTrim',e=>{
  trimmed=!trimmed;
  e.currentTarget.classList.toggle('active',trimmed);e.currentTarget.setAttribute('aria-pressed',String(trimmed));
  e.currentTarget.textContent=trimmed?'С вылетами':'После реза';
  $('#ppVisibility').disabled=trimmed;
  guides(plan[active]);sizeBox()
 });
 click('#ppVisibility',e=>{visible=!visible;e.currentTarget.textContent=visible?'Скрыть':'Показать';guides(plan[active])});
 click('#ppLock',()=>{lock=!lock;syncLock();if(lock)reset('top')});
 for(const e of [...setup.querySelectorAll('input,select')]){
  const k=e.id.slice(3);
  if(e.type==='number'){
   e.oninput=()=>reset(k);
   e.onchange=()=>{reset(k);for(const a of Object.keys(cfg))if(typeof cfg[a]==='number'&&find(a))find(a).value=cfg[a]}
  }else e.onchange=()=>reset(k)
 }
 const fileInput=$('#ppIccFile'),colourError=$('#ppIccError');
 click('#ppIccOpen',()=>{fileInput.value='';fileInput.click()});
 click('#ppIccRemove',()=>{
  delete cfg.icc;delete cfg.iccName;colourError.hidden=true;reset('icc')
 });
 fileInput.onchange=async()=>{
  const file=fileInput.files?.[0];
  if(!file||busy)return;
  colourError.hidden=true;
  try{
   if(file.size>32*1024*1024)throw Error('Размер ICC не должен превышать 32 МБ.');
   const bytes=new Uint8Array(await file.arrayBuffer());
   if(!attached()||busy)return;
   const item=printICC.parse(bytes);
   assetData[item.key]=bytes;cfg.icc=item.key;cfg.iccName=item.name;reset('icc')
  }catch(e){
   if(attached()){colourError.textContent=e.message;colourError.hidden=false}
  }
 };
 remember.onclick=()=>{
  if(ready){download(new Blob(['\uFEFF',pressReport(ready.press)],{type:'text/plain;charset=utf-8'}),'Sdvig-Check.txt');return}
  apply();modal.close();notify('Настройки печати сохранены в проекте')
 };
 build.onclick=create;
 modal.addEventListener('close',function cleanup(){
  if(attached())return;
  modal.removeEventListener('close',cleanup);resize.disconnect?.();clearTimeout(previewTimer);seq++;previewSeq++;before=null;forget()
 });
 syncLock();section(tab);reset('',true)
}
click('#pressOpen',()=>pressDialog());
