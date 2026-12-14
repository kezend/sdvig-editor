// Read the live copy after the entire plate has been composed. A reading
// layout must never lower the preset's exposure or change the image crop.
const readingForms=[
 ['cut','Врезка','Текст остаётся у исходной колонки. Бумага повторяет длину строк.'],
 ['steps','Ступени','Группы строк смещаются вбок. Абзацы читаются сверху вниз.'],
 ['margin','Поля','Колонка у внешнего края освобождает середину разворота.'],
 ['arc','Дуга','Строки огибают середину листа по дуге. Горизонталь набора сохраняется.'],
 ['twins','Колонки','Два столбца с разными точками входа. Сначала читается левый, затем правый.'],
 ['ribbon','Лента','Светлый набор на тёмной полосе. Длинный текст идёт в две колонки.']
];
const layeredRead=mode=>readingForms.some(([value])=>mode===value);
const readingEnabled=s=>layeredRead(s.read)||readingOn(s);
function readingStyle(u,j){
 if(j==null)return u.s;
 const base=pageStyle(u,j);
 const local=u.s.readSides?.[j];
 return local?{...base,...local}:base
}
function validateReading(a,s){
 if(layeredRead(s.read))a.read=s.read;
 if(layeredRead(s.readLast)||s.readLast==='on')a.readLast=s.readLast;
 if(Array.isArray(s.readSides)){
  const parts=[0,1].map(i=>{
   const d=s.readSides[i];
   if(!d||!layeredRead(d.read)&&d.read!=='off')return null;
   const item={read:d.read};
   if(Number.isFinite(d.bodyPt))item.bodyPt=clamp(d.bodyPt,8,30);
   if(Number.isFinite(d.lead))item.lead=clamp(d.lead,50,360);
   return item
  });
  if(parts.some(Boolean))a.readSides=parts
 }
}
function readLiveBlocks(u,buf,scene,simple=new Set()){
 const groups=new Map(),frozen=new Set();
 const raw=buf.input.lines,part=partKey(u.part);
 for(const q of scene.items){
  if(q.type!=='text'||!q.uid?.includes('@text.')||q.role==='accent')continue;
  const key=pinKey(q.uid);
  if(q.locked||q.manual||q.pinned||q.bookFurniture||q.timelineAnchor||q.generated||q.gaps||
     isPinnedUid(u,q.uid)||q.role==='folio'||q.role==='head'&&q.px>.029&&!simple.has(q.side??0)||
     q.sourceFolio&&/^[0-9IVX.\s–-]{1,8}$/u.test(q.text.trim())){
   frozen.add(key);continue
  }
  if(!q.text.trim()||q.blockId==null)continue;
  if(!groups.has(key)){
   const line=raw[q.blockId];
   const j=!u.spread?0:u.prev?(q.side??0):key.startsWith(part+'L@')?0:key.startsWith(part+'R@')?1:
    line?+(line.x+line.w*.5>=gutter(u)):+(q.x+q.w*.5>=gutter(u));
   groups.set(key,{key,j,rows:[]})
  }
  groups.get(key).rows.push(q)
 }
 const bySide=[[],[]];
 const origin=new Map();
 // Source columns, not the small type's final screen coordinates, determine
 // reading order. Source text also resolves discretionary breaks inside URLs.
 for(const [j,leaf] of (u.prev||[u]).entries()){
  const input=u.prev?leafBuffer(buf,u,j).input:buf.input;
  for(const [order,b] of collateSources(leaf,input,true).entries())
   origin.set(partKey(leaf.part)+'@text.'+b.key+'.',{order,text:b.text})
 }
 const compact=t=>t.replace(/[\s\u00ad\u200b\u2060\ufeff]/gu,'');
 for(const [key,group] of groups){
  if(frozen.has(key))continue;
  group.rows.sort((a,b)=>a.rowNo-b.rowNo);
  const rawText=group.rows.map(q=>q.text).join(' '),src=origin.get(key);
  const text=src&&compact(src.text)===compact(rawText)?src.text:rawText;
  const q=group.rows[0],head=q.role==='head',note=q.role==='note';
  const s=readingStyle(u,group.j);
  const family=q.font||s.bodyFamily||'Onest';
  const weight=head?Math.max(600,q.weight||600):clamp(q.weight||400,400,550);
  const measure=copyMeasure(family,weight,0);
  const ratio=head?1.18:note?.94:1;
  const words=storyWords(text,s.glue);
  if(!words.length)continue;
  bySide[group.j].push({...group,order:src?.order??Infinity,head,note,weight,family,measure,ratio,words})
 }
 for(const page of bySide)page.sort((a,b)=>a.order-b.order);
 return bySide
}
// Split long references at punctuation when possible. Never shrink an
// entire line to fit a single link or drop part of the pasted address.
function readingLines(block,width,size){
 const {measure,words}=block,limit=width/size,space=measure(' '),out=[];
 let text='',advance=0;
 const write=()=>{if(text)out.push(text);text='';advance=0};
 for(let word of words){
  let em=measure(word);
  if(text&&advance+space+em>limit)write();
  while(em>limit){
   const letters=Array.from(word);
   if(letters.length<2)break;
   let lo=1,hi=letters.length;
   while(lo+1<hi){
    const mid=(lo+hi)>>1;
    if(measure(letters.slice(0,mid).join(''))<=limit)lo=mid;
    else hi=mid
   }
   for(let k=lo;k>=Math.ceil(lo*.65);k--){
    if(/[/.?&=_%#–-]/u.test(letters[k-1])){lo=k;break}
   }
   // Do not leave one or two letters of a split word on the next line.
   if(letters.length-lo<3&&lo>=6)lo=letters.length-3;
   if(!/[/.:?&=_#%]/u.test(word)&&word.includes(' ')){
    while(lo<letters.length&&glueLead(letters.slice(0,lo).join('').trim().split(/\s+/u).at(-1)))lo++;
   }
   out.push(letters.slice(0,lo).join(''));
   word=letters.slice(lo).join('');em=measure(word)
  }
  advance+=(text?space:0)+em;text+=(text?' ':'')+word
 }
 write();
 return out
}
function readComposition(blocks,s,W,H,j,requested){
 const kind=s.read,steps=kind==='steps',side=kind==='margin',band=kind==='ribbon';
 const lead=clamp((s.lead||124)/100,1.15,1.75);
 const count=blocks.reduce((n,b)=>n+b.words.join(' ').length,0);
 const curve=kind==='arc',twins=kind==='twins';
 const columns=((band&&count>360)||(twins&&count>100))&&W/requested>29?2:1;
 const gutter=columns===2?Math.min(.052*W,requested*2.1):0;
 const density=clamp((count-720)/4450);
 const usable=side?.345+.145*density:band?.89:twins?.731+.14*density:curve?.399+.15*density:steps?.44+.14*density:.436+.145*density;
 const limit=H*(band?.425+.11*density:side?.858:steps?.765:curve?.842:twins?.805:.755);
 function fit(pt,extra=0){
  const width=clamp(Math.max(usable,Math.min(.68,pt*16/W))+extra,0,steps||curve?.763:.89)*W;
  const col=(width-gutter)/columns,rows=[];
  let total=0;
  for(const block of blocks){
   const size=block.ratio*pt,lines=readingLines(block,col,size);
   const lineHeight=size*lead;
   for(const [i,text] of lines.entries()){
    const gap=!i&&rows.length?pt*(block.head?.72:.43):0;
    total+=gap;
    rows.push({block,i,text,size,h:lineHeight,start:total,last:i===lines.length-1});
    total+=lineHeight
   }
  }
  let end=rows.length,cut=total;
  if(columns>1){
   let best=Infinity;
   for(let k=1;k<rows.length;k++){
    const prev=rows[k-1],next=rows[k];
    const score=Math.abs(prev.start+prev.h-(total-next.start))+
     (prev.block===next.block?(prev.i===0||next.last?pt*4:pt*.65):0)+(prev.block.head&&!next.block.head?pt*6:0);
    if(score<best){best=score;end=k;cut=next.start}
   }
  }
  const stagger=twins&&end<rows.length?Math.min(H*.087,pt*4.7,total*.17):0;
  const h=Math.max(total-cut+(j?0:stagger),rows[end-1].start+rows[end-1].h+(j?stagger:0));
  const span=steps||curve?Math.min(.91*W-width,Math.max(pt*2.6,(curve?.165:.12)*W)):0;
  const stepRows=Math.max(2,Math.min(8,Math.ceil(rows.length/4)));
  for(const [k,r] of rows.entries()){
   const phase=Math.floor(k/stepRows)%6,delta=[0,1,2,3,2,1][phase]/3;
   r.x=steps?span*(j?1-delta:delta):k>=end?col+gutter:0;
   r.y=r.start-(k>=end?cut:0);r.col=k>=end?1:0;
   if(k===0||k===end)r.y=0;
   if(curve){
    const t=(r.y+r.h*.5)/h,f=4*t*(1-t);
    r.x=span*(j?f:1-f)
   }
   if(stagger&&r.col!==j)r.y+=stagger
  }
  return {pt,width:width+span,h,rows,col,lead}
 }
 let plan=fit(requested);
 if(plan.h<=limit)return plan;
 const extra=band?0:Math.min(.115,Math.max(0,(plan.h/limit-1)*.2));
 plan=fit(requested,extra);
 if(plan.h<=limit)return plan;
 // Dense indices get more width before losing point size.
 let low=0,high=requested,best=null;
 for(let i=0;i<13;i++){
  const pt=(low+high)/2,p=fit(pt,extra);
  if(p.h>limit)high=pt;else{best=p;low=pt}
 }
 return best
}
// Search on the physical leaf. Protect photos, folios and pinned material
// first. Among comparable openings prefer the original column's centre.
function readPosition(plan,kind,W,H,j,center,obstacles){
 const {width,h}=plan;
 const band=kind==='ribbon',outer=kind==='margin',cut=kind==='cut';
 const draw=plan.draw;
 const dx=draw?.036*W:.044*W,dy=draw?.035*H:.045*H;
 const travelX=Math.max(0,W-2*dx-width),travelY=Math.max(0,(draw?.944:.927)*H-h-dy);
 const x0=outer?dx+travelX*j:band?(W-width)/2:cut?center.x-width/2:dx+travelX*(j?.33:.67);
 const y0=band?dy+travelY*.93:outer?dy+travelY*(j?.24:.74):cut?center.y-h/2:dy+travelY*(j?.73:.27);
 const left=draw?dx+travelX*(outer?(j?1-draw.x*.12:draw.x*.12):draw.x):clamp(x0,dx,dx+travelX);
 const top=draw?dy+travelY*(band?.06+.88*draw.y:draw.y):clamp(y0,dy,dy+travelY);
 const xs=[left],ys=[top];
 for(let k=0;k<=10;k++){
  if(!band)xs.push(dx+travelX*(outer?(j?1-k*.014:k*.014):k*.1));
  ys.push(dy+travelY*k*.1)
 }
 for(const b of obstacles)if(b.rank>=3){
  if(!band&&!outer)xs.push(clamp(b.x-width-8,dx,dx+travelX),clamp(b.x+b.w+8,dx,dx+travelX));
  ys.push(clamp(b.y-h-8,dy,dy+travelY),clamp(b.y+b.h+8,dy,dy+travelY))
 }
 const overlap=(l,r,a,b)=>Math.max(0,Math.min(r,b)-Math.max(l,a));
 let best=Infinity,result={left,top};
 for(const x of new Set(xs))for(const y of new Set(ys)){
  let score=(cut?2.6:1.55)*Math.abs(x-left)/W+(cut?1.7:band?.55:.82)*Math.abs(y-top)/H;
  if(draw)score+=draw.strength*(7*Math.abs(x-left)/W+5*Math.abs(y-top)/H);
  else if(band)score+=Math.min(y-dy,dy+travelY-y)/H;
  for(const b of obstacles){
   const area=overlap(x-5,x+width+5,b.x,b.x+b.w)*overlap(y-5,y+h+5,b.y,b.y+b.h);
   if(area)score+=area*b.rank/Math.max(1,Math.min(b.w*b.h,width*h));
   if(score>=best)break
  }
  if(score<best){best=score;result={left:x,top:y}}
 }
 return result
}
function readingScene(u,buf,scene){
 if(!scene||!scene.stock||!buf?.input||u.special)return scene;
 const sides=u.spread?[0,1]:[0],styles=sides.map(j=>readingStyle(u,j));
 const draws=styles.map((s,j)=>textRoll16(u,j,s));
 if(!styles.some((s,j)=>s.power&&(layeredRead(s.read)||draws[j])))return scene;
 const simple=new Set(sides.filter(j=>styles[j].read==='on'&&draws[j]));
 const blocks=readLiveBlocks(u,buf,scene,simple);
 const page=baseSize(u),[ox,oy,fw,fh]=containBox(page.w,page.h,scene.w,scene.h,u.s.fit==='cover'?'contain':u.s.fit);
 const plans=[],moved=new Set(),labels=[],inserts=[],report=[],readFrames16=[];
 const variant=j=>u.prev?.[j].s.variant??styles[j].variant??0;
 for(const j of sides){
  const s=styles[j];
  const draw=draws[j];
  if(!s.power||!layeredRead(s.read)&&!draw||!blocks[j].length)continue;
  const fold=u.spread?gutter(u):1,offset=ox+(j?fold*fw:0),W=fw*(j?1-fold:fold);
  const compose=pt=>draw?rollComposition16(blocks[j],s,W,fh,j,pt,draw):readComposition(blocks[j],s,W,fh,j,pt);
  const plan=compose(s.bodyPt||13);
  if(!plan)continue;
  // A dense right page can determine both the size and entry point on
  // the left. When only one side rolls, preserve the other side's frame.
  const other=u.prev?.[1-j]?.s,f=other?.typeRoll16?.facing;
  const kept=f&&other.variant===other.typeRoll16.key&&f.key===variant(j)&&
   f.mode===s.read&&f.lead===s.lead&&f.bodyPt===s.bodyPt&&f.W===W&&f.H===fh?f:null;
  plans.push({plan,s,W,j,offset,compose,kept});
  for(const b of blocks[j])moved.add(b.key)
 }
 if(!plans.length)return scene;
 const [a,b]=plans;
 const match=(p,pt)=>{if(p.plan.pt>pt)p.plan=p.compose(pt)||p.plan};
 if(plans.some(p=>p.kept)){
  for(const p of plans)if(p.kept&&!p.plan.draw?.fixed)match(p,p.kept.pt)
 }else if(b&&!a.plan.draw?.fixed&&!b.plan.draw?.fixed&&u.s.syncSize!==false&&a.s.read===b.s.read&&a.s.bodyPt===b.s.bodyPt){
  const pt=Math.min(a.plan.pt,b.plan.pt);
  for(const p of plans)match(p,pt)
 }
 const keep=q=>{
  // Remove the old, now empty knockouts only on the newly typeset leaf.
  if(q.paperBand&&!q.manual&&plans.some(p=>p.j===(q.side??(u.spread?+(q.x+q.w*.5>=gutter(u)):0))))return false;
  return !q.uid||!moved.has(pinKey(q.uid))
 };
 const base=scene.items.filter(keep);
 for(const {plan,s,W,j,offset,kept} of plans){
  const kind=s.read,band=kind==='ribbon',H=fh,plain=plan.draw?.plain;
  const center={x:0,y:0},obstacles=[];
  let n=0;
  for(const block of blocks[j])for(const q of block.rows){
   center.x+=clamp((q.x+q.w/2)*scene.w-offset,0,W);center.y+=clamp((q.y+q.h/2)*scene.h-oy,0,H);n++
  }
  center.x/=n;center.y/=n;
  for(const q of base){
   if(q.background||!q.w||q.opacity===0)continue;
   const rank=q.manual||q.pinned||q.timelineAnchor||q.locked||q.bookFurniture||q.role==='folio'?60:
    q.type==='image'&&q.uid?12:q.type==='text'&&q.role!=='accent'?9:
    q.type==='text'&&(q.px>.09||q.liveName?.includes('end-black'))?2.7:q.type==='text'&&q.px>.02?.08:0;
   if(!rank)continue;
   const r=liveCropBox(q,scene.w/scene.h),x=r.x*scene.w-offset,y=r.y*scene.h-oy,w=r.w*scene.w,h=r.h*scene.h;
   if(x>=W||x+w<=0||!w||!h)continue;
   obstacles.push({x,y,w,h,rank:rank*(q.opacity??1)})
  }
  const {left,top}=kept&&kept.left+plan.width<=W&&kept.top+plan.h<=H?kept:readPosition(plan,kind,W,H,j,center,obstacles);
  readFrames16[j]={pt:plan.pt,mode:s.read,lead:s.lead,bodyPt:s.bodyPt,key:variant(j),left,top,W,H};
  const paper=pageColor(u,j)||livePaper(s),black='#101012',white='#ffffff';
  // The white reveal still carries a trace of the original plate. On
  // coloured paper, use solid ink so contrast stays independent of the art.
  const backing=band?black:graphicLight(paper)>.81?white:paper;
  const opacity=band?.96:graphicLight(backing)>.89?(kind==='margin'?.94:.865):1;
  const light=graphicLight(backing);
  const contrast=color=>{
   const value=graphicLight(color);
   return (Math.max(light,value)+.05)/(Math.min(light,value)+.05)
  };
  const ink=contrast(white)>=4.5&&contrast(white)>=contrast(black)?white:contrast(black)>=4.5?black:'#000000';
  const clip=[offset/scene.w,oy/scene.h,W/scene.w,H/scene.h];
  function mask(x,y,w,h,bandRows){
   inserts.push({type:'rect',readPaper:true,bandRows,side:j,x:(offset+x)/scene.w,y:(oy+y)/scene.h,w:w/scene.w,h:h/scene.h,color:backing,opacity,clip})
  }
  const pad=Math.min(.023*W,plan.pt*.62),vpad=Math.min(.015*H,plan.pt*.42);
  if(band)mask(left-pad,top-vpad,plan.width+2*pad,plan.h+2*vpad,plan.rows.map(r=>r.block.key+r.i));
  const areas=[];
  for(const r of plan.rows){
   const d=r.block,q=d.rows[Math.min(r.i,d.rows.length-1)];
   const x=left+r.x,y=top+r.y+(r.h-r.size)*.45;
   const color=plain?q.color:!band&&contrast(q.color)>=(opacity===1?5:7)?q.color:ink;
   const line=layoutTextLine(r.text,{font:d.family,weight:d.weight,color,size:r.size,tracking:0},scene,
    (offset+x)/scene.w,(oy+y)/scene.h,plan.col/scene.w,true,d.measure);
   const row={...q,...line,uid:d.key+r.i,rowNo:r.i,frameNo:r.col,colX:line.frameX,colW:line.frameW,
    readForm:plain?undefined:kind,printLeading:plan.lead*100,clip,angle:0,opacity:1,stroke:0};
   delete row.gaps;
   if(!band&&!plain){
    const width=kind==='margin'?plan.col:line.w*scene.w;
    const before=!r.i||!r.y?vpad*.6:.035,after=r.last?vpad*.6:.035;
    mask(x-pad,top+r.y-before,width+pad*2,r.h+before+after,[row.uid])
   }
   labels.push(row);areas.push({x:line.x,y:line.y,w:line.w,h:line.h})
  }
  if(plain)continue;
  const sizes=plan.rows.map(r=>r.size);
  report.push({side:u.spread?j:null,pt:plan.pt,minPt:Math.min(...sizes),mode:kind,areas,
   words:blocks[j].reduce((n,d)=>n+d.words.length,0),lines:plan.rows.length,override:!!u.s.readSides?.[j]})
 }
 // Text and its knockouts are vector objects. Convert live coordinates
 // back to source space for click targets, editable layers and pinning.
 const toSource=q=>livePlace(q,-ox/fw,-oy/fh,scene.w/fw,scene.h/fh);
 return {...scene,items:[...base,...inserts,...labels],stock:[...scene.stock.filter(keep),...inserts.map(toSource),...labels.map(toSource)],readReport:report,readFrames16}
}

// The switch is a view of the same edition. Preserve art, custom shapes,
// the actual page colour and deliberate reverse graphics. Use the local
// tonal value of the exposed artwork to set the ink on each reading line.
function removeTextBands(u,scene){
 if(!scene||!u.s.noPaperBands)return scene;
 const keep=q=>q.manual||q.pinned||q.locked||!(q.paperBand||q.readPaper);
 const items=scene.items.filter(keep),stock=scene.stock?.filter(keep);
 return exposedText12(scene,items,stock,q=>!q.manual&&(q.readForm||q.role==='body'||q.role==='note'))
}
function exposedText12(scene,items,stock,enabled){
 const adaptive=q=>q.type==='text'&&q.uid&&!q.locked&&!q.pinned&&!q.customInk&&!q.angle&&enabled(q);
 const inks=new Map();
 if(items.some(adaptive)){
  const pic=renderLiveScene({...scene,items:items.filter(q=>!adaptive(q))},840);
  const w=pic.width,h=pic.height,pixels=pic.getContext('2d').getImageData(0,0,w,h).data;
  for(const q of items){
   if(!adaptive(q))continue;
   const samples=clamp(Math.round(q.w*w/2),9,120);
   let dark=0,light=0;
   for(let k=0;k<samples;k++)for(const v of [.23,.54,.78]){
    const x=clamp(Math.floor(w*(q.x+(k+.5)*q.w/samples)),0,w-1);
    const y=clamp(Math.floor(h*(q.y+q.h*v)),0,h-1);
    const i=4*(y*w+x);
    const l=pixels[i+3]<32?255:.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];
    if(l<118)dark++;else light++
   }
   const bright=light>=dark;
   const want=graphicLight(q.color);
   const color=!q.readForm&&(bright?want<.07:want>.78)?q.color:bright?'#101012':'#ffffff';
   // Knock out only the contour of a glyph crossing another mark, never
   // the bounding box of a word, line or column. Leave plain paper alone.
   const mixed=Math.min(light,dark)/(light+dark);
   const outline=mixed>.046&&!q.stroke?(bright?'#ffffff':'#111114'):null;
   inks.set(q.uid,{color,outline,exposedInk:true,variableContrast:mixed>.24})
  }
  pic.width=pic.height=1
 }
 const tint=q=>inks.has(q.uid)?{...q,...inks.get(q.uid)}:q;
 return {...scene,items:items.map(tint),stock:stock?.map(tint)}
}
