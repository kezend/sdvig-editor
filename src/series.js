// The curve is project metadata, not a live dependency of the renderer.
// Applying it stores the resolved percentages in normal per-leaf settings;
// hand adjustments afterwards are independent of this last editable draft.
let seriesCurve=null;
function readSeriesCurve(value){
 if(!value||!['page','spread'].includes(value.scale)||!Array.isArray(value.rows)||!value.rows.length)return null;
 const rows=[];let last=0;
 for(const row of value.rows){
  if(!Array.isArray(row)||row.length!==4)return null;
  const [l,r,a,b]=row;
  if(!Number.isSafeInteger(l)||!Number.isSafeInteger(r)||l<=last||l>r||
     ![a,b].every(v=>Number.isFinite(v)&&v>=0&&v<=200))return null;
  rows.push([l,r,a,l===r?a:b]);last=r
 }
 return {scale:value.scale,rows,repeat:!!value.repeat,only:!!value.only}
}
function intervalValues(curve,count){
 // All limits are inclusive. Repetitions preserve holes and are truncated,
 // never rescaled, at the last position in the book.
 const values=new Map(),span=curve.rows.at(-1)[1]-curve.rows[0][0]+1;
 for(let offset=0;offset<count;offset+=span){
  for(const [l,r,a,b] of curve.rows){
   if(l+offset>count)break;
   for(let x=l;x<=r&&x+offset<=count;x++){
    const v=l===r||x===l?a:x===r?b:a+(b-a)*(x-l)/(r-l);
    values.set(x+offset,+v.toFixed(1))
   }
  }
  if(!curve.repeat)break
 }
 return values
}
const intervalPanel=()=>'<section id="intervalPanel" hidden aria-label="Интервалы смелости">'+
 '<div class="curveTop"><h3 id="curveTitle"></h3><button type="button" id="curveCycle" title="Два шага по 0%, затем рост с 1% до 100% и повтор">Цикл из 15</button>'+
 '<button type="button" id="curveReset" class="link">Сбросить</button></div>'+
 '<div id="curveGraph" role="img" aria-label="График смелости"></div>'+
 '<div class="curveScale"><span id="curveFirst"></span><output id="curvePoint"></output><span id="curveLast"></span></div>'+
 '<div class="curveRow curveLabels"><span>От №</span><span>До №</span><span>Начало, %</span><span>Конец, %</span></div>'+
 '<div id="curveList"></div><p id="curveError" role="alert" hidden></p>'+
 '<div class="curveActions"><button type="button" id="curveAdd">+ Интервал</button>'+
 check('curveRepeat','Повторять до конца')+'</div>'+
 '<p id="curveHint"></p>'+check('curveOnly','Менять только смелость, оставить пресеты каждой страницы')+'</section>';
