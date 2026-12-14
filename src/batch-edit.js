// Store only the lines the reader touched. Opening a whole book should
// cost no more PDF work than opening one spread.
function batchEdits(headings=false){
 const here=current();
 if(!here)return;
 const book=units.map((u,i)=>({u,i})),pick=selectedJobs();
 const owner=new Map(units.flatMap(u=>leavesOf(u).map(leaf=>[leaf,u])));
 let number=1;
 const first=book.map(({u})=>{const n=number;number+=leavesOf(u).length;return n});
 const pageName=({u,i,side})=>{
  const n=first[i];
  return side!=null?num(n+side):u.prev?num(n)+'–'+num(n+1):num(n)
 };
 const spreads=book.filter(({u})=>u.spread&&hasPicked(u));
 const targets={here:[book[index]],pick,spreads,book};
 const scopes=[['here',here.spread?'Текущий разворот':'Текущая страница']];
 if(pick.length)scopes.push(['pick','Выбранные страницы · '+pickedFaces18()]);
 if(spreads.length)scopes.push(['spreads','Выбранные развороты · '+spreads.length]);
 scopes.push(['book','Вся книга · '+pubIndex().faces.length+' стр.']);
 const imported={};
 const fonts=bulkFontChoices();
 const loadingFonts=new Set();
 const papers=[['','Оставить'],['white','Белый'],['cream','Кремовый'],['color','Свой цвет'],['vellum','Калька']];
 const inks=headings?[['Head','Цвет']]:[['Head','Заголовки'],['Body','Текст'],['Art','Графика']];
 const inkFields=inks.map(([role,label])=>{
  const id='bulkInk'+role,ink=here.s['ink'+role]||'#000000';
  return '<div class="bulkInk"><label for="'+id+'">'+label+'</label>'+
   '<input type="color" id="'+id+'" value="'+escapeText(ink)+'">'+
   '<select id="'+id+'Mode" aria-label="'+label+' · цвет">'+
   opts([['','Оставить'],['color','Задать'],['reset','Сбросить']],'')+'</select></div>'
 }).join('');
 const arrow=(id,label,name)=>'<button class="icon" type="button" id="'+id+'" aria-label="'+label+'" title="'+label+'">'+icon(name)+'</button>';
 const searchPanel=headings?
  '<section id="bulkSearch"><div class="row">'+
  '<input type="search" id="bulkFind" aria-label="Найти в заголовках" placeholder="Найти в заголовках">'+
  '<input type="text" id="bulkReplacement" aria-label="Заменить на" placeholder="Заменить на">'+
  '<button id="bulkReplaceAll" type="button" class="soft" disabled>Заменить все</button></div>'+
  '<div class="row"><select id="bulkHeadingPage" aria-label="Страницы с заголовками" disabled></select>'+
  '<span id="bulkFound" role="status"></span></div><p id="bulkExample" hidden></p></section>':'';
 showDialog(headings?'Все заголовки':'Правки','<form id="bulkForm">'+
  '<div id="bulkPreview">'+searchPanel+'<div id="bulkLive"><img alt="Предпросмотр правок" hidden><span role="status"></span></div>'+
  '<div id="bulkNav">'+arrow('bulkPrev','Назад','left')+'<select id="bulkPage" aria-label="Страницы предпросмотра"></select>'+
  arrow('bulkNext','Вперёд','right')+'<span id="bulkCount"></span></div></div>'+
  '<div id="bulkPanel">'+(headings?'<div id="headingUpload">'+fontPickerMarkup('bulkUploadHead','Загрузить свой шрифт')+'</div>':'')+
  '<div class="scroll" id="bulkOptions">'+
  select('bulkScope','Применить к',scopes,headings?'book':pick.length?'pick':'here')+
  '<div class="row">'+select('bulkHead','Шрифт заголовков',fonts,'')+(headings?inkFields:select('bulkBody','Основной текст',fonts,''))+'</div>'+
  (headings?'':'<div class="bulkFiles">'+fontPickerMarkup('bulkUploadHead','Для заголовков')+fontPickerMarkup('bulkUploadBody','Для текста')+'</div>')+
  (headings?'':select('bulkGlue','Короткие предлоги',[['','Оставить'],['on','Связать со следующим словом'],['off','Разрешить в конце строки']],''))+
  '<div id="bulkSpacing"><label for="bulkHeadSpace">Межбуквенное расстояние<br>в заголовках, % от кегля</label>'+
  '<input id="bulkHeadSpace" type="number" min="-15" max="120" step="1" placeholder="Оставить">'+
  '<input id="bulkSpaceRange" type="range" aria-label="Межбуквенное расстояние в заголовках" min="-15" max="120" step="1" value="0"></div>'+
  (headings?'':'<div class="row">'+select('bulkStock','Фон',papers,'')+
  '<input type="color" id="bulkTone" aria-label="Цвет фона" value="'+escapeText(here.s.tone)+'" hidden></div>'+
  '<section id="bulkColors"><div class="row"><h3>Цвета</h3>'+
  '<button type="button" id="bulkBlack" class="soft">Всё в чёрный</button>'+
  '<button type="button" class="link" id="bulkResetColors">Сбросить</button></div>'+
  '<div id="bulkInks">'+inkFields+'</div><p>Цвета фотографий сохранятся.</p></section>')+
  '<div id="bulkHeading" class="row"><h3>Текст заголовков</h3><button type="button" class="link" id="bulkReset">Как в PDF</button></div>'+
  '<div id="bulkTitles"></div></div>'+
  '<div id="bulkFooter"><p id="bulkInfo"></p><div class="row"><button type="button" id="bulkCancel" class="soft">Отмена</button>'+
  '<button type="button" id="bulkReview" disabled>Сравнить</button><button type="submit" id="bulkApply" class="accent" disabled>Применить</button></div></div></div></form>',true);
 modal.classList.add('bulkWindow');
 if(headings)modal.classList.add('headingWindow');
 const form=$('#bulkForm'),scope=$('#bulkScope'),stock=$('#bulkStock'),tone=$('#bulkTone');
 const head=$('#bulkHead'),body=$('#bulkBody'),titles=$('#bulkTitles'),reset=$('#bulkReset');
 const space=$('#bulkHeadSpace'),slider=$('#bulkSpaceRange');
 const colors=inks.map(([role])=>({key:'ink'+role,swatch:$('#bulkInk'+role),mode:$('#bulkInk'+role+'Mode')}));
 const page=$('#bulkPage'),prev=$('#bulkPrev'),next=$('#bulkNext');
 const image=$('#bulkLive img'),status=$('#bulkLive span'),submit=$('#bulkApply');
 const find=$('#bulkFind'),replacement=$('#bulkReplacement'),results=$('#bulkHeadingPage');
 const replaceAll=$('#bulkReplaceAll'),found=$('#bulkFound'),example=$('#bulkExample');
 const indexed=new Map(),headingGroups=new Map();
 function titleGroup(leaf,k){return headingGroups.get(leaf)?.get(k)}
 let scan=0,scanning=false,browse=[],matches=[],jumpPending=false,missed=0;
 const edits=new Map(),edge=1040;
 let jobs=[],activeLeaves=[],pos=0,visit=0,revision=0,timer,fields=[];
 const alive=()=>form.isConnected&&modal.open;
 const leaves=job=>job.side==null?leavesOf(job.u):[job.u.prev[job.side]];
 function changes(){
  const values={};
  if(head.value&&families.includes(head.value))Object.assign(values,{headFamily:head.value,applyHead:true});
  if(body?.value&&families.includes(body.value))Object.assign(values,{bodyFamily:body.value,applyBody:true});
  if(imported.head?.family===head.value)values.headWeight=imported.head.weight;
  if(body&&imported.body?.family===body.value)values.bodyWeight=imported.body.weight;
  if(!headings&&$('#bulkGlue').value)values.glue=$('#bulkGlue').value==='on';
  if(space.value!=='')values.headSpace=clamp(Math.round(+space.value),-15,120);
  for(const {key,swatch,mode} of colors){
   if(mode.value==='color')values[key]=swatch.value.toLowerCase();
   if(mode.value==='reset')values[key]=''
  }
  return values
 }
 // Use the same patch for a private preview and for the undoable commit.
 function patch(root,job,values){
  if(typeof isUnitLocked==='function'&&isUnitLocked(job.u))return;
  const parts=spreadParts(root),paper=stock?.value;
  if(job.side==null){
   Object.assign(root.s,values);
   for(const c of parts||[]){
    Object.assign(c.s,values);
    // Paper on the spread is already multiplied over both sides.
    if(paper)c.s.paper='white'
   }
  }else if(Object.keys(values).length||paper){
   const child=parts[job.side];
   if(!child.local&&eff(root.s)&&!eff(child.s)){
    const own=child.s;child.s=clone(root.s);
    for(const key of ['swaps','protectPhotos','variant','shapeMode','typeRoll16'])if(own[key]!=null)child.s[key]=clone(own[key]);
    child.s.size=null;child.s.paper='white';child.s.ink=''
   }
   Object.assign(child.s,values);child.local=true
  }
  if(paper){
   const s=job.side==null?root.s:parts[job.side].s;
   setPageColor(root,job.side,null);
   s.paper=paper;if(paper==='color')s.tone=tone.value
  }
  const dest=leavesOf(root);
  leavesOf(job.u).forEach((leaf,j)=>{
   if(job.side!=null&&j!==job.side)return;
   const out=dest[j];
   if(out.textEdits?.length&&Object.keys(values).length){
    for(const e of out.textEdits){
     if(typeof isPinnedBlock==='function'&&isPinnedBlock(job.u,leaf,e.rows[0]))continue;
     const head=e.role==='head'||e.heading||titleGroup(leaf,e.rows[0]);
     const role=head?'Head':'Body';
     for(const m of [e,...Object.values(e.lines||{})]){
      if(values['apply'+role])delete m.font;
      if(values['ink'+role]!=null)delete m.color;
      if(head&&values.headSpace!=null)delete m.tracking
     }
    }
   }
   if(!edits.has(leaf))return;
   const titles={...leaf.titles};
   for(const [k,v] of edits.get(leaf)){
    if(typeof isPinnedBlock==='function'&&isPinnedBlock(job.u,leaf,k))continue;
    const group=titleGroup(leaf,k);
    if(!group){if(v)titles[k]=v;else delete titles[k];continue}
    if(v?.includes('\n')){setTitle17(out,k,v);continue}
    setTitle17(out,k,null);
    const edit=out.textEdits?.find(e=>e.rows[0]===k);
    for(const id of group.ids)delete titles[id];
    if(group.ids.length===1&&!edit){
     if(v)titles[k]=v;
     continue
    }
    const updated={...(edit||{}),rows:group.ids.slice(),role:'head',heading:true};
    delete updated.lines;delete updated.lineCopy;
    if(v)updated.text=v;else delete updated.text;
    out.textEdits=(out.textEdits||[]).filter(e=>!group.ids.includes(e.rows[0]));
    if(v||Object.keys(updated).some(key=>!['rows','heading','role'].includes(key)))out.textEdits.push(updated);
    if(!out.textEdits.length)delete out.textEdits
   }
   if(Object.keys(titles).length)dest[j].titles=titles;else delete dest[j].titles
  })
 }
 function update(){
  const n=activeLeaves.reduce((sum,c)=>sum+(edits.get(c)?.size||0),0);
  const shared=!!(stock?.value||Object.keys(changes()).length);
  const protectedCount=typeof isUnitLocked==='function'?jobs.filter(({u})=>isUnitLocked(u)).flatMap(leaves).length:0;
  submit.disabled=loadingFonts.size>0||(!shared&&!n)||activeLeaves.length===protectedCount;
  $('#bulkReview').disabled=submit.disabled;
  $('#bulkInfo').textContent=(protectedCount?'Защищено · '+protectedCount+'　':'')+(shared?'Страниц для правки · '+(activeLeaves.length-protectedCount):'')+
   (shared&&n?'　':'')+(n?(headings?'Изменено заголовков · ':'Изменено строк · ')+n:'');
  reset.disabled=!fields.some(f=>f.input.value.trim()!==f.original)
 }
 function preview(delay=0){
  update();
  const ticket=++revision;
  clearTimeout(timer);
  timer=setTimeout(async()=>{
   if(!alive()||ticket!==revision)return;
   try{
    const job=jobs[pos],draft=clone(job.u);
    patch(draft,job,changes());
    const mini=await prepare(draft,job.i,edge);
    if(!alive()||ticket!==revision)return;
    const sheet=material(mini,draft,edge);
    image.src=jpegThumb(sheet,edge,edge);image.hidden=false;status.textContent=''
   }catch(e){
    if(!alive()||ticket!==revision)return;
    image.hidden=true;status.textContent='Не удалось показать страницу'
   }
  },delay)
 }
 function writeLine({original,leaf,k},value){
  const v=value.trim()||original;
  const changed=v!==(titleGroup(leaf,k)?.current||leaf.titles?.[k]||original);
  const row=edits.get(leaf)||new Map();
  if(changed)row.set(k,v===original?null:v);else row.delete(k);
  if(row.size)edits.set(leaf,row);else edits.delete(leaf);
  return changed
 }
 function editLine(field){
  field.input.classList.toggle('edited',writeLine(field,field.input.value))
 }
 function lineValue({leaf,k,original}){
  const row=edits.get(leaf);
  return row?.has(k)?row.get(k)||original:titleGroup(leaf,k)?.current||leaf.titles?.[k]||original
 }
 // Cache the heading rows alone. Preview and index can request a leaf
 // simultaneously, without a second call to PDF.js or a page bitmap.
 function leafTitles(leaf){
  if(!indexed.has(leaf))indexed.set(leaf,(async()=>{
   const p=leaf.part;
   if(p.special||leaf.special)return {leaf,hasText:false,rows:[]};
   let lines=await docs[p.d].pdf.lines(p.i);
   if(p.cut)lines=mapRegions(lines,p.cut==='R'?.5:0,0,.5,1,0,0,1,1);
   let rows=sourceHeadingIndices({lines}).map(k=>({leaf,k,original:lines[k].text.trim()}));
   if(headings){
    const keys=new Set(rows.map(o=>o.k)),groups=new Map();
    const blocks=detectTextBlocks({lines,canvas:{width:p.w,height:p.h}});
    for(const b of blocks){
     const ids=b.rows;
     if(b.role!=='head'&&!ids.every(k=>keys.has(k)))continue;
     const k=ids[0],original=joinBlockText(ids.map(i=>lines[i]));
     if(!original)continue;
     const edit=leaf.textEdits?.find(e=>e.rows[0]===k);
     const current=leaf.titleLines17?.[k]??edit?.lineCopy??edit?.text??joinBlockText(ids.map(i=>({text:leaf.titles?.[i]||lines[i].text})));
     groups.set(k,{leaf,k,original,current,ids})
    }
    headingGroups.set(leaf,groups);rows=[...groups.values()]
   }
   if(typeof isPinnedBlock==='function'){
    const u=owner.get(leaf)||leaf;
    rows=isUnitLocked(u)?[]:rows.filter(row=>!isPinnedBlock(u,leaf,row.k))
   }
   return {leaf,hasText:!!lines.length,rows}
  })());
  return indexed.get(leaf)
 }
 async function loadTitles(job,id){
  const groups=await Promise.all(leaves(job).map(leafTitles));
  if(!alive()||id!==visit)return;
  titles.replaceChildren();
  for(const {leaf,hasText,rows} of groups){
   const n=first[job.i]+leavesOf(job.u).indexOf(leaf);
   const label=document.createElement('span');
   label.textContent='Страница '+num(n);titles.append(label);
   if(!rows.length){
    const hint=document.createElement('p');
    hint.textContent=typeof isUnitLocked==='function'&&isUnitLocked(job.u)?'Лист защищён':hasText?'Заголовки не найдены':'В PDF нет текстового слоя';
    titles.append(hint)
   }
   rows.forEach((line,j)=>{
    const input=document.createElement(headings?'textarea':'input'),{k,original}=line;
    if(headings){input.rows=Math.max(2,Math.min(5,Math.ceil(lineValue(line).length/31)));input.className='wholeHeading'}
    const row=edits.get(leaf);
    if(!headings)input.type='text';input.dataset.bulkTitle=k;input.placeholder=original;
    input.setAttribute('aria-label','Страница '+n+(headings?', заголовок ':', строка заголовка ')+(j+1));
    input.value=lineValue(line);
    input.classList.toggle('edited',!!row?.has(k));
    const field={input,original,leaf,k};fields.push(field);
    input.oninput=()=>{editLine(field);if(headings)listHeadings();preview(120)};
    input.onblur=()=>{input.value=input.value.trim()||original};
    titles.append(input)
   })
  }
  if(headings)markMatches();
  update()
 }
 function markMatches(){
  const query=find.value.trim().toLowerCase();
  for(const field of fields)field.input.classList.toggle('matched',!!query&&field.input.value.toLowerCase().includes(query))
 }
 function listHeadings(){
  const query=find.value.trim(),newText=replacement.value.trim();
  // A phrase is literal, including brackets, punctuation and dollar signs.
  const pattern=query?new RegExp(query.replace(/[.*+?^$()|{}[\]\\]/g,'\\$&'),'giu'):null;
  const options=[];matches=[];
  let selected='',firstMatch=null;
  for(const item of browse){
   const labels=[];
   for(const line of item.rows){
    const value=lineValue(line);
    if(pattern&&value.search(pattern)<0)continue;
    labels.push(value);
    if(pattern){
     const after=newText?value.replace(pattern,()=>newText):value;
     matches.push({line,value,after})
    }
   }
   if(!labels.length)continue;
   firstMatch??=item;
   if(item.position===pos&&(!selected||+results.value===item.n))selected=String(item.n);
   const caption=labels.join(' · ');
   options.push([item.n,'Стр. '+num(item.n)+'　'+(caption.length>126?caption.slice(0,125)+'…':caption)])
  }
  if(jumpPending&&firstMatch){
   jumpPending=false;
   if(!selected){
    selected=String(firstMatch.n);
    navigate(firstMatch.position,false)
   }
  }
  const count=options.length;
  if(!selected)options.unshift(['',count?'Перейти к заголовку':scanning?'Ищем заголовки…':query?'Совпадений нет':'Заголовки не найдены']);
  results.innerHTML=opts(options,selected);results.disabled=!count;
  found.textContent=scanning?'Поиск · '+browse.length+' / '+activeLeaves.length:
   (query?'Заголовков · '+matches.length:'Страниц · '+count)+(missed?' · Пропущено '+missed:'');
  const changed=matches.filter(m=>m.value!==m.after);
  replaceAll.disabled=scanning||!changed.length;
  const sample=changed[0];
  example.hidden=!sample;
  example.textContent=sample?'К замене · '+changed.length+'　'+sample.value+' → '+sample.after:'';
  example.title=example.textContent;
  markMatches()
 }
 async function scanHeadings(){
  const token=++scan;
  const valid=()=>alive()&&scan===token;
  const work=jobs.flatMap((job,position)=>leaves(job).map(leaf=>({
   leaf,position,n:first[job.i]+leavesOf(job.u).indexOf(leaf)
  })));
  scanning=true;missed=0;browse=[];jumpPending=!!find.value.trim();
  listHeadings();
  // Yield between groups even if every text layer was already cached.
  let last=performance.now();
  for(let j=0;j<work.length&&valid();j++){
   const item=work[j];
   try{item.rows=(await leafTitles(item.leaf)).rows}
   catch{if(!valid())return;missed++;item.rows=[]}
   if(!valid())return;
   browse.push(item);
   if(j===0||performance.now()-last>130){listHeadings();last=performance.now()}
   if(j%5===4)await nextFrame()
  }
  if(valid()){scanning=false;listHeadings()}
 }
 if(headings){
  find.oninput=()=>{jumpPending=true;listHeadings()};
  replacement.oninput=()=>listHeadings();
  find.onkeydown=replacement.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
  results.onchange=()=>{
   const item=browse.find(b=>b.n===+results.value);
   if(item){jumpPending=false;navigate(item.position)}
  };
  replaceAll.onclick=()=>{
   if(replaceAll.disabled)return;
   const changes=matches.filter(m=>m.value!==m.after);
   if(!changes.length)return;
   for(const {line,after} of changes)writeLine(line,after);
   const firstChanged=browse.find(item=>item.leaf===changes[0].line.leaf);
   find.value='';replacement.value='';jumpPending=false;
   navigate(firstChanged.position);
   example.hidden=false;example.title='';
   example.textContent='Заменено заголовков в черновике · '+changes.length+'. Проверь и нажми «Применить».'
  }
 }
 function navigate(i,syncList=true){
  pos=clamp(i,0,jobs.length-1);
  page.value=String(pos);prev.disabled=pos===0;next.disabled=pos===jobs.length-1;
  $('#bulkCount').textContent=(pos+1)+' из '+jobs.length;
  fields=[];titles.textContent='Загрузка…';image.hidden=true;status.textContent='Загрузка…';
  if(headings&&syncList){jumpPending=false;listHeadings()}
  const id=++visit;
  loadTitles(jobs[pos],id).catch(()=>{
   if(alive()&&id===visit)titles.textContent='Не удалось прочитать текст страницы'
  });
  preview()
 }
 function switchScope(){
  const last=jobs[pos]?.u||here;
  jobs=targets[scope.value];activeLeaves=jobs.flatMap(leaves);
  page.innerHTML=opts(jobs.map((job,j)=>[j,'Стр. '+pageName(job)]),0);
  page.disabled=jobs.length<2;
  navigate(Math.max(0,jobs.findIndex(job=>job.u===last)),false);
  if(headings)scanHeadings()
 }
 scope.onchange=switchScope;page.onchange=()=>navigate(+page.value);
 prev.onclick=()=>navigate(pos-1);next.onclick=()=>navigate(pos+1);
 const chosenFonts={head:'',body:''};
 function onLoad(face,role){
  imported[role]=face;
  chosenFonts[role]=face.family;
  const choices=bulkFontChoices();
  for(const [key,sel] of [['head',head],['body',body]]){
   if(!sel)continue;
   sel.innerHTML=opts(choices,chosenFonts[key]);
   sel.value=chosenFonts[key]
  }
  preview()
 }
 function bindBulkFont(sel,role,id){
  const picker=bindFontPicker(id,()=>role,onLoad,loading=>{
   if(loading)loadingFonts.add(role);else loadingFonts.delete(role);
   sel.disabled=loading;update()
  });
  picker.dropOn(sel.closest('.field'));
  sel.title='Выбрать шрифт или перетащить файл TTF или OTF';
  sel.onchange=()=>{
   if(sel.value===fontUploadAction){
    // Never preview a command. Cancelling the native dialog, picking a
    // damaged file and retrying must all preserve the previous choice.
    sel.value=chosenFonts[role];picker.pick();return
   }
   chosenFonts[role]=sel.value;
   picker.clear();preview()
  }
 }
 bindBulkFont(head,'head','bulkUploadHead');
 if(body){
  bindBulkFont(body,'body','bulkUploadBody');
  $('#bulkGlue').onchange=()=>preview()
 }
 function syncSpacing(){
  slider.value=String(changes().headSpace??0);
  slider.classList.toggle('unchanged',space.value==='');rangeFill(slider)
 }
 syncSpacing();
 space.oninput=()=>{syncSpacing();preview(75)};
 space.onchange=()=>{if(space.value!=='')space.value=String(changes().headSpace);syncSpacing();preview()};
 slider.oninput=()=>{space.value=slider.value;syncSpacing();preview(45)};
 slider.onchange=()=>preview();
 for(const {swatch,mode} of colors){
  swatch.oninput=swatch.onchange=()=>{mode.value='color';preview(60)};
  mode.onchange=()=>preview()
 }
 if(!headings){
 $('#bulkBlack').onclick=()=>{
  for(const {swatch,mode} of colors){swatch.value='#000000';mode.value='color'}
  preview()
 };
 $('#bulkResetColors').onclick=()=>{
  for(const {mode} of colors)mode.value='reset';
  preview()
 };
 stock.onchange=()=>{tone.hidden=stock.value!=='color';preview()};
 tone.oninput=()=>preview(55);
 }
 reset.onclick=()=>{for(const f of fields){f.input.value=f.original;editLine(f)}if(headings)listHeadings();preview()};
 $('#bulkCancel').onclick=()=>modal.close();
 $('#bulkReview').onclick=()=>{
  if(submit.disabled)return;
  const values=changes(),byIndex=new Map(jobs.map(job=>[job.i,job]));
  openBulk11({title:headings?'Все заголовки':'Правки',indices:byIndex.keys(),
   transform:(draft,i)=>patch(draft,byIndex.get(i),values)})
 };
 form.onsubmit=e=>{
  e.preventDefault();if(submit.disabled)return;
  clearTimeout(timer);const values=changes();
  if(typeof versionCheckpoint==='function')versionCheckpoint('Массовые правки');
  record();
  for(const job of jobs)patch(job.u,job,values);
  modal.close();refresh()
 };
 switchScope()
}
click('#multiEdit',()=>batchEdits());
