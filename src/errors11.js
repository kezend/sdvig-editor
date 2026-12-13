// One report per layout. Keep only descriptions, normalized bounds and
// stable issue fingerprints, never decoded photo buffers or PDF canvases.
function issueId11(fields){
 const s=JSON.stringify(fields);
 let h=2166136261;
 for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);
 return 'qa-'+(h>>>0).toString(36)
}
function issueBox11(q,scene){
 if(!q||!scene)return null;
 const r=liveCropBox(q,scene.w/scene.h);
 if(![r.x,r.y,r.w,r.h].every(Number.isFinite))return null;
 const x=clamp(r.x,0,.988),y=clamp(r.y,0,.988);
 return {x,y,w:Math.min(1-x,Math.max(.012,r.x+r.w-x)),h:Math.min(1-y,Math.max(.012,r.y+r.h-y))}
}
function issueOverlap11(scene){
 // Vertical sweep. Only compare lines in the same area. Negative leading
 // and underprints are intentional, so flag significant intersections only.
 const boxes=[],out=new Map(),stories=new Map();
 const key=q=>q.uid?.replace(/(@text\.\d+)\.\d+$/,'$1')||'row'+q.order;
 for(const [order,q] of scene.items.entries()){
  if(q.generated||q.background||q.role==='accent'||q.opacity===0||q.timelineAnchor)continue;
  const text=q.type==='text';
  if(text?!q.text?.trim():q.type!=='image'||(q.opacity??1)<.67)continue;
  const r=liveCropBox(q,scene.w/scene.h);
  if(!r||!(r.w>0&&r.h>0)||r.x+r.w<=0||r.x>=1||r.y+r.h<=0||r.y>=1)continue;
  const id=key({...q,order}),item={...r,q,text,id};
  boxes.push(item);
  if(text&&q.role==='body'&&q.frameNo!=null&&q.uid?.includes('@text.')){
   if(!stories.has(id))stories.set(id,[]);
   stories.get(id).push(item)
  }
 }
 boxes.sort((a,b)=>a.y-b.y);
 for(const [i,a] of boxes.entries()){
  for(let j=i+1;j<boxes.length&&boxes[j].y<a.y+a.h;j++){
   const b=boxes[j];
   if(!a.text&&!b.text)continue;
   const width=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x);
   const height=Math.min(a.y+a.h,b.y+b.h)-b.y;
   const tw=a.text&&b.text?Math.min(a.w,b.w):a.text?a.w:b.w;
   if(width<=Math.min(.014,tw*.25)||height<Math.min(a.h,b.h)*(a.id===b.id?.42:.27))continue;
   const pair=[a.id,b.id].sort().join('|');
   if(out.has(pair))continue;
   const t=a.text?a:b,photo=!a.text||!b.text;
   out.set(pair,{q:t.q,code:photo?'photoOverlap':'textOverlap',severity:'warn',
    message:(photo?'Текст на фотографии':'Возможное наложение строк')+' · «'+t.q.text.trim().slice(0,45)+'»',
    extra:pair,rect:{x:Math.max(a.x,b.x),y:b.y,w:width,h:height}})
  }
 }
 for(const [id,story] of stories){
  if(story.length<3)continue;
  story.sort((a,b)=>a.q.rowNo-b.q.rowNo);
  const first=story[0].q,last=story.at(-1).q;
  const alone=first.frameNo!==story[1].q.frameNo?first:last.frameNo!==story.at(-2).q.frameNo?last:null;
  if(alone)out.set('widow'+id,{q:alone,code:'widow',severity:'warn',message:'Одна строка абзаца в отдельной рамке · «'+alone.text.slice(0,38)+'»'})
 }
 return [...out.values()]
}
function collectErrors11(u,i,buf,scene,parts,cfg){
 const entries=[],seeds=new Set(),objects=new Map((scene?.items||[]).filter(v=>v.uid).map(v=>[v.uid,v]));
 function add(category,item){
  const q=item.q||objects.get(item.uid),side=u.spread?(item.side??q?.side??null):null;
  const rect=issueBox11(item.rect||q,scene);
  const {code,message,severity='warn',original,actual}=item;
  const id=issueId11([code,side,item.uid||q?.uid,item.extra,message,original,actual,rect&&Object.values(rect).map(n=>Math.round(n*10000))]);
  if(seeds.has(id))return;
  seeds.add(id);entries.push({i,id,category,code,message,severity,side,rect,original,actual})
 }
 if(!u.special){
  if(scene?.qaOriginal11){
   if(!buf.input.lines?.some(q=>q.text?.trim()))add('source',{code:'scan',severity:'info',message:'Нет текстового слоя. Проверь исходник вручную.'});
   if(buf.input.images?.some(q=>!q.bitmap))add('source',{code:'missing',severity:'warn',message:'Распознаны не все фотографии.'})
  }else for(const item of collateInspect(u,buf,scene).items)add('source',item)
 }
 const parkedItems=[u,...(u.prev||[])].flatMap(c=>c.work11?.mount||[]),parked=parkedItems.length;
 if(parked)add('source',{code:'parked',severity:'warn',message:'На монтажном столе осталось объектов · '+parked+'. Они не войдут в экспорт.',extra:parkedItems.map(x=>x.uid||x.id)});
 if(scene){
  for(const p of parts)for(const v of pressSceneIssues(scene,p,cfg)){
   if(v.code==='glyph'&&!changed(u)&&!pubRelevant(u))continue;
   const category=['small','glyph'].includes(v.code)?'text':'print';
   add(category,{...v,side:p.part})
  }
  for(const issue of scene.smartReport?.issues||[])add('text',{...issue,severity:issue.code==='overflow'?'error':'warn'});
  for(const v of issueOverlap11(scene))add(v.code==='widow'?'text':'overlap',v)
 }
 return entries
}
async function scanLayout11(u,i,parts,cfg,signal){
 let buf;
 try{
  // Native photograph dimensions are essential here. An editor thumbnail
  // would systematically underestimate effective ppi.
  buf=await prepare(u,i,760,true,{signal,lossless:true});
  if(signal?.aborted)return [];
  let scene=liveScene(u,buf,cfg.clear);
  if(!scene&&!changed(u)&&!pubRelevant(u)){
   // Untouched vector source pages need geometric checks even when the
   // editor bypasses reflow and therefore has no live scene for the page.
   const {w,h}=dimensions(u);
   const lines=(buf.input.lines||[]).map((q,n)=>({...liveRun(q,u.s,{w,h},'body'),uid:'origin-text-'+n}));
   const photos=(buf.input.images||[]).map((q,n)=>({...q,type:'image',uid:'origin-photo-'+n}));
   scene={w,h,qaOriginal11:true,items:[...lines,...photos]}
  }
  return collectErrors11(u,i,buf,scene,parts,cfg)
 }finally{
  if(buf)for(const b of [buf,...Object.values(buf.sides||{})])for(const source of [b.input,b.under]){
   if(!source)continue;
   for(const c of [source.canvas,source.artwork,...(source.images||[]).filter(x=>x.sourceIndex!=null).map(x=>x.bitmap)]){
    if(c?.getContext)c.width=c.height=1
   }
  }
 }
}
// Cached pages are reusable only while the output geometry and the book
// profile are unchanged. Weak keys drop with the project, incl. undo.
const reviewedLayouts11=new WeakMap();
async function reviewed11(u,i,parts,cfg,signal,context,force){
 const stamp=issueId11([context,parts.map(p=>[p.part,p.box]),miniKey(u,i)]);
 const prev=reviewedLayouts11.get(u);
 if(!force&&prev?.stamp===stamp)return prev.notes;
 const notes=await scanLayout11(u,i,parts,cfg,signal);
 if(!signal.aborted)reviewedLayouts11.set(u,{stamp,notes});
 return notes
}
function acceptedIssue11(entry){
 return entry.i!=null&&!!units[entry.i]?.work11?.accepted?.includes(entry.id)
}
function toggleIssue11(entry){
 const u=units[entry.i];if(!u||!entry.id)return;
 const old=Array.isArray(u.work11?.accepted)?u.work11.accepted:[];
 record();u.work11??={};
 u.work11.accepted=old.includes(entry.id)?old.filter(k=>k!==entry.id):old.concat(entry.id).slice(-1000)
}
function removeIssueFlag11(){
 $('#qaFlag11')?.remove();$('#qaBack11')?.remove()
}
function placeIssueFlag11(el,rect){
 if(!rect){el.hidden=true;return}
 el.hidden=false;
 Object.assign(el.style,{left:100*rect.x+'%',top:100*rect.y+'%',width:100*rect.w+'%',height:100*rect.h+'%'})
}
async function editIssue11(entry,scope){
 removeIssueFlag11();
 if(entry?.i==null){pressDialog('all');return}
 const target=units[entry.i];if(!target)return;
 await goto11(entry.i);
 if(current()!==target||view!=='edit')return;
 if(entry.code==='parked'&&typeof mountState11!=='undefined'&&!mountState11.open)toggleMount11();
 const mark=document.createElement('div');mark.id='qaFlag11';mark.className='qa11Flag';mark.setAttribute('aria-hidden','true');
 holder.appendChild(mark);placeIssueFlag11(mark,entry.rect);
 mark.scrollIntoView?.({block:'nearest',inline:'nearest'});
 const bar=document.createElement('div');bar.id='qaBack11';bar.className='panel';
 bar.innerHTML='<span>'+escapeText(collateLabel(entry.i,entry.side))+'</span><button id="qaRecheck11" class="soft">Перепроверить</button><button id="qaClose11" class="icon sm" aria-label="Закрыть подсветку">'+icon('close',15)+'</button>';
 $('#workspace').appendChild(bar);
 click('#qaRecheck11',()=>openErrors11(scope,true));
 click('#qaClose11',removeIssueFlag11);
 // A marker should never survive a page change or obscure the edited text.
 let start=Date.now();
 function watch(){
  if(!bar.isConnected)return;
  if(current()!==target||view!=='edit'||Date.now()-start>45000){removeIssueFlag11();return}
  if(Date.now()-start>8000)mark.remove();
  setTimeout(watch,350)
 }
 watch()
}
function openErrors11(requested,recheck=false){
 if(!units.length||opening)return;
 removeIssueFlag11();
 const cfg=pressSettings(pressProfile),categories={source:'Исходник',text:'Набор',overlap:'Пересечения',print:'Печать'};
 const scopes=[['all','Вся книга'],['current',current().spread?'Этот разворот':'Этот лист']];
 if(pickedCount())scopes.push(['selected','Выбранные макеты']);
 const scope=scopes.some(([k])=>k===requested)?requested:view==='grid'&&pickedCount()?'selected':'all';
 const iconBtn=(id,ic,name)=>'<button class="icon" id="qa'+id+'11" type="button" aria-label="'+name+'" title="'+name+'">'+icon(ic,16)+'</button>';
 showDialog('Проверка вёрстки',
 '<section id="qa11">'+
  '<div class="qa11Run"><select id="qaScope11" aria-label="Область проверки">'+opts(scopes,scope)+'</select><button id="qaRun11" class="soft"></button>'+
    '<div id="qaStatus11" role="status" aria-live="polite"></div><button id="qaPrint11" class="link">'+icon('printer',16)+' '+cfg.minPt+' пт · '+cfg.minPpi+' ppi</button></div>'+
  '<progress id="qaProgress11" max="1" value="0"></progress>'+
  '<div class="qa11Grid"><section class="qa11Pane">'+
    '<div class="switch" id="qaTabs11"><button data-qa11="open">Открыты</button><button data-qa11="error">Ошибки</button><button data-qa11="accepted">Приняты</button></div>'+
    '<select id="qaKind11" aria-label="Тип замечания">'+opts([["all","Все замечания"],...Object.entries(categories)],'all')+'</select>'+
    '<div id="qaRows11" class="scroll"></div>'+
    '<div class="row">'+iconBtn('Prev','left','Предыдущее замечание')+'<span id="qaIndex11"></span>'+iconBtn('Next','right','Следующее замечание')+'</div>'+
   '</section><section class="qa11Pane">'+
    '<div id="qaFrame11"><div id="qaShot11" hidden><img alt="Проверяемый макет" id="qaImg11"><i id="qaSpot11" class="qa11Flag" hidden></i></div><span id="qaWait11"></span></div>'+
    '<div id="qaInfo11" class="scroll"></div>'+
    '<div class="qa11Actions"><button type="button" id="qaAccept11" class="soft"></button><button id="qaEdit11" class="accent">К вёрстке</button></div>'+
   '</section></div>'+
   '<p>Пересечения определяются по границам объектов. «Оставить как задумано» скрывает замечание в списке, но не меняет макет или отчёт типографии.</p>'+
 '</section>',true);
 modal.classList.add('qa11Dialog');
 const root=$('#qa11'),s=k=>$('#qa'+k+'11'),alive=()=>root.isConnected&&modal.open;
 const run=s('Run'),place=s('Scope'),progress=s('Progress'),status=s('Status'),list=s('Rows'),kind=s('Kind');
 const labels={open:'Открыты',error:'Ошибки',accepted:'Приняты'};
 const tabButtons=[...root.querySelectorAll('[data-qa11]')];
 const shot=s('Shot'),image=s('Img'),wait=s('Wait'),info=s('Info'),accept=s('Accept'),edit=s('Edit');
 let findings=[],visible=[],focus=null,tab='open',cursor=0,busy=false,stopped=false;
 let sheetNo=-1,scanID=0,previewID=0,controller=null;
 const title=e=>e.i==null?'Книга':collateLabel(e.i,e.side);
 const rank={error:0,warn:1,info:2};
 const describe=e=>e.severity==='error'?'Ошибка':e.severity==='warn'?'Проверить':'Вручную';
 const empty=()=>busy?'Идёт проверка…':stopped?'Проверка остановлена':tab==='accepted'?'Нет принятых замечаний':tab==='error'?'Ошибок не найдено':kind.value!=='all'?'В этой категории замечаний нет':'Открытых замечаний нет';
 const card=(e,k)=>'<button class="qa11Item qa11-'+e.severity+'" data-issue11="'+k+'" aria-current="'+(focus===e)+'">'+
   '<span>'+escapeText(title(e))+' · '+categories[e.category]+'</span><strong>'+escapeText(e.message)+'</strong></button>';
 async function show(entry){
  const i=entry?.i;
  if(i==null){
   ++previewID;sheetNo=-1;shot.hidden=true;wait.hidden=false;
   wait.textContent=!entry?empty():'Общие настройки печати';return
  }
  if(sheetNo===i){placeIssueFlag11(s('Spot'),entry.rect);return}
  sheetNo=i;
  const here=++previewID;
  shot.hidden=true;wait.hidden=false;wait.textContent='Готовлю просмотр…';
  try{
   let href;
   if(typeof preview11==='function')href=await preview11(i,1060);
   else{
    const buf=await prepare(units[i],i,950);
    if(!alive()||here!==previewID)return;
    const artwork=material(buf,units[i],950);
    href=jpegThumb(artwork,950,950)
   }
   if(!alive()||here!==previewID)return;
   if(!href)throw Error();
   image.src=href;shot.hidden=false;wait.hidden=true;
   placeIssueFlag11(s('Spot'),focus?.rect)
  }catch{
   if(alive()&&here===previewID){wait.textContent='Не удалось открыть просмотр';sheetNo=-1}
  }
 }
 function selectRow(k,scroll=false){
  cursor=Math.min(Math.max(0,k),Math.max(0,visible.length-1));
  const e=focus=visible[cursor],page=Math.floor(cursor/60)*60;
  s('Prev').disabled=cursor===0;s('Next').disabled=cursor+1>=visible.length;
  s('Index').textContent=visible.length?(cursor+1)+' / '+visible.length:'0 / 0';
  list.innerHTML=visible.slice(page,page+60).map((r,j)=>card(r,page+j)).join('')||'<p>'+empty()+'</p>';
  for(const item of list.querySelectorAll('[data-issue11]'))item.onclick=()=>selectRow(+item.dataset.issue11);
  if(scroll)list.querySelector('[aria-current="true"]')?.scrollIntoView?.({block:'nearest'});
  accept.hidden=!e||e.i==null||e.code==='read';edit.hidden=!e;
  edit.textContent=e?.i==null?'Настройки печати':'К вёрстке';
  info.hidden=!e;
  if(e){
   accept.textContent=acceptedIssue11(e)?'Вернуть в список':'Оставить как задумано';
   info.innerHTML='<b>'+escapeText(title(e))+' · '+categories[e.category]+' · '+(acceptedIssue11(e)?'Принято':describe(e))+'</b>'+
    '<h3>'+escapeText(e.message)+'</h3>'+(e.original?'<p>В PDF · '+escapeText(e.original)+'</p>':'')+
    (e.actual?'<p>Сейчас · '+escapeText(e.actual)+'</p>':'')
  }
  show(e)
 }
 function update(reset=false){
  const a=kind.value==='all'?findings:findings.filter(e=>e.category===kind.value);
  const taken=a.filter(acceptedIssue11),rest=a.filter(e=>!acceptedIssue11(e));
  const groups={open:rest,error:rest.filter(e=>e.severity==='error'),accepted:taken};
  for(const b of tabButtons){
   const k=b.dataset.qa11;
   b.classList.toggle('chosen',k===tab);b.setAttribute('aria-pressed',String(k===tab));
   b.textContent=labels[k]+' '+groups[k].length
  }
  visible=groups[tab];
  const last=visible.indexOf(focus);
  if(reset)list.scrollTop=0;
  selectRow(reset?0:last<0?cursor:last)
 }
 function halt(){
  ++scanID;controller?.abort();controller=null;busy=false
 }
 async function runCheck(force=false){
  if(busy){
   halt();stopped=true;run.textContent='Проверить снова';
   status.textContent='Остановлено · '+progress.value+' / '+progress.max;
   progress.hidden=true;update();return
  }
  const token=++scanID;
  const valid=()=>token===scanID&&alive();
  controller=new AbortController();
  const jobs=units.map((u,i)=>({u,i})).filter(({i,u})=>place.value==='current'?i===index:place.value!=='selected'||hasPicked(u));
  const plan=pressPlan(jobs,cfg),context=issueId11([cfg,publication,units.length]);
  const parts=new Map();
  for(const part of plan){
   if(!parts.has(part.i))parts.set(part.i,[]);
   parts.get(part.i).push(part)
  }
  const task=jobs.findIndex(j=>j.i===index);if(task>0)jobs.unshift(jobs.splice(task,1)[0]);
  findings=[];
  const metadata=pressNotes(plan,cfg).map(e=>({...e,category:'print',id:issueId11([e.code,e.n,e.message])}));
  ++previewID;sheetNo=-1;focus=null;cursor=0;busy=true;stopped=false;
  progress.max=jobs.length||1;progress.value=0;progress.hidden=false;
  run.textContent='Остановить';status.textContent='Подготовка…';
  update(true);
  let then=Date.now(),failed=0;
  const sort=()=>findings.sort((a,b)=>rank[a.severity]-rank[b.severity]||(a.i??Infinity)-(b.i??Infinity));
  for(const [pos,{i,u}] of jobs.entries()){
   if(!valid())return;
   status.textContent='Проверяю · '+(pos+1)+' / '+jobs.length;
   try{
    const notes=await reviewed11(u,i,parts.get(i)||[],cfg,controller.signal,context,force||recheck&&i===index);
    if(!valid())return;
    findings.push(...notes)
   }catch{
    if(!valid())return;
    failed++;findings.push({i,category:'source',code:'read',severity:'error',message:'Не удалось прочитать макет. Запусти проверку повторно.'})
   }
   progress.value=pos+1;
   if(!pos||Date.now()-then>600){update();then=Date.now()}
   await new Promise(resolve=>setTimeout(resolve,0))
  }
  if(!valid())return;
  findings.push(...metadata);
  busy=false;controller=null;progress.hidden=true;run.textContent='Проверить снова';
  status.textContent='Проверено · '+(jobs.length-failed)+' / '+jobs.length+(failed?'   Пропущено · '+failed:'');
  sort();update()
 }
 for(const b of tabButtons)b.onclick=()=>{tab=b.dataset.qa11;update(true)};
 place.onchange=()=>{halt();tab='open';kind.value='all';runCheck()};
 kind.onchange=()=>update(true);
 s('Prev').onclick=()=>selectRow(cursor-1,true);
 s('Next').onclick=()=>selectRow(cursor+1,true);
 accept.onclick=()=>{if(focus){toggleIssue11(focus);update()}};
 edit.onclick=()=>{const e=focus;if(!e)return;halt();modal.close();editIssue11(e,place.value).catch(failure)};
 s('Print').onclick=()=>{halt();pressDialog('all')};
 run.onclick=()=>runCheck(true);
 modal.addEventListener('close',halt,{once:true});
 runCheck()
}
