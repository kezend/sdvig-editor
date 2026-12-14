// The same changeset is applied to a draft unit for the proof and to the
// selected units on commit. Nothing in the dialog mutates the open book.
function setSmart(u,side,value){
 const assign=leaf=>{if(value)leaf.smart=readSmart(value);else delete leaf.smart};
 if(side!=null&&u.spread&&!u.prev&&!u.halves)createHalves(u);
 const parts=u.prev||u.halves;
 if(parts&&side!=null){
  if(u.smart)for(const c of parts)c.smart=readSmart(u.smart);
  delete u.smart;
  assign(parts[side])
 }else{
  assign(u);
  if(parts)parts.forEach(c=>delete c.smart)
 }
}
function openSmart(){
 const scope=view==='grid'&&pickedCount()?'selected':current().spread&&focusSide!=null?'side'+focusSide:'current';
 const first=scope==='selected'?selectedJobs()[0]:{u:current(),side:scope.startsWith('side')?focusSide:null};
 const leaves=spreadParts(first.u);
 let cfg=readSmart(first.u.smart||leaves?.[first.side]?.smart||leaves?.find(v=>v.smart)?.smart||{});
 let leadTouched=false;
 const previous=pageLead17(first.u,first.side??0);
 const rest=({lead,...settings})=>JSON.stringify(settings),original=rest(cfg);
 const leadOnly=()=>leadTouched&&rest(cfg)===original;
 function apply(u,side){
  if(!leadOnly())setSmart(u,side,cfg);
  if(leadTouched)applyPageLead17(u,side,cfg.lead)
 }
 const number=(key,label,lo,hi,step=1)=>field('sm'+key,label,'<input id="sm'+key+'" type="number" min="'+lo+'" max="'+hi+'" step="'+step+'" value="'+cfg[key]+'">');
 const settings=
  '<div class="smFields">'+select('smScope','Применить к',[
   ['current',current().spread?'Этому развороту':'Этой странице'],
   ...(current().spread?[['side0','Левой странице'],['side1','Правой странице']]:[]),
   ...(pickedCount()?[['selected','Выбранным · '+pickedCount()]]:[]),['book','Всей книге'],['range','Диапазону страниц']],scope)+
  select('smmode','Режим',[['repair','Исправить ошибки'],['columns','В колонки'],['frames','Связать рамки']],cfg.mode)+'</div>'+
  '<div id="smRange" hidden>'+field('smPages','Номера страниц','<input id="smPages" placeholder="1–5, 8, 11–13">')+'</div>'+
  '<p id="smHelp"></p>'+
  '<div class="smFields">'+number('min','Мин. кегль, пт',5,36,.5)+number('lead','Интерлиньяж, %',50,360)+
   number('margin','Поля, мм',0,60,.5)+number('gap','Обтекание, мм',0,20,.5)+'</div>'+
  '<div id="smAuto"><div class="smFields">'+select('smcolumns','Колонок на полосе',[[0,'Авто'],...[1,2,3,4,5].map(n=>[n,n])],cfg.columns)+
   number('gutter','Между колонками, мм',0,30,.5)+'</div>'+check('smbalance','Выровнять колонки по высоте',cfg.balance)+'</div>'+
  '<div id="smCustom"><div class="row"><strong>Маршрут чтения</strong><button class="soft" id="smAdd">'+icon('plus',14)+' Рамка</button></div>'+
   '<p>Координаты и размер в процентах от полосы внутри полей. Первая рамка передаёт остаток текста следующей.</p><div id="smFrames"></div></div>'+
  '<section>'+select('smcontrast','Минимальный контраст',[[1,'Не менять'],[3,'3 ∶ 1'],[4.5,'4,5 ∶ 1'],[7,'7 ∶ 1']],cfg.contrast)+
   check('smshield','Подложка, если смены цвета мало',cfg.shield)+'</section>'+
  '<section><strong>Разрешить наложения</strong><div class="smFields">'+smartPairs.map(([k,label])=>check('sm'+k,label,cfg.allow[k])).join('')+'</div></section>'+
  '<p>Закреплённые объекты и абзацы с ручными правками строк остаются на месте. Текст не переходит на соседнюю страницу.</p>';
 showDialog('Умная перевёрстка',
 '<div id="smLayout"><div id="smLeft"><div class="row smTools"><div class="switch"><button id="smOld">До</button><button class="chosen" id="smNew">После</button></div>'+
 check('smGuide','Рамки',cfg.mode==='frames')+'<div class="smNav"><button id="smPrev" class="icon" aria-label="Назад">'+icon('left',16)+'</button><b id="smPage"></b><button id="smNext" class="icon" aria-label="Вперёд">'+icon('right',16)+'</button></div></div>'+
 '<div id="smProof"><img alt="Проба вёрстки" hidden></div>'+
 '<div id="smStatus" role="status"></div><div id="smScan" hidden></div></div>'+
 '<div id="smSettings">'+settings+'</div></div>'+
 '<div class="row smBottom"><button class="soft" id="smCheck">Проверить все</button><span id="smCount"></span>'+
 '<button id="smRemove" class="soft">Снять перевёрстку</button><button id="smApply" class="accent">Исправить и применить</button></div>',true);
 modal.classList.add('smartDialog');
 const root=$('#smLayout'),alive=()=>root.isConnected&&modal.open;
 const img=$('#smProof img'),status=$('#smStatus'),scan=$('#smScan');
 let jobs=[],at=0,before=false,stamp=0,delay,runId=0,savedProof;
 function choose(){
  const value=$('#smScope').value;
  $('#smRange').hidden=value!=='range';
  let list=[{u:current(),i:index}],error='';
  if(value.startsWith('side'))list[0].side=+value.slice(-1);
  if(value==='selected')list=selectedJobs();
  if(value==='book')list=units.map((u,i)=>({u,i}));
  if(value==='range'){
   list=[];
   try{
    const pages=parseRanges($('#smPages').value,startNumber(units.length)-1);
    let n=1;
    units.forEach((u,i)=>{
     const a=pages.has(n++),b=u.prev&&pages.has(n++);
     if(a||b)list.push({u,i,side:u.prev&&a!==b?(a?0:1):undefined})
    })
   }catch(e){error=e.message}
  }
  jobs=list.filter(({u})=>!u.special&&!isUnitLocked(u));
  at=Math.max(0,jobs.findIndex(j=>j.i===index));
  const skip=list.length-jobs.length;
  $('#smCount').textContent=error||'В работе '+jobs.length+(skip?' · Пропущено '+skip:'');
  $('#smApply').disabled=!jobs.length;
  $('#smRemove').disabled=!jobs.some(({u,side})=>side==null?smartEnabled(u):u.smart||spreadParts(u)?.[side]?.smart);
  $('#smCheck').disabled=!jobs.length;
  img.hidden=true;
  update()
 }
 function update(recheck=true){
  $('#smApply').textContent=leadOnly()?'Применить интерлиньяж':'Исправить и применить';
  const frames=cfg.mode==='frames';
  $('#smAuto').hidden=frames;
  $('#smCustom').hidden=!frames;
  $('#smshield').disabled=cfg.contrast<=1;
  $('#smHelp').textContent=cfg.mode==='repair'?'Сначала правим мелкий, обрезанный и перекрытый текст. Если места мало, перестраиваем всю полосу.':
   frames?'Поток следует порядку рамок. У обеих полос свой поток.':'Наборный текст обтекает препятствия. Заголовки сохраняют место, пока хватает пространства.';
  $('#smPrev').disabled=at<1;$('#smNext').disabled=at>=jobs.length-1;
  if(recheck){runId++;scan.hidden=true;$('#smCheck').textContent='Проверить все'}
  const ticket=++stamp,job=jobs[at];
  clearTimeout(delay);
  $('#smPage').textContent=job?collateLabel(job.i,job.side):'—';
  $('#smOld').classList.toggle('chosen',before);
  $('#smNew').classList.toggle('chosen',!before);
  if(!job){status.textContent=$('#smRange').hidden?'Нет доступных страниц. Проверь закрепление.':'Введи диапазон доступных страниц.';return}
  status.textContent='Собираю пробу…';
  delay=setTimeout(async()=>{
   try{
    if(savedProof?.u!==job.u){
     const b=await prepare(job.u,job.i,1150);
     if(ticket!==stamp||!alive())return;
     savedProof={u:job.u,b}
    }
    const b=savedProof.b,u=clone(job.u);
    if(!before)apply(u,job.side);
    const scene=liveScene(u,b),r=scene?.smartReport;
    const c=scene?renderLiveScene(scene,1150):material(b,u,1150);
    if(!before&&r&&$('#smGuide').checked){
     const g=c.getContext('2d'),sx=c.width/scene.w,sy=c.height/scene.h;
     g.save();g.setTransform(1,0,0,1,0,0);
     let no=0,side=-1;
     for(const f of r.frames){
      if(side!==f.side){side=f.side;no=0}
      g.strokeStyle=g.fillStyle='#6346f3';g.lineWidth=1.8;g.setLineDash([6,3]);
      g.strokeRect(f.l*sx,f.t*sy,(f.r-f.l)*sx,(f.b-f.t)*sy);
      g.fillRect(f.l*sx,f.t*sy,24,24);g.fillStyle='#fff';g.font='600 17px Onest';g.fillText(String(++no),f.l*sx+5,f.t*sy+18)
     }
     g.restore()
    }
    img.src=c.toDataURL('image/png');img.hidden=false;
    if(scene)c.width=c.height=1;
    status.classList.toggle('warn',!!(!before&&r?.issues.length));
    status.textContent=before?'Текущая вёрстка книги':leadOnly()?'Основной текст · '+cfg.lead+'%. Положение абзацев сохранено.':describe(r)
   }catch(e){if(ticket===stamp&&alive()){img.hidden=true;status.textContent=e.message}}
  },95)
 }
 function describe(r){
  if(!r)return 'Нет отдельных текстовых объектов. Для скана нужен слой текста.';
  const list=r.min?['Кегль от '+r.min.toFixed(1).replace('.',',')+' пт','Перестроено блоков '+r.reflow,'Исправлений '+r.fixed]:['Нет свободных текстовых блоков'];
  if(r.guarded)list.push('Подложек '+r.guarded);
  if(r.low)list.push('Ниже минимума '+r.low);
  return list.join(' · ')+(r.issues.length?'\n'+[...new Set(r.issues.map(v=>v.message))].join(' '):'')
 }
 function drawFrames(){
  const fields=['X','Y','Ширина','Высота'];
  $('#smAdd').disabled=cfg.frames.length>=10;
  $('#smFrames').innerHTML='<div><span>№</span>'+fields.map(t=>'<span>'+t+'</span>').join('')+'</div>'+
   cfg.frames.map((row,i)=>'<div><b>'+(i+1)+'</b>'+row.map((n,j)=>'<input aria-label="'+fields[j]+' рамки '+(i+1)+'" data-smcoord="'+i+','+j+'" value="'+n+'" type="number" min="'+(j<2?0:4)+'" max="100">').join('')+
   '<button class="icon" data-smup="'+i+'" aria-label="Выше" '+(!i?'disabled':'')+'>'+icon('left',14)+'</button>'+
   '<button class="icon" data-smdel="'+i+'" aria-label="Удалить рамку" '+(cfg.frames.length===1?'disabled':'')+'>'+icon('close',14)+'</button></div>').join('');
  $$('[data-smcoord]').forEach(el=>{
   el.oninput=()=>{if(el.value==='')return;const [i,j]=el.dataset.smcoord.split(',');cfg.frames[i][j]=+el.value;update()};
   el.onchange=()=>{cfg=readSmart(cfg);drawFrames();update()}
  });
  $$('[data-smup]').forEach(el=>el.onclick=()=>{const i=+el.dataset.smup;cfg.frames.splice(i-1,0,...cfg.frames.splice(i,1));drawFrames();update()});
  $$('[data-smdel]').forEach(el=>el.onclick=()=>{cfg.frames.splice(+el.dataset.smdel,1);drawFrames();update()})
 }
 click('#smAdd',()=>{cfg.frames.push([0,50,100,50]);drawFrames();update()});
 for(const k of ['mode','columns','contrast','min','lead','margin','gap','gutter']){
  const el=$('#sm'+k);
  if(k==='lead'&&previous)el.value=previous.pct;
  const read=()=>{
   if(el.value==='')return;
   if(k==='lead')leadTouched=true;
   cfg=readSmart({...cfg,[k]:k==='mode'?el.value:+el.value});
   if(k==='mode')$('#smGuide').checked=cfg.mode==='frames';
   update()
  };
  el.oninput=read;el.onchange=()=>{read();el.value=String(cfg[k])}
 }
 for(const k of ['guide','shield','balance',...smartPairs.map(a=>a[0])]){
  const obj=k in cfg?cfg:cfg.allow;
  const el=$(k==='guide'?'#smGuide':'#sm'+k);
  el.checked=k==='guide'?cfg.mode==='frames':obj[k];
  el.onchange=()=>{if(k!=='guide')(k in cfg?cfg:cfg.allow)[k]=el.checked;update(k!=='guide')}
 }
 $('#smScope').onchange=$('#smPages').oninput=choose;
 click('#smOld',()=>{before=true;update(false)});
 click('#smNew',()=>{before=false;update(false)});
 click('#smPrev',()=>{if(at>0){at--;update(false)}});
 click('#smNext',()=>{if(at+1<jobs.length){at++;update(false)}});
 click('#smCheck',async()=>{
  const btn=$('#smCheck'),token=++runId;
  if(btn.textContent==='Остановить'){btn.textContent='Проверить все';scan.hidden=true;return}
  btn.textContent='Остановить';scan.hidden=false;scan.innerHTML='<span></span>';
  const line=scan.firstElementChild;
  let warnings=0;
  for(let j=0;j<jobs.length;j++){
   if(token!==runId||!alive())return;
   line.textContent='Проверяю '+(j+1)+' из '+jobs.length;
   const job=jobs[j],u=clone(job.u);
   let message='';
   try{
    const b=await prepare(job.u,job.i,920);
    if(token!==runId||!alive())return;
    apply(u,job.side);
    const scene=liveScene(u,b),r=scene?.smartReport;
    if(leadOnly()){
     if(scene&&issueOverlap11(scene).some(a=>a.code==='textOverlap'))message='Возможно наложение строк'
    }else if(!r?.min||r.low||r.issues.length)message=describe(r)
   }catch(e){message=e.message}
   if(message){
    warnings++;
    const jump=document.createElement('button');
    jump.className='soft';jump.textContent=collateLabel(job.i,job.side);jump.title=message;
    jump.onclick=()=>{at=j;before=false;update(false)};
    scan.appendChild(jump)
   }
   await new Promise(resolve=>setTimeout(resolve,8))
  }
  if(token!==runId||!alive())return;
  btn.textContent='Проверить все';line.textContent=warnings?'Нужна проверка · '+warnings:'Проверено '+jobs.length+' · замечаний нет'
 });
 function commit(remove){
  if(!jobs.length)return;
  if(typeof versionCheckpoint==='function')versionCheckpoint('До перевёрстки');
  record();
  for(const {u,side} of jobs)if(remove)setSmart(u,side,null);else apply(u,side);
  modal.close();changeView(view);
  notify((remove?'Перевёрстка снята':leadOnly()?'Интерлиньяж изменён':'Перевёрстка применена')+' · '+jobs.length)
 }
 click('#smApply',()=>commit(false));
 click('#smRemove',()=>commit(true));
 drawFrames();choose()
}
