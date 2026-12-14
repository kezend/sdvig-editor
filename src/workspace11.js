// Non-printing metadata is attached to the actual spread, never to its index.
const labels11=['Черновик','В работе','Проверить','Готово'];
const colors11=['#b8b8c2','#e0a22a','#7753fa','#27a275'];
const field11=(u=current())=>u.work11??={};
const notes11=(u=current())=>u.work11?.notes||[];
const unresolved11=u=>notes11(u).filter(q=>!q.done).length;
function readWork11(v){
 const o={};
 if(!v||typeof v!=='object')return o;
 if(Number.isInteger(v.status))o.status=clamp(v.status,0,3);
 if(typeof v.section?.title==='string'&&v.section.title.trim())o.section={title:v.section.title.slice(0,100),level:v.section.level===2?2:1};
 if(Number.isFinite(v.desk?.x)&&Number.isFinite(v.desk?.y))o.desk={x:clamp(v.desk.x,-1e7,1e7),y:clamp(v.desk.y,-1e7,1e7)};
 if(Array.isArray(v.notes))o.notes=v.notes.filter(n=>n&&Number.isFinite(n.x)&&Number.isFinite(n.y)&&typeof n.text==='string').slice(0,1000).map(n=>({x:clamp(n.x),y:clamp(n.y),text:n.text.slice(0,4000),done:!!n.done}));
 if(Array.isArray(v.accepted))o.accepted=v.accepted.filter(a=>typeof a==='string'&&a.length<=32).slice(0,1000);
 if(Array.isArray(v.mount))o.mount=v.mount.filter(m=>m&&typeof m==='object'&&typeof m.uid==='string').slice(0,3000);
 if(typeof readArt11==='function')readArt11(o,v);
 return o
}
function previewReplacer11(k,v){
 return k==='picked'||k==='tree'?undefined:k==='work11'?v?.mount?.length||v?.art?{mount:v.mount,art:v.art}:undefined:v
}
// Across windows, the board, proofreader and neighbour strip share one
// bounded compressed cache. They never retain full-sized source canvases.
const cache11=new Map(),pending11=new Map();
let bytes11=0,cacheBook11,previewQueue11=[],rendering11=0;
function queue11(){
 while(rendering11<2&&previewQueue11.length){
  const task=previewQueue11.shift();
  rendering11++;
  task().finally(()=>{rendering11--;queue11()})
 }
}
function preview11(i,edge=740){
 const u=units[i],book=docs;
 if(!u)return Promise.resolve('');
 if(cacheBook11!==book){cache11.clear();pending11.clear();bytes11=0;cacheBook11=book}
 edge=clamp(Math.ceil(edge/64)*64,192,2432);
 const key=edge+'|'+miniKey(u,i);
 if(cache11.has(key)){
  const data=cache11.get(key);cache11.delete(key);cache11.set(key,data);return Promise.resolve(data)
 }
 if(pending11.has(key))return pending11.get(key);
 const job=new Promise((ok,bad)=>{
  const work=async()=>{
   let buf,c;
   try{
    if(book!==docs||units[i]!==u){ok('');return}
    const rawOnly=!changed(u)&&!pubRelevant(u);
    buf=await prepare(u,i,Math.max(512,edge),true,{previewOnly:rawOnly});
    if(book!==docs||units[i]!==u){ok('');return}
    c=rawOnly?buf.input.canvas:material(buf,u,edge);
    const data=c.toDataURL('image/jpeg',edge>1000?.96:.9);
    if(key===edge+'|'+miniKey(u,i)){
     cache11.set(key,data);bytes11+=2*(data.length+key.length);
     while(bytes11>32*1024*1024||cache11.size>96){
      const k=cache11.keys().next().value;bytes11-=2*(k.length+cache11.get(k).length);cache11.delete(k)
     }
    }
    ok(data)
   }catch(err){bad(err)}
   finally{
    if(book===docs)pending11.delete(key);
    for(const a of [c,buf?.input?.canvas,buf?.under?.canvas])if(a)a.width=a.height=1;
    await new Promise(r=>setTimeout(r,0))
   }
  };
  if(edge>1000)previewQueue11.unshift(work);else previewQueue11.push(work)
 });
 pending11.set(key,job);queue11();return job
}
function goto11(i){
 if(!units[i])return Promise.resolve();
 if(modal.open)modal.close();
 onlyPicked=false;picking=false;filterWork11='all';reveal11(i);
 if(view!=='edit'){index=i;return changeView('edit')}
 pickerFilm();applyFilter11();return go(i)
}
let filterWork11='all',workspaceDoc11,active11,activeIndex11=-1,deskSync11;
const folded11=new WeakSet(),approved11=new WeakMap();
const status11=u=>u?.work11?.status||0;
function statusKey11(u){return JSON.stringify(u,previewReplacer11)}
function verifyStatus11(u){
 if(status11(u)!==3)return;
 const key=statusKey11(u);
 if(approved11.has(u)&&approved11.get(u)!==key){field11(u).status=2;approved11.delete(u)}
 else approved11.set(u,key)
}
function statusOptions11(u){
 return opts(labels11.map((l,i)=>[i,l]),status11(u))
}
function setStatus11(i,n){
 const u=units[i];if(!u||n===status11(u))return;
 record();field11(u).status=n;approved11.delete(u);verifyStatus11(u);syncStatus11();applyFilter11();refreshDesk11()
}
function statusCards11(){
 for(const b of $$('[data-x]')){
  const i=+b.dataset.x,u=units[i];if(!u)continue;
  const p=b.closest('.card');if(!p)continue;
  verifyStatus11(u);
  const tag=document.createElement('select');tag.className='cardStatus11';tag.dataset.stat=String(i);
  tag.setAttribute('aria-label','Статус · '+leafLabel(i));tag.innerHTML=statusOptions11(u);
  tag.style.setProperty('--dot11',colors11[status11(u)]);tag.onchange=()=>setStatus11(i,+tag.value);
  p.appendChild(tag)
 }
}
function syncStatus11(){
 if(!units.length)return;
 let count=0;
 for(const u of units)if(status11(u)===3)count++;
 const progress=$('#progress11'),counter=count+'-'+units.length;
 if(progress.dataset.count!==counter){
  progress.dataset.count=counter;
  progress.innerHTML='<span>Готово <strong>'+count+' / '+units.length+'</strong></span><i><b style="width:'+100*count/units.length+'%"></b></i>';
 }
 const st=$('#workStatus11');
 if(st){
  if(st.value!==String(status11(current())))st.value=String(status11(current()));
  st.style.setProperty('--dot11',colors11[status11(current())])
 }
 for(const tag of $$('[data-stat]')){
  const u=units[+tag.dataset.stat];if(!u)continue;
  const s=status11(u),n=unresolved11(u),key=s+'-'+n;
  if(tag.dataset.applied===key&&(tag.localName!=='select'||tag.value===String(s)))continue;
  tag.dataset.applied=key;tag.style.setProperty('--dot11',colors11[s]);tag.title=labels11[s];
  if(tag.localName==='select'){tag.value=String(s);continue}
  tag.innerHTML='<i></i>'+labels11[s]+(n?'<em>'+n+'</em>':'')
 }
 const mark=$('#toolNote11 b');if(mark){mark.textContent=String(unresolved11(current())||'');mark.hidden=!mark.textContent}
}
function sectionEnd11(i){
 const l=units[i]?.work11?.section?.level||1;
 for(let k=i+1;k<units.length;k++)if((units[k].work11?.section?.level||3)<=l)return k;
 return units.length
}
function reveal11(i){
 for(let k=i;k>=0;k--)if(units[k].work11?.section&&i<sectionEnd11(k))folded11.delete(units[k])
}
function applyFilter11(){
 const f=filterWork11;
 $('#filter11').value=f;
 let hiddenUntil=0,n=0;
 for(const b of $$('#list .thumb')){
  const i=+b.dataset.pos,u=units[i];if(!u)continue;
  const tag=$('#chapterbtn11-'+i);
  if(tag){
   tag.hidden=i<hiddenUntil;
   const folded=folded11.has(u);tag.querySelector('button').setAttribute('aria-expanded',String(!folded));
   if(!tag.hidden&&folded)hiddenUntil=sectionEnd11(i)
  }
  const match=f==='all'||(f==='pending'?status11(u)!==3:f==='notes'?unresolved11(u)>0:status11(u)===+f);
  b.hidden=i<hiddenUntil||(onlyPicked&&!hasPicked(u))||!match;
  if(!b.hidden)n++
 }
 const end=$('#empty11');if(end)end.hidden=!!n
}
function bindChapters11(){
 const ls=$('#list');
 for(const b of ls.querySelectorAll('.thumb')){
  const i=+b.dataset.pos,u=units[i],section=u.work11?.section;verifyStatus11(u);
  const tag=document.createElement('span');tag.className='tinyStatus11';tag.dataset.stat=i;
  b.appendChild(tag);
  b.oncontextmenu=e=>{e.preventDefault();editSection11(i)};
  if(!section)continue;
  const row=document.createElement('div');row.className='section11 sub'+section.level;row.id='chapterbtn11-'+i;
  row.innerHTML='<button title="'+escapeText(section.title)+'">'+icon('chev',14)+'<span>'+escapeText(section.title)+'</span></button><button aria-label="Настроить раздел">···</button>';
  row.firstElementChild.onclick=()=>{folded11.has(u)?folded11.delete(u):folded11.add(u);applyFilter11()};
  row.lastElementChild.onclick=()=>editSection11(i);ls.insertBefore(row,b)
 }
 const info=document.createElement('p');info.id='empty11';info.textContent='Нет видимых страниц';ls.appendChild(info);
 syncStatus11();applyFilter11();refreshDesk11()
}
function editSection11(i=index){
 const u=units[i];if(!u)return;
 const section=u.work11?.section;
 showDialog('Главы и разделы','<form class="form" id="chapterForm11">'+
 select('chapterStart11','Начать с макета',units.map((q,k)=>[k,leafLabel(k)+(q.work11?.section?' · '+q.work11.section.title:'')]),i)+
 field('chapterName11','Название','<input id="chapterName11" required maxlength="100" placeholder="Название главы" value="'+escapeText(section?.title||'')+'">')+
 select('chapterLevel11','Уровень',[[1,'Глава'],[2,'Раздел внутри главы']],section?.level||1)+
 '<div class="row">'+(section?'<button type="button" id="removeSection11" class="soft">Убрать границу</button>':'<span></span>')+'<button class="accent">'+(section?'Сохранить':'Добавить')+'</button></div></form>'+
 '<div id="sections11">'+units.map((v,k)=>{
  const sec=v.work11?.section;if(!sec)return '';
  const last=sectionEnd11(k)-1;
  return '<div class="row sub'+sec.level+'"><button data-gosec11="'+k+'">'+escapeText(sec.title)+'<small>'+leafLabel(k)+(last!==k?' … '+leafLabel(last):'')+'</small></button><button class="soft" data-choose11="'+k+'">Выбрать</button><button class="icon" data-editsec11="'+k+'">'+icon('edit',15)+'</button></div>'
 }).join('')+'</div><p>Глава продолжается до следующей главы. «Выбрать» отмечает все её страницы для общей правки.</p>');
 $('#chapterStart11').onchange=e=>editSection11(+e.target.value);
 $('#chapterForm11').onsubmit=e=>{
  e.preventDefault();const title=$('#chapterName11').value.trim();if(!title)return;
  record();field11(u).section={title,level:+$('#chapterLevel11').value};reveal11(i);modal.close();renderList();requestPaint();$('#chapterbtn11-'+i)?.scrollIntoView({block:'nearest'})
 };
 if(section)click('#removeSection11',()=>{record();delete u.work11.section;folded11.delete(u);modal.close();renderList();requestPaint()});
 $$('[data-gosec11]').forEach(b=>b.onclick=()=>goto11(+b.dataset.gosec11));
 $$('[data-editsec11]').forEach(b=>b.onclick=()=>editSection11(+b.dataset.editsec11));
 $$('[data-choose11]').forEach(b=>b.onclick=()=>{
  const k=+b.dataset.choose11,stop=sectionEnd11(k);
  allLeaves().forEach(v=>v.picked=false);
  units.slice(k,stop).forEach(v=>leavesOf(v).forEach(c=>c.picked=true));
  index=k;onlyPicked=true;filterWork11='all';reveal11(k);modal.close();changeView('edit')
 })
}


