// Edit preset-wide timings in isolation. Only «Сохранить» writes them to
// publication. The preview slider never changes a book's assigned strengths.
function openEvolution(){
 const unlocked=u=>!u.special&&!u.prev?.some(c=>c.special)&&!isUnitLocked(u);
 const base=unlocked(current())?current():units.find(unlocked);
 if(!base){notify('Для просмотра нужен хотя бы один незакреплённый лист');return}
 const idx=units.indexOf(base),draft=readEvolution(publication.evolution);
 const slots=presetRows(base.s).filter(r=>catalogEditions.includes(r.edition)&&r.weight>0&&!r.muted);
 const match=()=>slots.find(r=>r.edition===edition);
 let edition=slots[0]?.edition??1,step=2,power=clamp(Math.round(match()?.power??35),0,100);
 if(power===100||power===0)power=35;
 let profile=draft[edition]||evolutionProfile();
 const tracks=evolutionSteps.map(([name],i)=>
  '<div class="evTrack"><button data-ev-step="'+i+'">'+name+'</button>'+
  '<div class="evRail" title="Потяни за край интервала"><i></i></div><span></span></div>').join('');
 const choices=[...new Set([...slots.map(r=>r.edition),...editionOrder()])].map(k=>[k,COLLECTION[k][0]]);
 showDialog('Этапы смелости',
  '<section id="evRoot"><div class="evPanel">'+
  '<div class="evBar"><select id="evEdition" aria-label="Пресет">'+opts(choices,edition)+'</select>'+
  '<label class="checks"><input id="evEnable" type="checkbox">По этапам</label></div>'+
  '<div class="evBar evTemplates"><button data-ev-mode="normal">По порядку</button><button data-ev-mode="early">Быстрый старт</button><button data-ev-mode="late">К финалу</button></div>'+
  '<div id="evTracks">'+tracks+'</div><div id="evDetails"><b id="evName"></b><p id="evWhy"></p>'+
  '<div class="evFields">'+pubRangeInput('evFrom','Начало, %',0,0,99)+pubRangeInput('evTo','Конец, %',10,1,100)+
  pubRangeInput('evDepth','Сила, %',100,0,100)+
  select('evEase','Ход', [['linear','Ровно'],['ease','Плавно'],['in','С разгоном'],['out','С замедлением'],['jump','Скачок']], 'linear')+
  '</div></div></div>'+
  '<div class="evPreview"><div id="evSheet"><img alt="Пробная вёрстка" hidden><span>Собираю лист…</span></div>'+
  '<div class="evBar"><label for="evPower">Смелость в превью</label><output id="evRead"></output></div>'+
  '<input id="evPower" type="range" min="0" max="100" step="0.5" value="'+power+'" aria-label="Смелость в превью">'+
  '<div class="evShots">'+[0,1,2].map(()=>'<button><img alt="" hidden><span></span></button>').join('')+'</div>'+
  '<p id="evNote"></p></div></section>'+
  '<div class="evFoot"><label class="checks"><input id="evUse" type="checkbox"><span></span></label><button class="accent" id="evSave">Сохранить этапы</button></div>',true);
 modal.classList.add('evDialog');
 const root=$('#evRoot'),all=$$('.evTrack'),shots=$$('.evShots button'),slider=$('#evPower');
 const active=()=>modal.open&&root.isConnected;
 const lane=()=>profile.lanes[step];
 const mark=()=>{draft[edition]=profile};
 function sample(p){
  if(!match())return {...base,s:{...recipe(edition,base.s),power:p,keep:true,flow:'preset'},
   prev:base.prev?.map(c=>({...c,local:false})),halves:base.halves?.map(c=>({...c,local:false}))};
  const change=s=>s.edition===edition?{...s,power:p}:s;
  const s={...change(base.s)};
  if(s.stack)s.stack=s.stack.map(change);
  return {...base,s}
 }
 let rawBuf,upcoming=0,miniId=0;
 // Limit work to the last position during scrubbing. Draw small comparison
 // views only when the draft changes, and yield to input between frames.
 function render(p,edge){
  const u=sample(p),prev=publication.evolution;
  try{
   publication.evolution={...draft,[edition]:profile};
   const model=liveScene(u,rawBuf);
   if(!model)throw Error('У этого листа нет редактируемого слоя');
   return jpegThumb(renderLiveScene(model,edge),edge,edge)
  }finally{publication.evolution=prev}
 }
 function preview(stages){
  slider.value=power;rangeFill(slider);$('#evRead').textContent=power+'%';
  $('#evTracks').style.setProperty('--evAt',power+'%');
  $('#evUse+span').textContent=(match()?'Установить '+power+'%':'Применить «'+COLLECTION[edition][0]+'» при '+power+'%')+' на листе '+pubNumber(base);
  $('#evNote').textContent='Лист '+pubNumber(base)+(match()&&slots.length>1?' · В смеси':'')+' · '+(profile.enabled?'Этапы действуют везде, где выбран этот пресет. Закреплённые листы сохранят свою вёрстку.':'Этапы выключены. Показан обычный ход пресета.');
  const shot=++upcoming;
  if(rawBuf)nextFrame().then(()=>{
   if(!active()||shot!==upcoming)return;
   const img=$('#evSheet img'),note=$('#evSheet span');
   try{img.src=render(power,920);img.hidden=false;note.hidden=true}
   catch(e){img.hidden=true;note.hidden=false;note.textContent=e.message}
  });
  if(!stages)return;
  const [a,b]=lane(),id=++miniId;
  const points=[a,Math.round((a+b)/2),b];
  if(b-a===1)points[1]=a+.5;
  shots.forEach((el,i)=>{
   el.querySelector('span').textContent=points[i]+'%';
   el.querySelector('img').hidden=true;
   el.onclick=()=>{power=points[i];preview(false)}
  });
  if(rawBuf)setTimeout(async()=>{
   for(let i=0;i<3;i++){
    await nextFrame();if(!active()||id!==miniId)return;
    const img=shots[i].querySelector('img');
    try{img.src=render(points[i],280);img.hidden=false}catch{/* Main preview reports the error. */}
   }
  },165)
 }
 function refresh(focus){
  const row=lane();$('#evEnable').checked=profile.enabled;
  root.classList.toggle('evOff',!profile.enabled);
  all.forEach((el,i)=>{
   const [a,b,d]=profile.lanes[i],bar=el.querySelector('i');
   el.classList.toggle('selected',step===i);
   el.querySelector('button').setAttribute('aria-pressed',i===step);
   bar.style.left=a+'%';bar.style.width=(b-a)+'%';bar.style.opacity=.33+.67*d/100;
   el.querySelector('span').textContent=a+'–'+b+'%'
  });
  $('#evName').textContent=evolutionSteps[step][0];
  $('#evWhy').textContent=evolutionSteps[step][3];
  ['From','To','Depth','Ease'].forEach((s,i)=>{if(i!==focus)$('#ev'+s).value=row[i]});
  preview(true)
 }
 function enable(){profile.enabled=true;mark()}
 function update(i,v,focus){
  const row=lane();
  row[i]=i===3?v:i===0?clamp(v,0,row[1]-1):i===1?clamp(v,row[0]+1,100):clamp(v,0,100);
  enable();refresh(focus)
 }
 function moveTo(i){step=i;power=Math.round((lane()[0]+lane()[1])/2);refresh()}
 for(const [i,el] of all.entries()){
  el.querySelector('button').onclick=()=>moveTo(i);
  const rail=el.querySelector('.evRail');
  rail.onpointerdown=e=>{
   if(e.button!==0)return;
   e.preventDefault();step=i;
   const box=rail.getBoundingClientRect();
   const point=ev=>Math.round(clamp((ev.clientX-box.left)/box.width)*100);
   const [left,right]=lane(),edge=point(e)<(left+right)/2?0:1;
   rail.setPointerCapture(e.pointerId);
   rail.onpointermove=ev=>{power=point(ev);update(edge,power)};
   rail.onlostpointercapture=()=>rail.onpointermove=null;
   power=point(e);refresh()
  }
 }
 ['From','To','Depth'].forEach((s,i)=>{
  const el=$('#ev'+s);
  el.oninput=()=>{if(el.value!=='')update(i,Math.round(+el.value),i)};
  el.onchange=()=>{el.value=lane()[i]}
 });
 $('#evEase').onchange=e=>update(3,e.target.value);
 for(const el of $$('[data-ev-mode]'))el.onclick=()=>{
  profile=evolutionProfile({},el.dataset.evMode);enable();moveTo(step)
 };
 $('#evEnable').onchange=e=>{profile.enabled=e.target.checked;mark();refresh()};
 slider.oninput=()=>{power=+slider.value;preview(false)};
 $('#evEdition').onchange=e=>{
  edition=+e.target.value;profile=draft[edition]||evolutionProfile();$('#evUse').checked=false;refresh()
 };
 click('#evSave',()=>{
  mark();
  const use=$('#evUse').checked;
  pubCommit('Этапы смелости',()=>{
   publication.evolution=readEvolution(draft);
   if(!use)return;
   const next=sample(power);
   if(!match()){
    clearPresetVariation(base);spreadParts(base)?.forEach(c=>c.local=false)
   }
   base.s=next.s
  });
  notify('Этапы сохранены для пресета «'+COLLECTION[edition][0]+'»')
 });
 refresh();
 prepare(base,idx,920).then(buf=>{if(active()){rawBuf=buf;refresh()}})
  .catch(e=>{if(active())$('#evSheet span').textContent=e.message})
}
