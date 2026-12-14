// The scope selector is shared with the rest of the mixer. Filters only
// own their part of a page and never write the preset, seed or power.
const filterFields21={form:'Композиция',axis:'Общая сетка',folio:'Колонцифра',running:'Колонтитул',violet:'Фиолетовый акцент'};
const filterHints21={
 '':'Выбери композицию или наложи фильтры на текущую вёрстку.',
 pause:'Текст у одного края, иллюстрации и разрез у другого. Середина остаётся свободной.',
 bleed:'Главное фото уходит под обрез. Остальные снимки и текст остаются на этой странице.',
 columns:'Узкая и широкая колонки начинаются на разной высоте.',
 glyph:'Крупный знак с разрезом. Впиши свою букву или оставь выбор по тексту.',
 shift:'Якорь движется по миллиметру. После нуля текст перестраивается вокруг него.'
};
const previewPaths21={
 '':['M6 5H30M6 9H24M6 16H16M6 20H16M6 24H13M19 16H30M19 20H30M19 24H27',''],
 pause:['M5 5H19M5 9H17M5 13H14M24 24H31','M21 19H36V21H23V24H21Z'],
 bleed:['M2 25L14 12L19 17L25 9L34 20V28H2Z','M0 17H16V20H0ZM0 22H13V25H0Z'],
 columns:['M3 5H10M3 9H10M3 13H9M3 17H10M3 21H8M17 13H33M17 17H33M17 21H33M17 25H28','M12 0H14V10H17V13H12Z'],
 glyph:['M2 17H10M2 21H13M2 25H16','M4 13L12 0H24L31 13H23L18 3L12 13ZM9 15H33L39 30H30L26 21H14L11 30H2Z'],
 shift:['M4 16H23M4 20H24M4 24H18M12 6H29M12 10H26','M17 0H19V12H22V14H14V12H17Z']
};
$('#forms21').innerHTML=Object.entries(previewPaths21).map(([id,[ink,hot]])=>
 '<button type="button" data-form21="'+id+'" title="'+escapeText(id?filterHints21[id]:'Снять композицию, сохранить остальные фильтры')+'">'+
 '<svg aria-hidden="true" viewBox="0 0 36 30"><path d="'+ink+'" fill="'+(id==='bleed'?'currentColor':'none')+'" stroke="currentColor" stroke-width="2.1"/>'+
 (hot?'<path d="'+hot+'" fill="#e02923"/>':'')+'</svg>'+(forms21[id]||'Исходная')+'</button>').join('');