// Comments live on a transparent DOM layer above the sheet. The export
// code only receives print objects, so review UI can never appear in a PDF.
let noteMode11=false,noteDraft11=null,stampNote11='';
function notesLayer11(){
 let layer=$('#notesLayer11');if(layer)return layer;
 layer=document.createElement('div');layer.id='notesLayer11';holder.appendChild(layer);
 for(const type of ['pointerdown','pointerup','pointermove','dblclick'])layer.addEventListener(type,e=>e.stopPropagation());
 layer.onclick=e=>{
  e.stopPropagation();
  const btn=e.target.closest?.('[data-pin11]');
  if(btn)return noteEdit11(+btn.dataset.pin11);
  if(!noteMode11)return;
  const r=holder.getBoundingClientRect();
  noteEdit11(-1,{x:clamp((e.clientX-r.left)/r.width),y:clamp((e.clientY-r.top)/r.height)})
 };
 return layer
}
function drawNotes11(){
 const l=notesLayer11(),n=notes11();
 l.hidden=!!(compare||selMode||!buffer||view!=='edit'||document.body.classList.contains('focus'));
 const key=JSON.stringify([n,noteMode11,noteDraft11]);
 if(stampNote11===key)return;
 stampNote11=key;l.classList.toggle('placing11',noteMode11);
 l.innerHTML=n.map((p,j)=>p.done&&!noteMode11?'':'<button aria-label="Комментарий '+(j+1)+'" title="'+escapeText(p.text)+'" data-pin11="'+j+'" class="'+(p.done?'resolved11':'')+'" style="left:'+100*p.x+'%;top:'+100*p.y+'%">'+(j+1)+'</button>').join('')+
 (noteDraft11?'<i style="left:'+100*noteDraft11.x+'%;top:'+100*noteDraft11.y+'%"></i>':'')
}
function closeNotes11(){
 noteMode11=false;noteDraft11=null;$('#noteBox11').hidden=true;
 $('#toolNote11').classList.remove('active');drawNotes11()
}
function notePanel11(html){
 if(objectMode)activateObjects(false);
 const el=$('#noteBox11');el.hidden=false;
 el.innerHTML='<div class="row"><h3>Комментарии</h3><button class="icon sm" id="closeNote11" aria-label="Закрыть">'+icon('close',15)+'</button></div>'+html;
 click('#closeNote11',closeNotes11);$('#toolNote11').classList.add('active');drawNotes11()
}
function noteList11(all=false){
 if(!buffer)return;
 if(objectMode)activateObjects(false);
 if(compare){compare=false;drawCompare()}
 if(selMode)$('#cancelArea')?.click();
 noteMode11=true;noteDraft11=null;
 const group=units.flatMap((u,i)=>(all||i===index)?notes11(u).map((p,j)=>({p,j,i})):[]);
 notePanel11('<p>Нажми на место на листе, чтобы оставить заметку.</p><div class="switch"><button id="oneNote11" class="'+(all?'':'chosen')+'">На листе</button><button id="allNotes11" class="'+(all?'chosen':'')+'">Вся книга</button></div>'+
 '<div class="scroll notes11">'+group.map(({p,j,i},k)=>'<button data-msg11="'+k+'"><b>'+(p.done?'Решено · ':'')+leafLabel(i)+' · № '+(j+1)+'</b>'+escapeText(p.text)+'</button>').join('')+'</div>');
 click('#oneNote11',()=>noteList11(false));click('#allNotes11',()=>noteList11(true));
 $$('[data-msg11]').forEach(b=>b.onclick=async()=>{
  const {i,j}=group[+b.dataset.msg11];if(i!==index)await goto11(i);
  if(index===i&&notes11()[j])noteEdit11(j)
 })
}
function noteEdit11(j,coords){
 const u=current(),p=notes11(u)[j];if(!coords&&!p)return;
 noteMode11=false;noteDraft11=coords||null;
 notePanel11('<textarea id="noteText11" maxlength="4000" rows="4" placeholder="Что поправить?" aria-label="Текст комментария">'+escapeText(p?.text||'')+'</textarea>'+
 '<div class="row"><button id="backNote11" class="soft">К списку</button><button class="accent" id="saveNote11">'+(p?'Сохранить':'Добавить')+'</button></div>'+
 (p?'<div class="row"><button class="link" id="resolve11">'+(p.done?'Открыть снова':'Отметить решённым')+'</button><button title="Удалить" id="dropNote11" class="icon">'+icon('trash',16)+'</button></div>':''));
 const el=$('#noteText11');
 click('#backNote11',()=>noteList11());
 const update=fn=>{
  if(u!==current())return closeNotes11();
  record();fn(field11(u).notes??=[]);closeNotes11();syncStatus11();applyFilter11();refreshDesk11()
 };
 click('#saveNote11',()=>{
  const text=el.value.trim();if(!text)return el.focus();
  update(a=>{if(p)p.text=text;else a.push({...coords,text,done:false})})
 });
 el.onkeydown=e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter')$('#saveNote11').click()};
 if(p){
  click('#dropNote11',()=>update(a=>a.splice(j,1)));
  click('#resolve11',()=>update(()=>p.done=!p.done))
 }
 el.focus()
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('#noteBox11').hidden&&!modal.open){e.stopImmediatePropagation();closeNotes11()}
},true);
function syncWorkspace11(navigation){
 if(!units.length||!$('#workStatus11'))return;
 if(workspaceDoc11!==docs){
  workspaceDoc11=docs;filterWork11='all';active11=null;
  if(typeof closeDesk11==='function')closeDesk11();
  if(typeof clearClipboard11==='function')clearClipboard11()
 }
 if(navigation&&active11!==current()||view!=='edit'){
  closeNotes11();active11=current();activeIndex11=index;
 }
 if(typeof refreshMount11==='function')refreshMount11();
 if(typeof syncNeighbors11==='function')syncNeighbors11();
 verifyStatus11(current());drawNotes11();
 syncStatus11();if(filterWork11!=='all')applyFilter11();
 clearTimeout(deskSync11);
 if(typeof refreshDesk11==='function')deskSync11=setTimeout(refreshDesk11,120)
}
function ui11(){
 const bar=$('#workbar11');
 const button=(suffix,ic,label,title)=>'<button id="tool'+suffix+'11" aria-label="'+title+'" title="'+title+'">'+icon(ic,16)+'<span>'+label+'</span>'+(suffix==='Note'?'<b hidden></b>':'')+'</button>';
 icons.note11='M5 4h14a2 2 0 012 2v10a2 2 0 01-2 2H9l-5 3v-3H3V6a2 2 0 012-2zM7 9h10m-10 4h6';
 icons.play11='M7 4.5v15l12-7.5z';
 icons.board11='M3 3h8v8H3zM14 5h7v10h-7zM5 14h6v7H5z';
 icons.sides11='M2 6h3v12H2zM8 4h8v16H8zM19 6h3v12h-3z';
 icons.boardCopy11='M9 8h11v13H9zM5 16H3V3h11v2';
 icons.check11='M9 3h6l1 2h4v16H4V5h4zM9 13l2 2 5-5';
 bar.innerHTML='<select id="workStatus11" title="Статус текущего макета" aria-label="Статус текущего макета">'+statusOptions11()+'</select><div class="panel">'+
 button('Desk','board11','Холст','Бесконечный холст в отдельном окне')+button('Mount','layers','Стол','Монтажный стол')+
 button('Copy','boardCopy11','Копировать','Копировать композицию')+button('Note','note11','Заметки','Комментарии на листе')+'</div>'+
 '<div class="panel">'+button('Near','sides11','Соседи','Сравнить соседние развороты')+
 button('Read','play11','Листать','Режим перелистывания')+button('Errors','check11','Проверка','Единая панель ошибок')+'</div>';
 $('#filter11').innerHTML=opts([['all','Все статусы'],['pending','Осталось'],...labels11.map((l,i)=>[i,l]),['notes','С заметками']],'all');
 $('#filter11').onchange=e=>{filterWork11=e.target.value;applyFilter11()};
 $('#workStatus11').onchange=e=>setStatus11(index,+e.target.value);
 click('#manage11',()=>editSection11());click('#toolDesk11',()=>openDesk11());
 click('#toolMount11',()=>toggleMount11());click('#toolCopy11',()=>copyDialog11());
 click('#toolNote11',()=>$('#noteBox11').hidden?noteList11():closeNotes11());
 click('#toolNear11',()=>toggleNeighbors11());click('#toolRead11',()=>reader11());
 click('#toolErrors11',()=>openErrors11())
}
ui11();

