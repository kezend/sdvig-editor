const openParts12=new Set(),scrollPos12={mix:0,text:0,fx:0};
const tint12=i=>['#6245e9','#e16d4d','#189a86','#be8520','#477cd9','#c85291'][i%6];
function plainRef12(s){
 const v={...s,power:s.basePower12??s.power};clearStack(v);return v
}
function pane12(id){
 const panel=$('#inspector'),sc=$('#scroll12');
 scrollPos12[panel.dataset.pane]=sc.scrollTop;
 panel.dataset.pane=id;
 for(const b of $$('[data-pane12]')){
  const active=b.dataset.pane12===id;b.classList.toggle('chosen',active);
  b.setAttribute('aria-pressed',String(active))
 }
 sc.scrollTop=scrollPos12[id]||0;
 if(id==='mix')scheduleThumbs12()
}
for(const b of $$('[data-pane12]'))b.onclick=()=>pane12(b.dataset.pane12);
function syncMaster12(){
 if(!current())return;
 const s=st(),field=$('#input12'),multiple=s.stack?.length;
 if(document.activeElement!==field)field.value=s.power;
 $('#mixN12').textContent=presetRows(s).length;
 $('#fxN12').textContent=countOn(s)||'';
 $('#master12 label[for="power"]').textContent=multiple?'Смелость смеси':'Смелость';
 for(const e of $$('[data-at12]'))e.classList.toggle('at12',+e.dataset.at12===s.power)
}
function masterValue12(n){
 const slider=$('#power');
 if(slider.disabled||!current()||isUnitLocked(current()))return;
 if(n===''||!Number.isFinite(+n))n=st().power;
 slider.value=clamp(Math.round(10*(+n))/10,0,200);
 $('#input12').value=slider.value;
 if(+slider.value!==st().power){slider.oninput();slider.onchange()}
}
$('#input12').onchange=e=>masterValue12(e.target.value);
$('#input12').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.target.blur()}};
$('#power').ondblclick=()=>masterValue12(100);
for(const e of $$('[data-at12]'))e.onclick=()=>masterValue12(e.dataset.at12);
function selectRow12(i){
 const card=$('[data-layer="'+i+'"]');card?.scrollIntoView?.({block:'nearest',behavior:'smooth'})
}
click('#equal12',()=>updateStack(s=>{
 const w=sharesOf(presetRows(s).map(()=>({weight:1})));
 s.baseWeight=w[0];s.stack.forEach((q,i)=>q.weight=w[i+1])
}));
function partView12(q,i,s){
 const keys=q.parts12||partKeys12,open=openParts12.has(i),all=keys.length===partKeys12.length;
 const src=i?recipe(q.edition,s):s;
 const summary=all?'Все компоненты':!keys.length?'Ничего не выбрано':keys.map(k=>partNames12[k]).join(' · ');
 const controls=partKeys12.map(k=>'<button type="button" data-part12="'+k+'" aria-pressed="'+takes12(q,k)+'" title="'+partHelp12[k]+'. Alt + клик — оставить только этот пункт">'+partNames12[k]+'</button>').join('');
 const effects=Object.keys(src.on||{}).filter(k=>PARAMS[k]&&(src.on[k]||q.fx12?.[k]!=null||src.v[k]!=null)).map(k=>{
  const [,name,d,n]=PARAMS[k],val=q.fx12?.[k],on=val!==false&&!!(src.on[k]||Number.isFinite(val)),v=Number.isFinite(val)?val:src.v[k]??d;
  return '<div class="level12"><label><input type="checkbox" data-fx12="'+k+'" '+(on?'checked':'')+'>'+escapeText(name)+'</label><input aria-label="'+escapeText(name)+'" type="range" min="'+(n?-100:0)+'" max="100" value="'+v+'" data-level12="'+k+'"><output>'+v+'</output></div>'
 }).join('');
 return '<button type="button" class="expand12" aria-expanded="'+open+'" title="'+summary+'"><span>'+summary+'</span><small>'+keys.length+' / '+partKeys12.length+'</small>'+icon('chev',13)+'</button>'+
 '<div class="partsBody12" '+(!open?'hidden':'')+'><div class="pickLine12"><b>Взять из пресета</b><button type="button" data-set12="all">Все</button><button type="button" data-set12="none">Снять</button></div><div class="partGrid12">'+controls+'</div>'+
 (effects?'<div class="partFx12">'+effects+'</div>':'')+'</div>'
}
function bindParts12(card,s,i){
 const expandable=card.querySelector('.expand12');
 expandable.onclick=()=>{
  const el=card.querySelector('.partsBody12');el.hidden=!el.hidden;
  expandable.setAttribute('aria-expanded',String(!el.hidden));
  if(el.hidden)openParts12.delete(i);else {openParts12.add(i);el.scrollIntoView?.({block:'nearest'})}
 };
 function change(fn){
  if(isUnitLocked(current()))return;
  const scroll=$('#scroll12').scrollTop;record();if(sideTarget())sideTarget().local=true;fn(controls12(s,i));refreshStack();$('#scroll12').scrollTop=scroll
 }
 for(const b of card.querySelectorAll('[data-part12]'))b.onclick=e=>change(q=>{
  const k=b.dataset.part12;
  if(e?.altKey)component12(s,i,'only',k);else component12(s,i,k,!takes12(q,k))
 });
 for(const b of card.querySelectorAll('[data-set12]'))b.onclick=()=>change(q=>{
  const all=b.dataset.set12==='all';component12(s,i,'all',all)
 });
 for(const chk of card.querySelectorAll('[data-fx12]')){
  const k=chk.dataset.fx12,r=card.querySelector('[data-level12="'+k+'"]'),out=r.nextElementSibling;
  rangeFill(r);
  const active=chk.checked&&takes12(controls12(s,i),fxPart12(k));
  chk.checked=active;r.disabled=!active;
  function write(q,on){
   if(on)component12(s,i,fxPart12(k),true);
   if(i)(q.fx12??={})[k]=on?+r.value:false;
   else {s.on[k]=on;s.v[k]=+r.value}
  }
  chk.onchange=()=>change(q=>write(q,chk.checked));
  slider(r,n=>{write(controls12(s,i),true);out.textContent=n},()=>renderControls())
 }
}

