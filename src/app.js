const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)],click=(s,f)=>$(s).onclick=f;
const icons={
 library:'M3 4q4-2 9 1 5-3 9-1v15q-5-2-9 1-5-3-9-1zm9 1v15M6 8h3M6 11h3M15 8h3M15 11h3',
 printer:'M6 9V3H18V9M6 17H3V9H21V17H18M6 14H18V21H6ZM17 11.5h1',
 eye:'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',eyeOff:'M2 2l20 20M6 6Q3 8 2 12q7 10 15 6m-7-13q7-2 12 7l-2 3M9 9a4 4 0 0 0 6 6',
 compress:'M3 9h6V3m0 6L3 3m18 12h-6v6m0-6 6 6M15 3v6h6m-6 0 6-6M9 21v-6H3m6 0-6 6', inks:'M12 2C10 6 4 11 4 15a8 8 0 1 0 16 0c0-4-6-9-8-13zM8 15q0 3 3 3',
 shuffle:'M3 6h2.7c5.7 0 6.7 12 12.3 12h3m-3-3 3 3-3 3M3 18h2.7c2.5 0 3.8-2.1 5-4m2.6-4c1.3-2.1 2.7-4 4.7-4h3m-3-3 3 3-3 3',
 open:'M12 15V3m-5 5 5-5 5 5M4 13v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5',down:'M12 3v12m-5-5 5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
 edit:'M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4',stack:'m3 9 9-5 9 5-9 5zM3 13l9 5 9-5M3 17l9 5 9-5',layers:'M8 3h13v14H8zM4 7H3v14h13v-1',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 undo:'M9 5 4 10l5 5M4 10h11a5 5 0 1 1 0 10h-4',redo:'m15 5 5 5-5 5M20 10H9a5 5 0 0 0 0 10h4',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',left:'m14 6-6 6 6 6',right:'m10 6 6 6-6 6',chev:'m6 9 6 6 6-6',close:'m6 6 12 12M6 18 18 6',swap:'M3 8h17l-4-4m4 12H3l4 4',
 save:'M4 3h13l4 4v14H3V3zM7 3v6h9V3M7 21v-7h10v7',mask:'M8 4H4v4m12-4h4v4m0 8v4h-4M4 16v4h4m1-8h6m-3-3v6',expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 compare:'M4 5h16v14H4zM12 2v20M7 8v8m2-8v8',type:'M4 8V4h16v4M12 4v16M8 20h8',photo:'M3 4h18v16H3zM3 16l6-6 7 8m-3-4 3-3 5 5M16 8h.5',book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',paper:'M5 3h10l4 4v14H5zM14 3v6h5',
 tear:'M3 4h17v5l-9 3 9 1v7H3v-6l9-3-9-1z',lines:'M3 12h18M12 3v18M5 5l14 14M5 19 19 5',dots:'M5 5h.5m6.5 0h.5M19 5h.5M5 12h.5m6.5 0h.5M19 12h.5M5 19h.5m6.5 0h.5M19 19h.5',
 dice:'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3zM8 8h.6m6.8 0h.6M12 12h.6M8 16h.6m6.8 0h.6',reset:'M4 11a8 8 0 1 1 1.2 5M4 4v7h7',search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
 trash:'M4 6h16M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7',tick:'M4 12l5 5L20 6'
};
function icon(n,z=18){return '<svg aria-hidden="true" width="'+z+'" height="'+z+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(n==='dots'?3.2:1.7)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[n]+'"/></svg>'}
$$('[data-i]').forEach(e=>e.outerHTML=icon(e.dataset.i,e.dataset.i==='chev'?13:17));
const escapeText=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const num=(n)=>String(n).padStart(2,'0');
let view='edit',filter='on',paramsOpen=new Set([0]),zoom=1,buffer=null,historyBack=[],historyNext=[],dirty=false,selMode='',compare=false,split=.5;
let loading=0,paintId=0,toastId,previewsVersion=0,thumbTime,editStart=null,wallSize=318,modifiedOnly=false;
const modal=$('#modal'),stage=$('#stage'),sheet=$('#sheet'),holder=$('#holder');
function notify(msg){const t=$('#toast');t.textContent=msg;t.hidden=false;clearTimeout(toastId);toastId=setTimeout(()=>t.hidden=true,3600)}
function failure(e){console.error(e);notify(e?.message||'Не получилось открыть файл')}
function showDialog(title,html,big=false){
 stopChoiceQueue();
 modal.className=big?'big':'';
 modal.innerHTML='<div class="row"><h2>'+title+'</h2><button id="dismiss" class="icon" aria-label="Закрыть">'+icon('close')+'</button></div>'+html;
 if(!modal.open)modal.showModal();modal.scrollTop=0;
 click('#dismiss',()=>modal.close())
}
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
function form(title,items,submit,fn){
 showDialog(title,'<form class="form">'+items+'<button type="submit" class="accent">'+submit+'</button></form>');
 $('#modal form').onsubmit=async e=>{e.preventDefault();try{await fn()}catch(err){modal.close();failure(err)}}
}
const opts=(arr,v)=>arr.map(([i,n])=>'<option value="'+escapeText(i)+'" '+(String(i)===String(v)?'selected':'')+'>'+escapeText(n)+'</option>').join('');
const field=(id,l,body)=>'<label class="field" for="'+id+'"><span>'+l+'</span>'+body+'</label>';
const select=(id,l,arr,v)=>field(id,l,'<select id="'+id+'">'+opts(arr,v)+'</select>');
const check=(id,l,yes=false)=>'<label class="checks"><input type="checkbox" id="'+id+'" '+(yes?'checked':'')+'>'+l+'</label>';
const rangeFill=e=>e.style.setProperty('--v',(e.value-e.min)/(e.max-e.min)*100+'%');
function userBookState(){return {units,saved,index,seriesCurve,pressProfile,publication,jacketProfile:typeof jacketProfile==='undefined'?null:jacketProfile,pairEntries:[...pairStorage]}}
function snapshot(){return JSON.stringify(userBookState())}
function hButtons(){$('#undo').disabled=!historyBack.length;$('#redo').disabled=!historyNext.length}
function record(s=snapshot()){if(typeof versionChanged==='function')versionChanged(s);historyBack.push(s);if(historyBack.length>45)historyBack.shift();historyNext=[];dirty=true;hButtons()}
function historyGo(from,to){
 if(!from.length)return;
 to.push(snapshot());if(typeof versionChanged==='function')versionChanged(to.at(-1));
 const snap=JSON.parse(from.pop());({units,saved,index,seriesCurve,pressProfile,publication}=snap);
 if(typeof jacketProfile!=='undefined')jacketProfile=snap.jacketProfile;
 pairStorage=new Map(snap.pairEntries||[]);dirty=true;hButtons();refresh()
}
click('#undo',()=>historyGo(historyBack,historyNext));click('#redo',()=>historyGo(historyNext,historyBack));
function slider(e,onInput,after=()=>{}){
 rangeFill(e);
 e.oninput=()=>{if(editStart===null)editStart=snapshot();rangeFill(e);onInput(+e.value);requestPaint(true)};
 e.onchange=()=>{if(editStart!==null)record(editStart);editStart=null;after();requestPaint()}
}
function renderControls(){
 const s=st();syncStackUI();syncReadUI();syncKeep();syncInkTools();syncRollTools();$('#power').value=s.power;$('#powerVal').textContent=s.power+'%';rangeFill($('#power'));syncMaster12();
 $('#nOn').textContent=countOn(s);$$('[data-filter]').forEach(b=>b.classList.toggle('chosen',filter===b.dataset.filter));
 const q=$('#query').value.trim().toLowerCase(),el=$('#params'),scroll=el.scrollTop;
 function row([k,l,def,neg]){
  const on=s.on[k],v=s.v[k]??def;
  return '<div class="parameter '+(on?'':'off')+'" data-k="'+k+'"><div class="row"><input aria-label="'+l+'" type="checkbox" id="en-'+k+'" '+(on?'checked':'')+'><label for="en-'+k+'">'+l+'</label><input type="number" class="value" aria-label="Значение '+l+'" min="'+(neg?-100:0)+'" max="100" value="'+v+'"></div><input aria-label="'+l+'" type="range" min="'+(neg?-100:0)+'" max="100" value="'+v+'"></div>'
 }
 if(q)el.innerHTML=Object.values(PARAMS).filter(a=>a[1].toLowerCase().includes(q)).map(row).join('')||'<div class="empty">Совпадений нет</div>';
 else if(filter==='on')el.innerHTML=Object.values(PARAMS).filter(([k])=>s.on[k]).map(row).join('')||'<div class="empty">Эффекты отключены<button id="browse" class="soft">Выбрать из '+Object.keys(PARAMS).length+'</button></div>';
 else el.innerHTML=GROUPS.map(([title,ic,params],i)=>'<div class="group '+(paramsOpen.has(i)?'expanded':'')+'"><button data-gr="'+i+'">'+icon(ic)+title+'<b>'+params.filter(([k])=>s.on[k]).length+' / '+params.length+'</b><i class="arr">'+icon('chev',15)+'</i></button>'+(paramsOpen.has(i)?params.map(row).join(''):'')+'</div>').join('');
 if($('#browse'))click('#browse',()=>setFilter('all'));
 $$('[data-gr]').forEach(b=>b.onclick=()=>{let n=+b.dataset.gr;paramsOpen.has(n)?paramsOpen.delete(n):paramsOpen.add(n);renderControls();
  const e=$('[data-gr="'+n+'"]');if(e.getBoundingClientRect().bottom>el.getBoundingClientRect().bottom-56)el.scrollTop+=e.getBoundingClientRect().top-el.getBoundingClientRect().top});
 $$('.parameter').forEach(r=>{
  let key=r.dataset.k,c=r.querySelector('[type=checkbox]'),v=r.querySelector('.value'),bar=r.querySelector('[type=range]');
  c.onchange=()=>{record();s.on[key]=c.checked;s.v[key]??=PARAMS[key][2];s.style=-1;renderControls();requestPaint()};
  const update=n=>{s.v[key]=n;c.checked=s.on[key]=true;s.style=-1;v.value=bar.value=n;r.classList.remove('off');$('#nOn').textContent=countOn(s)};
  v.onchange=()=>{record();update(clamp(Math.round(+v.value),+v.min,+v.max));renderControls();requestPaint()};
  v.onkeydown=e=>{if(e.key==='Enter')v.blur()};
  slider(bar,update,renderControls)
 });
 el.scrollTop=scroll
}
function setFilter(f){
 filter=f;$('#query').hidden=true;$('#query').value='';$('#filters').hidden=false;$('#search').innerHTML=icon('search');renderControls();$('#params').scrollTop=0
}
$$('[data-filter]').forEach(b=>b.onclick=()=>setFilter(b.dataset.filter));
click('#search',()=>{if(!$('#query').hidden)return setFilter(filter);$('#filters').hidden=true;$('#query').hidden=false;$('#query').focus();$('#search').innerHTML=icon('close')});
$('#query').oninput=renderControls;
slider($('#power'),n=>{st().power=n;$('#powerVal').textContent=n+'%';syncMaster12();if(focusSide==null&&st().stack?.length)syncStackValues()});
function mixStrip(){
 if(!buffer)return;
 const s=st();
 $('#mixMode').value=s.method;
 const refImage=k=>{
  const id=s[k],u=sideTarget()||current(),f=focusInput();
  if(id<MAP_ID)return reference(f,id,s.seed,{...s,folio:pubNumber(u)});
  if(!f.branchSmall){
   const src=f.input.canvas,ratio=Math.min(1,370/Math.max(src.width,src.height)),small=canvas(src.width*ratio,src.height*ratio);
   small.getContext('2d').drawImage(src,0,0,small.width,small.height);
   f.branchSmall={input:{...f.input,canvas:small},cache:new Map()}
  }
  return material(f.branchSmall,{...u,s:{...plainRef12(s),a:id,b:0,mix:0,power:100,on:{},v:{},size:null,mask:null},objects:[],halves:null,prev:null},370)
 };
 const pick=k=>'<button class="mi" id="ref-'+k+'" title="Выбрать референс '+k.toUpperCase()+'"><div class="samp"><img alt="" src="'+jpegThumb(refImage(k),260,167)+'"></div><span class="caption"><strong>'+k.toUpperCase()+'</strong>'+REFS[s[k]][0]+icon('chev',13)+'</span></button>';
 $('#strip').innerHTML='<div class="mix">'+pick('a')+'<button class="icon sm" id="swap" title="Поменять местами">'+icon('swap',16)+'</button>'+pick('b')+'</div><div class="mixLine"><span id="ma">'+(100-s.mix)+'%</span><input aria-label="Доля референса B" id="blend" type="range" min="0" max="100" value="'+s.mix+'"><span id="mb">'+s.mix+'%</span></div>';
 for(let key of ['a','b'])click('#ref-'+key,()=>pickStyle(key));
 click('#swap',()=>{record();[s.a,s.b]=[s.b,s.a];s.mix=100-s.mix;mixStrip();requestPaint()});
 slider($('#blend'),n=>{s.mix=n;s.customRefs12=true;syncKeep();$('#ma').textContent=100-n+'%';$('#mb').textContent=n+'%'})
}
$('#mixMode').onchange=e=>{record();st().method=e.target.value;requestPaint()};
// One cancellable queue per open dialog. Never calculate thumbnails for an
// invisible sheet of cards, or continue an old gallery after closing it.
let stopChoiceQueue=()=>{};
modal.addEventListener('close',()=>{if(!modal.open)stopChoiceQueue()});
function visibleChoices(cards,render){
 stopChoiceQueue();
 const root=modal.querySelector('.choices'),queue=new Set();
 let stopped=false,frame=null,observer;
 modal.classList.add('choiceDialog');
 const live=()=>!stopped&&modal.open&&root.isConnected;
 function stop(){
  if(stopped)return;
  stopped=true;observer?.disconnect();queue.clear();
  if(frame!=null)cancelAnimationFrame(frame);
  if(stopChoiceQueue===stop)stopChoiceQueue=()=>{}
 }
 stopChoiceQueue=stop;
 function schedule(){
  if(frame==null&&queue.size&&live())frame=requestAnimationFrame(paintOne)
 }
 function paintOne(){
  frame=null;
  if(!live()){stop();return}
  for(const card of queue){
   queue.delete(card);
   if(card.hidden||card.dataset.done)continue;
   observer?.unobserve(card);
   try{
    card.querySelector('img').src=render(card);
    card.dataset.done='1'
   }catch(error){
    card.dataset.done='failed';
    card.querySelector('img').alt='Без превью';
    console.warn('Превью недоступно',card.textContent,error)
   }
   break
  }
  schedule()
 }
 if(typeof IntersectionObserver!=='undefined'){
  observer=new IntersectionObserver(entries=>{
   if(!live()){stop();return}
   for(const {target,isIntersecting} of entries){
    if(isIntersecting&&!target.hidden&&!target.dataset.done)queue.add(target);
    else queue.delete(target)
   }
   schedule()
  },{root,rootMargin:'36px 0px'})
 }
 for(const card of cards){
  if(card.hidden||card.dataset.done)continue;
  if(observer)observer.observe(card);
  else queue.add(card)
 }
 schedule()
}

