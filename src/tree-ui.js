// One active dialog owns a single PDF decode per size and a small preview
// cache. Replacing a branch cancels queued renders before scheduling new ones.
function openTree(){
 const unit=current(),idx=index;
 if(!unit||opening)return;
 const unavailable=msg=>{
  showDialog('12 вариантов','<div class="form"><p>'+msg+'</p><button type="button" class="soft" id="trOk">К вёрстке</button></div>');
  click('#trOk',()=>modal.close())
 };
 if(isUnitLocked(unit))return unavailable('Сними защиту листа, чтобы построить новые варианты. Закреплённые абзацы и фотографии можно оставить.');
 if(unit.special||unit.prev?.some(c=>c.special))return unavailable('Выбери страницу с текстом или фотографиями из PDF.');
 if([unit,...(spreadParts(unit)||[])].some(u=>u.story?.some(t=>typeof t==='string')))return unavailable('На этом листе используется ручной набор в режиме чтения. Для генерации выбери страницу с редактируемыми блоками PDF.');
 const strength=unit.s.stack?.length?activePresetLayers(unit.s).map(q=>q.s.power):[unit.s.power];
 if(!strength.some(n=>n>0))return unavailable('При смелости 0% сохраняется исходная вёрстка. Увеличь смелость на листе и открой варианты ещё раз.');
 const info=unit.spread?'Разворот ':'Страница ';
 const values=strength.map(n=>+n.toFixed(1)+'%').join(' / ');
 const fault=rollShape(unit.s,'book')==='fault';
 const hint=fault?'Варианты сохраняют разрезы и масштаб «Разлома». «Графика» меняет положение штрихов пресета.':
  'Для вёрстки без декора оставь «Графику» выключенной.';
 const tree=readTree(unit.tree)||{batches:[],active:0,stars:[],options:treeMask(),last:1};
 let currentBatch=tree.last,chosen=tree.active,onlyStars=false,large=false,closed=false,job=0,frame=0;
 let pending=null,big=null,observer=null;
 const urls=new Map(),failed=new Set();
 const get=k=>$('#tr'+k),btn=(k,title,cls='soft')=>'<button type="button" class="'+cls+'" id="tr'+k+'">'+title+'</button>';
 const cells=treeKnobs.map((title,i)=>'<label class="checks"><input type="checkbox" data-tr-flag="'+i+'">'+title+'</label>').join('');
 showDialog('12 вариантов',
  '<section id="trRoot"><div id="trSide" class="scroll">'+
   '<div id="trSummary"><b>'+info+leafLabel(idx)+'</b><strong>'+values+'</strong></div>'+
   '<h3>Что менять</h3><div id="trChecks">'+cells+'</div>'+
   '<p>Галочки действуют на следующую серию. '+hint+' Смелость и закреплённые объекты сохраняются.</p>'+
   btn('Branch',icon('plus',15)+'Ещё 12 от выбранного','accent')+
   btn('Fresh','12 от исходника')+
   '<h3>Дерево итераций</h3><div id="trHistory" class="scroll"></div>'+
   '<p>Дерево относится к этому листу. Новые правки текста и пресета будут видны во всех ветках.</p></div>'+
  '<div id="trMain"><div class="row" id="trTop"><div id="trTrail" class="scroll"></div>'+
    btn('Stars','☆ Избранное')+'</div>'+
   '<div class="scroll" id="trTiles"></div>'+
   '<div id="trZoom" hidden><img alt="Предпросмотр варианта" hidden><p></p></div>'+
   '<div id="trFoot"><div id="trInfo"><b id="trSelected"></b><span id="trStatus" aria-live="polite"></span></div>'+
    btn('View',icon('expand',16)+'Крупнее')+btn('Save','Сохранить дерево')+btn('Apply','Применить','dark')+
   '</div></div></section>',true);
 modal.classList.add('treeDialog');
 const root=get('Root'),tiles=get('Tiles'),status=get('Status');
 const flags=[...root.querySelectorAll('[data-tr-flag]')];
 flags.forEach((q,j)=>{q.checked=tree.options[j];q.onchange=()=>{tree.options=flags.map(f=>!!f.checked);sync()}});
 const live=()=>!closed&&root.isConnected&&modal.open;
 const name=n=>n?Math.ceil(n/12)+'.'+num((n-1)%12+1):'Исходник';
 const step=n=>'<button class="link" type="button" data-tr-step="'+n+'">'+name(n)+'</button>';
 function stop(){
  job++;if(frame)cancelAnimationFrame(frame);frame=0;
  observer?.disconnect();observer=null
 }
 function clear(){
  stop();closed=true;urls.clear();pending=null;big=null
 }
 modal.addEventListener('close',clear,{once:true});
 const initial=()=>{
  if(!tree.batches.length)treeGrow(tree,0,tree.options,Math.random,fault);
  if(tree.active)currentBatch=Math.ceil(tree.active/12);
  else chosen=(currentBatch-1)*12+1
 };
 initial();
 const draft=n=>({...unit,alt:treeNode(tree,n),tree:undefined});
 async function pixels(n,size,ticket){
  const key=n+'-'+size;
  if(urls.has(key))return urls.get(key);
  if(size>600)big??=prepare(unit,idx,1200);else pending??=prepare(unit,idx,475);
  const b=await (size>600?big:pending);
  if(!live()||ticket!==job)return;
  const src={input:b.input,under:b.under,cache:new Map()};
  const scene=liveScene(draft(n),src,false);
  if(!scene)throw Error('Для этого листа нет текстовых или графических объектов PDF.');
  if(!b.input.lines.length&&!b.input.images.some(q=>q.bitmap))throw Error('В этом PDF нет доступных для перестановки элементов.');
  const im=renderLiveScene(scene,size);
  const url=im.toDataURL('image/jpeg',size>600?.93:.88);im.width=im.height=1;
  if(urls.size>=52)urls.delete(urls.keys().next().value);
  urls.set(key,url);return url
 }
 function paintGrid(){
  stop();
  const ticket=job,queue=new Set(),cards=[...tiles.querySelectorAll('[data-tr-pick]')];
  const schedule=()=>{
   if(frame||!live()||ticket!==job||!queue.size)return;
   frame=requestAnimationFrame(async()=>{
    const el=queue.values().next().value;queue.delete(el);
    if(!el||!live()||ticket!==job){if(ticket===job)frame=0;return}
    const n=+el.dataset.trPick,im=el.querySelector('img');
    try{
     const url=await pixels(n,470,ticket);
     if(url&&live()&&ticket===job){im.src=url;im.hidden=false;el.dataset.rendered='1';failed.delete(n)}
    }catch(error){
     if(!live()||ticket!==job)return;
     el.querySelector('small').textContent=error.message||'Нет превью';failed.add(n);el.dataset.rendered='failed'
    }
    if(ticket!==job||!live())return;
    observer?.unobserve(el);frame=0;sync();schedule()
   })
  };
  if(typeof IntersectionObserver!=='undefined'){
   observer=new IntersectionObserver(records=>{
    if(ticket!==job||!live())return;
    for(const {target,isIntersecting} of records){
     if((isIntersecting||+target.dataset.trPick===chosen)&&!target.dataset.rendered)queue.add(target);else queue.delete(target)
    }
    schedule()
   },{root:tiles,rootMargin:'80px'})
  }
  const selected=cards.find(c=>+c.dataset.trPick===chosen);
  if(selected)queue.add(selected);
  for(const [i,c] of cards.entries()){
   if(observer)observer.observe(c);
   if(!observer||i<4)queue.add(c)
  }
  schedule()
 }
 function sync(){
  if(!live())return;
  const any=flags.some(q=>q.checked);
  get('Branch').disabled=!chosen||!any||failed.has(chosen);
  get('Fresh').disabled=!any;
  get('Apply').disabled=failed.has(chosen)||!!(chosen&&!urls.has(chosen+'-470')&&!urls.has(chosen+'-1200'));
  get('Apply').textContent=chosen?'Применить':'Вернуть исходник';
  get('Selected').textContent=chosen?'Вариант '+name(chosen):'Исходник';
  get('Stars').textContent=(onlyStars?'★ ':'☆ ')+'Избранное · '+tree.stars.length;
  get('Stars').disabled=!tree.stars.length;get('Stars').classList.toggle('trOn',onlyStars);
  const done=tiles.querySelectorAll('[data-rendered]').length,total=tiles.querySelectorAll('[data-tr-pick]').length;
  status.textContent=!any?'Отметь, что менять':failed.has(chosen)?'Этот вариант недоступен':large?'Смелость · '+values:
   done<total?'Превью · '+done+' / '+total:'Смелость · '+values;
  for(const el of tiles.querySelectorAll('[data-tr-pick]')){
   const on=+el.dataset.trPick===chosen;
   el.classList.toggle('trPicked',on);el.setAttribute('aria-pressed',String(on))
  }
  get('View').innerHTML=icon(large?'grid':'expand',15)+(large?'Все варианты':'Крупнее');
  get('Trail').innerHTML=step(0)+treeAncestors(tree,currentBatch).map(n=>icon('right',13)+step(n)).join('')+
   icon('right',13)+'<b>'+(onlyStars?'Избранное':'Серия '+currentBatch)+'</b>';
  get('Trail').scrollLeft=get('Trail').scrollWidth;
  for(const el of get('Trail').querySelectorAll('[data-tr-step]'))el.onclick=()=>{
   const n=+el.dataset.trStep;
   if(n)cycle(Math.ceil(n/12),n);
   else {chosen=0;large=true;show()}
  }
 }
 function history(){
  const host=get('History');
  host.innerHTML=tree.batches.map(({parent},i)=>{
   const depth=treeAncestors(tree,i+1).length;
   return '<button type="button" data-tr-batch="'+(i+1)+'" class="'+(!onlyStars&&i+1===currentBatch?'trOn':'')+'">'+
    '<span style="padding-left:'+Math.min(42,depth*9)+'px">'+(parent?'↳ ':'')+'Серия '+(i+1)+'</span><small>'+(parent?'от '+name(parent):'исходник')+'</small></button>'
  }).join('');
  for(const q of host.querySelectorAll('[data-tr-batch]'))q.onclick=()=>cycle(+q.dataset.trBatch);
  host.querySelector('.trOn')?.scrollIntoView({block:'nearest'})
 }
 function cycle(batch,id=(batch-1)*12+1){
  currentBatch=tree.last=batch;chosen=id;onlyStars=false;large=false;show()
 }
 function star(id,q){
  const pos=tree.stars.indexOf(id);
  if(pos>=0)tree.stars.splice(pos,1);else tree.stars.push(id);
  if(onlyStars&&pos>=0){
   if(!tree.stars.length)return cycle(currentBatch);
   if(chosen===id)chosen=tree.stars[0];show();return
  }
  q.textContent=tree.stars.includes(id)?'★':'☆';q.setAttribute('aria-pressed',String(tree.stars.includes(id)));sync()
 }
 function show(){
  stop();history();
  const zoom=get('Zoom');
  zoom.hidden=!large;tiles.hidden=large;
  if(large){
   const ticket=job,im=zoom.querySelector('img'),note=zoom.querySelector('p');
   im.hidden=true;note.hidden=false;note.textContent='Собираю увеличенный макет…';
   pixels(chosen,1200,ticket).then(url=>{
    if(!url||!live()||ticket!==job)return;
    failed.delete(chosen);im.src=url;im.hidden=false;note.hidden=true;sync()
   }).catch(err=>{
    if(!live()||ticket!==job)return;
    failed.add(chosen);note.textContent=err.message;sync()
   })
  }else{
   const ids=onlyStars?tree.stars:Array.from({length:12},(_,j)=>(currentBatch-1)*12+1+j);
   tiles.innerHTML=ids.map(id=>{
    const selected=tree.stars.includes(id),alt=treeNode(tree,id);
    const layout=treePattern(treeGrid(alt.keys));
    const label=alt.fault&&fault?'Разлом · '+num(layout+1):alt.book?bookPatterns[layout]:alt.keys[1]?randomFormNames[treePattern(alt.keys[1])]:'Вариант';
    return '<article><button type="button" data-tr-pick="'+id+'" aria-label="Вариант '+name(id)+'">'+
     '<span><small>···</small><img alt="Вёрстка '+name(id)+'" hidden></span>'+
     '<b>'+name(id)+' &nbsp; '+label+'</b></button>'+
     '<button type="button" data-tr-star="'+id+'" aria-label="Добавить или убрать из избранного" aria-pressed="'+selected+'">'+(selected?'★':'☆')+'</button></article>'
   }).join('');
   for(const q of tiles.querySelectorAll('[data-tr-pick]')){
    q.onclick=()=>{chosen=+q.dataset.trPick;currentBatch=tree.last=Math.ceil(chosen/12);sync()};
    q.ondblclick=()=>{q.onclick();large=true;show()}
   }
   for(const q of tiles.querySelectorAll('[data-tr-star]'))q.onclick=()=>star(+q.dataset.trStar,q);
   tiles.scrollTop=0;paintGrid()
  }
  sync()
 }
 function grow(parent){
  try{const n=treeGrow(tree,parent,flags.map(q=>!!q.checked),Math.random,fault);cycle(tree.last,n)}
  catch(e){status.textContent=e.message}
 }
 function commit(apply){
  if(!live()||unit!==units[idx]||isUnitLocked(unit))return;
  if(apply&&get('Apply').disabled)return;
  record();if(apply)tree.active=chosen;unit.tree=tree;
  if(apply){if(chosen)unit.alt=clone(treeNode(tree,chosen));else delete unit.alt}
  clear();modal.close();
  if(apply){index=idx;changeView('edit')}
  notify(apply?(chosen?'Применён вариант '+name(chosen):'Восстановлена исходная композиция'):'Дерево сохранено в проекте. Макет остался прежним.')
 }
 get('Stars').onclick=()=>{
  onlyStars=!onlyStars;large=false;
  if(onlyStars){if(!tree.stars.includes(chosen))chosen=tree.stars[0];currentBatch=tree.last=Math.ceil(chosen/12)}
  else chosen=(currentBatch-1)*12+1;
  show()
 };
 get('Branch').onclick=()=>grow(chosen);
 get('Fresh').onclick=()=>grow(0);
 get('Save').onclick=()=>commit(false);
 get('Apply').onclick=()=>commit(true);
 get('View').onclick=()=>{large=!large;show()};
 get('Zoom').onclick=()=>{large=false;show()};
 show()
}
if($('.rollChoice')&&!$('#treeQuick')){
 const el=document.createElement('button');
 el.id='treeQuick';el.type='button';el.textContent='12 вариантов';el.title='Выбрать композицию и продолжить ветку итераций';
 el.onclick=openTree;$('.rollChoice').append(el)
}
