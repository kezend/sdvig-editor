// A facing pair owns two independent leaves. A single wide PDF sheet owns
// both colours, even when its halves have no separate composition.
function pageColor(u,j=0){
 return u.prev?u.prev[j]?.pageColors?.[0]:u.pageColors?.[j]
}
function setPageColor(u,side,color){
 for(const j of side==null&&u.spread?[0,1]:[side??0]){
  const leaf=u.prev?.[j]||u;
  const colors=leaf.pageColors?.slice()||[null,null];
  colors[leaf===u?j:0]=swapHex(color)?color.toLowerCase():null;
  if(colors.some(Boolean))leaf.pageColors=colors;else delete leaf.pageColors
 }
}
function pageStyle(u,j){
 const leaf=spreadParts(u)?.[j];
 return sideVisible(u,leaf)?leaf.s:u.s
}
function hasPersonalDesign(u){
 return !!(uniformOn(u)||hasTypePoints13(u)||hasDirect14(u)||hasMoves15(u)||hasLayerMoves16(u)||u.itemPower||u.pageColors||u.prev?.some(c=>c.itemPower||c.pageColors))
}
function readPersonalDesign(u,x){
 readMoves15(u,x);
 const order=n=>Number.isSafeInteger(n)&&n>=0&&n<1e12?n:1;
 for(const [key,p] of Object.entries(x.typePoints||{}).slice(0,10000)){
  if(key.length>360||!/(?:@text\.\d+\.\d*$|#.+|^manual@.+)/.test(key)||!Number.isFinite(p?.pt))continue;
  (u.typePoints??={})[key]={pt:clamp(p.pt,1,640),order:order(p.order)}
 }
 if(Array.isArray(x.pointRules))for(const j of u.spread?[0,1]:[0]){
  const r=x.pointRules[j];
  if(r)setPointRule13(u,j,{order:order(r.order)})
 }
 if(Array.isArray(x.pagePoints))for(const j of u.spread?[0,1]:[0]){
  if(Number.isFinite(x.pagePoints[j])){setPagePoint(u,j,x.pagePoints[j]);setUniform(u,j,'page')}
 }
 if(Array.isArray(x.uniformBody)){
  for(const j of (u.spread?[0,1]:[0]))if(['page','spread'].includes(x.uniformBody[j]))setUniform(u,j,x.uniformBody[j])
 }
 if(Array.isArray(x.pageColors)){
  const colors=[0,1].map(j=>swapHex(x.pageColors[j])?x.pageColors[j].toLowerCase():null);
  if(colors.some(Boolean))u.pageColors=colors
 }
 if(x.itemPower&&typeof x.itemPower==='object'){
  for(const [key,p] of Object.entries(x.itemPower).slice(0,5000)){
   if(!/^.{1,160}(?:@text\.\d+\.\d*|@photo\.\d+|#.{1,150})$/.test(key)||!Number.isFinite(p?.level)||!Number.isFinite(p?.base))continue;
   (u.itemPower??={})[key]={level:clamp(p.level,0,200),base:clamp(p.base,0,200)}
  }
 }
 for(const o of u.objects||[]){
  if(Number.isFinite(o.itemPower)&&Number.isFinite(o.itemBase)){
   o.itemPower=clamp(o.itemPower,0,200);o.itemBase=clamp(o.itemBase,0,200)
  }else{delete o.itemPower;delete o.itemBase}
 }
}
// Some imported PDFs paint an opaque, flat rectangle under their vectors.
// Detect it only in the isolated artwork, never in an author photograph.
// Build one alpha mask per source/side, reused while scrubbing the colour.
const paperPlates=new WeakMap();
function clearPlatePaper(q,colors,seam){
 const src=q.bitmap,W=src.width,H=src.height;
 const fold=Math.round(W*clamp((seam-q.x)/q.w));
 const key=[fold,!!colors[0],!!colors[1]].join('/');
 const known=paperPlates.get(src);
 if(known?.key===key)return known.copy;
 const g=src.getContext('2d'),spans=[];
 const preview=canvas(48,24),ctx=preview.getContext('2d');
 ctx.imageSmoothingEnabled=false;ctx.drawImage(src,0,0,48,24);
 const image=ctx.getImageData(0,0,48,24),pixels=new Uint32Array(image.data.buffer);
 for(const [j,l,r] of [[0,0,fold],[1,fold,W]]){
  if(!colors[j]||r-l<3||H<3)continue;
  const edge=new Map();
  const sample=(x,y)=>{
   const k=Math.floor(y/H*24)*48+Math.floor(x/W*48);
   if(image.data[4*k+3]!==255)return;
   const n=pixels[k];edge.set(n,(edge.get(n)||0)+1)
  };
  for(let i=0;i<12;i++){
   const t=(i+.5)/12,x=Math.floor(l+(r-l)*t),y=Math.floor(H*t);
   sample(x,1);sample(x,H-2);sample(l+1,y);sample(r-2,y)
  }
  // A generated press plate can contain grain across the entire page.
  // Estimate its paper at the perimeter, then retain the ink and grain.
  if(q.printBacking){
   const band=[];
   for(const [n,count] of edge)for(let k=0;k<count;k++)band.push(n);
   if(band.length<28)continue;
   const rgb=[0,8,16].map(shift=>band.map(n=>n>>>shift&255).sort((a,b)=>a-b)[Math.floor(band.length*.65)]);
   if(band.filter(n=>rgb.every((v,i)=>Math.abs((n>>>(8*i)&255)-v)<32)).length>=24)spans.push({l,r,rgb})
  }else for(const [n,count] of edge)if(count>=28)spans.push({l,r,n})
 }
 let copy=src;
 if(spans.length){
  copy=canvas(W,H);const ctx=copy.getContext('2d');
  for(let top=0;top<H;top+=128){
   const image=g.getImageData(0,top,W,Math.min(128,H-top));
   const data=new Uint32Array(image.data.buffer);
   for(const {l,r,n,rgb} of spans)for(let i=0;i<data.length;i+=W){
    if(!rgb){
     for(let k=i+l;k<i+r;k++)if(data[k]===n)data[k]=0;
     continue
    }
    const a=image.data;
    for(let k=4*(i+l);k<4*(i+r);k+=4){
     const dr=a[k]-rgb[0],dg=a[k+1]-rgb[1],db=a[k+2]-rgb[2];
     const distance=Math.max(Math.abs(dr),Math.abs(dg),Math.abs(db));
     if(distance>=48)continue;
     const alpha=distance<28?distance/255:.11+.89*(distance-28)/20;
     a[k+3]*=alpha;
     if(!a[k+3])continue;
     a[k]=rgb[0]+dr/alpha;a[k+1]=rgb[1]+dg/alpha;a[k+2]=rgb[2]+db/alpha
    }
   }
   ctx.putImageData(image,0,top)
  }
 }
 paperPlates.set(src,{key,copy});return copy
}
// Match the stock underneath a paragraph, including its knockout strips.
// Protect authored inks and photos. Adapt preset type on exposed paper.
function pageBackgrounds(u,scene){
 if(!scene)return scene;
 const colors=[pageColor(u),u.spread?pageColor(u,1):null];
 if(!colors.some(Boolean))return scene;
 const seam=u.spread?scene.fold||gutter(u):1;
 const isPaper=q=>q.type==='rect'&&(q.background||q.paperBand||!q.stroke&&!q.manual&&
  q.y<=.011&&q.h>=.978&&q.w>=(u.spread?.49:.98));
 const panels=scene.items.filter(q=>!q.background&&(q.type==='image'&&q.uid||
  q.type==='rect'&&!isPaper(q)&&(q.opacity??1)>.7));
 function paint(q,j){
  const color=colors[j];
  if(!color)return q;
  if(q.type==='rect')return {...q,color};
  const style=pageStyle(u,j);
  if(q.customInk||style.ink||(q.role==='head'||q.role==='accent'?style.inkHead:style.inkBody))return q;
  const leaf=powerOwner(u,q.uid);
  const edit=leaf.textEdits?.find(e=>e.rows.includes(q.blockId));
  if(edit?.color||edit?.lines?.[q.rowNo]?.color)return q;
  const x=q.x+q.w/2,y=q.y+q.h/2;
  if(panels.some(p=>x>=p.x&&x<=p.x+p.w&&y>=p.y&&y<=p.y+p.h))return q;
  const ink=inkHex(q.color);
  if(!ink)return q;
  const rgb=[1,3,5].map(i=>parseInt(ink.slice(i,i+2),16));
  if(Math.max(...rgb)-Math.min(...rgb)>16){
   const contrast=safeInk12(ink,color);
   return contrast===ink?q:{...q,color:contrast}
  }
  const fg=graphicLight(ink)+.05,bg=graphicLight(color)+.05;
  if(Math.max(fg/bg,bg/fg)>=4.5)return q;
  return {...q,color:bg<.23?'#ffffff':'#111111'}
 }
 const items=scene.items.flatMap(q=>{
  if(q.type==='image'&&q.background&&(q.printBacking||q.separateArt)&&q.bitmap?.getContext){
   return {...q,bitmap:clearPlatePaper(q,colors,seam)}
  }
  if(q.type!=='text'&&!isPaper(q))return q;
  if(!u.spread)return paint(q,0);
  const box=liveCropBox(q,scene.w/scene.h);
  if(box.x+box.w<=seam+.000001)return paint(q,0);
  if(box.x>=seam-.000001)return paint(q,1);
  const a=paint(q,0),b=paint(q,1);
  if(a.color===b.color)return a;
  if(q.type==='rect')return [{...a,w:seam-q.x},{...b,x:seam,w:q.x+q.w-seam}];
  return [liveSideClip(a,0,seam),liveSideClip(b,seam,1)].filter(Boolean)
 });
 return {...scene,items}
}

// Keep overrides outside presets and editable copy. Source IDs remain the
// same on screen and at print resolution, unlike coordinates and text.
function powerOwner(u,uid){
 return u.prev?.find(c=>uid?.startsWith(partKey(c.part)+'@'))||u
}
function itemSide(u,o){
 if(!u.spread)return 0;
 if(u.prev&&o.liveSide!=null)return o.liveSide;
 return +(o.x+o.w/2>=gutter(u))
}
function itemLevel(u,uid,group=false){
 const values=powerOwner(u,uid).itemPower;
 return (group?values?.[pinKey(uid)]:values?.[uid]??values?.[pinKey(uid)])?.level
}
function levelDelta(value,base){
 return Math.tanh((value-base)/100)
}
// Use one type size for the entire paragraph, bounded by the tightest
// line. Hard breaks, row IDs, letter-pair corrections and columns survive.
function localTypePlan(q,d,aspect){
 const display=q.role==='head'||q.role==='accent',start=q.weight||400;
 const weight=faceFor(q.font,start+(d>0?(display?370:220):150)*d).weight;
 const tracking=(q.tracking||0)-(display?3.6:1.05)*d;
 const advance=(w,t)=>copyMeasure(q.font,w,t)(q.text);
 const ratio=q.gaps||q.justify?1:advance(weight,tracking)/Math.max(.001,advance(start,q.tracking||0));
 const room=!q.angle&&q.frameW&&Number.isFinite(q.frameX)?Math.max(q.w,q.frameX+q.frameW-q.x):q.w;
 const indent=!q.angle&&q.rowNo===0&&!display&&q.align!=='right'&&q.align!=='center'?
  Math.min(q.px/aspect*2,room*.12,Math.max(0,room-q.w*.94))*Math.max(0,d):0;
 const scale=Math.min(1+(display?.24:.14)*d,(room-indent)/Math.max(.00001,q.w*ratio));
 return {weight,tracking,ratio,scale,indent,room}
}
function personalType(q,plan,z){
 const {weight,tracking,ratio,indent,room}=plan;
 const w=Math.min(room-indent,q.w*ratio*z);
 const factor=q.angle?0:q.align==='right'?1:q.align==='center'?.5:0;
 const x=q.x+indent+(q.w-w)*factor;
 const baseline=q.baseline+(q.angle?0:(z-1)*q.px*.28);
 return {...q,x,w,px:q.px*z,h:q.h*z,y:baseline-(q.baseline-q.y)*z,baseline,
  weight,bold:weight>=600,tracking,sx:(q.sx||1)*w/Math.max(.00001,q.w*ratio*z)}
}
function personalPhoto(q,d){
 if(!d)return q;
 // Zoom in the existing frame, or add air around the entire photograph.
 const z=1+d*(d>0?.58:.34),w=q.w*z,h=q.h*z;
 const m={...q,x:q.x+(q.w-w)/2,y:q.y+(q.h-h)/2,w,h};
 if(d>0){
  const box=liveCropBox(q,1);
  m.clip=[box.x,box.y,box.w,box.h]
 }
 return m
}
function personalStock(u,stock,page){
 if(!u.itemPower&&!u.prev?.some(c=>c.itemPower))return stock;
 const plans=new Map(),scales=new Map(),aspect=page.w/page.h;
 for(const q of stock){
  if(!q.uid)continue;
  const values=powerOwner(u,q.uid).itemPower;
  if(!values)continue;
  const group=pinKey(q.uid);
  const level=values[q.uid]||values[group];
  if(!level)continue;
  const d=levelDelta(level.level,level.base);
  if(q.type==='image'){if(d)plans.set(q,{photo:personalPhoto(q,d)});continue}
  if(q.type!=='text'||!q.px||!q.w||!q.text)continue;
  // Even when this row has an override, include it in the common fit.
  // Editing that row must never resize its neighbours.
  if(values[group]&&values[group]!==level){
   const p=values[group];
   const row=localTypePlan(q,levelDelta(p.level,p.base),aspect);
   scales.set(p,Math.min(scales.get(p)??Infinity,row.scale))
  }
  if(!d)continue;
  const plan=localTypePlan(q,d,aspect);
  scales.set(level,Math.min(scales.get(level)??Infinity,plan.scale));
  plans.set(q,{plan,level})
 }
 return stock.map(q=>{
  const spec=plans.get(q);
  if(!spec)return q;
  return spec.photo||personalType(q,spec.plan,Math.max(.74,scales.get(spec.level)))
 })
}
// Free objects have no source row. Keep each override on its own object,
// including duplicates that reference the same original photograph.
function personalObject(o,base){
 if(!Number.isFinite(o.itemPower))return o;
 const d=levelDelta(o.itemPower,o.itemBase??base);
 if(!d)return o;
 const z=1+Math.min(0,d)*(o.kind==='text'?.24:.36),w=o.w*z,h=o.h*z;
 const out={...o,x:o.x+(o.w-w)/2,y:o.y+(o.h-h)/2,w,h};
 if(o.kind==='text'){
  out.tracking=(o.tracking||0)+.035*d;
  out.size=o.size*z;out.leading=(o.leading||1.12)+.12*d;
  if(d>.42)out.bold=true;
  if(d<-.42)out.bold=false
 }else if(d>0)out.crop=(o.crop||100)*(1+.55*d);
 return out
}
function personalShape(t,power,base){
 if(!Number.isFinite(power))return;
 const d=levelDelta(power,base),scale=1+.32*Math.min(0,d);
 if(t.type==='line'){
  t.stroke=(t.stroke||.001)*(1+d*(d>0?2.2:.65));
 }else{
  const k=scale+.14*Math.max(0,d);
  t.x+=t.w*(1-k)/2;t.y+=t.h*(1-k)/2;t.w*=k;t.h*=k
 }
}
// Keep the original type intact. Unifying the body is a reversible page
// property, recalculated after layout, so it survives a new composition.
// A numeric size belongs to the physical page, independent of the reading
// preset. Joining pages never silently copies one page's size onto the other.
// Explicit points belong to printed runs, independently of the preset's
// flow metrics. The most recent applicable command wins. Turning a page
// setting off reveals the original, still editable paragraph/line settings.
function hasTypePoints13(u){return !!(u.typePoints||u.prev?.some(c=>c.typePoints))}
function pointRule13(u,j){
 return u.prev?u.prev[j]?.pointRules?.[0]:u.pointRules?.[j]
}
function setPointRule13(u,j,rule){
 const owner=u.prev?.[j]||u,arr=owner.pointRules?.slice()||[null,null];
 arr[owner===u?j:0]=rule;
 if(arr.some(Boolean))owner.pointRules=arr;else delete owner.pointRules
}
function nextPointOrder13(u){
 let n=0;
 for(const leaf of [u,...(u.prev||[])]){
  for(const rule of leaf.proType?.rules||[])if(rule.direct14)n=Math.max(n,rule.direct14);
  for(const entry of leaf.pointRules||[])if(entry)n=Math.max(n,entry.order);
  for(const entry of Object.values(leaf.typePoints||{}))n=Math.max(n,entry.order)
 }
 return n+1
}
function typePoint13(u,uid){
 if(!uid)return;
 let last;
 const group=pinKey(uid);
 for(const leaf of [u,...(u.prev||[])]){
  for(const key of [group,uid]){
   const rule=leaf.typePoints?.[key];
   if(rule&&(!last||last.order<rule.order))last=rule
  }
 }
 return last
}
function setTypePoint13(u,key,pt,order=nextPointOrder13(u)){
 if(!key||!Number.isFinite(pt))return;
 const leaf=powerOwner(u,key);
 (leaf.typePoints??={})[key]={pt:clamp(pt,1,640),order}
}
function resetTypePoint13(u,key,group=false){
 if(!key)return;
 for(const leaf of [u,...(u.prev||[])]){
  if(!leaf.typePoints)continue;
  for(const k in leaf.typePoints)if(k===key||group&&pinKey(k)===key)delete leaf.typePoints[k];
  if(!Object.keys(leaf.typePoints).length)delete leaf.typePoints
 }
}
function displayedPoint13(u,buf,uid,fallback){
 if(!uid||!buf)return fallback;
 const scene=liveScene(u,buf);
 const item=scene?.items.find(q=>q.uid===uid&&q.type==='text');
 return item?item.px*scene.h:fallback
}
function pagePoint(u,j){
 const leaf=u.prev?.[j]||u;
 return leaf.pagePoints?.[leaf===u?j:0]||null
}
function setPagePoint(u,j,value){
 const leaf=u.prev?.[j]||u,values=leaf.pagePoints?.slice()||[null,null];
 values[leaf===u?j:0]=Number.isFinite(value)?clamp(value,1,96):null;
 if(values.some(Boolean))leaf.pagePoints=values;else delete leaf.pagePoints
}
function uniformMode(u,j){
 return u.prev?u.prev[j]?.uniformBody?.[0]:u.uniformBody?.[j]
}
function uniformOn(u){return !!(uniformMode(u,0)||u.spread&&uniformMode(u,1))}
function setUniform(u,j,mode){
 if(!mode){setPagePoint(u,j,null);setPointRule13(u,j,null)}
 const leaf=u.prev?.[j]||u,a=leaf.uniformBody?.slice()||[null,null];
 a[leaf===u?j:0]=mode||null;
 if(a.some(Boolean))leaf.uniformBody=a;else delete leaf.uniformBody
}
// Only measure the final plate. In a wide source PDF every run may have
// side=0 and either column may have crossed the spine in the preset.
function pointLeaf13(u,q,fold,aspect){
 if(!u.spread)return 0;
 const box=liveCropBox(q,aspect);
 return +(box.x+box.w/2>=fold)
}
function pointEligible13(u,q){
 if(q.type!=='text'||!(q.px>0)||!q.text?.trim()||q.pinned||q.locked||q.bookFurniture||q.timelineAnchor||q.generated)return false;
 if(q.role==='folio'||q.sourceRole==='folio'||q.sourceFolio&&/^[0-9IVX.\s–-]{1,8}$/u.test(q.text.trim()))return false;
 return !(q.uid&&isPinnedUid(u,q.uid))
}
// A converted or detached line retains its source role. Only new free text
// without a source role is treated as regular body copy by default.
function isBody14(q){
 const plain=role=>role==='body'||role==='text'||role==='manual';
 return plain(q.role)&&(!q.sourceRole||plain(q.sourceRole))
}
function nativePoints13(u,scene){
 const report=[{},{}],fold=scene.fold||gutter(u);
 for(const q of scene.items)if(isBody14(q)&&pointEligible13(u,q)){
  const info=report[pointLeaf13(u,q,fold,scene.w/scene.h)];
  info.min=Math.min(info.min??Infinity,q.px*scene.h)
 }
 return report
}
function resolvePoints13(u,report){
 const shared=uniformMode(u,0)==='spread'&&uniformMode(u,1)==='spread'&&u.spread;
 const common=Math.min(...report.map(r=>r.min??Infinity));
 for(const [j,r] of report.entries()){
  if(!uniformMode(u,j)||!r.min)continue;
  r.pt=pagePoint(u,j)||(shared?common:r.min)
 }
}
// Never feed a chosen size back into line breaking. Anchor the line on its
// original baseline, including its alignment point for rotated type.
function sizeRun13(q,px,aspect){
 const scale=px/q.px;
 if(Math.abs(scale-1)<1e-10)return q;
 const w=q.w*scale,angle=(q.angle||0)*Math.PI/180;
 const dx=(q.w-w)*(q.align==='right'?1:q.align==='center'?.5:0);
 const baseline=q.baseline+dx*Math.sin(angle)*aspect;
 return {...q,px,fontSize:px,w,h:q.h*scale,x:q.x+dx*Math.cos(angle),baseline,
  y:baseline-(q.baseline-q.y)*scale,pointSized13:true}
}
// Backings retain the original margins. A shared ribbon is allowed to grow
// around its text, but never collapses into a collection of separate plates.
function sizePlate13(q,pairs,aspect){
 if(!(q.paperBand||q.readPaper)||!q.bandRows?.length||q.locked||q.pinned)return q;
 const rows=q.bandRows.map(id=>pairs.get(id)).filter(Boolean);
 if(!rows.some(([a,b])=>a!==b))return q;
 const before=blockEnvelope(rows.map(([r])=>liveBox(r,aspect)));
 const after=blockEnvelope(rows.map(([,r])=>liveBox(r,aspect)));
 const fixed=rows.length>1||rows[0][0].readForm==='margin';
 const x=fixed?Math.min(q.x,after.x):q.x+after.x-before.x;
 const y=fixed?Math.min(q.y,after.y):q.y+after.y-before.y;
 const w=fixed?Math.max(q.x+q.w,after.x+after.w)-x:q.w+after.w-before.w;
 const h=fixed?Math.max(q.y+q.h,after.y+after.h)-y:q.h+after.h-before.h;
 return {...q,x,y,w:Math.max(.00001,w),h:Math.max(.00001,h)}
}
function uniformScene(u,scene){
 if(!scene||!uniformOn(u)&&!hasTypePoints13(u)&&!hasDirect14(u))return scene;
 const report=nativePoints13(u,scene);
 resolvePoints13(u,report);
 const page=baseSize(u),[,,fw,fh]=containBox(page.w,page.h,scene.w,scene.h,u.s.fit==='cover'?'contain':u.s.fit);
 const layout=new Map();
 function adjust(list,fold,W,H,screen){
  if(!list)return list;
  const pairs=new Map(),previous=new Map(),aspect=W/H;
  const styles=directRows14(u,list);
  const sized=list.map(q=>{
   if(q.type!=='text')return q;
   let r=q;
   if(pointEligible13(u,q)){
    const j=pointLeaf13(u,q,fold,aspect),info=report[j];
    const rule=pointRule13(u,j),local=typePoint13(u,q.uid),run=styles?.get(q);
    const pagePt=isBody14(q)?info.pt:null;
    let pt=pagePt,order=pt?rule?.order||0:-1;
    if(local&&local.order>order){pt=local.pt;order=local.order}
    if(run?.style.pt&&run.order>order)pt=run.style.pt;
    if(pt||run){
     r=run?styledRun14(q,run,pt?pt/H:q.px,aspect):sizeRun13(q,pt/H,aspect);
     if(screen){
      const b=liveBox(r,aspect),[l,t,w,h]=q.clip||[0,0,1,1];
      if(b.x<l-.0001||b.x+b.w>l+w+.0001||b.y<t-.0001||b.y+b.h>t+h+.0001||
       u.spread&&(j?b.x<fold-.0001:b.x+b.w>fold+.0001))info.overflow=true;
      const key=[j,pinKey(q.uid)||q.blockId,q.frameNo].join('/');
      const prev=previous.get(key);
      if(prev&&!r.angle&&!prev.angle&&r.x<prev.x+prev.w&&r.x+r.w>prev.x&&
       Math.abs(r.baseline-prev.baseline)<.96*r.px)info.crowded=true;
      previous.set(key,r);
      if(r.readForm&&pagePt)layout.set(j,pagePt)
     }
    }
   }
   if(q.uid)pairs.set(q.uid,[q,r]);
   return r
  });
  return sized.map(q=>sizePlate13(q,pairs,aspect))
 }
 const items=adjust(scene.items,scene.fold||gutter(u),scene.w,scene.h,true);
 const stock=adjust(scene.stock,gutter(u),fw,fh,false);
 const readReport=scene.readReport?.map(r=>{
  const pt=layout.get(r.side??0);
  return pt?{...r,pt,minPt:pt,requested:pt}:r
 });
 return {...scene,items,stock,readReport,pointReport13:report}
}
function uniformStories(u,stories,layouts){
 const report=[{},{}],rows=[];
 for(const [j,l] of layouts.entries()){
  if(!l.plan)continue;
  for(const f of l.plan.frames)for(const r of f.rows){
   const p=stories[j].paragraphs[r.q];
   if(!p||!r.size||p.heading||p.note)continue;
   report[j].min=Math.min(report[j].min??Infinity,r.size);
   rows.push({j,r,f,plan:l.plan})
  }
 }
 resolvePoints13(u,report);
 for(const {j,r,f,plan} of rows){
  const info=report[j];if(!info.pt)continue;
  r.w*=info.pt/r.size;r.size=plan.pt=info.pt;r.pointSized13=true;
  // In a pasted story the column is the last available boundary. Keep
  // the chosen point size and all glyphs inside it, including in split PDF.
  if(r.w>f.w+.1){
   info.overflow=true;
   if(stories[j].custom){r.w=f.w;info.condensed=true}
  }
 }
 return report
}
// Some poster compositions position individual text runs again after flow.
// Honour a paragraph's compact setting at that final scale too.
function compactParagraphs(u,scene){
 if(!scene)return scene;
 const leads=new Map();
 for(const leaf of (u.prev||[u])){
  for(const e of leaf.textEdits||[])if(e.leading>0&&e.leading<100)
   leads.set(partKey(leaf.part)+'@text.'+e.rows[0]+'.',e.leading)
 }
 if(!leads.size)return scene;
 const apply=rows=>{
  const prior=new Map();
  return rows?.map(q=>{
   if(q.type!=='text'||q.angle||q.manual||q.pinned||q.locked||q.timelineAnchor||!q.uid)return q;
   const key=pinKey(q.uid),lead=leads.get(key);
   if(!lead||isPinnedUid(u,q.uid))return q;
   const prev=prior.get(key);
   let next=q;
   if(prev&&q.frameNo===prev.q.frameNo&&q.rowNo===prev.q.rowNo+1&&q.y>prev.y&&q.y-prev.y<q.px*4){
    const baseline=prev.q.baseline+prev.q.px*lead/100;
    if(Math.abs(q.baseline-baseline)>1e-7)next={...q,y:q.y+baseline-q.baseline,baseline,printLeading:lead}
   }
   prior.set(key,{q:next,y:q.y});return next
  })
 };
 return {...scene,items:apply(scene.items),stock:apply(scene.stock)}
}
