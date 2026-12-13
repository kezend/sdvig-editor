// Compare one spread per turn. Only summary data survives the scan, so a
// long document does not leave full-size canvases behind the dialog.
function collateScope(){
 return select('ccScope','Где проверять',[['all','Вся книга'],['current',current().spread?'Этот разворот':'Эта страница'],
  ...(pickedCount()?[['selected','Выбранные · '+pickedCount()]]:[])],view==='grid'&&pickedCount()?'selected':'all')
}
function collateJobs(scope){
 const list=scope==='selected'?selectedJobs():scope==='current'?[{u:current(),i:index}]:units.map((u,i)=>({u,i}));
 return list.filter(job=>!job.u.special)
}
function collateLabel(i,side){
 const u=units[i];
 return side!=null&&u.prev?'Стр. '+num(startNumber(i)+side):
  (u.prev?'Стр. ':'Лист ')+leafLabel(i)+(side!=null&&u.spread?(side?' · Справа':' · Слева'):'')
}
function collateJump(i){
 modal.close();onlyPicked=false;index=i;changeView('edit')
}
function collateSummary(stats){
 return 'Блоков текста · '+stats.blocks+'    /    Фото · '+stats.photos+'    /    Пропущено акцентов · '+stats.accents
}
function collateReport(stats,rows){
 const lines=['Сдвиг · сверка с оригиналом',collateSummary(stats),
  'Замечаний · '+rows.reduce((s,x)=>s+x.report.items.length,0)+'    /    Ручных правок · '+stats.changes,
  'Сверка по идентификаторам блоков и фото. Регистр, пробелы, мягкие переносы и декоративный текст не участвуют.',
  'Скан, перекрытие объекта другим слоем и частичную обрезку проверь визуально.'];
 for(const {i,side,report:r} of rows){
  lines.push('',collateLabel(i,side)+'    /    '+collateSummary(r));
  if(!r.items.length&&!r.changes.length)lines.push('Расхождений не найдено.');
  for(const note of [...r.items,...r.changes]){
   const tag=note.side!=null?collateLabel(i,note.side)+' · ':'';
   lines.push(tag+note.message);
   if(note.original)lines.push('  Исходник · '+note.original);
   if(note.actual)lines.push('  Сейчас · '+note.actual)
  }
 }
 return lines.join('\n')
}
function openCollate(){
 if(!units.length)return;
 showDialog('Сверка с PDF',
  '<section id="ccCheck" class="ccBook">'+
  '<div class="ccHead">'+collateScope()+'<button class="soft" id="ccRun">Проверить</button>'+
  '<p id="ccStatus" aria-live="polite" role="status"></p></div>'+
  '<progress id="ccProgress" max="1" value="0"></progress>'+
  '<div class="ccCompare">'+
   '<div class="ccProof"><div class="switch"><button id="ccSource">Исходник</button><button id="ccResult" class="chosen">Сейчас</button></div>'+
   '<div class="ccStage"><img hidden id="ccImage" alt="Сравнение страниц"><p id="ccWait">Готовлю просмотр…</p></div>'+
   '<div class="row"><button class="icon" id="ccPrev" aria-label="Предыдущая">'+icon('left')+'</button><b id="ccPos"></b><button class="icon" id="ccNext" aria-label="Следующая">'+icon('right')+'</button></div></div>'+
   '<div class="ccInfo">'+select('ccFilter','Показать',[['issues','Замечания'],['changes','Ручные правки'],['all','Все листы']],'issues')+
   '<div id="ccRows" aria-live="polite"></div></div>'+
  '</div><div class="ccBottom"><div><b id="ccCounts"></b><p>Сравниваем текст и фото по исходным блокам. Учитываем правки, переносы и строки после перевёрстки. Перекрытия и частичную обрезку проверь глазами.</p></div>'+
   '<button class="soft" id="ccReport" disabled>Отчёт TXT</button><button class="accent" id="ccEdit" disabled>К вёрстке '+icon('right',15)+'</button></div></section>',true);
 modal.classList.add('ccDialog');
 const root=$('#ccCheck'),scope=$('#ccScope'),filter=$('#ccFilter'),list=$('#ccRows'),img=$('#ccImage'),wait=$('#ccWait'),info=$('#ccStatus'),bar=$('#ccProgress'),button=$('#ccRun');
 let rows=[],stats,token=0,job=0,chosen=0,busy=false,source=false,offset=0;
 const live=()=>root.isConnected&&modal.open;
 async function see(n){
  const here=++job;
  chosen=Math.max(0,Math.min(rows.length-1,n));
  const entry=rows[chosen];
  $('#ccPrev').disabled=chosen===0;
  $('#ccNext').disabled=chosen>=rows.length-1;
  $('#ccEdit').disabled=!entry;
  $('#ccPos').textContent=entry?collateLabel(entry.i,entry.side):'';
  $('#ccSource').classList.toggle('chosen',source);$('#ccResult').classList.toggle('chosen',!source);
  for(const b of list.querySelectorAll('[data-cc-row]'))b.classList.toggle('ccCurrent',+b.dataset.ccRow===chosen);
  img.hidden=true;wait.hidden=false;wait.textContent='Готовлю просмотр…';
  if(!entry){
   if(!busy)wait.textContent='Нет страниц для просмотра';
   return
  }
  try{
   const {u,i}=entry,buf=await prepare(u,i,1080);
   if(!live()||here!==job)return;
   const preview=source?buf.input.canvas:material(buf,u,1080);
   img.src=jpegThumb(preview,1080,1080);
   if(!source&&preview!==buf.input.canvas)preview.width=preview.height=1;
   img.hidden=false;wait.hidden=true
  }catch{if(live()&&here===job)wait.textContent='Не удалось показать лист'}
 }
 function update(){
  const issues=rows.reduce((s,r)=>s+r.report.items.length,0);
  filter.options[0].textContent='Замечания · '+issues;filter.options[1].textContent='Ручные правки · '+stats.changes;
  $('#ccCounts').textContent=collateSummary(stats);
  const data=[];
  for(const [k,x] of rows.entries()){
   const r=x.report;
   if(filter.value==='all'){
    data.push({k,side:x.side,message:r.items.length?'Замечаний · '+r.items.length:'Расхождений не найдено',severity:r.items.length?'warn':'ok'});
    continue
   }
   for(const e of filter.value==='changes'?r.changes:r.items)data.push({...e,k})
  }
  const batch=60;
  offset=Math.min(offset,Math.max(0,data.length-1));
  list.innerHTML=data.slice(offset,offset+batch).map(e=>{
   const x=rows[e.k];
   return '<button class="ccRow cc-'+(e.severity||'ok')+(e.k===chosen?' ccCurrent':'')+'" data-cc-row="'+e.k+'">'+
    '<span>'+collateLabel(x.i,e.side??x.side)+'</span><b>'+escapeText(e.message)+'</b>'+
    (e.original?'<small>'+escapeText(e.original)+'</small>':'')+
    (e.actual?'<small>Сейчас · '+escapeText(e.actual)+'</small>':'')+'</button>'
  }).join('')+(data.length>batch?'<div class="row ccPager"><button id="ccBack" class="link" '+(offset?'':'disabled')+'>Назад</button><span>'+(offset+1)+'–'+Math.min(offset+batch,data.length)+' / '+data.length+'</span><button class="link" id="ccForward" '+(offset+batch<data.length?'':'disabled')+'>Далее</button></div>':'');
  if(!data.length)list.innerHTML='<p class="ccEmpty">'+(busy?'Сверяю блоки и фотографии…':!rows.length?'Нет исходных страниц.':filter.value==='changes'?'Изменений текста и замен фото нет.':'Расхождений в проверенных блоках не найдено.')+'</p>';
  for(const b of list.querySelectorAll('[data-cc-row]'))b.onclick=()=>see(+b.dataset.ccRow);
  if($('#ccBack')){
   click('#ccBack',()=>{offset-=batch;list.scrollTop=0;update()});
   click('#ccForward',()=>{offset+=batch;list.scrollTop=0;update()})
  }
  return data[0]?.k
 }
 function finish(cancelled=false){
  busy=false;bar.hidden=true;button.textContent='Проверить снова';scope.disabled=false;
  $('#ccReport').disabled=!rows.length;
  const trouble=rows.filter(x=>x.report.items.length).length;
  info.textContent=(cancelled?'Остановлено. ':'')+'Проверено · '+rows.length+'    /    С замечаниями · '+trouble;
  const k=update();see(k??0)
 }
 async function scan(){
  if(busy){token++;finish(true);return}
  const tasks=collateJobs(scope.value),id=++token;
  const valid=()=>live()&&id===token;
  rows=[];stats={blocks:0,photos:0,accents:0,changes:0};
  offset=0;source=false;filter.value='issues';
  bar.hidden=false;bar.value=0;bar.max=tasks.length||1;busy=true;scope.disabled=true;button.textContent='Остановить';$('#ccReport').disabled=true;
  update();see(0);
  for(const [k,task] of tasks.entries()){
   if(!valid())return;
   const {u,i,side}=task;
   info.textContent='Проверяю · '+(k+1)+' / '+tasks.length;
   let report;
   try{
    const buf=await prepare(u,i,760,true);
    if(!valid())return;
    const scene=liveScene(u,buf);
    report=collateInspect(u,buf,scene,side);
    for(const item of [buf.input,buf.under]){
     if(!item)continue;
     for(const c of [item.canvas,item.artwork,...(item.images||[]).filter(x=>x.sourceIndex!=null).map(x=>x.bitmap)])if(c?.getContext)c.width=c.height=1
    }
   }catch{
    report=collateEmpty();report.unchecked=1;
    report.items.push({side,code:'read',message:'Лист не проверен. Не удалось прочитать исходник.',severity:'warn'})
   }
   if(!valid())return;
   rows.push({...task,report});bar.value=k+1;
   for(const key of ['blocks','photos','accents'])stats[key]+=report[key];
   stats.changes+=report.changes.length;
   if(!k)see(0);
   if(!k||k%8===7)update();
   await nextFrame()
  }
  if(valid())finish()
 }
 click('#ccRun',scan);scope.onchange=scan;
 filter.onchange=()=>{offset=0;list.scrollTop=0;const k=update();if(k!=null)see(k)};
 click('#ccSource',()=>{source=true;see(chosen)});
 click('#ccResult',()=>{source=false;see(chosen)});
 click('#ccPrev',()=>see(chosen-1));click('#ccNext',()=>see(chosen+1));
 click('#ccEdit',()=>{if(rows[chosen])collateJump(rows[chosen].i)});
 click('#ccReport',()=>download(new Blob(['\uFEFF',collateReport(stats,rows)],{type:'text/plain;charset=utf-8'}),'Sdvig-Copy.txt'));
 scan()
}

