function openDirection(){
 if(!units.length)return;
 const count=units.length,initial=units,all=initial.map((u,i)=>i);
 const usable=all.filter(i=>!initial[i].special&&!initial[i].prev?.some(v=>v.special));
 const marked=usable.filter(i=>(initial[i].prev||[initial[i]]).every(c=>c.picked));
 const defaults=marked.length>=2?marked:usable.length?usable:all;
 const button=(name,label,kind='soft')=>'<button type="button" class="'+kind+'" id="dir'+name+'">'+label+'</button>';
 const number=(name,label,n,min,max)=>'<input aria-label="'+label+'" type="number" value="'+n+'" id="dir'+name+'" step="1" min="'+min+'" max="'+max+'">';
 const place=(letter,numId,idx)=>'<div class="dirEnd"><div class="row"><h3>'+letter+' · '+(numId==='A'?'Начало':'Конец')+'</h3>'+
   number(numId,'Номер макета '+letter,idx+1,1,count)+button('Go'+numId,'Показать','link')+'</div>'+
   '<div class="dirPreset"><select aria-label="Источник стиля '+letter+'" id="dirStyle'+numId+'"></select>'+
   '<span id="dirLevel'+numId+'" hidden>'+number('Power'+numId,'Смелость '+letter,100,0,200)+'%</span></div></div>';
 const caption=(name,label)=>'<span>'+label+'<b id="dir'+name+'">—</b></span>';
 showDialog('Режиссура книги',
  '<section id="dirRoot"><div id="dirBoard">'+
   '<div class="row"><div id="dirToggle" class="switch">'+button('Before','Сейчас','chosen')+button('After','С переходом','')+'</div>'+
   '<div class="flex">'+button('ZoomOut',icon('minus',15),'icon')+'<span id="dirZoom"></span>'+button('ZoomIn',icon('plus',15),'icon')+'</div></div>'+
   '<div id="dirStrip" aria-label="Лента макетов" tabindex="0"><div id="dirTrack"></div></div>'+
   '<div class="row dirBar">'+button('Prev',icon('left',16),'icon')+number('Index','Текущий макет',index+1,1,count)+'<span>/ '+count+'</span>'+
    button('Next',icon('right',16),'icon')+'<input type="range" min="0" max="'+Math.max(1,count-1)+'" value="'+index+'" id="dirSeek" aria-label="Перейти к макету">'+
    button('Edit','Открыть макет','soft')+'</div>'+
   '<section id="dirAnalytics"><div class="row"><h3>Ритм книги</h3><span id="dirProgress" role="status"></span></div>'+
    '<div id="dirChart" role="slider" tabindex="0" aria-label="Перейти к макету на графике" aria-valuemin="1" aria-valuemax="'+count+'"></div>'+
    '<div id="dirStats">'+caption('Ink','Плотность')+caption('Space','Воздух')+caption('Match','Сходство с предыдущим')+'</div>'+
    '<div class="row" id="dirWarnings"><label>Похожие пары от '+number('Threshold','Порог сходства',80,1,100)+'%</label>'+button('Find','К следующей паре')+'</div>'+
    '<p>Плотность оцениваем по контрасту с бумагой. Воздух — доля свободных зон. Сходство соседей считаем по расположению пятен и цвету.</p></section></div>'+
   '<div class="scroll" id="dirPanel"><div class="row"><h3>Переход между макетами</h3>'+button('Demo','Пример','link')+'</div>'+
    '<p>Задай границы кнопками А и Б в ленте или введи номера. Разворот считается за один шаг.</p>'+
    place('А','A',defaults[0])+place('Б','B',defaults.at(-1))+
    select('dirMode','Как меняется композиция',directionModes,'soft')+
    '<div id="dirSub">'+field('dirPeak','Пиковая смелость, % от заданной',number('Peak','Пик',145,100,200))+
    field('dirCycles','Число появлений Б',number('Cycles','Повторы',2,2,9))+'</div>'+
    '<div id="dirCurve"></div><p id="dirHint"></p>'+
    check('dirPaper','Смешивать и цвет бумаги')+
    (marked.length>=2?check('dirPicked','Только полностью выбранные',true):'')+
    '<p>«Как на листе» сохраняет крайний макет. Выбор пресета меняет и его. У каждой страницы остаются её текст, фото и закрепления. Переход меняет смесь пресетов и смелость.</p>'+
    '<div id="dirFooter"><p id="dirInfo" role="status"></p>'+button('Apply','Применить переход','accent')+'</div></div></section>',true);
 modal.classList.add('directionDialog');
 const get=id=>$('#dir'+id),root=get('Root'),strip=get('Strip'),track=get('Track'),graph=get('Chart');
 const live=()=>root.isConnected&&modal.open&&units===initial;
 const ref={A:get('A'),B:get('B')};
 const bind=(id,fn)=>get(id).onclick=fn;
 const addr=j=>'№ '+num(j+1);
 let planKey='',plan=[],after=false,options,changes=[],drafts=new Map(),cursor=index,cell=254;
 let err='',again=0,scrollTicket=0,graphTicket=0,job=0;
 let busy=false,barrier=null;
 const neighbors=new WeakMap();
 const memory=new Map(),stats=new Map(),failed=new Set(),cards=new Map(),loaded=new WeakMap();
 const zoomBase=254;
 const chosen=i=>after&&drafts.has(i)?drafts.get(i):initial[i];
 const measured=i=>stats.get(chosen(i));
 const likeness=i=>{
  if(i<1)return null;
  const a=measured(i-1),b=measured(i);
  if(!a||!b)return null;
  const cached=neighbors.get(b);
  if(cached?.left===a)return cached.value;
  const value=directionSimilarity(a,b);
  neighbors.set(b,{left:a,value});return value
 };
 const threshold=()=>clamp(Math.round(+get('Threshold').value)||80,1,100);
 const locked=u=>timelineSkip(u);
 function statusName(s){
  if(s.stack?.length)return 'Микс · '+presetRows(s).filter(q=>!q.muted&&q.weight).map(q=>(COLLECTION[q.edition]?.[0]||'Основа')+' '+q.weight+'%').join(' / ');
  if(!eff(s))return 'Оригинал';
  return seriesLabel(s)+' · '+s.power+'%'
 }
 function selectEndpoint(key){
  const list=get('Style'+key),q=initial[+ref[key].value-1];
  const prev=list.querySelector('option')?list.value:'here';
  const name=q?'Как на листе · '+statusName(q.s):'Как на листе';
  list.innerHTML=opts([['here',name],['plain','Оригинал PDF'],...catalogEditions.map(i=>[i,COLLECTION[i][0]])],prev);
  list.title=name
 }
 function pick(key,i){
  ref[key].value=i+1;selectEndpoint(key);update()
 }
 function config(){
  const option=(key)=>get('Style'+key).value;
  const power=key=>clamp(+get('Power'+key).value||0,0,200);
  return {from:+ref.A.value-1,to:+ref.B.value-1,left:option('A'),right:option('B'),powerA:power('A'),powerB:power('B'),
   mode:get('Mode').value,peak:clamp(+get('Peak').value,100,200),cycles:clamp(Math.round(+get('Cycles').value),2,9),
   paper:get('Paper').checked,picked:!!get('Picked')?.checked}
 }
 function curve(){
  const {mode,cycles,peak,from,to}=options;
  const n=Math.max(0,to-from);
  const poly=(fn,sc)=>Array.from({length:121},(_,j)=>j*2+','+(75-68*fn(j/120)/sc).toFixed(2)).join(' ');
  const w=t=>directionTime(t,mode,cycles);
  const path=(points,color)=>'<polyline points="'+points+'" stroke="'+color+'" stroke-width="2" fill="none" stroke-linejoin="round"/>';
  const dots=n&&n<=65?Array.from({length:n+1},(_,j)=>'<circle cx="'+(j*240/n)+'" cy="'+(75-68*w(j/n))+'" r="'+(n>22?1.8:3.5)+'" fill="var(--p)"/>').join(''):'';
  get('Curve').innerHTML='<svg viewBox="-8 0 256 84" aria-label="Доля Б от начала до конца"><path d="M0 7H240 M0 41H240 M0 75H240" stroke="#dedde6"/>'+
   path(poly(w,1),'var(--p)')+dots+(mode==='peak'?path(poly(t=>directionPower(t,mode,peak)-1,1),'#dd651d'):'')+'</svg>';
  const warn=mode==='repeat'&&n<2*cycles-1?' Для такого ритма нужно хотя бы '+(cycles*2)+' макетов.':'';
  get('Hint').textContent='Фиолетовая линия показывает долю Б.'+(mode==='peak'?' Оранжевая — прибавку смелости.':'')+warn
 }
 function update(toggle=after){
  after=toggle;options=config();
  const {mode,from,to,picked}=options;
  for(const k of ['A','B'])get('Level'+k).hidden=['plain','here'].includes(get('Style'+k).value);
  get('Sub').hidden=!['peak','repeat'].includes(mode);
  get('Peak').parentElement.hidden=mode!=='peak';get('Cycles').parentElement.hidden=mode!=='repeat';
  const key=JSON.stringify(options);
  if(key!==planKey){
   planKey=key;plan=directionPlan(options,initial);
   changes=plan.filter(q=>!q.skip);
   drafts=new Map(changes.map(q=>[q.i,q.draft]));
   for(const k of [...stats.keys()])if(!loaded.has(k))stats.delete(k);
   for(const k of [...memory.keys()])if(!loaded.has(k))memory.delete(k);
   for(const k of [...failed])if(!loaded.has(k))failed.delete(k)
  }
  err=!plan.length?'Начало должно идти раньше конца.':
   !changes.length?'Нет доступных макетов. Проверь диапазон и блокировки.':'';
  if(!err){
   const a=directionStyle(initial[from],options.left,options.powerA),b=directionStyle(initial[to],options.right,options.powerB);
   if(!eff(a)&&!eff(b)&&!options.paper&&options.left==='here'&&options.right==='here')err='На обоих макетах исходная вёрстка. Выбери пресет или нажми «Пример».';
   if(!err&&mode==='repeat'&&to-from<2*options.cycles-1)err='Увеличь диапазон или уменьши число повторов.'
  }
  if(!err&&[initial[from],initial[to]].some(u=>u.special||u.prev?.some(v=>v.special)))err='Выбери границы на обычных листах, без оглавления и пустых вставок.';
  if(err)after=false;
  const skipped=plan.filter(q=>q.skip&&q.skip!=='Образец').length;
  get('Info').textContent=err||'Макетов к изменению · '+changes.length+(skipped?'. Пропущено · '+skipped:'')+(picked?'. Только выделение':'');
  get('Apply').disabled=!!err;get('Apply').textContent=after?'Применить переход':'Показать переход';
  get('After').disabled=!!err;
  get('Edit').title=after?'Открыть исходный макет без применения перехода':'Открыть текущий макет';
  get('Before').classList.toggle('chosen',!after);get('After').classList.toggle('chosen',after);
  curve();job++;paint();queue();
  if(after&&changes.length&&(cursor<from||cursor>to))go(changes[0].i)
 }
 function paintCard(i){
  const node=cards.get(i);if(!node)return;
  const u=chosen(i),k=locked(u),url=memory.get(u),similar=likeness(i);
  const img=node.querySelector('img'),empty=node.querySelector('.dirWait');
  if(url){
   if(node.seen!==u)img.src=url;
   node.seen=u
  }else if(node.seen!==u){img.removeAttribute('src');node.seen=null}
  img.hidden=!url;empty.hidden=!!url;empty.textContent=failed.has(u)?'Проверь лист':'…';
  node.classList.toggle('dirHere',i===cursor);
  node.classList.toggle('dirSimilar',similar!=null&&similar>=threshold());
  node.classList.toggle('dirProposed',after&&drafts.has(i));
  const label=node.querySelector('.dirStyle'),text=k||statusName(u.s);
  label.textContent=text;label.title=text;
  const flag=node.querySelector('.dirFlag');
  flag.textContent=similar==null?'':similar+'%';flag.title='Сходство с предыдущим макетом';
  for(const key of ['A','B']){
   const el=node.querySelector('[data-mark="'+key+'"]');
   el.disabled=!!u.special||!!u.prev?.some(z=>z.special);
   el.classList.toggle('dirSet',+ref[key].value===i+1)
  }
 }
 function windowRange(){
  const lo=Math.floor((strip.scrollLeft||0)/cell),span=Math.ceil((strip.clientWidth||750)/cell);
  return [Math.max(0,lo-2),Math.min(count,lo+span+3)]
 }
 function paint(){
  const [lo,hi]=windowRange();
  for(const [i,el] of cards)if(i<lo||i>=hi){el.remove();cards.delete(i)}
  for(let i=lo;i<hi;i++){
   if(!cards.has(i)){
    const el=document.createElement('div');
    el.className='dirCard';el.dataset.dirCard=i;
    el.innerHTML='<button type="button" class="dirImage" aria-label="К макету '+(i+1)+'"><img hidden alt=""><span class="dirWait">…</span><b class="dirFlag"></b></button>'+
     '<div class="dirTag"><b>'+addr(i)+'</b><span class="dirStyle"></span><button type="button" data-mark="A" title="Начать здесь">А</button><button type="button" data-mark="B" title="Закончить здесь">Б</button></div>';
    el.querySelector('.dirImage').onclick=()=>go(i);
    for(const key of ['A','B'])el.querySelector('[data-mark="'+key+'"]').onclick=()=>{pick(key,i);go(i)};
    cards.set(i,el);track.append(el)
   }
   const el=cards.get(i);
   el.style.left=(i*cell)+'px';el.style.width=(cell-8)+'px';paintCard(i)
  }
  track.style.width=(count*cell)+'px';
  get('Index').value=cursor+1;get('Seek').value=cursor;get('Seek').disabled=count===1;rangeFill(get('Seek'));
  get('Zoom').textContent=Math.round(cell/zoomBase*100)+'%';
  get('Prev').disabled=!cursor;get('Next').disabled=cursor===count-1;
  get('ZoomOut').disabled=cell<=145;get('ZoomIn').disabled=cell>=550;
  drawChart()
 }
 function updateCounter(){
  let errors=0,done=0;
  for(let i=0;i<count;i++){if(measured(i))done++;if(failed.has(chosen(i)))errors++}
  get('Progress').textContent=(done+errors<count?'Анализ · ':'Готово · ')+done+' / '+count+(errors?' · Ошибок '+errors:'')
 }
 function drawChart(){
  if(!live())return;
  updateCounter();
  const span=1000/count,pos=i=>(i+.5)*span,y=v=>98-v*.96;
  const stat=measured(cursor),match=likeness(cursor);
  const pct=n=>n!=null?n+'%':'—';
  get('Ink').textContent=pct(stat?.density);get('Space').textContent=pct(stat?.space);get('Match').textContent=pct(match);
  const rules=[],peers=[];
  for(const [k,color] of [['density','#6046ee'],['space','#11826b']]){
   let line='',carry=false;
   for(let i=0;i<count;i++){
    const m=measured(i);if(!m||m.error){carry=false;continue}
    const x=pos(i).toFixed(2),v=y(m[k]).toFixed(2);
    line+=(carry?'L':'M')+x+' '+v+'l.02 0';carry=true
   }
   rules.push('<path d="'+line+'" stroke="'+color+'" stroke-width="2.4" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round" fill="none"/>')
  }
  for(let i=1;i<count;i++){
   const score=likeness(i);
   if(score!=null&&score>=threshold())peers.push(i)
  }
  const {from,to}=options;
  graph.innerHTML='<svg viewBox="0 0 1000 100" preserveAspectRatio="none">'+
   (from>=0&&to<count&&from<to?'<rect y="0" x="'+from*span+'" width="'+(to-from+1)*span+'" height="100" fill="#6046ee0c"/>':'')+
   '<path d="M0 25H1000M0 50H1000M0 75H1000" stroke="#e2e2e9" stroke-width=".7"/>'+
   peers.map(i=>'<rect x="'+(pos(i)-2)+'" width="4" height="100" fill="#dd721454"/>').join('')+rules.join('')+
   '<line stroke="#2b293e" stroke-width="1.4" vector-effect="non-scaling-stroke" x1="'+pos(cursor)+'" x2="'+pos(cursor)+'" y1="0" y2="100"/></svg>';
  graph.setAttribute('aria-valuenow',cursor+1);
  get('Find').disabled=!peers.length;
  get('Find').textContent=peers.length?'Следующая пара · '+peers.length:'Совпадений нет';
  get('Find').onclick=()=>{if(peers.length)go(peers.find(i=>i>cursor)??peers[0])}
 }
 function next(){
  const visible=[...cards.keys()].sort((a,b)=>Math.abs(a-cursor)-Math.abs(b-cursor));
  for(const i of visible)if(!memory.has(chosen(i))&&!failed.has(chosen(i)))return i;
  for(let n=0;n<count;n++){
   const i=(cursor+n)%count;
   if(!stats.has(chosen(i))&&!failed.has(chosen(i)))return i
  }
  return -1
 }
 function queue(){
  clearTimeout(again);
  again=setTimeout(work,65)
 }
 async function work(){
  if(busy||!live())return;
  busy=true;
  try{
   while(live()){
    const i=next();if(i<0)break;
    const u=chosen(i),now=job;
    try{
     await nextFrame();if(!live())break;
     if(now!==job)continue;
     const b=await prepare(u,i,456);
     if(!live())break;
     if(now!==job||u!==chosen(i))continue;
     const sheet=material(b,u,456);
     const value=directionMeasure(sheet),url=sheet.toDataURL('image/jpeg',.9);
     sheet.width=sheet.height=1;
     if(!live())break;
     stats.set(u,value);
     memory.delete(u);memory.set(u,url);
     if(memory.size>Math.max(22,cards.size)){
      const keep=new Set([...cards.keys()].map(chosen));
      for(const k of memory.keys())if(!keep.has(k)){memory.delete(k);break}
     }
    }catch(e){if(now===job&&live())failed.add(u)}
    if(!live())break;
    paintCard(i);paintCard(i+1);
    if(!graphTicket)graphTicket=setTimeout(()=>{graphTicket=0;if(live())drawChart()},cards.has(i)?35:180)
   }
  }finally{busy=false}
 }
 function go(i,position=true){
  cursor=clamp(Math.round(i)||0,0,count-1);
  if(position){
   const width=strip.clientWidth||750;
   strip.scrollLeft=clamp((cursor+.5)*cell-width/2,0,Math.max(0,count*cell-width))
  }
  paint();queue()
 }
 function arrow(e){
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  go(e.key==='Home'?0:e.key==='End'?count-1:cursor+(e.key==='ArrowLeft'?-1:1))
 }
 const close=()=>{
  clearTimeout(again);clearTimeout(graphTicket);cancelAnimationFrame(scrollTicket);
  barrier?.disconnect?.();stats.clear();memory.clear();cards.clear();failed.clear();job++
 };
 for(const u of initial)loaded.set(u,true);
 for(const k of ['A','B']){
  selectEndpoint(k);
  bind('Go'+k,()=>go(+ref[k].value-1));
  ref[k].onchange=()=>{selectEndpoint(k);update()};
  get('Style'+k).onchange=()=>update(true);
  get('Power'+k).onchange=()=>{const n=get('Power'+k);n.value=clamp(+n.value||0,0,200);update(true)}
 }
 for(const key of ['Mode','Peak','Cycles','Paper','Picked'])if(get(key))get(key).onchange=()=>{
  if(key==='Peak'||key==='Cycles'){
   const el=get(key);el.value=clamp(Math.round(+el.value),+el.min,+el.max)
  }
  update(true)
 };
 bind('Demo',()=>{
  const from=defaults[0],to=defaults.at(-1);
  pick('A',from);pick('B',to);
  get('StyleA').value='40';get('StyleB').value='1';
  get('PowerA').value=15;get('PowerB').value=100;
  get('Mode').value='soft';update(true);go(Math.round((from+to)/2))
 });
 bind('Prev',()=>go(cursor-1));bind('Next',()=>go(cursor+1));
 bind('ZoomIn',()=>{cell=Math.min(550,cell+52);paint();go(cursor)});
 bind('ZoomOut',()=>{cell=Math.max(145,cell-52);paint();go(cursor)});
 get('Index').onchange=()=>go(+get('Index').value-1);
 get('Seek').oninput=()=>go(+get('Seek').value);
 get('Threshold').onchange=()=>{get('Threshold').value=threshold();paint()};
 strip.onkeydown=graph.onkeydown=arrow;
 strip.onscroll=()=>{
  if(scrollTicket)return;
  scrollTicket=requestAnimationFrame(()=>{
   scrollTicket=0;if(!live())return;
   const left=strip.scrollLeft||0,width=strip.clientWidth||750;
   if((cursor+.5)*cell<left||(cursor+.5)*cell>left+width)cursor=clamp(Math.floor((left+width/2)/cell),0,count-1);
   paint();queue()
  })
 };
 strip.onwheel=e=>{
  if(!e.deltaX&&e.deltaY&&strip.scrollWidth>strip.clientWidth&&!e.ctrlKey){
   const x=strip.scrollLeft;strip.scrollLeft+=e.deltaY*(e.deltaMode===1?17:1);
   if(x!==strip.scrollLeft)e.preventDefault()
  }
 };
 graph.onpointerdown=e=>{
  const box=graph.getBoundingClientRect();
  if(box.width)go(Math.floor((e.clientX-box.left)*count/box.width))
 };
 graph.onpointermove=e=>{
  const box=graph.getBoundingClientRect();if(!box.width)return;
  const i=clamp(Math.floor((e.clientX-box.left)*count/box.width),0,count-1);
  const m=measured(i);
  graph.title=addr(i)+(m?' · Плотность '+m.density+'% · Воздух '+m.space+'%':'')
 };
 bind('Before',()=>{if(after)update(false)});
 bind('After',()=>{if(!after)update(true)});
 bind('Edit',()=>{
  close();modal.close();index=cursor;onlyPicked=false;picking=false;changeView('edit')
 });
 bind('Apply',()=>{
  if(err||get('Apply').disabled)return;
  if(!after){update(true);return}
  if(!live()||!changes.length)return;
  if(typeof versionCheckpoint==='function')versionCheckpoint('Режиссура книги');
  record();close();
  for(const {i,draft} of changes)units[i]=draft;
  index=cursor;onlyPicked=false;picking=false;modifiedOnly=false;modal.close();
  changeView('grid');notify('Переход применён · '+changes.length+' макетов')
 });
 modal.addEventListener('close',close,{once:true});
 barrier=new ResizeObserver(()=>{if(live())paint();else close()});barrier.observe(strip);
 update(false);go(cursor)
}
