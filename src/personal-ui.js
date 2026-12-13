function elementPowerPanel(o){
 const u=current(),uid=o.liveId,group=!!o.para11,art=o.art11;
 const standalone=!art&&!group&&(!uid||o.erase==='none'||!o.follow||o.itemPower!=null||
  objects().includes(o)&&!powerOwner(u,uid).itemPower?.[uid]);
 const key=group?pinKey(uid):uid,owner=powerOwner(u,uid);
 const side=art?+art.split('-')[2]:itemSide(u,o);
 const parent=!group&&!standalone&&pinKey(uid)!==uid?itemLevel(u,uid,true):null;
 const pageLevel=pageStyle(u,side).power,base=parent??pageLevel;
 const origin=owner.itemPower?.[key]?.base??owner.itemPower?.[pinKey(uid)]?.base??pageLevel;
 const inherit=parent!=null?'абзаца':u.spread&&!sideVisible(u,spreadParts(u)?.[side])?'разворота':'страницы';
 const own=()=>art?u.work11?.art?.[art]?.power:standalone?o.itemPower:owner.itemPower?.[key]?.level;
 const title=group?({head:'заголовка',note:'подписи',folio:'колонтитула'}[o.liveRole]||'абзаца'):
  art?'элемента':o.kind==='image'?(o.asset||uid?'фото':'фрагмента'):o.liveRole==='accent'?'акцента':uid?'строки':'текста';
 const panel=document.createElement('div');
 panel.id='localLevel';
 panel.innerHTML='<div class="row"><label for="itemPower">Смелость '+title+'</label>'+
  '<label class="num12"><input id="itemNumber" type="number" min="0" max="200" step="0.1" aria-label="Смелость '+title+' в процентах">%</label></div>'+
  '<input type="range" id="itemPower" min="0" max="200" step="0.1" value="'+(own()??base)+'">'+
  '<div class="row"><small id="itemSource"></small><button type="button" class="link" id="itemInherit">'+icon('reset',13)+'Сбросить</button></div>';
 $('#properties').insertBefore(panel,$('#props'));
 const dial=$('#itemPower'),number=$('#itemNumber'),reset=$('#itemInherit');
 function sync(){
  const value=own()??base;
  dial.value=number.value=value;rangeFill(dial);
  reset.hidden=own()==null;
  reset.title='Вернуть смелость '+inherit+' · '+base+'%';
  $('#itemSource').textContent=own()==null?'Как у '+inherit:'Своя · у '+inherit+' '+base+'%'
 }
 function set(value){
  if(art){
   const patch=articlePatch11(o);
   if(value!=null){patch.power=value;patch.powerBase??=pageLevel}
   else{
    delete patch.power;delete patch.powerBase;
    if(!Object.keys(patch).length)delete u.work11.art[art];
    if(!Object.keys(u.work11.art).length)delete u.work11.art
   }
  }else if(standalone){
   keepObject(o);
   if(value!=null){o.itemPower=value;o.itemBase??=pageLevel}else{delete o.itemPower;delete o.itemBase}
  }else if(value!=null)(owner.itemPower??={})[key]={level:value,base:origin};
  else{
   delete owner.itemPower[key];
   if(!Object.keys(owner.itemPower).length)delete owner.itemPower
  }
  if(!art)markEdit11(o);
  sync();delete buffer.frozen;
  if(standalone){markBox(o);return}
  if(art)return;
  cancelAnimationFrame(inspectorState11.paint);
  inspectorState11.paint=requestAnimationFrame(()=>{
   if(!objectMode||selection!==o||!buffer)return;
   if(group)return refreshParagraph11(o);
   targets=spreadTargets().filter(t=>t.w>0&&t.h>0).sort((a,b)=>a.w*a.h-b.w*b.h);
   const t=targets.find(q=>q.liveId===uid);
   if(t&&!objects().includes(o)){
    const {x,y,w,h}=t;
    Object.assign(o,{x,y,w,h,source:{x,y,w,h}});propPosition();markBox(o)
   }
  })
 }
 sync();
 slider(dial,set);
 function commit(value){
  if(lockedObject(o)||selection!==o||current()!==u||own()===value){sync();return}
  record();set(value);requestPaint()
 }
 number.onchange=()=>number.value===''?sync():commit(Math.round(clamp(+number.value,0,200)*10)/10);
 number.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();number.blur()}};
 reset.onclick=()=>commit(undefined)
}

