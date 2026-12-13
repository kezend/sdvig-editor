// Each import gets its own timeline. The immutable binary assets are kept once,
// separately from the small JSON states. A local restore opens a new branch.
const {versionLoaded,versionChanged,versionBeforeLoad,versionCheckpoint,openVersions}=(()=>{
 const uid=()=>Date.now().toString(36)+'-'+(globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2));
 const localSetting='sdvig-autosave-enabled',draftLabel='Автосохранение';
 const draftId=s=>'draft-'+s, keyCache=new WeakMap();
 const memory={heads:new Map(),states:new Map(),bytes:new Map()};
 let dbReady=null,session='',active=true,saving=Promise.resolve(),lastTime=0,serial=0,done=0;
 let timer=0,firstInput=0,fallbackShown=false,lastError='',statusText='',explicitBefore=null;
 try{if(typeof location!=='undefined')active=localStorage.getItem(localSetting)!=='off'}catch{}
 function setStatus(text){
  statusText=text;
  const label=$('#vrState');
  if(label)label.textContent=text;
  const save=$('#saveFile');
  if(save)save.title='Сохранить проект ⌘S · '+text
 }
 function openStore(){
  if(dbReady)return dbReady;
  return dbReady=new Promise(resolve=>{
   let req,finished=false;
   function finish(db){
    if(finished){db?.close?.();return}
    finished=true;resolve(db)
   }
   try{
    req=indexedDB.open('sdvig-local-books-v1',1);
    req.onupgradeneeded=()=>{
     const db=req.result;
     for(const key of Object.keys(memory))if(!db.objectStoreNames.contains(key))db.createObjectStore(key)
    };
    req.onerror=req.onblocked=()=>finish(null);
    req.onsuccess=()=>{
     const db=req.result;db.onversionchange=()=>{db.close();dbReady=null};
     finish(db)
    }
   }catch{finish(null)}
  })
 }
 async function get(key,id){
  const db=await openStore();
  if(!db)return id===undefined?[...memory[key].values()]:memory[key].get(id);
  return new Promise((resolve,reject)=>{
   const store=db.transaction(key,'readonly').objectStore(key);
   const req=id===undefined?store.getAll():store.get(id);
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
  })
 }
 // Read metadata, add new referenced assets, collect abandoned references and
 // update the manifest in a single transaction. On quota failure the previous
 // draft remains intact, including images shared with other open tabs.
 async function commit(change){
  const db=await openStore();
  function write(heads,stores){
   const {head,manifest,binaries,drop}=change;
   const all=new Map(heads.map(r=>[r.id,r]));
   const remove=new Set(drop||[]);
   if(head){
    all.set(head.id,head);
    const auto=[...all.values()].filter(a=>a.session===head.session&&a.kind==='before').sort(recent);
    for(const item of auto.slice(12))remove.add(item.id);
    const known=new Set(heads.flatMap(h=>Object.values(h.refs)));
    for(const [k,v] of binaries)if(!known.has(k))stores.bytes.put(v,k);
    stores.heads.put(head,head.id);
    stores.states.put(manifest,head.id)
   }
   for(const key of remove){
    all.delete(key);stores.heads.delete(key);stores.states.delete(key)
   }
   const keep=new Set([...all.values()].flatMap(h=>Object.values(h.refs)));
   for(const old of heads)if(remove.has(old.id)||old.id===head?.id){
    for(const k of Object.values(old.refs))if(!keep.has(k))stores.bytes.delete(k)
   }
  }
  if(!db){
   const stores={};
   for(const [k,v] of Object.entries(memory))stores[k]={put:(item,id)=>v.set(id,item),delete:id=>v.delete(id)};
   write([...memory.heads.values()],stores);return
  }
  await new Promise((resolve,reject)=>{
   const names=Object.keys(memory),txn=db.transaction(names,'readwrite');
   txn.oncomplete=()=>resolve();txn.onabort=()=>reject(txn.error||Error('Сохранение прервано'));
   const stores=Object.fromEntries(names.map(k=>[k,txn.objectStore(k)]));
   const req=stores.heads.getAll();
   req.onsuccess=()=>{
    try{write(req.result,stores)}
    catch(error){txn.abort();reject(error)}
   }
  })
 }
 function digest(bytes){
  if(!keyCache.has(bytes)){
   const hash=(async()=>{
    try{
     const raw=await crypto.subtle.digest('SHA-256',bytes);
     return Array.from(new Uint8Array(raw),n=>n.toString(16).padStart(2,'0')).join('')
    }catch{return uid()}
   })();
   keyCache.set(bytes,hash)
  }
  return keyCache.get(bytes)
 }
 function capture(s,kind='draft',label=draftLabel){
  const state={...JSON.parse(s),version:1,editableType:true,files:docs.map(d=>d.name)};
  const entries=Object.create(null);
  docs.forEach((d,i)=>entries[i+'.pdf']=d.bytes);
  packCustomFonts(state,entries);
  const manifest=JSON.stringify(state);
  for(const [id,bytes] of Object.entries(assetData)){
   if(manifest.includes('"'+id+'"'))entries[id+'.image']=bytes
  }
  lastTime=Math.max(lastTime+1,Date.now());
  const head={id:kind==='draft'?draftId(session):uid(),session,when:lastTime,kind,label,
   name:String(state.files[0]||'Моя книга').replace(/\.pdf$/i,'')+(docs.length>1?' +'+(docs.length-1):''),
   count:state.units.length,refs:{}};
  return {head,manifest,entries}
 }
 async function save(job){
  const {head,manifest,entries}=job,binaries=new Map();
  for(const [name,bytes] of Object.entries(entries)){
   const key=await digest(bytes);head.refs[name]=key;binaries.set(key,bytes)
  }
  await commit({head,manifest,binaries});
  return head
 }
 function problem(err){
  const text=err?.name==='QuotaExceededError'?'Мало места. Скачай проект и удали старые версии.':'Не удалось сохранить черновик. Скачай проект через ⌘S.';
  if(lastError!==text)notify(text);
  lastError=text;setStatus(text)
 }
 function enqueue(f){
  const next=saving.then(f);
  saving=next.catch(problem);
  return next
 }
 const recent=(a,b)=>b.when-a.when;
 const date=t=>new Date(t).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
 function snapshotNow(kind,label,s=snapshot()){
  const job=capture(s,kind,label);
  return enqueue(async()=>{
   const head=await save(job);
   if(kind==='draft'&&session===head.session){
    lastError='';
    const db=await openStore();
    setStatus(db?'Черновик сохранён · '+date(head.when):'Хранение доступно только до закрытия вкладки. Скачай проект.');
    if(!db&&!fallbackShown&&typeof location!=='undefined'){fallbackShown=true;notify(statusText)}
   }
   return head
  })
 }
 function flush(){
  clearTimeout(timer);timer=0;firstInput=0;
  if(!session||!active||!units.length||serial===done)return saving;
  const position=serial,id=session;
  done=serial;
  try{
   const p=snapshotNow('draft',draftLabel);
   p.catch(()=>{if(session===id&&done===position)done=position-1});
   return p
  }catch(e){done=position-1;problem(e);return saving}
 }
 function schedule(){
  if(!active||!session||!units.length)return;
  serial++;
  firstInput||=Date.now();
  clearTimeout(timer);
  timer=setTimeout(flush,Math.min(1050,Math.max(0,5500-(Date.now()-firstInput))));
  setStatus('Есть изменения…')
 }
 function versionCheckpoint(label='До массовой правки'){
  if(!active||!session||!units.length)return;
  try{
   const s=snapshot();explicitBefore=s;
   queueMicrotask(()=>{if(explicitBefore===s)explicitBefore=null});
   return snapshotNow('before',label,s)
  }catch(e){problem(e)}
 }
 // record() receives the pre-edit JSON even when the user commits a drag.
 // Compare after the synchronous transaction so one bulk action creates one
 // checkpoint, independent of the number of pages or slider input events.
 function versionChanged(s){
  if(!active||!session||!units.length)return;
  schedule();
  if(!s||s===explicitBefore||opening)return;
  const id=session;
  queueMicrotask(()=>{
   if(session!==id||!active)return;
   try{
    const prev=JSON.parse(s);
    const structure=prev.units.length!==units.length;
    let count=0;
    if(!structure){
     for(let j=0;j<units.length&&count<2;j++){
      if(JSON.stringify(prev.units[j])!==JSON.stringify(units[j]))count++
     }
    }
    if(!structure&&count<2)return;
    snapshotNow('before',structure?'До пересборки книги':'До массовой правки',s)
   }catch(e){problem(e)}
  })
 }
 function versionBeforeLoad(add){
  if(!session)return;
  if(add)versionCheckpoint('До добавления PDF');
  else flush()
 }
 function versionLoaded(add,isDemo){
  $('#vrResume')?.remove();
  if(add){schedule();return}
  clearTimeout(timer);
  timer=0;firstInput=0;session=uid();serial=done=0;lastError='';explicitBefore=null;
  const id=session;
  openStore().then(async db=>{
   if(id!==session)return;
   setStatus(!active?'Автосохранение выключено':!db?'Версии только в этой вкладке. Скачай проект через ⌘S.':'Автосохранение включено');
   if(!isDemo||!db||!active)return;
   const latest=(await get('heads')).sort(recent)[0];
   if(!latest||id!==session||dirty||!demo||modal.open)return;
   const panel=document.createElement('div');panel.id='vrResume';
   panel.innerHTML='<button type="button" id="vrRecover">'+icon('undo',16)+'<span>Версии · '+escapeText(latest.name)+'<small>'+escapeText(date(latest.when))+'</small></span></button><button id="vrSkip" class="icon sm" type="button" aria-label="Скрыть">'+icon('close',14)+'</button>';
   document.body.append(panel);
   $('#vrSkip').onclick=()=>panel.remove();
   $('#vrRecover').onclick=()=>{panel.remove();openVersions(latest.session)}
  }).catch(problem)
 }
 document.addEventListener('pointerdown',e=>{
  const panel=$('#vrResume');
  if(panel&&!panel.contains(e.target))panel.remove()
 });
 document.addEventListener('input',e=>{
  if(e.target?.id==='words')schedule()
 });
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush()});
 window.addEventListener?.('pagehide',flush);

 const matches=new WeakMap();
 function sameBytes(a,b){
  if(a===b)return true;
  if(!a||!b||a.length!==b.length)return false;
  if(!matches.has(a))matches.set(a,new WeakMap());
  const cache=matches.get(a);
  if(cache.has(b))return cache.get(b);
  for(let i=0;i<a.length;i++)if(a[i]!==b[i]){cache.set(b,false);return false}
  cache.set(b,true);return true
 }
 const liveKey='live';
 async function readRecord(head,cache){
  if(!head)throw Error('Версия не найдена. Открой список заново.');
  if(head.id===liveKey){
   const copy=capture(snapshot(),'live','Текущая книга');copy.head.id=liveKey;
   return {...copy,state:JSON.parse(copy.manifest)}
  }
  const manifest=await get('states',head.id);
  if(!manifest)throw Error('Этой версии уже нет. Открой список заново.');
  const state=JSON.parse(manifest),entries=Object.create(null);
  await Promise.all(Object.entries(head.refs).map(async([name,key])=>{
   if(!cache.has(key))cache.set(key,get('bytes',key));
   const bytes=await cache.get(key);
   if(!bytes?.length)throw Error('Не найден исходник. Открой сохранённый файл .sdvig.');
   entries[name]=bytes
  }));
  return {state,manifest,entries,head}
 }
 function archive(data){
  return fflate.zipSync({...data.entries,'book.json':fflate.strToU8(data.manifest)},{level:0})
 }
 async function imageAssets(record){
  const pack=Object.create(null);
  for(const [name,bytes] of Object.entries(record.entries)){
   if(name.startsWith('img')&&name.endsWith('.image')){
    const id=name.slice(0,-6);
    pack[id]=assetData[id]&&sameBytes(assetData[id],bytes)?assets[id]:await assetFromBytes(bytes)
   }
  }
  return pack
 }
 function previewContext(record){
  const {entries,state}=record;
  const mapped=[],resources=new Map();
  let closed=false,ready;
  async function load(d){
   if(d==null||mapped[d])return;
   if(!resources.has(d))resources.set(d,(async()=>{
    const bytes=entries[d+'.pdf'];
    if(!bytes)throw Error('Отсутствует файл страницы');
    const pdf=await PDFEngine.open(bytes);
    if(closed){await pdf.close();return}
    mapped[d]={pdf,bytes,name:state.files[d]}
   })());
   await resources.get(d)
  }
  async function render(at){
   const u=state.units[at];if(!u||closed)return '';
   const n=u.s.back<0?(at+1<state.units.length?at+1:at-1):u.s.back;
   const backing=state.units[n]||u,edge=950;
   const vellum=u.s.paper==='vellum'||spreadParts(u)?.some(p=>p.s.paper==='vellum');
   ready??=(async()=>{
    await restoreCustomFonts(state,entries);
    return await imageAssets(record)
   })();
   const pictures=await ready;
   if(closed)return '';
   const getPage=async leaf=>{
    await load(leaf.part.d);await load(leaf.right?.d);
    if(closed)return null;
    return raw(leaf,edge,{sourceDocs:mapped})
   };
   const input=await getPage(u),under=vellum?await getPage(backing):null;
   if(closed||!input)return '';
   // All asynchronous decoding is isolated. The compositor is synchronous;
   // scoped state is restored before yielding to the next UI event.
   const old={assets,units,index,pressProfile,docs,publication:typeof publication!=='undefined'?publication:null};
   try{
    assets=pictures;units=state.units;index=at;docs=state.files.map((name,d)=>({...mapped[d],name}));
    if(state.pressProfile)pressProfile=state.pressProfile;
    if(typeof publication!=='undefined'&&state.publication)publication=state.publication;
    const buf={input,under,cache:new Map()};
    return jpegThumb(material(buf,u,edge),950,700)
   }finally{
    assets=old.assets;units=old.units;index=old.index;docs=old.docs;pressProfile=old.pressProfile;
    if(typeof publication!=='undefined')publication=old.publication
   }
  }
  return {record,render,close(){
   closed=true;
   for(const d of mapped)d?.pdf.close().catch(()=>{})
  }}
 }
 function origin(u){
  if(!u)return '';
  return originKey(u)+'/'+JSON.stringify([u.special||u.part.special,!!u.spread])
 }
 function restoreTarget(data,k){
  if(!data||data.head.id===liveKey)return -1;
  const source=data.state.units[k];if(!source)return -1;
  const signature=origin(source);
  let pos=k;
  if(origin(units[pos])!==signature){
   const matches=units.flatMap((u,i)=>origin(u)===signature?[i]:[]);
   if(matches.length!==1)return -1;
   pos=matches[0]
  }
  const ids=new Set([source.part.d,source.right?.d]);
  for(const d of ids)if(d!=null&&!sameBytes(docs[d]?.bytes,data.entries[d+'.pdf']))return -1;
  const target=units[pos],frozen=leaf=>leaf?.pins?.length||leaf?.objects?.some(q=>q.locked);
  if(typeof isUnitLocked==='function'&&isUnitLocked(target)||frozen(target)||spreadParts(target)?.some(frozen))return -2;
  return pos
 }
 async function replaceSpread(data,k){
  const {state,entries}=data;
  await restoreCustomFonts(state,entries);
  const source=clone(state.units[k]);
  if(!source)throw Error('Этого листа нет в выбранной версии');
  const manifest=JSON.stringify(source),imported=Object.create(null);
  for(const [name,bytes] of Object.entries(entries)){
   if(!name.startsWith('img')||!name.endsWith('.image'))continue;
   const id=name.slice(0,-6);
   if(!manifest.includes('"'+id+'"'))continue;
   if(assetData[id]){
    if(!sameBytes(assetData[id],bytes))throw Error('В этой книге другое фото с таким же именем. Открой всю версию.');
    continue
   }
   imported[id]={bytes,img:await assetFromBytes(bytes)}
  }
  const pos=restoreTarget(data,k);
  if(pos<0)throw Error(pos===-2?'Сначала сними блокировку разворота.':'Исходник или состав разворота отличается. Открой версию целиком.');
  versionCheckpoint('До восстановления разворота');record();
  for(const [id,asset] of Object.entries(imported)){assetData[id]=asset.bytes;assets[id]=asset.img}
  const keepLinks=(a,b)=>{
   if(!a||!b)return;
   a.picked=b.picked;
   if(b.pubRef)a.pubRef=b.pubRef
  };
  keepLinks(source,units[pos]);
  spreadParts(source)?.forEach((part,j)=>keepLinks(part,spreadParts(units[pos])?.[j]));
  units[pos]=source;index=pos;
  modal.close();onlyPicked=false;changeView('edit');
  notify('Макет восстановлен. Чтобы отменить, нажми ⌘Z.')
 }
 async function restoreBook(data){
  const archived=archive(data),prior=session;
  await loadFiles([{name:'Sdvig.sdvig',arrayBuffer:async()=>archived.buffer.slice(archived.byteOffset,archived.byteOffset+archived.byteLength)}],false,false,true);
  if(session!==prior&&active){schedule();flush()}
 }
 function openVersions(preferred){
  if(!units.length||opening)return;
  $('#vrResume')?.remove();
  const dropdown=(id,label)=>'<label class="field"><span>'+label+'</span><select id="vr'+id+'"></select></label>';
  const card=(id,name)=>'<section class="vrHalf">'+dropdown(id,name)+'<div class="vrArt"><p>Подготовка…</p><img hidden alt="Просмотр '+name+'"></div><span id="vr'+id+'Info"></span></section>';
  showDialog('Версии книги',
   '<section id="vrRoot"><div class="vrTop">'+dropdown('Project','Проект на этом устройстве')+
   '<div><label class="field"><span>Снимок текущей книги</span><input type="text" id="vrTitle" maxlength="64" placeholder="Например, до смены шрифтов"></label><button id="vrAdd" class="accent">'+icon('plus',16)+'Сохранить</button></div></div>'+
   '<div class="vrCompare">'+card('A','A · Исходная версия')+card('B','Б · Для сравнения')+'</div>'+
   '<div class="vrSteps"><button class="icon" id="vrPrev" aria-label="Назад">'+icon('left')+'</button><span>Макет</span><input type="number" min="1" id="vrIndex" aria-label="Номер макета"><span id="vrCount"></span><button id="vrNext" class="icon" aria-label="Вперёд">'+icon('right')+'</button></div>'+
   '<div id="vrDiff"></div><p id="vrHint" role="status" aria-live="polite"></p>'+
   '<div id="vrActions"><b>Из версии A</b><button id="vrUsePage" class="soft">Вернуть макет</button><button id="vrUse" class="dark">Открыть всю книгу</button><button id="vrExport" class="soft">'+icon('down',16)+'.sdvig</button><button class="icon" id="vrDelete" title="Удалить версию" aria-label="Удалить версию">'+icon('trash',16)+'</button></div>'+
   '<div id="vrConfirm" hidden><p></p><button class="soft" id="vrNo">Отмена</button><button class="dark" id="vrYes"></button></div>'+
   '<div class="vrBottom">'+check('vrAuto','Автосохранение в браузере',active)+'<p id="vrState"></p></div>'+
   '<p id="vrDetails"></p></section>',true);
  modal.classList.add('vrDialog');
  const root=$('#vrRoot'),live=()=>root.isConnected&&modal.open,project=$('#vrProject'),first=$('#vrA'),second=$('#vrB');
  const page=$('#vrIndex'),title=$('#vrTitle'),hint=$('#vrHint'),add=$('#vrAdd'),apply=$('#vrUsePage'),all=$('#vrUse'),exp=$('#vrExport'),remove=$('#vrDelete'),confirmation=$('#vrConfirm');
  const auto=$('#vrAuto');auto.checked=active;
  const contexts=new Map();
  let pos=index,heads=[],id=0,paintID=0,total=1,primary,secondary,stageReady=false;
  function tell(message=''){if(live())hint.textContent=message}
  function buttonState(wait){
   add.disabled=wait;
   first.disabled=second.disabled=project.disabled=wait;
   page.disabled=wait;
   const ok=!wait&&primary&&first.value!==liveKey;
   remove.disabled=all.disabled=!ok;exp.disabled=wait||!primary;
   apply.disabled=!ok||!stageReady||restoreTarget(primary.record,pos)<0
  }
  function clear(){
   paintID++;id++;
   contexts.forEach(ctx=>ctx.close());contexts.clear();primary=secondary=null
  }
  function currentHead(){
   return {id:liveKey,label:'Текущая книга',session,name:docs[0]?.name||'Моя книга',count:units.length}
  }
  function description(h){
   return h.id===liveKey?h.label:h.label+'  ·  '+date(h.when)
  }
  function showDiff(){
   const a=primary.record.state,b=secondary.record.state;
   const changed=[],globalDiff=['publication','jacketProfile','pressProfile','seriesCurve'].some(k=>JSON.stringify(a[k])!==JSON.stringify(b[k]));
   for(let i=0;i<total;i++){
    const left=a.units[i],right=b.units[i];
    if(JSON.stringify(left)!==JSON.stringify(right)){changed.push(i);continue}
    const ids=new Set([left?.part.d,left?.right?.d]);
    for(const d of ids)if(d!=null&&!sameBytes(primary.record.entries[d+'.pdf'],secondary.record.entries[d+'.pdf'])){changed.push(i);break}
   }
   const delta=$('#vrDiff');
   delta.innerHTML='<span>'+(changed.length?'Различаются · '+changed.length:'Одинаковые параметры макетов')+(globalDiff?' · Разные настройки книги':'')+'</span>'+
    changed.map(i=>'<button class="link" data-vr-page="'+i+'">'+num(i+1)+'</button>').join('');
   delta.querySelectorAll('button').forEach(b=>b.onclick=()=>goTo(+b.dataset.vrPage))
  }
  async function paintSide(ctx,no,k,token){
   const card=root.querySelectorAll('.vrHalf')[no],img=card.querySelector('img'),msg=card.querySelector('p');
   const state=ctx.record.state,u=state.units[k];
   img.hidden=true;msg.hidden=false;msg.textContent=u?'Готовлю просмотр…':'Нет такого макета';
   const caption=$(no?'#vrBInfo':'#vrAInfo');
   caption.textContent=u?(u.spread?'Разворот':'Страница')+' · '+(typeof levelName==='function'?levelName(u)||'Исходник':''):'';
   if(!u)return;
   try{
    const src=await ctx.render(k);
    if(!live()||token!==paintID||!src)return;
    img.src=src;img.hidden=false;msg.hidden=true
   }catch{
    if(token===paintID)msg.textContent='Не удалось показать макет. Можно скачать версию.'
   }
  }
  async function goTo(n){
   if(!live()||!primary||!secondary)return;
   pos=clamp(Math.floor(Number(n)||0),0,total-1);
   page.value=pos+1;page.max=total;
   $('#vrCount').textContent='/ '+total;$('#vrPrev').disabled=!pos;$('#vrNext').disabled=pos>=total-1;
   root.querySelectorAll('[data-vr-page]').forEach(b=>b.classList.toggle('active',+b.dataset.vrPage===pos));
   const target=restoreTarget(primary.record,pos),token=++paintID;
   stageReady=false;buttonState(false);
   tell(first.value===liveKey?'Сохрани или выбери версию в поле A.':target===-2?'Сначала сними блокировку макета или его элементов.':
     target===-1?'Для отдельного восстановления нужны те же исходные страницы. Можно открыть всю версию.':
     '«Вернуть макет» заменит только '+(units[target]?.spread?'разворот':'страницу')+' № '+(target+1)+'. Общие настройки книги сохранятся.');
   await Promise.all([paintSide(primary,0,pos,token),paintSide(secondary,1,pos,token)]);
   if(token===paintID&&live()){stageReady=true;buttonState(false)}
  }
  async function compare(){
   clear();confirmation.hidden=true;stageReady=false;buttonState(true);tell('Открываю версии…');
   const request=id,cache=new Map();
   try{
    const lookup=key=>key===liveKey?currentHead():heads.find(r=>r.id===key);
    for(const key of new Set([first.value,second.value])){
     const record=await readRecord(lookup(key),cache);
     if(!live()||request!==id)return;
     contexts.set(key,previewContext(record))
    }
    primary=contexts.get(first.value);secondary=contexts.get(second.value);
    total=Math.max(primary.record.head.count,secondary.record.head.count);
    showDiff();await goTo(pos)
   }catch(e){tell(e.message||'Не удалось получить версию. Скачай текущий проект.');buttonState(false)}
  }
  async function list(group,preferredID){
   buttonState(true);
   try{
    heads=(await get('heads')).sort(recent);
    if(!live())return;
    const projects=new Map([[session,'Открытая книга · '+currentHead().name]]);
    for(const h of heads)if(!projects.has(h.session))projects.set(h.session,h.name+'  ·  '+date(h.when));
    group=projects.has(group)?group:session;
    project.innerHTML=opts([...projects],group);
    const rows=heads.filter(h=>h.session===group);
    const sides=rows.concat([currentHead()]).map(h=>[h.id,description(h)]);
    const key=preferredID||(group===session?rows.find(h=>h.kind!=='draft')?.id:null)||rows[0]?.id||liveKey;
    first.innerHTML=opts(sides,key);
    second.innerHTML=opts(sides,group===session?liveKey:rows.find(h=>h.id!==key)?.id||liveKey);
    if(group!==session||preferredID)pos=0;
    await compare()
   }catch(e){tell('Не удалось открыть историю. Сохрани файл через ⌘S.');buttonState(false)}
  }

  function ask(message,label,f){
   $('#vrConfirm p').textContent=message;
   const yes=$('#vrYes');yes.textContent=label;confirmation.hidden=false;
   yes.onclick=async()=>{
    confirmation.hidden=true;buttonState(true);
    try{await f()}
    catch(e){tell(e.message||'Не удалось выполнить действие.');if(live())buttonState(false)}
   }
  }
  $('#vrNo').onclick=()=>{confirmation.hidden=true};
  auto.onchange=()=>{
   active=auto.checked;
   try{if(typeof location!=='undefined')localStorage.setItem(localSetting,active?'on':'off')}catch{}
   if(active){schedule();flush()}
   else{clearTimeout(timer);timer=0;firstInput=0;setStatus('Автосохранение выключено')}
  };
  add.onclick=async()=>{
   buttonState(true);tell('Сохраняю снимок…');
   try{
    const h=await snapshotNow('named',title.value.trim().slice(0,64)||'Снимок книги');
    title.value='';
    if(live())await list(session,h.id)
   }catch{if(live()){buttonState(false);tell(lastError)}}
  };
  first.onchange=second.onchange=compare;
  project.onchange=()=>list(project.value);
  $('#vrPrev').onclick=()=>goTo(pos-1);$('#vrNext').onclick=()=>goTo(pos+1);
  page.onchange=()=>goTo(+page.value-1);
  exp.onclick=()=>{
   if(!primary)return;
   download(new Blob([archive(primary.record)],{type:'application/octet-stream'}),'Sdvig-Version.sdvig')
  };
  apply.onclick=async()=>{
   const a=primary?.record,k=pos;if(!a)return;
   buttonState(true);
   try{await replaceSpread(a,k)}
   catch(e){tell(e.message||'Не удалось восстановить макет');buttonState(false)}
  };
  all.onclick=()=>{
   const data=primary.record;
   ask('Открыть копию всей версии A? '+(active?'Текущая книга останется в версиях.':'Все несохранённые правки текущей книги потеряются.'),'Открыть копию',async()=>{
    if(active&&(dirty||!demo))await snapshotNow('before','До открытия другой версии');
    if(!live())return;
    clear();
    await restoreBook(data)
   })
  };
  remove.onclick=()=>{
   const head=primary.record.head;
   ask('Удалить «'+description(head)+'» с этого устройства? Другие версии сохранятся.','Удалить',async()=>{
    await enqueue(()=>commit({drop:[head.id]}));
    if(live())await list(project.value)
   })
  };
  modal.addEventListener('close',function dispose(){
   if(live())return;
   modal.removeEventListener('close',dispose);clear()
  });
  buttonState(true);
  $('#vrState').textContent=statusText;
  (async()=>{
   const db=await openStore();await flush().catch(()=>{});await saving;
   if(!live())return;
   $('#vrDetails').textContent=(db?'Черновики остаются в этом браузере. В новой вкладке ищи их в списке проектов. ':'Локальная база недоступна. История исчезнет при закрытии вкладки. ')+
    'Храним 12 последних автоматических снимков до массовых правок и все именные версии. Для переноса скачай .sdvig.';
   await list(preferred||session)
  })().catch(problem)
 }
 return {versionLoaded,versionChanged,versionBeforeLoad,versionCheckpoint,openVersions}
})();