function syncStackValues(){
 if(!current())return;
 const s=st(),rows=presetRows(s);
 syncMaster12();
 const active=rows.filter(q=>!q.muted&&q.parts12?.length!==0);
 const strongest=Math.max(0,...active.map(q=>q.weight));
 const sum=active.reduce((a,b)=>a+b.weight,0);
 const band=$('#balance12');
 band.hidden=rows.length<2;
 if(!band.hidden){
  const widths=sharesOf(active),view=rows.map((q,i)=>{
   const pct=widths[active.indexOf(q)]||0;
   if(!sum||!pct)return '';
   const name=escapeText(rowName(s,q,i));
   return '<button type="button" data-jump12="'+i+'" style="background:'+tint12(i)+';flex:'+pct+' 1 0" aria-label="'+name+' · '+pct+'%" title="'+name+' · '+pct+'%">'+(pct>=13?pct+'%':'')+'</button>'
  }).join('');
  band.innerHTML=view||'<span>Нет активных пресетов</span>';
  for(const b of band.querySelectorAll('button'))b.onclick=()=>selectRow12(+b.dataset.jump12)
 }
 for(const [i,r] of rows.entries()){
  const card=$('[data-layer="'+i+'"]');if(!card)continue;
  const name=rowName(s,r,i);
  card.classList.toggle('inLead',r.weight>0&&!r.muted&&r.weight===strongest);
  card.classList.toggle('off',!!r.muted);
  card.querySelector('.layerName span').textContent=name;
  card.querySelector('.layerName').title='Заменить пресет «'+name+'»';
  for(const key of ['power','weight']){
   const el=card.querySelector('[data-adjust="'+key+'"]');
   const field=card.querySelector('[data-num="'+key+'"]');
   el.value=r[key];rangeFill(el);
   if(document.activeElement!==field)field.value=r[key];
   field.disabled=el.disabled=!!r.muted
  }
  const power=card.querySelector('[data-action="mute"]'),g=card.querySelector('[data-action="art"]');
  power.setAttribute('aria-pressed',String(!r.muted));power.title=r.muted?'Включить пресет':'Выключить пресет';
  power.innerHTML=icon(r.muted?'eyeOff':'eye',15);
  g.setAttribute('aria-pressed',String(r.graphics!==false));g.disabled=r.muted||s.graphics===false;
  g.title=s.graphics===false?'Графика отключена на всём развороте':r.graphics===false?'Показать графику пресета':'Скрыть графику пресета';
  const t=card.querySelector('.layerLabel');
  t.textContent=r.muted?'Выкл.':r.parts12?.length===0?'Пусто':'';
 }
 if(focusSide===null){
  $('#power').value=s.power;rangeFill($('#power'));$('#powerVal').textContent=s.power+'%'
 }
}
function layerCard(q,i,s){
 const name=escapeText(rowName(s,q,i));
 const slider=(k,label,max,step)=>'<label class="mixParam"><span>'+label+'</span>'+
  '<input type="range" min="0" max="'+max+'" step="'+step+'" data-adjust="'+k+'" aria-label="'+label+' · '+name+'">'+
  '<span class="mixValue"><input type="number" min="0" max="'+max+'" step="'+step+'" data-num="'+k+'" aria-label="'+label+' в процентах · '+name+'">%</span></label>';
 return '<div class="layerCard" style="--tone12:'+tint12(i)+'" data-layer="'+i+'"><div class="layerBar"><i class="dot12"></i>'+
  '<button type="button" class="layerName" data-action="change"><span>'+name+'</span>'+icon('chev',12)+'</button>'+
  '<small class="layerLabel"></small>'+
  '<button class="icon" type="button" data-action="art" aria-label="Графика · '+name+'">'+icon('layers',15)+'</button>'+
  '<button class="icon" type="button" data-action="mute" aria-label="Пресет · '+name+'"></button>'+
  '<button class="icon" type="button" data-action="remove" title="Убрать пресет" aria-label="Убрать · '+name+'">'+icon('close',14)+'</button></div>'+
  '<div class="body12"><button type="button" class="thumb12" data-action="change" aria-label="Заменить '+name+'"><img alt=""></button><div class="sliders12">'+slider('weight','Доля',100,1)+slider('power','Смелость',200,.1)+'</div></div>'+partView12(q,i,s)+'</div>'
}
function bindLayerRows(s){
 const cards=$$('#stackCards [data-layer]');
 for(const [i,card] of cards.entries()){
  for(const el of card.querySelectorAll('[data-action]'))el.onclick=()=>{
   const action=el.dataset.action;
   if(action==='change')return !s.stack?.length?$('#allstyles').click():stackPicker(i);
   updateStack(s=>{
    const row=i?s.stack[i-1]:null;
    if(action==='remove')removePresetLayer(s,i);
    if(action==='mute'){if(i)row.muted=!row.muted;else s.baseMuted=!s.baseMuted}
    if(action==='art'){if(i)row.graphics=row.graphics===false;else s.baseNoGraphics=!s.baseNoGraphics}
   })
  };
  bindParts12(card,s,i);
  function write(key,value){
   if(key==='weight')setPresetShare(s,i,value,rollingShares);
   else {editableMix12(s);const n=clamp(Math.round(value*10)/10,0,200);if(i)s.stack[i-1].power=n;else s.basePower12=n}
   focusHash=focusSignature(st());syncStackValues()
  }
  for(const el of card.querySelectorAll('[data-adjust]')){
   el.oninput=()=>{
    if(editStart===null){editStart=snapshot();rollingShares=clone(presetRows(s))}
    write(el.dataset.adjust,+el.value);requestPaint(true)
   };
   el.onchange=()=>{
    if(editStart===null&&+el.value!==presetRows(s)[i][el.dataset.adjust]){
     editStart=snapshot();write(el.dataset.adjust,+el.value)
    }
    if(editStart!==null)record(editStart);
    rollingShares=null;editStart=null;requestPaint()
   }
  }
  for(const el of card.querySelectorAll('[data-num]')){
   el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();el.blur()}};
   el.onchange=()=>{
    if(el.value!==''&&Number.isFinite(+el.value)){record();write(el.dataset.num,+el.value);requestPaint()}
    el.value=presetRows(s)[i][el.dataset.num]
   }
  }
 }
}

