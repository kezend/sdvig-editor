// Miniature spreads use the same left and right page as the full preview.
function readingIcon(mode){
 const rect=(x,y,w,h,color='currentColor')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+color+'"/>';
 const marks=[0,1].map(j=>{
  const x=j*23+2,y=j?4:9;
  let strokes='';
  if(mode==='ribbon')strokes+=rect(x,y,21,9);
  for(let i=0;i<(mode==='ribbon'?3:6);i++){
   const left=mode==='margin'?(j?12:1):mode==='steps'?(j?7:1)+(j?-1:1)*Math.floor(i/2)*3:mode==='cut'?(j?3:8):1.4;
   if(mode==='twins'){
    strokes+=rect(x+1,y+1+i*2.2+j*3,8.5,1.3)+rect(x+11,y+1+i*2.2+(1-j)*3,8.5,1.3);continue
   }
   if(mode==='arc'){
    const bend=6*Math.sin(i/5*Math.PI);
    strokes+=rect(x+1+(j?bend:6-bend),y+1+i*2.4,13,1.3);continue
   }
   const w=mode==='margin'?8:mode==='ribbon'?18:mode==='steps'?13:11;
   strokes+=rect(x+left,y+1.4+i*2.4,w-(i%3===2?3:0),1.3,mode==='ribbon'?'#fff':'currentColor')
  }
  return strokes
 }).join('');
 return '<svg viewBox="0 0 48 32" aria-hidden="true"><rect x="1" y="1" width="46" height="30" fill="white" rx="2"/>'+
  '<path opacity=".18" fill="currentColor" d="M2 4h13v6H8v19H4V10H2ZM31 3h6l-6 25h-6ZM39 13h7v15H36v-5h5v-5h-4Z"/>'+
  '<path d="M24 1v30" stroke="currentColor" opacity=".2"/>'+marks+'</svg>'
}
$('#readChoices').innerHTML=readingForms.map(([code,title,note])=>
 '<button type="button" data-read="'+code+'" aria-pressed="false" title="'+note+'">'+readingIcon(code)+title+'</button>').join('');