// One UI instance per dialog. Only structural edits replace the row inputs,
// so typing in a field never loses the caret or the unfinished value.
function editIntervals(get,changed,paired,total,spreads){
 const box=get('intervalPanel'),list=get('curveList'),graph=get('curveGraph'),hint=get('curveHint');
 const cache=new Map(),button=get('curveSwitch');
 let scale='',count=0,start=1,end=1,chart=new Map(),cursor=null,previous='step';
 const key=()=>paired?get('seriesUnit').value:'page';
 const unit=()=>scale==='spread'?'Разв.':'Стр.';
 const read=()=>Array.from(list.children,row=>[...row.querySelectorAll('input')].map(el=>el.value===''?NaN:+el.value));
 const config=()=>({scale,rows:read(),repeat:get('curveRepeat').checked,only:get('curveOnly').checked});
 const rowName=['Начало интервала','Конец интервала','Смелость в начале, %','Смелость в конце, %'];
 function drawRows(rows,focus=-1){
  list.innerHTML=rows.map((arr,i)=>'<div class="curveRow">'+arr.map((v,j)=>
   '<input type="number" required autocomplete="off" aria-label="'+rowName[j]+' · '+(i+1)+'" value="'+
   (Number.isFinite(v)?v:'')+'" min="'+(j<2?1:0)+'" max="'+(j<2?count:200)+'" step="'+(j<2?1:.1)+'">').join('')+
   '<button type="button" class="icon sm" aria-label="Удалить интервал '+(i+1)+'" title="Удалить интервал" '+(rows.length===1?'disabled':'')+'>×</button></div>').join('');
  [...list.children].forEach((row,i)=>{
   row.querySelector('button').onclick=()=>{
    const next=read();if(next.length<2)return;
    next.splice(i,1);drawRows(next);changed()
   }
  });
  if(focus>=0){
   const input=list.children[focus].querySelector('input');
   input.focus?.();input.select?.();input.scrollIntoView?.({block:'nearest'})
  }
 }
 function init(scaleKey){
  if(scale===scaleKey)return;
  if(scale)cache.set(scale,config());
  scale=scaleKey;count=scale==='spread'?spreads:total;
  const saved=cache.get(scale)||(seriesCurve?.scale===scale&&seriesCurve.rows.at(-1)[1]<=count?seriesCurve:null);
  get('curveRepeat').checked=saved?.repeat||false;get('curveOnly').checked=saved?.only||false;
  drawRows(saved?.rows||[[start,end,start===end?100:0,100]]);
  get('curveTitle').textContent=scale==='spread'?'Смелость по разворотам':'Смелость по страницам';
  get('curveCycle').hidden=count<4;
  get('curveFirst').textContent=unit()+' 1';get('curveLast').textContent=count>1?unit()+' '+count:''
 }
 function problem(error){
  get('curveError').textContent=error;get('curveError').hidden=!error;
  if(error){
   graph.replaceChildren();chart.clear();get('curvePoint').textContent='';
   get('curveAdd').disabled=true;return {error,steps:[]}
  }
 }
 function point(i){
  const item=chart.get(i),q=get('curvePoint');
  const suffix=item&&scale==='spread'?' · стр. '+item.label:'';
  q.textContent=unit()+' '+i+suffix+' · '+(item?item.power+'%':'без изменений');
  graph.style.setProperty('--where',(i-.5)/count*100+'%')
 }
 graph.onpointermove=e=>{
  const box=graph.getBoundingClientRect();
  point(clamp(1+Math.floor(count*(e.clientX-box.left)/box.width),1,count))
 };
 graph.onpointerleave=()=>{if(cursor!=null)point(cursor)};
 function drawChart(steps,peak){
  chart=new Map(steps.map(a=>[a.position,a]));
  const top=steps.some(a=>a.power>100)?200:100;
  // Bound the SVG cost independently of the PDF size. Preserve peaks
  // when several adjacent values share a pixel at thumbnail scale.
  const w=600,buckets=new Map();
  for(const step of steps){
   const i=Math.floor((step.position-1)*w/count);
   buckets.set(i,Math.max(buckets.get(i)??0,step.power))
  }
  const width=Math.max(1,w/count),path=[];
  for(const [i,p] of buckets){
   const y=47-p/top*44;
   path.push('M'+i+' 49V'+y.toFixed(2)+'h'+Math.max(1,width-(width>4?1:0)).toFixed(2)+'V49Z')
  }
  graph.innerHTML='<svg viewBox="0 0 600 50" preserveAspectRatio="none" aria-hidden="true"><path d="'+path.join('')+'"/></svg>';
  cursor=steps[peak]?.position||steps[0]?.position||1;
  point(cursor)
 }
 button.onclick=()=>{
  const mode=get('spreadMode');
  mode.value=mode.value==='intervals'?previous:'intervals';
  changed(mode)
 };
 get('curveReset').onclick=()=>{
  get('curveRepeat').checked=false;
  drawRows([[start,end,start===end?100:0,100]]);changed()
 };
 get('curveCycle').onclick=()=>{
  const last=Math.min(end,start+14);
  get('curveRepeat').checked=true;
  drawRows([[start,start+1,0,0],[start+2,last,1,100]]);changed()
 };
 get('curveAdd').onclick=()=>{
  const rows=read(),final=rows.at(-1)[1];let pos;
  if(final<count){
   pos=rows.length;rows.push([final+1,count,0,0])
  }else{
   pos=rows.findIndex(([l],i)=>l>(i?rows[i-1][1]:0)+1);
   if(pos>=0)rows.splice(pos,0,[(pos?rows[pos-1][1]:0)+1,rows[pos][0]-1,0,0]);
   else{
    // With no free slots, split the longest interval in two without
    // changing the power at either outer endpoint.
    const idx=rows.reduce((j,[l,r],i)=>r-l>rows[j][1]-rows[j][0]?i:j,0);
    const [l,r,a,b]=rows[idx];if(l===r)return;
    const m=Math.floor((l+r)/2),at=x=>+(a+(b-a)*(x-l)/(r-l)).toFixed(1);
    rows.splice(idx,1,[l,m,a,at(m)],[m+1,r,at(m+1),b]);pos=idx+1
   }
  }
  drawRows(rows,pos);changed()
 };
 return (mode,original)=>{
  const active=mode==='intervals';
  button.setAttribute('aria-pressed',String(active));box.hidden=!active;
  if(!active){previous=mode;for(const input of list.querySelectorAll('input'))input.disabled=true;return null}
  start=original[0]?.position||1;end=original.at(-1)?.position||start;
  init(key());
  const cycle=Math.min(end-start+1,15);
  get('curveCycle').disabled=cycle<4;
  get('curveCycle').textContent='Цикл из '+cycle;
  const curve=config(),rows=curve.rows;
  for(const [i,[l,r,a,b]] of rows.entries()){
   const inputs=list.children[i].querySelectorAll('input');
   for(const el of inputs)el.disabled=false;
   if(l===r){inputs[3].disabled=true;inputs[3].value=inputs[2].value;rows[i][3]=a}
  }
  const valid=readSeriesCurve(curve);
  if(rows.some(([l,r])=>!(Number.isInteger(l)&&Number.isInteger(r)&&l>=1&&l<=r&&r<=count)))
   return problem('Укажи номера от 1 до '+count+' по возрастанию. Для одного листа укажи два одинаковых номера.');
  if(rows.some(([l],i)=>i&&l<=rows[i-1][1]))return problem('Интервалы пересекаются или идут не по порядку. Каждый номер можно указать только один раз.');
  if(!valid)return problem('Укажи смелость от 0 до 200%.');
  const sequence=intervalValues(valid,count);
  const steps=original.filter(q=>sequence.has(q.position)).map(q=>({...q,power:sequence.get(q.position)}));
  // A gap or the end of a cycle may now leave only one leaf in a pair.
  for(const [j,q] of steps.entries())if(q.both)q.both=steps[j-1]?.i===q.i||steps[j+1]?.i===q.i;
  if(!steps.length)return problem('В этих интервалах нет выбранных страниц. Проверь номера и область применения.');
  const peak=steps.reduce((best,q,i)=>q.power>steps[best].power?i:best,0);
  problem('');drawChart(steps,peak);
  const full=sequence.size===count;
  const add=get('curveAdd');add.disabled=rows.length>=count;
  add.textContent=full&&!valid.repeat?'Разделить интервал':'+ Интервал';
  const span=rows.at(-1)[1]-rows[0][0]+1;
  hint.textContent=(scale==='spread'?'Нумерация по порядку книги. Одиночная страница считается за один разворот. ':'Номера страниц считаются с начала книги. ')+
    (valid.repeat?'Цикл повторяется через '+span+' '+(scale==='spread'?'разв.':'стр.')+' ':'')+'Пропуски останутся без изменений.';
  return {curve:valid,steps,peak}
 }
}


