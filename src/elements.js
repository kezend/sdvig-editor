// Direct manipulation. Unit coordinates always refer to the source artwork.
let objectMode=false, objectTool='pick', targets=[],selection=null,grab=null,objectImgAction=null;
let assets=Object.create(null),assetData=Object.create(null);
let editableLayers=null;
const objPanel=$('#objectPanel'),mark=$('#mark'),objects=()=>editableLayers||current().objects||[];
const rr=(a,start,size)=>a>=start&&a<=start+size;
function coordMatch(a,b){return a&&b&&Math.abs(a.x-b.x)+Math.abs(a.y-b.y)+Math.abs(a.w-b.w)+Math.abs(a.h-b.h)<.003}
function objectRect(x=.28,y=.35,w=.44,h=.16){return {x,y,w,h}}
function elementOf(t,existing=true){
 let {x,y,w,h}=t;
 let src=existing?{x,y,w,h}:null;
 let kind=t.type||'image';
 return {kind,x,y,w,h,liveId:t.liveId,liveRole:t.role,liveBlock:t.blockId,liveRow:t.rowNo,liveSide:t.side,source:src,follow:!t.shifted15&&(!existing||!!t.type),anchor:stageAnchor(current().s),
 origin:existing&&t.type?{kind,text:t.text||'',crop:t.crop}:null,alpha:100,angle:0,uw:t.uw,uh:t.uh,baseAngle:t.angle||0,hide:false,erase:'auto',rewrite:!existing,text:t.text||'',color:t.color||'#131313',font:t.font||'sans',bold:!!t.bold,align:'left',size:t.fontSize||h*.87,leading:1.08,tracking:(t.tracking||0)/100,fit:true,contrast:100,gray:t.gray||0,crop:100,panX:0,panY:0,grain:0}
}
function edgePick20(a){
 const fitted=buffer?.edgeTargets20;
 if(!a||!fitted?.size||a.kind!=='text')return a;
 if(a.rows12){
  const rows12=a.rows12.map(edgePick20);
  return {...a,rows12,...blockEnvelope(rows12)}
 }
 const box=fitted.get(objects().indexOf(a));
 return box?{...a,angle:0,...box}:a
}
function hit(x,y){
 const has=a=>{
  const b=edgePick20(a);
  return rr(x,b.x-.002,b.w+.004)&&rr(y,b.y-.002,b.h+.004)
 };
 const test=a=>objectTool==='pick'||objectTool===a.kind;
 if(selection&&!selection.rows12&&!selection.art11&&!selection.para11&&!selection.hide&&test(selection)&&has(selection))return selection;
 const live=[...objects()].reverse().find(a=>!a.hide&&test(a)&&has(a));if(live)return live;
 const src=targets.find(t=>(objectTool==='pick'||t.type===objectTool)&&has(t)&&!objects().some(a=>coordMatch(a.source,t)));
 return src?elementOf(src):null
}
function markBox(a,hover=false){
 const original=a;
 a=edgePick20(a);
 paintRowMarks12(a);mark.classList.toggle('movingGroup15',!!a?.scope15);
 if(!objectMode||!a||a.hide||!buffer){mark.hidden=true;return}
 if(a===original&&a.itemPower!=null)a=personalObject(a,pageStyle(current(),itemSide(current(),a)).power);
 const src=buffer.input.canvas;
 let [x,y,w,h]=containBox(src.width,src.height,sheet.width,sheet.height,keepSource(st())&&st().fit==='cover'?'contain':st().fit);
 mark.hidden=false;mark.classList.toggle('ipArt11',!!a.art11);mark.classList.toggle('hover',hover);
 Object.assign(mark.style,{left:100*(x+a.x*w)/sheet.width+'%',top:100*(y+a.y*h)/sheet.height+'%',width:100*a.w*w/sheet.width+'%',height:100*a.h*h/sheet.height+'%',transform:'rotate('+(a.angle||0)+'deg)'})
}
function lockedObject(o){return o?.rows12?o.rows12.some(lockedObject):typeof isPinnedUid==='function'&&(isUnitLocked(current())||isPinnedUid(current(),o?.liveId||o?.lockId))}
function activateObjects(on,inline=false){
 if(typeof leaveInspector11==='function')leaveInspector11();
 if(typeof inspectorState11!=='undefined')inspectorState11.inline=inline;
 if(on&&lockedObject(null))return;
 if(!buffer&&on)return;
 if(on&&!$('#noteBox11').hidden)closeNotes11();
 if(on)wholeForTool();
 objectMode=on;sideUI();grab=null;selection=null;objectTool='pick';
 $('#elements').classList.toggle('active',on);$('#inspector').hidden=on;objPanel.hidden=!on;
 if(!on){editableLayers=null;mark.hidden=true;if(buffer){delete buffer.frozen;delete buffer.freeze;}fit();return}
 selMode='';$('#mask').hidden=$('#hint').hidden=true;compare=false;drawCompare();
 try{targets=spreadTargets().filter(a=>a.w>0&&a.h>0&&a.x<1&&a.y<1).sort((a,b)=>Number(a.role==='accent')-Number(b.role==='accent')||a.w*a.h-b.w*b.h)}
 catch(err){console.warn(err);targets=[...buffer.input.lines.map(a=>({...a,type:'text'})),...buffer.input.images.map(a=>({...a,type:'image'}))]}
 editableLayers=current().objects?.length?projectEdits(buffer,current(),targets):null;
 buffer.freeze=true;if(!inline)renderProps();fit();requestPaint()
}
function keepObject(a=selection){
 if(!a||a.para11||a.rows12)return;
 if(typeof markEdit11==='function')markEdit11(a);
 if(editableLayers){current().objects=editableLayers;editableLayers=null}
 current().objects??=[];
 if(!objects().includes(a))objects().push(a)
}
function changeElement(f,rebuild=false){
 if(!selection||lockedObject(selection))return;
 record();keepObject();f(selection);markBox(selection);requestPaint();
 if(rebuild)renderProps()
}
function propsSlider(id,name,lo,hi,val,suffix='',step=1){
 return '<div class="oslider"><div class="row"><label for="o-'+id+'">'+name+'</label><output id="num-'+id+'">'+val+suffix+'</output></div><input type="range" id="o-'+id+'" min="'+lo+'" max="'+hi+'" step="'+step+'" value="'+val+'"></div>'
}
function propPosition(){
 if(selection)for(let k of ['x','y','w','h'])if($('#o-'+k))$('#o-'+k).value=+(selection[k]*100).toFixed(2)
}
function textMode(o){
 if(!o.rewrite&&Math.abs(o.baseAngle)>2&&o.uw&&o.uh){
  
  const x=o.x+o.w/2,y=o.y+o.h/2;
  [o.w,o.h]=[o.uw,o.uh];o.x=x-o.w/2;o.y=y-o.h/2
 }
 if(!o.rewrite)o.angle+=o.baseAngle||0;
 o.rewrite=true
}
function refreshLayers(){
 const layer=$('#layers');
 if(!layer)return;
 const list=objects(),buttons=[];
 for(const [i,a] of list.entries()){
  if(a.parked11||a.paragraph12&&a.order12!==0)continue;
  const active=a===selection||selection?.rows12?.includes(a);
  const title=a.paragraph12?'Абзац · '+a.text:a.kind==='text'?a.text:a.asset||a.liveId?'Фото':'Фрагмент';
  buttons.push('<button data-layer="'+i+'" class="'+(active?'active':'')+'">'+icon(a.kind==='text'?'type':'photo',16)+
   '<span>'+escapeText((a.hide?'Скрыто · ':'')+title.slice(0,48))+'</span></button>')
 }
 layer.innerHTML=buttons.length?'<h3>Изменённые элементы</h3>'+buttons.join(''):'';
 $$('[data-layer]').forEach(b=>b.onclick=e=>{const r=objects()[+b.dataset.layer];if(e.shiftKey)return toggleRow12(r);selection=r;renderProps()})
}
function renderProps(){
 selection=expandParagraph12(selection);
 if(typeof preparePanel11==='function')preparePanel11();
 const o=selection,txt=o?.kind==='text',live=objects().includes(o),prevScroll=$('#properties')?.scrollTop||0;
 const tools=[['pick','Все'],['para','Абзац'],['text','Строка'],['image','Фото'],['rect','Рамка']];
 objPanel.innerHTML='<div class="row"><h2>Элементы</h2><button id="doneObj" class="link">Готово '+icon('tick',16)+'</button></div>'+
  '<div class="switch" id="objTools">'+tools.map(([k,name])=>'<button data-tool="'+k+'" class="'+(objectTool===k?'chosen':'')+'">'+name+'</button>').join('')+'</div>'+
  '<div class="row addrow"><button class="soft" id="textAdd">'+icon('plus',16)+'Текст</button><button class="soft" id="imgAdd">'+icon('plus',16)+'Фото</button></div>'+
  '<div class="scroll" id="properties"><div class="form" id="props"></div><div id="layers"></div></div>';
 click('#doneObj',()=>activateObjects(false));
 if(o?.rows12){
  objPanel.classList.add('ipDirect11');
  objPanel.querySelector('h2').textContent=o.joined12?'Абзац':'Выбрано строк · '+o.rows12.length
 }else if(o?.scope15){
  objPanel.classList.add('ipDirect11');objPanel.querySelector('h2').textContent='Сдвиг текста'
 }else if(typeof inspectorTools11==='function')inspectorTools11(o);
 $$('[data-tool]').forEach(b=>b.onclick=()=>{objectTool=b.dataset.tool;selection=null;renderProps();fit()});
 click('#textAdd',()=>{
  selection=elementOf({type:'text',text:'Новый текст',...objectRect(.30,.43,.4,.085)},false);
  selection.fit=false;selection.size=.05;record();keepObject();objectTool='pick';renderProps();requestPaint();$('#words').focus();$('#words').select()
 });
 click('#imgAdd',()=>imagePick('add'));
 const props=$('#props');markBox(o);refreshLayers();
 if(o&&lockedObject(o)){
  props.innerHTML='<p>Элемент закреплён. Его положение и оформление сохраняются при смене пресета.</p><button class="soft" id="unpinObject">'+lockGlyph(true)+'Снять защиту</button>';
  click('#unpinObject',()=>togglePin(current(),{obj:o}));return
 }
 layerButtons16(o);
 if(o?.scope15){movePanel15(o,props);return}
 if(o?.rows12){renderRowPanel12(o,props);return}
 if(o?.art11){artPanel11(o);return}
 if(o?.para11){renderParagraph11(o);return}
 if(!o){
  if(objectTool==='para'){
   props.innerHTML='<p>Нажми на любую строку абзаца на листе. В редакторе можно переключиться на одну строку или выбрать композицию для всего блока.</p><button class="soft" id="listBlocks">Открыть список абзацев</button>';
   click('#listBlocks',()=>openTextAt(-1,-1,true));return
  }
  props.innerHTML='<p>'+(objectTool==='rect'?'Обведи любой фрагмент мышью. Его можно переместить, заменить фотографией или текстом.':'Выбери строку или фото на листе и потяни мышью. За угловой маркер можно изменить размер.')+'</p>'+
   '<p>После сильных искажений или на скане выбери «Рамка» и выдели нужную область вручную.</p>'+
   '<p>Стрелки сдвигают объект. С Shift шаг в 10 раз больше.</p>';
  if(objectTool!=='rect'){
   const choices=targets.filter(t=>objectTool==='pick'||objectTool===t.type).sort((a,b)=>a.y-b.y||a.x-b.x);
   if(choices.length){
    props.insertAdjacentHTML('beforeend','<hr><h3>На листе · '+choices.length+'</h3><input id="findItem" placeholder="Найти строку или фото" type="search"><div id="hits"></div>');
    const list=()=>{
     const q=$('#findItem').value.toLowerCase(),hs=$('#hits');
     hs.innerHTML=choices.map((t,j)=>{
      const label=t.type==='image'?'Фото · '+Math.round(t.w*100)+' × '+Math.round(t.h*100)+'%':t.text;
      if(!label.toLowerCase().includes(q))return '';
      return '<button data-hit="'+j+'">'+icon(t.type==='text'?'type':'photo',15)+'<span>'+escapeText(label.slice(0,110))+'</span></button>'
     }).join('');
     for(const b of $$('[data-hit]')){
      const t=choices[+b.dataset.hit];
      b.onmouseenter=()=>markBox(t,true);b.onmouseleave=()=>{if(!selection)markBox(null)};
      b.onclick=e=>{const row=objects().find(a=>a.freeLine&&a.liveId===t.liveId||coordMatch(a.source,t))||elementOf(t);if(e.shiftKey)return toggleRow12(row);selection=row;renderProps();$('#properties').scrollTop=0}
     }
    };
    $('#findItem').oninput=list;list()
   }
  }
  return
 }
 const optsFont=[['sans','Onest'],...families.slice(1).map(f=>[f,f])];
 if(o.font==='Onest')o.font='sans';if(o.font==='mono')o.font='JetBrains Mono';if(o.font==='serif')o.font='Literata';
 let html='<div class="row"><h3>'+(txt?(o.liveRole==='accent'?'Текст акцента':'Текст'):(o.liveId?'Фотография':'Фото или фрагмент'))+'</h3><button id="asOther" class="link">'+(txt?'Заменить фото':'Заменить текстом')+'</button></div>';
 if(txt){
  const pt=displayedPoint13(current(),buffer,o.liveId||o.lockId,o.size*baseSize(current()).h);
  const pct=displayedLeading17(liveScene(current(),buffer),o.liveId||o.lockId,o.leading*100);
  html+='<button type="button" class="soft" id="objectLayout">Редактировать абзац</button><button id="openGaps" class="soft" type="button"><span aria-hidden="true">А↔Я</span>Между буквами<b id="gapCount"></b>'+icon('chev',14)+'</button>'+
  '<textarea rows="3" id="words" aria-label="Текст">'+escapeText(o.text)+'</textarea>'+
  '<div class="row">'+select('font','Шрифт',optsFont,o.font)+field('objColor','Цвет текста','<input id="objColor" type="color" value="'+o.color+'">')+'</div>'+
  '<div class="row">'+check('bold','Плотнее',o.bold)+check('autoFit','По рамке',o.fit)+'</div>'+
  select('align','Выравнивание',[['left','Слева'],['center','По центру'],['right','Справа']],o.align)+
  propsSlider('size','Кегль, пт',1,Math.max(240,Math.ceil(pt)),+pt.toFixed(2),'',.5)+
  propsSlider('tracking','Трекинг',-15,75,Math.round(o.tracking*100),'%')+
  propsSlider('leading','Интерлиньяж',50,360,+pct.toFixed(2),'%')
 }else html+='<button type="button" class="soft" id="focusObject19">'+icon('photo')+'Сделать главным фото</button><button class="soft" id="imgReplace">'+icon('photo')+'Заменить фото</button>'+
  propsSlider('crop','Кадрирование',100,400,o.crop,'%')+propsSlider('panX','Внутри по X',-100,100,o.panX,'%')+propsSlider('panY','Внутри по Y',-100,100,o.panY,'%');
 html+='<hr>'+check('objFollow','Двигать вместе с макетом',!!o.follow)+'<h3>Положение, %</h3><div class="coords">'+['x','y','w','h'].map((k,i)=>field('o-'+k,['X','Y','Ш','В'][i],'<input id="o-'+k+'" type="number" step=".1" value="'+(+(o[k]*100).toFixed(2))+'">')).join('')+'</div>'+
  propsSlider('angle','Поворот',-180,180,o.angle,'°')+propsSlider('alpha','Непрозрачность',0,100,o.alpha,'%')+
  propsSlider('contrast','Контраст',0,200,o.contrast,'%')+propsSlider('gray','Чёрно-белое',0,100,o.gray,'%')+propsSlider('grain','Зерно',0,100,o.grain,'%');
 if(o.source)html+=select('erase','На прежнем месте',[['auto','Подобрать цвет фона'],['none','Оставить оригинал'],['#ffffff','Белая бумага'],['#000000','Чёрная бумага'],['custom','Свой цвет']],['auto','none','#ffffff','#000000'].includes(o.erase)?o.erase:'custom')+'<input type="color" id="customBg" aria-label="Цвет фона" value="'+(o.erase.startsWith('#')?o.erase:'#faf7ee')+'">';
 html+='<div class="row"><button class="soft" id="copyObj">Дублировать</button><button class="soft" id="removeObj">'+(o.source?(o.hide?'Показать':'Скрыть'):'Удалить')+'</button></div>'+(o.source?'<button id="revertObj" class="soft">Вернуть исходник</button>':'');
 const canPin=typeof togglePin==='function'&&!o.freeLine&&!o.hide&&(o.liveId||live&&(o.kind==='text'||o.asset));
 props.innerHTML=(canPin?'<button type="button" class="soft" id="pinObject">'+lockGlyph(false)+(o.liveId?.includes('@text.')?'Закрепить абзац':'Закрепить элемент')+'</button>':'')+html;
 if(canPin)click('#pinObject',()=>togglePin(current(),{obj:o}));
 $('#objFollow').onchange=e=>changeElement(a=>{a.follow=e.target.checked;a.anchor=stageAnchor(current().s)});
 const del=()=>{
  if(objects().includes(o)){
   record();keepObject(o);objects().splice(objects().indexOf(o),1);
   resetTypePoint13(current(),o.liveId||o.lockId);
   if(o.lockId&&current().typeBands){
    delete current().typeBands[o.lockId];
    if(!Object.keys(current().typeBands).length)delete current().typeBands
   }
   requestPaint()
  }
  selection=null;renderProps()
 };
 if(txt){
  textPanel12(o,props,$('#objectLayout'));
  if(!o.liveId||o.freeLine)textStyles14(o,props);
  const words=$('#words');
  const syncLead=()=>{$('#o-leading').closest('.oslider').hidden=!words.value.includes('\n')};
  syncLead();
  const gapCount=()=>{$('#gapCount').textContent=Object.keys(o.gaps||{}).length||''};
  $('#objectLayout').hidden=o.liveRole==='accent'||!o.source||!!o.freeLine;
  if(o.freeLine){
   $('#asOther').hidden=true;$('#objFollow').parentElement.hidden=true;
   $('#revertObj').hidden=true
  }
  click('#objectLayout',()=>openTextAt(o.x+o.w/2,o.y+o.h/2,true,o.text,'block',o.liveId));
  gapCount();click('#openGaps',()=>openGapEditor(o,words));
  let textEdit=false;
  const heading=o.liveRole==='head'&&!o.freeLine&&!objects().includes(o)&&o.liveId?.includes('@text.');
  const parts=heading?selectedLines12(o).map(r=>r.text):[];
  words.oninput=()=>{
   if(!textEdit){record();textEdit=true}
   if(parts.length){
    parts[o.liveRow||0]=words.value;
    setTitle17(powerOwner(current(),o.liveId),o.liveBlock,parts.join('\n'));
    o.text=words.value;delete buffer.frozen;requestPaint();return
   }
   keepObject();
   if(breakLooseTitle17(o,words))return;
   textMode(o);
   if((o.freeLine||o.lineSet)&&/[\r\n]/.test(words.value))words.value=words.value.replace(/[\r\n]+/g,' ');
   if(o.gaps)o.gaps=window.remapGaps(o.text,words.value,o.gaps);
   if(!o.freeLine)liveWordEdit(o,words.value);
   o.text=words.value;syncLead();fitLoose12(o);propPosition();gapCount();refreshLayers();requestPaint();markBox(o)
  };words.onblur=()=>textEdit=false;
  for(let [id,key] of [['font','font'],['align','align'],['objColor','color'],['autoFit','fit'],['bold','bold']]){
   $('#'+id).onchange=e=>changeElement(a=>{textMode(a);if(key==='color')a.customInk=true;if(key==='bold')delete a.weight14;a[key]=e.target.type==='checkbox'?e.target.checked:e.target.value;if(key==='fit'&&a.fit)resetTypePoint13(current(),a.liveId||a.lockId);fitLoose12(a);propPosition()})
  }
  click('#asOther',()=>imagePick('replace'))
 }else{
  $('#focusObject19').hidden=!!(o.hide||!(o.liveId||o.asset||o.lockId)||lockedObject(o));
  click('#focusObject19',()=>startPhoto19(o));
  click('#imgReplace',()=>imagePick('replace'));
  click('#asOther',()=>{changeElement(a=>{a.asset=null;a.kind='text';a.rewrite=true;a.text='Новый текст';delete a.gaps;a.size=a.h*.82;a.fit=true},true);$('#words').focus();$('#words').select()})
 }
 for(let k of ['x','y','w','h'])$('#o-'+k).onchange=e=>{changeElement(a=>a[k]=clamp(+e.target.value/100,'wh'.includes(k)?.004:-1,2));propPosition()};
 $$('.oslider input').forEach(el=>{
  const k=el.id.slice(2);
  slider(el,n=>{
   keepObject();
   if(k==='size'){
    const uid=o.liveId||(o.lockId??='manual@'+Date.now()+'-'+objects().indexOf(o));
    setTypePoint13(current(),uid,n);
    $('#autoFit').checked=false;
    if(!o.rewrite&&o.liveId&&!o.freeLine){
     o.fit=false;o.size=n/baseSize(current()).h;
     if($('#linePt13')!==document.activeElement)$('#linePt13').value=n;
     return
    }
   }
   if(k==='leading'){
    const u=current(),uid=o.liveId||(o.lockId??='manual@'+Date.now()+'-'+objects().indexOf(o));
    if(o.fit){
     const page=baseSize(u),run=liveApplyEdits([],[o],page,u)[0];
     if(run)o.size=run.px;
     o.fit=false;$('#autoFit').checked=false
    }
    setTypeLead17(u,uid,n)
   }
   if(['size','leading','tracking'].includes(k)){textMode(o);if(k==='size'){o.fit=false;$('#autoFit').checked=false}}
   o[k]=k==='size'?n/baseSize(current()).h:['tracking','leading'].includes(k)?n/100:n;
   if(k==='size'||k==='tracking')fitLoose12(o);
   if(k==='size'){if($('#linePt13')!==document.activeElement)$('#linePt13').value=n}
   else $('#num-'+k).textContent=n+(k==='angle'?'°':'%');
   markBox(o);propPosition()
  },refreshLayers)
 });
 if(txt){
  const range=$('#o-size'),label=$('#num-size');
  label.innerHTML='<input type="number" id="linePt13" aria-label="Кегль строки в пунктах" min="1" max="640" step="0.01" value="'+label.textContent+'">';
  const field=$('#linePt13');
  field.oninput=()=>{
   if(!field.value||+field.value<1||+field.value>640)return;
   range.setAttribute('max',Math.max(+range.max,+field.value));range.setAttribute('step','.01');range.value=field.value;
   range.oninput()
  };
  field.onchange=()=>{range.onchange();field.value=range.value};
  field.onkeydown=e=>{if(e.key==='Enter')field.blur()};
  field.onfocus=()=>field.select()
 }
 if(o.source){
  if(o.liveId)$('#erase').parentElement.hidden=true;
  const bg=$('#customBg');bg.hidden=$('#erase').value!=='custom';
  $('#erase').onchange=e=>{bg.hidden=e.target.value!=='custom';changeElement(a=>a.erase=bg.hidden?e.target.value:bg.value)};
  bg.onchange=()=>changeElement(a=>a.erase=bg.value);
  click('#revertObj',del)
 }
 click('#removeObj',()=>{if(o.source)changeElement(a=>a.hide=!a.hide,true);else del()});
 click('#copyObj',()=>{
  let n=clone(o);delete n.layerId16;delete n.lockId;delete n.lineSet;delete n.lineOrder;delete n.lineView;n.x=clamp(n.x+.038,-.9*n.w,.93);n.y=clamp(n.y+.046,-.9*n.h,.93);n.erase='none';n.hide=false;
  record();
  if(o.freeLine||!o.liveId&&o.lockId){
   const style=current().typeBands?.[o.liveId||o.lockId]||current().typeBands?.[pinKey(o.liveId)];
   if(o.freeLine){
    textMode(n);delete n.freeLine;
    Object.assign(n,{source:null,liveId:null,liveRole:null,liveBlock:null,liveRow:null,origin:null,fit:false,follow:false})
   }
   if(style){n.lockId='manual@'+Date.now()+'-'+objects().length;current().typeBands[n.lockId]={...style}}
  }
  selection=n;keepObject();requestPaint();renderProps()
 });
 if(typeof mountOffer11==='function')mountOffer11(o);
 $('#properties').scrollTop=live?prevScroll:0
}
function imagePick(action){objectImgAction=action;$('#photoFile').value='';$('#photoFile').click()}
async function assetFromBytes(bytes){
 const mime=bytes[0]===137?'image/png':bytes[0]===255?'image/jpeg':bytes[0]===82?'image/webp':'image/avif';
 const b=new Blob([bytes],{type:mime}),url=URL.createObjectURL(b);
 try{const im=new Image();im.src=url;await im.decode();return im}finally{URL.revokeObjectURL(url)}
}
$('#photoFile').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  const bytes=new Uint8Array(await file.arrayBuffer()),im=await assetFromBytes(bytes);
  const key='img'+Date.now().toString(36);assets[key]=im;assetData[key]=bytes;
  if(objectImgAction==='focus19'){insertPhoto19(key,im);return}
  if(objectImgAction==='add'||!selection){
   const ratio=(im.naturalWidth/im.naturalHeight)*buffer.input.canvas.height/buffer.input.canvas.width;
   const w=Math.min(.48,.54*ratio),h=w/ratio;
   selection=elementOf({type:'image',...objectRect(.5-w*.5,.5-h*.5,w,h)},false)
  }
  objectTool='pick';changeElement(a=>Object.assign(a,{kind:'image',asset:key,hide:false,rewrite:true,crop:100,panX:0,panY:0}),true)
 }catch{notify('Не удалось открыть фото. Попробуй PNG, JPEG или WebP')}
};
click('#elements',()=>activateObjects(!objectMode));
holder.ondblclick=e=>{
 if(!buffer||compare||selMode||modal.open)return;
 if(typeof inspectorState11!=='undefined'&&inspectorState11.inline&&selection?.para11){$('#ipCopy11')?.focus();return}
 if(readHit(e))return;
 if(!objectMode)activateObjects(true);
 const a=hit(...pointerPos(e));if(a)selection=a;renderProps();
 if($('#words')){$('#words').focus();$('#words').select()}
};
function objectDown(e){
 if(objectTool==='para'&&typeof inspectAt11!=='function'){openTextAt(...pointerPos(e),true);return}
 if(!selection?.scope15&&objectTool!=='rect'&&objectTool!=='para'&&!e.target?.getAttribute?.('data-unit')&&!e.target?.getAttribute?.('data-band')&&readHit(e))return;
 const [x,y]=pointerPos(e);
 const drawing=objectTool==='rect',resize=e.target.id==='handle'&&selection;
 if(!resize&&!selection?.scope15){
  if(typeof inspectAt11==='function'&&(objectTool==='para'||objectTool==='pick'&&inspectorState11.inline)){
   inspectAt11(x,y,e.target?.getAttribute?.('data-unit')||null,true,e.target?.getAttribute?.('data-band'));
   if(!objectMode||!selection)return
  }else selection=drawing?null:expandParagraph12(hit(x,y))
 }
 if(typeof preparePanel11==='function')preparePanel11();
 if(lockedObject(selection)){grab=null;renderProps();return}
 grab={x,y,drawing,resize,before:snapshot(),orig:selection?{...selection}:null,moved:false};
 if(grab.orig?.para11)grab.base11=paragraphSnapshot11(selection);
 if(grab.orig?.scope15)grab.base15=moveSnapshot15(current(),selection);
 if(selection?.joined12)grab.rowBase12=selection.rows12.map(r=>({x:r.x,y:r.y}));
 grab.band12=e.target?.getAttribute?.('data-band');
 grab.word12=e.target?.getAttribute?.('data-band-word');
 if(typeof guidePrep11==='function'&&grab.orig&&!selection?.scope15)guidePrep11(grab);
 markBox(selection);if(!drawing&&!selection)renderProps()
}
function objectMove(e){
 const [x,y]=pointerPos(e);
 if(!grab){if(!selection)markBox(hit(x,y),true);return}
 const dx=x-grab.x,dy=y-grab.y,a=grab.orig;
 if(!grab.moved&&Math.abs(dx)+Math.abs(dy)<.002)return;
 grab.moved=true;
 if(grab.drawing){
  grab.rect=objectRect(Math.min(grab.x,x),Math.min(grab.y,y),Math.abs(dx),Math.abs(dy));
  markBox(grab.rect);return
 }
 if(!a||!selection)return;
 if(a.scope15){
  const x=e.shiftKey&&Math.abs(dy)>Math.abs(dx)?0:dx;
  const y=e.shiftKey&&Math.abs(dx)>=Math.abs(dy)?0:dy;
  dragMove15(selection,grab.base15,x,y);
  selection.x=a.x+x;selection.y=a.y+y;
  markBox(selection);requestPaint();return
 }
 if(!selection.rows12&&!selection.art11&&typeof mountDrag11==='function'&&mountDrag11(e)){hideGuides11();return}
 if(!selection.para11&&!selection.art11)keepObject();
 if(grab.resize){
  selection.w=clamp(a.w+dx,.005,2);selection.h=e.shiftKey?selection.w*a.h/a.w:clamp(a.h+dy,.005,2)
 }else{
  selection.x=clamp(a.x+(e.shiftKey&&Math.abs(dy)>Math.abs(dx)?0:dx),-.95*a.w,.99);
  selection.y=clamp(a.y+(e.shiftKey&&Math.abs(dx)>=Math.abs(dy)?0:dy),-.95*a.h,.99)
 }
 if(typeof snap11==='function')snap11(e,grab,selection);
 if(selection.joined12)translateRows12(selection,selection.x-a.x,selection.y-a.y,grab.rowBase12);
 if(selection.art11)artMove11(selection,a);
 if(selection.para11)moveParagraph11(selection,selection.x-a.x,selection.y-a.y,grab.base11,grab.resize);
 markBox(selection);propPosition();requestPaint()
}
function objectUp(){
 if(!grab)return;
 if(typeof hideGuides11==='function')hideGuides11();
 if(typeof mountDrop11==='function'&&mountDrop11())return;
 if(!selection?.scope15&&objectTool==='pick'&&!grab.band12&&!grab.moved&&!selection?.rows12&&selection?.kind==='text'&&selection.liveRole!=='accent'&&!objects().includes(selection)){
  const {x,y}=grab;grab=null;
  if(typeof inspectAt11==='function')inspectAt11(x,y,selection.liveId);else openTextAt(x,y,true,selection.text,'block',selection.liveId);return
 }
 if(grab.drawing&&grab.rect?.w>.003&&grab.rect.h>.003){
  selection=elementOf({type:'image',...grab.rect});objectTool='pick'
 }else if(grab.moved&&grab.orig)record(grab.before);
 grab=null;
 if(selection?.para11)refreshParagraph11(selection);
 if(selection?.scope15)refreshMove15(selection);
 renderProps();fit()
}
function objectKey(e){
 if(!objectMode||!selection)return false;
 if(selection.scope15){
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return false;
  const n=e.shiftKey?10:1,{w,h}=sheetGeometry11();
  const base=moveSnapshot15(current(),selection);
  record();dragMove15(selection,base,n*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))/w,n*((e.key==='ArrowDown')-(e.key==='ArrowUp'))/h);
  refreshMove15(selection);requestPaint();return true
 }
 if(e.key==='Delete'||e.key==='Backspace'){$('#removeObj')?.click();return true}
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return false;
 const px=e.shiftKey?10:1;
 if(selection.rows12){
  if(!selection.joined12||lockedObject(selection))return true;
  const {w,h}=sheetGeometry11();
  record();translateRows12(selection,px*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))/w,px*((e.key==='ArrowDown')-(e.key==='ArrowUp'))/h);
  markBox(selection);requestPaint();return true
 }
 if(selection.art11){
  const d=sheetGeometry11(),o=selection,a={...o};
  record();o.x+=px*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))/d.w;
  o.y+=px*((e.key==='ArrowDown')-(e.key==='ArrowUp'))/d.h;
  artMove11(o,a);markBox(o);requestPaint();return true
 }
 if(selection.para11){
  if(lockedObject(selection))return true;
  const {w,h}=sheetGeometry11();
  record();
  moveParagraph11(selection,px*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))/w,px*((e.key==='ArrowDown')-(e.key==='ArrowUp'))/h);
  refreshParagraph11(selection);renderProps();requestPaint();return true
 }
 changeElement(a=>{a.x+=px*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))/(holder.clientWidth||sheet.width);a.y+=px*((e.key==='ArrowDown')-(e.key==='ArrowUp'))/(holder.clientHeight||sheet.height)});
 propPosition();return true
}