function pickStyle(key){
 if(!buffer)return;
 const s=st(),arr=key?REFS:PRESETS,u=sideTarget()||current();
 const choices=key?catalogReferences:Array.from(arr.keys());
 const label=key?'Найти по названию или номеру':'Найти по названию';
 const find='<label class="choiceFind">'+icon('search',16)+'<input id="choiceSearch" autocomplete="off" placeholder="'+label+'" aria-label="'+label+'"><span id="choiceCount"></span></label>';
 showDialog(key?'Референс '+key.toUpperCase():'Пресеты эффектов',find+'<div class="choices">'+choices.map(i=>'<button class="mi '+(i===(key?s[key]:s.style)?'active':'')+'" data-choice="'+i+'"><div class="samp"><img alt=""></div><span class="caption">'+(key&&i?'<strong>'+num(i)+'</strong>':'')+arr[i][0]+'</span></button>').join('')+'<p id="choiceEmpty" hidden>Совпадений нет</p></div>',true);
 const bs=$$('[data-choice]'),buf=focusInput(),inp=buf.input,im=inp.canvas,edge=500,scale=Math.min(1,edge/Math.max(im.width,im.height)),small=canvas(im.width*scale,im.height*scale);
 small.getContext('2d').drawImage(im,0,0,small.width,small.height);
 const mini={input:{...inp,canvas:small},cache:new Map()};
 bs.forEach(b=>b.onclick=()=>{
  const i=+b.dataset.choice;
  record();
  clearPresetVariation(u);if(sideTarget())sideTarget().local=true;else spreadParts(current())?.forEach(c=>c.local=false);
  s.edition=-1;if(key){s.customRefs12=true;s[key]=i;if(key==='b'&&!s.mix)s.mix=s.a?50:100;
   else if(key==='a'&&s.mix===100)s.mix=s.b?50:0;
   if(!s.power)s.power=100;
   if(s.keep)s.flow='preset';
   if(i>=MAP_ID){s.keep=true;if(i>MAP_ID&&s.mapInk===mapDefaults.mapInk){s.mapInk='';s.mapDot=''}}
   if(Object.keys(s.on).some(k=>s.on[k]&&GROUPS[0][2].some(a=>a[0]===k))){
     for(let [k] of GROUPS[0][2])s.on[k]=false;
     notify('Композицию теперь задаёт микшер')
   }
  }else{const fx=fresh(arr[i][1],s.seed);s.v=fx.v;s.on=fx.on;s.style=i;s.power=100;s.a=0;s.b=1;s.mix=0;s.series=false;setFilter('on')}
  modal.close();sideUI();renderControls();mixStrip();requestPaint()
 });
 const search=$('#choiceSearch'),empty=$('#choiceEmpty');
 const stamp=JSON.stringify([s.seed,s.variant,s.shapeMode,s.swaps,s.protectPhotos,s.noDup,s.glue,typeSettings(s),plateKeys.map(k=>s[k]),u.comps,u.titles,readKeys.map(k=>s[k]),s.ink,s.paper,s.tone,s.fit,s.spot,s.axis,s.headline,s.density,u.story,u.prev?.map(c=>c.story)]);
 if(buf.cardPreviews?.stamp!==stamp)buf.cardPreviews={stamp,images:new Map()};
 const images=buf.cardPreviews.images;
 function render(card){
  const i=+card.dataset.choice,k=(key?'ref':'fx')+i;
  if(images.has(k))return images.get(k);
  const model={...classicSettings(s),a:i,mix:0,edition:-1};clearStack(model);
  if(i>39&&model.mapInk===mapDefaults.mapInk){model.mapInk='';model.mapDot=''}
  const c=key&&(i>=22||i>0&&s.keep)?material(mini,{...u,s:{...model,series:false,power:100,on:{},v:{},size:null,mask:null},objects:[],halves:null,prev:null},edge):key?reference(mini,i,s.seed,model):composePage(mini,{...fresh(arr[i][1],s.seed),...typeSettings(s)});
  const data=jpegThumb(c,370,243);
  images.set(k,data);return data
 }
 function filterChoices(){
  const query=search.value.trim().toLowerCase().replace(/^№\s*/,'');
  const number=/^\d+$/.test(query);
  let shown=0;
  bs.forEach(card=>{
   const i=+card.dataset.choice;
   card.hidden=number&&key?+query!==i:!arr[i][0].toLowerCase().includes(query);
   if(!card.hidden)shown++
  });
  empty.hidden=!!shown;
  $('#choiceCount').textContent=query?shown+' / '+bs.length:bs.length;
  modal.querySelector('.choices').scrollTop=0;
  visibleChoices(bs,render)
 }
 search.oninput=filterChoices;
 search.onkeydown=e=>{
  if(e.key!=='Enter')return;
  e.preventDefault();
  const matches=bs.filter(card=>!card.hidden);
  if(matches.length===1)matches[0].click()
 };
 filterChoices()


}
click('#oldstyles',()=>pickStyle(null));
click('#reset',()=>{record();const s=st();clearStack(s);delete s.customRefs12;for(const key of graphicsKeys)delete s[key];clearPresetVariation(sideTarget()||current());Object.assign(s,fresh({},s.seed),mapDefaults,{mapInk:'',mapDot:'',keep:s.keep,paper:s.paper,tone:s.tone,ink:s.ink,size:s.size,show:s.show,back:s.back,fit:s.fit});setFilter('all');sideUI();mixStrip();requestPaint();notify('Эффекты сброшены. Формат и бумага сохранены')});
click('#random',()=>{
 const s=st();if(!countOn(s)&&!eff(s)){setFilter('all');return notify('Отметь эффекты, которые нужно менять')}
 record();s.seed=Math.floor(1+Math.random()*9999999);const r=random32(s.seed);
 for(const k of Object.keys(PARAMS))if(s.on[k])s.v[k]=Math.round((.12+.84*r())*100)*(PARAMS[k][3]&&r()<.5?-1:1);
 s.style=-1;renderControls();mixStrip();requestPaint()
});


