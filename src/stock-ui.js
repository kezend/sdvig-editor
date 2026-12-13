function openStock(){
 if(!units.length)return;
 const {pages,spreads}=stockPages();
 const here=pages.find(f=>f.i===index&&f.j===(focusSide??0))||pages[0];
 let f=here,opened=true,guides=false,tab='format',seq=0,timer,proof=null,drag=null,busy=false;
 const cache=new Map(),changes=new Set();
 const row=(...fields)=>'<div class="skRow">'+fields.join('')+'</div>';
 const numField=(key,label,min=0,max=3000)=>field('sk'+key,label,'<input type="number" id="sk'+key+'" value="'+f.c[key]+'" min="'+min+'" max="'+max+'" step=".1">');
 const choose=(key,label,opts)=>select('sk'+key,label,opts,f.c[key]);
 const btn=(key,text,k='soft')=>'<button type="button" class="'+k+'" id="sk'+key+'">'+text+'</button>';
 const locked=a=>typeof isUnitLocked==='function'&&isUnitLocked(a.u);
 const tabs=[['format','Формат'],['paper','Бумага'],['cut','Высечка']];
 const targets=[['both','Весь разворот'],['back','Зеркально на оборот'],['range','Диапазон полос'],['book','Вся книга']];
 if(pages.some(q=>q.leaf.picked))targets.splice(2,0,['picked','Выбранные полосы']);
 showDialog('Макет книги','<div id="skRoot"><div id="skLeft">'+
  '<div class="row skNav">'+btn('Prev',icon('left'),'icon')+'<span id="skCount"></span>'+btn('Next',icon('right'),'icon')+
  btn('Fold','Сложить','link')+btn('Guide','Разметка','link')+'</div>'+
  '<div id="skSpace"><div id="skPaper"><img id="skArt" draggable="false" alt="Физический разворот книги"></div><p id="skLoading">Собираю листы…</p></div>'+
  '<input type="range" min="1" max="'+spreads.length+'" step="1" id="skScrub" aria-label="Листать книгу">'+
  '<div id="skSides"></div><p id="skSub"></p></div>'+
  '<div id="skRight"><div id="skTabs" class="switch">'+tabs.map(([k,label])=>'<button type="button" data-sktab="'+k+'">'+label+'</button>').join('')+'</div>'+
  '<div id="skScroll"><fieldset class="form" id="skForm"></fieldset>'+
  '<p id="skIssues"></p><section id="skBatch" class="form">'+
  row(select('skScope','Скопировать параметры на',targets,here.back?'back':'both'),btn('Copy','Скопировать'))+
  '<input id="skRange" type="text" hidden placeholder="2–4, 7, 18" aria-label="Номера полос">'+
  row(btn('Reset','Сбросить полосу','link'),btn('Insert','+ Вклейка','link'))+
  '<p>Эти параметры действуют в макете книги и в его ZIP. Вёрстка в редакторе сохраняет исходные размеры.</p>'+
  '<p>Для печати — отдельные PDF блока и контуров, описание материалов и замечания. Профиль, вылеты и метки из раздела «В печать».</p></section></div>'+
  '<p id="skStatus" role="status"></p>'+row(btn('Apply','Применить'),btn('Print',icon('down',17)+'Для печати','accent'))+'</div></div>',true);
 modal.classList.add('skDialog');
 const get=id=>$('#sk'+id),root=get('Root'),formEl=get('Form'),art=get('Art'),space=get('Space'),paper=get('Paper'),status=get('Status');
 const live=()=>root.isConnected&&modal.open;
 const msg=t=>status.textContent=t;
 const bind=(key,fn)=>get(key).onclick=fn;
 const label=q=>'Полоса '+(q.idx+1);
 function size(){
  if(!proof)return;
  const {out}=proof,k=Math.min((space.clientWidth-12)/out.width,(space.clientHeight-12)/out.height);
  if(k>0){paper.style.width=out.width*k+'px';paper.style.height=out.height*k+'px'}
 }
 const resize=new ResizeObserver(size);resize.observe(space);
 const step=async(g)=>{
  if(!cache.has(g.i)){
   if(cache.size>4)cache.delete(cache.keys().next().value);
   cache.set(g.i,stockArtwork(g))
  }
  try{return await cache.get(g.i)}catch(e){cache.delete(g.i);throw e}
 };
 function schedule(delay=55,turn=0){
  const id=++seq;clearTimeout(timer);
  get('Loading').hidden=!!proof&&!turn;
  const at=f;
  timer=setTimeout(async()=>{
   try{
    const base=at.group.filter(Boolean),visible=new Set([...base,...base.map(q=>stockUnder(q,pages)),...(!opened?base.map(q=>q.back):[])].filter(Boolean));
    const films=new Map();
    for(const q of visible){
     const scene=await step(q);
     if(!live()||id!==seq)return;
     const face=stockFaceScene(scene,q,true);
     if(q===at){statusBar();get('Issues').textContent=[get('Issues').textContent,...stockDamage(q,face)].filter(Boolean).join(' ')}
     films.set(q,renderLiveScene(face,1030))
    }
    const old=art.getAttribute('src');
    proof=stockPreview(at.group,pages,films,opened,guides);
    if(turn&&old&&art.animate&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
     const flap=art.cloneNode();flap.removeAttribute('id');flap.className='skTurn';paper.appendChild(flap);
     flap.style.clipPath=turn>0?'inset(0 0 0 50%)':'inset(0 50% 0 0)';
     const anim=flap.animate([{transform:'rotateY(0deg)'},{transform:'rotateY('+(-turn*75)+'deg)',filter:'brightness(.83)',opacity:1,offset:.63},{transform:'rotateY('+(-turn*115)+'deg)',opacity:0}],{duration:390,easing:'ease-in-out'});
     anim.onfinish=()=>flap.remove();anim.oncancel=()=>flap.remove()
    }
    art.src=proof.out.toDataURL('image/png');art.hidden=false;size();get('Loading').hidden=true;
   }catch(e){if(live()&&id===seq){get('Loading').hidden=true;msg(e.message||'Не удалось показать разворот')}}
  },delay)
 }
 function statusBar(){
  const c=f.c,fold=f.group.some(q=>q?.c.kind==='fold');
  get('Prev').disabled=!f.turn;get('Next').disabled=f.turn>=spreads.length-1;
  get('Count').textContent='Разворот '+(f.turn+1)+' / '+spreads.length;
  get('Fold').hidden=!fold;get('Fold').textContent=opened?'Сложить':'Развернуть';
  get('Guide').classList.toggle('active',guides);
  const scrub=get('Scrub');scrub.value=f.turn+1;scrub.hidden=spreads.length<2;if(!scrub.hidden)rangeFill(scrub);
  const sides=get('Sides');
  sides.innerHTML=f.group.filter(Boolean).map(q=>'<button type="button" data-skside="'+q.idx+'" class="'+(q===f?'current':'')+'"><strong>'+label(q)+'</strong><small>'+stockWidth(q.c).toFixed(1)+' × '+q.c.height+' мм'+(q.c.kind==='fold'?' · сгиб':q.c.kind==='insert'?' · вклейка':'')+'</small></button>').join('');
  for(const button of sides.querySelectorAll('button'))button.onclick=()=>jump(pages[+button.dataset.skside]);
  const below=stockUnder(f,pages);
  get('Sub').textContent=guides?'Розовый — высечка, голубой — сгиб, охра — корешок.':c.holes!=='none'||c.paper==='vellum'?
    (below?'За листом видна полоса '+(below.idx+1)+'. ':'За листом нет полосы. ')+(c.holes!=='none'?'Окно можно перетащить на макете.':''):'Выбери полосу на макете. Листай стрелками или свайпом.';
  const issues=stockWarning(f);
  if(locked(f))issues.unshift('Полоса защищена.');
  if(c.fit==='cover')issues.push('Заполнение в край может обрезать текст.');
  get('Issues').textContent=issues.join(' ');
  get('Reset').disabled=locked(f);formEl.disabled=locked(f);
  get('Apply').textContent=changes.size?'Применить · '+changes.size:'Закрыть'
 }
 function jump(to){
  if(!to||busy)return;
  const turn=Math.sign(to.turn-f.turn);f=to;render();schedule(0,turn)
 }
 function switchTurn(i){
  const group=spreads[clamp(i,0,spreads.length-1)];
  if(group)jump(group[f.side]||group[0]||group[1])
 }
 function set(c){
  if(locked(f)||busy)return;
  f.c=stockLeaf(c);f.custom=true;changes.add(f);statusBar();schedule()
 }
 function render(){
  const c=f.c;msg('');
  for(const el of root.querySelectorAll('[data-sktab]'))el.classList.toggle('chosen',el.dataset.sktab===tab);
  const main=tab==='format'?
   choose('kind',label(f)+' · конструкция',[['sheet','Обычная полоса'],['insert','Вклейка'],['fold','Раскладушка']])+
   row(numField('width','Ширина, мм',10),numField('height','Высота, мм',10))+
   (c.kind==='fold'?numField('flap','Внешний клапан, мм',3,c.width)+'<p>Ширина задана в сложенном виде. Рисунок располагается по всей открытой полосе. Закрытая створка показывает участок её оборота при одинаковых размерах клапанов.</p>':'')+
   row(choose('fit','Вёрстка',[['contain','Вписать'],['cover','В край']]),choose('align','Выравнивание',[['middle','По центру'],['top','По верху'],['bottom','По низу']]))+
   numField('loss','Потеря у корешка, мм',0,Math.min(80,c.width*.45))+
   '<p>Корешок затемняет внутреннее поле только в просмотре. Толщину и крепление вклейки уточни в типографии.</p>':
   tab==='paper'?choose('paper',label(f)+' · материал',[['original','Как в редакторе'],['white','Белая бумага'],['cream','Кремовая'],['color','Цветная'],['vellum','Калька']])+
   (c.paper==='color'?field('sktone','Оттенок бумаги','<input type="color" id="sktone" value="'+c.tone+'">'):'')+
   (c.paper==='vellum'?numField('show','Просвечивание, %',0,100):'')+
   '<p>Цвет материала, просвечивание и тени видны в макете. Для печати цветную бумагу и кальку укажем в описании. Окрашенный фон вёрстки можно сохранить через «Как в редакторе».</p>':
   choose('holes',label(f)+' · окно',[['none','Без высечки'],['rect','Прямоугольник'],['ellipse','Овал или круг']])+
   (c.holes==='none'?'<p>Высечка открывает следующий лист. Для правильного совмещения скопируй её на оборот зеркально.</p>':
   row(numField('holeW','Ширина, мм',2,stockWidth(c)-2),numField('holeH','Высота, мм',2,c.height-2))+
   row(numField('x','Слева, мм',1,stockWidth(c)-c.holeW-1),numField('y','Сверху, мм',1,c.height-c.holeH-1))+
   '<p>Координаты от левого верхнего угла развёрнутой полосы. Контур идёт в отдельный технический PDF.</p>');
  formEl.innerHTML=main+(tab!=='format'&&(c.holes!=='none'||c.paper==='vellum')?
    choose('under','Что видно под листом',[['stack','Ближайшая полоса под листом'],['next','Следующая по номеру'],['previous','Предыдущая по номеру']]):'');
  for(const el of formEl.querySelectorAll('select,input')){
   const key=el.id.slice(2);
   const update=()=>{
    if(el.value==='')return;
    const value=el.type==='number'?Number(el.value):el.value;
    set({...f.c,[key]:value})
   };
   el.oninput=update;
   el.onchange=()=>{
    update();
    if(el.tagName==='SELECT'){render();return}
    for(const box of formEl.querySelectorAll('input[type=number]'))box.value=f.c[box.id.slice(2)]
   }
  }
  statusBar()
 }
 bind('Prev',()=>switchTurn(f.turn-1));bind('Next',()=>switchTurn(f.turn+1));
 get('Scrub').oninput=e=>switchTurn(+e.target.value-1);
 get('Scope').onchange=e=>get('Range').hidden=e.target.value!=='range';
 bind('Fold',()=>{opened=!opened;statusBar();schedule(0)});
 bind('Guide',()=>{guides=!guides;statusBar();schedule(0)});
 for(const b of root.querySelectorAll('[data-sktab]'))b.onclick=()=>{tab=b.dataset.sktab;render();get('Scroll').scrollTop=0};
 root.onkeydown=e=>{
  if(e.target.closest('input,select,textarea'))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();switchTurn(f.turn+(e.key==='ArrowRight'?1:-1))}
 };
 bind('Reset',()=>{if(!locked(f)){f.c={...f.def};f.custom=false;changes.add(f);render();schedule()}});
 bind('Copy',()=>{
  const key=get('Scope').value;
  let range;
  if(key==='range')try{range=parseRanges(get('Range').value,pages.length)}catch(e){msg(e.message);return}
  const targets=pages.filter(q=>q!==f&&!locked(q)&&(key==='book'||key==='both'&&q.group===f.group||key==='back'&&q===f.back||key==='range'&&range.has(q.idx+1)||key==='picked'&&q.leaf.picked));
  for(const q of targets){q.c=key==='back'?stockReverse(f.c):{...f.c};q.custom=true;changes.add(q)}
  statusBar();schedule();msg(targets.length?'Скопировано на полосы · '+targets.length:'Нет доступных полос. Проверь выбор и блокировки.')
 });
 function point(e){
  if(!proof)return null;
  const r=art.getBoundingClientRect();
  return {x:(e.clientX-r.left)*proof.out.width/r.width,y:(e.clientY-r.top)*proof.out.height/r.height}
 }
 art.onpointerdown=e=>{
  const p=point(e);if(!p||busy)return;
  const box=proof.boxes.find(b=>p.x>=b.dx&&p.x<=b.dx+b.width&&p.y>=b.y&&p.y<=b.y+b.h);
  if(!box)return;
  const q=box.f,c=q.c,x=(p.x-box.x)/box.scale-c.x,y=(p.y-box.y)/box.scale-c.y;
  drag={q,box,x,y,start:e.clientX,move:!locked(q)&&c.holes!=='none'&&x>=0&&x<c.holeW&&y>=0&&y<c.holeH};
  if(drag.move){tab='cut';jump(q)}
  art.setPointerCapture?.(e.pointerId)
 };
 art.onpointermove=e=>{
  if(!drag?.move)return;
  const p=point(e),{box,x,y}=drag;
  set({...f.c,x:+((p.x-box.x)/box.scale-x).toFixed(1),y:+((p.y-box.y)/box.scale-y).toFixed(1)});
  if(get('x'))get('x').value=f.c.x;if(get('y'))get('y').value=f.c.y;
  schedule(12)
 };
 art.onpointerup=e=>{
  if(!drag)return;const q=drag;drag=null;
  if(q.move)return;
  const delta=e.clientX-q.start;
  if(Math.abs(delta)>45)switchTurn(f.turn-Math.sign(delta));else jump(q.q)
 };
 art.onpointercancel=()=>drag=null;
 function save(add){
  if(busy)return;
  if(!changes.size&&!add){modal.close();return}
  pubCommit(add?'Добавление вклейки':'Макет книги',()=>{
   for(const q of changes){
    const target=q.u.prev?q.leaf:q.u,slot=q.u.prev?0:q.j;
    const data=readStock(target.stock)||[null,null];data[slot]=q.custom?{...q.c}:null;
    if(q.u.prev&&q.u.stock){q.u.stock[q.j]=null;if(!q.u.stock.some(Boolean))delete q.u.stock}
    if(data.some(Boolean))target.stock=data;else delete target.stock
   }
   if(add){
    const w=f.c.width*.72,h=f.c.height;
    const insert=pubSpecial('blank',f.u,0,{w:pts(w),h:pts(h)});
    insert.stock=[stockLeaf({width:w,height:h,kind:'insert',paper:'vellum'}),null];
    insert.s.paper='vellum';
    const order=units.slice();order.splice(f.i+1,0,insert);pubReorder(order,insert)
   }
  });
  notify(add?'После текущего макета добавлена пустая вклейка на кальке. Открой «Элементы», чтобы добавить текст или фото.':'Макет книги обновлён')
 }
 bind('Apply',()=>save(false));bind('Insert',()=>save(true));
 get('Insert').title='Сохранить изменения и добавить пустую вклейку на кальке после этого листа или разворота';
 bind('Print',async()=>{
  if(busy)return;
  busy=true;
  const disabled=[...root.querySelectorAll('button,input,select')].map(el=>[el,el.disabled]);
  disabled.forEach(([el])=>el.disabled=true);
  try{
   const zip=await stockPackage(pages,pressProfile,async(i,n)=>{
    if(!live())return false;
    msg(i<n?'Готовлю полосы · '+(i+1)+' / '+n:'Собираю ZIP…');await nextFrame();return live()
   });
   if(!live())return;
   download(zip,'Sdvig-Stock.zip');msg('ZIP готов. Для сохранения настроек в книге нажми «Применить».')
  }catch(e){if(live())msg(e.message||'Не удалось собрать ZIP')}
  finally{busy=false;disabled.forEach(([el,val])=>el.disabled=val)}
 });
 modal.addEventListener('close',function release(){
  modal.removeEventListener('close',release);seq++;clearTimeout(timer);resize.disconnect?.();cache.clear()
 });
 render();schedule(0)
}
