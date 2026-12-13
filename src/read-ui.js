function syncReadUI(){
 if(!current())return;
 const s=st(),enabled=readingOn(s);
 $('#typeLabel').textContent=s.headFamily===s.bodyFamily?s.headFamily:s.headFamily+' / '+s.bodyFamily;
 $('#readToggle').checked=enabled;
 const root=current(),all=[root,...(spreadParts(root)||[])];
 const active=all.slice(1).filter(c=>sideVisible(root,c));
 const sources=active.length===2?active:[root,...active];
 const checks=sources.map(c=>c.s.glue??(usesFrames(c.s)||readingOn(c.s)||!!c.textEdits?.length));
 const toggle=$('#glueToggle');
 toggle.checked=checks.every(Boolean);
 toggle.indeterminate=!toggle.checked&&checks.some(Boolean);
 $('#noDupToggle').checked=!!root.s.noDup;
 const reports=(buffer?.readReport||[]).filter(t=>focusSide==null||t.side===focusSide);
 let needs=reports.some(t=>t.empty||t.error);
 const pt=Math.min(...reports.map(t=>t.pt||99),s.bodyPt);
 $('#readLabel').textContent=!enabled?'Настроить':!s.power?'Оригинал':needs?'Проверить':usesFrames(s)&&!reports.length?'Набор':keepSource(s)&&!reports.length?'В исходнике':pt.toFixed(1).replace(/\.0$/,'')+' пт';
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
$('#readToggle').onchange=e=>{
 if(!buffer)return;
 record();st().read=e.target.checked?'on':'off';mixStrip();requestPaint();syncReadUI();
 if(e.target.checked&&!getStories(buffer.input,current()).some(a=>a.paragraphs.length))notify('В PDF нет текстового слоя. Вставь текст в настройках читабельности.')
};
function readHit(e){
 if(!buffer?.readReport?.length)return false;
 const r=holder.getBoundingClientRect(),x=(e.clientX-r.x)/r.width,y=(e.clientY-r.y)/r.height;
 const hit=buffer.readReport.find(o=>o.areas.some(a=>x>=a.x&&y>=a.y&&x<=a.x+a.w&&y<=a.y+a.h));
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
 const target=side===null?draft:spreadParts(draft)[side],ds=target.s;
 // In frame mode the story editor is a view onto the same paragraph edits.
 // Never paint a second story over an already composed page.
 const flow=usesFrames(ds)&&buffer.input.lines.length&&!body.some(o=>o.custom);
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
   '<div id="readReport"></div><p>Колонки читаются сверху вниз. Внутри полосы текст продолжается в следующей колонке. Если места мало, редактор подбирает кегль.</p></div>'+
   '<div class="form" id="readRight">'+
   select('readMode','Читабельность',[['on','Сохранить весь текст'],['auto','Как в пресете'],['off','Искажать вместе с макетом']],readingOn(ds)?ds.read:'on')+
   select('placeBody','Расположение',[['auto','По форме макета'],['two','Две колонки'],['below','В нижней части'],['outside','У внешнего края'],['center','По центру']],ds.placement)+
   knob('bodyPt','Кегль',8,30,.5,ds.bodyPt,' пт')+knob('lead','Интерлиньяж',108,175,1,ds.lead,'%')+
   (body.length>1&&side==null?check('samePoint','Один кегль на развороте',ds.syncSize!==false):'')+
   '<div class="row"><h3>Порядок чтения</h3><button class="link" id="resetStory" type="button">Из PDF</button></div>'+
   (body.length>1?'<div class="switch" id="textSide"><button type="button" data-page="0">Левая</button><button type="button" data-page="1">Правая</button></div>':'')+
   '<textarea id="story" spellcheck="false" aria-label="Текст полосы" placeholder="Вставь текст, если PDF содержит скан или кривые"></textarea>'+
   '<p>Проверь порядок абзацев и переносы из PDF. Изменения текста останутся на этой странице.</p>'+
   '<button type="submit" class="accent">Применить</button></div></form>',true);
 modal.classList.add('readingDialog');
 const field=$('#story');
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
  ds.bodyPt=+$('#bodyPt').value;ds.lead=+$('#lead').value;
  for(const id of ['bodyPt','lead']){
   rangeFill($('#'+id));$('#'+id+'Val').textContent=ds[id]+(id==='lead'?'%':' пт')
  }
  if(side!=null)target.local=true;
  else spreadParts(draft)?.forEach(c=>{if(c.local)for(const k of readKeys)c.s[k]=ds[k]});
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>{
   if(!modal.open||!field.isConnected)return;
   try{
    const c=material(mini,draft,1400);
    $('#readPreview img').src=jpegThumb(c,1360,1190);
    if(flow){
     const rows=sourceEdition(draft,mini).input.lines.filter(q=>q.role==='body'&&q.px);
     const size=Math.min(...rows.map(q=>q.px*baseSize(u).h));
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
 if($('#samePoint'))$('#samePoint').onchange=update;
 for(const id of ['bodyPt','lead','readMode','placeBody'])$('#'+id).oninput=$('#'+id).onchange=update;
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
  $('#readMode').value='on';update()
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