function hasLiveReading(u,buf){
 if(!buf?.input?.lines?.length||u.special)return false;
 if([u,...(spreadParts(u)||[])].some(l=>l.story?.some(t=>typeof t==='string')))return false;
 return !!(u.alt||u.s.variant||u.s.stack?.length||reflowId(u.s)===12||u.s.keep&&reflowId(u.s)||usesFrames(u.s)&&u.s.keep||u.s.flow==='warp'&&u.s.keep||layeredRead(u.s.read)||
  spreadParts(u)?.some(c=>c.local&&(c.s.variant||reflowId(c.s))))
}
function storeReading(u,side,mode,settings){
 const extra=settings?{bodyPt:settings.bodyPt,lead:settings.lead}:{};
 if(side!=null&&(layeredRead(mode)||mode==='off'&&layeredRead(readingStyle(u,side).read))){
  const parts=u.s.readSides?.slice()||[null,null];
  parts[side]={read:mode,...extra};u.s.readSides=parts;
  return
 }
 const set=s=>{
  if(layeredRead(mode)||mode==='on')s.readLast=mode;
  s.read=mode;Object.assign(s,extra);
  if(settings){s.syncSize=settings.syncSize;s.placement=settings.placement}
 };
 if(side!=null){
  const leaf=spreadParts(u)[side];
  if(!sideVisible(u,leaf))leaf.s={...clone(u.s),size:null};
  delete leaf.s.readSides;leaf.local=true;set(leaf.s);
  if(u.s.readSides)u.s.readSides[side]=null;
 }else{
  delete u.s.readSides;set(u.s);
  for(const c of spreadParts(u)||[])if(c.local)set(c.s)
 }
}
function chooseReading(mode){
 const u=current();
 if(!buffer||!u||isUnitLocked(u))return;
 record();storeReading(u,focusSide,mode);
 focusHash=focusSignature(st());mixStrip();syncReadUI();requestPaint();
 if(mode!=='off'&&!buffer.input.lines.length)notify('В PDF нет текстового слоя. Вставь текст в настройках читабельности.')
}
for(const b of $$('[data-read]'))b.onclick=()=>chooseReading(b.dataset.read);
const readingPt=n=>n.toFixed(1).replace(/\.0$/,'').replace('.',',')+' пт';
function updateReadingPanel(u,enabled,reports){
 const active=readingStyle(u,focusSide),panel=$('#readLayouts');
 const mixed=focusSide==null&&u.spread&&[0,1].some(j=>readingStyle(u,j).read!==active.read);
 const show=hasLiveReading(u,buffer);
 panel.hidden=!show||!enabled&&!mixed;
 $('#readToggle').indeterminate=!!mixed;
 for(const b of $$('[data-read]')){
  const chosen=layeredRead(active.read)?active.read:'on';
  b.setAttribute('aria-pressed',String(!mixed&&enabled&&chosen===b.dataset.read))
 }
 const label=$('#readSize'),pts=reports.filter(v=>v.mode).map(v=>v.pt);
 const min=Math.min(...pts),max=Math.max(...pts);
 label.textContent=mixed?'Разные режимы':!active.power?'Оригинал':!pts.length?(layeredRead(active.read)?'Нет свободного текста':'Упрощённая вёрстка'):
  (max-min>.1?'От ':'')+readingPt(min)+(min<active.bodyPt-.05&&reports.some(r=>r.mode&&!r.requested&&r.pt===min)?' · подгонка':'');
 label.classList.toggle('smallType',min<8);
 label.title=reports.filter(v=>v.mode).map(r=>(r.side==null?'':r.side?'Справа  ':'Слева  ')+readingPt(r.pt)+' · '+r.lines+' стр.').join('   ');
}
function syncReadUI(){
 if(!current())return;
 const s=readingStyle(current(),focusSide),enabled=readingEnabled(s);
 syncPointControls(current());
 syncPhotoFocus19();syncFilters21();
 $('#typeLabel').textContent=s.headFamily===s.bodyFamily?s.headFamily:s.headFamily+' / '+s.bodyFamily;
 $('#readToggle').checked=enabled;
 const root=current(),all=[root,...(spreadParts(root)||[])];
 const active=all.slice(1).filter(c=>sideVisible(root,c));
 const sources=active.length===2?active:[root,...active];
 const checks=sources.map(c=>root.s.glue??c.s.glue??(usesFrames(c.s)||readingEnabled(s)||!!c.textEdits?.length));
 const toggle=$('#glueToggle');
 toggle.checked=checks.every(Boolean);
 toggle.indeterminate=!toggle.checked&&checks.some(Boolean);
 $('#noDupToggle').checked=!!root.s.noDup;
 $('#noBands').setAttribute('aria-pressed',String(!!root.s.noPaperBands));
 $('#noBands').disabled=isUnitLocked(root);
 const reports=(buffer?.readReport||[]).filter(t=>focusSide==null||t.side===focusSide);
 let needs=reports.some(t=>t.empty||t.error);
 const pt=Math.min(...reports.map(t=>t.pt||99),s.bodyPt);
 updateReadingPanel(root,enabled,reports);
 $('#readLabel').textContent=layeredRead(s.read)?'Настроить':!enabled?'Настроить':!s.power?'Оригинал':needs?'Проверить':usesFrames(s)&&!reports.length?'Набор':keepSource(s)&&!reports.length?'В исходнике':pt.toFixed(1).replace(/\.0$/,'')+' пт';
 $('#readingBar').classList.toggle('reading',enabled);
 $('#openRead').title='Проверить порядок абзацев, настроить кегль и интерлиньяж'
}
// These switches always cover the complete open spread. They must not
// turn a linked leaf into a local layout or discard existing side overrides.
function setSheetCopy(key,value){
 if(!buffer)return;
 const u=current();record();
 for(const leaf of [u,...(spreadParts(u)||[])])leaf.s[key]=value;
 focusHash=focusSignature(st());syncReadUI();requestPaint()
}
$('#glueToggle').onchange=e=>setSheetCopy('glue',e.target.checked);
$('#noDupToggle').onchange=e=>setSheetCopy('noDup',e.target.checked);
$('#noBands').onclick=()=>{
 if(!current()||isUnitLocked(current()))return;
 setSheetCopy('noPaperBands',!st().noPaperBands)
};
$('#rollText').onclick=()=>{
 const style=readingStyle(current(),focusSide);
 const options=readingForms.filter(([id])=>id!==style.read);
 chooseReading(options[Math.floor(Math.random()*options.length)][0])
};
$('#readToggle').onchange=e=>{
 if(!buffer)return;
 const u=current(),s=readingStyle(u,focusSide);
 chooseReading(e.target.checked?(hasLiveReading(u,buffer)?s.readLast||'cut':'on'):'off')
};
function readHit(e){
 if(!buffer?.readReport?.length)return false;
 const r=holder.getBoundingClientRect(),x=(e.clientX-r.x)/r.width,y=(e.clientY-r.y)/r.height;
 const hit=buffer.readReport.find(o=>!o.mode&&o.areas.some(a=>x>=a.x&&y>=a.y&&x<=a.x+a.w&&y<=a.y+a.h));
 if(!hit)return false;
 if(objectMode)activateObjects(false);
 if(hit.override&&hit.side!=null)chooseSide(hit.side);
 openReading(hit.side??0);return true
}
function openReading(initial=0){
 if(typeof isUnitLocked==='function'&&isUnitLocked(current()))return notify('Сначала сними защиту листа');
 if(!buffer)return;
 const u=current(),draft=clone(u),body=getStories(buffer.input,draft),side=focusSide;
 let active=side??initial,frame=0;
 const ds={...readingStyle(draft,side)},live=hasLiveReading(u,buffer);
 const leadRule=pageLead17(u,side??0);
 if(leadRule)ds.lead=leadRule.pct;
 const chosen=pagePoint(u,side??0);
 if(chosen>=8&&chosen<=30&&(side!=null||!u.spread||chosen===pagePoint(u,1)))ds.bodyPt=chosen;
 let exact=false,leadTouched=false,layoutTouched=false;
 const defaultMode=readingEnabled(ds)?ds.read:live?ds.readLast||'cut':'on';
 // In frame mode the story editor is a view onto the same paragraph edits.
 // Never paint a second story over an already composed page.
 const flow=(usesFrames(ds)||live)&&buffer.input.lines.length&&!body.some(o=>o.custom);
 if(flow){
  const entries=textLeaves(draft,buffer);
  for(const [j,part] of body.entries()){
   const a=entries[j]||entries[0];
   const belongs=b=>entries.length>1||body.length===1||Number(b.x+b.w/2>=.5)===j;
   const paragraphs=a.blocks.filter(b=>b.role==='body'&&belongs(b));
   part.refs=paragraphs.map(b=>{
    const previous=a.leaf.textEdits?.find(e=>e.rows[0]===b.rows[0]);
    const text=previous?.lineCopy??previous?.text??joinBlockText(b.rows.map(k=>a.input.lines[k]));
    return {b,text,previous:previous?clone(previous):null,target:a.leaf}
   });
   part.source=part.refs.map(r=>r.text).join('\n\n')
  }
 }
 const input=buffer.input,scale=Math.min(1,1400/Math.max(input.canvas.width,input.canvas.height)),img=canvas(input.canvas.width*scale,input.canvas.height*scale);
 img.getContext('2d').drawImage(input.canvas,0,0,img.width,img.height);
 const mini={input:{...input,canvas:img},cache:new Map(),under:buffer.under};
 const knob=(id,label,min,max,step,val,unit)=>'<div class="readControl"><div class="row"><label for="'+id+'">'+label+'</label><output id="'+id+'Val">'+val+unit+'</output></div><input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'"></div>';
 showDialog('Основной текст','<form id="readingForm"><div id="readLeft"><div id="readPreview"><img alt="Предпросмотр вёрстки"></div>'+
   '<div id="readReport"></div><p id="readHelp">Колонки читаются сверху вниз. Внутри полосы текст продолжается в следующей колонке. Если места мало, редактор подбирает кегль.</p></div>'+
   '<div class="form" id="readRight">'+
   select('readMode','Композиция текста',[...(live?readingForms:[]),['on','Простой набор'],['auto','Как в пресете'],['off','Искажать вместе с макетом']],defaultMode)+
   select('placeBody','Расположение',[['auto','По форме макета'],['two','Две колонки'],['below','В нижней части'],['outside','У внешнего края'],['center','По центру']],ds.placement)+
   knob('bodyPt','Кегль',8,30,.5,ds.bodyPt,' пт')+knob('lead','Интерлиньяж',50,360,1,ds.lead,'%')+
   (body.length>1&&side==null?check('samePoint','Один кегль на развороте',ds.syncSize!==false):'')+
   '<div class="row"><h3>Порядок чтения</h3><button class="link" id="resetStory" type="button">Из PDF</button></div>'+
   (body.length>1?'<div class="switch" id="textSide"><button type="button" data-page="0">Левая</button><button type="button" data-page="1">Правая</button></div>':'')+
   '<textarea id="story" spellcheck="false" aria-label="Текст полосы" placeholder="Вставь текст, если PDF содержит скан или кривые"></textarea>'+
   '<p>Проверь порядок абзацев и переносы из PDF. Изменения текста останутся на этой странице.</p>'+
   '<button type="submit" class="accent">Применить</button></div></form>',true);
 modal.classList.add('readingDialog');
 const field=$('#story'),help=$('#readHelp'),simpleHelp=help.textContent;
 const restricted=!!u.pins?.length;
 if(restricted)field.insertAdjacentHTML('beforebegin','<p>На листе есть закреплённые элементы. Для правок отдельных абзацев открой «Слои».</p>');
 if(flow){
  $('#resetStory').textContent='До изменений';
  const ok=$('#samePoint');if(ok)ok.parentElement.hidden=true;
  $('#readRight p').textContent='Пустая строка отделяет абзацы. Для отдельной строки или заголовка нажми на текст на листе.'
 }
 function storyValue(){
  const {page,slot,source}=body[active];
  if(flow)return body[active].draftText??source;
  return page.story?.[slot]??source
 }
 function showSide(n){
  active=n;
  $$('[data-page]').forEach(b=>{b.classList.toggle('chosen',+b.dataset.page===n);b.disabled=side!=null&&side!==+b.dataset.page});
  field.value=storyValue();field.scrollTop=0;
  if(restricted){field.disabled=true;$('#resetStory').disabled=true;return}
  if(flow){
   field.disabled=!body[active].refs.length;
   field.placeholder=field.disabled?'Здесь только заголовки, подписи или изображения.':'Основной текст';
   $('#resetStory').disabled=field.disabled
  }
 }
 function update(){
  if($('#samePoint'))ds.syncSize=$('#samePoint').checked;
  ds.read=$('#readMode').value;ds.placement=$('#placeBody').value;
  const lead=$('#lead');
  ds.bodyPt=+$('#bodyPt').value;ds.lead=+lead.value;
  for(const id of ['bodyPt','lead']){
   rangeFill($('#'+id));$('#'+id+'Val').textContent=ds[id]+(id==='lead'?'%':' пт')
  }
  const shape=readingForms.find(([v])=>v===ds.read);
  $('#placeBody').parentElement.hidden=!!shape;
  help.textContent=shape?shape[2]+' Интерлиньяж считается от итогового кегля. Проверь, помещаются ли строки.':simpleHelp;
  if($('#samePoint'))$('#samePoint').parentElement.hidden=flow&&!shape;
  draft.s=clone(u.s);
  for(const [j,l] of (spreadParts(draft)||[]).entries()){
   const source=spreadParts(u)[j];l.s=clone(source.s);l.local=source.local
  }
  if(!leadTouched||layoutTouched)storeReading(draft,side,ds.read,ds);
  if(leadTouched)applyPageLead17(draft,side,ds.lead);
  if(exact){
   manualBodyPoint13(draft,side,ds.bodyPt);
   help.textContent='Задан точный кегль. Проверь, помещаются ли строки. Снять фиксацию можно в разделе «Один кегль».'
  }
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>{
   if(!modal.open||!field.isConnected)return;
   try{
    const c=material(mini,draft,1400);
    $('#readPreview img').src=jpegThumb(c,1360,1190);
    if(shape){
     const actual=(mini.readReport||[]).filter(q=>q.mode&&(side==null||q.side===side));
     $('#readReport').innerHTML=actual.map(r=>'<div class="row"><b>'+(r.side==null?'Текст':r.side?'Справа':'Слева')+'</b><span>'+r.lines+' стр.　'+readingPt(r.pt)+(r.pt<8?' · мелкий набор':!r.requested&&r.pt<ds.bodyPt-.05?' · подгонка':'')+'</span></div>').join('')||
      (ds.power?'Нет свободных строк для перенабора.':'При смелости 0% виден исходник.');
     return
    }
    if(flow){
     const scene=liveScene(draft,mini);
     const rows=(scene?.items||sourceEdition(draft,mini).input.lines).filter(q=>q.role==='body'&&q.px&&(side==null||q.side===side));
     const size=Math.min(...rows.map(q=>q.px*(scene?.h||baseSize(u).h)));
     $('#readReport').textContent=rows.length?'Строк основного текста · '+rows.length+'   /   Кегль от '+size.toFixed(1)+' пт':'На странице нет основного текста';
     return
    }
    const reports=(mini.readReport||[]).filter(t=>side==null||t.side===side);
    $('#readReport').innerHTML=reports.map(r=>{
     const title=r.side==null?'Текст':r.side?'Справа':'Слева';
     return '<div class="row"><b>'+title+'</b><span>'+ (r.error?'Текст не поместился':r.empty?'Вставь текст вручную':r.words+' сл.　'+r.pt.toFixed(1)+' пт'+(r.pt<8?' · мелкий набор':r.expanded?' · поле расширено':''))+'</span></div>'
    }).join('')||'<p>'+(!ds.power?'При смелости 0% виден исходник.':'Основной текст меняется вместе с макетом.')+'</p>'
   }catch(e){failure(e)}
  })
 }
 const layout=()=>{layoutTouched=true;update()};
 if($('#samePoint'))$('#samePoint').onchange=layout;
 for(const id of ['readMode','placeBody'])$('#'+id).oninput=$('#'+id).onchange=layout;
 $('#lead').oninput=$('#lead').onchange=()=>{leadTouched=true;update()};
 $('#bodyPt').oninput=$('#bodyPt').onchange=()=>{exact=true;layout()};
 $$('[data-page]').forEach(b=>b.onclick=()=>showSide(+b.dataset.page));
 field.oninput=()=>{
  const {page,slot,source}=body[active];
  if(flow){
   const part=body[active],refs=part.refs;
   part.draftText=field.value;
   const values=field.value.split(/\n[\t ]*\n+/u);
   refs.forEach(({b,previous,target,text},j)=>{
    const value=j===refs.length-1?values.slice(j).join('\n\n'):values[j]??'';
    const items=(target.textEdits||[]).filter(e=>e.rows[0]!==b.rows[0]);
    if(value===text){if(previous)items.push(previous)}
    else{
     const item={...(previous||{}),role:b.role,rows:b.rows.slice(),text:value};
     delete item.lines;delete item.lineCopy;items.push(item)
    }
    if(items.length)target.textEdits=items;else delete target.textEdits
   })
  }else{page.story??=[];page.story[slot]=field.value===source?null:field.value}
  if(!layeredRead($('#readMode').value))$('#readMode').value='on';update()
 };
 click('#resetStory',()=>{field.value=body[active].source;field.oninput()});
 showSide(active);update();
 $('#readingForm').onsubmit=e=>{
  e.preventDefault();cancelAnimationFrame(frame);record();
  units[index]=draft;modal.close();focusHash=focusSignature(st());sideUI();
  renderControls();mixStrip();requestPaint()
 }
}
click('#openRead',()=>openReading());