function openBookSearch(){
 if(!units.length)return;
 showDialog('Найти и заменить',
  '<section class="ccBook" id="ccSearch">'+
  '<form id="ccFinder"><div class="ccInputs">'+
  field('ccQuery','Найти','<input type="search" id="ccQuery" placeholder="Слово или фраза" autocomplete="off">')+
  field('ccReplacement','Заменить на','<input type="text" id="ccReplacement" autocomplete="off" placeholder="Новый текст">')+
  '<button class="soft" type="submit" id="ccFind">'+icon('search',16)+'Найти</button></div>'+
  '<div class="ccSettings">'+collateScope()+select('ccRole','Искать в',[['all','Весь текст'],['body','Абзацы'],['head','Заголовки'],['note','Подписи и сноски'],['manual','Свои надписи']],'all')+
  '<div>'+check('ccCase','Учитывать регистр')+check('ccWhole','Слово целиком')+'</div>'+
  '<div>'+check('ccRemove','Удалить найденное')+'</div></div></form>'+
  '<div class="row ccSel"><span id="ccFound" aria-live="polite" role="status"></span><div><button id="ccAll" class="link">Все</button><button id="ccNone" class="link">Снять</button></div></div>'+
  '<div id="ccMatches"></div>'+
  '<div class="ccBottom"><p id="ccAdvice">Отметь нужные совпадения. Замену можно отменить одним действием. Заблокированные блоки и текстовые акценты сохранятся.</p>'+
  '<button class="accent" id="ccApply" disabled>Заменить</button></div></section>',true);
 modal.classList.add('ccDialog');
 const root=$('#ccSearch'),list=$('#ccMatches'),query=$('#ccQuery'),value=$('#ccReplacement'),remove=$('#ccRemove'),found=$('#ccFound'),advice=$('#ccAdvice'),apply=$('#ccApply');
 const live=()=>root.isConnected&&modal.open;
 const roles={body:'Абзац',head:'Заголовок',note:'Подпись',manual:'Своя надпись'};
 const batch=45;
 let hits=[],offset=0,token=0,running=false,failed=0;
 const cache=new Map();
 const replacement=()=>remove.checked?'':value.value;
 function update(){
  const count=hits.filter(h=>h.selected).length,locked=hits.filter(h=>h.block.locked).length;
  $('#ccAll').disabled=$('#ccNone').disabled=!hits.length||running;
  if(!running)found.textContent='Совпадений · '+hits.length+'    /    Выбрано · '+count+(locked?'    /    Защищено · '+locked:'')+(failed?'    /    Не проверено · '+failed:'');
  apply.textContent=(remove.checked?'Удалить':'Заменить')+(count?' · '+count:'');
  apply.disabled=!count||(!remove.checked&&!value.value)||running;
  for(const item of list.querySelectorAll('[data-cc-sub]')){
   const hit=hits[+item.dataset.ccSub];
   item.hidden=!hit.selected||!remove.checked&&!value.value;
   item.textContent=remove.checked?'Удалить':replacement()
  }
 }
 function render(){
  const parts=hits.slice(offset,offset+batch);
  list.innerHTML=parts.map(({block:b,start,end,selected},n)=>{
   const k=n+offset;
   const left=Math.max(0,start-66),right=Math.min(b.text.length,end+74);
   const choose='<input aria-label="Применить замену '+(k+1)+'" data-cc-hit="'+k+'" type="checkbox" '+(selected?'checked ':'')+(b.locked?'disabled':'')+'>';
   const label=collateLabel(b.i,b.side)+' · '+(roles[b.role]||'Текст')+(b.locked?' · Защищено':'');
   const snippet=(left?'…':'')+escapeText(b.text.slice(left,start))+
    '<mark>'+escapeText(b.text.slice(start,end))+'</mark><span data-cc-sub="'+k+'"></span>'+
    escapeText(b.text.slice(end,right))+(right<b.text.length?'…':'');
   return '<div class="ccHit"><label>'+choose+'<span><small>'+label+'</small>'+snippet+'</span></label>'+
    '<button type="button" class="icon" data-cc-go="'+b.i+'" title="Открыть в редакторе" aria-label="Перейти к вёрстке">'+icon('right')+'</button></div>'
  }).join('')+(hits.length>batch?'<div class="row ccPager"><button class="link" id="ccBack" '+(offset?'':'disabled')+'>Назад</button><span>'+(offset+1)+'–'+Math.min(offset+batch,hits.length)+' / '+hits.length+'</span><button class="link" id="ccForward" '+(offset+batch<hits.length?'':'disabled')+'>Далее</button></div>':'');
  if(!hits.length)list.innerHTML='<p class="ccEmpty">'+(running?'Ищу в тексте книги…':query.value.trim()?'Совпадений не найдено. Проверь язык, фильтры и наличие текстового слоя в PDF.':'Введи слово или фразу. Можно искать по нескольким строкам одного абзаца.')+'</p>';
  for(const ch of list.querySelectorAll('[data-cc-hit]')){
   const hit=hits[+ch.dataset.ccHit];
   ch.checked=hit.selected;
   ch.onchange=()=>{hit.selected=!hit.block.locked&&ch.checked;update()}
  }
  for(const b of list.querySelectorAll('[data-cc-go]'))b.onclick=()=>collateJump(+b.dataset.ccGo);
  if($('#ccBack')){
   click('#ccBack',()=>{offset-=batch;render();list.scrollTop=0});
   click('#ccForward',()=>{offset+=batch;render();list.scrollTop=0})
  }
  update()
 }
 function clear(){
  token++;running=false;hits=[];offset=0;failed=0;
  list.innerHTML='<p class="ccEmpty">Нажми «Найти», чтобы проверить совпадения.</p>';
  update()
 }
 async function search(){
  const id=++token,term=query.value;
  const valid=()=>id===token&&live();
  if(!term.trim()){clear();query.focus();return}
  const options={role:$('#ccRole').value,sensitive:$('#ccCase').checked,whole:$('#ccWhole').checked};
  const tasks=collateJobs($('#ccScope').value);
  running=true;offset=0;hits=[];failed=0;list.scrollTop=0;render();
  for(const [j,item] of tasks.entries()){
   if(!valid())return;
   found.textContent='Ищу · '+(j+1)+' / '+tasks.length;
   const key=item.i+'/'+item.side;
   try{
    const blocks=cache.get(key)||await collateSearchPage(item);
    if(!valid())return;
    cache.set(key,blocks);
    for(const match of collateMatches(blocks,term,options))hits.push(match)
   }catch{failed++}
   if(j%6===5)await nextFrame()
  }
  if(!valid())return;
  running=false;render();
  if(failed)advice.textContent='Некоторые страницы не прочитаны. Замена затронет только отмеченные совпадения.'
 }
 $('#ccFinder').onsubmit=e=>{e.preventDefault();return search()};
 query.oninput=clear;
 for(const id of ['ccCase','ccWhole','ccScope','ccRole'])$('#'+id).onchange=()=>{if(query.value.trim())search();else clear()};
 value.oninput=update;
 remove.onchange=()=>{value.disabled=remove.checked;update()};
 for(const [sel,yes] of [['#ccAll',true],['#ccNone',false]])click(sel,()=>{
  for(const hit of hits)hit.selected=!hit.block.locked&&yes;
  render()
 });
 apply.onclick=()=>{
  if(running||apply.disabled)return;
  try{
   const n=collateApply(hits,replacement());
   if(!n){advice.textContent='Текст не изменился.';return}
   modal.close();refresh();notify('Изменено совпадений · '+n)
  }catch(e){advice.textContent=e.message||'Не удалось применить замену'}
 };
 render();query.focus()
}
