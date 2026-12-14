// The context panel edits the existing paragraph and object models. Temporary
// selections never enter u.objects, so neither previews nor exports gain copies.
const inspectorState11={inline:false,guides:true,auto:false,pending:null,paint:0};
function markEdit11(o){
 if(o&&inspectorState11.auto&&!o.hide&&!o.freeLine)inspectorState11.pending={u:current(),o,buf:buffer}
}
function protectEdit11(){
 const pending=inspectorState11.pending;
 inspectorState11.pending=null;
 if(!pending||!inspectorState11.auto)return;
 const {u,o,buf}=pending;
 if(!units.includes(u)||!buf||o.hide||isUnitLocked(u)||!o.para11&&!u.objects?.includes(o))return;
 let uid=o.liveId||o.lockId;
 if(!uid&&(o.kind==='text'||o.asset))uid=o.lockId='manual@'+Date.now()+'-'+u.objects.indexOf(o);
 if(!uid||isPinnedUid(u,uid))return;
 const rows=uid.includes('@text.')?textLeaves(u,buf)[o.liveSide||0]?.blocks.find(b=>b.rows[0]===o.liveBlock)?.rows:[];
 const pin=createPin(u,liveScene(u,buf),uid,rows||[]);
 if(pin)(u.pins??=[]).push(pin);
 else notify('Не удалось закрепить слой. Проверь его в списке слоёв.')
}
function leaveInspector11(){
 cancelAnimationFrame(inspectorState11.paint);
 hideGuides11();
 protectEdit11()
}
function preparePanel11(){
 if(inspectorState11.pending&&inspectorState11.pending.o!==selection)protectEdit11()
}
function inspectorTools11(o){
 const head=objPanel.querySelector('h2');
 head.textContent=!o?'Элементы':o.para11?({head:'Заголовок',body:'Абзац',note:'Подпись',folio:'Колонтитул'}[o.liveRole]||'Абзац'):o.kind==='text'?(o.liveRole==='accent'?'Акцент':'Строка'):o.liveId||o.asset?'Фото':'Фрагмент';
 objPanel.classList.toggle('ipDirect11',!!(o&&inspectorState11.inline));
 if(!o)return;
 const tools=document.createElement('div');
 tools.className='ipOptions11 row';
 tools.innerHTML=check('ipSnap11','Привязка',inspectorState11.guides)+check('ipAuto11','Закреплять правки',inspectorState11.auto);
 objPanel.insertBefore(tools,$('#properties'));
 $('#ipSnap11').title='Привязка к полям и объектам. Зажми Ctrl или ⌘ для временного отключения.';
 $('#ipSnap11').onchange=e=>{inspectorState11.guides=e.target.checked};
 $('#ipAuto11').title='При смене выделения защити изменённый элемент от перевёрстки и рандома';
 $('#ipAuto11').onchange=e=>{
  inspectorState11.auto=e.target.checked;
  if(e.target.checked){markEdit11(o);notify('При смене выделения элемент закрепится. Снять защиту можно в «Слоях».')}
  else inspectorState11.pending=null
 };
 if(lockedObject(o)||o.freeLine)$('#ipAuto11').disabled=true;
 else elementPowerPanel(o);
 if(inspectorState11.inline&&!o.para11&&!o.freeLine&&o.kind==='text'&&paragraphInfo11(o)&&!lockedObject(o)){
  const back=document.createElement('button');back.className='soft';back.id='ipBack11';back.textContent='К абзацу';
  objPanel.insertBefore(back,$('#properties'));
  back.onclick=()=>{
   const row=targets.find(t=>t.liveId===o.liveId);if(!row)return;
   const bounds=targets.filter(t=>pinKey(t.liveId)===pinKey(o.liveId));
   selection=Object.assign(elementOf(row),blockEnvelope(bounds),{para11:true,angle:0});
   renderProps()
  }
 }
 if(inspectorState11.inline)$('#doneObj').title='К настройкам разворота · Esc'
}
function paragraphInfo11(o){
 if(o?.liveBlock==null||o.liveRole==='accent'||!o.liveId?.includes('@text.'))return;
 const entry=textLeaves(current(),buffer)[o.liveSide||0];
 const block=entry?.blocks.find(b=>b.rows[0]===o.liveBlock);
 if(!block)return;
 const lines=blockRowIds(entry.print,block).map(i=>entry.print.lines[i]).filter(Boolean);
 if(lines.length)return {entry,block,lines,edit:entry.leaf.textEdits?.find(v=>v.rows.includes(o.liveBlock))}
}
function paragraphEdit11(info){
 if(info.edit)return info.edit;
 const {entry,block}=info;
 const item={rows:block.rows.slice(),role:block.role};
 (entry.leaf.textEdits??=[]).push(item);
 return info.edit=item
}
function paragraphSnapshot11(o){
 const info=paragraphInfo11(o);
 if(!info)return;
 const {entry,block,lines,edit}=info;
 return {entry,block,edit,move15:moveSnapshot15(current(),o),width:edit?.width||textMetrics(lines,block.role,baseSize(entry.leaf),entry.leaf.s).width,w:o.w}
}
function moveParagraph11(o,dx,dy,base=paragraphSnapshot11(o),resize=false){
 if(!base||lockedObject(o))return;
 if(resize)paragraphEdit11(base).width=clamp(base.width*o.w/Math.max(.0001,base.w),.01,1);
 else dragMove15(o,base.move15,dx,dy);
 if(o===selection)markEdit11(o)
}
function refreshParagraph11(o){
 if(!o?.para11||o!==selection||!objectMode||!buffer)return;
 const scene=liveScene(current(),buffer);
 targets=spreadTargets(scene).filter(a=>a.w>0&&a.h>0).sort((a,b)=>Number(a.role==='accent')-Number(b.role==='accent')||a.w*a.h-b.w*b.h);
 const bounds=targets.filter(t=>t.liveId&&pinKey(t.liveId)===pinKey(o.liveId));
 if(bounds.length){
  Object.assign(o,blockEnvelope(bounds));markBox(o);
  const info=$('#ipSummary11');
  if(info){
   const over=o.x<-.0001||o.y<-.0001||o.x+o.w>1.0001||o.y+o.h>1.0001;
   const warning=over?'Часть текста выходит за обрез':paragraphWarning14(scene,o);
   info.classList.toggle('ipWarn11',!!warning);
   const row=scene?.items.find(q=>q.type==='text'&&q.uid===o.liveId);
   const pct=displayedLeading17(scene,o.liveId,row?.printLeading);
   const step=pct&&row?pointText13(pct*row.px*scene.h/100).replace('.',','):'';
   info.textContent=warning||(bounds.length===1?'Одна строка · интерлиньяж виден со второй':bounds.length+' стр.'+(step?' · шаг '+step+' пт':''));
   const field=$('#ip11_leading');
   if(field&&field!==document.activeElement&&pct)field.value=pointText13(pct)
  }
 }
}
function inspectAt11(x,y,uid,down=false,band=false){
 if(!buffer||modal.open||!current()||current().special||compare||selMode)return;
 if(isUnitLocked(current())){notify('Сначала сними защиту листа');return}
 const fresh=!objectMode;
 if(fresh)activateObjects(true,true);
 if(!objectMode)return;
 inspectorState11.inline=true;
 let o=uid&&objects().find(a=>!a.hide&&(a.layerId16||a.liveId||a.lockId)===uid);
 const row=uid&&targets.find(t=>t.liveId===uid);
 if(!o&&row)o=elementOf(row);
 if(!o){
  const mode=objectTool;objectTool='pick';o=hit(x,y);objectTool=mode
 }
 if(!o)o=pickArt11(x,y);
 if(!o){
  if(!fresh&&objectTool==='para'){selection=null;renderProps();return}
  activateObjects(false);return
 }
 if(!band&&!objects().includes(o)&&o.kind==='text'&&o.liveRole!=='accent'&&!lockedObject(o)){
  if(paragraphInfo11(o)){
   if(selection?.para11&&pinKey(selection.liveId)===pinKey(o.liveId)){
    selection.liveRow=o.liveRow;selection.liveId=o.liveId;o=selection
   }else{
    const related=targets.filter(t=>t.liveId&&pinKey(t.liveId)===pinKey(o.liveId));
    if(related.length)Object.assign(o,blockEnvelope(related),{para11:true,angle:0})
   }
  }
 }
 o=expandParagraph12(o);
 if(selection!==o)protectEdit11();
 selection=o;
 if(!down||lockedObject(o))renderProps();
 markBox(o)
}
function renderParagraph11(o){
 const state=paragraphInfo11(o);
 if(!state){selection=null;renderProps();return}
 const {entry,block,lines,edit}=state;
 const unit=current(),id=block.rows[0],props=$('#props'),row=Math.max(0,Math.min(o.liveRow||0,lines.length-1));
 const hasLines=Object.values(edit?.lines||{}).some(v=>v.text!=null);
 const isTitle=o.liveRole==='head'||block.role==='head'||edit?.heading;
 const manual=isTitle?titleText17(entry.leaf,id):null;
 const copy=manual??(hasLines?edit.lineCopy??joinBlockText(lines):edit?.text??joinBlockText(lines));
 const spec={...textMetrics(lines,block.role,baseSize(entry.leaf),entry.leaf.s),...edit};
 const group=pinKey(o.liveId);
 const direct=inspectStyle14(unit,o,spec,edit);
 const parts=[['size','Кегль, пт',1,640,.5],['leading','Интерлиньяж, %',50,360,1],['tracking','Межбуквенное, %',-18,130,.5],['width','Ширина, %',1,100,.5,100]];
 const ws=f=>typeFiles.filter(t=>t.family===f).map(t=>[t.weight,String(t.weight)]);
 const name=f=>families.includes(f)?f:'Onest';
 const font=name(spec.font),weight=(f,w)=>faceFor(f,w).weight;
 props.innerHTML='<div class="switch ipMode11"><button type="button" class="chosen">Абзац</button><button type="button" id="ipLine11">Строка '+(row+1)+'</button></div>'+
  '<textarea id="ipCopy11" aria-label="Текст всего абзаца" spellcheck="true" lang="ru"></textarea>'+
  '<div class="row ipMeta11"><small id="ipSummary11"></small><button id="ipPin11" class="link" title="Закрепить абзац">'+lockGlyph(false)+'Закрепить</button></div>'+
  '<div class="ipGrid11">'+select('ipFont11','Гарнитура',families.map(f=>[f,f]),font)+select('ipWeight11','Начертание',ws(font),weight(font,spec.weight))+
  parts.map(([k,l,min,max,step,m=1])=>field('ip11_'+k,l,'<input id="ip11_'+k+'" type="number" step="'+step+'" min="'+min+'" max="'+max+'" value="'+(Math.round(spec[k]*m*100)/100)+'">')).join('')+
  select('ipAlign11','Выравнивание',[['left','Слева'],['center','По центру'],['right','Справа'],['justify','По ширине']],spec.align)+
  field('ipColor11','Цвет текста','<input id="ipColor11" type="color" value="'+(/^#[0-9a-f]{6}$/i.test(spec.color)?spec.color:'#171719')+'">')+'</div>'+
  '<button class="soft" id="ipLayout11">'+icon('grid',16)+'Композиции абзаца</button>'+
  '<button class="link" id="ipUndo11">Сбросить правки абзаца</button>';
 textPanel12(o,props,$('#ipCopy11'));textStyles14(o,props);movePanel15(o,props);orderParagraph20(props);
 const input=$('#ipCopy11');input.value=copy;
 if(isTitle){
  const controls=props.querySelector('.titleActions17');
  if(controls){props.querySelector('.ipMode11').after(input);input.after(controls)}
  input.setAttribute('aria-label','Текст заголовка');
  input.title='Enter переносит текст на следующую строку'
 }
 const reset=$('#ipUndo11');reset.disabled=manual==null&&!edit&&!direct&&!typeLead17(unit,group)&&!typePoint13(unit,o.liveId)&&!moveValue15(unit,o).some(Boolean);
 let last=null;
 function repaint(keepFlow=false){
  if(!objectMode||selection!==o)return;
  if(!keepFlow&&eff(unit.s))unit.s.keep=true;
  if(!keepFlow&&entry.leaf.local)entry.leaf.s.keep=true;
  focusHash=focusSignature(st());
  delete buffer.frozen;requestPaint();
  cancelAnimationFrame(inspectorState11.paint);
  inspectorState11.paint=requestAnimationFrame(()=>refreshParagraph11(o))
 }
 function patch(el,changes){
  if(selection!==o||current()!==unit||lockedObject(o))return;
  if(last!==el){record();last=el;el.onblur=()=>last=null}
  if('text' in changes&&isTitle&&(changes.text.includes('\n')||titleText17(entry.leaf,id)!=null)){
   setTitle17(entry.leaf,id,changes.text);
   reset.disabled=false;markEdit11(o);repaint(true);return
  }
  if('leading' in changes){
   if(direct)editStyle14(unit,direct,changes);
   setTypeLead17(unit,group,changes.leading);
   reset.disabled=false;markEdit11(o);repaint(true);return
  }
  if(direct&&editStyle14(unit,direct,changes)){
   reset.disabled=false;markEdit11(o);repaint(true);return
  }
  if('size' in changes){
   setTypePoint13(unit,group,changes.size);
   reset.disabled=false;markEdit11(o);repaint(true);return
  }
  const target=paragraphEdit11(state);
  if('text' in changes){
   if(unit.objects?.length){
    unit.objects=unit.objects.filter(v=>!v.directText||v.liveBlock!==id||(v.liveSide||0)!==entry.i);
    editableLayers=null
   }
   delete target.lineCopy;
   for(const v of Object.values(target.lines||{})){delete v.text;delete v.sourceText}
  }
  Object.assign(target,changes);
  reset.disabled=false;markEdit11(o);repaint()
 }
 input.oninput=()=>patch(input,{text:input.value});
 const fontEl=$('#ipFont11'),wEl=$('#ipWeight11');
 fontEl.onchange=()=>{
  const f=fontEl.value,v=weight(f,+wEl.value);
  wEl.innerHTML=opts(ws(f),v);
  patch(fontEl,{font:f,weight:v})
 };
 wEl.onchange=()=>patch(wEl,{weight:+wEl.value});
 $('#ipAlign11').onchange=e=>patch(e.target,{align:e.target.value});
 $('#ipColor11').oninput=e=>patch(e.target,{color:e.target.value});
 for(const [k,,min,max,,m=1] of parts){
  const field=$('#ip11_'+k);
  field.oninput=()=>{if(field.value!==''&&Number.isFinite(+field.value))patch(field,{[k]:clamp(+field.value,min,max)/m})};
  field.onchange=()=>{field.value=field.value===''?spec[k]*m:clamp(+field.value,min,max)}
 }
 reset.onclick=()=>{
  if(lockedObject(o)||reset.disabled)return;
  record();inspectorState11.pending=null;resetTypePoint13(unit,group,true);setTypeLead17(unit,group,null);
  setTitle17(entry.leaf,id,null);
  setMove15(o,moveSnapshot15(unit,o),[0,0]);
  if(direct)proSet(unit,direct,true);
  if(state.edit){
   entry.leaf.textEdits=entry.leaf.textEdits.filter(v=>v!==state.edit);
   if(!entry.leaf.textEdits.length)delete entry.leaf.textEdits
  }
  repaint(!state.edit);renderProps()
 };
 click('#ipLine11',()=>{
  const t=targets.find(t=>t.liveId===o.liveId)||targets.find(t=>pinKey(t.liveId)===pinKey(o.liveId));
  if(!t)return;
  selection=objects().find(a=>a.liveId===t.liveId)||elementOf(t);renderProps();
  $('#words')?.focus()
 });
 click('#ipPin11',()=>{inspectorState11.pending=null;togglePin(unit,{uid:o.liveId,rows:block.rows})});
 click('#ipLayout11',()=>{
  openTextAt(o.x+o.w/2,o.y+o.h/2,true,o.text,'block',o.liveId);
  if(modal.open&&$('#paraGrid'))$('[data-block-view="styles"]')?.click()
 });
 if(typeof styleOffer11==='function')styleOffer11({entry,block,selection,container:props});
 if(typeof mountOffer11==='function')mountOffer11(o);
 refreshParagraph11(o)
}

// Compute guides in document space, with a zoom-independent pixel tolerance.
// The source frame can be inset when the user chooses another trim size.
function sheetGeometry11(){
 const rect=holder.getBoundingClientRect(),u=current(),dim=dimensions(u),src=buffer.input.canvas;
 const W=rect.width||sheet.width,H=rect.height||sheet.height;
 const [l,t,w,h]=containBox(src.width,src.height,W,H,keepSource(st())&&st().fit==='cover'?'contain':st().fit);
 return {l,t,w,h,W,H,mmX:w/W*dim.w*25.4/72,mmY:h/H*dim.h*25.4/72}
}
function guidePrep11(g){
 const u=current(),a=g.orig,{l,t,w,h,W,H,mmX,mmY}=g.geo=sheetGeometry11();
 const x0=-l/w,y0=-t/h,x1=(W-l)/w,y1=(H-t)/h;
 const m=pressProfile.margin,sp=pressProfile.spine,spine=gutter(u);
 const xs=[x0,x1,(x0+x1)/2,x0+m/mmX,x1-m/mmX],ys=[y0,y1,(y0+y1)/2,y0+m/mmY,y1-m/mmY];
 if(u.spread)xs.push(spine,spine-sp/mmX,spine+sp/mmX,(x0+spine)/2,(spine+x1)/2);
 const other=[],groups=new Map();
 const shown=new Set(objects().map(q=>q.liveId).filter(Boolean));
 for(const q of targets){
  if(q.liveId&&(shown.has(q.liveId)||q.liveId===a.liveId||a.para11&&pinKey(q.liveId)===pinKey(a.liveId)))continue;
  if(q.role==='accent'||coordMatch(q,a.source))continue;
  if(q.type==='text'&&q.liveId){
   const id=pinKey(q.liveId);
   if(!groups.has(id))groups.set(id,[]);
   groups.get(id).push(q)
  }else other.push(q)
 }
 for(const group of groups.values())other.push(blockEnvelope(group));
 for(const q of objects())if(!q.hide&&q!==selection&&!selection?.rows12?.includes(q))other.push(q);
 g.guides={xs,ys,other}
}
function hideGuides11(){
 const layer=$('#ipGuides11');if(layer)layer.hidden=true
}
function snap11(e,g,o){
 if(!g.guides||!inspectorState11.guides||e.metaKey||e.ctrlKey){hideGuides11();return}
 const {l,t,w,h,W,H,mmX,mmY}=g.geo;
 const {xs,ys,other}=g.guides;
 let layer=$('#ipGuides11');
 if(!layer){layer=document.createElement('div');layer.id='ipGuides11';holder.appendChild(layer)}
 layer.hidden=false;
 const guides=[];
 for(const [axis,key,scale,offset,total,roots] of [['x','w',w,l,W,xs],['y','h',h,t,H,ys]]){
  const vertical=axis==='x',cross=vertical?'y':'x',dim=vertical?'h':'w';
  if(g.resize&&!vertical&&(o.para11||e.shiftKey)||!g.resize&&g.orig[axis]===o[axis])continue;
  const ref=g.resize?[o[axis]+o[key]]:[o[axis],o[axis]+o[key],o[axis]+o[key]/2];
  let best=5.35,delta=0,pos;
  function test(v,penalty=0){
   for(const z of ref){
    const d=Math.abs(z-v)*scale+penalty;
    if(d<best){best=d;delta=v-z;pos=v}
   }
  }
  for(const z of roots)test(z);
  for(const q of other){
   const away=Math.max(0,q[cross]-o[cross]-o[dim],o[cross]-q[cross]-q[dim]);
   if(away>.34)continue;
   const p=.8+away*4;
   test(q[axis],p);test(q[axis]+q[key],p);test(q[axis]+q[key]/2,p+1)
  }
  if(pos!==undefined){
   if(g.resize){o[key]=Math.max(.005,o[key]+delta);if(e.shiftKey)o.h=o.w*g.orig.h/g.orig.w}
   else o[axis]+=delta;
   guides.push('<i class="ipGuide'+axis+'" style="'+(vertical?'left':'top')+':'+100*(offset+scale*pos)/total+'%"></i>')
  }
 }
 // Distances to the nearest aligned neighbour, or to the trim edge.
 let dX=o.x+l/w,dY=o.y+t/h;
 for(const q of other){
  if(q.y<o.y+o.h&&o.y<q.y+q.h&&q.x+q.w<=o.x)dX=Math.min(dX,o.x-q.x-q.w);
  if(q.x<o.x+o.w&&o.x<q.x+q.w&&q.y+q.h<=o.y)dY=Math.min(dY,o.y-q.y-q.h)
 }
 const num=n=>String(Math.round(n*10)/10).replace('.',',');
 const measure=g.resize?num(o.w*mmX)+' × '+num(o.h*mmY):'↔ '+num(dX*mmX)+'　↕ '+num(dY*mmY);
 guides.push('<span style="left:'+clamp(100*(l+w*(o.x+o.w/2))/W,15,85)+'%;top:'+clamp(100*(t+h*(o.y+o.h))/H,2,91)+'%">'+measure+' мм</span>');
 if(!g.resize){
  if(dX*w>8)guides.push('<b style="left:'+100*(l+w*(o.x-dX))/W+'%;top:'+100*(t+h*(o.y+o.h*.5))/H+'%;width:'+dX*w+'px"></b>');
  if(dY*h>8)guides.push('<b style="left:'+100*(l+w*(o.x+o.w*.5))/W+'%;top:'+100*(t+h*(o.y-dY))/H+'%;height:'+dY*h+'px"></b>')
 }
 layer.innerHTML=guides.join('')
}

// Geometry is measured on the final print surface, including format insets.
function pickArt11(x,y){
 if(x<0||y<0||x>1||y>1||typeof artList11!=='function')return null;
 const scene=liveScene(current(),buffer),d=sheetGeometry11();
 const X=x*d.w+d.l,Y=y*d.h+d.t;
 for(const {q,key} of artList11(current(),scene).reverse()){
  if(q.clip&&(X<q.clip[0]*d.W||X>(q.clip[0]+q.clip[2])*d.W||Y<q.clip[1]*d.H||Y>(q.clip[1]+q.clip[3])*d.H))continue;
  let {x:l,y:t,w,h}=q;
  if(q.type==='line'){
   let hit=false,minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
   for(let n=0;n<q.points.length;n++){
    const [a,b]=q.points[n];
    minX=Math.min(minX,a);minY=Math.min(minY,b);maxX=Math.max(maxX,a);maxY=Math.max(maxY,b);
    if(!n||hit)continue;
    const prev=q.points[n-1],dx=(prev[0]-a)*d.W,dy=(prev[1]-b)*d.H,rx=X-a*d.W,ry=Y-b*d.H;
    const v=clamp((rx*dx+ry*dy)/(dx*dx+dy*dy||1));
    if(Math.hypot(rx-v*dx,ry-v*dy)<Math.max(4,q.stroke*d.H*.5+2))hit=true
   }
   if(!hit)continue;
   l=minX;t=minY;w=maxX-minX;h=maxY-minY
  }else{
   if(X<l*d.W||X>(l+w)*d.W||Y<t*d.H||Y>(t+h)*d.H)continue;
   if(q.type==='ellipse'&&Math.hypot((X/d.W-l)/w-.5,(Y/d.H-t)/h-.5)>.5)continue
  }
  const patch=current().work11?.art?.[key]||{};
  return {kind:'art',art11:key,type:q.type,x:(l*d.W-d.l)/d.w,y:(t*d.H-d.t)/d.h,w:Math.max(.004,w*d.W/d.w),h:Math.max(.004,h*d.H/d.h),color:q.color||'#171719',alpha:Math.round(100*(q.opacity??1)),thickness:(q.stroke||.001)*scene.h,dx:patch.dx||0,dy:patch.dy||0}
 }
 return null
}
function articlePatch11(o){
 const work=current().work11??={};
 return (work.art??={})[o.art11]??={}
}
function artMove11(o,a){
 const d=sheetGeometry11(),p=articlePatch11(o);
 p.dx=o.dx=clamp(a.dx+(o.x-a.x)*d.w/d.W,-1,1);
 p.dy=o.dy=clamp(a.dy+(o.y-a.y)*d.h/d.H,-1,1)
}
function artPanel11(o){
 const text=({line:'Линия',ellipse:'Эллипс',rect:'Плашка'})[o.type];
 objPanel.querySelector('h2').textContent=text;
 $('#ipAuto11').parentElement.hidden=true;
 const line=o.type==='line',pt=Math.round(o.thickness*100)/100;
 $('#props').innerHTML=(o.type==='rect'?platePicker12('ipArtColor11','ipArtHex12',o.color):
  field('ipArtColor11','Цвет','<input type="color" id="ipArtColor11" value="'+(inkHex(o.color)||'#171719')+'">'))+
  (line?propsSlider('stroke11','Толщина',.05,Math.max(18,pt),pt,' пт',.05):'')+
  propsSlider('opacity11','Непрозрачность',1,100,o.alpha,'%')+
  '<p>Перетащи элемент на листе. Правка сохранится для этой композиции.</p><button class="soft" id="ipArtUndo11">Сбросить правки</button>';
 const col=$('#ipArtColor11');
 let before;
 const set=color=>{before??=snapshot();articlePatch11(o).color=o.color=color;requestPaint()};
 const done=()=>{if(before)record(before);before=null};
 if(o.type==='rect')bindPlatePicker12('ipArtColor11','ipArtHex12',set,done);
 else{col.oninput=()=>set(col.value);col.onchange=done}
 if(line)slider($('#o-stroke11'),v=>{articlePatch11(o).stroke=v/dimensions(current()).h;o.thickness=v;$('#num-stroke11').textContent=v+' пт'});
 slider($('#o-opacity11'),v=>{articlePatch11(o).opacity=v/100;o.alpha=v;$('#num-opacity11').textContent=v+'%'});
 click('#ipArtUndo11',()=>{if(current().work11?.art?.[o.art11]){record();delete current().work11.art[o.art11]}activateObjects(false);requestPaint()})
}
