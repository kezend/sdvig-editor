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
 if(pick.length)scopes.push(['pick','Выбранные страницы · '+pickedFaces18()]);
 scopes.push(['book','Вся книга · '+pubIndex().faces.length+' стр.']);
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
// Both entry points edit the same property of the physical leaf. Choosing
// a size never changes a preset, reading mode, seed or the selected side.
function pointText13(pt){
 return Number.isFinite(pt)?String(+pt.toFixed(2)):''
}
function readPoint13(value){
 const text=String(value).trim().replace(',','.');
 if(!/^\d{1,2}(?:\.\d{0,2})?$/.test(text))return null;
 return +text>=1&&+text<=96?+text:null
}
function pointValue13(u,sides){
 const report=buffer?.pointReport13||[];
 const values=sides.map(j=>pagePoint(u,j)||report[j]?.min).filter(Number.isFinite);
 if(sides.length===1&&u.spread&&[0,1].every(j=>uniformMode(u,j)==='spread')&&!pagePoint(u,sides[0]))
  return pointValue13(u,[0,1]);
 return values.length?Math.min(...values):readingStyle(u,sides[0]).bodyPt||13
}
function pointHint13(u,sides){
 const report=buffer?.pointReport13;
 if(!report)return '';
 const warnings=[];
 for(const j of sides){
  if(!uniformMode(u,j))continue;
  const r=report[j],prefix=u.spread?(j?'Справа ':'Слева '):'';
  const message=!r?.min?'нет основного текста':r.condensed?'строки сжаты по ширине':r.overflow?'текст выходит за границу':r.crowded?'строки могут наложиться':'';
  if(message)warnings.push(prefix+message)
 }
 return warnings.join(' · ')
}
function syncUniformBody(u){
 const btn=$('#uniformBody'),field=$('#uniformPt13');
 if(!btn||!u)return;
 syncLeadingUI17(u);syncEdge20(u);syncFilters21();
 const sides=uniformSides(u),on=sides.filter(j=>uniformMode(u,j)).length;
 const active=sides.length===2?sides.every(j=>uniformMode(u,j)==='spread'):!!on;
 const mixed=!active&&!!on;
 const scope=sides.length===2?'на развороте':u.spread?(sides[0]?'на правой странице':'на левой странице'):'на странице';
 btn.setAttribute('aria-pressed',active?'true':mixed?'mixed':'false');
 btn.title=(active?'Вернуть исходные кегли ':'Один кегль ')+scope;
 btn.disabled=isUnitLocked(u);
 if(!field)return;
 field.disabled=btn.disabled;
 field.setAttribute('aria-label','Кегль в пунктах '+scope);
 if(field!==document.activeElement)field.value=mixed?'':pointText13(pointValue13(u,sides));
 const warning=pointHint13(u,sides);
 const hint=$('#uniformWarn13');
 hint.textContent=warning;hint.hidden=!warning;
 $('#uniformTool13').classList.toggle('alert13',!!warning);
 field.title=warning||'Кегль основного текста '+scope+' от 1 до 96 пт. Стрелки ↑ и ↓ меняют размер на 0,5 пт.'
}
function applyPoint13(sides,on,pt,remember=true){
 const u=current();
 if(!u||!buffer||isUnitLocked(u))return;
 if(objectMode)activateObjects(false);
 if(remember)record();
 writePagePoints13(u,sides,on,pt);
 delete buffer.frozen;
 syncPointControls(u);requestPaint()
}
function writePagePoints13(u,sides,on,pt){
 // Once a linked pair is edited on one side, the opposite page must
 // retain exactly the size it had before the link was broken.
 if(sides.length===1&&u.spread&&[0,1].every(j=>uniformMode(u,j)==='spread')){
  const other=1-sides[0],old=pagePoint(u,other)??(u===current()?buffer?.pointReport13?.[other]?.pt:null);
  setUniform(u,other,'page');setPagePoint(u,other,old)
 }
 const order=nextPointOrder13(u);
 for(const j of sides){
  setUniform(u,j,on?sides.length===2?'spread':'page':null);
  setPagePoint(u,j,on?pt:null);
  if(on)setPointRule13(u,j,{order})
 }
}
function manualBodyPoint13(u,side,n){
 const sides=side==null&&u.spread?[0,1]:[side??0];
 writePagePoints13(u,sides,true,n)
}
function bindPoint13(input,scope){
 let started=false;
 const set=n=>{
  const u=current();
  if(!u||isUnitLocked(u))return;
  const sides=scope(u);
  if(!hasTypePoints13(u)&&!hasDirect14(u)&&sides.every(j=>pagePoint(u,j)===n)&&
     (sides.length<2||sides.every(j=>uniformMode(u,j)==='spread')))return;
  applyPoint13(sides,true,n,!started);started=true
 };
 input.onfocus=()=>{started=false;input.select()};
 input.oninput=()=>{
  const n=readPoint13(input.value);
  input.setAttribute('aria-invalid',String(n==null&&!!input.value));
  if(n!=null)set(n)
 };
 const finish=()=>{
  if(!current())return;
  const bad=input.getAttribute('aria-invalid')==='true';
  input.removeAttribute('aria-invalid');
  input.value=pointText13(pointValue13(current(),scope(current())));
  started=false;syncPointControls(current());
  if(bad)notify('Укажи кегль от 1 до 96 пт')
 };
 input.onblur=finish;
 input.onchange=()=>{started=false};
 input.onkeydown=e=>{
  if(e.key==='Enter'){input.blur();return}
  if(!['ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();
  const pt=readPoint13(input.value)??pointValue13(current(),scope(current()));
  input.value=pointText13(clamp(pt+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?1:.5),1,96));
  input.oninput();input.select()
 }
}
bindPoint13($('#uniformPt13'),uniformSides);
click('#uniformBody',()=>{
 const u=current();
 if(!u||!buffer||isUnitLocked(u))return;
 const sides=uniformSides(u),off=$('#uniformBody').getAttribute('aria-pressed')==='true';
 const pt=sides.some(j=>pagePoint(u,j))?pointValue13(u,sides):null;
 applyPoint13(sides,!off,pt);
 if(!off){
  const field=$('#uniformPt13');field.focus();field.select()
 }
});
function syncPointControls(u){
 syncUniformBody(u);
 const row=$('#sizeFields12'),note=$('#sizeNote12');
 if(!row)return;
 const sides=u.spread?[0,1]:[0],layout=String(sides.length);
 if(row.dataset.columns!==layout){
  row.dataset.columns=layout;
  row.innerHTML=sides.map(j=>{
   const side=u.spread?(j?'Правая':'Левая'):'Страница';
   return '<div><label class="checks"><input type="checkbox" id="sizeOn'+j+'">'+side+'</label>'+
    '<input type="text" inputmode="decimal" autocomplete="off" aria-label="Кегль в пунктах · '+side+'" title="От 1 до 96 пт" id="sizePt'+j+'"></div>'
  }).join('');
  for(const j of sides){
   const input=$('#sizePt'+j),check=$('#sizeOn'+j);
   bindPoint13(input,()=>[j]);
   check.onchange=()=>{
    applyPoint13([j],check.checked,readPoint13(input.value));
    if(check.checked){input.focus();input.select()}
   }
  }
 }
 for(const j of sides){
  const check=$('#sizeOn'+j),input=$('#sizePt'+j);
  check.checked=!!uniformMode(u,j);
  if(input!==document.activeElement)input.value=pointText13(pointValue13(u,[j]));
  check.disabled=input.disabled=isUnitLocked(u)
 }
 const feedback=pointHint13(u,sides);
 note.textContent=feedback||'Только основной текст. Заголовки, подписи и акценты сохраняют свой кегль.';
 note.classList.toggle('sizeAlert',!!feedback)
}

// The headline control always acts on both pages, even with a paragraph
// selected. Side-specific leading remains available in the type dialog.
function leadingValue17(u){
 return pageLead17(u,0)?.pct??pageLead17(u,1)?.pct??readingStyle(u,0).lead??124
}
function syncLeadingUI17(u){
 const btn=$('#uniformLeading17'),input=$('#uniformPct17');
 if(!btn||!input)return;
 const a=pageLead17(u,0)?.pct,b=u.spread?pageLead17(u,1)?.pct:a;
 const mixed=a!==b,on=!!a&&!mixed,scope=u.spread?'на обеих страницах':'на странице';
 btn.setAttribute('aria-pressed',mixed?'mixed':String(on));
 btn.title=(on?'Вернуть интервалы отдельных абзацев ':'Одинаковый интерлиньяж основного текста ')+scope;
 btn.disabled=input.disabled=isUnitLocked(u);
 input.setAttribute('aria-label','Интерлиньяж основного текста '+scope+', %');
 if(input!==document.activeElement)input.value=mixed?'':pointText13(leadingValue17(u));
 const hint=$('#uniformWarn17'),issues=[];
 for(const j of u.spread?[0,1]:[0]){
  if(!pageLead17(u,j))continue;
  const r=buffer?.pointReport13?.[j];
  if(!r)continue;
  const message=!r.min?'нет основного текста':r.overflow?'текст выходит за границу':r.crowded?'проверь наложение строк':'';
  if(message)issues.push((u.spread?(j?'Справа · ':'Слева · '):'')+message)
 }
 hint.textContent=issues.join(' · ');hint.hidden=!issues.length;
 $('#uniformLeadTool17').classList.toggle('alert13',!!issues.length);
 input.title=hint.textContent||'От 50 до 360% кегля каждой строки. Например, 14 пт × 140% = 19,6 пт. Стрелки ↑ и ↓ меняют шаг на 1%, с Shift на 10%.'
}
function updateLeading17(pct,remember=true){
 const u=current();
 if(!u||!buffer||isUnitLocked(u))return;
 if(remember)record();
 applyPageLead17(u,null,pct);
 delete buffer.frozen;
 syncLeadingUI17(u);syncEdge20(u);requestPaint();
 if(objectMode){
  const o=selection;
  cancelAnimationFrame(inspectorState11.paint);
  inspectorState11.paint=requestAnimationFrame(()=>{
   if(selection!==o||!objectMode||current()!==u)return;
   if(o?.para11)refreshParagraph11(o);
   else{
    targets=spreadTargets();
    if(o?.joined12||o?.kind==='text'&&o.text?.includes('\n'))renderProps()
   }
  })
 }
}
function bindLeading17(input){
 let started=false;
 const read=()=>{
  const t=input.value.trim().replace(/\s*%$/,'').replace(',','.');
  return /^\d{1,3}(?:\.\d{0,2})?$/.test(t)&&+t>=50&&+t<=360?+t:null
 };
 input.onfocus=()=>{started=false;input.select()};
 input.oninput=()=>{
  const pct=read();
  input.setAttribute('aria-invalid',String(pct==null&&!!input.value));
  if(pct==null)return;
  updateLeading17(pct,!started);started=true
 };
 input.onchange=()=>{started=false};
 input.onblur=()=>{
  const bad=input.getAttribute('aria-invalid')==='true';
  input.removeAttribute('aria-invalid');started=false;
  if(current())syncLeadingUI17(current());
  if(bad)notify('Укажи интерлиньяж от 50 до 360%')
 };
 input.onkeydown=e=>{
  if(e.key==='Enter'||e.key==='Escape'){input.blur();return}
  if(!['ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();
  const n=read()??leadingValue17(current());
  input.value=pointText13(clamp(n+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?10:1),50,360));
  input.oninput();input.select()
 };
 click('#uniformLeading17',()=>{
  if(!current()||!buffer||isUnitLocked(current()))return;
  const off=$('#uniformLeading17').getAttribute('aria-pressed')==='true';
  updateLeading17(off?null:read()??leadingValue17(current()));
  if(!off){input.focus();input.select()}
 })
}
bindLeading17($('#uniformPct17'));
