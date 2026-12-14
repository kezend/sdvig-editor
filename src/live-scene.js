// Visible text, photos and ornaments share a scene. Only the comparison view
// uses a rendered copy of the source page. Never sample type from the bitmap.
function liveRun(q,s,page,role){
 if(q.px&&Number.isFinite(q.baseline))return {...q,type:'text',role};
 const head=role==='head',weight=q.weight||(q.bold?700:head?s.headWeight||600:s.bodyWeight||400);
 const font=families.includes(q.font)?q.font:(head?s.headFamily:s.bodyFamily)||'Onest';
 const tracking=q.tracking??(head?s.headSpace||0:0),px=q.fontSize||q.sourceSize||q.h/1.08;
 const angle=q.sourceAngle||0,vertical=Math.abs(Math.sin(angle*Math.PI/180))>.85;
 const text=String(q.text??''),w=vertical?q.h*page.h/page.w:q.w;
 const sx=w/Math.max(1e-6,copyMeasure(font,weight,tracking)(text)*px*page.h/page.w);
 const h=vertical?px*1.06:q.h;
 const baseline=vertical?(angle<0?q.y+q.h:q.y):(q.sourceBaseline??q.y+px*.82);
 return {...q,type:'text',role,text,font,weight,tracking,px,sx,w,h,baseline,angle,
  x:vertical?(angle<0?q.x+q.w*.8:q.x+q.w*.2):q.x,color:q.color||(head?s.inkHead:s.inkBody)||q.sourceInk||'#1b1b1d'}
}
function livePlace(q,x,y,w,h){
 const v={...q};
 if(q.points)v.points=q.points.map(([a,b])=>[x+a*w,y+b*h]);
 if(q.clip)v.clip=[x+q.clip[0]*w,y+q.clip[1]*h,q.clip[2]*w,q.clip[3]*h];
 if(q.x!=null){v.x=x+q.x*w;v.y=y+q.y*h;v.w=q.w*w;v.h=q.h*h}
 if(q.type==='text'){
  v.baseline=y+q.baseline*h;v.px=q.px*h;
  if(q.frameX!=null){v.frameX=x+q.frameX*w;v.frameW=q.frameW*w}
 }
 if(q.stroke)v.stroke=q.stroke*h;
 return v
}
function liveBox(q,aspect){
 if(!q.angle||q.type!=='text')return {x:q.x,y:q.y,w:q.w,h:q.h};
 const rad=q.angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
 const pts=[[0,-q.px*.82],[q.w*aspect,-q.px*.82],[0,.22*q.px],[q.w*aspect,.22*q.px]];
 const xs=pts.map(([x,y])=>q.x+(x*c-y*s)/aspect),ys=pts.map(([x,y])=>q.baseline+x*s+y*c);
 const x=Math.min(...xs),y=Math.min(...ys);
 return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y}
}
function liveCropBox(q,aspect){
 if(q.photoCuts19&&q.clip){const [x,y,w,h]=q.clip;return {x,y,w,h}}
 const a=liveBox(q,aspect);
 if(!q.clip)return a;
 const [x,y,w,h]=q.clip,l=Math.max(x,a.x),t=Math.max(y,a.y);
 return {x:l,y:t,w:Math.max(0,Math.min(x+w,a.x+a.w)-l),h:Math.max(0,Math.min(y+h,a.y+a.h)-t)}
}
function liveOriginalRoles(leaf){
 const roles=new Map();
 for(const b of detectTextBlocks(leaf))b.rows.forEach((k,j)=>roles.set(k,{role:b.role,blockId:b.rows[0],rowNo:j}));
 return roles
}
function livePaper(s){
 return s.paper==='cream'?'#f9f4e5':s.paper==='color'?s.tone:s.paper==='vellum'?'#f5f5eb':'#ffffff'
}
function livePhoto(img,o,aspect){
 if(!img)return;
 const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
 if(!w||!h)return;
 const ratio=o.w*aspect/o.h;
 if(o.crop===100&&o.gray===0&&o.contrast===100&&!o.grain&&(!o.asset||Math.abs(ratio-w/h)<.002))return img;
 const sw=Math.min(w,h*ratio)*100/(o.crop||100),sh=sw/ratio;
 const l=(w-sw)*(.5+(o.panX||0)/200),top=(h-sh)*(.5+(o.panY||0)/200);
 const k=Math.min(1,4200/Math.max(sw,sh));
 const c=canvas(Math.max(1,Math.round(sw*k)),Math.max(1,Math.round(sh*k))),g=c.getContext('2d');
 g.filter='grayscale('+(o.gray||0)+'%) contrast('+(o.contrast??100)+'%)';
 g.drawImage(img,l,top,sw,sh,0,0,c.width,c.height);
 if(o.grain){
  const frame=g.getImageData(0,0,c.width,c.height),d=frame.data,r=random32(712);
  for(let i=0;i<d.length;i+=4){const a=o.grain*(r()-.5);d[i]+=a;d[i+1]+=a;d[i+2]+=a}
  g.putImageData(frame,0,0)
 }
 return c
}
function liveTarget(q,a){
 const box=liveCropBox(q,a);
 return {...box,type:q.type,liveId:q.uid,shifted15:q.shifted15,gray:q.photoGray,role:q.role,blockId:q.blockId,rowNo:q.rowNo,side:q.side,text:q.text,
  font:q.font,fontSize:q.px,tracking:q.tracking||0,weight:q.weight,bold:q.weight>=600,color:q.color,angle:q.angle||0}
}
function liveFollowObject(o,src,aspect){
 if(!o.follow||!o.source||!src||!o.liveId)return o;
 const original=o.source,next=liveCropBox(src,aspect);
 const dx=clamp(next.w/original.w,.075,12),dy=clamp(next.h/original.h,.075,12);
 return {...o,x:next.x+(o.x-original.x)*dx,y:next.y+(o.y-original.y)*dy,
  w:o.w*dx,h:o.h*dy,size:o.size*dy,source:next}
}
function liveApplyEdits(input,objects,page,u){
 if(!objects?.length)return input;
 const items=input.slice(),add=[],aspect=page.w/page.h;
 for(const original of objects){
  const pos=items.findIndex(q=>q?.uid&&(original.liveId?q.uid===original.liveId:
   original.source&&q.type===original.origin?.kind&&Math.abs(original.source.x-q.x)+Math.abs(original.source.y-q.y)<.002));
  const source=pos<0?null:items[pos];
  if(original.directText&&(!source||source.rejoined))continue;
  if(original.liveRole==='accent'&&original.liveId&&!source&&original.erase!=='none')continue;
  if(original.liveId&&!source&&!original.rewrite&&!original.asset)continue;
  const o=personalObject(liveFollowObject(original,source,aspect),u?pageStyle(u,itemSide(u,original)).power:100);
  if(source&&o.erase!=='none')items[pos]=null;
  if(o.hide)continue;
  const opacity=clamp((o.alpha??100)/100);
  const fields={uid:original.liveId||original.lockId,layerId16:original.layerId16,manual:true,customInk:o.customInk,opacity,x:o.x,y:o.y,w:o.w,h:o.h,angle:o.angle||0};
  if(u&&hasEdgeFit20(u)&&o.kind==='text'){
   fields.edgeIndex20=u.objects?.indexOf(original);
   fields.edgeSide20=o.home15??(u.prev?o.liveSide:null)??+(u.spread&&(o.source||o).x+(o.source||o).w/2>=gutter(u))
  }
  if(original.paragraph12){fields.join17=original.paragraph12;fields.order17=original.order12}
  if(o.kind==='image'){
   const asset=o.asset&&typeof assets!=='undefined'?assets[o.asset]:source?.sourceBitmap||source?.bitmap;
   const bitmap=livePhoto(asset,o,aspect);
   if(bitmap)add.push({...fields,type:'image',bitmap,asset19:o.asset});
   continue
  }
  if(!o.rewrite&&source?.type==='text'){
   const box=liveCropBox(source,aspect),dx=o.w/Math.max(box.w,.0001),dy=o.h/Math.max(box.h,.0001);
   const moved=livePlace(source,o.x-box.x*dx,o.y-box.y*dy,dx,dy);
   moved.sx=(source.sx||1)*dx/dy;
   if(Number.isFinite(original.itemPower)&&original.itemPower>original.itemBase){
    const d=levelDelta(original.itemPower,original.itemBase);
    const plan=localTypePlan(moved,d,aspect);
    Object.assign(moved,personalType(moved,plan,Math.min(1,plan.scale)))
   }
   if(original.paragraph12){moved.join17=original.paragraph12;moved.order17=original.order12}
   if(fields.edgeSide20!=null){moved.edgeSide20=fields.edgeSide20;moved.edgeIndex20=fields.edgeIndex20}
   add.push({...moved,layerId16:original.layerId16,manual:true,angle:(source.angle||0)+(o.angle||0),opacity});
   continue
  }
  const font=families.includes(o.font)?o.font:'Onest',weight=o.weight14||(o.bold?700:400);
  const txt=String(o.directText&&source?.glueMoved?source.text:o.text||''),lines=txt.replace(/\r/g,'').split('\n'),tracking=(o.tracking||0)*100;
  const measure=copyMeasure(font,weight,tracking);
  const widths=lines.map(t=>measure(t)),lead=o.leading||1.12;
  const px=o.fit?Math.min(o.h/(1+(lines.length-1)*lead),o.w*aspect/Math.max(.01,...widths)):o.size;
  lines.forEach((t,i)=>{
   const gaps=lines.length===1?o.gaps:null;
   const extra=gaps?Object.values(gaps).reduce((v,n)=>v+n/1000,0):0;
   const w=Math.max(.0001,(widths[i]+extra)*px/aspect);
   const x=o.x+(o.w-w)*(o.align==='center'?.5:o.align==='right'?1:0),y=o.y+i*lead*px;
   const multi=lines.length>1?{manualLead17:fields.uid||'manual/'+objects.indexOf(original),rowNo:i,printLeading:lead*100}:{};
   add.push({...fields,...multi,type:'text',role:'manual',sourceRole:source?.role||original.liveRole,text:t,x,y,w,h:px*1.06,baseline:y+px*.82,px,weight,tracking,font,
    color:o.color||'#191919',sx:1,gaps})
  })
 }
 return items.filter(Boolean).concat(add)
}
function liveSideClip(item,l,r){
 const [x,y,w,h]=item.clip||[0,0,1,1];
 const a=Math.max(x,l),b=Math.min(x+w,r);
 if(b-a<=1e-6)return null;
 return {...item,clip:[a,y,b-a,h]}
}
function liveStock(u,buf,b,sourceOnly=false){
 const page=baseSize(u),parts=u.prev||[u],s=u.s;
 const state={...layoutSettings(s),folio:typeof pubNumber==='function'?pubNumber(u):u.part.i+1,isSpread:!!u.spread,split:gutter(u)};
 const background=[],art=[],body=[],photos=[],individual=[];
 // A shared fault plate crosses the fold. Recompose both virtual versions
 // of that plate, then take only the half that belongs to each setting.
 // A partial re-roll or restore must leave the facing pixels unchanged.
 if(!sourceOnly&&u.prev&&hasSplitFaultRoll(u))return splitFaultStock(u,buf);
 const classicCandidate=state.a===12&&state.mix<100||state.b===12&&state.mix>0;
 const localSide=c=>sideVisible(u,c)||c.s.variant!=null&&!state.faultKey&&
  (bookRoll(c.s)!==bookRoll(s)||classicCandidate&&!!c.s.variant!==!!state.variant);
 const onlyLocal=parts.length===2&&parts.some(localSide);
 // A one-sided change must not recompose the opposite page. Rebuild
 // the shared plate with the same text edits, then trim it at the spine.
 const depth=onlyLocal||sourceOnly?0:faultDepth(state);
 if(!sourceOnly&&onlyLocal&&faultDepth({...state,variant:0})&&parts.some(c=>!sideVisible(u,c)&&!(c.s.variant??state.variant))){
  const classic={...u,s:{...s,variant:0,series:true},prev:parts.map(c=>({...c,local:false,s:{...c.s,variant:0}}))};
  const buffer={input:buf.input,under:buf.under,sides:buf.sides};
  const full=liveStock(classic,buffer,sourceEdition(classic,buffer));
  const result=[],split=gutter(u);
  parts.forEach((child,j)=>{
   const x=j?split:0,w=j?1-split:split;
   if(!sideVisible(u,child)&&!(child.s.variant??state.variant)){
    for(const q of full){
     if(q.side!=null&&q.side!==j)continue;
     const t=liveSideClip(q,x,x+w);
     if(t)result.push(t)
    }
   }else{
    const leaf={...child,s:sideVisible(u,child)?child.s:{...s,shapeMode:child.s.variant!=null?child.s.shapeMode:s.shapeMode,variant:child.s.variant??s.variant}};
    const side=leafBuffer(buf,u,j);
    const part=liveStock(leaf,side,sourceEdition(leaf,side));
    for(const q of part){
     const t=liveSideClip(livePlace(q,x,0,w,1),x,x+w);
     if(t)result.push({...t,side:j})
    }
   }
  });
  return s.noDup?result.filter(q=>q.role!=='accent'):result
 }
 function ornaments(input,settings,unit,key,x,w){
  if(sourceOnly||depth===1||bookRoll(settings))return;
  // Keep the quiet end typographic. Bring back only the native diagonal
  // as exposure grows, before the final poster takes over at its own pace.
  const exposure=settings.faultKey?phaseAt(stageAmount(settings),.30,.53):1;
  if(!exposure)return;
  const id=reflowId(settings);
  if(id>=60&&settings.flow!=='warp'&&!countOn(settings))return;
  if((!id&&!countOn(settings))||id===12&&settings.variant||settings.power<=0||stageAmount(settings)<=0||typeof liveOrnaments!=='function')return;
  const edge=Math.max(input.canvas.width,input.canvas.height);
  const drawings=liveOrnaments(input,settings,unit,edge);
  let n=0;
  for(const v of drawings){
   const q=liveSideClip(livePlace(v,x,0,w,1),x,x+w);
   if(!q)continue;
   if(exposure<1)q.opacity=(q.opacity??1)*exposure;
   if(q.type==='text'){
    if(settings.noDup)continue;
    q.role='accent';q.uid=key+'#'+(q.liveName||'a'+n++);q.clip??=[x,0,w,1];
    art.push(q)
   }else background.push(q)
  }
 }
 // V7 based the diagonal plate on the newly composed lines of both
 // leaves. Only their coordinates and decoded photos are used here.
 let shared=classicCandidate?b.input:buf.input;
 if(onlyLocal&&classicCandidate&&!state.variant){
  // The untouched leaf must keep its original share of the diagonal.
  const original={...u,prev:parts.map(c=>({...c,local:false,s:{...c.s,variant:0}}))};
  shared=sourceEdition(original,{input:buf.input,under:buf.under,sides:buf.sides}).input
 }
 if(!onlyLocal)ornaments(shared,state,u,originKey(u),0,1);
 else if(parts.some(leaf=>!localSide(leaf))){
  ornaments(shared,state,u,originKey(u),0,1);
  const start=localSide(parts[0])?gutter(u):0,stop=start?1:gutter(u);
  for(const set of [background,art]){
   const clipped=set.map(q=>liveSideClip(q,start,stop)).filter(Boolean);
   set.splice(0,set.length,...clipped)
  }
 }
 parts.forEach((leaf,j)=>{
  const raw=parts.length===1?buf.input:leafBuffer(buf,u,j).input;
  const base=b.leaves?.[j]||raw,st=b.styles?.[j];
  const style=st?.layout||{...(onlyLocal&&sideVisible(u,leaf)?leaf.s:s),...st};
  const env=st?.env||{page:baseSize(leaf),side:j,folio:typeof pubNumber==='function'?pubNumber(leaf):leaf.part.i+1,spread:parts.length===2};
  const id=partKey(leaf.part),offset=j?gutter(u):0,scale=parts.length===1?1:j?1-offset:gutter(u);
  const place=q=>{const pos=livePlace(q,offset,0,scale,1);if(scale<1)pos.clip=liveSideClip(pos,offset,offset+scale)?.clip||[0,0,0,0];return pos};
  const options=base.options,roles=base.flow?null:liveOriginalRoles(raw);
  const fault=options?.id===12&&!!style.variant;
  if(onlyLocal&&sideVisible(u,leaf)&&leaf.s.paper!=='white'&&leaf.s.paper!=='vellum')background.push(place({type:'rect',background:true,color:livePaper(leaf.s),x:0,y:0,w:1,h:1}));
  if(onlyLocal&&localSide(leaf)&&!fault&&!faultDepth(style))ornaments(options?.id===12?base:raw,{...style,folio:typeof pubNumber==='function'?pubNumber(leaf):leaf.part.i+1,isSpread:false,split:.5},leaf,id,offset,scale);
  if(!sourceOnly&&onlyLocal&&sideVisible(u,leaf)&&faultDepth(style)){
   const local=leafBuffer(buf,u,j);
   for(const q of liveStock(leaf,local,sourceEdition(leaf,local))){
    const placed=place({...q,side:j});
    individual.push(placed)
   }
   return
  }
  if(!sourceOnly&&options?.id>=60){
   const graphic=options.folioArt||folioSupplement(options.id,base,style,env);
   for(const [k,item] of graphic.entries()){
    if(item.type==='text'&&(style.noDup||style.hideAccents))continue;
    const element=place({...item,side:j});
    if(item.type==='text'){
     element.role='accent';element.uid=id+'#folio'+options.id+'.'+k;
     art.push(element)
    }else background.push(element)
   }
  }
  if(raw.artwork&&!base.flow)background.push(place({type:'image',background:true,separateArt:true,bitmap:raw.artwork,x:0,y:0,w:1,h:1}));

  if(fault&&!sourceOnly){
   const ornaments=faultType(style,env,options,base.lines);
   for(const item of ornaments){
    if(style.noDup&&item.type==='text')continue;
    if(item.type==='text'){item.role='accent';item.uid=id+'#'+item.liveName;item.side=j}
    art.push(place(item))
   }
  }else if(options?.id||sourceOnly){
   for(const band of base.bands||[]){
    const bandRows=[];
    base.lines.forEach((q,i)=>{
     if(q.y+q.h*.5<band.y-.0001||q.y+q.h*.5>band.y+band.h+.0001||q.x>=band.x+band.w||q.x+q.w<=band.x)return;
     const meta=roles?.get(i);
     bandRows.push(id+'@text.'+(q.blockId??meta?.blockId??i)+'.'+(q.rowNo??meta?.rowNo??0))
    });
    const color=s.paper==='white'?band.paper:livePaper(s);
    body.push(place({type:'rect',paperBand:true,bandRows,x:band.x-.003,y:band.y-.0015,w:band.w+.006,h:band.h+.003,color}))
   }
  }
  let field=null;
  if(!base.flow&&style.flow==='warp'&&keepSource(style))field=pageField(style,.5,false);
  function warp(q){
   if(!field)return q;
   const [x,y]=field.point(q.x,q.y,0),[r,ry]=field.point(q.x+q.w,q.y,0),[l,bt]=field.point(q.x,q.y+q.h,0);
   const a=Math.hypot((r-x)*env.page.w,(ry-y)*env.page.h)/(q.w*env.page.w||1);
   const h=Math.abs(bt-y)/Math.max(.0001,q.h);
   return {...q,x,y,w:q.w*a,h:q.h*h,angle:Math.atan2((ry-y)*env.page.h,(r-x)*env.page.w)*180/Math.PI,
    ...(q.type==='text'?{baseline:y+(q.baseline-q.y)*h,px:q.px*h,sx:q.sx*a/h}:{})}
  }
  for(const [i,p] of base.images.entries()){
   if(!p.bitmap)continue;
   photos.push(place(warp({...p,type:'image',uid:id+'@photo.'+(p.sourceIndex??p.from??i),side:j})))
  }
  const leading=(sideVisible(u,leaf)?leaf.s:s).lead,prior=new Map();
  const hasFooter=raw.lines.some(v=>v.y>.89&&/^(?:стр\.?\s*)?\d{1,5}$/iu.test(v.text?.trim()));
  for(const [i,p] of base.lines.entries()){
   const meta=roles?.get(i);
   const role=p.role||meta?.role||'body';
   const q=liveRun(p,style,env.page,role);
   const key=q.blockId??meta?.blockId??i,row=q.rowNo??meta?.rowNo??0;
   q.blockId=key;q.rowNo=row;q.uid=id+'@text.'+key+'.'+row;q.side=j;
   if(!q.text||!q.px)continue;
   // Source PDFs store a fixed baseline for every separate line. Apply
   // compact body leading here when the page has no flow compositor.
   if(!base.flow&&q.role==='body'&&!q.angle&&leading>0&&leading<100&&
     !leaf.textEdits?.some(e=>e.rows.includes(key)&&e.leading)){
    const last=prior.get(key),original=q.y;
    if(last&&row===last.row+1&&original>last.y&&original-last.y<q.px*3){
     const delta=last.baseline+last.px*leading/100-q.baseline;
     q.y+=delta;q.baseline+=delta
    }
    q.printLeading=leading;
    prior.set(key,{row,y:original,baseline:q.baseline,px:q.px})
   }
   const origin=raw.lines[key];
   if(origin&&origin.text?.trim()===q.text.trim()&&q.text.length<15)
    q.sourceFolio=origin.y>.89||(!hasFooter&&origin.y+origin.h<.115&&origin.h<.045);
   if(s.paper==='color'&&parseInt(s.tone.slice(1,3),16)*.3+parseInt(s.tone.slice(3,5),16)*.59+parseInt(s.tone.slice(5),16)*.11<96&&!style.inkBody&&!style.inkHead)q.color='#ffffff';
   body.push(place(warp(q)))
  }
 });
 const bands=body.filter(q=>q.type==='rect');
 const obstacles=[...bands,...photos];
 // Suppress any wholly obscured accents. Neither the text tool nor PDF
 // search should find decorative ink hidden inside an opaque reading box.
 const visible=classicCandidate?art.filter(q=>{
  if(q.type!=='text')return true;
  const a=liveCropBox(q,page.w/page.h);
  if(a.w<.00001||a.h<.00001)return false;
  return !obstacles.some(r=>r.x<=a.x&&r.y<=a.y&&r.x+r.w>=a.x+a.w&&r.y+r.h>=a.y+a.h)
 }):art;
 let list=[...background,...visible,...bands,...photos,...body.filter(q=>q.type!=='rect'),...individual];
 if(depth)list=faultFinal(u,buf,state,list,depth);
 if(u.halves&&!u.prev&&u.spread)u.halves.forEach((half,j)=>{
  if(!sideVisible(u,half))return;
  const bufSide=leafBuffer(buf,u,j);
  const local=liveScene({...half,s:{...half.s,keep:true}},bufSide);
  if(!local)return;
  const keep=list.map(q=>liveSideClip(q,j?0:.5,j?.5:1)).filter(Boolean);
  const indices=buf.input.lines.map((q,i)=>({q,i})).filter(({q})=>q.x<(j+1)/2&&q.x+q.w>j/2).map(({i})=>i);
  for(const item of local.items){
   const moved=livePlace(item,j/2,0,.5,1);
   if(moved.blockId!=null)moved.blockId=indices[moved.blockId]??moved.blockId;
   const clipped=liveSideClip(moved,j/2,(j+1)/2);
   if(clipped)keep.push(clipped)
  }
  list=keep
 });
 // Generated accents are a separate layer. Never deduplicate source
 // paragraphs by string, even if the author repeats them intentionally.
 return s.noDup?list.filter(q=>q.role!=='accent'):list
}
// Pasteboard objects keep the source and all manual corrections. Exclude
// them only from the two display lists, never from a cached layout or PDF
// source. The same rule then covers the editor, press, IDML and previews.
function nativeMount11(u){
 const out=[];
 for(const leaf of [u,...(u.prev||[])]){
  const list=leaf.work11?.mount;
  if(Array.isArray(list))for(const entry of list)if(typeof entry?.uid==='string'&&entry.uid)out.push(entry);
 }
 return out
}
function onPaper11(u,scene){
 if(!scene||(!u.work11?.mount?.length&&!u.prev?.some(p=>p.work11?.mount?.length)))return scene;
 const parked=nativeMount11(u);
 if(!parked.length)return scene;
 const single=new Set(),blocks=new Set();
 for(const item of parked)if(item.group)blocks.add(pinKey(item.uid));else single.add(item.uid);
 const keep=q=>!q.uid||!single.has(q.uid)&&(!blocks.size||!blocks.has(pinKey(q.uid)));
 return {...scene,items:scene.items.filter(keep),stock:scene.stock.filter(keep)}
}
// Finish reading, local edits and shared artwork before cutting at the
// spine. Otherwise a new preset can move the facing page's text or change
// its automatically fitted point size. Both sides stay editable vectors.
function pagePresetStock13(u,buf,j){
 let leaf=stackUnit(spreadParts(u)[j]);
 const input=leafBuffer(buf,u,j);
 if(!u.prev&&(u.textEdits?.length||u.comps?.length||u.titles)){
  const halves=[{},{}];
  splitTextRows({...u,itemPower:null,typePoints:null,typeLeads17:null},halves,buf.input.lines);
  leaf={...leaf,...halves[j]}
 }
 const cut=gutter(u),x=j?cut:0,w=j?1-cut:cut;
 const rows=composedStock(leaf,input,sourceEdition(leaf,input),baseSize(leaf));
 const indices=u.prev?null:buf.input.lines.map((q,i)=>({q,i})).filter(({q})=>q.x<x+w&&q.x+q.w>x).map(({i})=>i);
 const list=[];
 for(const row of rows){
  const placed=livePlace(row,x,0,w,1);
  if(indices&&placed.blockId!=null)placed.blockId=indices[placed.blockId]??placed.blockId;
  placed.side=u.prev?j:0;
  const item=liveSideClip(placed,x,x+w);
  if(item)list.push(item)
 }
 return list
}
function pagePresetScene13(u,buf,clear,parts){
 const key=u.prev?'prev':'halves',page=baseSize(u);
 const scenes=parts.map((_,j)=>{
  const other=parts[1-j];
  const backing=other.local&&other.pagePreset13?{...other,local:false,s:other.pagePreset13}:other;
  const unit={...u,[key]:j?[backing,parts[1]]:[parts[0],backing]};
  if(parts[j].local&&parts[j].pagePreset13){
   unit.renderSide13=j;
   // The old double-page variation still drives the untouched sheet.
   // On this leaf it would replace a newly chosen preset or mixture.
   delete unit.alt
  }
  // Keep the source and stock caches separate, including when scrubbing a
  // mixture on one side. Do not cache the edited objects or the final scene.
  const slots=buf.presetBuffers13??=[];
  let input=slots[j];
  if(!input||input.input!==buf.input||input.under!==buf.under||input.printReady!==buf.printReady){
   input=slots[j]={input:buf.input,under:buf.under,sides:buf.sides??={},cache:new Map(),printReady:buf.printReady}
  }
  return finishLiveScene13(unit,input,clear)
 });
 if(!scenes.every(Boolean))return finishLiveScene13(u,buf,clear);
 const first=scenes[0],cut=first.spine13||first.fold||gutter(u);
 function half(list,j,fold,aspect){
  const out=[];
  for(const item of list){
   const q=liveSideClip(item,j?fold:0,j?1:fold);
   if(!q)continue;
   if(q.uid&&['text','image'].includes(q.type)){
    const b=liveBox(q,aspect);
    if(j?b.x+b.w<=fold:b.x>=fold)continue
   }
   out.push(q)
  }
  return out
 }
 const items=scenes.flatMap((s,j)=>half(s.items,j,cut,s.w/s.h));
 const stock=scenes.flatMap((s,j)=>half(s.stock,j,gutter(u),page.w/page.h));
 const readReport=scenes.flatMap((s,j)=>s.readReport?.filter(r=>(r.side??0)===j)||[]);
 const pointReport13=scenes.map((s,j)=>(s.pointReport13||nativePoints13(u,s))[j]);
 return {...first,items,stock,readReport,pointReport13,readFrames16:scenes.map((s,j)=>s.readFrames16?.[j])}
}
function liveScene(u,buf,clear=false){
 let scene=composeBeforeMoves15(u,buf,clear);
 const layout=hasFilters21(u,'form');
 if(scene&&layout)scene=photoScene19(u,buf,scene);
 if(scene&&hasFilters21(u,'axis'))scene=axisScene21(u,scene);
 scene=orderedScene16(u,movedScene15(u,scene));
 if(scene&&u.photoFocus&&!layout)scene=photoScene19(u,buf,scene);
 return finishFilters21(u,edgeScene20(u,scene))
}
function composeBeforeMoves15(u,buf,clear){
 const parts=spreadParts(u);
 if(buf&&parts?.some(c=>c.local&&c.pagePreset13)){
  // A wide, untouched scan uses the canvas overlay on both selections.
  // Keep the same renderer when the second local preset is added.
  if(!u.prev&&!u.s.keep&&!eff(u.s)&&!hasPersonalDesign(u)&&!hasLineTools(u)&&!hasSourceEdits(u)&&!u.objects?.length)
   return finishLiveScene13(u,buf,clear);
  return pagePresetScene13(u,buf,clear,parts)
 }
 return finishLiveScene13(u,buf,clear)
}
function finishLiveScene13(u,buf,clear){
 let scene=baseLiveScene(typeof evolutionDrive==='function'?evolutionDrive(u):u,buf,clear);
 if(typeof evolutionScene==='function')scene=evolutionScene(u,buf,scene,clear);
 if(typeof treeScene==='function')scene=treeScene(u,buf,scene,clear);
 if(typeof proScene==='function')scene=proScene(u,buf,scene);
 if(typeof lockScene==='function'&&(u.pins?.length||u.prev?.some(c=>c.pins?.length)))scene=lockScene(u,buf,scene);
 if(typeof timelineScene==='function'&&(u.timeline||u.prev?.some(c=>c.timeline)))scene=timelineScene(u,buf,scene);
 if(typeof smartScene==='function')scene=smartScene(u,buf,scene);
 if(typeof proFinish==='function')scene=proFinish(u,buf,scene);
 if(typeof publicationScene==='function')scene=publicationScene(u,buf,scene,clear);
 if(typeof applyArt11==='function')scene=applyArt11(u,scene);
 scene=onPaper11(u,pageBackgrounds(u,scene));
 scene=looseTextScene12(u,titleScene17(u,readingScene(u,buf,scene)));
 return typeBandScene12(u,removeTextBands(u,uniformScene(u,scene)))
}
function baseLiveScene(u,buf,clear=false){
 u=stackUnit(u);
 if(typeof treePrepare==='function')u=treePrepare(u);
 const s=u.s;
 if(!buf||buf.printReady)return null;
 const active=hasFilters21(u)||u.photoFocus||u.renderSide13!=null||hasLayerMoves16(u)||hasMoves15(u)||hasTypePoints13(u)||hasLineTools(u)||layeredRead(s.read)||s.readSides?.some(a=>layeredRead(a?.read))||hasTitles17(u)||(uniformOn(u)||hasLeading17(u))&&!readingOn(s)||pubPartsActive(u)||u.itemPower||u.prev?.some(c=>c.itemPower)||(u.work11?.mount?.length||u.prev?.some(p=>p.work11?.mount?.length))&&nativeMount11(u).length||u.smart||u.alt||u.proType||(u.prev||u.halves)?.some(c=>c.smart||c.alt||c.proType)||graphicMask(s)||s.hideAccents||hasSourceEdits(u)||s.keep||s.noDup||s.variant||s.power&&(reflowId(s)===12||s.flow!=='warp'&&!readingOn(s)&&reflowId(s))||usesFrames(s)||u.prev?.some(c=>c.s.keep||c.s.noDup||c.s.variant||usesFrames(c.s));
 const emptySource=created18(u);
 if(!emptySource&&(!active||!buf.input?.lines?.length&&!buf.input?.images?.some(p=>p.bitmap)&&!((u.photoFocus||hasFilters21(u,'form'))&&u.objects?.length)))return null;
 if(!u.photoFocus&&!hasFilters21(u,'form')&&(u.story?.some(t=>typeof t==='string')||u.prev?.some(l=>l.story?.some(t=>typeof t==='string'))))return null;
 const page=baseSize(u),size=dimensions(u);
 const b=!emptySource&&u.renderSide13==null?sourceEdition(u,buf):buf;
 const key=JSON.stringify([u.renderSide13,u.titles,u.comps,u.textEdits,s,typeof publication!=='undefined'?[publication.widows,pubNumber(u)]:null,...(u.prev||u.halves||[]).map(c=>[c.s,c.local,c.titles,c.textEdits,c.comps])]);
 if(!b.printScene||b.printScene.key!==key)b.printScene={key,stock:emptySource?[]:u.renderSide13==null?composedStock(u,buf,b,page):pagePresetStock13(u,buf,u.renderSide13)};
 const stock=personalStock(u,b.printScene.stock,page);
 let local=stock;
 if(u.prev?.some(c=>c.objects?.length)){
  u.prev.forEach((leaf,j)=>{
   if(!leaf.objects?.length)return;
   const x=j?gutter(u):0,w=j?1-x:gutter(u);
   const edits=leaf.objects.filter(o=>!o.freeLine).map(o=>({...o,x:x+o.x*w,w:o.w*w,source:o.source?{...o.source,x:x+o.source.x*w,w:o.source.w*w}:null}));
   local=liveApplyEdits(local,edits,page,u)
  })
 }
 const items=liveApplyEdits(local,u.objects?.filter(o=>!o.freeLine),page,u);
 const [left,top,W,H]=containBox(page.w,page.h,size.w,size.h,s.fit==='cover'?'contain':s.fit);
 const surface=[];
 if(!(clear&&s.paper==='vellum'))surface.push({type:'rect',background:true,x:0,y:0,w:1,h:1,color:livePaper(s)});
 if(s.paper==='vellum'&&buf.under&&!clear)surface.push({type:'image',x:0,y:0,w:1,h:1,bitmap:buf.under.canvas,background:true,opacity:s.show/100});
 const fitted=items.map(q=>{
  const v=livePlace(q,left/size.w,top/size.h,W/size.w,H/size.h);
  if(v.type==='text'){
   const chosen=v.role==='head'||v.role==='accent'?s.inkHead:s.inkBody;
   if(v.manual&&chosen&&!v.customInk)v.color=chosen;
   else if(s.ink&&!s.inkBody&&!s.inkHead&&!s.inkArt)v.color=s.ink
  }else if((v.type==='line'||v.type==='ellipse')&&s.inkArt)v.color=s.inkArt;
  return v
 });
 const fold=u.prev?(left+W*gutter(u))/size.w:0;
 const seam=fold||(u.spread?(left+W*.5)/size.w:0);
 return {...size,items:inkScene(surface.concat(fitted),u,seam,size.w/size.h),stock,fold,spine13:seam}
}
function liveTargets(u,buf,scene=liveScene(u,buf)){
 if(!scene)return null;
 const a=baseSize(u);
 return scene.stock.filter(o=>o.uid&&['image','text'].includes(o.type)).map(o=>liveTarget(o,a.w/a.h))
}

