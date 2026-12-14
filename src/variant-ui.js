// A positive key belongs to an explicit roll. Missing means inherit on a
// shared spread; zero means this side has explicitly returned to its preset.
function classicSettings(s){
 if(s.variant==null)return s;
 const copy={...s};delete copy.variant;delete copy.shapeMode;delete copy.typeRoll16;return copy
}
function clearTreeSelection(u){
 if(!u)return;
 delete u.alt;
 if(u.tree)u.tree.active=0
}
function clearPresetVariation(u){
 clearTreeSelection(u);
 delete u.s.variant;delete u.s.shapeMode;delete u.s.typeRoll16;
 for(const c of spreadParts(u)||[]){clearTreeSelection(c);delete c.s.variant;delete c.s.typeRoll16;delete c.s.shapeMode}
}
function hasLayoutVariant(u,side){
 const filtered=formSides21(u,side);
 if(filtered.length)return filtered.some(j=>filter21(u,j).turn);
 if(u.photoFocus?.pages&&inPhoto19(u,side))return photoChanged19(u,side);
 if(!u.prev)return !!u.s.variant;
 if(side===0||side===1){
  const c=u.prev[side];
  return !!(c.s.variant??(sideVisible(u,c)?0:u.s.variant))
 }
 return hasLayoutVariant(u,0)||hasLayoutVariant(u,1)
}
function shuffleGalleryScope(){
 return pickedCount()?selectedJobs():units.map((u,i)=>({u,i}))
}
function restoreLayouts(jobs){
 if(opening||modal.open)return;
 const targets=jobs.filter(({u,side})=>(typeof isUnitLocked!=='function'||!isUnitLocked(u))&&hasLayoutVariant(u,side));
 if(!targets.length)return;
 if(jobs.length>1&&typeof versionCheckpoint==='function')versionCheckpoint('Массовые правки');
 record();
 for(const {u,side} of targets){
  const filtered=formSides21(u,side);
  if(filtered.length){
   for(const j of filtered)rollFilter21(u,j,true);
   continue
  }
  if(u.photoFocus?.pages&&inPhoto19(u,side)){
   u.photoFocus.pages=u.photoFocus.pages.map((p,j)=>p&&(side==null||side===j)?photoDraw19(p,p.form,true):p);
   continue
  }
  if(u.prev&&(side===0||side===1)){
   const c=u.prev[side];
   if(!sideVisible(u,c)&&u.s.variant)c.s.variant=0;
   else delete c.s.variant;
   delete c.s.typeRoll16;delete c.s.shapeMode;
   if(!hasLayoutVariant(u))clearPresetVariation(u)
  }else clearPresetVariation(u)
 }
 if(view==='edit'){
  focusHash=focusSignature(st());
  sideUI();syncKeep();mixStrip();requestPaint()
 }else if(modifiedOnly&&targets.some(({u})=>!changed(u))){
  gallery()
 }else refreshShuffleCards(new Set(targets.map(t=>t.i)));
 notify('Исходная композиция восстановлена. Смелость и правки сохранены.')
}

