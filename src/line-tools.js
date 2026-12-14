// Split the lines that actually reached the sheet. PDF extraction and the
// reading modes often have different line counts. Keep the source IDs for
// collation, undo and a return to continuous text.
const hasLineTools=u=>!!(u?.typeBands||u?.objects?.some(o=>o.freeLine)||u?.prev?.some(hasLineTools));
function separated12(u){
 const rows=u.objects?.filter(o=>o.freeLine)||[];
 // Objects created on a single page use its local coordinates.
 for(const [j,leaf] of (u.prev||[]).entries()){
  const x=j?gutter(u):0,w=j?1-x:gutter(u);
  for(const o of leaf.objects||[])if(o.freeLine&&!rows.some(r=>r.liveId===o.liveId)){
   rows.push({...o,x:x+o.x*w,w:o.w*w,liveSide:j,
    freeLine:{...livePlace(o.freeLine,x,0,w,1),side:j},
    source:{...o.source,x:x+o.source.x*w,w:o.source.w*w}})
  }
 }
 return rows
}
function backingStyle12(u,id){
 if(!id)return;
 const key=pinKey(id);
 for(const v of [u,...(u.prev||[])]){
  const saved=v.typeBands?.[id]||v.typeBands?.[key];
  if(saved)return saved
 }
}
function joinManual12(o,u){
 const rows=objects().filter(a=>a.lineSet===o.lineSet).sort((a,b)=>a.lineOrder-b.lineOrder);
 const first=rows[0];
 if(!first)return;
 record();
 const block={...first,text:rows.map(r=>r.text).join('\n'),lockId:o.lineSet};
 delete block.lineSet;delete block.lineOrder;
 const view=first.lineView;
 if(view)for(const key of ['x','y','w','h','angle','fit','align','leading','size'])block[key]=view[key];
 delete block.lineView;
 const band=u.typeBands?.[first.lockId];
 if(band)u.typeBands[block.lockId]={...band};
 for(const q of rows)if(u.typeBands)delete u.typeBands[q.lockId];
 u.objects=objects().filter(a=>!rows.includes(a)).concat(block);
 editableLayers=null;selection=block;grab=null;inspectorState11.pending=null;
 targets=spreadTargets();requestPaint();renderProps();notify('Строки снова в одном блоке')
}
function selectedLines12(o){
 if(!o||o.kind!=='text'||!buffer||o.freeLine)return [];
 if(!o.liveId&&o.rewrite&&o.text.includes('\n')){
  const scene=o.lockId&&liveScene(current(),buffer);
  const rows=scene?.items.filter(q=>q.manualLead17===o.lockId);
  if(rows?.length){
   const page=baseSize(current()),[x,y,w,h]=containBox(page.w,page.h,scene.w,scene.h,current().s.fit==='cover'?'contain':current().s.fit);
   return rows.map(q=>livePlace(q,-x/w,-y/h,scene.w/w,scene.h/h))
  }
  return liveApplyEdits([], [o],baseSize(current()),current())
 }
 if(!o.liveId?.includes('@text.'))return [];
 const key=pinKey(o.liveId);
 const scene=liveScene(current(),buffer);
 if(!scene)return [];
 const seen=new Set();
 return scene.stock.filter(q=>{
  if(q.type!=='text'||pinKey(q.uid)!==key||q.locked||q.pinned||q.bookFurniture||q.timelineAnchor||seen.has(q.uid))return false;
  seen.add(q.uid);return true
 }).sort((a,b)=>a.rowNo-b.rowNo)
}
function detachedRows12(u,o,rows,key,lineSet){
 const page=baseSize(u);
 return rows.map((q,i)=>{
  const target=liveTarget(q,page.w/page.h);
  if(!target.w||!target.h)Object.assign(target,liveBox(q,page.w/page.h));
  const a=elementOf(target);
  a.fit=false;a.follow=false;
  if(key){
   a.freeLine=pinData(u,q);
   if(q.printLeading)a.leading=q.printLeading/100;
   if(q.readForm)a.freeLine.readForm=q.readForm;
   a.freeLine.outline=q.outline;
   a.freeLine.justify=!!q.justify;
   a.customInk=!!q.customInk;
   a.alpha=Math.round((q.opacity??1)*100);
   if(q.gaps)a.gaps=clone(q.gaps)
  }else{
   a.liveId=null;a.source=null;a.rewrite=true;a.origin=null;
   a.lockId=lineSet+'-'+i;a.lineSet=lineSet;a.lineOrder=i;
   a.lineView={x:o.x,y:o.y,w:o.w,h:o.h,angle:o.angle,fit:o.fit,align:o.align,leading:o.leading,size:o.size};
   a.angle=q.angle||0;a.baseAngle=0;a.leading=o.leading;
   a.alpha=o.alpha;a.customInk=o.customInk;
   a.x=q.x;a.y=q.y;a.w=q.w;a.h=q.h
  }
  return a
 });
}
function splitSelection12(){
 if(selection?.joined12)return ungroupRows12(selection);
 if(selection?.rows12)return;
 const o=selection,u=current();
 if(!objectMode||!o||o.freeLine||o.lineSet||lockedObject(o)||o.kind!=='text')return;
 const rows=selectedLines12(o);
 if(rows.length<2){notify('В этом фрагменте одна строка');return}
 const key=pinKey(o.liveId);
 const origin=objects();
 const lineSet=o.lockId||'manual@'+Date.now()+'-'+origin.indexOf(o);
 const loose=detachedRows12(u,o,rows,key,lineSet);
 record();
 const rest=origin.filter(v=>key?!v.liveId||pinKey(v.liveId)!==key:v!==o);
 if(!key&&o.lockId&&u.typeBands?.[o.lockId]){
  for(const row of loose)u.typeBands[row.lockId]={...u.typeBands[o.lockId]};
  delete u.typeBands[o.lockId]
 }
 u.objects=[...rest,...loose];editableLayers=null;
 inspectorState11.pending=null;grab=null;objectTool='pick';
 selection=loose.find(v=>v.liveId===o.liveId)||loose[0];
 targets=spreadTargets();requestPaint();renderProps();$('#properties').scrollTop=0;
 notify('Строки разделены · '+rows.length+'. Перетащи любую строку. Отменить — ⌘Z')
}
function joinSelection12(){
 const o=selection,u=current();
 if(!o||!objectMode||lockedObject(o))return;
 if(o.rows12)return groupRows12(o);
 if(o.lineSet||o.freeLine){
  const related=objects().some(r=>r.paragraph12&&(o.lineSet?r.lineSet===o.lineSet:r.freeLine&&pinKey(r.liveId)===pinKey(o.liveId)));
  if(related)return notify('Часть строк уже в другом абзаце. Выбери нужные строки с Shift.')
 }
 if(o.lineSet)return joinManual12(o,u);
 if(!o.freeLine)return;
 const key=pinKey(o.liveId),rows=objects().filter(v=>v.freeLine&&pinKey(v.liveId)===key).sort((a,b)=>a.liveRow-b.liveRow);
 const info=paragraphInfo11(o);
 if(!info)return notify('Для исходного абзаца используй отмену действия');
 record();
 if(rows.every(r=>r.letter17))restoreTitleLetters17(u,rows);
 else if(o.liveRole==='head'&&rows.some(r=>r.text!==r.freeLine.text||r.hide)){
  setTitle17(info.entry.leaf,o.liveBlock,rows.filter(r=>!r.hide).map(r=>r.text).join('\n'))
 }else if(rows.some(r=>r.text!==r.freeLine.text||r.hide)){
  const e=paragraphEdit11(info);
  e.text=joinBlockText(rows.filter(r=>!r.hide).map(r=>({text:r.text})));
  delete e.lines;delete e.lineCopy
 }
 u.objects=objects().filter(v=>!rows.includes(v));editableLayers=null;
 if(!u.objects.length)delete u.objects;
 for(const r of rows)if(u.typeBands)delete u.typeBands[r.liveId];
 if(u.typeBands&&!Object.keys(u.typeBands).length)delete u.typeBands;
 inspectorState11.pending=null;grab=null;selection=null;
 targets=spreadTargets();requestPaint();
 const row=targets.find(t=>pinKey(t.liveId)===key);
 if(row)inspectAt11(row.x,row.y,row.liveId);else renderProps();
 notify('Строки снова в потоке абзаца. Отменить — ⌘Z')
}
function fitLoose12(o){
 if(!(o?.freeLine||o?.lineSet||o?.paragraph12)||!o.rewrite||o.fit)return;
 const page=baseSize(current()),font=({sans:'Onest',mono:'JetBrains Mono',serif:'Literata'})[o.font]||o.font;
 const measure=copyMeasure(font,o.weight14||(o.bold?700:400),o.tracking*100);
 const gaps=Object.values(o.gaps||{}).reduce((n,v)=>n+v/1000,0);
 o.w=Math.max(.0001,(measure(o.text)+gaps)*o.size*page.h/page.w);
 o.h=o.size*1.06
}
function readLineTools12(u,x){
 for(const [key,s] of Object.entries(x.typeBands||{}).slice(0,10000)){
  if(key.length>360||!/(?:@text\.[0-9]+\.[0-9]*$|#.+|^manual@.+)/.test(key)||!s||!['line','word','fill','off'].includes(s.mode)||!swapHex(s.color))continue;
  if(![s.x,s.y,s.alpha].every(Number.isFinite))continue;
  (u.typeBands??={})[key]={mode:s.mode,x:clamp(s.x,-24,144),y:clamp(s.y,-24,144),color:s.color,alpha:clamp(s.alpha,0,100),contrast:s.contrast!==false};
  if(s.mode==='word'&&s.words){
   const entries=Object.entries(s.words).filter(([k,v])=>/^(0|[1-9]\d{0,4})$/.test(k)&&swapHex(v));
   if(entries.length)u.typeBands[key].words=Object.fromEntries(entries)
  }
 }
 for(const o of u.objects||[]){
  if(o.paragraph12!=null&&(o.kind!=='text'||typeof o.paragraph12!=='string'||!/^group@\d+-\d+$/.test(o.paragraph12)||!Number.isInteger(o.order12)||o.order12<0))throw Error('Ошибка абзаца из строк');
  if(o.lineSet&&(!/^manual@/.test(o.lineSet)||typeof o.lineSet!=='string'||!Number.isInteger(o.lineOrder)||
    !o.lineView||!['x','y','w','h','size','angle','leading'].every(k=>Number.isFinite(o.lineView[k]))))throw Error('Ошибка группы строк');
  const q=o.freeLine;if(!q)continue;
  if(o.letter17&&(!Number.isInteger(o.letter17.line)||o.letter17.line<0||o.letter17.line>1200||
   typeof o.letter17.spaces!=='string'||!/^\s{0,1200}$/u.test(o.letter17.spaces)))delete o.letter17;
  if(q.type!=='text'||q.uid!==o.liveId||!/^.+@text\.\d+\.\d+$/.test(q.uid)||typeof q.text!=='string'||
    ![q.x,q.y,q.w,q.h,q.px,q.baseline,o.source?.x,o.source?.w,o.source?.y,o.source?.h].every(Number.isFinite)||
    !(q.w>0&&q.h>0&&q.px>0&&o.source.w>0&&o.source.h>0)||
    q.clip&&(!Array.isArray(q.clip)||q.clip.length!==4||!q.clip.every(Number.isFinite)))throw Error('Ошибка отделённой строки');
  const saved=pinData(u,q);
  if(typeof q.readForm==='string')saved.readForm=q.readForm;
  if(swapHex(q.outline))saved.outline=q.outline;
  if(!inkHex(saved.color))saved.color='#171719';
  o.freeLine=saved;o.follow=false
 }
}
// Replace a whole reflowed paragraph at once, even when a later shuffle
// creates a different number of lines. The other paragraphs are untouched.
function looseTextScene12(u,scene){
 const rows=separated12(u);
 if(!scene||!rows.length)return scene;
 const page=baseSize(u),[x,y,w,h]=containBox(page.w,page.h,scene.w,scene.h,u.s.fit==='cover'?'contain':u.s.fit);
 const keys=new Set(rows.map(o=>pinKey(o.liveId)));
 const keep=q=>!q.uid||!keys.has(pinKey(q.uid));
 const stock=scene.stock.filter(keep),items=scene.items.filter(keep);
 for(const o of rows){
  if(o.hide)continue;
  const base=o.freeLine;
  const placed=liveApplyEdits([base],[o],page,u);
  for(const q of placed){
   q.side=base.side;q.blockId=base.blockId;q.rowNo=base.rowNo;
   q.manual=true;q.detached=true;
   if(!o.rewrite&&o.alpha===Math.round((base.opacity??1)*100))q.opacity=base.opacity??1;
   if(o.x!==o.source.x||o.y!==o.source.y||o.rewrite||o.angle)delete q.clip;
   stock.push(q);
   items.push(livePlace(q,x/scene.w,y/scene.h,w/scene.w,h/scene.h))
  }
 }
 return {...scene,items,stock}
}

// Map each word from measured glyph advances to the fitted line, allowing
// for justification, tracking and the user's per-letter spacing.
function wordExtents12(q,aspect){
 const str=q.text,measure=copyMeasure(q.font,q.weight,q.tracking||0);
 const parts=Array.from(str.matchAll(/\S+|\s+/gu));
 const gap=q.gaps||{},spaced=Object.keys(gap).length;
 let glyph=0,advance=0;
 const words=[],spaceCount=(str.match(/ /g)||[]).length;
 const natural=q.px/(aspect||1)*(q.sx||1);
 const stretch=q.justify&&spaceCount?(q.w/Math.max(natural,.000001)-measure(str))/spaceCount:0;
 for(const {0:text} of parts){
  const space=/^\s/u.test(text);
  const start=advance+(gap[glyph]||0)/1000;
  advance+=measure(text);
  if(spaced)for(const _ of text)advance+=(gap[glyph++]||0)/1000;
  if(space)advance+=stretch*(text.match(/ /g)||[]).length;
  else words.push([start,advance])
 }
 const fit=q.w/Math.max(.000001,advance);
 return words.map(([a,b])=>[a*fit,b*fit])
}
function textBackings12(q,style,W,H){
 if(!q.text?.trim()||style.mode==='off'||q.opacity===0)return [];
 const boxes=style.mode==='word'?wordExtents12(q,W/H):[[0,q.w]];
 const angle=q.angle||0,a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 return boxes.map(([l,r],i)=>{
  const dx=(l+r)*W/2,dy=-q.px*H*.3;
  const cx=q.x+(dx*c-dy*s)/W,cy=q.baseline+(dx*s+dy*c)/H;
  const w=Math.max(.25/W,r-l+2*style.x/W),h=Math.max(.25/H,q.px*1.02+2*style.y/H);
  return {type:'rect',manual:true,bandFor:q.uid,side:q.side,x:cx-w/2,y:cy-h/2,w,h,
   bandWord:style.mode==='word'?i:null,color:style.mode==='word'&&style.words?.[i]||style.color,opacity:style.alpha/100*(q.opacity??1),angle,clip:q.clip}
 })
}
function typeBandScene12(u,scene){
 if(!scene||!hasLineTools(u))return scene;
 const detached=new Set(separated12(u).map(o=>pinKey(o.liveId))),bare=new Set();
 const style=id=>backingStyle12(u,id);
 const page=baseSize(u),[,,fw,fh]=containBox(page.w,page.h,scene.w,scene.h,u.s.fit==='cover'?'contain':u.s.fit);
 function paint(list,W,H){
  const layers=new Map(),auto=new Map();
  const groups=new Map();
  for(const q of list){
   if(q.type!=='text'||!q.uid)continue;
   const id=pinKey(q.uid);
   if(!groups.has(id))groups.set(id,q)
  }
  // Retire a generated plate only under affected lines. When a plate
  // covers several rows keep the neighbouring lines backed individually.
  const retired=new Set(),tints=new Map(),covered=new Map();
  for(const q of list){
   if(!(q.readPaper||q.paperBand)||!q.bandRows?.some(uid=>style(uid)||detached.has(pinKey(uid))))continue;
   // Colouring an existing ribbon must not change its padding or split it.
   const fills=q.bandRows.map(style).filter(Boolean);
   if(fills.length&&fills.every(s=>s.mode==='fill')&&!q.bandRows.some(id=>detached.has(pinKey(id)))){
    const fill=fills[0];
    tints.set(q,{...q,color:fill.color});
    for(const id of q.bandRows)covered.set(id,{...fill,alpha:(q.opacity??1)*100});
    continue
   }
   retired.add(q);
   for(const id of q.bandRows)if(!style(id))auto.set(id,{mode:'line',color:q.color,alpha:(q.opacity??1)*100,x:1.6,y:.35})
  }
  const ink=new Map();
  for(const q of list){
   if(q.type!=='text'||!q.uid)continue;
   const setting=covered.get(q.uid)||style(q.uid)||auto.get(q.uid);
   if(!setting)continue;
   if(setting.mode==='off'||setting.alpha===0){bare.add(q.uid);continue}
   if(!covered.has(q.uid)){
    const ref=groups.get(pinKey(q.uid));
    if(!layers.has(ref))layers.set(ref,[]);
    layers.get(ref).push(...textBackings12(q,setting,W,H))
   }
   if(setting.contrast===false)continue;
   const a=graphicLight(q.color),b=graphicLight(setting.color);
   if(!q.customInk&&(Math.max(a,b)+.05)/(Math.min(a,b)+.05)<3.5&&setting.alpha>=70){
    ink.set(q,{...q,color:b>.179?'#111111':'#ffffff',outline:null})
   }else if(q.outline&&setting.alpha>=70)ink.set(q,{...q,outline:null})
  }
  const result=[];
  for(const q of list){
   if(retired.has(q))continue;
   if(layers.has(q))result.push(...layers.get(q));
   result.push(tints.get(q)||ink.get(q)||q)
  }
  return result
 }
 const items=paint(scene.items,scene.w,scene.h),stock=paint(scene.stock,fw,fh);
 return bare.size?exposedText12(scene,items,stock,q=>bare.has(q.uid)):{...scene,items,stock}
}
function textPanel12(o,root,before){
 if(!o||o.kind!=='text'||lockedObject(o))return;
 const u=current();
 const rows=o.rows12||[o],first=rows[0];
 const id=r=>r.para11?pinKey(r.liveId):r.liveId||r.lockId;
 const initial=backingStyle12(u,id(first));
 const auto=first.liveId&&!initial&&liveScene(u,buffer)?.items.find(q=>
  q.type==='rect'&&(q.bandRows?.includes(first.liveId)||q.bandFor===first.liveId));
 const style=initial?{...initial}:{mode:'auto',x:1.5,y:.5,alpha:100,
  color:inkHex(auto?.color)||(graphicLight(first.color)>.4?'#161616':'#ffffff'),contrast:!auto};
 const area=document.createElement('section');area.className='textPanel12';
 const action=o.freeLine||o.lineSet?'<button type="button" id="joinLines12" title="Вернуть текст в поток абзаца и сбросить положение и оформление отдельных строк">Вернуть весь абзац <kbd>⌘G</kbd></button>':
  o.joined12||o.para11||o.liveId?.includes('@text.')||!o.liveId&&o.rewrite?'<button type="button" id="splitLines12" aria-keyshortcuts="Meta+Shift+G Control+Shift+G">Разбить на строки <kbd>⌘⇧G</kbd></button>':'';
 const number=(id,label,v,lo,hi,step)=>field(id,label,'<input id="'+id+'" type="number" min="'+lo+'" max="'+hi+'" step="'+step+'" value="'+v+'">');
 area.innerHTML=action+(o.joined12||!action?'':'<small class="rowHint12">Shift + клик по строкам, затем ⌘G</small>')+'<div class="row bandRow12"><strong>Подложка</strong><button type="button" class="link" id="resetBand12" title="Вернуть подложку макета">Сбросить</button></div>'+
  '<div class="switch" id="bandMode12">'+[['off','Нет'],['line','По строкам'],['word','По словам']].map(([k,n])=>'<button type="button" data-band-mode="'+k+'">'+n+'</button>').join('')+'</div>'+
  '<select id="bandWord12" aria-label="Какую плашку перекрасить" hidden></select>'+
  platePicker12('bandColor12','bandHex12',style.color)+
  '<div id="bandFields12" class="ipGrid11">'+number('bandX12','По X, пт',style.x,-24,144,.5)+number('bandY12','По Y, пт',style.y,-24,144,.5)+
  number('bandOpacity12','Непрозр., %',style.alpha,0,100,1)+'</div>'+
  check('bandContrast12','Автоконтраст текста',style.contrast!==false);
 root.insertBefore(area,before||null);
 const split=$('#splitLines12');
 if(split)split.onclick=splitSelection12;
 if($('#joinLines12')){
  if(o.letter17)$('#joinLines12').innerHTML='Собрать заголовок <kbd>⌘G</kbd>';
  $('#joinLines12').onclick=joinSelection12
 }
 titleControls17(area,o);
 const plateLabel=foldPlate20(area);
 const buttons=area.querySelectorAll('[data-band-mode]');
 const reset=$('#resetBand12');
 const wordMenu=$('#bandWord12');
 const activeWord=()=>wordMenu.hidden?'':wordMenu.value;
 function listWords(value){
  const words=value.match(/\S+/gu)||[],prior=wordMenu.firstChild?wordMenu.value:'';
  wordMenu.innerHTML=opts([['','Все слова строки'],...words.map((word,i)=>[i,(i+1)+' · '+word])],prior!==''&&+prior<words.length?prior:'');
  wordMenu.hidden=style.mode!=='word'||words.length<2
 }
 const perWord=!o.para11&&!o.joined12&&!o.text.includes('\n');
 if(perWord)$('#words')?.addEventListener('input',e=>{
  listWords(e.target.value);wordMenu.onchange()
 });
 let last=null;
 function update(){
  plateLabel.textContent=({word:'По словам',line:'По строкам',off:'Нет',fill:'Цвет',auto:auto?'Из макета':'Нет'})[style.mode];
  for(const btn of buttons){
   const yes=btn.dataset.bandMode===style.mode;
   btn.classList.toggle('chosen',yes);btn.setAttribute('aria-pressed',String(yes))
  }
  if(perWord&&style.mode==='word'&&wordMenu.hidden)listWords(o.text);
  if(style.mode!=='word')wordMenu.hidden=true;
  reset.hidden=!rows.some(r=>u.typeBands?.[id(r)]);
  $('#bandContrast12').parentElement.hidden=style.mode==='off'||style.mode==='auto'&&!auto;
  $('#bandFields12').hidden=!['line','word'].includes(style.mode)
 }
 function save(el,prop){
  if(selection!==o||u!==current()||lockedObject(o))return;
  if(!el||last!==el)record();
  last=el;
  const patched=s=>{
   const next=prop&&s&&s.mode!=='off'?{...s,[prop]:style[prop]}:{...style};
   if(prop==='color'||next.mode!=='word')delete next.words;
   return next
  };
  for(const r of rows){
   if(!id(r)){
    keepObject(r);r.lockId='manual@'+Date.now()+'-'+objects().indexOf(r)
   }
   const key=id(r),prior=backingStyle12(u,key);
   if(r.para11)for(const k of Object.keys(u.typeBands||{}))if(pinKey(k)===key&&k!==key){
    if(prop&&u.typeBands[k].mode!=='off')u.typeBands[k]=patched(u.typeBands[k]);
    else delete u.typeBands[k]
   }
   if(style.mode==='auto'){
    if(u.typeBands)delete u.typeBands[key]
   }else (u.typeBands??={})[key]=patched(prior)
  }
  if(u.typeBands&&!Object.keys(u.typeBands).length)delete u.typeBands;
  update();delete buffer.frozen;requestPaint()
 }
 for(const b of buttons)b.onclick=()=>{
  const next=b.dataset.bandMode;
  if(next==='word'&&style.mode==='auto'){style.x=.5;$('#bandX12').value=.5}
  if(next!==style.mode){delete style.words;wordMenu.value='';showColor(style.color)}
  style.mode=next;save(null)
 };
 reset.onclick=()=>{style.mode='auto';save(null);renderProps()};
 const showColor=bindPlatePicker12('bandColor12','bandHex12',(color,el)=>{
  const word=activeWord();
  if(word!==''){
   style.words={...style.words,[word]:color};save(el,'words');return
  }
  if(style.mode==='auto'||style.mode==='off')style.mode=auto?.bandRows&&!o.joined12?'fill':'line';
  delete style.words;style.color=color;save(el,'color')
 },()=>{last=null});
 wordMenu.onchange=()=>{last=null;showColor(style.words?.[activeWord()]||style.color)};
 $('#bandContrast12').onchange=e=>{
  if(style.mode==='auto')style.mode=auto?.bandRows?'fill':'line';
  style.contrast=e.target.checked;save(null,'contrast')
 };
 for(const [k,key] of [['X','x'],['Y','y'],['Opacity','alpha']]){
  const input=$('#band'+k+'12');
  input.oninput=()=>{
   if(input.value==='')return;
   style[key]=clamp(+input.value,+input.min,+input.max);
   save(input,key)
  };
  input.onchange=input.onblur=()=>{input.value=style[key];last=null}
 }
 update()
}
