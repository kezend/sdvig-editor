// The type inspector edits a private spread, then makes a single undo step.
function openFonts(){
 if(!buffer)return;
 const u=current(),side=focusSide,draft=clone(u);
 const part=side==null?draft:spreadParts(draft)[side];
 const inherited=part!==draft&&!part.local&&!eff(part.s)&&eff(draft.s);
 if(inherited){part.s=clone(draft.s);part.s.size=null}
 if(side!=null)part.local=true;
 const ds=part.s,source=typeSettings(ds);
 const leadRule=pageLead17(u,side??0);
 if(leadRule)ds.lead=leadRule.pct;
 const chosen=pagePoint(u,side??0);
 if(chosen>=8&&chosen<=30&&(side!=null||!u.spread||chosen===pagePoint(u,1)))ds.bodyPt=chosen;
 let exact=false,resetLead=false;
 const inp=buffer.input,z=Math.min(1,1080/Math.max(inp.canvas.width,inp.canvas.height));
 const thumb=canvas(inp.canvas.width*z,inp.canvas.height*z);
 thumb.getContext('2d').drawImage(inp.canvas,0,0,thumb.width,thumb.height);
 const mini={input:{...inp,canvas:thumb},under:buffer.under,cache:new Map()};
 let mode='head',frame=0;
 const isNew=ds.a>=31&&ds.mix<100||ds.b>=31&&ds.mix>0;
 const hasWord=isNew||ds.a===12&&ds.mix<100||ds.b===12&&ds.mix>0;
 const spreads=units.filter(root=>root.spread&&hasPicked(root));
 const scopes=[['here',side!=null?side?'Правая полоса':'Левая полоса':u.spread?'Текущий разворот':'Текущая страница'],...(pickedCount()?[['pick','Выбранные страницы · '+pickedFaces18()]]:[]),...(spreads.length?[['spreads','Выбранные развороты · '+spreads.length]]:[]),['book','Вся книга · '+pubIndex().faces.length]];
 const knob=(k,label,min,max,step=1)=>'<div class="readControl"><div class="row"><label for="tp-'+k+'">'+label+'</label><output></output></div><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" id="tp-'+k+'"></div>';
 const groups=[['Гротески',['Onest','Golos Text','Manrope','Geologica Auto','Montserrat','Unbounded']],['Моноширинные',['JetBrains Mono','Anonymous Pro','Sdvig Ribbon']],['Акцидентные',['Poiret One','Ysabeau SC','Sdvig Script']],['Антиквы',['Literata','Noto Serif Italic','Forum','Alice']]];
 function choices(){
  const local=customFamilies(),sections=local.length?[['Мои шрифты',local],...groups]:groups;
  return sections.map(([label,fonts])=>'<div class="tpGroup">'+label+'</div>'+fonts.map(f=>{
   const face=faceFor(f,400),name=escapeText(f);
   return '<button type="button" data-family="'+name+'" title="'+name+'"><span style="font:'+fontCSS(face,21)+'">'+(face.hasCyrillic===false?'Sdvig':'Сдвиг')+'</span><small>'+name+'</small></button>'
  }).join('')).join('')
 }
 showDialog('Типографика','<form id="typeForm"><div id="tpLeft"><div id="tpLive"><img alt="Набор на текущей странице"></div><div class="row"><div id="tpReport"></div><button class="link" type="button" id="tpReset">Сбросить</button></div>'+
  '<div class="row" id="tpPairRow"><label for="tpPair">Шрифтовая пара</label><select id="tpPair">'+opts([[-1,'Свой набор'],...typePairs.map((pair,i)=>[i,num(i+1)+'　'+pair.headFamily+' + '+pair.bodyFamily])],-1)+'</select></div>'+
  '<div id="tpApplies" role="group" aria-label="Что изменить"><span>Изменить</span>'+check('tpApplyHead','Заголовки')+check('tpApplyBody','Основной текст')+'</div>'+
  '<div id="tpBottom">'+select('tpScope','Применить к',scopes,'here')+'<button type="button" id="tpReview">Сравнить</button><button class="accent" type="submit" id="tpSubmit">Применить</button></div></div>'+
  '<div id="tpRight"><div class="switch" id="tpTabs"><button type="button" data-role="head">Заголовки</button><button type="button" data-role="body">Основной текст</button></div>'+
  fontPickerMarkup('tpUpload')+'<div class="tpGrid scroll">'+choices()+'</div><div id="tpDetail">'+
  '<div id="tpFaceLine" class="row"><strong></strong><select id="tpWeight" aria-label="Начертание"></select></div>'+
  '<div id="tpHead"><div class="row">'+(hasWord?'<input type="text" aria-label="Акцентное слово" id="tpWord" maxlength="24" placeholder="Слово из PDF">':'')+'<select id="tpCase" aria-label="Регистр"><option value="keep">Как в макете</option><option value="upper">ПРОПИСНЫЕ</option><option value="lower">строчные</option></select></div>'+
  knob('headScale','Масштаб',50,240)+knob('headSpace','Межбуквенное расстояние',-15,120)+knob('headTrack','Трекинг',-160,300,2)+knob('headTilt','Наклон',-55,55)+'</div>'+
  '<div id="tpBody">'+check('tpSafe','Сохранить читаемый текст',readingEnabled(ds))+knob('bodyPt','Кегль',8,30,.5)+knob('lead','Интерлиньяж',50,360)+'<p>Вручную заданный кегль сохраняется. Проверь, помещается ли текст в колонке.</p></div>'+
  '</div></div></form>',true);
 modal.classList.add('typeWindow');
 const pro=document.createElement('button');pro.id='proShortcut';pro.type='button';pro.textContent='Стили и оси';
 pro.title='Абзацные и символьные стили, вариативные шрифты, сетка';
 pro.onclick=()=>openProType();$('#dismiss').before(pro);
 const box=$('#typeForm'),live=$('#tpLive img'),weight=$('#tpWeight'),list=$('.tpGrid'),safe=$('#tpSafe'),word=$('#tpWord');
 const fields=['headScale','headSpace','headTrack','headTilt','bodyPt','lead'];
 // These are separate opt-in patches. Keep the user's inputs even while
 // a role is off, but preview and commit exactly the same set of keys.
 const marked={head:$('#tpApplyHead'),body:$('#tpApplyBody')};
 const roles=['head','body'],edits={head:new Set(),body:new Set()};
 function touch(role,...keys){
  marked[role].checked=true;
  for(const k of keys)edits[role].add(k)
 }
 function changeFace(role){
  const key=role==='head'?'applyHead':'applyBody';
  ds[key]=true;touch(role,role+'Family',role+'Weight',key)
 }
 function patch(){
  const values={};
  for(const role of roles)if(marked[role].checked){
   for(const k of edits[role])values[k]=ds[k]
  }
  return values
 }
 function apply(target,which,values){
  if(typeof isUnitLocked==='function'&&isUnitLocked(target))return;
  if(exact&&values.bodyPt)manualBodyPoint13(target,which,values.bodyPt);
  if(values.lead!=null)applyPageLead17(target,which,resetLead?null:values.lead);
  if(Object.keys(values).every(k=>k==='lead'||exact&&k==='bodyPt'))return;
  const halves=spreadParts(target);
  if(which!=null){
   const child=halves?.[which];if(!child)return;
   if(!child.local&&eff(target.s)&&!eff(child.s)){
    child.s=clone(target.s);child.s.size=null
   }
   Object.assign(child.s,values);child.local=true
  }else{
   Object.assign(target.s,values);
   for(const c of halves||[])Object.assign(c.s,values)
  }
 }
 function redraw(){
  $('#tpPair').value=String(typePairs.findIndex(pair=>Object.keys(pair).every(k=>ds[k]===pair[k])));
  const values=patch(),active=Object.keys(values).length>0;
  $('#tpReview').disabled=$('#tpSubmit').disabled=!active;
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>{
   if(!box.isConnected||!modal.open)return;
   try{
    const preview=clone(u),scope=$('#tpScope').value;
    const previewSide=scope==='here'?side:scope==='pick'?selectedJobs().find(job=>job.u===u)?.side:null;
    if(active)apply(preview,previewSide,values);
    const im=material(mini,preview,1320);
    live.src=jpegThumb(im,1320,1160);
    let reports=(mini.readReport||[]).filter(r=>side==null||side===r.side);
    const sizes=reports.map(r=>r.pt?r.pt.toFixed(1).replace(/\.0$/,'')+' пт':'нет текста').join(' / ');
    const faces=roles.filter(role=>marked[role].checked).map(role=>ds[role+'Family']);
    const sample=scope==='pick'&&!hasPicked(u)||scope==='spreads'&&!spreads.includes(u);
    const hint=!active?(faultDepth(ds)&&!ds.applyHead&&ds.headFamily==='Onest'?'Акцент пресета · Literata. Выбери шрифт, чтобы заменить его.':'Выбери шрифт или отметь, что изменить'):!inp.lines?.length&&!eff(ds)?'В PDF нет текстового слоя':
     (sample?'Образец  ·  ':'')+faces.join('   /   ')+(sizes&&marked.body.checked?'   ·   '+sizes:'');
    $('#tpReport').textContent=hint
   }catch(e){failure(e)}
  })
 }
 function showKnob(k){
  const el=$('#tp-'+k);el.value=ds[k];rangeFill(el);
  el.parentElement.querySelector('output').textContent=ds[k]+({headScale:'%',headSpace:'%',headTrack:' ‰',headTilt:'°',bodyPt:' пт',lead:'%'})[k]
 }
 function show(scroll=false){
  $$('#tpTabs [data-role]').forEach(b=>b.classList.toggle('chosen',b.dataset.role===mode));
  $('#tpReset').textContent=mode==='head'?'Сбросить заголовки':'Сбросить основной текст';
  const f=ds[mode+'Family'],w=ds[mode+'Weight'];
  const variants=typeFiles.filter(t=>t.family===f).sort((a,b)=>a.weight-b.weight);
  $('#tpUpload span').textContent=mode==='head'?'Загрузить для заголовков':'Загрузить для текста';
  weight.innerHTML=opts([...(mode==='head'?[[0,'Как в пресете']]:[]),...variants.map(t=>[t.weight,fontWeightName(t)])],w?faceFor(f,w).weight:0);
  $('#tpFaceLine strong').textContent=f;
  $$('#tpRight [data-family]').forEach(b=>{
   const active=b.dataset.family===f;b.classList.toggle('chosen',active);b.setAttribute('aria-pressed',String(active));
   if(active&&scroll&&b.scrollIntoView)b.scrollIntoView({block:'nearest'})
  });
  $('#tpHead').hidden=mode!=='head';$('#tpBody').hidden=mode!=='body';
  fields.forEach(showKnob);safe.checked=readingEnabled(ds);$('#tpCase').value=ds.headCase;
  if(word)word.value=ds.headWord||'';
  redraw()
 }
 for(const role of roles)marked[role].onchange=()=>{
  if(marked[role].checked&&!edits[role].size)changeFace(role);
  redraw()
 };
 $('#tpScope').onchange=redraw;
 $('#tpPair').onchange=e=>{
  const pair=typePairs[Number(e.target.value)];
  for(const role of roles){
   const flag=role==='head'?'applyHead':'applyBody';
   for(const k of [role+'Family',role+'Weight'])ds[k]=(pair||source)[k];
   if(pair)changeFace(role);
   else{
    for(const k of [role+'Family',role+'Weight',flag])edits[role].delete(k);
    marked[role].checked=edits[role].size>0
   }
  }
  show(true)
 };
 $$('#tpTabs [data-role]').forEach(b=>b.onclick=()=>{mode=b.dataset.role;show(true)});
 function wireChoices(){
  $$('#tpRight [data-family]').forEach(b=>b.onclick=()=>{
   ds[mode+'Family']=b.dataset.family;
   if(ds[mode+'Weight'])ds[mode+'Weight']=faceFor(b.dataset.family,ds[mode+'Weight']).weight;
   changeFace(mode);show()
  })
 }
 wireChoices();
 bindFontPicker('tpUpload',()=>mode,(face,role)=>{
  ds[role+'Family']=face.family;ds[role+'Weight']=face.weight;
  changeFace(role);mode=role;
  list.innerHTML=choices();wireChoices();list.scrollTop=0;show()
 });
 weight.onchange=()=>{ds[mode+'Weight']=+weight.value;changeFace(mode);redraw()};
 $('#tpCase').onchange=e=>{ds.headCase=e.target.value;touch('head','headCase');redraw()};
 if(word)word.oninput=()=>{ds.headWord=word.value.trim();touch('head','headWord');redraw()};
 safe.onchange=()=>{ds.read=safe.checked?(ds.readLast||'cut'):'off';touch('body','read');redraw()};
 fields.forEach(k=>$('#tp-'+k).oninput=e=>{
  ds[k]=+e.target.value;
  if(k==='bodyPt'){exact=true;touch('body',k)}
  else if(k==='lead'){
   resetLead=false;touch('body',k)
  }else touch('head',k);
  showKnob(k);redraw()
 });
 click('#tpReset',()=>{
  if(mode==='body'){exact=false;resetLead=true}
  const defaults={...typeDefaults,headSpace:0,bodyPt:isNew?18:13,lead:124,read:'auto'};
  const keys=mode==='head'?['headScale','headSpace','headTrack','headTilt','headCase']:['bodyPt','lead','read'];
  for(const k of [mode+'Family',mode+'Weight',...keys])ds[k]=defaults[k];
  changeFace(mode);touch(mode,...keys);list.scrollTop=0;show()
 });
 const fontTargets=scope=>scope==='here'?[{u,side}]:scope==='pick'?selectedJobs():(scope==='spreads'?spreads:units).map(u=>({u}));
 $('#tpReview').onclick=()=>{
  const values=patch(),byUnit=new Map(fontTargets($('#tpScope').value).map(j=>[j.u,j.side]));
  if(!Object.keys(values).length)return;
  openBulk11({title:'Типографика',indices:units.flatMap((root,i)=>byUnit.has(root)?[i]:[]),
   transform:(draft,i)=>apply(draft,byUnit.get(units[i]),values)})
 };
 box.onsubmit=e=>{
  e.preventDefault();cancelAnimationFrame(frame);
  const scope=$('#tpScope').value,values=patch();
  if(!Object.keys(values).length)return;
  const jobs=fontTargets(scope);
  if(!jobs.length)return;
  if(typeof isUnitLocked==='function'&&jobs.every(job=>isUnitLocked(job.u))){$('#tpReport').textContent='Сначала сними защиту листа';return}
  if(jobs.length>1&&typeof versionCheckpoint==='function')versionCheckpoint('Массовые правки');
  record();
  for(const job of jobs)apply(job.u,job.side,values);
  modal.close();focusHash=focusSignature(st());sideUI();renderControls();mixStrip();requestPaint();
  if(scope!=='here')renderList()
 };
 show(true)
}
click('#typeButton',openFonts);