const buttons21=$$('[data-form21]');
function syncFilters21(){
 const u=current();
 if(!u||!$('#filters21'))return;
 const sides=uniformSides(u),values=sides.map(j=>filter21(u,j));
 const selected=v=>v.form||'',same=values.every(v=>selected(v)===selected(values[0]));
 const id=same?selected(values[0]):'',states=Object.keys(filterFields21).filter(k=>values.some(v=>v[k]));
 const n=states.length,locked=isUnitLocked(u);
 $('#count21').textContent=!same?'Разные':id?forms21[id]+(n>1?' +'+(n-1):''):n?String(n):'';
 $('#scope21').textContent='· '+(sides.length===2?'Разворот':u.spread?(sides[0]?'Правая':'Левая'):'Страница');
 $('#reset21').hidden=!n;
 $('#range21').hidden=!n;
 for(const b of buttons21){
  const count=values.filter(v=>selected(v)===b.dataset.form21).length;
  b.setAttribute('aria-pressed',count===values.length?'true':count?'mixed':'false');
  b.disabled=locked
 }
 for(const k of Object.keys(filterFields21)){
  if(k==='form')continue;
  const input=$('#'+k+'21'),count=values.filter(v=>v[k]).length;
  input.disabled=locked;
  input.checked=count===values.length;
  input.indeterminate=count>0&&!input.checked;
  input.setAttribute('aria-checked',input.indeterminate?'mixed':String(input.checked))
 }
 $('#glyphField21').hidden=id!=='glyph';
 $('#shiftField21').hidden=id!=='shift';
 $('#label21').hidden=!values.every(v=>v.running);
 for(const [k,selector,placeholder] of [['letter','#letter21','Авто'],['label','#label21','Авто · название главы']]){
  const el=$(selector);
  if(document.activeElement===el)continue;
  const mixed=values.some(v=>v[k]!==values[0][k]);
  el.placeholder=mixed?'Разные':placeholder;
  el.value=mixed?'':values[0][k]||''
 }
 const delta=shiftPosition21(values[0]);
 $('#delta21').value=delta;rangeFill($('#delta21'));
 $('#mm21').textContent=values.some(v=>shiftPosition21(v)!==delta)?'Разные':(delta>0?'+':'')+delta+' мм';
 const warning=sides.flatMap((j,k)=>{
  const report=buffer?.photoReport19?.pages[j];
  if(!values[k].form||!report)return [];
  const text=report.reason||(report.pt&&report.pt<8?'Мелкий кегль для печати · '+readingPt(report.pt):
   report.scale<.9999&&report.pt?'Текст подогнан · '+readingPt(report.pt):'');
  return text?[(sides.length>1?(j?'Справа · ':'Слева · '):'')+text]:[]
 });
 const hint=$('#hint21');
 hint.classList.toggle('warn21',!!warning.length);
 hint.textContent=warning.length?warning.join(' '):!same?'Слева и справа разные композиции. Выбери сторону для отдельной правки.':filterHints21[id]
}
function repaintFilters21(){
 const u=current();
 if(buffer)delete buffer.frozen;
 if(compare){compare=false;drawCompare()}
 syncShuffleScope(u);syncPhotoFocus19();syncFilters21();requestPaint()
}
function editFilter21(change,save=true){
 const u=current();
 if(!u||!buffer||opening||isUnitLocked(u))return;
 const edits=uniformSides(u).map(j=>[j,change(filter21(u,j))]);
 if(save)record();
 for(const [j,value] of edits)setFilter21(u,j,value);
 repaintFilters21()
}
click('#filterToggle21',()=>{
 const panel=$('#filters21');
 panel.hidden=!panel.hidden;
 $('#filterToggle21').setAttribute('aria-expanded',String(!panel.hidden));
 syncFilters21()
});
for(const b of buttons21)b.onclick=()=>{
 const id=b.dataset.form21;
 if(!id&&b.getAttribute('aria-pressed')==='true')return;
 const form=b.getAttribute('aria-pressed')==='true'?'':id;
 editFilter21(v=>v.form===form?v:{...v,form,turn:0});
 $('#filters21').scrollIntoView({block:'nearest'})
};
click('#reset21',()=>editFilter21(()=>null));
for(const key of ['axis','running','folio','violet']){
 const input=$('#'+key+'21');
 input.onclick=()=>{
  const on=input.getAttribute('aria-checked')!=='true';
  editFilter21(v=>({...v,[key]:on}));
  if(on&&key==='running')$('#filters21').scrollIntoView({block:'nearest'})
 }
}
let writing21=null;
for(const [field,selector] of [['letter','#letter21'],['label','#label21'],['mm','#delta21']]){
 const input=$(selector);
 input.oninput=()=>{
  const first=writing21!==input;writing21=input;
  const value=field==='mm'?Number(input.value):input.value;
  editFilter21(v=>field==='mm'?{...v,mm:value,turn:0}:{...v,[field]:value},first)
 };
 input.onblur=input.onchange=()=>{writing21=null};
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur()}}
}
function rangeDialog21(){
 const u=current(),faces=pubIndex().faces,source=uniformSides(u).filter(j=>Object.keys(filter21(u,j)).length);
 if(!source.length||isUnitLocked(u))return;
 const start=pubPosition(u).idx;
 const numbers=source.map(j=>start+j).join('–');
 const options=source.map(j=>[j,(j?'Правая':'Левая')+' · '+(start+j)]);
 const two=source.length>1&&JSON.stringify(filter21(u,0))!==JSON.stringify(filter21(u,1));
 const all='1'+(faces.length>1?'–'+faces.length:'');
 const from=()=>filter21(u,two?+$('#from21').value:source[0]);
 const getTargets=()=>{
  const range=parseRanges($('#pages21').value,faces.length);
  const selected=faces.filter(f=>range.has(f.idx));
  const jobs=selected.filter(f=>!isUnitLocked(f.u)&&f.leaf.special!=='blank');
  return {jobs,skip:selected.length-jobs.length}
 };
 const values=()=>Object.keys(filterFields21).filter(k=>$('#pick21'+k)?.checked);
 const error=message=>{const el=$('#msgRange21');el.textContent=message;el.classList.add('warn21')};
 const summary=()=>{
  const el=$('#msgRange21');el.classList.remove('warn21');
  try{
   const {jobs,skip}=getTargets();
   el.textContent='Страниц · '+jobs.length+(skip?'   Пропущено пустых или защищённых · '+skip:'')+'. Остальные настройки останутся прежними.'
  }catch(e){error(e.message)}
 };
 function refresh(){
  const cfg=from(),entries=Object.entries(filterFields21).filter(([k])=>cfg[k]);
  $('#filterList21').innerHTML=entries.map(([key,title])=>check('pick21'+key,key==='form'?forms21[cfg.form]:title,true)).join('');
  for(const [key] of entries)$('#pick21'+key).checked=true;
  const syncRamp=()=>{$('#advance21').hidden=cfg.form!=='shift'||$('#action21').value!=='add'||!$('#pick21form')?.checked};
  if($('#pick21form'))$('#pick21form').onchange=syncRamp;
  $('#action21').onchange=syncRamp;
  syncRamp();
  summary()
 }
 form('Фильтры страниц',
  (two?select('from21','Взять настройки',options,source[0]):'')+
  select('action21','Действие',[['add','Наложить выбранные фильтры'],['remove','Снять выбранные фильтры']],'add')+
  '<div id="filterList21"></div>'+
  '<div id="advance21" hidden>'+check('ramp21','Сдвигать на 1 мм с каждым разворотом')+'</div>'+
  field('pages21','Страницы по порядку в книге · '+all,'<input id="pages21" type="text" value="'+escapeText(rangesOfPicked()||numbers)+'" placeholder="Например, 2–9, 14">')+
  '<button class="link" id="all21" type="button">Вся книга</button><p id="msgRange21" role="status"></p>',
  'Применить',()=>{
   let selection;
   try{selection=getTargets()}catch(e){return error(e.message)}
   const {jobs,skip}=selection,keys=values();
   if(!jobs.length)return error('Укажи хотя бы одну доступную страницу.');
   if(!keys.length)return error('Выбери хотя бы один фильтр.');
   const cfg=from(),remove=$('#action21').value==='remove';
   const ramp=!remove&&cfg.form==='shift'&&$('#ramp21').checked;
   const steps=new Map();
   if(jobs.length>1)versionCheckpoint('Фильтры страниц');
   record();
   for(const {u,j,i} of jobs){
    const patch={...filter21(u,j)};
    if(!steps.has(i))steps.set(i,steps.size);
    for(const k of keys){
     if(k==='form'&&remove&&patch.form!==cfg.form)continue;
     patch[k]=remove?null:cfg[k];
     if(k==='running')patch.label=cfg.label;
     if(k==='form'){
      patch.letter=cfg.letter;patch.turn=ramp?0:cfg.turn;
      patch.mm=ramp?cycleShift21(shiftPosition21(cfg)+steps.get(i)):cfg.mm
     }
    }
    setFilter21(u,j,patch)
   }
   modal.close();renderList();
   repaintFilters21();
   notify('Обновлено страниц · '+jobs.length+(skip?'   Пропущено · '+skip:'')+'   Отменить ⌘Z')
  });
 if(two)$('#from21').onchange=refresh;
 $('#pages21').oninput=summary;
 click('#all21',()=>{$('#pages21').value=all;summary()});
 refresh()
}
click('#range21',rangeDialog21);
