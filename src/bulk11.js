// Analyse only placed source material. Reflow changes the row ids, so compare
// paragraph break positions and minimum point sizes, never line indices.
function bulkMetrics11(scene){
 if(!scene)return null;
 const blocks=new Map(),hits=new Set(),boxes=[];
 for(const q of scene.items){
  if(q.background||q.bookFurniture||q.role==='accent'||q.generated||q.opacity===0||!q.uid)continue;
  const isText=q.type==='text';
  if(!isText&&(q.type!=='image'||(q.opacity??1)<.65))continue;
  const key=(q.side??'')+'|'+q.uid.replace(/(@text\.\d+)\.\d+$/u,'$1');
  if(isText){
   const b=blocks.get(key)||{rows:[],size:Infinity};
   b.rows.push([q.rowNo??b.rows.length,q.text.trim().replace(/\s+/gu,' ')]);
   if(q.px>0)b.size=Math.min(b.size,q.px*scene.h);
   blocks.set(key,b)
  }
  if(q.angle)continue;
  const box=liveCropBox(q,scene.w/scene.h);
  if(box.h>0&&box.w>0)boxes.push({...box,isText,key})
 }
 for(const b of blocks.values())b.rows=b.rows.sort((a,b)=>a[0]-b[0]).map(r=>r[1]);
 boxes.sort((a,b)=>a.y-b.y);
 for(let i=0;i<boxes.length;i++){
  const a=boxes[i];
  for(let j=i+1;j<boxes.length;j++){
   const b=boxes[j];
   if(b.y>=a.y+a.h)break;
   if(a.key===b.key||!a.isText&&!b.isText)continue;
   const x=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x);
   const y=Math.min(a.y+a.h,b.y+b.h)-b.y;
   if(x>Math.min(a.w,b.w)*.08&&y>Math.min(a.h,b.h)*.24)
    hits.add([a.key,b.key].sort().join('/'))
  }
 }
 return {blocks,hits}
}
function bulkDiff11(before,after){
 if(!before||!after)return null;
 let breaks=0,smaller=0,minimum=Infinity,collisions=0;
 for(const [key,b] of after.blocks){
  const a=before.blocks.get(key);if(!a)continue;
  if(a.rows.length!==b.rows.length||b.rows.length>1&&a.rows.some((s,j)=>j<a.rows.length-1&&s!==b.rows[j]))breaks++;
  if(Number.isFinite(a.size)&&a.size-b.size>.1){smaller++;minimum=Math.min(minimum,b.size)}
 }
 for(const pair of after.hits)if(!before.hits.has(pair))collisions++;
 return {breaks,smaller,minimum,collisions}
}
// Keep the caller's dialog intact. Back/Escape returns to the parameters,
// and confirmation applies only the frozen previews in a single undo step.
function openBulk11({title='Массовые правки',indices,transform,after,note=''}){
 if($('#bulkReview11'))return;
 const rows=[],opened=modal.open;
 let locked=0;const unchanged=[];
 for(const i of new Set(indices)){
  const source=units[i];if(!source)continue;
  if(typeof isUnitLocked==='function'&&isUnitLocked(source)){locked++;continue}
  const original=JSON.stringify(source),draft=clone(source);
  transform(draft,i);
  if(JSON.stringify(draft)===original){unchanged.push(i);continue}
  rows.push({i,source,original,draft,label:leafLabel(i),include:true})
 }
 const dialog=document.createElement('dialog');
 dialog.id='bulkReview11';dialog.setAttribute('aria-labelledby','brTitle11');
 const iconButton=(id,g,t)=>'<button class="icon" id="br'+id+'11" title="'+t+'" aria-label="'+t+'">'+icon(g,17)+'</button>';
 dialog.innerHTML='<div class="row"><h2 id="brTitle11">'+escapeText(title)+'</h2>'+iconButton('Close','close','Закрыть сравнение')+'</div>'+
 '<div class="brWorkspace"><section class="brSide"><div class="row"><strong>Изменения</strong><b id="brProgress11"></b></div>'+
 '<div class="row brFilters"><button class="link" id="brSelect11">Снять все</button><label class="checks"><input type="checkbox" id="brRisk11">С замечаниями</label></div>'+
 '<div class="scroll" id="brList11">'+rows.map((r,n)=>'<div class="brEntry"><input type="checkbox" checked aria-label="Применить к макету '+r.label+'" data-br-check="'+r.i+'"><button data-br-show="'+r.i+'"><span>Стр. '+r.label+'</span><small>Ожидает проверки</small></button></div>').join('')+
 '<p id="brEmpty11" hidden></p></div><p id="brSkipped11"></p></section>'+
 '<section id="brView11"><div class="row"><div class="flex">'+iconButton('Prev','left','Предыдущий макет')+'<strong id="brPage11"></strong>'+iconButton('Next','right','Следующий макет')+'</div>'+
 '<div class="switch" id="brSwitch11"><button data-br-mode="both" class="chosen">Рядом</button><button data-br-mode="before">До</button><button data-br-mode="after">После</button></div></div>'+
 '<div class="brPair" data-view="both"><figure><figcaption>До</figcaption><img id="brBefore11" alt="Макет до правок" hidden></figure><figure><figcaption>После</figcaption><img id="brAfter11" alt="Макет с правками" hidden></figure><p id="brWait11" role="status">Загрузка…</p></div>'+
 '<p id="brDetail11"></p></section></div>'+
 '<div class="row brFoot"><p id="brMessage11" role="status"></p><button class="soft" id="brBack11">Назад</button><button class="accent" id="brApply11">Применить</button></div>';
 document.body.append(dialog);
 const get=k=>dialog.querySelector('#br'+k+'11');
 const alive=()=>dialog.open&&dialog.isConnected;
 let active=null,running=false,queued=null;
 const summary=get('Message'),start=get('Apply'),risk=get('Risk'),list=get('List');
 const photos=[get('Before'),get('After')];
 const reason=r=>r.error||!r.diff||!!(r.diff.breaks+r.diff.smaller+r.diff.collisions);
 const visible=()=>rows.filter(r=>!risk.checked||r.done&&reason(r));
 function update(){
  const picked=rows.filter(r=>r.include),done=rows.filter(r=>r.done);
  const count=picked.length,review=done.filter(reason).length;
  get('Progress').textContent=done.length+' / '+rows.length;
  summary.textContent=rows.length?'Выбрано '+count+' из '+rows.length+' · С замечаниями '+review:'Нет изменений для применения';
  get('Select').textContent=count?'Снять все':'Выбрать все';
  get('Select').disabled=!rows.length;
  start.disabled=!count;start.textContent='Применить'+(count?' · '+count:'');
  const show=visible(),idx=show.indexOf(active);
  get('Prev').disabled=idx<=0;get('Next').disabled=idx<0||idx===show.length-1;
  get('Empty').hidden=!!show.length;
  get('Empty').textContent=!rows.length?'Нет изменений':done.length===rows.length?'Замечаний нет':'Идёт проверка…'
 }
 function details(r){
  if(!r?.done)return 'Сверяем набор и расположение объектов…';
  if(r.error)return 'Не удалось построить сравнение. Проверь макет вручную.';
  if(!r.diff)return 'Текстовый слой недоступен для сравнения. Проверь макет визуально.';
  const d=r.diff;
  return 'Абзацы с новыми переносами · '+d.breaks+'　Уменьшен кегль · '+d.smaller+(d.smaller?' (до '+d.minimum.toFixed(1).replace('.',',')+' пт)':'')+'　Возможные новые наложения · '+d.collisions
 }
 function show(r,scroll=true){
  if(active)active.el.classList.remove('chosen');
  active=r||null;
  if(r){
   r.el.classList.add('chosen');
   if(scroll)r.el.scrollIntoView?.({block:'nearest'})
  }
  get('Page').textContent=r?'Стр. '+r.label:'—';
  for(const p of photos){p.hidden=true;p.removeAttribute('src')}
  get('Wait').hidden=false;get('Wait').textContent=r?'Загрузка…':get('Empty').textContent;
  get('Detail').textContent=r?details(r):'';
  queued=r||null;
  update();drain()
 }
 function step(n){
  const choices=visible(),r=choices[choices.indexOf(active)+n];if(r)show(r)
 }
 function close(){
  queued=null;
  if(opened)modal.removeEventListener('close',close);
  if(dialog.open)dialog.close();
  dialog.remove()
 }
 get('Skipped').textContent=[locked?'Защищено · '+locked:'',unchanged.length?'Без изменений · '+unchanged.length:'',note].filter(Boolean).join('　');
 get('Skipped').hidden=!get('Skipped').textContent;
 for(const [i,el] of [...list.querySelectorAll('.brEntry')].entries()){
  const r=rows[i];r.el=el;r.check=el.querySelector('input');
  r.check.checked=true;
  r.check.onchange=()=>{r.include=r.check.checked;update()};
  el.querySelector('button').onclick=()=>show(r,false)
 }
 get('Select').onclick=()=>{
  const all=!rows.some(r=>r.include);
  for(const r of rows)r.include=r.check.checked=all;
  update()
 };
 risk.onchange=()=>{update();const vis=visible();show(vis.includes(active)?active:vis[0])};
 for(const b of dialog.querySelectorAll('[data-br-mode]'))b.onclick=()=>{
  dialog.querySelector('.brPair').dataset.view=b.dataset.brMode;
  for(const m of dialog.querySelectorAll('[data-br-mode]'))m.classList.toggle('chosen',m===b)
 };
 get('Prev').onclick=()=>step(-1);get('Next').onclick=()=>step(1);
 get('Close').onclick=get('Back').onclick=close;
 dialog.oncancel=e=>{e.preventDefault();close()};
 dialog.addEventListener('keydown',e=>{
  e.stopPropagation();
  if(e.key==='Escape'){e.preventDefault();close();return}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
 });
 dialog.addEventListener('close',close,{once:true});
 if(opened)modal.addEventListener('close',close,{once:true});
 start.onclick=()=>{
  const selected=rows.filter(r=>r.include);if(!selected.length)return;
  // A second editor window might have written to the book in the meantime.
  if(selected.some(r=>units[r.i]!==r.source||JSON.stringify(r.source)!==r.original)){
   summary.textContent='Книга изменилась. Открой сравнение заново.';return
  }
  if(typeof versionCheckpoint==='function')versionCheckpoint(title);
  record();
  // Preserve the root object identity for the approval-state tracker.
  for(const {source,draft} of selected){
   for(const key of Object.keys(source))if(!Object.hasOwn(draft,key))delete source[key];
   Object.assign(source,draft)
  }
  close();if(opened)modal.close();
  if(after)after(selected.map(r=>r.i),unchanged);
  refresh()
 };
 // One PDF read at a time. Large previews are kept only for the current
 // spread. Other rows retain their tiny numeric reports, never canvases.
 async function read(r,full){
  const edge=full?1130:430,metrics=[],images=[];
  for(const root of [r.source,r.draft]){
   if(!alive()||full&&active!==r)return;
   const u=clone(root),buf=await prepare(u,r.i,edge);
   if(!alive()||full&&active!==r)return;
   const scene=liveScene(u,buf);
   metrics.push(bulkMetrics11(scene));
   if(full)images.push(jpegThumb(scene?renderLiveScene(scene,edge):material(buf,u,edge),edge,edge));
   await nextFrame()
  }
  if(!alive()||full&&active!==r)return;
  r.error=false;r.diff=bulkDiff11(...metrics);
  if(full){
   photos.forEach((p,i)=>{p.src=images[i];p.hidden=false});
   get('Wait').hidden=true
  }
  return true
 }
 async function drain(){
  if(running)return;
  running=true;
  try{
   while(alive()){
    const full=!!queued,r=queued||rows.find(a=>!a.done);
    queued=null;
    if(!r)break;
    await nextFrame();if(!alive())break;
    try{
     if(!await read(r,full))continue;
    }catch(e){
     if(!alive())break;
     r.error=true;
     if(active===r)get('Wait').textContent='Предпросмотр недоступен'
    }
    r.done=true;
    const riskFlag=reason(r);
    const info=r.el.querySelector('small');
    info.textContent=r.error?'Ошибка просмотра':!r.diff?'Сверить вручную':riskFlag?
     [r.diff.breaks?'Переносы':'',r.diff.smaller?'Кегль':'',r.diff.collisions?'Наложения':''].filter(Boolean).join(' · '):'Без замечаний';
    r.el.classList.toggle('issue',!!riskFlag);
    r.el.hidden=risk.checked&&!riskFlag;
    if(active===r)get('Detail').textContent=details(r);
    update();
    if(risk.checked&&(!active||active.el.hidden))show(visible()[0])
   }
  }finally{running=false}
 }
 dialog.showModal();update();show(rows.find(r=>r.i===index)||rows[0]);
 return dialog
}