// The same display list drives the editor, filmstrip, print preview and PDF.
function liveInk(g,q,W,H){
 const face=faceFor(q.font||'Onest',q.weight||400);
 g.translate(q.x*W,q.baseline*H);
 if(q.angle)g.rotate(q.angle*Math.PI/180);
 g.textAlign='left';g.textBaseline='alphabetic';g.font=fontCSS(face,100);
 if('letterSpacing'in g)g.letterSpacing=(q.tracking||0)+'px';
 const gaps=q.gaps,sy=q.px*H/100;
 const extra=gaps?Object.values(gaps).reduce((t,n)=>t+n*.1,0):0;
 const sx=q.justify?sy*(q.sx||1):q.w*W/Math.max(.001,g.measureText(q.text).width+extra);
 g.scale(sx,sy);
 if(q.stroke)g.lineWidth=q.stroke*H/Math.max(.001,(sx+sy)*.5);
 if(q.outline){g.lineWidth=15;g.strokeStyle=q.outline;g.lineJoin='round'}
 const write=(text,x)=>{
  if(q.outline)g.strokeText(text,x,0);
  if(q.stroke)g.strokeText(text,x,0);else g.fillText(text,x,0)
 };
 if(gaps&&Object.keys(gaps).length){
  const letters=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter('ru',{granularity:'grapheme'}).segment(q.text),s=>s.segment):Array.from(q.text);
  let n=0;
  letters.forEach((c,i)=>{n+=(gaps[i]||0)*.1;write(c,g.measureText(letters.slice(0,i).join('')).width+n)})
 }else if(q.justify&&q.text.includes(' ')){
  const words=q.text.split(' '),ws=words.map(q=>g.measureText(q).width);
  const pad=(q.w*W/sx-ws.reduce((a,b)=>a+b,0))/(words.length-1);
  let n=0;words.forEach((word,i)=>{write(word,n);n+=ws[i]+pad})
 }else write(q.text,0)
}
function renderLiveScene(scene,edge,out,dom=false){
 const scale=edge/Math.max(scene.w,scene.h),W=Math.max(1,Math.round(scene.w*scale)),H=Math.max(1,Math.round(scene.h*scale));
 const d=out||canvas(W,H);
 if(d.width!==W)d.width=W;if(d.height!==H)d.height=H;
 const g=d.getContext('2d');
 g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.clearRect(0,0,W,H);
 // Raster proofs clip shared display type at the spine, using the same
 // bounds before and after one leaf is given a local override.
 const spine=scene.fold||scene.spine13;
 const paint=dom?scene.items:photoPaint19(scene.items);
 const queue=spine&&!dom?paint.flatMap(q=>{
  // Clip paths identically before and after a local edit. Pen strokes
  // crossing the gutter must retain the same antialiasing on the far side.
  if(q.side!=null||q.role!=='accent'&&q.type!=='line')return [q];
  if(q.clip&&(q.clip[0]>=spine||q.clip[0]+q.clip[2]<=spine))return [q];
  return [liveSideClip(q,0,spine),liveSideClip(q,spine,1)].filter(Boolean)
 }):paint;
 for(const q of queue){
  if(dom&&!q.background)continue;
  if(!q||q.opacity===0)continue;
  g.save();
  if(q.clip){const [x,y,w,h]=q.clip;g.beginPath();g.rect(x*W,y*H,w*W,h*H);g.clip()}
  g.globalAlpha=q.opacity??1;
  g.fillStyle=g.strokeStyle=q.color||'#171718';
  if(q.type==='text')liveInk(g,q,W,H);
  if(q.type==='rect'){
   if(q.angle){
    g.translate((q.x+q.w/2)*W,(q.y+q.h/2)*H);g.rotate(q.angle*Math.PI/180);
    g.fillRect(-q.w*W/2,-q.h*H/2,q.w*W,q.h*H)
   }else g.fillRect(q.x*W,q.y*H,q.w*W,q.h*H)
  }
  if(q.type==='line'&&q.points.length){
   g.lineWidth=Math.max(.1,q.stroke*H);g.lineCap='round';g.lineJoin='round';g.beginPath();
   q.points.forEach(([x,y],i)=>i?g.lineTo(x*W,y*H):g.moveTo(x*W,y*H));g.stroke()
  }
  if(q.type==='ellipse'){
   g.beginPath();g.ellipse((q.x+q.w/2)*W,(q.y+q.h/2)*H,q.w*W/2,q.h*H/2,0,0,Math.PI*2);g.fill()
  }
  if(q.type==='image'&&q.bitmap){
   if(q.angle){
    g.translate((q.x+q.w/2)*W,(q.y+q.h/2)*H);g.rotate(q.angle*Math.PI/180);
    g.drawImage(q.bitmap,-q.w*W/2,-q.h*H/2,q.w*W,q.h*H)
   }else g.drawImage(q.bitmap,q.x*W,q.y*H,q.w*W,q.h*H)
  }
  g.restore()
 }
 return d
}