let thumbQueue12=0;
function smallPreview12(u,buf,s,edge){
 const im=buf.input.canvas,z=Math.min(1,edge/Math.max(im.width,im.height));
 const c=canvas(im.width*z,im.height*z);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
 const mini={input:{...buf.input,canvas:c},under:buf.under,cache:new Map()};
 const draft={...u,s,alt:undefined,prev:u.prev?.map(c=>({...c,s:plainRef12(classicSettings(c.s)),local:false})),halves:undefined};
 return jpegThumb(material(mini,draft,edge),edge,edge)
}
function scheduleThumbs12(){
 const token=++thumbQueue12;
 if(!buffer||!current()||$('#inspector').dataset.pane!=='mix'||!globalThis.window)return;
 const base=st(),u=sideTarget()||current(),f=focusInput(),rows=presetRows(base);
 if(!f)return;
 const cache=f.thumbs12??=new Map();
 const queue=[...$$('#stackCards img')].map((el,i)=>({el,i}));
 let timer=0;
 function more(){
  if(token!==thumbQueue12||!queue.length||st()!==base)return;
  const {el,i}=queue.shift(),r=rows[i];if(!el.isConnected||!r)return;
  try{
   const s=i?recipe(r.edition,base):plainRef12(base);
   const key=JSON.stringify([s.edition,s.a,s.b,s.mix,s.seed,s.headFamily,s.bodyFamily,s.tone,s.paper,s.ink,s.swaps,u.objects,u.textEdits,u.titles,s.on,s.v]);
   if(!cache.has(key)){
    const img=!reflowId(s)&&!countOn(s)?jpegThumb(f.input.canvas,180,160):smallPreview12(u,f,{...s,power:100,keep:true},220);
    if(cache.size>76)cache.clear();
    cache.set(key,img)
   }
   el.src=cache.get(key)
  }catch{el.alt=num(i+1)}
  if(queue.length)timer=requestAnimationFrame(more)
 }
 timer=requestAnimationFrame(more)
}
function syncStackUI(){
 const u=current();if(!u)return;
 const s=st(),rows=presetRows(s),multiple=rows.length>1;
 if(multiple){
  $('#allstyles span').textContent='Основа · '+rowName(s,rows[0],0);
  $('#allstyles').title='Заменить основу смеси'
 }
 if(lastMixUnit!==u){
  lastMixUnit=u;refExpanded=false;$('#graphicPanel').hidden=true;
  rollingShares=null;openParts12.clear();$('#scroll12').scrollTop=0
 }
 $('#stackTitle').textContent=(sideTarget()?'Страница '+(focusSide?'справа':'слева'):(u.spread?'Разворот ':'Страница ')+leafLabel(index));
 $('#alone').hidden=$('#equal12').hidden=!multiple;
 $('#refControls').hidden=!refExpanded;
 $('#baseRefs').setAttribute('aria-expanded',String(refExpanded));
 $('#presets').classList.toggle('stacked',multiple);
 const add=$('#addPreset');
 add.title=u.spread?'Добавить пресеты на страницу или разворот':'Добавить пресеты на страницу';
 const used=new Set(rows.map(r=>r.edition));
 add.disabled=catalogEditions.every(i=>used.has(i));
 add.innerHTML=icon('plus',15)+'Добавить пресеты';
 $('#showGraphics').setAttribute('aria-pressed',String(s.graphics!==false));
 $('#showGraphics').innerHTML=icon(s.graphics===false?'eyeOff':'eye',16)+'Графика';
 $('#showGraphics').title=(s.graphics===false?'Показать':'Скрыть')+' графику на '+(u.spread?'развороте ':'странице ')+leafLabel(index);
 $('#graphicSettings').setAttribute('aria-expanded',String(!$('#graphicPanel').hidden));
 for(const el of $$('[data-decor]')){
  const key=el.dataset.decor;
  el.disabled=key!=='hideAccents'&&s.graphics===false;
  el.checked=!s[key]&&!el.disabled
 }
 $('#stackCards').innerHTML=rows.map((r,i)=>layerCard(r,i,s)).join('');
 bindLayerRows(s);syncStackValues();scheduleThumbs12();
 if(typeof syncLocks==='function')syncLocks()
}
function addGroup12(list,replace,side=focusSide){
 if(!list.length||!list.every(id=>catalogEditions.includes(id)))return;
 const u=current();
 updateStack(s=>{
  if(replace==null){
   for(const i of list)addPresetLayer(s,i);
  }else if(!replace){
   clearPresetVariation(sideTarget()||u);delete s.customRefs12;delete s.fx12;
   Object.assign(s,recipe(list[0],s),{power:s.power})
  }else{
   const q=s.stack[replace-1];q.edition=list[0];delete q.fx12
  }
  if(side==null)spreadParts(u)?.forEach(restoreBase13)
 },side);
 pane12('mix');
 if(replace==null){
  selectRow12(presetRows(st()).length-list.length);
  notify(list.length===1?'Добавлен «'+COLLECTION[list[0]][0]+'»':'Добавлено пресетов · '+list.length)
 }
}
function stackPicker(replace=null){
 if(!buffer||!current()||objectMode||isUnitLocked(current()))return;
 const u=current(),f=buffer,draft={...u};
 if(u.spread&&!spreadParts(u))createHalves(draft);
 let side=focusSide,s=presetSettings13(u,side);
 const many=replace==null,chosen=new Set(),active=new Set();
 const inBook=new Set(units.flatMap(v=>[v,...(spreadParts(v)||[]).filter(c=>c.local)]).flatMap(v=>presetRows(v.s).map(r=>r.edition)));
 const tabs=[['all','Все'],['used','В книге'],['liked','Избранное'],['new','Новые'],['art','Первая серия'],['map','Метафоры']].map(([key,title])=>'<button type="button" data-mix-tab="'+key+'">'+title+'</button>').join('');
 const search='<label class="choiceFind">'+icon('search',16)+'<input id="mixFind" type="search" autocomplete="off" placeholder="Название или номер пресета" aria-label="Найти пресет"><span id="mixCount"></span></label>';
 const cards=editionOrder().map(i=>{
  const name=escapeText(COLLECTION[i][0]);
  const direct=many?'<button class="instant12" type="button" data-add-edition="'+i+'" title="Добавить сразу" aria-label="Добавить сразу · '+name+'">'+icon('plus',15)+'</button>':'';
  return '<div class="mixPick" data-preset-item="'+i+'"><button class="mi" '+(many?'data-choose12':'data-add-edition')+'="'+i+'" type="button" aria-pressed="false"><span class="samp"><img alt=""></span><span class="caption"><strong>'+num(i+1)+'</strong>'+name+'</span></button>'+direct+'<button type="button" class="pickStar" aria-label="В избранное · '+name+'" data-like="'+i+'"></button></div>'
 }).join('');
 const actions=many?'<div id="multi12"><div id="picked12"></div><button type="button" class="link" id="clearPick12">Снять выбор</button><button id="addMany12" type="button" class="accent" disabled>Добавить</button></div>':'';
 showDialog((many?'Собрать смесь':'Заменить пресет')+' · '+leafLabel(index),presetScope13(u)+search+'<div class="switch" id="mixTabs">'+tabs+'</div><div class="choices editions">'+cards+'<p id="mixEmpty" hidden></p></div>'+actions,true);
 modal.classList.add('library','mixPicker','picker12');
 const all=$$('[data-preset-item]'),query=$('#mixFind');
 const preview=card=>{
  const model=recipe(+card.dataset.presetItem,classicSettings(s));model.keep=true;
  return side==null?smallPreview12(u,f,model,380):smallPreview12(spreadParts(draft)[side],leafBuffer(f,u,side),model,380)
 };
 let mode='all';
 function finish(list){
  if(!list.length||current()!==u||isUnitLocked(u))return;
  stopChoiceQueue();modal.close();addGroup12(list,replace,side)
 }
 function refresh(){
  if(!many)return;
  const names=[...chosen].map(i=>COLLECTION[i][0]);
  $('#picked12').textContent=names.length?names.join('  +  '):'Отметь один или несколько пресетов';
  $('#picked12').title=names.join(' + ');$('#clearPick12').hidden=!chosen.size;
  $('#addMany12').disabled=!chosen.size;$('#addMany12').textContent=chosen.size?'Добавить · '+chosen.size:'Добавить';
  for(const card of all){
   const i=+card.dataset.presetItem,on=chosen.has(i);
   card.classList.toggle('picked12',on);
   card.querySelector('.mi').setAttribute('aria-pressed',String(on));
   card.querySelector('.instant12').hidden=!!chosen.size||active.has(i)
  }
 }
 function show(){
  const needle=query.value.toLowerCase().trim().replace(/^№\s*/,'');
  let count=0;
  for(const card of all){
   const i=+card.dataset.presetItem;
   const include=mode==='used'?inBook.has(i):mode==='liked'?stackFavorites.has(i):mode==='new'?isFolioEdition(i):mode==='art'?i<16:mode==='map'?i>=40:true;
   card.hidden=!include||!!needle&&!(COLLECTION[i][0].toLowerCase().includes(needle)||+needle===i+1);
   if(!card.hidden)count++
  }
  $('#mixCount').textContent=count;
  $('#mixEmpty').hidden=!!count;
  $('#mixEmpty').textContent=mode==='liked'&&!stackFavorites.size?'Нажми на звезду рядом с пресетом, чтобы сохранить его здесь.':'Подходящих пресетов нет';
  $$('[data-mix-tab]').forEach(b=>b.classList.toggle('chosen',b.dataset.mixTab===mode));
  modal.querySelector('.choices').scrollTop=0;visibleChoices(all,preview)
 }
 for(const card of all){
  const i=+card.dataset.presetItem,star=card.querySelector('.pickStar'),tile=card.querySelector('.mi'),quick=card.querySelector('[data-add-edition]');
  if(many)tile.onclick=()=>{
   if(active.has(i))return;
   if(chosen.has(i))chosen.delete(i);else chosen.add(i);
   refresh()
  };
  quick.onclick=()=>{if(!active.has(i))finish([...new Set([...chosen,i])])};
  function paintStar(){
   const flag=stackFavorites.has(i);star.textContent=flag?'★':'☆';
   star.setAttribute('aria-pressed',String(flag));star.title=flag?'Убрать из избранного':'В избранное'
  }
  paintStar();
  star.onclick=()=>{
   if(stackFavorites.has(i))stackFavorites.delete(i);else stackFavorites.add(i);
   try{if(typeof location!=='undefined')localStorage.setItem('sdvig-favorite-presets',JSON.stringify([...stackFavorites]))}catch{}
   paintStar();if(mode==='liked')show()
  }
 }
 if(many){
  $('#clearPick12').onclick=()=>{chosen.clear();refresh()};
  $('#addMany12').onclick=()=>finish([...chosen])
 }
 for(const b of $$('[data-mix-tab]'))b.onclick=()=>{mode=b.dataset.mixTab;show()};
 query.oninput=show;
 query.onkeydown=e=>{
  if(e.key!=='Enter')return;e.preventDefault();
  if(chosen.size)return finish([...chosen]);
  const found=all.filter(b=>!b.hidden&&!active.has(+b.dataset.presetItem));
  if(found.length===1)finish([+found[0].dataset.presetItem])
 };
 function target(next){
  side=next;syncPresetScope13(side);s=presetSettings13(u,side);
  active.clear();
  presetRows(s).forEach((r,i)=>{if(i!==replace)active.add(r.edition)});
  for(const card of all){
   const i=+card.dataset.presetItem,used=active.has(i);
   if(used)chosen.delete(i);
   card.classList.toggle('used',used);
   card.querySelector('.mi').disabled=card.querySelector('[data-add-edition]').disabled=used;
   delete card.dataset.done;card.querySelector('img').removeAttribute('src')
  }
  refresh();show()
 }
 for(const b of $$('[data-preset-side]')){
  const next=presetSide13(b);
  b.disabled=!many&&!presetRows(presetSettings13(u,next))[replace];
  if(b.disabled)b.title='На этой странице такого слоя нет';
  b.onclick=()=>{if(!b.disabled&&side!==next)target(next)}
 }
 target(side)
}
