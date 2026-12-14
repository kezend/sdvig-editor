function openBlockEditor(u,groups,all,first,row,mode){
 if(typeof isPinnedBlock==='function'){
  if(isUnitLocked(u))return notify('Сначала сними защиту листа');
  const target=all[first];
  all=all.filter(({entry,block})=>!isPinnedBlock(u,entry.leaf,block.rows[0]));first=all.indexOf(target);
  if(first<0)return notify('Абзац закреплён. Сними защиту в «Слоях».')
 }
 const draft=clone(u),source={input:buffer.input,under:buffer.under,cache:new Map()};
 const roles={body:'Абзац',head:'Заголовок',note:'Подпись',folio:'Номер'};
 const choices=all.map(({entry:a,block:b},i)=>[i,(groups.length>1?(a.i?'П · ':'Л · '):'')+(roles[b.role]||'Текст')+' '+(i+1)+' · '+a.input.lines[b.rows[0]].text.slice(0,54)]);
 const recent=pathIds(5),ids=[0,...recent,...catalogPaths.filter(i=>!recent.includes(i)),...Array.from({length:MAP_ID-1},(_,i)=>i+1)];
 const tile=id=>'<button type="button" data-rhythm="'+id+'" class="mi"><div class="samp"><img alt=""></div><span>'+escapeText(REFS[id][0])+'</span><small>'+escapeText(window.rhythmName(id))+'</small></button>';
 const fields=[
  ['size','Кегль, пт',1,640,.5],['leading','Интерлиньяж, %',50,360,1],
  ['width','Ширина, %',1,100,.5,100],['tracking','Межбуквенное, %',-18,130,.5],
  ['dx','Сдвиг X, %',-100,100,.5,100],['dy','Сдвиг Y, %',-100,100,.5,100],['indent','Отступ первой, %',0,60,.5,100]
 ];
 const key=k=>'block'+k[0].toUpperCase()+k.slice(1);
 const numeric=([k,l,min,max,step])=>field(key(k),l,'<input type="number" id="'+key(k)+'" min="'+min+'" max="'+max+'" step="'+step+'">');
 showDialog('Редактирование текста',
 '<div class="paraColumns"><div id="paraMain">'+
 '<div class="switch"><button data-text-mode="block">Абзац</button><button data-text-mode="line">Строка</button></div>'+
 select('paraWhich','Блок на листе',choices,first)+select('blockLine','Строка',[],0)+
 '<textarea id="blockText" aria-label="Текст" spellcheck="true" lang="ru"></textarea>'+
 '<div class="blockFields">'+select('blockFont','Гарнитура',families.map(f=>[f,f]),'Onest')+
 select('blockWeight','Начертание',[],0)+fields.slice(0,4).map(numeric).join('')+
 select('blockAlign','Выравнивание',[['left','По левому краю'],['center','По центру'],['right','По правому краю'],['justify','По ширине']],'left')+
 field('blockColor','Цвет','<input type="color" id="blockColor">')+fields.slice(4).map(numeric).join('')+
 '</div><button id="blockReset" class="soft">Сбросить правки абзаца</button></div>'+
 '<div id="blockPreview"><div class="switch"><button data-block-view="crop">Фрагмент</button><button data-block-view="page">Лист</button><button data-block-view="styles">Композиции · '+(ids.length-1)+'</button></div>'+
 '<div id="paragraphImage"><img alt="Выбранный фрагмент" title="Нажми на строку, чтобы редактировать её отдельно"></div>'+
 '<div id="paraShelf" hidden><input type="search" aria-label="Найти композицию" id="paraFind" placeholder="Найти референс или приём"><div class="choices" id="paraGrid">'+ids.map(tile).join('')+'</div><p hidden id="paraNone">Нет совпадений</p></div>'+
 '<div id="rhythmSettings"><div class="row"><b id="paraName"></b><output id="paraVal"></output></div>'+
 '<input aria-label="Сила композиции" type="range" id="paraAmt" min="0" max="135" value="100">'+
 '<div id="compositionScope">'+select('paraWhere','Композиция',[['one','Только этот абзац'],['page','Весь набор на странице'],...(groups.length===2?[['spread','Весь набор разворота']]:[])],'one')+
 '<button class="soft" id="paraBack">Сбросить</button></div></div></div></div>'+
 '<div class="row" id="blockFooter"><p id="blockNotice" role="status"></p><button class="soft" id="cancelBlock">Отмена</button><button class="accent" id="paraApply">Применить</button></div>',true);
 modal.classList.add('paraModal','blockDialog','choiceDialog');
 const cards=$$('[data-rhythm]'),amount=$('#paraAmt'),find=$('#paraFind'),which=$('#paraWhich'),where=$('#paraWhere');
 const input=$('#blockText'),line=$('#blockLine'),image=$('#paragraphImage img'),notice=$('#blockNotice');
 const active=()=>all[+which.value],leaf=a=>draft.prev?draft.prev[a.i]:draft;
 let id=0,viewMode='crop',raf=0,shown=[],selectAt=null,changed=false,scopeBase=null;
 const sizeKey=(a,b,r)=>partKey(leaf(a).part)+'@text.'+b.rows[0]+'.'+r;
 const findEdit=()=>{const {entry:a,block:b}=active();return leaf(a).textEdits?.find(c=>c.rows.includes(b.rows[0]))};
 function rendered(){
  const {entry:a,block:b}=active(),buf=sourceEdition(draft,source);
  const target=draft.prev?leafBuffer(buf,draft,a.i).input:buf.input;
  const page=typeof smartPrint==='function'?smartPrint(draft,source,target,a.i):target;
  const lines=blockRowIds(page,b).map(k=>page.lines[k]);
  return {page,lines}
 }
 function update(){
  cancelAnimationFrame(raf);
  raf=requestAnimationFrame(()=>{
   if(!image.isConnected||!modal.open)return;
   const {entry:a,block:b}=active();
   let {page,lines}=rendered();
   // The source preview predates page rules. Crop the finished sheet for
   // leading edits, keeping the original text editor and line IDs intact.
   if((hasLeading17(draft)||hasTitles17(draft))&&viewMode==='crop'){
    const scene=liveScene(draft,source),prefix=sizeKey(a,b,'');
    const text=scene?.items.filter(q=>q.type==='text');
    const block=text?.filter(q=>q.uid?.startsWith(prefix)).sort((a,b)=>a.rowNo-b.rowNo);
    if(block?.length){
     page={canvas:renderLiveScene(scene,1800),lines:text};lines=block
    }
   }
   if(!lines.length)return;
   const pick=mode==='line'?[lines[Math.min(row,lines.length-1)]]:lines;
   const frame=blockEnvelope(pick);
   const over=frame.x<-.0001||frame.y<-.0001||frame.x+frame.w>1.0001||frame.y+frame.h>1.0001;
   const overlap=(!!findEdit()||hasLeading17(draft))&&page.lines.some(q=>!lines.includes(q)&&pick.some(p=>p.x<q.x+q.w&&q.x<p.x+p.w&&p.y+.8*p.h>q.y+.2*q.h&&q.y+.8*q.h>p.y+.2*p.h));
   notice.textContent=over?'Текст выходит за обрез. Уменьши кегль или измени сдвиг.':overlap?'Текст пересекает соседний блок. Проверь лист.':
     mode==='line'?'Строка '+(row+1)+' из '+lines.length+' · Остальные строки сохранятся':
     'Стр. '+(a.leaf.part.i+1)+'  ·  Строк в блоке — '+lines.length+'  ·  '+(viewMode==='styles'?'Выбери композицию для абзаца':'Нажми на строку в увеличенном фрагменте');
   notice.classList.toggle('warn',over||overlap);
   const edit=findEdit();
   const explicit=typePoint13(draft,sizeKey(a,b,mode==='line'?row:''));
   if(!over&&!overlap&&explicit)notice.textContent='Итоговый кегль виден в режиме «Лист». Проверь, помещается ли текст.';
   if(!over&&!overlap&&lines.some(q=>q.rejoined))notice.textContent='После смены вёрстки правка строки включена в текст абзаца.';
   selectAt=null;
   if(viewMode==='page'){
    const out=material(source,draft,1250);
    image.src=out.toDataURL('image/jpeg',.95);image.style.cursor='default';return
   }
   const paper=page.canvas,W=paper.width,H=paper.height;
   const box=blockEnvelope(lines);
   const x=Math.max(0,box.x-.022),y=Math.max(0,box.y-.016),w=Math.max(.02,Math.min(1,box.x+box.w+.022)-x),h=Math.max(.025,Math.min(1,box.y+box.h+.016)-y);
   const scale=Math.min(1.7,1450/(w*W),1190/(h*H));
   const out=canvas(Math.max(1,w*W*scale),Math.max(1,h*H*scale)),g=out.getContext('2d');
   g.fillStyle='#fff';g.fillRect(0,0,out.width,out.height);
   g.drawImage(paper,x*W,y*H,w*W,h*H,0,0,out.width,out.height);
   if(mode==='line'){
    g.fillStyle='#6843ff25';g.fillRect((frame.x-x)*out.width/w-3,(frame.y-y)*out.height/h-1,frame.w*out.width/w+6,frame.h*out.height/h+2)
   }
   image.src=out.toDataURL('image/png');image.style.cursor='text';
   selectAt=(px,py)=>{
    const tx=x+w*px,ty=y+h*py;
    let best=Infinity;
    lines.forEach((q,i)=>{
     const d=Math.abs(q.y+q.h/2-ty)*H+Math.max(0,q.x-tx,tx-q.x-q.w)*W;
     if(d<best){best=d;row=i}
    });
    row=lines[row]?.rowNo??row;
    mode='line';fill()
   }
  })
 }
 image.onclick=e=>{
  const r=image.getBoundingClientRect();
  const k=Math.min(r.width/image.naturalWidth,r.height/image.naturalHeight);
  selectAt?.((e.clientX-r.left-r.width/2)/(image.naturalWidth*k)+.5,(e.clientY-r.top-r.height/2)/(image.naturalHeight*k)+.5)
 };
 function faceWeights(f,w){
  const weights=typeFiles.filter(q=>q.family===f).map(q=>q.weight);
  const best=weights.reduce((a,b)=>Math.abs(b-w)<Math.abs(a-w)?b:a,weights[0]);
  $('#blockWeight').innerHTML=opts(weights.map(n=>[n,n]),best);
  $('#blockWeight').value=String(best)
 }
 function hasWords(edit){return Object.values(edit?.lines||{}).some(q=>q.text!=null)}
 function fill(){
  const {entry:a,block:b}=active(),{lines}=rendered(),edit=findEdit(),single=mode==='line';
  shown=lines;row=Math.max(0,Math.min(row,lines.length-1));
  if(!lines.length)return;
  $$('[data-text-mode]').forEach(el=>el.classList.toggle('chosen',el.dataset.textMode===mode));
  line.parentElement.hidden=!single;
  line.innerHTML=opts(lines.map((q,i)=>[i,(i+1)+' · '+q.text.slice(0,55)]),row);
  line.value=String(row);
  input.value=single?lines[row].text:hasWords(edit)?edit.lineCopy??joinBlockText(lines):edit?.text??joinBlockText(lines);
  const title=titleText17(leaf(a),b.rows[0]);
  if(title!=null&&!single)input.value=title;
  input.classList.toggle('oneLine',single);
  const values={...textMetrics(single?[lines[row]]:lines,b.role,baseSize(a.leaf),leaf(a).s),...(single?edit?.lines?.[row]:edit)};
  if(!single)values.leading=displayedLeading17(liveScene(draft,source),sizeKey(a,b,0),values.leading);
  values.size=displayedPoint13(draft,source,sizeKey(a,b,single?row:0),values.size);
  for(const [k,l,min,max,step,m=1] of fields){
   const el=$('#'+key(k));el.value=String(Math.round(values[k]*m*100)/100);
   el.parentElement.hidden=single&&['indent','leading'].includes(k)
  }
  $('#blockFont').value=values.font;faceWeights(values.font,values.weight);
  $('#blockAlign').value=values.align;
  $('#blockColor').value=/^#[0-9a-f]{6}$/i.test(values.color)?values.color:'#171719';
  $('#blockReset').textContent=single?'Сбросить правки строки':'Сбросить правки абзаца';
  const explicit=typePoint13(draft,sizeKey(a,b,single?row:''));
  $('#blockReset').disabled=single?(!edit?.lines?.[row]&&!explicit)||lines.some(q=>q.rejoined):title==null&&!edit&&!explicit&&!typeLead17(draft,sizeKey(a,b,''));
  update()
 }
 const newCopy=new WeakSet();
 function change(key,value){
  const {entry:a,block:b}=active(),dst=leaf(a);let edit=findEdit();
  if(key==='text'&&mode==='block'&&(b.role==='head'||edit?.heading)&&
     (value.includes('\n')||titleText17(dst,b.rows[0])!=null)){
   setTitle17(dst,b.rows[0],value);
   changed=true;$('#blockReset').disabled=false;update();return
  }
  if(key==='leading'&&mode==='block'){
   setTypeLead17(draft,sizeKey(a,b,''),value);
   // A replacement written in this dialog is also typeset in its source
   // column. Never reflow an existing column for a spacing adjustment.
   if(edit&&newCopy.has(edit))edit.leading=value;
   changed=true;$('#blockReset').disabled=false;update();return
  }
  if(key==='text'&&draft.objects?.length){
   draft.objects=draft.objects.filter(o=>!o.directText||o.liveBlock!==b.rows[0]||(o.liveSide||0)!==a.i||mode==='line'&&o.liveRow!==row)
  }
  if(!edit){edit={rows:b.rows.slice(),role:b.role};(dst.textEdits??=[]).push(edit)}
  if(shown.some(q=>q.rejoined)){
   edit.text=edit.lineCopy;delete edit.lineCopy;delete edit.lines
  }
  let target=edit;
  if(mode==='line'){
   edit.lines??={};target=edit.lines[row]??={};
   if(key==='text'){
    value=value.replace(/\s*\n\s*/gu,' ');
    target.sourceText??=shown[row].text;
    edit.lineCopy=joinBlockText(shown.map((q,i)=>({text:i===row?value:edit.lines?.[i]?.text??q.text})))
   }
  }else if(hasWords(edit)||key==='text'&&edit.lines){
   edit.text=input.value;delete edit.lineCopy;
   for(const n of Object.keys(edit.lines)){
    delete edit.lines[n].text;if(!Object.keys(edit.lines[n]).length)delete edit.lines[n]
   }
  }
  if(mode==='block'&&key==='text')newCopy.add(edit);
  target[key]=value;
  if(key==='size')setTypePoint13(draft,sizeKey(a,b,mode==='line'?row:''),value);
  if(key==='font'){faceWeights(value,target.weight||+$('#blockWeight').value);target.weight=+$('#blockWeight').value}
  if(eff(draft.s))draft.s.keep=true;
  if(dst.local)dst.s.keep=true;
  changed=true;$('#blockReset').disabled=false;update()
 }
 input.oninput=()=>change('text',input.value);
 input.onkeydown=e=>{
  if(mode!=='line'||e.key!=='Enter'||e.isComposing)return;
  e.preventDefault();
  const {entry:a,block:b}=active();
  if(b.role!=='head'&&!findEdit()?.heading)return;
  const key=sizeKey(a,b,'');
  const actual=liveScene(draft,source)?.items.filter(r=>r.type==='text'&&r.uid?.startsWith(key)).sort((a,b)=>a.rowNo-b.rowNo);
  const parts=(actual?.length?actual:shown).map(q=>q.text);
  const at=input.selectionStart??input.value.length;
  parts[row]=input.value.slice(0,at).trimEnd()+'\n'+input.value.slice(at).trimStart();
  mode='block';change('text',parts.join('\n'));fill();input.focus()
 };
 for(const [k,l,min,max,step,m=1] of fields){
  const el=$('#'+key(k));
  el.oninput=()=>{if(el.value!==''&&Number.isFinite(+el.value))change(k,clamp(+el.value,min,max)/m)};
  el.onchange=()=>{if(el.value==='')fill();else el.value=String(clamp(+el.value,min,max))}
 }
 for(const k of ['font','weight','align','color']){
  const el=$('#'+key(k));el[k==='color'?'oninput':'onchange']=()=>change(k,k==='weight'?+el.value:el.value)
 }
 line.onchange=()=>{row=+line.value;fill()};
 $$('[data-text-mode]').forEach(el=>el.onclick=()=>{mode=el.dataset.textMode;fill()});
 click('#blockReset',()=>{
  const {entry:a,block:b}=active(),edit=findEdit(),dst=leaf(a);
  if(mode==='block'){setTypeLead17(draft,sizeKey(a,b,''),null);setTitle17(dst,b.rows[0],null)}
  resetTypePoint13(draft,sizeKey(a,b,mode==='line'?row:''),mode==='block');
  if(!edit){changed=true;fill();return}
  if(mode==='line'&&edit.lines?.[row]){
   const old=edit.lines[row];delete edit.lines[row];
   if(hasWords(edit))edit.lineCopy=joinBlockText(shown.map((q,i)=>({text:i===row?old.sourceText??q.text:q.text})));
   else delete edit.lineCopy
  }
  if(mode==='block'||Object.keys(edit).every(k=>['lines','rows','lineCopy','role','heading'].includes(k))&&!Object.keys(edit.lines||{}).length)
   dst.textEdits=dst.textEdits.filter(v=>v!==edit);
  if(!dst.textEdits?.length)delete dst.textEdits;
  changed=true;fill()
 });

 function rhythmInfo(){
  $('#paraVal').textContent=amount.value+'%';rangeFill(amount);
  $('#paraName').textContent=id?REFS[id][0]+' · '+window.rhythmName(id):'Исходный ритм';
  amount.disabled=!id;
  cards.forEach(b=>b.classList.toggle('active',+b.dataset.rhythm===id))
 }
 function compose(){
  const item=active(),scope=where.value;
  if(!scopeBase)scopeBase=groups.map(a=>clone(leaf(a).comps||[]));
  for(const a of groups)leaf(a).comps=clone(scopeBase[a.i]);
  for(const {entry:a,block:b} of all){
   if(scope==='one'&&item.block!==b||scope==='page'&&item.entry!==a||b!==item.block&&b.role!=='body')continue;
   const dst=leaf(a);
   dst.comps=dst.comps.filter(c=>!c.rows.some(k=>b.rows.includes(k)));
   if(id&&+amount.value||mainPath(draft.s)||mainPath(dst.s))dst.comps.push({id,amount:+amount.value,rows:b.rows.slice()});
   if(id&&dst.local)dst.s.keep=true
  }
  for(const a of groups)if(!leaf(a).comps.length)delete leaf(a).comps;
  if(id&&eff(draft.s))draft.s.keep=true;
  changed=true;rhythmInfo();update()
 }
 function search(){
  const q=find.value.toLowerCase().trim();
  cards.forEach(b=>b.hidden=!!q&&!b.textContent.toLowerCase().includes(q));
  $('#paraNone').hidden=cards.some(b=>!b.hidden);
  $('#paraGrid').scrollTop=0;
  const {entry:a,block:b}=active();
  visibleChoices(cards,el=>sampleComposition(a,b,+el.dataset.rhythm))
 }
 function panel(name){
  viewMode=name;
  $$('[data-block-view]').forEach(el=>el.classList.toggle('chosen',el.dataset.blockView===name));
  $('#paraShelf').hidden=name!=='styles';$('#blockPreview').classList.toggle('browsing',name==='styles');
  $('#rhythmSettings').hidden=name!=='styles'&&!id;
  if(name==='styles')search();else stopChoiceQueue();
  update()
 }
 function choose(){
  const {entry:a,block:b}=active(),dst=leaf(a),existing=dst.comps?.find(c=>c.rows.includes(b.rows[0]));
  const s=dst.local?dst.s:draft.s;
  const auto=usesFrames(s)?null:autoRhythm(s);
  id=existing?.id??auto?.id??0;amount.value=String(existing?.amount??Math.round(auto?.amount||100));
  where.value='one';scopeBase=null;
  cards.forEach(b=>{delete b.dataset.done;b.querySelector('img').removeAttribute('src')});
  rhythmInfo();fill();panel(viewMode)
 }
 for(const b of cards)b.onclick=()=>{id=+b.dataset.rhythm;if(+amount.value===0)amount.value='100';compose();fill()};
 $$('[data-block-view]').forEach(el=>el.onclick=()=>panel(el.dataset.blockView));
 click('#paraBack',()=>{id=0;compose();fill()});
 amount.oninput=compose;find.oninput=search;where.onchange=compose;
 which.onchange=()=>{row=0;choose()};
 which.value=String(first);choose();
 click('#cancelBlock',()=>modal.close());
 click('#paraApply',()=>{
  if(!changed){modal.close();return}
  const {lines}=rendered();
  if(lines.some(q=>q.x<-.0001||q.y<-.0001||q.x+q.w>1.0001||q.y+q.h>1.0001)){
   notice.textContent='Часть текста выйдет за край листа. Уменьши кегль или сдвиг.';notice.classList.add('warn');return
  }
  record();if(objectMode)activateObjects(false);
  units[index]=draft;
  focusHash=focusSignature(st());
  modal.close();renderControls();mixStrip();requestPaint();notify(mode==='line'?'Строка изменена':'Изменения применены')
 })
}
