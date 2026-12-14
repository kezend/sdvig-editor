function colorTargets(u,side){
 const parts=spreadParts(u);
 if(side===0||side===1)return [parts?.[side]?.s||u.s];
 return parts?parts.map(c=>c.s):[u.s]
}
function syncInkTools(){
 const b=$('#redToBlack'),u=current();
 if(!b||!u)return;
 const on=colorTargets(u,focusSide).every(s=>(s.swaps??u.s.swaps)?.some(redSwap));
 b.setAttribute('aria-pressed',String(on));
 b.title=on?'Вернуть красные оттенки':'Заменить красные оттенки текста и графики на чёрный';
 const count=Math.max(...colorTargets(u,focusSide).map(s=>(s.swaps??u.s.swaps??[]).length));
 $('#pageInks').classList.toggle('hasInk',!!count)
}
function changeInks({u,side},op,protect){
 if(typeof isUnitLocked==='function'&&isUnitLocked(u))return;
 const partial=side===0||side===1;
 if(partial&&u.spread)createHalves(u);
 const parts=spreadParts(u)||[],parent=u.s.swaps??[];
 const targets=partial?[parts[side]?.s||u.s]:[u.s,...parts.map(c=>c.s)];
 for(const s of targets){
  const next=op((s.swaps??parent).map(copySwap));
  if(next.length||partial)s.swaps=next.map(copySwap);
  else delete s.swaps;
  if(protect!=null)s.protectPhotos=protect
 }
}
function updateInks(jobs,op,protect,message){
 if(!jobs.length)return;
 if(typeof isUnitLocked==='function'&&jobs.every(job=>isUnitLocked(job.u)))return notify('Сначала сними защиту выбранных листов');
 if(jobs.length>1&&typeof versionCheckpoint==='function')versionCheckpoint('Массовые правки');
 record();
 for(const j of jobs)changeInks(j,op,protect);
 if(view==='edit'){
  focusHash=focusSignature(st());syncInkTools();requestPaint();mixStrip()
 }else if(modifiedOnly)gallery();
 else refreshShuffleCards(new Set(jobs.map(j=>j.i)));
 notify(message+'  ·  Отменить ⌘Z')
}
click('#redToBlack',()=>{
 const remove=$('#redToBlack').getAttribute('aria-pressed')==='true';
 updateInks([{u:current(),i:index,side:focusSide}],rules=>{
  const list=rules.filter(q=>!redSwap(q));
  return remove?list:[...list,redRule]
 },null,remove?'Замена красного отключена':'Красный → чёрный. Цвета фото сохранены')
});
click('#pageInks',()=>pageColorDialog(false));
function pageColorDialog(grid=false){
 const here=current(),jobs=selectedJobs(),ref=grid&&jobs.length?jobs[0]:{u:here,i:index,side:focusSide};
 const all=units.map((u,i)=>({u,i}));
 const scopes=[['here',here.spread?'Текущий разворот':'Текущая страница'],...(here.spread?[['left','Левая полоса'],['right','Правая полоса']]:[]),
 ...(jobs.length?[['pick','Выбранные страницы · '+pickedFaces18()]]:[]),['book','Вся книга · '+pubIndex().faces.length]];
 const range=grid?jobs.length?'pick':'book':focusSide===0?'left':focusSide===1?'right':'here';
 const picker=(id,label,color)=>'<div class="inkPicker"><label for="'+id+'">'+label+'</label><div><input type="color" id="'+id+'" value="'+color+'"><input type="text" id="'+id+'Hex" maxlength="7" value="'+color+'" aria-label="'+label+' в HEX" spellcheck="false"></div></div>';
 form('Замена цвета',select('inkScope','Применить к',scopes,range)+
  '<div id="quickInk"><button type="button" class="soft" id="makeBlack"><i class="dot red"></i>Красный → <i class="dot black"></i>чёрный</button><button type="button" class="soft" id="resetInk">Сбросить замены</button></div>'+
  '<div class="inkPair">'+picker('inkFrom','Что заменить','#ff0000')+icon('swap',17)+picker('inkTo','Новый цвет','#000000')+'</div>'+
  '<div id="inkSamples" aria-label="Оттенки текущего листа"></div>'+
  '<label class="inkFuzz">Похожие оттенки <output id="inkPercent">38%</output><input id="inkRange" type="range" value="38" min="0" max="100"></label>'+
  '<div id="inkRules"></div>'+check('inkSafe','Фото без фильтров пресета')+
  '<p>Замена действует на шрифт, фон и графику. Фотографии остаются отдельно. При 0% меняется только точный цвет.</p>','Заменить цвет',()=>commit('add'));
 const targets=()=>{const k=$('#inkScope').value;return k==='book'?all:k==='pick'?jobs:[{u:here,i:index,side:k==='left'?0:k==='right'?1:null}]};
 const safe=$('#inkSafe'),slide=$('#inkRange'),apply=$('#modal button[type=submit]');
 let changedSafe=false;
 function inspect(){
  const list=new Map(),set=new Set();
  for(const {u,side} of targets())for(const s of colorTargets(u,side)){
   for(const rule of s.swaps??u.s.swaps??[])list.set(JSON.stringify(rule),rule);
   set.add(!!(s.protectPhotos??u.s.protectPhotos))
  }
  $('#setOnlyPhoto').hidden=true;safe.checked=set.size===1&&set.has(true);safe.indeterminate=set.size>1;changedSafe=false;
  $('#resetInk').disabled=!list.size;
  const el=$('#inkRules');el.replaceChildren();
  for(const [id,q] of list){
   const row=document.createElement('button');row.type='button';row.className='soft';
   row.title='Убрать замену в выбранном диапазоне';
   row.innerHTML='<i class="dot" style="background:'+q.from+'"></i>'+q.from+' → <i class="dot" style="background:'+q.to+'"></i>'+q.to+' · '+q.fuzz+'% '+icon('close',14);
   row.onclick=()=>commit('remove',id);el.appendChild(row)
  }
 }
 function commit(method,id){
  const q={from:$('#inkFrom').value,to:$('#inkTo').value,fuzz:+slide.value},scope=targets();
  const act=method==='add'?rules=>[...rules.filter(o=>o.from!==q.from||o.fuzz!==q.fuzz),q]:method==='reset'?()=>[]:method==='remove'?r=>r.filter(o=>JSON.stringify(o)!==id):r=>r;
  modal.close();
  updateInks(scope,act,changedSafe?safe.checked:null,(method==='add'?q.from+' → '+q.to:method==='photo'?'Фото':'Замены сброшены')+' · Листов '+scope.length)
 }
 $('#inkScope').onchange=inspect;
 function assign(id,value){
  $('#'+id).value=value;$('#'+id+'Hex').value=value;
  validate()
 }
 function validate(){apply.disabled=!['inkFrom','inkTo'].every(id=>swapHex($('#'+id+'Hex').value))}
 for(const id of ['inkFrom','inkTo']){
  $('#'+id).oninput=e=>assign(id,e.target.value);
  $('#'+id+'Hex').oninput=e=>{
   const raw=e.target.value.trim(),v=raw.startsWith('#')?raw:'#'+raw;
   if(swapHex(v))assign(id,v.toLowerCase());else validate()
  }
 }
 safe.onchange=()=>{changedSafe=true;$('#setOnlyPhoto').hidden=false};
 safe.parentElement.insertAdjacentHTML('afterend','<button type="button" id="setOnlyPhoto" class="soft" hidden>Применить только настройку фото</button>');
 click('#setOnlyPhoto',()=>commit('photo'));
 slide.oninput=()=>{$('#inkPercent').textContent=slide.value+'%';rangeFill(slide)};
 click('#makeBlack',()=>{assign('inkFrom',redRule.from);assign('inkTo',redRule.to);slide.value='38';commit('add')});
 click('#resetInk',()=>commit('reset'));
 slide.oninput();inspect();
 const samples=$('#inkSamples');
 async function palette(){
  const buf=buffer&&ref.u===here&&!grid?buffer:await prepare(ref.u,ref.i,720);
  if(!samples.isConnected||!modal.open)return;
  const colors=new Map();
  for(const q of liveScene(ref.u,buf)?.items||[]){
   const v=inkHex(q.color);if(v)colors.set(v,(colors.get(v)||0)+1)
  }
  const palette=[...colors.keys()].sort((a,b)=>colors.get(b)-colors.get(a)).slice(0,12);
  for(const color of palette){
   const b=document.createElement('button');b.type='button';b.title='Стр. '+leafLabel(ref.i)+' · '+color;
   b.style.background=color;b.setAttribute('aria-label',b.title);
   b.onclick=()=>{assign('inkFrom',color);slide.value='0';slide.oninput()};
   samples.appendChild(b)
  }
 }
 palette().catch(()=>{})
}
