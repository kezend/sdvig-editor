function pubToolbox(){
 if(!units.length)return;
 const count=pubRefreshIndex().faces.length;
 const menu=[
  ['Композиция',[
   ['tree','variants','12 вариантов','Выбор формы и дерево итераций'],
   ['evolution','curve','Этапы смелости','Что меняется от 0 до 100%'],
   ['direction','film10','Режиссура книги','Ритм, плотность и переходы'],
   ['timeline','curve','Шкала главы','Доли, смелость, зерно и якорь'],
   ['smart','wrap10','Умная перевёрстка','Колонки, обтекание и контраст']]],
  ['Собрать книгу',[
   ['order','layers','Порядок страниц','Перестановка, пустые полосы'],
   ['masters','paper','Мастер-страницы','Колонтитулы, номера и поля'],
   ['toc','lines','Оглавление','Из заголовков или вручную'],
   ['pairs','book','Развороты','Пары и одиночные листы'],
   ['stock','fold10','Макет книги','Калька, высечки и раскладушки']]],
  ['Редактировать',[
   ['pro','type','Типографика и стили','Связанные стили, оси шрифта и сетка'],
   ['locks','lock','Блокировки','Развороты, абзацы и фото'],
   ['search','search','Поиск и замена','По всей книге с подтверждением'],
   ['widows','type','Висячие строки','Начало и конец абзаца']]],
  ['Проверить и выпустить',[
   ['versions','clock','Версии','Черновики, сравнение и откат'],
   ['check','tick','Сверка с PDF','Потери, повторы и правки'],
   ['cover','jacket','Обложка','Корешок, клапаны и вылеты'],
   ['press','printer','В печать','Проверка полос, цвет и PDF'],
   ['idml','layers','В InDesign','IDML и связанные изображения']]]];
 const cards=menu.map(([section,rows])=>'<div><h3>'+section+'</h3>'+rows.map(([k,ic,name,sub])=>'<button type="button" data-pub="'+k+'">'+(ic==='lock'?lockGlyph(true):icon(ic,20))+'<span>'+name+'<small>'+sub+'</small></span></button>').join('')+'</div>').join('');
 showDialog('Книга','<div id="pubTools">'+cards+'</div><div class="pubCount"><button type="button" class="link" id="pubCreate18">'+icon('plus',16)+'Создать страницу</button><button type="button" class="link" id="bookGuide11">Как работать в Сдвиге</button><span>Полос · '+count+'</span><span>Защищено листов · '+units.filter(isUnitLocked).length+'</span><span>Вариантов · '+saved.length+'</span></div>',true);
 modal.classList.add('pubMenu');
 click('#bookGuide11',guide11);
 click('#pubCreate18',()=>{openInsert18();pubBack()});
 const commands={direction:()=>openDirection(),stock:()=>openStock(),evolution:()=>openEvolution(),tree:()=>openTree(),smart:()=>openSmart(),pro:()=>openProType(),idml:()=>openIdml(),order:openOrder,masters:openMasters,toc:openContents,pairs:layoutDialog,timeline:openTimeline,locks:openLocks,search:openBookSearch,widows:openWidows,versions:openVersions,check:openCollate,cover:openJacket,press:()=>pressDialog()};
 for(const b of $$('[data-pub]'))b.onclick=()=>{
  commands[b.dataset.pub]();
  if(!$('#pubTools')&&!$('#pubBack')&&modal.open&&modal.querySelector('.row h2'))pubBack()
 }
}
Object.assign(icons,{variants:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM17 13v9m-4-4h9',film10:'M2 5h20v14H2zM7 5v14M17 5v14M3 9h3m12 0h3M3 15h3m12 0h3',wrap10:'M2 4h20M2 8h8M2 12h8M2 16h8M2 20h20M13 8h9v8h-9z',fold10:'M2 5l6-2 8 2 6-2v16l-6 2-8-2-6 2zM8 3v16m8-14v16',curve:'M3 4v16h18M5 16C13 16 9 6 19 6M16 3h5v5',clock:'M4 7a9 9 0 1 1-1 9M4 3v5h5M12 7v6l4 2',jacket:'M2 4h20v16H2zM10 4v16m4-16v16M5 8h2m10 0h2'});
click('#pubOpen',pubToolbox);
const pubRangeInput=(name,title,v,a,b,step=1)=>field(name,title,'<input id="'+name+'" type="number" step="'+step+'" min="'+a+'" max="'+b+'" value="'+v+'">');
const pubTextInput=(name,title,v,cap=144)=>field(name,title,'<input id="'+name+'" type="text" maxlength="'+cap+'" value="'+escapeText(v)+'">');
const pubRow=(...fields)=>'<div class="pubFlex">'+fields.join('')+'</div>';
function pubBack(){
 const b=document.createElement('button');b.className='link';b.type='button';b.id='pubBack';b.innerHTML=icon('left',14)+'Книга';b.onclick=pubToolbox;
 const row=modal.querySelector('h2').parentElement;row.insertBefore(b,row.firstElementChild);row.querySelector('h2').style.flex='1'
}
function pubCommit(why,fn,full=true){
 if(full)versionCheckpoint(why);
 record();fn();pubRefreshIndex();
 if(objectMode)activateObjects(false);
 onlyPicked=false;focusSide=null;picking=false;lastPick=0;PAGE_CACHE.clear();
 modal.close();return changeView('edit')
}
// Remap explicit backing references and saved variant indices when the book changes.
function pubReorder(next,active){
 const old=units.slice();
 const remap=i=>i<0?i:next.indexOf(old[i]);
 const moved=new Set();
 for(const u of next){
  if(!u.timeline||isUnitLocked(u))continue;
  const t=u.timeline;
  if(!moved.has(t)){
   const indices=old.slice(t.from-1,t.to).map(a=>next.indexOf(a)+1).filter(n=>n>0);
   if(indices.length){t.from=Math.min(...indices);t.to=Math.max(...indices)}
   moved.add(t)
  }
 }
 for(const v of saved){const n=remap(v.i);if(n>=0)v.i=n;else v.i=0}
 for(const u of next)for(const part of [u,...(spreadParts(u)||[])])if(part.s.back>=0)part.s.back=remap(part.s.back);
 units=next;index=Math.max(0,next.indexOf(active));
 pubRefreshIndex()
}
function openOrder(){
 let draft=units.slice(),active=current();
 showDialog('Порядок страниц',
  '<div id="pubOrder"><div class="pubFlex"><button type="button" id="pubInsert" class="soft">'+icon('plus',15)+'Пустая полоса</button>'+
  '<select id="pubAt"><option value="after">После выбранного</option><option value="before">Перед выбранным</option></select>'+
  '<input type="number" min="1" max="64" id="pubQty" value="1" aria-label="Число полос"></div>'+
  '<p>Перетаскивай строки или укажи новое место. Пара перемещается целиком. Корзина убирает добавленные страницы и развороты. Нажми «Применить», чтобы сохранить порядок.</p>'+
  '<div id="pubList" class="scroll"></div><div class="row"><span id="pubSummary"></span><button type="button" class="accent" id="pubApplyOrder">Применить</button></div></div>',true);
 modal.classList.add('pubOrderDialog');pubBack();
 const list=$('#pubList');
 function choose(u){active=u;list.querySelectorAll('[data-order]').forEach(el=>el.classList.toggle('picked',draft[+el.dataset.order]===u))}
 function move(from,to){
  if(from<0||from>=draft.length||!Number.isFinite(to))return;
  const [v]=draft.splice(from,1);draft.splice(clamp(Math.round(to),0,draft.length),0,v);active=v;draw()
 }
 function draw(){
  let n=1;
  list.innerHTML=draft.map((u,i)=>{
   const a=n;n+=u.spread?2:1;
   return '<div draggable="true" data-order="'+i+'" class="pubSort '+(u===active?'picked':'')+'"><span class="pubHandle">⠿</span><b>'+num(a)+(a<n-1?'–'+num(a+1):'')+'</b>'+
    '<span class="pubFile">'+escapeText(pubLabel(u))+(u.special||created18(u)?'':' · '+(u.part.i+1))+'</span>'+
    (isUnitLocked(u)?lockGlyph(true):'')+
    ((u.special==='blank'||created18(u))&&!isUnitLocked(u)&&draft.length>1?'<button type="button" class="icon" data-forget aria-label="Удалить '+(u.spread?'разворот':'страницу')+' '+num(a)+'">'+icon('trash',16)+'</button>':'')+
    '<button class="icon" data-up title="Выше" '+(i?'':'disabled')+'>'+icon('chev',15)+'</button><button class="icon" data-down title="Ниже" '+(i===draft.length-1?'disabled':'')+'>'+icon('chev',15)+'</button>'+
    '<input type="number" aria-label="Место в списке" min="1" max="'+draft.length+'" value="'+(i+1)+'"></div>'
  }).join('');
  $('#pubSummary').textContent='Полос · '+(n-1)+'   /   Строк в списке · '+draft.length;
  for(const [i,e] of [...list.querySelectorAll('[data-order]')].entries()){
   const u=draft[i];
   e.onclick=evt=>{if(!evt.target.closest('button'))choose(u)};
   e.ondragstart=ev=>{ev.dataTransfer.setData('text/plain',String(i));ev.dataTransfer.effectAllowed='move';choose(u)};
   e.ondragover=ev=>{ev.preventDefault();e.classList.add('dropAt')};
   e.ondragleave=()=>e.classList.remove('dropAt');
   e.ondrop=ev=>{ev.preventDefault();ev.stopPropagation();const s=ev.dataTransfer.getData('text/plain');if(/^\d+$/.test(s))move(+s,i)};
   e.querySelector('[data-up]').onclick=()=>move(i,i-1);
   e.querySelector('[data-down]').onclick=()=>move(i,i+1);
   e.querySelector('input').onchange=ev=>move(i,+ev.target.value-1);
   const trash=e.querySelector('[data-forget]');
   if(trash)trash.onclick=()=>{draft.splice(i,1);if(active===u)active=draft[Math.min(i,draft.length-1)];draw()}
  }
  list.querySelector('.picked')?.scrollIntoView({block:'nearest'})
 }
 click('#pubInsert',()=>{
  const items=Array.from({length:clamp(Math.round(+$('#pubQty').value)||1,1,64)},()=>pubSpecial('blank',active));
  draft.splice(draft.indexOf(active)+Number($('#pubAt').value==='after'),0,...items);active=items[0];draw()
 });
 click('#pubApplyOrder',()=>{
  if(!draft.length)return;
  pubCommit('Порядок страниц',()=>pubReorder(draft,active));notify('Порядок сохранён. Номера и оглавление обновлены.')
 });
 draw()
}
function openWidows(){
 const n=publication.widows;
 form('Висячие строки','<p>Сколько строк абзаца должно остаться по обе стороны перехода в следующую колонку?</p>'+
 select('pubMinimum','Минимум строк',[[1,'Без ограничения'],[2,'2 строки'],[3,'3 строки'],[4,'4 строки']],n)+
 '<p>Действует при перевёрстке в колонках пресета и в режиме чтения. Редактор подбирает переносы и кегль. У готовых полос без перевёрстки и текста внутри изображений строки сохраняются как есть.</p>'+
 '<p>После применения проверь кегль в разделе «В печать».</p>','Применить к книге',()=>{
  const next=+$('#pubMinimum').value;
  pubCommit('Висячие строки',()=>publication.widows=next);notify(next>1?'Контроль строк включён':'Контроль строк отключён')
 });
 pubBack()
}
function openMasters(){
 const draft=clone(publication);
 let chosen=pubParts(current())[0].master.id,sel=()=>draft.templates.find(m=>m.id===chosen);
 const pick=[['all','Вся книга'],['one','Текущий лист или пара'],...(pickedCount()?[['picked','Выбранные страницы']]:[]),['range','Диапазон полос'],['odd','Нечётные полосы'],['even','Чётные полосы']];
 const rep=pubIndex().faces.length;
 showDialog('Мастер-страницы и нумерация',
 '<section id="pubMasterView"><div id="pubProof"><div id="pubModel"></div><p>Пример левой и правой полос. Текст и иллюстрации условные.</p></div>'+
 '<div class="pubPane"><div class="switch" id="pubTabs"><button class="chosen" data-mtab="style">Мастер</button><button data-mtab="paging">Нумерация</button></div>'+
 '<div class="scroll" id="pubSettings"><div class="form" id="pubStyle"></div><div id="pubPaging" class="form" hidden>'+
 (draft.folioLayout?'<p>Сейчас для номеров задано единое расположение.</p>'+check('pubRestoreMaster','Вернуть положение и стиль из мастер-страниц',false):'')+
 check('pubNums','Сквозная нумерация книги',draft.numbers)+
 pubRow(pubRangeInput('pubFirst','Начать с полосы',draft.start,1,rep),pubRangeInput('pubValue','Первый номер',draft.first,1,99999))+
 select('pubNumberStyle','Формат', [['1','1, 2, 3'],['01','01, 02, 03'],['001','001, 002, 003'],['roman','I, II, III']],draft.style)+
 check('pubReplace','Заменить распознанные номера PDF',draft.replace)+
 check('pubBlanks','Пропускать пустые полосы',draft.skipBlank)+check('pubExclude','Сохранять оформление защищённых листов',draft.excludeLocked)+
 '<p>Номера считаются по физическим полосам. Скрытые номера остаются в счёте. Напечатанные на изображении номера удалить автоматически нельзя.</p></div></div>'+
 '<div class="form pubAssign">'+select('pubScope','Где назначить мастер',pick,'all')+
 '<input id="pubRanges" type="text" placeholder="1–12, 27, 48" aria-label="Диапазон полос" hidden>'+
 '<p id="pubMasterNote"></p>'+pubRow('<button type="button" class="soft" id="pubUnassign">Без мастера</button>','<button type="button" id="pubAssign" class="accent">Применить</button>')+'</div></div></section>',true);
 modal.classList.add('pubMasterDialog');pubBack();
 const panel=$('#pubStyle');
 const bool=(id,v)=>{$(id).checked=!!v};
 bool('#pubNums',draft.numbers);bool('#pubReplace',draft.replace);bool('#pubBlanks',draft.skipBlank);bool('#pubExclude',draft.excludeLocked);
 function general(){
  if(publication.folioLayout)draft.folioLayout=$('#pubRestoreMaster')?.checked?null:{...publication.folioLayout,hidden:!$('#pubNums').checked};
  draft.numbers=$('#pubNums').checked;draft.replace=$('#pubReplace').checked;draft.skipBlank=$('#pubBlanks').checked;draft.excludeLocked=$('#pubExclude').checked;
  draft.start=clamp(Math.round(+$('#pubFirst').value)||1,1,rep);draft.first=clamp(Math.round(+$('#pubValue').value)||1,1,99999);draft.style=$('#pubNumberStyle').value
 }
 function preview(){
  general();
  const m=sel(),h=dimensions(current()).h,a=dimensions(current()).w/(current().spread?2:1);
  const page={w:a*2,h},idx=Math.max(1,draft.start,Math.min(rep-1,pubPosition(current())?.idx||1));
  const virtual=clone(draft);if(!virtual.name)virtual.name='Название книги';
  const model={...m,top:m.top.replace('{глава}',pubContents(draft).length?'{глава}':'Название главы')};
  const items=[];
  for(let j=0;j<2;j++){
   for(const [y,wd] of [[.19,.6],[.24,.44],[.42,.62],[.452,.66],[.484,.63],[.516,.65],[.548,.52],[.69,.63],[.722,.6],[.754,.62],[.786,.31]])
    items.push({type:'rect',x:.077+j/2,y,w:wd/2,h:y<.4?.033:.012,color:y<.4?'#dbdbe1':'#e7e7ea'});
  }
  items.push(...pubFurnish(current(),page,virtual,[0,1].map(j=>({j,idx:idx+j,leaf:{},master:model,use:true,x:j/2,w:.5,folioLayout:draft.folioLayout,number:draft.numbers&&(!!draft.folioLayout||m.folio),right:!!j}))));
  const c=renderLiveScene({...page,items},1100);
  $('#pubModel').innerHTML='<img alt="Мастер на развороте" src="'+c.toDataURL('image/png')+'">';
  c.width=c.height=1
 }
 function draw(){
  const m=sel();
  panel.innerHTML=pubRow(select('pubTemplate','Шаблон',draft.templates.map(a=>[a.id,a.name]),chosen),'<button id="pubNew" type="button" class="soft">'+icon('plus',14)+'Копия</button>')+
   pubRow(pubTextInput('pubMname','Имя мастера',m.name,50),pubTextInput('pubMbook','Название книги',draft.name||docs[0]?.name.replace(/\.pdf$/i,'')||''))+
   pubTextInput('pubMtop','Верхний колонтитул',m.top)+pubTextInput('pubMbottom','Нижний колонтитул',m.bottom)+
   '<p>Подстановки — {книга}, {глава}, {номер}, {всего}. Название главы берётся из оглавления.</p>'+
   pubRow(select('pubMfont','Гарнитура',families.map(v=>[v,v]),m.font),pubRangeInput('pubMsize','Кегль, пт',m.size,5,60,.5),pubRangeInput('pubMinset','Поле, мм',m.inset,2,80,.5))+
   pubRow(select('pubMslot','Позиция номера',[['outside','Снаружи'],['inside','У корешка'],['middle','По центру']],m.slot),select('pubMpos','Показывать',[['down','Внизу'],['up','Вверху'],['off','Скрыть']],m.folio?(m.atTop?'up':'down'):'off'))+
   pubRow(field('pubMcolor','Текст','<input type="color" id="pubMcolor" value="'+m.color+'">'),field('pubMaccent','Акцент','<input type="color" id="pubMaccent" value="'+m.accent+'">'),pubRangeInput('pubMbar','Полоса, мм',m.bar,0,40,.5))+
   check('pubMrule','Линия под верхним колонтитулом',m.rule)+
   pubRow('<button id="pubLogo" type="button" class="soft">'+(m.logo?'Заменить знак':'Добавить знак')+'</button>',m.logo?'<button class="link" id="pubDropLogo" type="button">Убрать</button>':'',pubRangeInput('pubMlogoSize','Знак, мм',m.logoSize,3,85))+
   '<input type="file" hidden id="pubLogoFile" accept="image/png,image/jpeg,image/webp">';
  bool('#pubMrule',m.rule);
  function read(){
   for(const k of ['name','top','bottom','font','slot','color','accent'])m[k]=$('#pubM'+k).value;
   for(const k of ['size','inset','bar','logoSize'])m[k]=+$('#pubM'+k).value;
   draft.name=$('#pubMbook').value;m.atTop=$('#pubMpos').value==='up';m.folio=$('#pubMpos').value!=='off';m.rule=$('#pubMrule').checked;
   Object.assign(m,pubMaster(m));
   preview()
  }
  for(const el of panel.querySelectorAll('input,select'))if(!['pubTemplate','pubLogoFile'].includes(el.id)){el.oninput=read;el.onchange=read}
  $('#pubTemplate').onchange=e=>{chosen=e.target.value;draw()};
  click('#pubNew',()=>{
   if(draft.templates.length>=48)return;
   const copy={...m,id:pubID(),name:m.name+' · копия'};draft.templates.push(copy);chosen=copy.id;draw()
  });
  click('#pubLogo',()=>$('#pubLogoFile').click());
  $('#pubLogoFile').onchange=async e=>{
   const f=e.target.files?.[0];if(!f)return;
   try{
    const bytes=new Uint8Array(await f.arrayBuffer()),image=await assetFromBytes(bytes);
    const key='img'+pubID();assets[key]=image;assetData[key]=bytes;m.logo=key;
    if(panel.isConnected)draw()
   }catch{$('#pubMasterNote').textContent='Не получилось прочитать изображение.'}
  };
  if($('#pubDropLogo'))click('#pubDropLogo',()=>{m.logo='';draw()});
  read()
 }
 function apply(remove){
  general();
  const scope=$('#pubScope').value,id=remove?'none':chosen;
  let range;
  if(scope==='range'){
   try{range=parseRanges($('#pubRanges').value,rep);if(!range.size)throw Error('Укажи номера полос')}
   catch(e){$('#pubMasterNote').textContent=e.message;return}
  }
  const dest=pubIndex().faces.filter(f=>scope==='all'||(scope==='one'?f.u===current():scope==='picked'?f.leaf.picked:scope==='range'?range.has(f.idx):f.idx%2===(scope==='odd'?1:0)));
  pubCommit('Мастер-страницы',()=>{
   publication=readPublication(draft);
   if(scope==='all')publication.master=remove?'':chosen;
   for(const f of dest){
    if(scope==='all'){delete f.leaf.masterId;delete f.leaf.sideMasters;delete f.u.masterId}
    else if(f.pair&&!f.u.prev){f.u.sideMasters??={};f.u.sideMasters[f.j]=id}
    else f.leaf.masterId=id
   }
  });notify(remove?'Мастер снят':'Мастер и нумерация обновлены')
 }
 click('#pubAssign',()=>apply(false));click('#pubUnassign',()=>apply(true));
 $('#pubScope').onchange=e=>$('#pubRanges').hidden=e.target.value!=='range';
 for(const b of $$('[data-mtab]'))b.onclick=()=>{
  const paging=b.dataset.mtab==='paging';$('#pubStyle').hidden=paging;$('#pubPaging').hidden=!paging;
  $$('[data-mtab]').forEach(a=>a.classList.toggle('chosen',a===b));$('#pubSettings').scrollTop=0
 };
 for(const b of $$('#pubPaging input,#pubPaging select'))b.onchange=b.oninput=preview;
 draw()
}

async function pubDetectHeads(faces,step){
 const found=[],seen=new Set();
 let failed=0;
 for(const [i,f] of faces.entries()){
  if(!step(i,failed))return null;
  if(f.leaf.part.special||seen.has(f.leaf))continue;
  seen.add(f.leaf);
  const leaf=f.leaf,p=leaf.part;
  try{
   let lines=await docs[p.d].pdf.lines(p.i);
   if(p.cut)lines=mapRegions(lines,p.cut==='R'?.5:0,0,.5,1,0,0,1,1);
   const input={lines,canvas:{width:p.w,height:p.h}},heads=new Set(sourceHeadingIndices(input));
   for(const b of detectTextBlocks(input)){
    if(b.role!=='head'&&!b.rows.every(k=>heads.has(k)))continue;
    const key=pubKey(leaf,!f.u.prev&&f.u.spread&&b.x+b.w/2>.5?1:0);
    let title=joinBlockText(b.rows.map(k=>({text:leaf.titles?.[k]??lines[k]?.text}))).trim();
    if(!title||/^\d+$/.test(title))continue;
    const row={key,parts:b.rows.map(k=>lines[k]?.text||''),rows:b.rows,title,level:/^\d+\.\d+/.test(title)?2:1};
    row.title=pubLiveTitle(row,leaf);
    found.push(row)
   }
  }catch(e){failed++}
  if(i%5===4)await new Promise(resolve=>setTimeout(resolve,0))
 }
 step(faces.length,failed);
 return {found,failed}
}
function openContents(){
 const {faces,byKey}=pubRefreshIndex(),real=faces.filter(f=>!f.leaf.special);
 if(!real.length)return notify('Добавь исходные страницы PDF');
 const o=publication,was=faces.some(f=>f.leaf.special==='toc'),here=pubPosition(current());
 const place=[...(was?[['same','На прежнем месте']]:[]),['begin','В начале'],['title','После первого листа или пары'],['current','Перед текущим листом или парой'],['end','В конце']];
 const pick=here?.leaf.special?real[0]:here;
 let rows=pubContents().map(t=>({...t,on:true})),busy=false;
 showDialog('Оглавление',
 '<section id="pubTOC"><div class="form">'+
 pubRow(pubTextInput('pubTname','Название',o.tocName,68),select('pubTpos','Куда вставить',place,place[0][0]))+
 pubRow(select('pubTfont','Гарнитура',families.map(f=>[f,f]),o.tocFont),pubRangeInput('pubTsize','Кегль, пт',o.tocSize,7,32),pubRangeInput('pubTcount','Глав на полосе',o.perPage,3,28))+
 check('pubTnums','Включить нумерацию книги',o.numbers||!was)+'</div>'+
 '<div class="row pubTactions"><button type="button" class="soft" id="pubScan">Найти заголовки</button><button type="button" class="link" id="pubTall">Все</button><button type="button" class="link" id="pubTclear">Снять</button><span id="pubTstatus"></span></div>'+
 '<p>Проверь названия и задай уровень 1 или 2. Номера слева соответствуют текущим полосам. После вставки они пересчитаются. Правка названия здесь меняет только оглавление.</p>'+
 '<div id="pubSections" class="scroll"></div>'+
 '<div class="pubFlex"><input type="number" min="1" max="'+faces.length+'" value="'+pick.idx+'" id="pubTtarget" aria-label="Номер полосы"><input id="pubTtitle" maxlength="420" type="text" placeholder="Название главы вручную"><button class="soft" type="button" id="pubTadd">'+icon('plus',16)+'Добавить</button></div>'+
 '<div class="row"><button type="button" class="link" id="pubTdelete" '+(was?'':'hidden')+'>Убрать оглавление</button><p id="pubTnote"></p><button type="button" class="accent" id="pubTgo">'+(was?'Обновить':'Вставить')+'</button></div></section>',true);
 modal.classList.add('pubTDialog');pubBack();
 const list=$('#pubSections'),status=$('#pubTstatus'),note=$('#pubTnote');
 $('#pubTnums').checked=o.numbers||!was;
 const take=()=>rows.filter(r=>r.on&&r.title.trim());
 const per=()=>clamp(Math.round(+$('#pubTcount').value)||12,3,28);
 function count(){
  const total=take().length;
  $('#pubTgo').disabled=busy||!total;
  if(!busy)status.textContent='Выбрано '+total+' из '+rows.length+' · Полос '+Math.ceil(total/per())
 }
 function draw(){
  rows.sort((a,b)=>(byKey.get(a.key)?.idx||0)-(byKey.get(b.key)?.idx||0));
  list.innerHTML=rows.map((t,i)=>'<div class="pubEntry" data-section="'+i+'"><input type="checkbox" aria-label="Включить главу"><b>'+num(byKey.get(t.key)?.idx||0)+'</b><input type="text" maxlength="420" aria-label="Текст главы" value="'+escapeText(t.title)+'"><select aria-label="Уровень заголовка">'+opts([[1,'1'],[2,'2']],t.level)+'</select></div>').join('')||'<p>Здесь появятся главы. Можно добавить их вручную.</p>';
  for(const [i,el] of [...list.querySelectorAll('.pubEntry')].entries()){
   const t=rows[i],[ch,title]=el.querySelectorAll('input');
   ch.checked=t.on;ch.onchange=()=>{t.on=ch.checked;count()};
   title.oninput=()=>{t.title=title.value;t.manual=true;ch.checked=t.on=true;count()};
   el.querySelector('select').onchange=e=>t.level=+e.target.value
  }
  count()
 }
 async function scan(){
  if(busy)return;
  busy=true;$('#pubScan').disabled=true;count();note.textContent='';
  const result=await pubDetectHeads(faces,i=>{
   if(!list.isConnected||!modal.open)return false;
   status.textContent='Ищем · '+i+' / '+faces.length;return true
  });
  if(!result||!list.isConnected||!modal.open)return;
  const tag=t=>t.key+'/'+t.rows?.join('.'),have=new Set(rows.map(tag));
  for(const t of result.found)if(!have.has(tag(t))){rows.push({...t,on:true});have.add(tag(t))}
  busy=false;$('#pubScan').disabled=false;
  note.textContent=result.failed?'Не удалось прочитать '+result.failed+' листов. Проверь их вручную.':!rows.length?'Заголовки не найдены. Добавь главы вручную.':'';
  draw()
 }
 click('#pubScan',scan);
 click('#pubTall',()=>{rows.forEach(q=>q.on=true);draw()});
 click('#pubTclear',()=>{rows.forEach(q=>q.on=false);draw()});
 $('#pubTcount').oninput=count;
 click('#pubTadd',()=>{
  const f=faces[(+$('#pubTtarget').value)-1],title=$('#pubTtitle').value.trim();
  if(!title||!f||f.leaf.special){note.textContent='Укажи номер исходной полосы и название главы.';return}
  note.textContent='';const row={key:f.key,title,rows:[],level:1,manual:true,on:true};
  rows.push(row);$('#pubTtitle').value='';draw();list.querySelector('[data-section="'+rows.indexOf(row)+'"]')?.scrollIntoView({block:'nearest'})
 });
 function apply(remove){
  const chapters=remove?[]:take();
  if(!remove&&!chapters.length)return;
  if(faces.some(f=>f.leaf.special==='toc'&&(isUnitLocked(f.u)||isUnitLocked(f.leaf)))){
   note.textContent='Сначала сними защиту со старого оглавления.';return
  }
  const next=[];let prior=-1,now=0;
  for(const u of units){
   if(u===current())now=next.length;
   for(const leaf of (u.prev?.some(c=>c.special==='toc')?u.prev:[u])){
    if(leaf.special==='toc'){if(prior<0)prior=next.length}
    else next.push(leaf)
   }
  }
  const where=$('#pubTpos').value,at=where==='same'?Math.max(0,prior):where==='title'?1:where==='end'?next.length:where==='current'?now:0;
  const pages=Array.from({length:Math.ceil(chapters.length/per())},(_,i)=>pubSpecial('toc',real[0].u,i));
  next.splice(at,0,...pages);
  const config=readPublication({...o,tocName:$('#pubTname').value.trim()||'Содержание',tocSize:+$('#pubTsize').value,tocFont:$('#pubTfont').value,perPage:per(),toc:chapters,numbers:remove?o.numbers:$('#pubTnums').checked});
  pubCommit('Оглавление',()=>{
   units.filter(u=>u.prev?.some(q=>q.special==='toc')).forEach(rememberPair);
   publication=config;pubReorder(next,pages[0]||next[now]||next[0])
  });
  notify(remove?'Оглавление убрано':'Оглавление обновлено. В экранном PDF главы станут ссылками.')
 }
 click('#pubTgo',()=>apply(false));click('#pubTdelete',()=>apply(true));
 draw();if(!rows.length)scan().catch(failure)
}
function openPageNumbers(){
 const u=current(),count=pubIndex().faces.length;
 if(!u||!count)return;
 const d=clone(publication),m=pubParts(u)[0].master;
 const f=d.folioLayout||readFolioLayout(m);
 let place=(f.atTop?'top':'bottom')+'-'+f.slot;
 const options=[['outside','Снаружи'],['middle','По центру'],['inside','У корешка']];
 const tiles=['top','bottom'].map(edge=>options.map(([slot,label])=>{
  const title=(edge==='top'?'Сверху':'Снизу')+' · '+label.toLowerCase();
  return '<button type="button" aria-label="'+title+'" title="'+title+'" data-place="'+edge+'-'+slot+'">'+
   '<i class="miniPair '+edge+' '+slot+'" aria-hidden="true"><b>2</b><b>3</b></i>'+label+'</button>'
 }).join('')).join('');
 form('Номера страниц',
 '<div id="folioView"><div id="folioProof"><div id="folioCanvas"></div><p id="folioCaption"></p></div>'+
 '<div id="folioOptions">'+select('folioMode','Для всей книги',[['custom','Настроить'],['hide','Скрыть номера'],['original','Вернуть исходные номера PDF']],f.hidden?'hide':'custom')+
 '<fieldset id="folioFields"><div id="folioGrid">'+tiles+'</div>'+
 pubRow(pubRangeInput('folioInset','По горизонтали, мм',f.inset,2,80,.5),pubRangeInput('folioVertical','По вертикали, мм',f.vertical,2,80,.5))+
 pubRow(select('folioFont','Шрифт',families.map(v=>[v,v]),f.font),pubRangeInput('folioSize','Кегль, пт',f.size,5,60,.5),
 field('folioInk','Цвет','<input type="color" id="folioInk" value="'+f.color+'">'))+
 check('folioAuto','Подбирать цвет под фон страницы',f.autoInk)+
 pubRow(pubRangeInput('folioStart','С какой страницы',Math.min(count,d.start),1,count),pubRangeInput('folioFirst','Первый номер',d.first,1,99999),
 select('folioFormat','Формат',[['1','1, 2, 3'],['01','01, 02, 03'],['001','001, 002, 003'],['roman','I, II, III']],d.style))+
 check('folioBlanks','Пропускать пустые страницы',d.skipBlank)+'</fieldset>'+
 '<p>Защищённые листы сохранят оформление. Цифры внутри картинок и сканов останутся на месте.</p></div></div>',
 'Применить ко всей книге',()=>{
  update();
  pubCommit('Номера страниц',()=>{publication=readPublication(d)});
  notify('Нумерация обновлена для всей книги')
 });
 modal.classList.add('folioDialog');
 const bool=(id,on)=>{$('#'+id).checked=on};
 bool('folioAuto',f.autoInk);bool('folioBlanks',d.skipBlank);
 function update(){
  const mode=$('#folioMode').value,active=mode==='custom';
  $('#folioFields').hidden=$('#folioFields').disabled=!active;
  d.numbers=active;d.replace=true;d.excludeLocked=true;
  if(!active){
   d.folioLayout=mode==='hide'?{...f,hidden:true}:null;
   $('#folioCanvas').innerHTML='';
   $('#folioCaption').textContent=mode==='hide'?'Распознанные номера будут скрыты. Счёт страниц сохранится.':'На страницах снова появятся исходные номера из PDF.';
   return
  }
  const [edge,slot]=place.split('-');
  for(const b of $$('#folioGrid button'))b.setAttribute('aria-pressed',String(b.dataset.place===place));
  const n=(id,def)=>Number($('#folio'+id).value)||def;
  $('#folioInset').disabled=slot==='middle';
  Object.assign(f,{hidden:false,slot,atTop:edge==='top',inset:n('Inset',11),vertical:n('Vertical',11),font:$('#folioFont').value,
   size:n('Size',10),color:$('#folioInk').value,autoInk:$('#folioAuto').checked});
  d.start=clamp(Math.round(n('Start',1)),1,count);d.first=clamp(Math.round(n('First',1)),1,99999);
  d.style=$('#folioFormat').value;d.skipBlank=$('#folioBlanks').checked;
  d.folioLayout=readFolioLayout(f);
  const {w,h}=dimensions(u),page={w:u.spread?w:2*w,h};
  const idx=Math.max(2,Math.ceil(d.start/2)*2),items=[];
  const faces=[0,1].map(j=>({j,idx:idx+j,leaf:{},master:m,use:false,x:j/2,w:.5,number:true,right:!!j,folioLayout:d.folioLayout}));
  for(const j of [0,1]){
   for(const [i,wd] of [.47,.61,.67,.64,.65,.67,.39,.61,.67,.64,.5].entries())
    items.push({type:'rect',x:.08+j/2,y:i?.28+.04*i:.18,w:wd/2,h:i?.012:.034,color:i?'#e2e1e7':'#c7c6cc'})
  }
  items.push(...pubFurnish(u,page,d,faces));
  const canvas=renderLiveScene({...page,items},1080);
  $('#folioCanvas').innerHTML='<img alt="Пример положения номеров" src="'+canvas.toDataURL('image/png')+'">';
  canvas.width=canvas.height=1;
  $('#folioCaption').textContent='Пример разворота '+pubPage(idx,d)+'–'+pubPage(idx+1,d)+' · '+(f.atTop?'сверху':'снизу')+' '+options.find(v=>v[0]===slot)[1].toLowerCase()
 }
 for(const b of $$('#folioGrid button'))b.onclick=()=>{place=b.dataset.place;update()};
 $('#folioInk').oninput=()=>bool('folioAuto',false);
 $('#folioOptions').oninput=update;$('#folioOptions').onchange=update;
 update()
}
click('#pageNumbers',openPageNumbers);