function paperSampleColor(u,j){
 const s=pageStyle(u,j);
 return pageColor(u,j)||livePaper(s!==u.s&&s.paper==='white'?u.s:s)
}
function syncPaperDot(u){
 const dot=$('#paperDot');
 if(!dot)return;
 const a=paperSampleColor(u,0),b=u.spread?paperSampleColor(u,1):a;
 dot.style.background=a===b?a:'linear-gradient(90deg,'+a+' 50%,'+b+' 50%)'
}
function paperHex(value){
 const s=value.trim().replace(/^#/,'');
 return /^(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(s)?inkHex('#'+s):''
}
function pageBackgroundDialog(fromGallery=false){
 const u=current();
 if(!u)return;
 const pick=selectedJobs(),book=units.map((u,i)=>({u,i}));
 const scopes=[['here',(u.spread?'Разворот ':'Страница ')+leafLabel(index)]];
 if(pick.length)scopes.push(['pick','Выбранные страницы · '+pickedCount()]);
 scopes.push(['book','Вся книга · '+allLeaves().length+' стр.']);
 const palette=['#ffffff','#faf7ef','#f1e9da','#e7e7e5','#e6eef8','#e2ebdf','#eee8fc','#fbe4e6','#ede24b','#f55235','#543af0','#19191b'];
 const initial=fromGallery&&pick.length?'pick':'here';
 const sides=[['0','Левая'],['both','Разворот'],['1','Правая']];
 const focused=focusSide??(objectMode&&selection&&u.spread?itemSide(u,selection):null);
 let side=focused==null?'both':String(focused);
 let draft=new Map(),version=0,frame;
 form('Фон страницы',select('bgScope','Применить к',scopes,initial)+
  '<div class="switch" id="bgSides">'+sides.map(([id,name])=>'<button type="button" data-bg-side="'+id+'">'+name+'</button>').join('')+'</div>'+
  '<div id="bgPreview"><img id="bgSample" alt="Предпросмотр фона страницы"></div>'+
  '<div id="bgPalette">'+palette.map(c=>'<button type="button" data-bg="'+c+'" style="background:'+c+'" aria-label="Цвет '+c+'" title="'+c+'"></button>').join('')+'</div>'+
  '<div id="bgFields"><input type="color" id="bgColor" aria-label="Выбрать цвет фона"><input id="bgHex" type="text" maxlength="7" placeholder="HEX" aria-label="Цвет фона HEX" spellcheck="false">'+
  '<button id="bgClear" class="soft" type="button" title="Сбросить фон до цвета бумаги">'+icon('reset',15)+'Цвет бумаги</button></div>'+
  '<p id="bgHint" role="status"></p>','Применить',()=>{
   if(!valid())return;
   if(!draft.size){modal.close();return}
   const jobs=targetsForScope();
   if(!jobs.length){notify('Страницы защищены от изменений');return}
   if(scope.value!=='here'&&typeof versionCheckpoint==='function')versionCheckpoint('Фон страниц');
   record();
   for(const job of jobs)apply(job.u,job);
   modal.close();
   if(view==='edit'){
    syncPaperDot(u);if(buffer)delete buffer.frozen;requestPaint();
    renderList()
   }else gallery()
  });
 modal.classList.add('bgDialog');
 const scope=$('#bgScope'),well=$('#bgColor'),hex=$('#bgHex'),preview=$('#bgSample'),hint=$('#bgHint');
 const targetsForScope=()=>({here:[book[index]],book,pick})[scope.value].filter(job=>!isUnitLocked(job.u));
 function apply(v,job){
  for(const [j,color] of draft)setPageColor(v,j==='both'?job.side:+j,color)
 }
 function sample(){
  const job=targetsForScope()[0]||book[index];
  const v={...job.u,prev:job.u.prev?.map(c=>({...c}))};
  apply(v,job);
  return {v,job}
 }
 function repaint(){
  const stamp=++version;
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(async()=>{
   if(!modal.open||!preview.isConnected)return;
   try{
    const {v,job}=sample(),buf=await prepare(v,job.i,820);
    if(stamp!==version||!preview.isConnected||!modal.open)return;
    const image=material(buf,v,820);
    preview.src=jpegThumb(image,820,660)
   }catch(err){console.warn(err)}
  })
 }
 function valid(){
  const ok=!!paperHex(hex.value)||!hex.value&&hex.placeholder==='Разные цвета';
  hex.setAttribute('aria-invalid',String(!ok));
  const jobs=targetsForScope();
  $('#modal button[type=submit]').disabled=!ok||!jobs.length||!draft.size;
  hint.textContent=!ok?'Введи 3 или 6 цифр HEX, например #F1E9DA.':!jobs.length?'Все страницы защищены.':
   scope.value==='here'?'На тёмном фоне основной текст станет светлым.':'Показана первая доступная страница. Защищённые страницы останутся без изменений.';
  return ok
 }
 function sync(editing=false){
  const {v,job}=sample();
  const local=scope.value==='here'&&v.spread;
  $('#bgSides').hidden=!local;
  $$('[data-bg-side]').forEach(b=>{
   const active=side===b.dataset.bgSide;
   b.classList.toggle('chosen',active);b.setAttribute('aria-pressed',String(active))
  });
  const j=local&&side!=='both'?+side:job.side??0;
  const c=paperSampleColor(v,j);
  const mixed=job.side==null&&v.spread&&(!local||side==='both')&&paperSampleColor(v,1)!==c;
  well.value=c;
  if(!editing){hex.value=mixed?'':c.toUpperCase();hex.placeholder=mixed?'Разные цвета':'HEX'}
  $$('[data-bg]').forEach(b=>b.setAttribute('aria-pressed',String(!mixed&&b.dataset.bg===c)));
  valid();repaint()
 }
 function choose(c,editing=false){
  const j=scope.value==='here'&&u.spread?side:'both';
  if(j==='both')draft.clear();
  draft.set(j,c);
  sync(editing)
 }
 scope.onchange=()=>{draft.clear();sync()};
 $$('[data-bg-side]').forEach(b=>b.onclick=()=>{side=b.dataset.bgSide;sync()});
 $$('[data-bg]').forEach(b=>b.onclick=()=>choose(b.dataset.bg));
 well.oninput=()=>choose(well.value);
 hex.oninput=()=>{const c=paperHex(hex.value);if(c)choose(c,true);else valid()};
 hex.onchange=()=>{const c=paperHex(hex.value);if(c)hex.value=c.toUpperCase()};
 $('#bgClear').onclick=()=>choose(null);
 sync()
}
click('#pageBg',()=>pageBackgroundDialog());
function uniformSides(u){
 return u.spread&&focusSide==null?[0,1]:[u.spread?focusSide:0]
}
function syncUniformBody(u){
 const btn=$('#uniformBody');
 if(!btn||!u)return;
 const sides=uniformSides(u),on=sides.filter(j=>uniformMode(u,j)).length;
 const active=sides.length===2?sides.every(j=>uniformMode(u,j)==='spread'):!!on;
 const scope=sides.length===2?'на развороте':u.spread?(sides[0]?'на правой странице':'на левой странице'):'на странице';
 btn.setAttribute('aria-pressed',active?'true':on?'mixed':'false');
 btn.title=(active?'Вернуть исходные кегли ':'Выровнять кегль основного текста ')+scope;
 btn.disabled=isUnitLocked(u)
}
click('#uniformBody',()=>{
 const u=current();
 if(!u||isUnitLocked(u))return;
 const sides=uniformSides(u),off=$('#uniformBody').getAttribute('aria-pressed')==='true';
 if(objectMode)activateObjects(false);
 record();
 for(const j of sides)setUniform(u,j,off?null:sides.length===2?'spread':'page');
 syncUniformBody(u);if(buffer)delete buffer.frozen;
 requestPaint();
 notify(off?'Исходные кегли восстановлены':'Основной текст выровнен по меньшему кеглю. Заголовки и подписи сохранены.')
});

// Independent page controls remain visible when the reading layouts are off.
function syncPointControls(u){
 const row=$('#sizeFields12'),note=$('#sizeNote12');
 if(!row)return;
 const sides=u.spread?[0,1]:[0],layout=String(sides.length);
 if(row.dataset.columns!==layout){
  row.dataset.columns=layout;
  row.innerHTML=sides.map(j=>{
   const side=u.spread?(j?'Правая':'Левая'):'Страница';
   return '<div><label class="checks"><input type="checkbox" id="sizeOn'+j+'">'+side+'</label>'+
    '<input type="number" aria-label="Кегль в пунктах · '+side+'" min="4" max="96" step=".5" id="sizePt'+j+'"></div>'
  }).join('');
  for(const j of sides){
   const input=$('#sizePt'+j),check=$('#sizeOn'+j);
   let started=false;
   const set=pt=>{
    const u=current();
    if(!u||!buffer||isUnitLocked(u))return;
    if(!started)record();
    setUniform(u,j,pt?'page':null);setPagePoint(u,j,pt);
    check.checked=!!pt;syncUniformBody(u);delete buffer.frozen;requestPaint()
   };
   check.onchange=()=>{started=false;set(check.checked?+input.value||13:null);started=false};
   input.oninput=()=>{
    if(!input.value||+input.value<4||+input.value>96)return;
    set(+input.value);started=true
   };
   const finish=()=>{
    const n=pagePoint(current(),j)||readingStyle(current(),j).bodyPt||13;
    input.value=n;started=false
   };
   input.onblur=finish;input.onkeydown=e=>{if(e.key==='Enter')input.blur()}
  }
 }
 const feedback=[];
 for(const j of sides){
  const check=$('#sizeOn'+j),input=$('#sizePt'+j);
  const size=pagePoint(u,j),s=readingStyle(u,j);
  check.checked=!!size;
  if(input!==document.activeElement)input.value=size||s.bodyPt||13;
  check.disabled=input.disabled=isUnitLocked(u);
  const actual=buffer?.readReport?.find(r=>(r.side??0)===j);
  if(size&&actual?.pt<size-.05)feedback.push((u.spread?(j?'Справа ':'Слева '):'')+readingPt(actual.pt)+' после подгонки');
  else if(size&&buffer&&!actual)feedback.push((u.spread?(j?'Справа ':'Слева '):'')+'нет свободного набора')
 }
 note.textContent=feedback.join(' · ')||'Основной текст и подписи. Заголовки и закреплённые строки сохранят размер.';
 note.classList.toggle('sizeAlert',!!feedback.length)
}
