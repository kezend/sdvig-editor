// Single local draft, one undo entry. While dragging, only update the graph.
// The preview queue composes the active page and two neighbours on demand.
function openTimeline(){
 if(!units.length)return;
 const prior=current().timeline,initial=timelineExample(units.length);
 let cfg=readTimeline(prior)||initial;
 if(!prior&&current().s.stack?.length)takeCurrent();
 if(!prior&&typeof pickedCount==='function'&&pickedCount()>0)cfg.selected=true;
 cfg.from=clamp(cfg.from,1,units.length);cfg.to=clamp(cfg.to,cfg.from,units.length);
 let curve=cfg.inherit?'grain':'weight0',point=0,cursor=0,steps=[],busy=false,hold=null,jobId=0,timer,assetJob=0;
 let fresh=true,previewing=false,pending=null;
 const pendingAssets=new Set(),palette=['#6046ee','#ed593e','#188069','#bf4490','#5d6f9b','#946023'];
 const get=id=>$('#tl'+id),numInput=(id,label,v,min,max,step=1)=>field('tl'+id,label,'<input type="number" id="tl'+id+'" value="'+v+'" min="'+min+'" max="'+max+'" step="'+step+'">');
 const btn=(id,label,klass='soft')=>'<button type="button" class="'+klass+'" id="tl'+id+'">'+label+'</button>';
 const a=cfg.anchor;
 function takeCurrent(){
  const rows=presetRows(current().s).filter(r=>!r.muted&&COLLECTION[r.edition]);
  if(!rows.length)return false;
  cfg.layers=rows.map(r=>({edition:r.edition,power:timelinePair(r.power),weight:timelinePair(r.weight),graphics:r.graphics!==false}));
  cfg.inherit=false;return true
 }
 showDialog('Шкала главы',
  '<section id="tlRoot">'+
   '<div id="tlLeft"><div id="tlRange" class="tlPair">'+numInput('From','С листа №',cfg.from,1,units.length)+numInput('To','По лист №',cfg.to,1,units.length)+'</div>'+
   '<p>Разворот — один шаг. Нумерация по миниатюрам.</p>'+
   (typeof pickedCount==='function'&&pickedCount()?check('tlSelected','Только полностью выбранные',cfg.selected):'')+
   '<div class="row tlSub"><h3>Вёрстка</h3>'+btn('Source','Как на листе','link')+btn('Demo','90 / 10','link')+'</div>'+
   check('tlInherit','Сохранить вёрстку каждого листа',cfg.inherit)+
   '<div id="tlLayers"></div>'+btn('Add',icon('plus',15)+'Добавить пресет')+
   '<p id="tlWeightHint">Доли нормируются до 100%. Под графиком видна итоговая смесь.</p>'+
   '<div class="row tlSub">'+check('tlGrain','Добавить зерно',!!cfg.grain)+'<span id="tlGrainLane"></span></div>'+
   '<div class="row tlSub"><h3>Подвижный элемент</h3></div>'+
   '<select id="tlAnchor" aria-label="Подвижный элемент">'+opts([['none','Без элемента'],['photo','Фотография'],['quote','Цитата']],a.kind)+'</select>'+
   '<section id="tlAnchorArea">'+
    '<div id="tlPhoto"><div id="tlPhotoPreview"></div><div class="tlPair">'+btn('Upload','Загрузить')+btn('Pick','Из PDF')+'</div>'+
     '<input type="file" hidden id="tlFile" accept="image/png,image/jpeg,image/webp"><div id="tlPictures" hidden></div><p id="tlPhotoInfo"></p></div>'+
    '<div id="tlQuote"><textarea id="tlText" rows="3" maxlength="480" placeholder="Текст цитаты" aria-label="Текст цитаты">'+escapeText(a.text)+'</textarea>'+
     '<div class="tlPair">'+numInput('Size','Кегль, пт',a.size,4,200)+field('tlColor','Цвет','<input type="color" id="tlColor" value="'+a.color+'">')+'</div></div>'+
    numInput('Width','Ширина, мм',a.width,5,900,.1)+
    '<div id="tlMotion" class="tlPair"></div>'+check('tlWrap','Обтекание текстом',a.wrap)+
    '<p>Положение задаётся в процентах свободного места. Размер уменьшается только для рамок крупнее листа.</p></section></div>'+
   '<div id="tlRight">'+
    '<div id="tlControls"><div class="row tlHeading"><h3 id="tlTitle"></h3><select id="tlMode" aria-label="Переходы всех кривых">'+opts([['line','Линейно'],['ease','Плавно'],['step','Ступенями']],cfg.mode)+'</select></div>'+
    '<div id="tlGraph"><div id="tlPlot" aria-label="Добавляй точки щелчком и перемещай их"></div></div>'+
    '<div class="tlPoint">'+numInput('Position','Точка на листе №',1,1,units.length)+numInput('Value','Значение, %',0,0,200,.1)+btn('Delete','Убрать точку')+
     '<select id="tlShape" aria-label="Изменить форму кривой">'+opts([['','Форма линии'],['up','Рост'],['down','Спад'],['peak','Пик'],['dip','Провал'],['fixed','Постоянно'],['reverse','Развернуть']],'')+'</select></div>'+
    '<p>Щёлкни по графику, чтобы добавить точку. Перетащи её или введи точные значения.</p></div>'+
    '<div class="row" id="tlCaption"><h3>Предпросмотр</h3><span id="tlReadout"></span></div>'+
    '<div id="tlSamples"></div><div class="tlSeek">'+btn('Back',icon('left',16),'icon')+'<input type="range" id="tlCursor" min="0" max="1" value="0" aria-label="Лист для просмотра">'+btn('Forward',icon('right',16),'icon')+'</div>'+
    '<div id="tlFoot"><div id="tlInfo" role="status"></div>'+btn('Cancel','Отмена')+btn('Apply','Применить','accent')+'</div>'+
   '</div></section>',true);
 modal.classList.add('timelineDialog');
 const root=get('Root'),plot=get('Plot'),info=get('Info');
 if(!get('Selected'))cfg.selected=false;
 else get('Selected').checked=cfg.selected;
 get('Inherit').checked=cfg.inherit;get('Grain').checked=!!cfg.grain;get('Wrap').checked=a.wrap;
 get('Back').title='Предыдущий лист';get('Forward').title='Следующий лист';
 const live=()=>root.isConnected&&modal.open;
 const bind=(key,fn)=>get(key).onclick=fn;
 const paletteAt=i=>palette[i%palette.length];
 function lane(id){
  if(id==='x'||id==='y')return {key:id,points:a[id],cap:100,name:id==='x'?'По горизонтали':'По вертикали',color:id==='x'?'#188069':'#b47512'};
  if(id==='grain')return {key:id,points:cfg.grain,cap:100,name:'Зерно',color:'#5f6384'};
  const j=parseInt(id.replace(/\D/g,'')),k=id.startsWith('power')?'power':'weight',layer=cfg.layers[j];
  return layer&&{key:id,j,points:layer[k],cap:k==='power'?200:100,name:COLLECTION[layer.edition][0]+' · '+(k==='power'?'смелость':'доля'),color:paletteAt(j)}
 }
 function lanes(){
  const keys=cfg.inherit?[]:cfg.layers.flatMap((r,j)=>[...(cfg.layers.length>1?['weight'+j]:[]),'power'+j]);
  if(cfg.grain)keys.push('grain');
  if(a.kind!=='none')keys.push('x','y');
  return keys
 }
 const button=(key,name)=>'<button type="button" data-tl-curve="'+key+'" style="--tc:'+lane(key).color+'">'+name+'</button>';
 function rerender(next=curve){
  const available=lanes();
  curve=available.includes(next)?next:available[0];point=0;
  get('Layers').hidden=get('Add').hidden=get('WeightHint').hidden=cfg.inherit;
  get('Layers').innerHTML=cfg.layers.map((r,j)=>{
   const other=new Set(cfg.layers.map(v=>v.edition));other.delete(r.edition);
   const choices=catalogEditions.filter(i=>!other.has(i)).map(i=>[i,COLLECTION[i][0]]);
   const saved=catalogEditions.includes(r.edition)?'':'<option disabled selected>Текущий макет из проекта</option>';
   return '<div class="tlRow"><div class="row"><i style="background:'+paletteAt(j)+'"></i><select aria-label="Пресет '+(j+1)+'" data-tl-choose="'+j+'">'+saved+opts(choices,r.edition)+'</select>'+
     (cfg.layers.length>1?'<button class="icon sm" title="Удалить из смеси" data-tl-drop="'+j+'">'+icon('close',15)+'</button>':'')+'</div><div class="tlPair">'+
    (cfg.layers.length>1?button('weight'+j,'Доля'):'')+button('power'+j,'Смелость')+'</div></div>'
  }).join('');
  get('Add').disabled=availableEdition()===undefined;
  get('GrainLane').innerHTML=cfg.grain?button('grain','Кривая'):'';
  get('AnchorArea').hidden=a.kind==='none';get('Quote').hidden=a.kind!=='quote';get('Photo').hidden=a.kind!=='photo';
  get('Motion').innerHTML=button('x','По X')+button('y','По Y');
  for(const el of root.querySelectorAll('[data-tl-curve]'))el.onclick=()=>{
   curve=el.dataset.tlCurve;point=0;draw();get('Controls').scrollIntoView?.({block:'nearest'})
  };
  for(const el of root.querySelectorAll('[data-tl-choose]'))el.onchange=()=>{
   const j=+el.dataset.tlChoose;cfg.layers[j].edition=+el.value;rerender('power'+j)
  };
  for(const el of root.querySelectorAll('[data-tl-drop]'))el.onclick=()=>{
   cfg.layers.splice(+el.dataset.tlDrop,1);rerender('power0')
  };
  update()
 }
 function coord(t){
  if(!steps.length)return cfg.from;
  return steps[Math.round(clamp(t)*(steps.length-1))].i+1
 }
 function fraction(pos){
  if(steps.length<2)return 0;
  let best=0;
  for(let k=1;k<steps.length;k++)if(Math.abs(steps[k].i+1-pos)<Math.abs(steps[best].i+1-pos))best=k;
  return best/(steps.length-1)
 }
 function draw(){
  const selected=curve&&lane(curve);
  get('Controls').hidden=!selected;
  if(!selected)return;
  const {points,cap,color,name}=selected;
  for(const el of root.querySelectorAll('[data-tl-curve]')){
   el.classList.toggle('tlChosen',el.dataset.tlCurve===curve);el.setAttribute('aria-pressed',String(el.dataset.tlCurve===curve))
  }
  get('Title').textContent=name;
  root.style.setProperty('--tl-color',color);
  point=clamp(point,0,points.length-1);
  const [tx,ty]=points[point],endpoint=point===0||point===points.length-1;
  get('Delete').disabled=endpoint;
  const at=get('Position'),dv=get('Value');
  at.value=coord(tx);at.disabled=endpoint||steps.length<3;at.setAttribute('min',coord(0));at.setAttribute('max',coord(1));
  dv.setAttribute('max',cap);dv.value=+ty.toFixed(1);
  const xy=(x,y)=>1000*x+','+200*(1-y/cap);
  const path=q=>{
   let str='M'+xy(...q[0]);
   for(let i=1;i<q.length;i++){
    const [x0,y0]=q[i-1],[x1,y1]=q[i],delta=(x1-x0)/3;
    if(cfg.mode==='step')str+='L'+xy(x1,y0);
    if(cfg.mode==='ease')str+='C'+xy(x0+delta,y0)+' '+xy(x1-delta,y1)+' '+xy(x1,y1);
    else str+='L'+xy(x1,y1)
   }
   return str
  };
  const hue=(p,w,o)=>'<path fill="none" d="'+path(p.points)+'" stroke="'+p.color+'" stroke-width="'+w+'" vector-effect="non-scaling-stroke" opacity="'+o+'"/>';
  const group=id=>id==='x'||id==='y'?'motion':id.replace(/\d+/g,'');
  const peers=lanes().filter(id=>id!==curve&&group(id)===group(curve)).map(k=>hue(lane(k),1.8,.43)).join('');
  const picked=steps[cursor]?.t||0;
  const knots=points.map(([x,y],i)=>'<i data-tl-knot="'+i+'" class="'+(i===point?'selected':'')+'" style="left:'+x*100+'%;top:'+(100-100*y/cap)+'%" title="'+coord(x)+' · '+(+y.toFixed(1))+'%"></i>').join('');
  const grid=[0,.25,.5,.75,1].map(v=>'<div class="tlTick" style="top:'+v*100+'%"><b>'+Math.round(cap*(1-v))+'</b></div>').join('');
  const labels=[...new Set([coord(0),...(steps.length>3?[coord(.5)]:[]),coord(1)])].map(v=>'<b class="tlTickX" style="left:'+100*fraction(v)+'%">'+v+'</b>').join('');
  plot.innerHTML=grid+labels+'<svg viewBox="0 0 1000 200" aria-hidden="true" preserveAspectRatio="none"><path d="'+path(points)+'L1000,200L0,200Z" fill="'+color+'" opacity=".065"/>'+peers+hue(selected,2.4,1)+'</svg><div class="tlNeedle" style="left:'+picked*100+'%"></div>'+knots
 }
 function activePoint(tx,y){
  const {points,cap}=lane(curve);
  const p=points[point];
  if(point&&point<points.length-1){
   const left=points[point-1][0],right=points[point+1][0];
   if(tx>left+1e-7&&tx<right-1e-7)p[0]=tx
  }
  p[1]=+clamp(y,0,cap).toFixed(1);
  cursor=Math.round(p[0]*Math.max(0,steps.length-1));update()
 }
 function mouse(e){
  const r=plot.getBoundingClientRect(),v=clamp((e.clientX-r.left)/r.width),n=steps.length-1;
  const x=n>0?Math.round(n*v)/n:v;
  const y=Math.round(lane(curve).cap*clamp(1-(e.clientY-r.top)/r.height));
  return [x,y]
 }
 plot.onpointerdown=e=>{
  if(!curve||!steps.length||e.button>0)return;
  e.preventDefault();
  const [x,y]=mouse(e),p=lane(curve).points,k=e.target.dataset?.tlKnot;
  point=k!=null?+k:p.findIndex(a=>Math.abs(a[0]-x)<1e-5);
  if(point<0){
   if(p.length>=256)return;
   point=p.findIndex(a=>a[0]>x);p.splice(point,0,[x,y])
  }
  hold=e.pointerId;plot.setPointerCapture?.(hold);
  if(k!=null){cursor=Math.round(p[point][0]*(steps.length-1));update()}
  else activePoint(x,y)
 };
 plot.onpointermove=e=>{if(hold!=null&&hold===e.pointerId)activePoint(...mouse(e))};
 plot.onpointercancel=plot.onlostpointercapture=plot.onpointerup=()=>{hold=null};
 get('Value').onchange=e=>activePoint(lane(curve).points[point][0],+e.target.value);
 get('Position').onchange=e=>activePoint(fraction(+e.target.value),lane(curve).points[point][1]);
 bind('Delete',()=>{const q=lane(curve).points;if(point>0&&point<q.length-1){q.splice(point,1);point--;update()}});
 get('Shape').onchange=e=>{
  const {points}=lane(curve),v=e.target.value;
  const shapes={up:timelinePair(0,100),down:timelinePair(100,0),peak:[[0,0],[.5,100],[1,0]],dip:[[0,100],[.5,0],[1,100]],fixed:timelinePair(points[point][1]),reverse:points.slice().reverse().map(([x,y])=>[1-x,y])};
  if(shapes[v])points.splice(0,points.length,...shapes[v]);
  e.target.value='';point=0;update()
 };
 function availableEdition(){
  const used=new Set(cfg.layers.map(l=>l.edition));
  return catalogEditions.find(id=>!used.has(id))
 }
 bind('Add',()=>{
  const edition=availableEdition();
  if(edition===undefined)return;
  if(cfg.layers.length===1)cfg.layers[0].weight=timelinePair(90,10);
  cfg.layers.push({edition,power:timelinePair(100),weight:cfg.layers.length===1?timelinePair(10,90):timelinePair(25),graphics:true});
  rerender('weight'+(cfg.layers.length-1))
 });
 bind('Demo',()=>{cfg.layers=timelineExample(units.length).layers;cfg.inherit=get('Inherit').checked=false;rerender('weight0')});
 bind('Source',()=>{
  if(!takeCurrent()){notify('Сначала выбери пресет в редакторе');return}
  get('Inherit').checked=false;rerender('power0')
 });
 get('Mode').onchange=e=>{cfg.mode=e.target.value;update()};
 get('Grain').onchange=e=>{cfg.grain=e.target.checked?timelinePair(0,65):null;rerender('grain')};
 get('Inherit').onchange=e=>{cfg.inherit=e.target.checked;rerender()};
 get('Anchor').onchange=e=>{
  a.kind=e.target.value;rerender(a.kind==='none'?null:'x');
  if(a.kind!=='none')get('AnchorArea').scrollIntoView?.({block:'nearest'})
 };
 for(const k of ['From','To'])get(k).onchange=e=>{
  const v=clamp(Math.round(+e.target.value),1,units.length);
  if(k==='From'){cfg.from=v;cfg.to=Math.max(cfg.to,v)}
  else{cfg.to=v;cfg.from=Math.min(cfg.from,v)}
  get('From').value=cfg.from;get('To').value=cfg.to;cursor=0;update()
 };
 if(get('Selected'))get('Selected').onchange=e=>{cfg.selected=e.target.checked;cursor=0;update()};
 get('Text').oninput=e=>{a.text=e.target.value;update()};
 get('Color').oninput=e=>{a.color=e.target.value;update()};
 get('Wrap').onchange=e=>{a.wrap=e.target.checked;update()};
 for(const k of ['Width','Size'])get(k).onchange=e=>{
  const el=e.target;el.value=clamp(+el.value,+el.min,+el.max);a[k.toLowerCase()]=+el.value;update()
 };
 function photoPreview(){
  const im=assets[a.asset];
  get('PhotoPreview').innerHTML=im?'<img alt="Подвижная фотография">':'';
  if(im)get('PhotoPreview').querySelector('img').src=jpegThumb(im,480,270);
  get('PhotoInfo').textContent=im?'Один исходник на всю главу.':'Загрузи фото или выбери его с листа в центре просмотра.'
 }
 function addImage(bytes,im,source=''){
  const key='img'+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36);
  assets[key]=im;assetData[key]=bytes;pendingAssets.add(key);
  a.asset=key;a.source=source;
  get('Pictures').replaceChildren();get('Pictures').hidden=true;
  photoPreview()
 }
 function waiting(on){
  busy=on;get('Pick').disabled=get('Upload').disabled=busy;
  if(on)get('PhotoInfo').textContent='Загружаю фото…';
  update()
 }
 bind('Upload',()=>{get('File').value='';get('File').click()});
 get('File').onchange=async e=>{
  const file=e.target.files?.[0];if(!file)return;
  const id=++assetJob;waiting(true);
  try{
   const bytes=new Uint8Array(await file.arrayBuffer()),im=await assetFromBytes(bytes);
   if(live()&&assetJob===id)addImage(bytes,im)
  }catch{if(live())get('PhotoInfo').textContent='Не удалось прочитать фотографию. Попробуй PNG или JPG.'}
  finally{if(live()&&assetJob===id)waiting(false)}
 };
 bind('Pick',async()=>{
  const pos=steps[cursor];if(!pos)return;
  const {u,i}=pos,id=++assetJob;
  const pics=get('Pictures');pics.hidden=false;pics.replaceChildren();waiting(true);
  try{
   const b=await prepare(u,i,1060,true,{lossless:true});
   if(!live()||id!==assetJob)return;
   const parts=u.prev||[u];
   const images=parts.flatMap((leaf,j)=>{
    const input=u.prev?leafBuffer(b,u,j).input:b.input;
    return (input.images||[]).flatMap((img,n)=>{
     const key=partKey(leaf.part)+'@photo.'+(img.sourceIndex??img.from??n);
     if(!img.bitmap||timelinePhotoProtected(u,key))return [];
     return [{bitmap:img.bitmap,uid:key}]
    })
   });
   get('PhotoInfo').textContent=images.length?'Лист '+(i+1)+' · выбери фото.':'На этом листе нет доступных отдельных фото. Перелистни и попробуй ещё раз.';
   for(const [n,img] of images.entries()){
    const el=document.createElement('button'),im=img.bitmap;
    el.type='button';el.innerHTML='<img alt="Фото '+(n+1)+'">';
    el.querySelector('img').src=jpegThumb(im,125,83);
    el.onclick=async()=>{
     if(busy)return;
     waiting(true);
     try{
      let surface=im;
      if(!surface.toBlob&&!surface.toBuffer){
       surface=canvas(im.naturalWidth||im.width,im.naturalHeight||im.height);
       surface.getContext('2d').drawImage(im,0,0)
      }
      const bytes=surface.toBlob?new Uint8Array(await (await new Promise((ok,fail)=>surface.toBlob(v=>v?ok(v):fail(),'image/png'))).arrayBuffer()):new Uint8Array(surface.toBuffer('image/png'));
      if(live()&&id===assetJob)addImage(bytes,surface,img.uid)
     }catch{if(live())get('PhotoInfo').textContent='Не удалось сохранить фотографию.'}
     finally{if(live()&&id===assetJob)waiting(false)}
    };
    pics.append(el)
   }
  }catch{if(live())get('PhotoInfo').textContent='Не удалось извлечь фотографии. Загрузи изображение с устройства.'}
  finally{if(live()&&assetJob===id)waiting(false)}
 });
 function choose(n){cursor=clamp(n,0,steps.length-1);update()}
 bind('Back',()=>choose(cursor-1));bind('Forward',()=>choose(cursor+1));
 get('Cursor').oninput=e=>choose(+e.target.value);
 function report(job){
  if(job.skip)return job.skip;
  const v=timelineSettingsAt(cfg,job.t);
  const mix=cfg.inherit?'Своя вёрстка':v.rows.map(r=>r.weight+'%').join(' / ');
  return mix+(cfg.grain?'   ·   Зерно '+Math.round(v.grain)+'%':'')
 }
 async function drain(){
  if(previewing)return;
  previewing=true;
  try{
   while(live()&&pending){
    const {id,samples}=pending;pending=null;
    for(const {job,el} of samples){
     if(id!==jobId||!live())break;
     const {u,i,t}=job;
     try{
      const draft=timelineUnit(u,cfg,t),b=await prepare(draft,i,680);
      if(id!==jobId||!live())break;
      await nextFrame();
      if(id!==jobId||!live())break;
      const model=liveScene(draft,b),sheet=model?renderLiveScene(model,680):material(b,draft,680);
      const image=el.querySelector('img');
      image.src=jpegThumb(sheet,650,435);image.hidden=false;
      const note=el.querySelector('small');
      note.textContent=job.skip||(model?.timelineProblems?'Проверь наложения · '+model.timelineProblems:'');
      note.hidden=!note.textContent
     }catch{
      if(id===jobId&&live())el.querySelector('small').textContent='Нет просмотра'
     }
    }
   }
  }finally{previewing=false}
 }
 function update(){
  clearTimeout(timer);const id=++jobId;
  steps=timelineJobs(cfg);
  if(fresh){fresh=false;cursor=steps.findIndex(q=>q.i===index);if(cursor<0)cursor=Math.floor(steps.length/2)}
  cursor=clamp(cursor,0,Math.max(0,steps.length-1));
  const active=steps.filter(j=>!j.skip).length;
  const error=!active?'Нет доступных листов. Проверь диапазон и блокировки.':
   busy?'Загружаю фото…':
   a.kind==='photo'&&!assets[a.asset]?'Выбери фотографию.':
   a.kind==='quote'&&!a.text.trim()?'Введи цитату.':
   !lanes().length?'Включи зерно или выбери подвижный элемент.':'';
  info.textContent=error||'Изменятся '+active+' из '+steps.length+' листов.'+(active<steps.length?' Остальные будут пропущены.':'');
  get('Apply').disabled=!!error;
  get('Back').disabled=!cursor;get('Forward').disabled=cursor>=steps.length-1;
  const slider=get('Cursor');slider.setAttribute('max',Math.max(1,steps.length-1));slider.disabled=steps.length<2;slider.value=cursor;rangeFill(slider);
  const job=steps[cursor];
  get('Readout').textContent=job?'№ '+(job.i+1)+'   ·   '+report(job):'';
  const list=get('Samples');list.replaceChildren();
  draw();
  if(!steps.length)return;
  const sampleIdx=[...new Set([0,cursor,steps.length-1])];
  if(sampleIdx.length===2&&steps.length>2)sampleIdx.splice(1,0,Math.floor(steps.length/2));
  const samples=sampleIdx.map(j=>{
   const job=steps[j],el=document.createElement('button');
   el.type='button';el.dataset.tlPreview=job.i;
   el.innerHTML='<img hidden alt="Лист '+(job.i+1)+'"><span>№ '+(job.i+1)+'</span><small>Загрузка…</small>';
   el.classList.toggle('tlOn',j===cursor);
   el.onclick=()=>choose(j);list.append(el);
   return {job,el}
  });
  samples.sort((a,b)=>Number(b.job===job)-Number(a.job===job));
  timer=setTimeout(()=>{if(live()&&id===jobId){pending={id,samples};drain()}},hold==null?85:185)
 }
 function clear(){
  ++jobId;++assetJob;clearTimeout(timer);pending=null;
  for(const key of pendingAssets){delete assets[key];delete assetData[key]}
  pendingAssets.clear()
 }
 modal.addEventListener('close',clear,{once:true});
 bind('Cancel',()=>{clear();modal.close()});
 bind('Apply',()=>{
  if(get('Apply').disabled)return;
  const recipe=readTimeline(cfg);
  if(a.kind!=='photo'){recipe.anchor.asset='';recipe.anchor.source=''}
  const ready=timelineJobs(recipe).filter(q=>!q.skip);
  if(!ready.length)return;
  if(typeof versionCheckpoint==='function')versionCheckpoint('Шкала главы');
  record();
  for(const {u,i,t} of ready)units[i]=timelineUnit(u,recipe,t);
  pendingAssets.delete(recipe.anchor.asset);clear();
  index=ready.some(q=>q.i===steps[cursor].i)?steps[cursor].i:ready[0].i;
  picking=false;modifiedOnly=false;onlyPicked=false;
  modal.close();changeView('grid');notify('Шкала главы · изменено листов '+ready.length)
 });
 photoPreview();rerender()
}