function updateMeta(){
 const u=current(),{w,h}=dimensions(u),f=pubLabel(u);
 $('#layout span').textContent='Страницы и развороты';
 $('#paper span').textContent=(u.s.paper==='vellum'?'Калька · ':'Бумага · ')+mm(w).toFixed(1).replace('.0','')+' × '+mm(h).toFixed(1).replace('.0','')+' мм';
 syncPaperDot(u);syncUniformBody(u);
 $('#paper').title='Формат и бумага';$('#name').textContent=(demo&&!u.special&&!created18(u)?'Демо':f.replace(/\.pdf$/i,''))+' · '+leafLabel(index)+' / '+num(pubIndex().faces.length);$('#name').title=f;$('#pageIndex20').textContent=leafLabel(index)+' / '+num(pubIndex().faces.length);
 $('#prev').disabled=stepIndex(-1)===index;$('#next').disabled=stepIndex(1)===index;
 if(typeof pressGuides==='function')pressGuides();if(typeof syncLocks==='function')syncLocks();
 $('#qty').textContent=pubIndex().faces.length;$('#nSaved').textContent=saved.length;syncWorkspace11(true)
}
function fit(){
 if(!units.length||!stage.clientWidth)return;
 let w=stage.clientWidth-20,h=stage.clientHeight-20,ratio=sheet.width/sheet.height;
 if(typeof mountInset11==='function')w=Math.max(100,w-mountInset11());
 w=Math.min(w,h*ratio)*zoom;holder.classList.toggle('row-edit12',!!objectMode);holder.classList.toggle('tool-active',!!(objectMode||selMode||compare||zoom>1));holder.style.width=w+'px';holder.style.height=w/ratio+'px';$('#fit').textContent=Math.round(100*zoom)+'%';holder.style.cursor=objectMode?(objectTool==='rect'?'crosshair':'move'):selMode?'crosshair':compare?'ew-resize':zoom>1?'grab':'default'
}
new ResizeObserver(fit).observe(stage);
function fastBuffer(b){
 if(b.fast)return b.fast;
 const small=input=>{
  if(!input)return null;
  const c=input.canvas,z=Math.min(1,840/Math.max(c.width,c.height)),d=canvas(c.width*z,c.height*z);
  d.getContext('2d').drawImage(c,0,0,d.width,d.height);
  return {...input,canvas:d}
 };
 return b.fast={input:small(b.input),under:small(b.under),edge:1000,cache:new Map()}
}
let settleFrame;
function requestPaint(moving=false){
 clearTimeout(thumbTime);clearTimeout(settleFrame);if(moving)pauseMinis(220);
 if(moving)settleFrame=setTimeout(()=>requestPaint(),170);
 noteStyle();
 cancelAnimationFrame(paintId);
 paintId=requestAnimationFrame(()=>{
  if(!buffer||view!=='edit')return;
  try{
   const preview=moving&&!objectMode&&!compare&&zoom<=1.4?fastBuffer(buffer):buffer;
   const wasFitted=!!buffer.edgeTargets20?.size;
   material(preview,current(),preview.edge,sheet);
   if(objectMode&&selection?.kind==='text'&&(wasFitted||buffer.edgeTargets20?.size))markBox(selection);
   if(preview!==buffer){buffer.readReport=preview.readReport;buffer.pointReport13=preview.pointReport13;buffer.photoReport19=preview.photoReport19;buffer.edgeReport20=preview.edgeReport20}
   syncReadUI();fit();if(compare)drawCompare();
   if(moving)return;
   syncWorkspace11(false);
   const idx=index;clearTimeout(thumbTime);thumbTime=setTimeout(()=>{if(!buffer||idx!==index||view!=='edit')return;
    updateCurrentMini(idx)
   },170)
  }catch(e){failure(e)}
 })
}
function setZoom(z){zoom=clamp(z,.5,4);fit();stage.scrollLeft=(stage.scrollWidth-stage.clientWidth)*.5;stage.scrollTop=(stage.scrollHeight-stage.clientHeight)*.5}
click('#plus',()=>setZoom(zoom+.25));click('#minus',()=>setZoom(zoom-.25));click('#fit',()=>setZoom(1));click('#expand',()=>document.body.classList.toggle('focus'));
stage.onwheel=e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();setZoom(zoom*(1-e.deltaY/250))}};
function drawCompare(){
 const c=$('#before');drawNotes11();c.hidden=$('#splitter').hidden=!compare;$('#compare').classList.toggle('active',compare);
 if(compare&&buffer){material(buffer,current(),buffer.edge,c,true);splitAt(split)}
 fit()
}
function splitAt(r){split=clamp(r,.015,.985);$('#splitter').style.left=split*100+'%';$('#before').style.clipPath='inset(0 '+(100-split*100)+'% 0 0)'}
click('#compare',()=>{if(!$('#noteBox11').hidden)closeNotes11();if(objectMode)activateObjects(false);selMode='';$('#hint').hidden=$('#mask').hidden=true;compare=!compare;drawCompare()});
function maskPos(m){
 const b=$('#mask');b.hidden=!m;if(!m)return;
 const src=buffer.input.canvas,[x0,y0,w,h]=containBox(src.width,src.height,sheet.width,sheet.height,keepSource(st())&&st().fit==='cover'?'contain':st().fit);
 const x=clamp((x0+m.x*w)/sheet.width),y=clamp((y0+m.y*h)/sheet.height);
 Object.assign(b.style,{left:x*100+'%',top:y*100+'%',width:(clamp((x0+(m.x+m.w)*w)/sheet.width)-x)*100+'%',height:(clamp((y0+(m.y+m.h)*h)/sheet.height)-y)*100+'%'})
}
function pointerPos(e){
 const a=holder.getBoundingClientRect(),src=buffer.input.canvas,[x,y,w,h]=containBox(src.width,src.height,a.width,a.height,keepSource(st())&&st().fit==='cover'?'contain':st().fit);
 return [clamp((e.clientX-a.x-x)/w),clamp((e.clientY-a.y-y)/h)]
}
let drag=null;
holder.onpointerdown=e=>{
 if(!buffer||e.button!==0)return;
 if(typeof proDrag==='function'&&proDrag(e))return;
 if(objectMode||selMode||compare||zoom>1||e.target?.localName!=='text'||e.target?.getAttribute?.('data-unit')?.includes('@text.'))e.preventDefault();
 holder.setPointerCapture(e.pointerId);
 if(e.shiftKey&&!selection?.scope15&&!selMode&&!compare&&e.target.id!=='handle'&&(!objectMode||['pick','text','para'].includes(objectTool))){
  e.preventDefault();rowTap12=e;return
 }
 startSheetPointer12(e)
};
function startSheetPointer12(e){
 if(objectMode)return objectDown(e);
 drag={event:{target:e.target,clientX:e.clientX,clientY:e.clientY},uid:e.target?.getAttribute?.('data-unit'),band:e.target?.getAttribute?.('data-band'),word:e.target?.getAttribute?.('data-band-word'),start:pointerPos(e),x:e.clientX,y:e.clientY,sx:stage.scrollLeft,sy:stage.scrollTop};
 if(compare)holder.onpointermove(e)
};
holder.onpointermove=e=>{
 if(rowTap12){
  if(Math.hypot(e.clientX-rowTap12.clientX,e.clientY-rowTap12.clientY)<4)return;
  const start=rowTap12;rowTap12=null;startSheetPointer12(start)
 }
 if(objectMode)return objectMove(e);
 if(!drag)return;
 // Starting a drag on a PDF paragraph should not require a prior click.
 if(!selMode&&!compare&&!drag.band&&drag.uid?.includes('@text.')&&
    Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=4&&!isUnitLocked(current())){
  const start=drag.event;drag=null;
  activateObjects(true,true);objectDown(start);if(grab)objectMove(e);return
 }
 if(compare){let r=holder.getBoundingClientRect();splitAt((e.clientX-r.x)/r.width)}
 else if(selMode){let [x,y]=drag.start,[a,b]=pointerPos(e);drag.rect={mode:selMode,x:Math.min(x,a),y:Math.min(y,b),w:Math.abs(x-a),h:Math.abs(y-b)};maskPos(drag.rect)}
 else if(zoom>1){stage.scrollLeft=drag.sx-e.clientX+drag.x;stage.scrollTop=drag.sy-e.clientY+drag.y}
};
holder.onpointerup=e=>{
 if(rowTap12){
  const start=rowTap12;rowTap12=null;
  return pickAnotherRow12(start)
 }
 if(objectMode){
  const band=grab&&!grab.moved&&grab.band12,word=band?grab.word12:null;
  objectUp();choosePlateWord12(word,band);return
 }
 if(e&&drag&&!selMode&&!compare&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4){
  const {start,uid,band,word}=drag;drag=null;
  if(typeof inspectAt11==='function'){inspectAt11(...start,uid,false,band);choosePlateWord12(word,band)}
  else openTextAt(...start,false,'','block',uid);
  return
 }
 if(selMode&&drag?.rect?.w>.008&&drag.rect.h>.008){record();st().mask=drag.rect;selMode='';$('#hint').hidden=true;$('#region').classList.add('active');requestPaint();fit();setTimeout(()=>{if(!selMode)$('#mask').hidden=true},700)}
 drag=null
};
holder.onpointercancel=()=>{rowTap12=null;drag=null;if(grab)objectUp()};
holder.onpointerleave=()=>{if(objectMode&&!selection&&!grab)mark.hidden=true};
click('#region',()=>{
 if(!$('#noteBox11').hidden)closeNotes11();
 wholeForTool();
 if(objectMode)activateObjects(false);
 if(!buffer)return;
 const s=st();
 showDialog('Область действия','<div class="form"><p>Нарисуй прямоугольник на листе. Краска и бумага задаются для всего листа.</p><button class="dark" id="inside">Менять только внутри</button><button class="soft" id="outside">Защитить фрагмент</button>'+(current().spread?'<div class="row"><button class="soft" id="onlyL">Только слева</button><button class="soft" id="onlyR">Только справа</button></div>':'')+(s.mask?'<button id="whole">Снять выделение</button>':'')+'</div>');
 for(let mode of ['inside','outside'])click('#'+mode,()=>{modal.close();compare=false;selMode=mode;drawCompare();maskPos(s.mask);const h=$('#hint');h.innerHTML='Выдели область на листе<button class="soft" id="cancelArea">Отмена</button>';h.hidden=false;click('#cancelArea',()=>{selMode='';h.hidden=$('#mask').hidden=true;fit()})});
 for(let [id,x] of [['#whole',null],['#onlyL',0],['#onlyR',gutter(current())]])if($(id))click(id,()=>{record();s.mask=x===null?null:{x,y:0,w:x===0?gutter(current()):1-x,h:1,mode:'inside'};$('#region').classList.toggle('active',!!s.mask);$('#mask').hidden=true;modal.close();requestPaint()})
});
async function go(i,resetZoom=true){
 if(objectMode)activateObjects(false);
 editStart=null;const id=++loading;
 if(!units.length)return;
 index=clamp(i,0,units.length-1);const u=current();focusSide=chosenSide(u);focusHash=focusSignature(st());sideUI();buffer=null;selMode='';drag=null;compare=false;$('#hint').hidden=$('#mask').hidden=true;drawCompare();
 if(resetZoom)zoom=1;
 updateMeta();$('#region').classList.toggle('active',!!u.s.mask);
 $$('.thumb').forEach((b,j)=>b.classList.toggle('selected',j===index));
 $('.thumb.selected')?.scrollIntoView({block:'nearest'});
 setFilter(countOn(st())?'on':'all');
 $('#query').value='';
 holder.style.opacity='.36';$('#strip').style.opacity='.4';
 const edge=Math.max(1500,Math.min(2200,Math.round(Math.max(stage.clientWidth,stage.clientHeight)*1.6)));
 try{
  const buf=await prepare(u,index,edge);
  if(id!==loading||view!=='edit')return;
  buffer={...buf,edge};holder.style.opacity='1';$('#strip').style.opacity='1';mixStrip();requestPaint();openPendingStack(i)
 }catch(e){if(id===loading)failure(e)}
}
click('#prev',()=>go(stepIndex(-1)));click('#next',()=>go(stepIndex(1)));
let observer,thumbnailQueue=[],playing=false;
// Keep compressed previews only. Decoded images and their URLs belong to the
// visible cards, and the main editor's page cache is never used by this queue.
const miniCache=new Map(),miniVisible=new Map();
let miniBook,miniBytes=0,miniScroller,miniSizer,miniResize,miniAfter=0;
function pauseMinis(ms=80){miniAfter=Math.max(miniAfter,performance.now()+ms)}
function miniDelay(){
 if(modal.open)return 180;
 return Math.max(view==='edit'&&editStart!==null?100:0,miniAfter-performance.now())
}
function miniKey(u,i){
 const under=u.s.paper==='vellum'||spreadParts(u)?.some(c=>c.s.paper==='vellum');
 return JSON.stringify([i,u,under?originKey(backing(u,i)):null,publication.widows,pubNumber(u),hasFilters21(u,'running')||hasFilters21(u,'folio')?pubParts(u).map(p=>[p.master.top,p.idx]):null,pubRelevant(u)?[publication.templates,publication.numbers,publication.master,publication.toc,publication.folioLayout,publication.first,publication.start,publication.style,publication.skipBlank,publication.replace,publication.excludeLocked]:null],previewReplacer11)
}
function rememberMini(key,image,edge){
 const old=miniCache.get(key);
 if(old){miniBytes-=old.size;miniCache.delete(key)}
 const entry={image,edge,size:2*key.length+(typeof image==='string'?2*image.length:image.size)};
 miniBytes+=entry.size;miniCache.set(key,entry);
 while(miniCache.size>320||miniBytes>28*1024*1024){
  const k=miniCache.keys().next().value;miniBytes-=miniCache.get(k).size;miniCache.delete(k)
 }
 return entry
}
function showMini(job,entry){
 if(job.url)URL.revokeObjectURL(job.url);
 job.url=typeof entry.image==='string'?null:URL.createObjectURL(entry.image);
 job.el.decoding='async';job.el.alt='';job.el.src=job.url||entry.image;
 job.edge=entry.edge
}
function dropMini(job){
 job.controller?.abort();
 if(job.url)URL.revokeObjectURL(job.url);
 job.el.removeAttribute('src');miniVisible.delete(job.el)
}
function updateCurrentMini(idx){
 const el=$('#mini-'+idx);
 if(!el||idx!==index||view!=='edit'||!buffer)return;
 const job=miniVisible.get(el);
 el.parentNode.nextSibling.classList.toggle('edited',changed(current()));
 if(!job)return;
 job.controller?.abort();
 const key=miniKey(current(),idx),cached=miniCache.get(key);
 showMini(job,cached||rememberMini(key,(typeof SVGTextContentElement!=='undefined'&&visibleScene?jpegThumb(renderLiveScene(visibleScene,480)):jpegThumb(sheet)),320))
}
function miniSize(job){
 if(view==='edit')return 256;
 const w=job.el.clientWidth||wallSize,h=job.el.clientHeight||w;
 const dim=dimensions(job.u);
 const fit=Math.min(w/dim.w,h/dim.h)*Math.max(dim.w,dim.h);
 return clamp(Math.ceil(fit*clamp(window.devicePixelRatio||1,1.5,2)/64)*64,256,1664)
}
function miniLive(job){
 return job.ver===previewsVersion&&job.el.isConnected&&miniVisible.get(job.el)===job
}
function queueMini(job){
 job.want=miniSize(job);
 if(job.pending||job.edge>=job.want)return;
 const key=miniKey(job.u,job.i),cached=miniCache.get(key);
 if(cached&&cached.edge>job.edge){
  miniCache.delete(key);miniCache.set(key,cached);showMini(job,cached);
  if(job.edge>=job.want)return
 }
 // The active leaf is already being rendered by requestPaint.
 if(view==='edit'&&index===job.i){
  if(buffer&&!job.el.src)requestAnimationFrame(()=>{if(miniLive(job))updateCurrentMini(job.i)});
  return
 }
 job.pending=true;thumbnailQueue.push(job)
}
async function renderMini(job){
 const {el,u,i}=job,key=miniKey(u,i),previewOnly=!changed(u)&&!pubRelevant(u);
 const edge=Math.max(previewOnly?0:view==='edit'?480:640,job.want);
 const live=()=>miniLive(job)&&!(view==='edit'&&index===i)&&!job.controller?.signal.aborted;
 if(typeof AbortController==='function')job.controller=new AbortController();
 let buf,c;
 try{
  buf=await prepare(u,i,edge,true,{signal:job.controller?.signal,previewOnly});
  if(!live())return;
  // A slider or dialog may have become active while PDF.js was working.
  if(!previewOnly&&miniDelay()>0)return false;
  c=previewOnly?buf.input.canvas:material(buf,u,edge);
  const image=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.93));
  if(!live()||key!==miniKey(u,i))return;
  if(!image)throw Error('Не удалось создать миниатюру');
  showMini(job,rememberMini(key,image,edge))
 }catch(err){
  if(live()&&!['AbortError','RenderingCancelledException'].includes(err.name)){
   console.warn(err);el.alt='Ошибка просмотра'
  }
 }finally{
  // Only private raw renders may be released here, never PAGE_CACHE inputs.
  const free=a=>{if(a)a.width=a.height=1};
  if(c!==buf?.input.canvas)free(c);
  function release(b){
   if(!b)return;
   free(b.input.canvas);free(b.under?.canvas);b.cache?.forEach(free);
   release(b.edited);Object.values(b.sides||{}).forEach(release)
  }
  release(buf);
  job.controller=null
 }
}
function miniQueue(){
 if(playing||!thumbnailQueue.length)return;
 playing=true;
 (async()=>{
  while(thumbnailQueue.length){
   await nextFrame();
   const wait=miniDelay();
   if(wait>0){await new Promise(r=>setTimeout(r,wait));continue}
   if(thumbnailQueue.length>1&&miniScroller?.getBoundingClientRect){
    const box=miniScroller.getBoundingClientRect(),center=(box.top+box.bottom)/2;
    let best=0,dist=Infinity;
    thumbnailQueue.forEach((v,j)=>{const r=v.el.getBoundingClientRect();const d=Math.abs(center-(r.top+r.bottom)/2);if(d<dist){dist=d;best=j}});
    if(best)thumbnailQueue.unshift(thumbnailQueue.splice(best,1)[0]);
   }
   const job=thumbnailQueue.shift();
   if(!job||!miniLive(job))continue;
   if((view!=='edit'||index!==job.i)&&await renderMini(job)===false){
    thumbnailQueue.unshift(job);continue
   }
   job.pending=false;
   if(miniLive(job)&&job.edge&&job.edge<job.want&&!job.el.alt)queueMini(job)
  }
 })().finally(()=>{playing=false;if(thumbnailQueue.length)miniQueue()})
}
function observe(root){
 const ver=++previewsVersion;thumbnailQueue=[];observer?.disconnect();
 if(miniScroller)miniScroller.onscroll=null;
 for(const job of miniVisible.values())dropMini(job);
 if(miniBook!==docs){miniCache.clear();miniBytes=0;miniBook=docs}
 miniScroller=root;root.onscroll=()=>pauseMinis(70);
 clearTimeout(miniResize);miniSizer?.disconnect?.();
 const images=root.querySelectorAll('img');
 if(view!=='edit'&&images.length){
  miniSizer=new ResizeObserver(()=>{
   if(ver!==previewsVersion)return;
   clearTimeout(miniResize);
   miniResize=setTimeout(()=>{
    if(ver!==previewsVersion)return;
    miniVisible.forEach(queueMini);miniQueue()
   },120)
  });
  miniSizer.observe(images[0])
 }
 observer=new IntersectionObserver(entries=>{
  if(ver!==previewsVersion)return;
  for(const {target:el,isIntersecting} of entries){
   const prior=miniVisible.get(el);
   if(!isIntersecting){if(prior)dropMini(prior);continue}
   if(prior)continue;
   const j=+el.dataset.pos,isSave=view==='saved',i=isSave?saved[j].i:j,u=isSave?saved[j].u:units[j];
   const job={el,u,i,ver,edge:0};
   miniVisible.set(el,job);queueMini(job)
  }
  thumbnailQueue=thumbnailQueue.filter(miniLive);
  miniQueue()
 },{root,rootMargin:'82px 0px'});
 images.forEach(im=>observer.observe(im))
}
function renderList(){
 pickerFilm();
 $('#list').innerHTML=units.map((u,i)=>'<button class="thumb" '+(onlyPicked&&!hasPicked(u)?'hidden':'')+' title="'+escapeText(pubLabel(u))+' · '+leafLabel(i)+'" data-pos="'+i+'"><span class="thumbBox"><img alt="" data-pos="'+i+'" id="mini-'+i+'"></span><span class="thumbNum '+(changed(u)?'edited':'')+'">'+leafLabel(i)+'</span></button>').join('');
 $$('.thumb').forEach(b=>b.onclick=()=>go(+b.dataset.pos));bindChapters11();observe($('#list'))
}
function gallery(){
 const isSave=view==='saved';
 $('#gTop h1').textContent=isSave?'Варианты':'Все страницы';
 $('.controls').innerHTML=(!isSave?'<button class="panel" type="button" id="bookBg">Фон</button><button class="panel" id="bookInks" type="button">'+icon('inks',16)+'Цвета</button><select id="rollBook" aria-label="Режим рандома">'+opts([['book','Композиция'],['blocks','Сдвиг блоков']],rollMode)+'</select><button class="panel" id="shuffleBook" type="button">'+icon('shuffle',16)+'<span>Рандом · вся книга</span></button><button class="panel" id="restoreBookLayout" type="button" hidden>Вернуть</button>'+check('filterEdited','Только изменённые',modifiedOnly):'')+'<button id="smaller" class="icon panel">'+icon('minus')+'</button><button id="bigger" class="icon panel">'+icon('plus')+'</button>'+(isSave?'':'<button id="createPage18" class="panel">'+icon('plus',16)+'Создать</button><button id="append" class="panel">'+icon('open',16)+'Добавить PDF</button>');
 if(!isSave){click('#bookBg',()=>pageBackgroundDialog(true));click('#append',()=>openPicker(true));click('#createPage18',openInsert18);$('#filterEdited').onchange=e=>{modifiedOnly=e.target.checked;gallery()}}
 const wall=$('#wall'),setSize=delta=>{wallSize=clamp(wallSize+delta,200,780);wall.style.setProperty('--tile',wallSize+'px')};
 click('#smaller',()=>setSize(-72));click('#bigger',()=>setSize(72));setSize(0);
 wall.innerHTML=(isSave?saved:units).map((a,j)=>{
  let u=isSave?a.u:a,i=isSave?a.i:j;if(!isSave&&modifiedOnly&&!changed(u))return '';
  let {w,h}=dimensions(u);
  const desc=levelName(u);
  const label=isSave?'<span>Вариант '+num(j+1)+' · '+num(i+1)+'</span>':togglesFor(u,i);
  return '<div class="card panel '+(w<h?'portrait':'')+'"><button class="front" title="'+(isSave?'Открыть вариант':'Редактировать')+'" data-x="'+j+'"><img data-pos="'+j+'" alt=""></button><div class="cardFoot">'+label+(desc||!isSave?'<span class="amount"'+(desc?'':' hidden')+'>'+desc+'</span>':'')+'<b>'+Math.round(mm(w))+' × '+Math.round(mm(h))+' мм</b>'+(isSave?'<button title="Удалить вариант" class="icon" data-del="'+j+'">'+icon('trash',16)+'</button>':stackCard(j,u)+shuffleCardButton(j,u)+'<button title="Открыть в редакторе" class="icon" data-pencil="'+j+'">'+icon('edit',15)+'</button>')+'</div></div>'
 }).join('')||'<div class="empty"><h2>'+(isSave?'Здесь появятся варианты':'Изменённых страниц пока нет')+'</h2>'+(isSave?'Нажми «Сохранить вариант» в редакторе, чтобы сравнить несколько версий.':'')+'<button id="backTo" class="dark">В редактор</button></div>';
 if($('#backTo'))click('#backTo',()=>changeView('edit'));
 setupPicker();bindStackCards();if(!isSave)statusCards11();
 $$('[data-pencil]').forEach(b=>b.onclick=()=>{onlyPicked=false;picking=false;index=+b.dataset.pencil;changeView('edit')});
 $$('[data-x]').forEach(b=>b.onclick=e=>{
  let j=+b.dataset.x;
  if(!isSave&&(picking||e.shiftKey)){
   const n=startNumber(j);pickLeaf(n,e.shiftKey,n+(units[j].prev?1:0));return
  }
  onlyPicked=false;
  if(isSave){
   const entry=saved[j];let pos=units.findIndex(u=>originKey(u)===originKey(entry.u));
   if(pos>=0&&(typeof isUnitLocked==='function'&&isUnitLocked(units[pos])||units[pos].pins?.length))return notify('Сначала сними блокировку разворота или элементов');
   record();
   if(pos<0){pos=units.length;units.push(clone(entry.u));notify('Расположение листов изменилось. Вариант добавлен в конец книги')}
   else{const priorWork=units[pos].work11;units[pos]=clone(entry.u);if(priorWork)units[pos].work11={...clone(priorWork),mount:units[pos].work11?.mount};notify('Вариант открыт в редакторе. Отменить — ⌘Z')}
   index=pos
  }else index=j;
  changeView('edit')
 });
 $$('[data-del]').forEach(b=>b.onclick=()=>{record();saved.splice(+b.dataset.del,1);updateMeta();gallery()});
 observe(wall)
}
function refresh(){if(!units.length)return;
 pubRefreshIndex();
 if(onlyPicked&&!hasPicked(current())){const i=units.findIndex(hasPicked);if(i>=0)index=i;else onlyPicked=false}
 if(view!=='edit'){focusSide=null;buffer=null}
 updateMeta();if(view==='edit'){renderList();return go(index)}else gallery()}
