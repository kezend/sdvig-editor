function syncKeep(){
 const s=st(),check=$('#keepPage'),branch=mainPath(s);
 $('#flowChoice').hidden=hasMix12(s)||!(s.keep||branch);
 $$('[data-flow]').forEach(el=>el.classList.toggle('chosen',(s.flow||'preset')===el.dataset.flow));
 check.checked=s.keep||!!branch||hasMix12(s);check.disabled=!!branch||hasMix12(s);
 $('#mapSetup').textContent=branch?'Настроить метафору':'Метафоры';
 $('#mapSetup').title=branch?paths[branch-39][1]:'Открыть направления · '+catalogPaths.length
}
$('#keepPage').onchange=e=>{record();st().keep=e.target.checked;if(!st().keep)notify('Свободный коллаж может свести часть оформления в изображение. Для правки текста включи «Все элементы PDF».');renderControls();requestPaint()};
click('#mapSetup',()=>{
 if(!buffer)return;
 const f=focusInput(),u=sideTarget()||current(),draft=clone(u),s=draft.s;
 const rows=[['power','Смелость'],['mapWarp','Деформация листа'],['mapType','Ритм строк'],['mapDensity','Плотность'],['mapGrid','Сетка'],['mapRoute','Связи'],['mapScale','Масштаб'],['mapX','Опорная точка по X'],['mapY','Опорная точка по Y']];
 const newNames={mapWarp:'Сдвиг блоков',mapType:'Ритм строк',mapDensity:'Плотность набора',mapGrid:'Ширина полей',mapRoute:'Пометки и связи',mapScale:'Масштаб фото',mapX:'Ось по X',mapY:'Ось по Y'};
 const typeNames={mapWarp:'Ход каретки',mapType:'Отступы строк',mapDensity:'Плотность набора',mapGrid:'Ширина полей',mapRoute:'След ленты',mapScale:'Масштаб фото',mapX:'Ось по X',mapY:'Ось по Y'};
 const customNames={
  60:{mapRoute:'Нажим пера'},61:{mapRoute:'Размах росчерка'},
  62:{mapWarp:'Зазор между афишами',mapRoute:'Акцент афиш'},
  63:{mapRoute:'Просвет бумаги'},64:{mapType:'Ступени колонок',mapRoute:'Нумерация фото'},
  65:{mapRoute:'Плотность фото под текстом'},66:{mapRoute:'Линия и просвет фото'},
  67:typeNames
 };
 const modes=['Оттиск','Врезка','Сбой каретки'];
 const notes=['Снимок занимает середину полосы. Вокруг него проступает след ленты.','Строки огибают снимок и возвращаются к полной ширине под ним.','Каретка сдвигает начало фразы на несколько знаков. Заголовки становятся крупнее.'];
 let main=mainPath(s)||39;
 const optsPaths=catalogPaths.map(id=>[id,branchGroups[pathGroup(id)]+' · '+REFS[id][0]]);
 if(retiredReference(main))optsPaths.unshift(['','Текущий макет из проекта']);
 if(!mainPath(s)){clearPresetVariation(draft);Object.assign(s,recipe(40,s))}
 spreadParts(draft)?.forEach(a=>a.local=false);
 showDialog('Метафоры · '+catalogPaths.length,'<div class="branchPane"><div id="mapBoard"><div><img id="mapLive" alt="Разворот с выбранной метафорой" title="Нажми на лист, чтобы переместить опорную точку"></div><p id="mapNote"></p><div class="row"><button class="soft" id="mapReset">Сбросить</button><button class="soft" id="mapExpand">Серия страниц</button><button class="accent" id="mapApply">Применить</button></div></div>'+
 '<div id="mapSliders">'+select('mapKind','Принцип вёрстки',optsPaths,retiredReference(main)?'':main)+
 '<div id="carriageModes" hidden>'+modes.map((m,i)=>'<button type="button" data-mode="'+i+'">'+m+'</button>').join('')+'</div>'+
 rows.map(([k,l])=>'<label><span class="row"><span>'+l+'</span><output id="out-'+k+'"></output></span><input type="range" min="0" max="'+(['mapX','mapY'].includes(k)?100:200)+'" id="bc-'+k+'"></label>').join('')+
 '<div class="row inks"><label>Краска <input type="color" id="bc-mapInk"></label><label>Акцент <input type="color" id="bc-mapDot"></label></div></div></div>',true);
 modal.classList.add('branchModal');
 const img=$('#mapLive'),kind=$('#mapKind');
 const resize=(input,edge)=>{
  if(!input)return;
  const src=input.canvas,z=Math.min(1,edge/Math.max(src.width,src.height)),small=canvas(src.width*z,src.height*z);
  small.getContext('2d').drawImage(src,0,0,small.width,small.height);return {...input,canvas:small}
 };
 const reduced=edge=>({input:resize(f.input,edge),under:resize(f.under,edge),cache:new Map()});
 const full=reduced(1060),small=reduced(570);
 let frame,timeout;
 function draw(quick=false){
  cancelAnimationFrame(frame);clearTimeout(timeout);
  frame=requestAnimationFrame(()=>{
   if(!img.isConnected||!modal.open)return;
   const pic=material(quick?small:full,draft,quick?570:1060);
   img.src=pic.toDataURL('image/jpeg',.94)
  });
  if(quick)timeout=setTimeout(()=>draw(),170)
 }
 function sync(){
  const folio=pathGroup(main)===5,palette=folio?folioPalette(main):null;
  const chooser=$('#carriageModes');chooser.hidden=main!==67;
  for(const [i,b] of [...chooser.children].entries()){
   b.setAttribute('aria-pressed',i===Math.round(s.carriage||0)%3);
   b.onclick=()=>{clearPresetVariation(draft);s.carriage=i;sync()}
  }
  $('#bc-mapWarp').parentElement.hidden=!folio&&usesFrames(s);
  $('#bc-mapType').parentElement.hidden=!folio&&s.read==='on'&&usesFrames(s);
  for(const [k,label] of rows){
   const el=$('#bc-'+k);
   el.parentElement.querySelector('.row span').textContent=customNames[main]?.[k]||folio&&newNames[k]||label;
   el.value=s[k]??mapDefaults[k];rangeFill(el);
   $('#out-'+k).textContent=el.value+'%';
   el.oninput=()=>{s[k]=+el.value;rangeFill(el);$('#out-'+k).textContent=el.value+'%';draw(true)}
  }
  for(const k of ['mapInk','mapDot']){
   const el=$('#bc-'+k);
   el.value=s[k]||(palette?palette[k==='mapInk'?'ink':'accent']:mapDefaults[k]);
   el.oninput=()=>{s[k]=el.value;s.inkArt='';draw(true)}
  }
  $('#mapNote').textContent=main===67?notes[Math.round(s.carriage||0)%3]:paths[main-39][1]+(main===39?' Нажми на лист, чтобы задать точку.':'');
  draw()
 }
 if(retiredReference(main))kind.firstElementChild.disabled=true;
 kind.onchange=()=>{
  if(!catalogPaths.includes(+kind.value))return;
  main=+kind.value;clearPresetVariation(draft);
  Object.assign(s,recipe(main+1,s),{power:s.power||100});sync()
 };
 img.onclick=e=>{
  const r=img.getBoundingClientRect();if(!r.width)return;
  s.mapX=Math.round(100*clamp((e.clientX-r.left)/r.width));s.mapY=Math.round(100*clamp((e.clientY-r.top)/r.height));sync()
 };
 click('#mapReset',()=>{Object.assign(s,mapDefaults,{power:100});if(main!==39){s.mapInk='';s.mapDot=''}sync()});
 const apply=()=>{record();if(s.variant==null)clearPresetVariation(sideTarget()||current());Object.assign(st(),s);if(sideTarget())sideTarget().local=true;else spreadParts(current())?.forEach(a=>a.local=false);modal.close();renderControls();mixStrip();sideUI();requestPaint()};
 click('#mapApply',apply);
 click('#mapExpand',()=>openSeries(s));
 sync()
});
