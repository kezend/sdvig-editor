// Logical pages always keep their original position when they share a canvas.
const leavesOf=u=>u.prev||[u];
const allLeaves=()=>units.flatMap(leavesOf);
const pickedCount=()=>allLeaves().filter(x=>x.picked).length;
const hasPicked=u=>leavesOf(u).some(x=>x.picked);
function startNumber(i){let n=1;for(let k=0;k<i&&k<units.length;k++)n+=units[k].prev?2:1;return n}
// Selection indices still address source sheets. Labels follow physical folios,
// including a PDF containing an unsplit spread as a single source sheet.
function leafLabel(i){
 const u=units[i],n=u&&pubIndex().byObject.get(u)?.idx||startNumber(i);
 return num(n)+(u?.spread?'–'+num(n+1):'')
}
let onlyPicked=false,picking=false,lastPick=0,focusHash='',pairStorage=new Map();
function stepIndex(dir){
 for(let i=index+dir;i>=0&&i<units.length;i+=dir)if(!onlyPicked||hasPicked(units[i]))return i;
 return index
}
function chosenSide(u){
 if(!onlyPicked||!u.prev)return null;
 return u.prev[0].picked&&!u.prev[1].picked?0:u.prev[1].picked&&!u.prev[0].picked?1:null
}
function focusInput(){
 return sideTarget()?leafBuffer(buffer,current(),focusSide):buffer
}
function createHalves(u){
 if(!u.prev&&!u.halves)u.halves=['L','R'].map(cut=>makeUnit({...u.part,w:u.part.w/2,cut},false,{...fresh(),keep:!!u.s.keep,swaps:clone(u.s.swaps),protectPhotos:u.s.protectPhotos,glue:u.s.glue,noDup:!!u.s.noDup}));
 if(!u.prev&&u.halves&&u.story)u.halves.forEach((c,j)=>{if(typeof u.story[j]==='string')c.story=[u.story[j]]})
}
// A virtual side in the editor still uses the source spread's line IDs.
// Only renumber them when the side becomes a physical leaf of its own.
function splitTextRows(parent,halves,lines){
 const indexed=lines.map((q,i)=>({...q,sourceRow:i}));
 const owner=lines.map(q=>+(q.x+q.w*.5>=.5));
 const relative=values=>{
  const copy={...values};
  // Horizontal percentages now refer to half the old width. Point sizes,
  // vertical shifts and indents relative to a column stay as before.
  if(Number.isFinite(copy.width))copy.width=clamp(2*copy.width,.01,1);
  if(Number.isFinite(copy.dx))copy.dx=clamp(2*copy.dx,-1,1);
  return copy
 };
 for(const [side,c] of halves.entries()){
  // Include clipped runs in the numbering, just as raw() does. A run
  // crossing the seam has one owner, so its replacement is printed once.
  const cropped=mapRegions(indexed,side*.5,0,.5,1,0,0,1,1);
  const ids=new Map(cropped.map((q,i)=>[q.sourceRow,i]));
  const owns=i=>owner[i]===side&&ids.has(i);
  const source=partKey(parent.part)+'@text.';
  for(const field of ['itemPower','typePoints','typeLeads17','textMoves15'])for(const [key,p] of Object.entries(parent[field]||{})){
   if(!key.startsWith(source))continue;
   const [block,line]=key.slice(source.length).split('.');
   if(owns(+block))(c[field]??={})[partKey(c.part)+'@text.'+ids.get(+block)+'.'+line]=Array.isArray(p)?p.slice():{...p}
  }
  for(const [k,text] of Object.entries(parent.titleLines17||{}))if(owns(+k))setTitle17(c,ids.get(+k),text);
  const titles={...c.titles};
  for(const [k,v] of Object.entries(parent.titles||{}))if(owns(+k))titles[ids.get(+k)]=v;
  if(Object.keys(titles).length)c.titles=titles;
  for(const key of ['comps','textEdits']){
   const incoming=[];
   for(const item of parent[key]||[]){
    const rows=item.rows.filter(owns).map(i=>ids.get(i));
    if(!rows.length)continue;
    if(key==='comps'){incoming.push({...item,rows});continue}
    const edit=relative(item);edit.rows=rows;
    // A replacement paragraph is a single story, even if some source
    // lines straddle the gutter. Keep the story at its first baseline.
    if(edit.text!=null&&!owns(item.rows[0]))continue;
    if(item.lines){
     edit.lines={};
     for(const [n,values] of Object.entries(item.lines)){
      // With no paragraph rewrite a line index is local to the original
      // block. Once reflowed it belongs to the new text instead.
      const row=edit.text!=null||rows.length===item.rows.length?+n:rows.indexOf(ids.get(item.rows[n]));
      if(row>=0)edit.lines[row]=relative(values)
     }
    }
    incoming.push(edit)
   }
   if(incoming.length){
    const replaced=new Set(incoming.flatMap(a=>a.rows));
    c[key]=[...(c[key]||[]).filter(a=>!a.rows.some(i=>replaced.has(i))),...incoming]
   }
  }
 }
}
async function physicalHalves(u){
 const draft={...u,halves:u.halves?.map(c=>({...c}))};
 createHalves(draft);
 for(const c of draft.halves){
  c.picked=!!u.picked;
  if(u.uniformBody)setUniform(c,0,uniformMode(u,draft.halves.indexOf(c)));
  if(u.pagePoints)setPagePoint(c,0,pagePoint(u,draft.halves.indexOf(c)));
  if(u.textMoves15){
   const side=draft.halves.indexOf(c)?'right':'left';
   for(const suffix of ['','Copy','Read']){
    const a=u.textMoves15[side+suffix],b=u.textMoves15['both'+suffix];
    if(a||b)putMove15(c,'left'+suffix,[0,1].map(i=>(a?.[i]||0)+(b?.[i]||0)))
   }
  }
  if(u.filters21)setFilter21(c,0,filter21(u,draft.halves.indexOf(c)));
  if(u.edgeFit20)setEdgeFit20(c,0,edgeFit20(u,draft.halves.indexOf(c)));
  if(u.pageLeads17)setPageLead17(c,0,pageLead17(u,draft.halves.indexOf(c)));
  for(const [key,p] of Object.entries(u.typeLeads17||{})){
   if(key.startsWith(partKey(c.part)+'@'))(c.typeLeads17??={})[key]={...p}
  }
  if(u.pointRules)setPointRule13(c,0,pointRule13(u,draft.halves.indexOf(c)));
  for(const [key,p] of Object.entries(u.typePoints||{})){
   if(key.startsWith(partKey(c.part)+'@'))(c.typePoints??={})[key]={...p}
  }
  if(u.pageColors)setPageColor(c,0,pageColor(u,draft.halves.indexOf(c)));
  for(const [key,p] of Object.entries(u.itemPower||{})){
   // mapRegions keeps sourceIndex when cropping a photo at the fold.
   const k=partKey(u.part);
   if(key.startsWith(k+'@photo.'))(c.itemPower??={})[partKey(c.part)+key.slice(k.length)]={...p};
   if(key.startsWith(partKey(c.part)+'@'))(c.itemPower??={})[key]={...p}
  }
  if(u.stock?.[draft.halves.indexOf(c)])c.stock=[clone(u.stock[draft.halves.indexOf(c)]),null];
  const master=u.sideMasters?.[draft.halves.indexOf(c)]??u.masterId;
  if(master!=null)c.masterId=master;
  if(c.local)continue;
  c.s={...c.s};
  for(const k of [...graphicsKeys,'keep','flow','protectPhotos','swaps','glue','noDup','noPaperBands','applyHead','applyBody',...typeKeys,...plateKeys])if(u.s[k]!=null)c.s[k]=u.s[k]
 }
 if(u.typePoints||u.typeLeads17||u.titleLines17||u.textMoves15||u.textEdits?.length||u.comps?.length||Object.keys(u.titles||{}).length||Object.keys(u.itemPower||{}).some(k=>k.startsWith(partKey(u.part)+'@text.'))){
  const lines=await docs[u.part.d].pdf.lines(u.part.i);
  if(!lines.length)throw Error('Не удалось получить строки PDF для переноса правок. Исходный лист сохранён.');
  splitTextRows(u,draft.halves,lines)
 }
 return draft.halves
}
function sideUI(){
 const u=current(),isSpread=!!u?.spread,child=sideTarget();
 syncShuffleScope(u);syncUniformBody(u);
 $('#scopeRow').hidden=!isSpread||objectMode;$('#fold').hidden=!isSpread;
 $('#sideBorder').hidden=!child||objectMode;
 const split=(u.s.size&&u.prev?0.5:gutter(u))*100;
 $('#fold').style.left=split+'%';
 $('#sideBorder').style.left=(focusSide?split:0)+'%';
 $('#sideBorder').style.width=(focusSide?100-split:split)+'%';
 $$('[data-side]').forEach(b=>{
  let i=b.dataset.side;
  const chosen=i===String(focusSide??'both');
  b.classList.toggle('chosen',chosen);b.setAttribute('aria-pressed',String(chosen));
  if(i!=='both'){
   const side=i==='0'?'Левая':'Правая',n=u.prev?' · '+num((pubPosition(u)?.idx||startNumber(index))+Number(i)):'';
   b.textContent=side;
   if(n){
    const number=document.createElement('span');number.textContent=n;b.appendChild(number)
   }
   b.title=side+n
  }
 });
 $('#inherit').hidden=!(child?.local&&(child.pagePreset13||eff(u.s)));
 $('#inherit').textContent=eff(u.s)?'Вернуть общий эффект':'Вернуть оригинал';
 $('#allstyles span').textContent=st().edition>=0?seriesLabel(st()):'Пресеты · '+catalogEditions.length;
 $('#allstyles').title='Открыть все пресеты';$('#allstyles').setAttribute('aria-label','Пресеты · '+seriesLabel(st()))
}
function focusSignature(s){
 return JSON.stringify([s.parts12,s.fx12,s.basePower12,s.baseWeight,s.stack,s.a,s.b,s.mix,s.method,s.seed,s.variant,s.shapeMode,s.power,s.on,s.v,s.edition,s.series,s.mask,s.flow,s.keep,s.applyHead,s.applyBody,...plateKeys.map(k=>s[k]),...mapKeys.map(k=>s[k]),...typeKeys.map(k=>s[k]),...readKeys.map(k=>s[k])])
}
function noteStyle(){
 if(!buffer||!current()||view!=='edit'||objectMode)return;
 const signature=focusSignature(st());
 if(signature!==focusHash){
  const child=sideTarget();
  if(child) child.local=true;
  else if(current().spread&&eff(st()))spreadParts(current())?.forEach(c=>c.local=false);
  focusHash=signature;sideUI()
 }
}
function chooseSide(side){
 if(typeof isUnitLocked==='function'&&isUnitLocked(current()))return;
 if(!buffer||!current()?.spread)return;
 if(objectMode)activateObjects(false);
 if(side!==null)createHalves(current());
 focusSide=side;focusHash=focusSignature(st());
 selMode='';$('#mask').hidden=$('#hint').hidden=true;
 $('#region').classList.toggle('active',!!current().s.mask);
 sideUI();setFilter(countOn(st())?'on':'all');mixStrip();requestPaint()
}
function wholeForTool(){if(focusSide!==null)chooseSide(null)}
$$('[data-side]').forEach(b=>b.onclick=()=>chooseSide(b.dataset.side==='both'?null:+b.dataset.side));
click('#inherit',()=>{
 if(typeof isUnitLocked==='function'&&isUnitLocked(current()))return;
 const c=sideTarget();if(!c)return;
 record();restoreBase13(c);delete c.s.variant;delete c.s.shapeMode;chooseSide(null)
});
function restoreBase13(c){
 if(c.pagePreset13)c.s=c.pagePreset13;
 c.local=false;delete c.pagePreset13
}
function presetScope13(spread){
 return spread.spread?'<div id="presetScope13"><strong>Страницы</strong>'+
  '<div class="switch" role="group" aria-label="Страницы для пресета">'+
  '<button data-preset-side="0">Левая</button><button data-preset-side="both">Весь разворот</button>'+
  '<button data-preset-side="1">Правая</button></div></div>':'';
}
function presetSide13(button){
 return button.dataset.presetSide==='both'?null:+button.dataset.presetSide
}
function syncPresetScope13(side){
 for(const b of $$('[data-preset-side]')){
  const chosen=presetSide13(b)===side;
  b.classList.toggle('chosen',chosen);b.setAttribute('aria-pressed',String(chosen))
 }
}
function presetSettings13(u,side){
 const c=side==null?null:spreadParts(u)?.[side];
 return sideVisible(u,c)?c.s:u.s
}
// Use one history entry, even when targeting a virtual half for the first time.
function beginPreset13(side){
 const u=current();
 record();
 if(side!==focusSide)chooseSide(side);
 const c=sideTarget();
 if(c){
  if(!c.local||!c.pagePreset13){
   c.pagePreset13=clone(c.s);
   clearTreeSelection(c)
  }
  if(!sideVisible(u,c)){
   const own=c.s;
   c.s={...clone(u.s),size:own.size,mask:own.mask};
   for(const k of [...typeKeys,...plateKeys])if(own.applyHead||own.applyBody)c.s[k]=own[k]
  }
  c.local=true
 }
 return c||u
}
function selectEdition(i,side=focusSide){
 if(!catalogEditions.includes(i))return;
 if(typeof isUnitLocked==='function'&&isUnitLocked(current()))return;
 if(!buffer)return;
 const s=presetSettings13(current(),side);
 if(s.stack?.some(q=>q.edition===i)){
  if(side!==focusSide)chooseSide(side);
  const pos=s.stack.findIndex(q=>q.edition===i)+1;
  modal.close();pane12('mix');selectRow12(pos);notify('Пресет уже в смеси');return
 }
 const target=beginPreset13(side),style=target.s;
 clearPresetVariation(target);delete style.fx12;delete style.customRefs12;
 Object.assign(style,recipe(i,style),{power:style.stack?.length?style.power:style.power||100});
 if(!sideTarget())spreadParts(current())?.forEach(restoreBase13);
 modal.close();focusHash=focusSignature(st());setFilter('on');mixStrip();sideUI();requestPaint()
}
function turnEdition(d){
 const order=editionOrder(),n=order.length,i=order.indexOf(st().edition);
 const start=i<0?(d>0?0:n-1):(i+d+n)%n;
 for(let k=0;k<n;k++){
  const id=order[(start+d*k+n)%n];
  if(!st().stack?.some(q=>q.edition===id))return selectEdition(id)
 }
}
click('#earlier',()=>turnEdition(-1));click('#later',()=>turnEdition(1));
// The latest editorial studies are also members of the full metaphor family.
// Keep edition numbers stable; only the gallery and its arrow navigation change.
const isFolioEdition=i=>i>=MAP_PRESET&&pathGroup(i-1)===5;
const editionOrder=()=>[...catalogEditions].sort((a,b)=>Number(isFolioEdition(b))-Number(isFolioEdition(a))||Number(b>=MAP_PRESET)-Number(a>=MAP_PRESET)||(a>=MAP_PRESET?a-b:Math.floor(b/16)-Math.floor(a/16)));
click('#allstyles',async()=>{
 if(!buffer)return;
 const spread=current();
 // Previewing or dismissing a choice must not create leaves in the project.
 const previewSpread={...spread};
 if(spread.spread&&!spreadParts(spread))createHalves(previewSpread);
 let side=focusSide,tabId=5;
 const picker=presetScope13(spread);
 const tabs=[[5,'Новые',pathIds(5).length],[4,'Метафоры',catalogPaths.length],[2,'Типографика',8],[1,'Чтение',16],[0,'Первая серия',16],[3,'Все',catalogEditions.length]];
 const strip=tabs.map(([id,name,total])=>'<button data-tab="'+id+'">'+name+' · '+total+'</button>').join('');
 const cardsHTML=editionOrder().map(i=>{
  const desc=isFolioEdition(i)?'<small class="editionNote">'+escapeText(paths[i-MAP_PRESET][1])+'</small>':'';
  return '<button class="mi" data-edition="'+i+'"><div class="samp"><img alt=""></div>'+
   '<span class="caption"><strong>'+num(i+1)+'</strong>'+escapeText(COLLECTION[i][0])+'</span>'+desc+'</button>'
 }).join('');
 showDialog('Пресеты · '+catalogEditions.length,picker+'<div id="editionTabs" class="switch">'+strip+'</div><div class="choices editions">'+cardsHTML+'</div>',true);
 modal.classList.add('library');
 const cards=$$('[data-edition]'),buttons=$$('[data-preset-side]');
 cards.forEach(b=>b.onclick=()=>selectEdition(+b.dataset.edition,side));
 const show=tab=>{
  tabId=tab;
  const u=side==null?spread:spreadParts(previewSpread)[side],s=presetSettings13(spread,side);
  const buf=side==null?buffer:leafBuffer(buffer,spread,side),im=buf.input.canvas;
  const scale=Math.min(1,580/Math.max(im.width,im.height)),small=canvas(im.width*scale,im.height*scale);
  small.getContext('2d').drawImage(im,0,0,small.width,small.height);
  syncPresetScope13(side);
  $$('[data-tab]').forEach(el=>{
   const chosen=+el.dataset.tab===tab;
   el.classList.toggle('chosen',chosen);el.setAttribute('aria-pressed',String(chosen))
  });
  modal.querySelector('.editions').classList.toggle('recentEditions',tab===5);
  cards.forEach(b=>{
   const id=+b.dataset.edition;
   b.classList.toggle('active',id===s.edition);
   b.hidden=tab===5?!isFolioEdition(id):tab!==3&&(id>=MAP_PRESET?4:Math.floor(id/16))!==tab;
   if(id>=MAP_PRESET){
    b.title=paths[id-MAP_PRESET][1];
    if(!isFolioEdition(id))b.dataset.family=branchGroups[pathGroup(id-1)]
   }
  });
  modal.querySelector('.choices').scrollTop=0;
  visibleChoices(cards,b=>{
   const i=+b.dataset.edition;
   const mini={input:{...buf.input,canvas:small},under:buf.under,cache:new Map()};
   const preview={...u,alt:undefined,s:recipe(i,classicSettings(s)),prev:u.prev?.map(c=>({...c,alt:undefined,s:classicSettings(c.s),local:false})),halves:undefined};
   return jpegThumb(material(mini,preview,580),680,456)
  })
 };
 buttons.forEach(b=>b.onclick=()=>{
  const next=presetSide13(b);
  if(side===next)return;
  side=next;
  for(const card of cards){delete card.dataset.done;card.querySelector('img').removeAttribute('src')}
  show(tabId)
 });
 $$('[data-tab]').forEach(b=>b.onclick=()=>show(+b.dataset.tab));show(5)
});
function spreadTargets(scene){
 if(typeof liveTargets==='function'){const actual=liveTargets(current(),buffer,scene);if(actual)return actual}
 const u=current(),sides=spreadParts(u);
 const src=sourceEdition(u,buffer);
 const trace=(input,s,item)=>keepSource(s)?warpRegions(input,s,item):traceObjects(input,{...s,size:null,fit:'contain'});
 const targets=trace(src.input,u.s,u);
 if(!sides)return targets;
 const fraction=gutter(u),list=targets.filter(o=>!sideVisible(u,sides[o.x+o.w*.5<fraction?0:1]));
 sides.forEach((child,j)=>{
  if(!sideVisible(u,child))return;
  const w=j?1-fraction:fraction,x=j?fraction:0;
  for(let o of trace(leafBuffer(src,u,j).input,child.s,child)){
   const item={...o,x:x+o.x*w,w:o.w*w};
   if(o.uw)item.uw=o.uw*w;
   list.push(item)
  }
 });
 return list
}
function selectedJobs(){
 return units.flatMap((u,i)=>{
  if(!hasPicked(u))return [];
  if(!u.prev||u.prev.every(c=>c.picked))return [{u,i}];
  return [{u,i,side:u.prev[0].picked?0:1}]
 })
}
function levelName(u){
 if(u.s.stack?.length)return 'Микс · '+(u.s.stack.length+1);
 const value=c=>c.s.series||c.s.variant||eff(c.s)?c.s.power+'%':'';
 const sides=spreadParts(u);
 if(sides?.some(c=>sideVisible(u,c)))return sides.map(c=>sideVisible(u,c)?value(c)||'0%':value(u)||'0%').join(' / ');
 return value(u)
}
function joinUnits(a,b){
 const pair={part:a.part,right:b.part,prev:[a,b],spread:true,s:fresh()};
 pair.s.keep=!!(a.s.keep||b.s.keep);
 for(const key of [...plateKeys,'glue','noDup','noPaperBands','applyHead','applyBody',...typeKeys]){
  if(a.s[key]===b.s[key]&&a.s[key]!=null)pair.s[key]=a.s[key]
 }
 const prior=pairStorage.get(originKey(pair));
 if(prior)Object.assign(pair,clone(prior));
 return pair
}
function rememberPair(u){
 if(u.prev)pairStorage.set(originKey(u),clone({s:u.s,photoFocus:u.photoFocus,work11:u.work11,itemPower:u.itemPower,objects:u.objects||[],textMoves15:u.textMoves15,layerMoves16:u.layerMoves16,typePoints:u.typePoints,typeLeads17:u.typeLeads17,typeBands:u.typeBands,story:u.story,timeline:u.timeline,stock:u.stock,alt:u.alt,tree:u.tree,smart:u.smart,proType:u.proType,lockBook:u.lockBook,pins:u.pins,locked:u.locked}));
}
function regroup(first,last,mode){
 const old=current(),target=leavesOf(old)[0],leaves=allLeaves();
 const existing=new Map(units.filter(u=>u.prev).map(u=>[originKey(u),u]));
 units.forEach(rememberPair);
 const out=[];
 for(let i=0;i<leaves.length;i++){
  const a=leaves[i],b=leaves[i+1];
  if(mode==='pairs'&&i+1>=first&&i+2<=last&&b){
   const candidate=joinUnits(a,b);
   out.push(existing.get(originKey(candidate))||candidate);i++
  }else{
   if(mode==='singles')a.spread=false;
   out.push(a)
  }
 }
 units=out;index=Math.max(0,units.findIndex(u=>leavesOf(u).includes(target)))
}
function pairMap(first,last,total){
 const blocks=[];
 for(let n=1;n<=total;n++){
  const pair=n>=first&&n<last;
  if(n<=3||(n>=first-1&&n<=first+7)||n>=total-2){
   blocks.push('<span><i>'+n+'</i>'+(pair?'<i>'+(n+1)+'</i>':'')+'</span>')
  }else if(blocks.at(-1)!=='…')blocks.push('…');
  if(pair)n++
 }
 return blocks.join('')
}
function layoutDialog(){
 const u=current(),n=allLeaves().length,at=units.findIndex(x=>x.prev),canJoin=!u.right&&units[index+1]&&!units[index+1].right;
 const first=at>=0?startNumber(at):n>2?2:1;
 const last=at>=0?startNumber(units.findLastIndex(x=>x.prev))+1:n;
 const ops=[];
 if(n>=2)ops.push(['pairs','Развороты из соседних страниц'],['singles','Одиночные страницы']);
 if(canJoin)ops.push(['join','Только эту страницу и следующую']);
 if(u.right||!u.part.cut)ops.push(['split',u.right?'Разъединить текущую пару':'Разрезать текущий лист пополам']);
 if(!u.right)ops.push(['tag',u.spread?'Считать этот лист одной страницей':'Считать этот лист готовым разворотом']);
 if(units.some(v=>!v.right&&!v.part.cut&&v.part.w/v.part.h>1.13))ops.push(['wide','Готовые развороты из PDF']);
 if(!ops.length)return notify('Добавь ещё одну страницу, чтобы собрать разворот');
 const def=n>=2?'pairs':ops.some(a=>a[0]==='wide')?'wide':ops[0][0];
 const number=(id,label,v,min,max)=>field(id,label,'<input id="'+id+'" type="number" step="1" min="'+min+'" max="'+max+'" value="'+v+'">');
 form('Страницы и развороты',select('op','Способ сборки',ops,def)+
  '<div id="pairSettings" class="form"><div class="row">'+number('pairFrom','Первая слева',first,1,Math.max(1,n-1))+number('pairTo','До страницы',last,2,Math.max(n,2))+'</div>'+
  '<div class="flex"><button type="button" id="fromOne" class="soft">С первой</button>'+(n>2?'<button type="button" class="soft" id="fromTwo">Обложка отдельно</button>':'')+'</div></div>'+
  '<div id="map"></div><p id="how"></p><p id="pairAlert" hidden></p>','Применить',async()=>{
  const op=$('#op'),v=op.value,a=+$('#pairFrom').value,b=+$('#pairTo').value;
  if(op.disabled)return;
  if(v==='pairs'&&!(Number.isInteger(a)&&Number.isInteger(b)&&a>=1&&a<b&&b<=n)){update();return}
  // Prepare the whole change off the live book. Closing the dialog during
  // PDF extraction must not leave a partially split set of pages.
  if(typeof blockLockedLayout==='function'&&blockLockedLayout(v,index))return;
  if((v==='split'||v==='tag')&&u.special)return notify('Служебная полоса уже имеет одинарный формат');
  const cuts=new Map();
  if(v==='wide'||v==='split'&&!u.right){
   op.disabled=true;$('#modal button[type=submit]').disabled=true;
   for(const page of v==='wide'?units:[u]){
    if(v==='wide'&&(page.special||page.right||page.part.cut||page.part.w/page.part.h<=1.13))continue;
    cuts.set(page,await physicalHalves(page));
    if(!op.isConnected||!modal.open)return
   }
  }
  if(typeof versionCheckpoint==='function')versionCheckpoint('Пересборка разворотов');record();units.forEach(rememberPair);
  if(typeof publication!=='undefined'&&publication.toc.length){
   for(const [parent,children] of cuts){
    for(const [j,leaf] of children.entries()){
     const from=pubKey(parent,j);
     for(const ref of publication.toc)if(ref.key===from){
      ref.title=pubLiveTitle(ref,parent);ref.key=pubKey(leaf);
      ref.rows=[];ref.parts=[]
     }
    }
   }
  }
  if(v==='pairs'||v==='singles')regroup(a,b,v);
  if(v==='tag')u.spread=!u.spread;
  if(v==='join')units.splice(index,2,joinUnits(u,units[index+1]));
  if(v==='split'){
   if(u.right){u.prev.forEach((c,j)=>{if(u.stock?.[j])c.stock=[clone(u.stock[j]),null]});units.splice(index,1,...u.prev)}
   else units.splice(index,1,...cuts.get(u))
  }
  if(v==='wide'){
   units=units.map(c=>{
    const prev=cuts.get(c);if(!prev)return c;
    const pair={...c,part:prev[0].part,right:prev[1].part,prev,spread:true};
    if(pair.itemPower){
     pair.itemPower=Object.fromEntries(Object.entries(pair.itemPower).filter(([key])=>key.includes('#')));
     if(!Object.keys(pair.itemPower).length)delete pair.itemPower
    }
    delete pair.filters21;delete pair.edgeFit20;delete pair.pageColors;delete pair.textMoves15;delete pair.uniformBody;delete pair.pagePoints;delete pair.pageLeads17;delete pair.pointRules;delete pair.stock;delete pair.halves;delete pair.titles;delete pair.comps;delete pair.textEdits;
    return pair
   });
  }
  focusSide=null;lastPick=0;modal.close();refresh()
 });
 function update(){
  const v=$('#op').value,a=+$('#pairFrom').value,b=+$('#pairTo').value,isPair=v==='pairs';
  const valid=!isPair||(Number.isInteger(a)&&Number.isInteger(b)&&a>=1&&a<b&&b<=n);
  $('#pairSettings').hidden=!isPair;
  $('#pairFrom').disabled=$('#pairTo').disabled=!isPair;
  $('#modal button[type=submit]').disabled=!valid;
  $('#map').hidden=!isPair;$('#map').innerHTML=valid&&isPair?pairMap(a,b,n):'Проверь номера страниц от 1 до '+n;
  $('#how').textContent={
   pairs:'Первая пара — '+a+'–'+(a+1)+'. До неё и за пределами диапазона листы останутся одиночными. Непарная страница тоже.',
   singles:'У каждой страницы будет свой холст. Настройки отдельных полос сохранятся.',
   join:'Страницы '+startNumber(index)+' и '+(startNumber(index)+1)+' станут одним холстом. Обе можно редактировать по отдельности.',
   split:u.right?'Вернутся настройки отдельных полос.':'Половины станут отдельными страницами. Общие эффекты можно сохранить через экспорт по полосам.',
   tag:'Изменится разметка текущего листа. Размер PDF останется прежним.',
   wide:'Каждый горизонтальный лист шире 1,13 высоты станет парой пронумерованных полос. Композиция на общем холсте сохранится.'
  }[v];
  const caution=units.some(v=>v.right&&(eff(v.s)||v.s.size||v.objects?.length||v.s.paper!=='white'));
  $('#pairAlert').hidden=!caution||!['split','pairs','singles'].includes(v);
  $('#pairAlert').textContent='Общие правки исчезнут с холста. Собери те же страницы в пару, чтобы вернуть их. История пар сохраняется в проекте.'
 }
 $('#op').onchange=update;$('#pairFrom').oninput=$('#pairTo').oninput=update;
 click('#fromOne',()=>{$('#pairFrom').value=1;$('#pairTo').value=n;update()});
 if($('#fromTwo'))click('#fromTwo',()=>{$('#pairFrom').value=2;$('#pairTo').value=n;update()});update()
}
click('#layout',layoutDialog);
click('#batch',()=>openSeries());