// One reversible layout draw. Only the variation key changes; artwork seed,
// slider values, custom typography, local overrides and picks remain intact.
let rollMode='book';
function syncRollTools(){
 const label=$('#rollName');
 if(!label||!current())return;
 const unit=treePrepare(current());
 const leaf=focusSide==null?null:spreadParts(unit)?.[focusSide];
 const state=leaf&&(sideVisible(unit,leaf)||leaf.s.variant!=null&&!unit.alt)?leaf.s:unit.s;
 const photo=inPhoto19(current(),focusSide);
 const filtered=formSides21(current(),focusSide);
 const name=filtered.length||photo?'':randomFormName(state);
 label.textContent=name;label.hidden=!name;label.title='Сейчас · '+name;
 $('#extraFault').hidden=!!filtered.length||photo||rollShape(state,'book')!=='fault';
 $('#rollMode').value=rollMode
}
$('#rollMode').onchange=e=>{rollMode=e.target.value;syncRollTools()};
function nextLayoutVariant(previous){
 // Walk the complete set with a coprime step. A new run starts at a
 // random position, with an independent seed for details at every step.
 const size=bookPatterns.length;
 const i=previous?(previous-1+5)%size:Math.floor(Math.random()*size);
 return (1+Math.floor(Math.random()*(Math.floor(0x7fffffff/size)-1)))*size+i+1
}
function syncShuffleScope(u){
 syncRollTools();syncInkTools();
 const photo=inPhoto19(u,focusSide);
 const filtered=u?formSides21(u,focusSide):[];
 const counter=$('#filterTurn21'),restore=$('#restoreLayout');
 $('#rollMode').hidden=!!filtered.length;
 counter.hidden=!filtered.length;
 if($('#treeQuick'))$('#treeQuick').hidden=!!filtered.length;
 if(filtered.length){
  const values=filtered.map(j=>filter21(u,j));
  const options=values.map(v=>v.form==='shift'?shiftPosition21(v)+' мм':'Вариант '+((v.turn||0)%6+1)+' / 6');
  counter.textContent=options[0]===options.at(-1)?options[0]:'Две страницы'
 }
 const parent=$(filtered.length?'.rollChoice':'.rollRestore12');
 if(restore.parentNode!==parent)parent.appendChild(restore);
 const wide=!filtered.length&&!photo&&!!(u?.spread&&!u.prev&&focusSide!=null);
 const btn=$('#shuffleLayout');
 $('#restoreLayout').hidden=!u||!hasLayoutVariant(u,focusSide);
 $('#restoreLayout').title=filtered.length?'Вернуть первый вариант композиции':photo?'Вернуть начальную композицию фото на выбранных страницах':'Вернуть вёрстку пресета и сохранить смелость и правки';
 btn.classList.toggle('wideAction',wide);
 btn.querySelector('span').textContent=wide?'Рандом всего листа':'Рандом';
 btn.title=filtered.length?'Другой вариант выбранной композиции · Shift + R':photo?'Сменить композицию фото на выбранных страницах · Shift + R':wide?'Одна страница PDF. Для раздельной вёрстки открой «Страница» → «Страницы и развороты».':'Перестроить текст и графику с той же смелостью · Shift + R'
}
function shuffleCardButton(i,u){
 const target=u.spread?'разворот':'страницу';
 const label='Рандом · '+target+' '+leafLabel(i);
 return '<button class="icon shuffleCard" type="button" data-shuffle-page="'+i+'" aria-label="'+label+'" title="Новая композиция · '+leafLabel(i)+' · сохранить смелость">'+icon('shuffle',15)+'</button>'
}
function syncShuffleBook(count){
 const btn=$('#shuffleBook');
 if(!btn)return;
 btn.disabled=false;
 const reset=$('#restoreBookLayout');
 reset.disabled=false;
 reset.hidden=!shuffleGalleryScope().some(({u,side})=>hasLayoutVariant(u,side));
 reset.title=(count?'Вернуть исходную вёрстку выбранных страниц':'Вернуть исходную вёрстку всей книги')+' без потери правок';
 btn.querySelector('span').textContent='Рандом · '+(count?count+' стр.':'вся книга');
 btn.title=(count?'Изменить вёрстку выбранных страниц':'Изменить вёрстку всей книги')+' и сохранить смелость каждой страницы'
}
function bindShuffleGallery(){
 click('#bookInks',()=>pageColorDialog(true));
 $('#rollBook').onchange=e=>{rollMode=e.target.value;syncRollTools()};
 click('#shuffleBook',()=>shuffleLayouts(shuffleGalleryScope()));
 click('#restoreBookLayout',()=>restoreLayouts(shuffleGalleryScope()));
 $$('[data-shuffle-page]').forEach(b=>b.onclick=()=>{
  const i=+b.dataset.shufflePage;
  shuffleLayouts([{u:units[i],i}])
 })
}
// Preserve scroll, focus and pending renders of all unaffected pages. Replace
// a visible card's job, keeping its old image until the new one has decoded.
function refreshShuffleCards(indices){
 if(view!=='grid')return;
 syncShuffleBook(pickedCount());
 const wall=$('#wall');
 for(const i of indices){
  const img=wall.querySelector('img[data-pos="'+i+'"]');
  if(!img)continue;
  const amount=img.parentElement.nextElementSibling.querySelector('.amount');
  const label=levelName(units[i]);
  if(amount){amount.textContent=label;amount.hidden=!label}
  const prev=miniVisible.get(img);if(!prev)continue;
  prev.controller?.abort();
  const job={el:img,u:units[i],i,ver:prev.ver,url:prev.url,edge:0};
  miniVisible.set(img,job);queueMini(job)
 }
 thumbnailQueue=thumbnailQueue.filter(miniLive);miniQueue()
}
function shuffleLayouts(jobs,extra=false){
 if(opening||modal.open||!jobs.length)return;
 const total=jobs.length;
 if(typeof isUnitLocked==='function')jobs=jobs.filter(({u})=>!isUnitLocked(u));
 if(!jobs.length)return notify('Сначала сними защиту выбранных листов');
 const affected=new Set(),draws=[];
 let frozen=0,turned=0;
 for(const {u,i,side} of jobs){
  const filtered=formSides21(u,side);
  if(filtered.length){
   for(const j of filtered){
    const source=pageStyle(u,j);
    if(!source.power){frozen++;continue}
    draws.push({source,u,filter:j});affected.add(i);turned++
   }
   continue
  }
  // A gallery roll must not move photos or copy through the spine either.
  if(u.photoFocus?.pages&&inPhoto19(u,side)){
   for(const [j,mode] of u.photoFocus.pages.entries()){
    if(!mode||side!=null&&side!==j)continue;
    const source=pageStyle(u,j);
    if(!source.power){frozen++;continue}
    draws.push({source,u,photo:j});affected.add(i);turned++
   }
   continue
  }
  const children=u.prev,partial=side===0||side===1;
  const inherited=[],independent=[];
  const facing=partial&&children&&view==='edit'&&u===current()&&buffer?
   liveScene(u,buffer)?.readFrames16?.[1-side]:undefined;
  if(children){
   children.forEach((child,j)=>{
    if(partial&&j!==side)return;
    if(sideVisible(u,child))independent.push(child.s);
    else inherited.push(child.s)
   })
  }
  const assign=(source,targets,count)=>{
   if(!source.power){frozen+=count;return}
   draws.push({source,targets,u,facing});affected.add(i);turned+=count
  };
  if(!children)assign(u.s,[u.s],1);
  else{
   if(inherited.length){
    // A selected half can vary without severing its link to the spread.
    // When rerolling both, also refresh any previous half-only key.
    const targets=partial?inherited:[u.s,...inherited.filter(s=>s.variant!=null)];
    assign(u.s,targets,inherited.length)
   }
   for(const s of independent)assign(s,[s],1)
  }
 }
 if(!draws.length){notify('При смелости 0% сохраняется оригинал. Увеличь смелость, чтобы изменить вёрстку.');return}
 if(total>1&&typeof versionCheckpoint==='function')versionCheckpoint('Массовые правки');
 record();
 for(const {u,i,side} of jobs)if(affected.has(i)&&!formSides21(u,side).length&&!(u.photoFocus?.pages&&inPhoto19(u,side))){
  if(u.prev&&(side===0||side===1))clearTreeSelection(u.prev[side]);
  else{
   clearTreeSelection(u);
   for(const leaf of spreadParts(u)||[])clearTreeSelection(leaf)
  }
 }
 let last=0;
 for(const {source,targets,u,facing,photo,filter} of draws){
  if(filter!=null){rollFilter21(u,filter);continue}
  if(photo!=null){
   const mode=u.photoFocus.pages[photo];
   u.photoFocus.pages[photo]=photoDraw19(mode,mode.form??(photo?3:0));continue
  }
  // A fresh batch visits all the grids before repeating. Re-rolling an
  // individual page also steps away from its current grid.
  const old=targets[0].variant??source.variant;
  const preset=rollShape(source,rollMode);
  const mode=extra&&preset==='fault'?'faultExtra':extra&&preset==='faultBlocks'?'faultExtraBlocks':preset;
  const native=preset==='fault'||preset==='faultBlocks';
  const prior=targets[0].variant!=null?targets[0]:source;
  let key=native?nextFaultSheet(old,last,!!old&&prior.shapeMode!==mode):nextLayoutVariant(old||last);
  if(!native&&last&&(key-1)%bookPatterns.length===(last-1)%bookPatterns.length)key=nextLayoutVariant(key);
  last=key;
  const points=[0,1].map(j=>pagePoint(u,j));
  for(const s of targets){s.variant=key;s.shapeMode=mode;s.typeRoll16={key,points,facing}}
 }
 if(view==='edit'){
  // Avoid noteStyle resetting the independent half of a spread.
  focusHash=focusSignature(st());
  sideUI();syncKeep();mixStrip();requestPaint()
 }else refreshShuffleCards(affected);
 const levels=new Set(draws.map(d=>d.source.power));
 const held=levels.size===1?'Смелость '+draws[0].source.power+'%':'Смелость сохранена';
 const result=jobs.length===1?(draws[0].filter!=null?'Новый вариант · '+forms21[filter21(draws[0].u,draws[0].filter).form]:draws[0].photo!=null?'Новая фотокомпозиция':randomFormName(draws[0].targets[0])||'Новая вёрстка'):'Изменено страниц · '+turned;
 notify(result+'  ·  '+held+(total!==jobs.length?'  ·  Защищено · '+(total-jobs.length):'')+(frozen?'  ·  При 0% без изменений':'')+'  ·  Отменить ⌘Z')
}
click('#extraFault',()=>{
 if(!buffer||view!=='edit'||objectMode)return;
 shuffleLayouts([{u:current(),i:index,side:focusSide}],true)
});
click('#shuffleLayout',()=>{
 if(!buffer||view!=='edit'||objectMode)return;
 if(!photoRoll19())shuffleLayouts([{u:current(),i:index,side:focusSide}])
});
click('#restoreLayout',()=>{
 if(!buffer||view!=='edit'||objectMode)return;
 if(!photoRoll19(true))restoreLayouts([{u:current(),i:index,side:focusSide}])
});