function guide11(){
 const tips=[
  ['edit','Правка на листе','Выбери сторону или разворот. Поставь «Без обрезки» у интерлиньяжа, чтобы вернуть текст в границы страницы. Для всей книги открой «Страница». Там же меняются фон и формат. Чтобы собрать строки в абзац, выдели их с Shift и нажми ⌘G. Разделить абзац можно через ⌘⇧G. Цвет плашки откроется по клику на её край. Зажми ⌘ или Ctrl при перетаскивании, чтобы отключить привязку.',''],
  ['layers','Слои и монтажный стол','Выбери фото, текст или фигуру. Нажми ] для переднего плана или [ для заднего. С ⌘ или Ctrl объект перемещается на один слой. В русской раскладке работают Х и Ъ. В меню «Ещё» включи «Монтажный стол» и перетащи объект за край листа. Его можно вернуть из списка. Пока он на столе, он сохраняется в проекте и исключён из печати.','toolMount11'],
  ['book','Главы и статусы','Нажми «+» рядом со «Страницами», чтобы вставить страницу или разворот. Затем добавь текст или фото. Задай начало главы или раздела, нажми «Выбрать», чтобы править всю главу, и отмечай готовые развороты.','manage11'],
  ['type','Связанные стили','Выбери область и тип текста. Создай стиль, сохрани и нажми «Связать». Для общей правки выбери «Изменить везде». Сначала посмотри сравнение.','styles'],
  ['boardCopy11','Копирование композиции','Выбери, что перенести, и сравни развороты до и после. Сними галочки с лишних. Тексты и фотографии останутся на своих страницах.','toolCopy11'],
  ['board11','Бесконечный холст','Расставь развороты рядом. Двойной клик откроет макет в редакторе. Позиции на холсте сохраняются отдельно от порядка страниц.','toolDesk11'],
  ['note11','Заметки','Выбери точку на листе, введи комментарий и нажми ⌘ или Ctrl вместе с Enter. «Вся книга» покажет заметки со всех разворотов.','toolNote11'],
  ['sides11','Соседние развороты','Сравни ритм трёх макетов. В центре можно продолжать правки. Нажми на соседний разворот, чтобы перейти к нему.','toolNear11'],
  ['play11','Перелистывание','Проверь последовательность стрелками или запусти автопоказ. Кнопка «В редактор» откроет тот разворот, на котором ты остановилась.','toolRead11'],
  ['check11','Проверка книги','В меню «Ещё» открой «Проверка вёрстки». Сверь содержание с исходным PDF, посмотри предупреждения о вёрстке и печати. Из списка можно перейти к месту на странице.','toolErrors11']
 ];
 showDialog('Как работать в Сдвиге','<div id="studioGuide11">'+tips.map(([ic,title,msg],i)=>'<button type="button" data-tip11="'+i+'"><span>'+icon(ic,18)+title+'</span><p>'+msg+'</p></button>').join('')+'</div><p>Для продолжения работы сохрани проект сочетанием ⌘S или Ctrl+S. Файл .sdvig открывается через «Открыть PDF».</p>',true);
 pubBack();
 for(const btn of $$('[data-tip11]'))btn.onclick=async()=>{
  const action=tips[+btn.dataset.tip11][3];
  modal.close();if(!units.length)return;
  if(action==='styles'){openProType();return}
  if(view!=='edit')await changeView('edit');
  if(action==='toolMount11'&&mountState11.open||action==='toolNear11'&&near11||action==='toolNote11'&&!$('#noteBox11').hidden)return;
  if(action)$('#'+action).click()
 }
}
click('#help11',guide11);