function changeView(v){
 if(objectMode)activateObjects(false);
 ++loading;view=v;document.body.classList.remove('focus');
 $('main').hidden=view!=='edit';$('#gallery').hidden=view==='edit';
 $$('[data-view]').forEach(b=>b.classList.toggle('chosen',b.dataset.view===view));return refresh()
}
$$('[data-view]').forEach(b=>b.onclick=()=>changeView(b.dataset.view));
click('#variant',()=>{record();saved.push({u:clone(current()),i:index});updateMeta();notify('Вариант '+num(saved.length)+' сохранён')});


click('#paper',()=>{
 wholeForTool();
 const u=current(),s=st(),{w,h}=dimensions(u),W=mm(w),H=mm(h),n=u.spread?2:1;
 const sizes=[['source','Как в PDF'],['A3','A3 · 297 × 420'],['A4','A4 · 210 × 297'],['A5','A5 · 148 × 210'],['B5','B5 · 176 × 250'],['square','Квадрат · 210 × 210'],['own','Свой размер']];
 let numeric=(id,title,x)=>field(id,title,'<input type="number" required min="5" max="3000" step="any" id="'+id+'" value="'+x+'">');
 form('Формат и бумага',
  '<div id="paperPreview"><img id="paperSample" alt="Пример бумаги"></div>'+select('size','Формат одной полосы',sizes,s.size?'own':'source')+
  '<div class="row">'+numeric('w','Ширина, мм',+(W/n).toFixed(2))+numeric('h','Высота, мм',H)+'<button type="button" class="soft" id="rotate">'+icon('swap')+'</button></div><p id="totalSize"></p>'+
  select('fitMode','Масштабирование',[['contain','Вписать целиком'],['cover','Заполнить с обрезкой'],['stretch','Растянуть до края']],s.fit)+
  '<hr>'+select('stock','Материал',[['white','Белая бумага'],['cream','Кремовая бумага'],['color','Цветная бумага'],['vellum','Калька']],s.paper)+
  '<div class="row" id="colors">'+field('paperTone','Оттенок бумаги','<input type="color" id="paperTone" value="'+s.tone+'">')+check('tinted','Тонировать краску',!!s.ink)+field('inkTone','Краска','<input type="color" id="inkTone" value="'+(s.ink||'#d63230')+'">')+'</div>'+
  '<div class="form" id="vel">'+select('under','Нижний лист',[[-1,units.length>1?'Следующий, в конце — предыдущий':'Исходник этого листа'],...units.map((_,i)=>[i,'Лист '+(i+1)])],s.back)+
  '<div class="row"><label for="show">Просвечивание</label><output id="showN">'+s.show+'%</output></div><input type="range" min="0" max="100" id="show" value="'+s.show+'"><p>Под калькой виден исходник выбранного листа. Прозрачный слой можно выгрузить отдельно.</p></div>'+
  check('applyPaper','Применить ко всей книге'),'Применить',()=>{
   const a=+$('#w').value,b=+$('#h').value;
   if($('#applyPaper').checked&&typeof versionCheckpoint==='function')versionCheckpoint('Формат и бумага');
   record();
   units.forEach((v,i)=>{if(i!==index&&!$('#applyPaper').checked)return;
    if(typeof isUnitLocked==='function'&&isUnitLocked(v))return;
    if(v.s.paper!==$('#stock').value||$('#stock').value==='color'&&v.s.tone!==$('#paperTone').value)setPageColor(v,null,null);
    Object.assign(v.s,{size:$('#size').value==='source'?null:[a*(v.spread?2:1),b],paper:$('#stock').value,tone:$('#paperTone').value,ink:$('#tinted').checked?$('#inkTone').value:'',fit:$('#fitMode').value,show:+$('#show').value,back:+$('#under').value})
   });modal.close();refresh()
  });
 const paperSample=$('#paperSample'),paperForm=paperSample.closest('form');
 modal.classList.add('paperDialog');
 let stamp=0,framePaper,miniBase;
 async function samplePaper(){
  const id=++stamp;if(!paperSample.isConnected)return;
  const su={...u,s:{...u.s,paper:$('#stock').value,tone:$('#paperTone').value,ink:$('#tinted').checked?$('#inkTone').value:'',fit:$('#fitMode').value,show:+$('#show').value,back:+$('#under').value,size:$('#size').value==='source'?null:[Math.max(1,+$('#w').value)*n,Math.max(1,+$('#h').value)]}};
  if(su.s.paper!==u.s.paper||su.s.paper==='color'&&su.s.tone!==u.s.tone){
   su.prev=u.prev?.map(c=>({...c}));setPageColor(su,null,null)
  }
  miniBase??=cachedRaw(u,780);
  const input=await miniBase,under=su.s.paper==='vellum'?await cachedRaw(backing(su,index),700):null;
  if(id!==stamp||!paperSample.isConnected)return;
  const sample=material({input,under,cache:new Map()},su,730);
  paperSample.src=jpegThumb(sample,650,670)
 }
 function queuePaper(){cancelAnimationFrame(framePaper);framePaper=requestAnimationFrame(()=>samplePaper().catch(console.warn))}
 paperForm.addEventListener('input',queuePaper);paperForm.addEventListener('change',queuePaper);queuePaper();
 const sizeText=()=>$('#totalSize').textContent=(u.spread?'Весь разворот':'Лист')+' · '+(n*$('#w').value).toFixed(2).replace('.00','')+' × '+$('#h').value+' мм';
 const setMat=()=>{$('#vel').hidden=$('#stock').value!=='vellum';$('#paperTone').parentElement.hidden=$('#stock').value!=='color'};
 $('#stock').onchange=setMat;setMat();sizeText();
 $('#inkTone').oninput=()=>$('#tinted').checked=true;
 $('#show').oninput=e=>{rangeFill(e.target);$('#showN').textContent=e.target.value+'%'};rangeFill($('#show'));
 $('#size').onchange=e=>{const a=baseSize(u),sel={source:[+(mm(a.w)/n).toFixed(2),mm(a.h)],A3:[297,420],A4:[210,297],A5:[148,210],B5:[176,250],square:[210,210]}[e.target.value];
 if(sel){$('#w').value=sel[0];$('#h').value=sel[1]}sizeText()};
 $('#w').oninput=$('#h').oninput=()=>{$('#size').value='own';sizeText()};
 click('#rotate',()=>{[$('#w').value,$('#h').value]=[$('#h').value,$('#w').value];$('#size').value='own';sizeText();queuePaper()})
});
const makeUnit=(part,spread=false,s=fresh())=>({part,s,spread});
function download(blob,name){
 const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),120000)
}
function projectData(){
 const state={version:1,editableType:true,files:docs.map(d=>d.name),...userBookState()};
 const items={};
 packCustomFonts(state,items);
 const manifest=JSON.stringify(state);
 items['book.json']=fflate.strToU8(manifest);
 for(const [key,bytes] of Object.entries(assetData))if(manifest.includes('"'+key+'"'))items[key+'.image']=bytes;
 docs.forEach((d,i)=>items[i+'.pdf']=d.bytes);
 return fflate.zipSync(items,{level:0})
}
function saveProject(){
 if(objectMode&&inspectorState11.pending){protectEdit11();if(selection)renderProps()}
 if(units.length)verifyStatus11(current());
 download(new Blob([projectData()],{type:'application/octet-stream'}),'Sdvig.sdvig');dirty=false;
 notify('Проект собран. Чтобы продолжить, открой .sdvig через «Открыть PDF»')
}
click('#saveFile',saveProject);
click('#export',()=>{
 const edited=units.filter(changed).length;
 const ranges=[['current',current().spread?'Текущий разворот':'Текущий лист'],...(sideTarget()?[['side',focusSide?'Правая полоса':'Левая полоса']]:[]),...(pickedCount()?[['selected','Выбранные страницы · '+pickedFaces18()]]:[]),['all','Вся книга · '+pubIndex().faces.length],...(edited?[['edited','Только изменённые · '+edited]]:[]),...(saved.length?[['saved','Варианты · '+saved.length]]:[])];
 const initial=view==='saved'&&saved.length?'saved':view==='grid'?(modifiedOnly&&edited?'edited':pickedCount()?'selected':'all'):sideTarget()?'side':'current';
 form('Экспорт',
  '<button type="button" class="soft" id="indesignLink">'+icon('layers',17)+'В InDesign · IDML и папка Links</button>'+
  '<button type="button" class="soft" id="pressLink">'+icon('printer',17)+'Подготовка к печати · вылеты и проверка</button>'+
  select('kind','Файл',[['pdf','PDF · текст и изображения'],['split','PDF по полосам'],['png','PNG · несколько листов в ZIP'],['project','Проект .sdvig с исходниками']],'pdf')+
  '<div class="form" id="outPrefs">'+select('scope','Что сохранить',ranges,initial)+
  select('quality','Разрешение',[['96','96 dpi · на экран'],['150','150 dpi · просмотр'],['220','220 dpi · высокое'],['300','300 dpi · для печати']],'150')+
  '<div id="pdfOptions">'+check('outLossless','Сжать без потерь',true)+check('outProtect','Оставить исходные цвета фотографий',false)+
  '<p>Сохраняет пиксели фотографий без повторного JPEG. Размер файла может вырасти. Вторая галочка отключает обесцвечивание и прозрачность фото в пресете.</p></div>'+
  ([...units,...saved.map(a=>a.u)].some(u=>u.s.paper==='vellum')?check('clearPaper','Калька без подложки, с прозрачностью'):'')+
  '<p>В режиме «Вёрстка пресета» набор сохраняется текстом со встроенными шрифтами. Разрешение относится к изображениям. Для продолжения работы сохрани также проект .sdvig.</p></div><p id="projectText" hidden>Проект включает исходные PDF, настройки листов, интервалы, применённые шрифты и сохранённые варианты. Чтобы продолжить, выбери этот файл через «Открыть PDF».</p>','Скачать',async()=>{
   const kind=$('#kind').value;if(kind==='project'){modal.close();return saveProject()}
   const scope=$('#scope').value,dpi=+$('#quality').value,clear=!!$('#clearPaper')?.checked;
   const jobs=scope==='saved'?saved:scope==='side'?[{u:current(),i:index,side:focusSide}]:scope==='selected'?selectedJobs():units.map((u,i)=>({u,i})).filter(({u,i})=>scope==='all'||(scope==='current'?i===index:changed(u)));
   const safe=kind!=='png'&&!!$('#outLossless').checked;
   const protect=kind!=='png'&&!!$('#outProtect').checked;
   const protectUnit=u=>({...u,s:{...u.s,protectPhotos:true},prev:u.prev?.map(protectUnit),halves:u.halves?.map(protectUnit)});
   const output=protect?jobs.map(j=>({...j,u:protectUnit(j.u)})):jobs;
   showDialog('Собираю файл','<div class="form"><progress value="0" max="'+jobs.length+'"></progress><p id="amount"></p><button id="cancelExport" class="soft">Отмена</button></div>');
   const bar=$('progress');click('#cancelExport',()=>modal.close());
   try{
    const r=await exportArt(output,kind,dpi,clear,async(n,total)=>{
     if(!bar.isConnected||!modal.open)throw new Error('Отменено');
     bar.value=n;$('#amount').textContent=n===total?'Упаковка файла…':'Лист '+(n+1)+' из '+total;await nextFrame()
    },{lossless:safe});
    if(!bar.isConnected||!modal.open)return;
    download(r.blob,'Sdvig-'+(scope==='current'?num(index+1):scope)+'.'+r.ext);
    modal.close();notify('Файл собран · '+(r.blob.size/1048576).toFixed(1)+' МБ')
   }catch(e){if(bar.isConnected&&modal.open){modal.close();failure(e)}}
  });
 click('#indesignLink',()=>openIdml($('#scope').value));
 click('#pressLink',()=>pressDialog($('#scope').value));
 $('#outLossless').checked=true;
 $('#kind').onchange=e=>{$('#pdfOptions').hidden=e.target.value!=='pdf'&&e.target.value!=='split';$('#outPrefs').hidden=e.target.value==='project';$('#projectText').hidden=!$('#outPrefs').hidden}
});
let appendFiles=false,opening=false,guideSource=null;
function openPicker(add=false){
 if(opening)return;
 appendFiles=add;$('#files').value='';$('#files').click()
}
click('#open',()=>openPicker(false));click('#add',openInsert18);
function validatedState(s){
 const a=fresh();
 if(!s||typeof s!=='object')throw Error('Не удалось прочитать параметры');
 for(let key of ['a','b','mix','seed','power','show','back','style'])if(Number.isFinite(s[key]))a[key]=s[key];
 if(Number.isInteger(s.variant)&&s.variant>=0&&(s.variant<=0x7fffffff||nativeFaultRoll(s)&&faultSheetKey(s.variant)))a.variant=s.variant;
 if(a.variant&&s.typeRoll16?.key===a.variant&&Array.isArray(s.typeRoll16.points)){
  const points=[0,1].map(j=>Number.isFinite(s.typeRoll16.points[j])?clamp(s.typeRoll16.points[j],1,96):null);
  const f=s.typeRoll16.facing;
  let facing;
  if(f&&typeof f.mode==='string'&&[f.pt,f.lead,f.bodyPt,f.key,f.left,f.top,f.W,f.H].every(Number.isFinite)&&
   f.pt>0&&f.pt<=96&&f.left>=0&&f.top>=0&&f.left<f.W&&f.top<f.H)
   facing={pt:f.pt,mode:f.mode,lead:f.lead,bodyPt:f.bodyPt,key:f.key,left:f.left,top:f.top,W:f.W,H:f.H};
  a.typeRoll16={key:a.variant,points,facing}
 }
 for(let k in PARAMS)if(Number.isFinite(s.v?.[k])){a.v[k]=clamp(s.v[k],-100,100);a.on[k]=!!s.on?.[k]}
 for(let [key,allowed] of [['paper',['white','cream','color','vellum']],['fit',['contain','cover','stretch']],['method',['move','cut','fade','seam']],['read',['auto','on','off']],['placement',['auto','outside','center','two','below']]])if(allowed.includes(s[key]))a[key]=s[key];
 for(let key of ['tone','ink'])if(/^#[a-f0-9]{6}$/i.test(s[key]))a[key]=s[key];
 if(Array.isArray(s.size)&&s.size.length===2&&s.size.every(n=>Number.isFinite(n)&&n>0&&n<=6000))a.size=s.size;
 if(s.mask&&['x','y','w','h'].every(k=>Number.isFinite(s.mask[k])))a.mask=s.mask;
 if(Number.isFinite(s.bodyPt))a.bodyPt=clamp(s.bodyPt,8,30);if(Number.isFinite(s.lead))a.lead=clamp(s.lead,50,360);
 for(const k of ['applyHead','applyBody','keep','noDup','noPaperBands'])a[k]=!!s[k];
 if(typeof s.glue==='boolean')a.glue=s.glue;
 if(['form','move','book','blocks','fault','faultBlocks','faultExtra','faultExtraBlocks'].includes(s.shapeMode))a.shapeMode=s.shapeMode;
 if(Array.isArray(s.swaps))a.swaps=s.swaps.filter(validSwap).map(copySwap);
 if(typeof s.protectPhotos==='boolean')a.protectPhotos=s.protectPhotos;
 validateReading(a,s);
 readStack(a,s);
 a.flow=s.flow==='warp'?'warp':'preset';
 for(const k of ['inkHead','inkBody','inkArt'])if(/^#[0-9a-f]{6}$/i.test(s[k]))a[k]=s[k];
 if(Number.isFinite(s.headSpace))a.headSpace=clamp(s.headSpace,-15,120);
 for(const k of mapKeys){
  if(typeof mapDefaults[k]==='number'&&Number.isFinite(s[k]))a[k]=clamp(s[k],0,['mapX','mapY'].includes(k)?100:200);
  if(typeof mapDefaults[k]==='string'&&/^#[0-9a-f]{6}$/i.test(s[k]))a[k]=s[k]
 }
 if(Number.isInteger(s.folio)&&s.folio>0)a.folio=s.folio;
 loadType(a,s);a.syncSize=s.syncSize!==false;a.series=!!s.series;a.edition=Number.isInteger(s.edition)&&COLLECTION[s.edition]?s.edition:-1;
 if(!REFS[a.a]||!REFS[a.b])throw Error('Неизвестный референс');
 return a
}
async function openDocs(files,add=false,isDemo=false,plain=false){
 if(opening||!files.length)return;
 const project=files.some(f=>/\.sdvig$/i.test(f.name));
 if(project&&files.length>1)return notify('Открой один проект .sdvig отдельно');
 if(demo&&!dirty&&!isDemo)add=false;
 if(project)add=false;
 if(!project&&!plain&&!isDemo&&files.length===1&&guideSource&&await isPreviewGuide(files[0])){
  showDialog('Открыть примеры по слоям?', '<div class="form"><p>В этом превью развороты сохранены картинками. В «Сдвиге» есть их исходные тексты, фотографии и настройки. Можно заново собрать 31 пример, включая варианты со страниц 18–20. Из-за обновления пресетов вёрстка может отличаться.</p><button class="accent" id="rebuildGuide">Восстановить слои</button><button class="soft" id="flatGuide">Открыть PDF как есть</button></div>');
  click('#rebuildGuide',()=>{modal.close();openDocs([{data:guideSource,name:'Примеры по слоям.pdf',rebuild:true}],add,false,true)});
  click('#flatGuide',()=>{modal.close();openDocs(files,add,false,true)});
  return
 }
 if(!add&&dirty&&!isDemo){
  showDialog('Открыть другой проект?','<div class="form"><p>Есть несохранённые изменения. Можно скачать текущий проект перед заменой.</p><button class="accent" id="keep">Скачать и открыть новый</button><button class="soft" id="replace">Открыть без сохранения</button>'+(!project?'<button id="also">Добавить PDF в эту книгу</button>':'')+'</div>');
  click('#keep',()=>{saveProject();modal.close();loadFiles(files,false,isDemo,project)});
  click('#replace',()=>{modal.close();loadFiles(files,false,isDemo,project)});
  if($('#also'))click('#also',()=>{modal.close();loadFiles(files,true,false,false)});return
 }
 return loadFiles(files,add,isDemo,project)
}
async function loadFiles(files,add,isDemo,project){
 if(typeof versionBeforeLoad==='function')versionBeforeLoad(add);
 opening=true;let next=[],freshPages=[],state,newAssets=Object.create(null),newBytes=Object.create(null);
 showDialog('Открываю PDF','<div class="form"><progress></progress><p id="status">Загрузка страниц…</p></div>');$('#dismiss').hidden=true;
 try{
  if(project){
   const unz=fflate.unzipSync(new Uint8Array(await files[0].arrayBuffer()),{filter:f=>/^(book\.json|\d+\.pdf|img[a-z0-9]+\.image|icc[a-f0-9]+\.image|font[a-f0-9]+\.font)$/.test(f.name)&&f.originalSize<900000000});
   state=JSON.parse(fflate.strFromU8(unz['book.json']));
   for(const [name,bytes] of Object.entries(unz))if(name.endsWith('.image')){
    const key=name.split('.')[0];newBytes[key]=bytes;if(!key.startsWith('icc'))newAssets[key]=await assetFromBytes(bytes)
   }
   if(state.version!==1||!state.units.length)throw Error('Это не проект «Сдвига»');
   await restoreCustomFonts(state,unz);
   files=state.files.map((name,i)=>({name,data:unz[i+'.pdf']}))
  }
  for(let f of files){
   const bytes=f.data||new Uint8Array(await f.arrayBuffer());
   if(!bytes?.length)throw Error('Пустой файл');
   const pdf=await PDFEngine.open(bytes),d=(add?docs.length:0)+next.length;
   next.push({pdf,bytes,name:String(f.name)});
   for(let i=0;i<pdf.count;i++){
    if($('#status')&&!(i%8))$('#status').textContent=f.name+' · '+(i+1)+' / '+pdf.count;
    const {width:w,height:h}=await pdf.size(i);
    const s=fresh({},347+123*i);
    let unit=makeUnit({d,i,w,h},w/h>1.13,s);
    if(isDemo)unit.s=exampleStyle(i);else unit.s.keep=true;
    freshPages.push(unit)
   }
  }
  let restored;
  if(state){
   function unit(x,depth=0){
    if(depth>2)throw Error('Ошибка разворота');
    function part(a){
     if(!a||!Number.isInteger(a.d)||!Number.isInteger(a.i)||!next[a.d]||a.i<0||a.i>=next[a.d].pdf.count||!(Number.isFinite(a.w)&&Number.isFinite(a.h)&&a.w>0&&a.h>0))throw Error('Страница не найдена');
     return {d:a.d,i:a.i,w:a.w,h:a.h,...(typeof a.special==='string'&&/^pg[a-z0-9]+$/.test(a.special)?{special:a.special}:{}),cut:['L','R'].includes(a.cut)?a.cut:undefined}
    }
    const u=makeUnit(part(x.part),!!x.spread,validatedState(x.s));
    if(!state.editableType&&!x.story?.some(t=>typeof t==='string'))u.s.keep=true;
    if(Array.isArray(x.objects))u.objects=x.objects.map(o=>{
     if(!o||!['text','image'].includes(o.kind)||![o.x,o.y,o.w,o.h,o.alpha,o.angle,o.size,o.leading,o.gray,o.contrast,o.grain,o.panX,o.panY,o.crop,o.tracking].every(Number.isFinite)||Math.max(o.w,o.h)>10||o.w<=0||o.h<=0)throw Error('Ошибка элемента');
     if(typeof o.layerId16!=="string"||!/^manual@\d+-\d+$/.test(o.layerId16))delete o.layerId16;
     if(o.home15!==0&&o.home15!==1)delete o.home15;
     if(!Number.isFinite(o.weight14)||o.weight14<1||o.weight14>1000)delete o.weight14;
     if(o.asset&&!newAssets[o.asset])throw Error('Нет фото');
     if(!/^#[a-f0-9]{6}$/i.test(o.color))o.color='#19191a';
     if(!/^#[a-f0-9]{6}$/i.test(o.erase)&&!['auto','none'].includes(o.erase))o.erase='auto';
     o.text=String(o.text||'');if(o.gaps)o.gaps=window.gapValues(o.text,o.gaps);o.font=['sans','serif','mono',...families].includes(o.font)?o.font:'sans';
     return o
    });
    if(Array.isArray(x.textEdits))u.textEdits=x.textEdits.map(normalizedEditor).filter(Boolean);
    if(Array.isArray(x.comps))u.comps=x.comps.filter(o=>o&&Number.isInteger(o.id)&&o.id>=0&&REFS[o.id]&&Number.isFinite(o.amount)&&Array.isArray(o.rows)&&o.rows.every(k=>Number.isInteger(k)&&k>=0)).map(o=>({id:o.id,amount:clamp(o.amount,0,135),rows:o.rows}));
    if(x.titles&&typeof x.titles==='object')u.titles=Object.fromEntries(Object.entries(x.titles).filter(([i,v])=>/^\d+$/.test(i)&&typeof v==='string'&&v.trim()).map(([i,v])=>[i,v.slice(0,1024)]));
    if(Array.isArray(x.story))u.story=x.story.slice(0,2).map(t=>typeof t==='string'?t:null);
    u.local=!!x.local;u.picked=!!x.picked;
    if(u.local&&x.pagePreset13&&typeof x.pagePreset13==="object")u.pagePreset13=validatedState(x.pagePreset13);
    if(x.right){
     if(!Array.isArray(x.prev)||x.prev.length!==2)throw Error('Ожидаются две страницы');
     u.right=part(x.right);u.prev=x.prev.map(el=>unit(el,depth+1))
    }else if(x.halves?.length===2)u.halves=x.halves.map(el=>unit(el,depth+1))
    readPersonalDesign(u,x);readLineTools12(u,x);readLayerMoves16(u,x);
    if(typeof readLocks==='function')readLocks(u,x);
    if(x.timeline&&typeof readTimeline==='function')u.timeline=readTimeline(x.timeline);

    if(x.smart&&typeof readSmart==='function')u.smart=readSmart(x.smart);
    if(x.stock&&typeof readStock==='function')u.stock=readStock(x.stock);
    if(x.tree&&typeof readTree==='function')u.tree=readTree(x.tree);
    if(x.alt&&typeof readAlt==='function')u.alt=readAlt(x.alt);
    if(x.proType&&typeof readProType==='function')u.proType=readProType(x.proType);
    readPublicationLeaf(u,x);if(x.work11)u.work11=readWork11(x.work11);
    return u
   }
   const archived=[];
   for(const pair of Array.isArray(state.pairEntries)?state.pairEntries:[]){
    if(!Array.isArray(pair)||typeof pair[0]!=='string'||!pair[1]?.s)continue;
    const v=unit({...pair[1],part:state.units[0].part,spread:true});
    delete v.part;delete v.spread;delete v.picked;delete v.local;
    archived.push([pair[0],v])
   }
   restored={archived,units:state.units.map(u=>unit(u)),saved:state.saved.map(({i,u})=>({i:Number.isInteger(i)?i:0,u:unit(u)}))}
  }
  if(!project&&files[0]?.rebuild&&files[0].data===guideSource)freshPages=restoreGuideUnits(freshPages);
  if(add){record();index=units.length;docs.push(...next);units.push(...freshPages)}
  else{
   const old=docs;docs=next;assets=newAssets;assetData=newBytes;units=restored?.units||freshPages;saved=restored?.saved||[];pressProfile=pressSettings(state?.pressProfile);index=clamp(state?.index|0,0,units.length-1);historyBack=[];historyNext=[];dirty=false;
   PAGE_CACHE.clear();old.forEach(x=>x.pdf.close().catch(()=>{}))
  }
  demo=isDemo;modal.close();hButtons();modifiedOnly=false;onlyPicked=false;focusSide=null;lastPick=0;
  if(!add){
   pairStorage=new Map(restored?.archived||[]);seriesCurve=readSeriesCurve(state?.seriesCurve);
   publication=readPublication(state?.publication);
   if(typeof jacketSettings==='function')jacketProfile=jacketSettings(state?.jacketProfile)
  }
  picking=!isDemo&&!project&&units.length>1;
  if(picking)wallSize=units.filter(u=>u.spread).length>units.length/2?315:224;
  changeView(picking?'grid':'edit');if(typeof versionLoaded==='function')versionLoaded(add,isDemo)
 }catch(e){
  console.error(e);next.forEach(d=>d.pdf.close().catch(()=>{}));showDialog('Файл не открылся','<p>'+escapeText(project?'Проверь, что это проект .sdvig, созданный в этом редакторе.':(e.name==='PasswordException'||String(e).toLowerCase().includes('парол')?'Для защищённого PDF нужна копия без пароля.':'Выбери PDF без пароля. '+String(e.message).slice(0,150)))+'</p>')
 }finally{opening=false}
}
$('#files').onchange=e=>openDocs([...e.target.files],appendFiles);
document.addEventListener('dragover',e=>{e.preventDefault();if(!modal.open)$('#drop').hidden=false});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('#drop').hidden=true});
document.addEventListener('drop',e=>{e.preventDefault();$('#drop').hidden=true;if(!modal.open)openDocs([...e.dataTransfer.files],!demo)});
document.addEventListener('keydown',e=>{
 if(!modal.open&&units.length&&view==='edit'&&objectMode&&selection?.kind==='text'&&(e.metaKey||e.ctrlKey)&&!e.altKey&&
  (e.code==='KeyG'||/^[gп]$/i.test(e.key))&&(e.shiftKey||selection.freeLine||selection.lineSet||selection.rows12&&!selection.joined12)){
  e.preventDefault();if(!e.repeat)(e.shiftKey?splitSelection12:joinSelection12)();return
 }
 if(modal.open||!units.length)return;
 const mac=e.metaKey||e.ctrlKey;
 // A checkbox has no text-editing history. Keep project undo, redo and
 // save available after a click or a keyboard toggle, even in a popover.
 const boxKey=mac&&e.target.matches('input[type=checkbox]')&&['KeyZ','KeyS'].includes(e.code);
 if(!boxKey&&e.target.matches('input:not([type=range]),textarea,select'))return;
 if(layerShortcut16(e))return;
 if(mac&&e.code==='KeyA'&&objectMode&&selection?.kind==='text'&&!isUnitLocked(current())){
  e.preventDefault();selectMove15(current().spread?'both':'left',selection);return
 }
 if(mac&&e.code==='KeyZ'){e.preventDefault();$(e.shiftKey?'#redo':'#undo').click();return}
 if(mac&&e.code==='KeyS'){e.preventDefault();saveProject();return}
 if(mac||e.altKey||view!=='edit')return;
 if(e.key==='?'){e.preventDefault();guide11();return}
 if(e.code==='KeyE'){activateObjects(!objectMode);return}
 if(objectMode&&e.target.tagName!=='INPUT'&&objectKey(e)){e.preventDefault();return}
 if(e.key==='Escape'){if(objectMode){activateObjects(false);return}document.body.classList.remove('focus');$('#cancelArea')?.click();if(compare)$('#compare').click();return}
 if(e.code==='KeyC')$('#compare').click();
 if(e.code==='KeyF')$('#expand').click();
 if(!objectMode&&e.code==='KeyR'&&!e.repeat)$(e.shiftKey?'#shuffleLayout':'#random').click();
 if(e.target.tagName==='INPUT')return;
 if(e.key==='ArrowRight')$('#next').click();
 if(e.key==='ArrowLeft')$('#prev').click()
});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
async function init(){
 await Promise.all(typeFiles.map(f=>document.fonts.load(f.weight+' 16px '+f.alias,'Аа')));
 const b64=$('#example').textContent.trim(),data=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
 guideSource=data;$('#example').remove();await openDocs([{data,name:'Montage.pdf'}],false,true)
}
init().catch(failure);


// A set of clickable checkpoints calculated from the active PDF, including
// any overrides on the opposite leaf. Never mutate the project on hover.
click('#stages',()=>{
 if(!buffer)return;
 const s=st(),active=sideTarget()||current(),f=focusInput();
 const noStyle=!(s.a&&s.mix<100||s.b&&s.mix>0||countOn(s)||readingOn(s));
 if(noStyle){notify('Сначала выбери референс или включи эффект');return}
 const steps=[0,10,20,35,50,75,100,125,150,200];
 if(!steps.includes(s.power))steps.push(s.power);
 steps.sort((a,b)=>a-b);
 const frac=stageAmount({...s,power:100});
 const label=s.a&&s.b&&s.mix>0&&s.mix<100?REFS[s.a][0]+' × '+REFS[s.b][0]:REFS[(s.mix===100?s.b:s.mix===0?s.a:s.a||s.b)||0][0];
 const title=countOn(s)&&label==='Оригинал'?'Свои настройки':label;
 const pct=n=>String(n).replace('.',',')+'%';
 const tile=(n,name='')=>{
  const here=n===s.power;
  const caption=name||(here?'сейчас':n===0?'начало':'');
  return '<button type="button" data-stage="'+n+'" class="mi'+(here?' active':'')+'"'+(here?' aria-current="true"':'')+'><div class="samp"><img alt=""></div><span class="caption"><strong>'+pct(n)+'</strong>'+caption+(name&&here?icon('tick',14):'')+'</span></button>'
 };
 // Named stops use the effective contribution of Разлом. Buttons always
 // show and apply the actual slider value, also with a mixed reference.
 const share=s.flow==='warp'?0:faultShare(layoutSettings(s));
 const stops=new Map();
 let featured='',desc;
 if(share>=.5){
  ['Сдвиг','Ступени','Просвет','Негатив','Осколки','Разлом'].forEach((name,i)=>{
   const n=Math.round((800+40*i)/share)/10;
   stops.set(n,name)
  });
  desc=share===1?'Шесть композиций от 80 до 100%.':'Доля «Разлома» в микшере '+pct(Math.round(share*1000)/10)+'. Под превью указана смелость с учётом этой доли.';
  if(s.variant)desc+=' Для исходной композиции нажми «Вернуть» рядом с кнопкой «Рандом».';
  else if(s.read==='on')desc+=' Выбран простой набор. Чтобы сохранить композицию, открой «Текст и цвет» и выбери «Врезка».';
  featured='<section class="faultStops" aria-label="Финальные этапы Разлома">'+Array.from(stops,([n,name])=>tile(n,name)).join('')+'</section><h3 class="otherStages">Другие значения</h3>'
 }else desc=mainPath(s)?paths[mainPath(s)-39][1]:frac<1?'Доля «'+title+'» в микшере '+Math.round(frac*100)+'%. При смелости 100% получится '+Math.round(frac*100)+'% перестройки.':'При 100% макет собран. Дальше усиливаются искажения.';
 const more=steps.filter(n=>!stops.has(n)).map(n=>tile(n)).join('');
 showDialog('Этапы · '+escapeText(title),'<p class="stageHelp">'+desc+' Нажми на вариант, чтобы применить.</p><div class="choices stageGrid">'+featured+more+'</div>',true);
 const down=orig=>{
  if(!orig)return null;
  const pic=orig.canvas,scale=Math.min(1,610/Math.max(pic.width,pic.height)),small=canvas(pic.width*scale,pic.height*scale);
  small.getContext('2d').drawImage(pic,0,0,small.width,small.height);
  return {...orig,canvas:small}
 };
 const mini={input:down(f.input),under:down(f.under),cache:new Map()};
 const {w,h}=dimensions(active);modal.classList.add('stagesDialog');
 modal.querySelector('.stageGrid').style.setProperty('--ratio',clamp(w/h,.55,2.4));
 const cards=$$('[data-stage]');
 for(const b of cards)b.onclick=()=>{
  const n=Number(b.dataset.stage);
  if(n!==s.power){record();s.power=n}
  modal.close();renderControls();requestPaint()
 };
 visibleChoices(cards,card=>{
  const model={...active,s:{...s,power:Number(card.dataset.stage)}};
  return jpegThumb(material(mini,model,610),560,520)
 })
});