// A series is scheduled in physical-page order. A partial spread always
// creates a local override, leaving the other half and its shared art intact.
function openSeries(sourceSettings){
 if(!units.length){notify('Сначала открой PDF');return}
 const basis=clone(classicSettings(sourceSettings||st())),sourceSpread=!sideTarget()&&!!current().spread;
 const leaves=units.flatMap((u,i)=>(u.prev||[u]).map((a,side)=>({i,side:u.prev?side:-1,picked:!!a.picked})));
 const total=leaves.length,picked=leaves.filter(a=>a.picked).length,paired=units.some(u=>u.prev?.length===2);
 const hasBase=!!(basis.a||basis.mix&&basis.b||countOn(basis));
 const number=(id,title,value,min,max)=>field(id,title,'<input type="number" required step="'+(['from','to'].includes(id)?1:0.1)+'" id="'+id+'" value="'+value+'" min="'+min+'" max="'+max+'">');
 const defaultMode=(picked||total)===1?'copy':'step';
 const targets=[['all','Все страницы · '+total],...(picked?[['picked','Выбранные · '+picked]]:[]),['range','Диапазон страниц']];
 const recipes=[[-1,'Текущие настройки'],...editionOrder().map(i=>[i,COLLECTION[i][0]])];
 const modes=[['step','С постоянным шагом'],['intervals','Интервалы'],['ramp','От начала к концу'],['copy','Одинаковые настройки'],['mix','От макета A к B'],['paths','Развитие метафоры'],['rnd','Перемешать эффекты']];
 const unitsOptions=[['spread','По разворотам'],['page','По страницам']];
 showDialog('Серия изменений',
  '<form class="form" id="seriesForm">'+
  '<div id="seriesPreview" aria-label="Предпросмотр серии"></div>'+
  '<div class="seriesStatus"><p id="seriesInfo" aria-live="polite"></p><button id="curveSwitch" type="button" aria-controls="intervalPanel" aria-pressed="false">Интервалы</button></div>'+
  '<div class="seriesColumns">'+select('seriesTarget','Применить к',targets,picked?'picked':'all')+
    select('seriesPreset','Пресет',recipes,hasBase?-1:MAP_PRESET)+'</div>'+
  '<div id="seriesRange" class="seriesColumns">'+number('from','Первая страница',1,1,total)+number('to','Последняя страница',total,1,total)+'</div>'+
  '<div class="seriesColumns">'+select('spreadMode','Изменение',modes,defaultMode)+
    (paired?select('seriesUnit','Порядок',unitsOptions,seriesCurve?.scale||'spread'):'')+'</div>'+intervalPanel()+
  select('pathGroup','Направление',[[0,'Все направления'],...branchGroups.slice(1).map((v,i)=>[i+1,v]).filter(([g])=>pathIds(g).length)],catalogPaths.includes(mainPath(basis))?pathGroup(mainPath(basis)):0)+
  '<div id="grad" class="seriesColumns">'+number('weak','В начале, %',0,0,200)+number('increment','Прибавка, п. п.',1,-200,200)+number('strong','В конце, %',100,0,200)+number('constant','Смелость на всех выбранных страницах, %',hasBase?basis.power:100,0,200)+'</div>'+
  select('flowSeries','Как менять весь текст PDF',[['preset','Вёрстка пресета · новые колонки и переносы'],['warp','Искажение исходного листа']],basis.flow||'preset')+
  select('readSeries','Основной текст',[['auto','Как в пресете'],...readingForms.map(([k,n])=>[k,'Читаемый текст · '+n]),['on','Простой набор'],['off','Искажать вместе с макетом']],basis.read||'auto')+
  '<div class="seriesChecks">'+check('mapJourney','Вести точку справа налево',true)+check('seriesKeep','Все элементы PDF',!!basis.keep||!hasBase)+check('vary','Менять случайную раскладку')+check('useStock','Копировать формат и бумагу')+
    (basis.headWord?check('sameWord','Повторить акцентное слово на всех страницах'):'')+
    (basis.mask?check('slide','Сдвигать выделение справа налево'):'')+'</div>'+
  '<div class="seriesActions"><p>Настройки заменятся только на выбранных листах. Всю серию можно отменить одним действием.</p>'+
  '<button type="button" id="seriesReview">Сравнить</button><button type="submit" class="accent" id="seriesApply">Применить и показать</button></div></form>');
 modal.classList.add('seriesDialog');
 const f=$('#seriesForm'),strip=$('#seriesPreview'),info=$('#seriesInfo');
 const fields=new Map([...f.querySelectorAll('[id]')].map(el=>[el.id,el])),get=id=>fields.get(id);
 const numbers=[...f.querySelectorAll('input[type=number]')];
 const fieldOn=(id,visible)=>{const el=get(id);if(el){el.disabled=!visible;el.closest('label').hidden=!visible}};
 let stamp=0,timer=0,lastCount=picked||total,autoCopy=defaultMode==='copy',selectionKey='',selection;
 const intervals=editIntervals(get,target=>update({target}),paired,total,units.length);
 let selectedCurve=null;
 const prepared=new Map(),pictures=new Map(),shown=new WeakMap();
 let pending=null,running=false;
 const present=v=>modal.open&&f.isConnected&&stamp===v;
 function plan(){
  const target=get('seriesTarget').value,perPage=get('seriesUnit')?.value==='page';
  const range=target==='range';get('seriesRange').hidden=!range;
  const first=get('from'),last=get('to');
  first.disabled=last.disabled=!range;
  first.setCustomValidity?.(range&&+first.value>+last.value?'Начало диапазона должно быть раньше конца':'');
  const key=[target,perPage,first.value,last.value].join('/');
  if(key===selectionKey)return selection;
  const steps=[];
  const start=+first.value,end=+last.value;let physical=0;
  for(let i=0;i<units.length;i++){
   const u=units[i],n=u.prev?.length||1,chosen=[];
   for(let a=0;a<n;a++){
    const item=leaves[physical++];if(!item)return [];
    if(target==='picked'?!item.picked:range&&(physical<start||physical>end))continue;
    chosen.push({...item,physical});
   }
   if(!chosen.length)continue;
   if(n===2&&!perPage&&chosen.length===2)steps.push({i,side:-1,position:i+1,label:num(physical-1)+'–'+num(physical),pages:2});
   else for(const a of chosen)steps.push({i,side:a.side,position:perPage||!paired?a.physical:i+1,label:num(a.physical),pages:1,both:chosen.length===2});
  }
  selectionKey=key;selection=steps;
  return steps
 }
 // Read the form once. Preview and Apply use the same function of the
 // original step index, including the seed and both ends of a ramp.
 function prepareSteps(steps,base,mode){
  const from=+get('weak').value,to=+get('strong').value,by=+get('increment').value;
  const group=+get('pathGroup').value;
  const journey=get('mapJourney').checked,keep=get('seriesKeep').checked;
  const vary=get('vary').checked,stock=get('useStock').checked,slide=get('slide')?.checked;
  const sameWord=get('sameWord')?.checked,constant=+get('constant').value,read=get('readSeries').value;
  return j=>{
   const step=steps[j];
   const unit=units[step.i],dest=step.side<0?unit:spreadParts(unit)[step.side],s=clone(base);
   const active=step.side<0||sideVisible(unit,dest)?dest.s:unit.s;
   if(mode==='intervals'&&selectedCurve.only)return {...step,only:true,s:{...active,power:step.power}};
   s.noDup=!!dest.s.noDup;s.noPaperBands=!!dest.s.noPaperBands;s.glue=dest.s.glue;s.swaps=clone(dest.s.swaps);s.protectPhotos=dest.s.protectPhotos;
   const t=steps.length>1?j/(steps.length-1):1;
   if(mode==='paths'){
    const list=group?pathIds(group):catalogPaths;
    const phase=t*(list.length-1),a=Math.floor(phase),b=Math.min(list.length-1,a+1);
    const mix=Math.round((phase-a)*100);
    Object.assign(s,{a:list[a],b:list[b],seed:base.seed,method:'move',mix,edition:mix? -1:list[a]+1,mapInk:'',mapDot:''})
   }
   s.keep=keep||!!pathShare(s);
   s.flow=get('flowSeries').value||'preset';
   for(const key of plateKeys)if(dest.s[key])s[key]=dest.s[key];
   if(mapShare(s)){
    if(mode!=='paths'&&journey&&steps.length>1)s.mapX=+(84-68*t).toFixed(3);
    s.folio=dest.part.i+1
   }
   for(const k of ['applyBody','applyHead'])if(dest.s[k]){
    const role=k==='applyBody'?'body':'head';
    s[k]=true;s[role+'Family']=dest.s[role+'Family'];s[role+'Weight']=dest.s[role+'Weight']
   }
   if(!stock){
    for(const k of ['paper','tone','ink','size','fit','back','show'])s[k]=dest.s[k];
    if(s.size)s.size=[...s.size];
   }else if(s.size)s.size[0]*=(dest.spread?2:1)/(sourceSpread?2:1);
   if(s.headWord&&!sameWord&&step.i!==index)s.headWord='';
   if(vary||mode==='rnd')s.seed=(base.seed+2411*j)>>>0;
   if(mode==='copy')s.power=constant;
   if(mode==='intervals')s.power=step.power;
   if(mode==='step')s.power=clamp(+(from+by*j).toFixed(1),0,200);
   if(mode==='ramp'||mode==='paths')s.power=+((1-t)*from+t*to).toFixed(1);
   if(mode==='mix')s.mix=Math.round(t*100);
   if(mode==='rnd'){
    const r=random32(s.seed);
    for(const k in s.on)if(s.on[k])s.v[k]=Math.round(10+r()*87)*(PARAMS[k]?.[3]&&r()<.5?-1:1);
   }
   if(slide&&steps.length>1&&s.mask)s.mask.x=(1-s.mask.w)*(.97-.94*t);
   s.read=read;delete s.readSides;s.series=true;
   return {...step,s};
  }
 }
 function put(u,a){
  if(typeof isUnitLocked==='function'&&isUnitLocked(u))return;
  if(a.only){
   if(a.side>=0){
    const page=spreadParts(u)[a.side];page.s=a.s;page.local=true
   }else{
    const locals=spreadParts(u)?.filter(leaf=>sideVisible(u,leaf))||[];
    for(const leaf of locals){leaf.s={...leaf.s,power:a.s.power};leaf.local=true}
    u.s=a.s
   }
   return
  }
  if(a.side>=0){
   const page=spreadParts(u)[a.side];page.s=a.s;page.local=true;
   if(a.both)u.s=classicSettings(u.s)
  }
  else{
   u.s=a.s;
   // The preview has shallow leaf copies. Do not touch the actual project
   // while the preset or range is still being chosen.
   for(const leaf of spreadParts(u)||[]){leaf.s=classicSettings(leaf.s);leaf.local=false}
  }
 }
 function jobs(steps,at,peak){
  const indices=new Set([0,peak>0&&peak<steps.length-1?peak:Math.floor(steps.length/2),steps.length-1]),groups=new Map(),sample=[];
  for(const j of indices){
   const i=steps[j].i;
   if(!groups.has(i)){
    // Only the shell and local flags change. Never copy the book's text,
    // object lists or image data on every keystroke.
    const u=units[i],draft={...u},sides=spreadParts(u);
    if(sides)draft[u.prev?'prev':'halves']=sides.map(leaf=>({...leaf}));
    const changes=new Map();
    for(let k=j-1;k<=j+1;k++)if(steps[k]?.i===i){
     const a=at(k);put(draft,a);changes.set(k,a)
    }
    const key=JSON.stringify([i,...changes.values()]);
    groups.set(i,{i,draft,changes,key})
   }
   const group=groups.get(i),a=group.changes.get(j);
   sample.push({...a,group,key:group.key+'/'+a.side})
  }
  return sample
 }
 // Bound the working set to three PDF buffers and a few recent JPEGs.
 // The buffer also owns the renderer's cached plans for these pages.
 function remember(cache,key,value,limit){
  cache.delete(key);cache.set(key,value);
  if(cache.size>limit)cache.delete(cache.keys().next().value)
 }
 function showSample(a,url){
  if(shown.get(a.cell)===a.key)return;
  const image=document.createElement('img');image.alt='Страница '+a.label;image.src=url;
  a.cell.replaceChildren(image);shown.set(a.cell,a.key)
 }
 function photo(pic,u,side){
  if(side<0)return jpegThumb(pic,520,380);
  const split=Math.round(pic.width*gutter(u));
  const x=side?split:0,dw=side?pic.width-split:split;
  const thumb=canvas(dw,pic.height);
  thumb.getContext('2d').drawImage(pic,x,0,dw,pic.height,0,0,dw,pic.height);
  return jpegThumb(thumb,520,380)
 }
 const yieldToUI=()=>new Promise(resolve=>{
  if(window.requestIdleCallback)window.requestIdleCallback(resolve,{timeout:100});
  else requestAnimationFrame(()=>setTimeout(resolve,0))
 });
 async function preview(groups,version){
  for(const [group,cells] of groups){
   if(!present(version))return;
   const {draft,i}=group;
   try{
    await yieldToUI();if(!present(version))return;
    const vellum=draft.s.paper==='vellum'||spreadParts(draft)?.some(c=>c.s.paper==='vellum');
    const key=i+'/'+(vellum?draft.s.back:'');
    let buf=prepared.get(key);
    if(!buf){
     buf=await prepare(draft,i,650);
     if(!present(version))return;
     await yieldToUI();if(!present(version))return
    }
    remember(prepared,key,buf,3);
    const pic=material(buf,draft,650);
    for(const a of cells){
     const url=photo(pic,draft,a.side);
     remember(pictures,a.key,url,12);showSample(a,url)
    }
   }catch(err){
    if(!present(version))return;
    console.warn(err);for(const a of cells)a.cell.textContent='Не удалось отобразить';
   }
  }
 }
 // One active PDF read and one replaceable request. Edits during a read
 // invalidate the old result before any expensive composition can start.
 async function drain(){
  if(running)return;
  running=true;
  try{
   while(pending){
    const {groups,version}=pending;pending=null;
    await preview(groups,version)
   }
  }finally{running=false}
 }
 function cancel(){++stamp;clearTimeout(timer);pending=null}
 function update(e,apply=false){
  cancel();const version=stamp;
  const original=plan(),count=original.length;
  const choice=get('spreadMode');
  if(e?.target===choice)autoCopy=false;
  if(count===1&&lastCount>1&&choice.value==='step'){choice.value='copy';autoCopy=true}
  if(count>1&&autoCopy){choice.value='step';autoCopy=false}
  if(count===1&&choice.value==='step'&&e?.target===choice&&+get('weak').value===0)get('weak').value='100';
  if(count)lastCount=count;
  const mode=choice.value,grad=mode==='step'||mode==='ramp'||mode==='paths';
  const draft=intervals(mode,original),steps=draft?.steps||original,n=steps.length;
  selectedCurve=draft?.curve||null;
  const only=mode==='intervals'&&get('curveOnly').checked;
  f.classList.toggle('withIntervals',mode==='intervals');
  const preset=+get('seriesPreset').value,base=preset<0?basis:recipe(preset,basis);
  if(e?.target===get('seriesPreset')){
   get('constant').value=base.power;
   get('seriesKeep').checked=!!basis.keep||!!mapShare(base)||preset>=0
  }
  fieldOn('pathGroup',mode==='paths');
  fieldOn('seriesPreset',mode!=='paths'&&!only);
  fieldOn('mapJourney',!only&&!!mapShare(base)&&mode!=='paths'&&n>1);
  fieldOn('seriesKeep',!only&&!pathShare(base)&&mode!=='paths');
  fieldOn('flowSeries',!only&&(get('seriesKeep').checked||!!pathShare(base)||mode==='paths'));
  fieldOn('readSeries',!only);
  fieldOn('useStock',!only);fieldOn('sameWord',!only);
  get('grad').hidden=!grad&&mode!=='copy';fieldOn('constant',mode==='copy');
  fieldOn('weak',grad);fieldOn('strong',mode==='ramp'||mode==='paths');fieldOn('increment',mode==='step');
  fieldOn('vary',!only&&mode!=='rnd');fieldOn('slide',!only&&!!base.mask&&n>1);
  f.querySelector('.seriesChecks').hidden=only;
  get('seriesReview').disabled=get('seriesApply').disabled=!n;
  if(!n||f.checkValidity?.()===false||numbers.some(a=>!a.disabled&&(a.value===''||!Number.isFinite(+a.value)||(['from','to'].includes(a.id)&&!Number.isInteger(+a.value))||+a.value<+a.min||+a.value>+a.max))){
   strip.replaceChildren();get('seriesReview').disabled=get('seriesApply').disabled=true;info.textContent=draft?.error||'Проверь диапазон и значения полей.';return null
  }
  const at=prepareSteps(steps,base,mode);
  // Calculate the interval on its original grid, then omit protected steps.
  const canChange=a=>typeof isUnitLocked!=='function'||!isUnitLocked(units[a.i]);
  const blocked=steps.filter(a=>!canChange(a)).length;
  if(apply)return steps.map((_,j)=>at(j)).filter(canChange);
  get('seriesReview').disabled=get('seriesApply').disabled=blocked===n;
  const sample=jobs(steps,at,draft?.peak),groups=new Map();
  if(strip.children.length!==sample.length)strip.innerHTML='<div class="seriesCard"><div class="seriesSample"></div><div class="seriesCaption"><span></span><b></b></div></div>'.repeat(sample.length);
  sample.forEach((a,k)=>{
   const card=strip.children[k],cell=card.querySelector('.seriesSample');
   card.querySelector('span').textContent='Стр. '+a.label;
   card.querySelector('b').textContent=!canChange(a)?'Защищено':mode==='mix'?'B · '+a.s.mix+'%':a.s.power+'%';
   a.cell=cell;
   if(shown.get(cell)===a.key)return;
   if(pictures.has(a.key)){showSample(a,pictures.get(a.key));return}
   shown.delete(cell);cell.textContent='Загрузка…';
   if(!groups.has(a.group))groups.set(a.group,[]);
   groups.get(a.group).push(a)
  });
  let summary=steps.reduce((t,a)=>t+a.pages,0)+' стр. · '+n+' '+(n%10===1&&n%100!==11?'шаг':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'шага':'шагов');
  if(mode==='step'||mode==='ramp'){
   summary+=' · '+sample[0].s.power+'% → '+sample.at(-1).s.power+'%';
   if(mode==='step'){
    const delta=+get('increment').value;
    if(n>1)summary+=' · '+(delta>0?'+':'')+delta+' п. п. за шаг';
    const end=+get('weak').value+(n-1)*delta;
    if(end>200||end<0)summary+=' · предел '+(end>200?'200%':'0%');
   }
  }
  if(mode==='intervals')summary+=only?' · Только смелость':' · Интервалы';
  if(mode==='paths')summary+=' · '+sample.map(c=>REFS[mainPath(c.s)][0]).join(' → ');
  if(mode==='copy')summary+=' · '+sample[0].s.power+'% на всех листах';
  if(mode==='rnd'&&!countOn(base))summary+=' · Нет отмеченных эффектов, меняется только раскладка';
  if(steps.some(a=>a.side!==-1)&&get('seriesUnit')?.value==='spread')summary+=' · Неполные пары меняются по одной странице';
  info.textContent=summary+(blocked?' · Защищено шагов · '+blocked:'');
  if(groups.size)timer=setTimeout(()=>{
   if(!present(version))return;
   pending={groups,version};drain()
  },e?.target?.type==='number'?145:e?65:0)
 }
 let lastInput=null;
 f.addEventListener('input',e=>{
  lastInput={el:e.target,value:e.target.value,checked:e.target.checked};update(e)
 });
 f.addEventListener('change',e=>{
  const last=lastInput;lastInput=null;
  if(last?.el===e.target&&last.value===e.target.value&&last.checked===e.target.checked)return;
  update(e)
 });
 modal.addEventListener('close',()=>{cancel();prepared.clear();pictures.clear()},{once:true});
 get('seriesReview').onclick=()=>{
  const list=update(null,true);if(!list?.length)return;
  const byIndex=new Map();
  for(const a of list){
   if(!byIndex.has(a.i))byIndex.set(a.i,[]);
   byIndex.get(a.i).push(a)
  }
  const scope=get('seriesTarget').value,curve=selectedCurve;
  openBulk11({title:'Серия изменений',indices:byIndex.keys(),
   transform:(draft,i)=>{for(const a of byIndex.get(i))put(draft,a)},
   after:included=>{
    if(curve)seriesCurve=curve;
    index=included[0];picking=false;modifiedOnly=false;if(scope!=='picked')onlyPicked=false
   }})
 };
 f.onsubmit=e=>{
  e.preventDefault();
  try{
   const list=update(null,true);if(!list?.length)return;
   if(typeof versionCheckpoint==='function')versionCheckpoint('Массовые правки');
   record();
   if(selectedCurve)seriesCurve=selectedCurve;
   index=list[0].i;
   for(const a of list)put(units[a.i],a);
   picking=false;modifiedOnly=false;if(get('seriesTarget').value!=='picked')onlyPicked=false;modal.close();changeView('grid')
  }catch(err){modal.close();failure(err)}
 };
 update()
}