// A pair of independent pages can be picked one half at a time. Both
// folios of an unsplit source refer to the same editable sheet.
function pickedFaces18(){return pubIndex().faces.filter(f=>f.leaf.picked).length}
function leavesInRange18(text){
 const {faces}=pubIndex(),numbers=parseRanges(text,faces.length);
 return new Set([...numbers].map(n=>faces[n-1].leaf))
}
function rangesOfPicked(){
 const ranges=[],ls=pubIndex().faces.map(f=>f.leaf);
 for(let i=0;i<ls.length;i++)if(ls[i].picked){
  let start=i+1;while(ls[i+1]?.picked)i++;
  ranges.push(start===i+1?start:start+'–'+(i+1))
 }
 return ranges.join(', ')
}
function parseRanges(text,n){
 const value=text.trim().replace(/\s*[-–—]\s*/g,'-'),set=new Set();
 if(!value)return set;
 for(const token of value.split(/[,;\s]+/).filter(Boolean)){
  const m=token.match(/^(\d+)(?:-(\d+))?$/);
  if(!m||+m[1]<1||+m[1]>n||m[2]&&(+m[2]<+m[1]||+m[2]>n))throw Error('Укажи страницы от 1 до '+n+', например 1, 3–'+Math.max(4,Math.min(n,8)));
  for(let j=+m[1];j<=+(m[2]||m[1]);j++)set.add(j)
 }
 return set
}
function togglesFor(u,j){
 const start=startNumber(j),first=pubPosition(u).idx;
 return '<div class="leafChecks">'+leavesOf(u).map((c,k)=>{
  const wide=u.spread&&!u.prev,label=wide?leafLabel(j):num(first+k);
  return '<button role="checkbox" aria-label="'+(wide?'Разворот '+label:'Страница '+(first+k))+'" aria-checked="'+!!c.picked+'" data-leaf="'+(start+k)+'"><i>'+icon('tick',12)+'</i>'+label+'</button>'
 }).join('')+'</div>'
}
function showSelection(rewrite=true){
 const ls=allLeaves(),count=pickedFaces18();
 if(!count)onlyPicked=false;
 $('#picked').textContent='Выбрано '+count+' из '+pubIndex().faces.length;
 $('#editPicked').disabled=!count;
 syncShuffleBook(count);
 if(rewrite)$('#pickRanges').value=rangesOfPicked();$('#pickRanges').removeAttribute('aria-invalid');
 $('#seriesButton').textContent=count?'Серия · '+count:'Вся книга';$('#seriesButton').disabled=false;
 $('#pickMode').classList.toggle('active',picking);
 $('#pickMode').textContent=picking?'Готово':'Выбрать';
 $('#gTop h1').textContent=picking?'Выбери страницы':'Все страницы';
 $('#wall').classList.toggle('picking',picking);
 $$('[data-leaf]').forEach(b=>b.setAttribute('aria-checked',String(!!ls[+b.dataset.leaf-1]?.picked)));
 $$('[data-x]').forEach(b=>{
  const unit=units[+b.dataset.x];
  b.parentElement.classList.toggle('marked',hasPicked(unit));
  b.title=picking?'Отметить · Shift для диапазона':'Открыть в редакторе'
 })
}
function pickLeaf(n,shift,end=n){
 const ls=allLeaves(),range=!!(shift&&lastPick);
 const yes=range||!ls.slice(n-1,end).every(c=>c.picked);
 const start=range?Math.min(n,lastPick):n,max=range?Math.max(end,lastPick):end;
 for(let k=start;k<=max;k++)ls[k-1].picked=yes;
 lastPick=n;showSelection()
}
function editSelection(){
 const idx=units.findIndex(hasPicked);if(idx<0)return;
 index=idx;onlyPicked=true;picking=false;changeView('edit')
}
function setupPicker(){
 const bar=$('#pickbar');bar.hidden=view!=='grid';if(bar.hidden)return;
 bar.innerHTML='<div class="flex pickGroup"><strong id="picked"></strong><button class="soft" id="pickMode" title="Отмечать страницы нажатием на миниатюру">Выбрать</button><button id="pickAll">Все</button><button id="pickNone">Снять</button><button id="pickInverse" title="Инвертировать выбор" class="icon">'+icon('swap')+'</button></div>'+
 '<form id="rangeForm" class="flex"><input id="pickRanges" type="text" autocomplete="off" placeholder="Номера · 3, 7–12, 46" aria-label="Номера и диапазоны страниц"><button type="submit" class="icon soft" title="Выбрать по номерам">'+icon('tick')+'</button></form>'+
 '<div class="flex pickActions"><button id="bookHeadings" class="soft">Все заголовки</button><button id="bookEdits" class="soft">Правки</button><button id="bookSetup" class="soft">'+icon('book')+'Развороты</button><button id="editPicked" class="dark">Редактировать</button><button id="seriesButton" class="accent"></button></div>';
 bindShuffleGallery();
 function setSelected(fn,rewrite=true){allLeaves().forEach((u,i)=>u.picked=fn(u,i+1));lastPick=0;showSelection(rewrite)}
 click('#pickMode',()=>{picking=!picking;showSelection()});click('#pickAll',()=>setSelected(()=>true));click('#pickNone',()=>setSelected(()=>false));click('#pickInverse',()=>setSelected(u=>!u.picked));
 click('#bookHeadings',()=>batchEdits(true));click('#bookEdits',()=>batchEdits());click('#seriesButton',()=>openSeries());click('#bookSetup',layoutDialog);click('#editPicked',editSelection);
 $('#rangeForm').onsubmit=e=>{
  e.preventDefault();try{
   const set=leavesInRange18($('#pickRanges').value);
   setSelected(u=>set.has(u))
  }catch(e){$('#pickRanges').setAttribute('aria-invalid','true');notify(e.message)}
 };
 const ranges=$('#pickRanges');
 ranges.oninput=()=>{
  const raw=ranges.value;
  try{
   const values=leavesInRange18(raw);
   setSelected(u=>values.has(u),false)
  }catch{
   ranges.setAttribute('aria-invalid','true');
   $('#restoreBookLayout').disabled=$('#shuffleBook').disabled=$('#seriesButton').disabled=$('#editPicked').disabled=true
  }
 };
 $$('[data-leaf]').forEach(b=>b.onclick=e=>pickLeaf(+b.dataset.leaf,e.shiftKey));
 showSelection()
}
function pickerFilm(){
 const btn=$('#pickedFilm');if(!btn)return;
 const n=pickedFaces18();
 btn.hidden=!n;btn.classList.toggle('active',onlyPicked);
 btn.textContent=onlyPicked?'Показать все':'Выбрано · '+n;
 btn.onclick=()=>{
  if(onlyPicked){onlyPicked=false;refresh()}else editSelection()
 }
}

