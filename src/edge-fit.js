// An opt-in correction on the physical page. Keep author coordinates, seeds,
// styles and line breaks intact. Only the final display list is repositioned.
function edgeFit20(u,j){
 const leaf=u.prev?.[j]||u;
 return !!leaf.edgeFit20?.[leaf===u?j:0]
}
function hasEdgeFit20(u){
 return edgeFit20(u,0)||u.spread&&edgeFit20(u,1)
}
function setEdgeFit20(u,j,on){
 const leaf=u.prev?.[j]||u,flags=leaf.edgeFit20?.slice()||[false,false];
 flags[leaf===u?j:0]=!!on;
 if(flags.some(Boolean))leaf.edgeFit20=flags;
 else delete leaf.edgeFit20
}

// Include the printed ascenders, descenders and stroke. liveCropBox would
// only measure what is still visible and miss a line lost beyond the trim.
function edgeBox20(q,aspect){
 const b=liveBox(q,aspect),em=q.px;
 const stroke=(q.outline?.075*em:0)+(q.stroke||0)*.5;
 const slant=(q.angle||0)*Math.PI/180;
 const dx=((Math.abs(Math.sin(slant))*.09+Math.abs(Math.cos(slant))*.018)*em+stroke)/aspect;
 const dy=(Math.abs(Math.cos(slant))*.09+Math.abs(Math.sin(slant))*.018)*em+stroke;
 const top=q.angle?b.y:Math.min(b.y,q.baseline-.82*em);
 const bottom=q.angle?b.y+b.h:Math.max(b.y+b.h,q.baseline+.22*em);
 return {x:b.x-dx,y:top-dy,w:b.w+2*dx,h:bottom-top+2*dy}
}
function edgeSide20(u,q,fold,aspect){
 if(!u.spread)return 0;
 if(q.home15!=null)return q.home15;
 if(q.clip){
  if(q.clip[0]>=fold-1e-7)return 1;
  if(q.clip[0]+q.clip[2]<=fold+1e-7)return 0
 }
 if(q.edgeSide20!=null)return q.edgeSide20;
 if(q.side!=null&&(u.prev||q.photoRow19||q.readForm))return q.side;
 return pointLeaf13(u,q,fold,aspect)
}
// The smallest translation that fits an interval. Preserve its size and
// optical position unless it is physically larger than the printable face.
function edgeAxis20(start,span,lo,hi,pad){
 if(start>=lo-1e-8&&start+span<=hi+1e-8)return {scale:1,offset:0};
 const space=hi-lo;
 const scale=span>space?(space-2*Math.min(pad,space*.01))/span:1;
 const inset=Math.max(0,Math.min(pad,(space-span*scale)/2));
 const to=clamp(start,lo+inset,hi-span*scale-inset);
 return {scale,offset:to-start*scale}
}
function edgeGeometry20(b,area,W,H,rotated=false){
 const x=edgeAxis20(b.x,b.w,area.x,area.x+area.w,.8/W);
 const y=edgeAxis20(b.y,b.h,area.y,area.y+area.h,.8/H);
 if(!x.offset&&!y.offset&&x.scale===1&&y.scale===1)return;
 // An angled run rotates around the baseline. Uniform scaling keeps that
 // rotation valid for the PDF text matrix and the SVG view.
 if(rotated&&(x.scale<1||y.scale<1)){
  const scale=Math.min(x.scale,y.scale);
  for(const [a,pos,span] of [[x,b.x,b.w],[y,b.y,b.h]]){
   a.offset+=(a.scale-scale)*(pos+span/2);a.scale=scale
  }
 }
 return {sx:x.scale,sy:y.scale,x:x.offset,y:y.offset}
}
function edgeApply20(q,t){
 const {sx,sy,x,y}=t;
 const v={...q,x:x+q.x*sx,y:y+q.y*sy,w:q.w*sx,h:q.h*sy};
 if(q.type==='text'){
  v.baseline=y+q.baseline*sy;v.px=q.px*sy;v.shifted15=true;
  if(sx!==sy)v.sx=(q.sx||1)*sx/sy;
  if(q.stroke)v.stroke=q.stroke*sy;
  for(const k of ['frameX','colX'])if(q[k]!=null)v[k]=x+q[k]*sx;
  for(const k of ['frameW','colW'])if(q[k]!=null)v[k]=q[k]*sx
 }
 if(t.clip)v.clip=t.clip;
 return v
}
function edgeReport20(){
 return [0,1].map(()=>({count:0,narrow:0,scaled:0,locked:0}))
}
function edgeScene20(u,scene){
 if(!scene||!hasEdgeFit20(u))return scene;
 const {w:W,h:H}=scene,aspect=W/H;
 const fold=u.spread?(scene.spine13||scene.fold||gutter(u)):1;
 const groups=new Map(),edits=new Map(),byId=new Map(),home=new Map();
 const report=edgeReport20();
 for(const q of scene.items){
  if(q.type!=='text'||!q.text?.trim()||!q.px||q.opacity===0||q.background||q.display21)continue;
  const accent=q.role==='accent'&&!q.manual;
  const block=q.join17||q.manualLead17||(!q.detached&&!q.manual&&pinKey(q.uid))||q.uid;
  const group=block&&[block,q.frameNo??''].join('/');
  let j=edgeSide20(u,q,fold,aspect);
  // A wide, single-file PDF often labels every line as side zero. Use the
  // first line of each frame to anchor such a paragraph, even after sizing.
  if(group&&!u.prev&&!accent&&!q.clip&&q.home15==null&&!q.photoRow19&&!q.readForm){
   if(!home.has(group))home.set(group,j);
   j=home.get(group)
  }
  if(!edgeFit20(u,j))continue;
  const face={x:j?fold:0,y:0,w:j?1-fold:fold,h:1};
  const b=edgeBox20(q,aspect);
  const clipped=b.x<face.x-1e-8||b.x+b.w>face.x+face.w+1e-8||b.y<-1e-8||b.y+b.h>1.00000001;
  if(q.locked||q.pinned||q.timelineAnchor||q.uid&&isPinnedUid(u,q.uid)){
   if(clipped)report[j].locked++;
   continue
  }
  let area=face;
  if(accent&&q.clip){
   // A narrow internal stencil is part of the preset. Only correct the
   // ink that actually meets a trim edge, inside its original window.
   const [x,y,w,h]=q.clip;
   if(!clipped||x>face.x+1e-6&&x+w<face.x+face.w-1e-6&&y>1e-6&&y+h<1-1e-6)continue;
   const l=Math.max(x,face.x),r=Math.min(x+w,face.x+face.w);
   const t=Math.max(y,0),d=Math.min(y+h,1);
   if(r<=l||d<=t)continue;
   area={x:l,y:t,w:r-l,h:d-t}
  }
  const key=group?JSON.stringify([group,j,accent?q.clip:null]):q;
  if(!groups.has(key))groups.set(key,{j,area,face,rows:[],accent});
  groups.get(key).rows.push({q,b})
 }
 for(const {j,area,face,rows,accent} of groups.values()){
  const bounds=blockEnvelope(rows.map(r=>r.b)),rotated=rows.some(r=>r.q.angle);
  const change=edgeGeometry20(bounds,area,W,H,rotated);
  if(!change)continue;
  for(const {q,b} of rows){
   let t=change;
   // Large indents can make the union too wide while the individual
   // lines fit. In that case shift just the offending lines horizontally.
   if(!rotated&&change.sx<1&&rows.length>1&&!rows.some(r=>r.q.proPiece)){
    const ax=edgeAxis20(b.x,b.w,area.x,area.x+area.w,.8/W);
    t={...change,sx:ax.scale,x:ax.offset}
   }
   if(!t.x&&!t.y&&t.sx===1&&t.sy===1)continue;
   if(!accent&&q.clip)t={...t,clip:[face.x,face.y,face.w,face.h]};
   edits.set(q,t);
   if(q.uid)byId.set(q.uid,{q,t,j});
   report[j].count++;
   if(t.sx<.999999)report[j].narrow++;
   if(t.sy<.999999)report[j].scaled++
  }
 }
 const points=scene.pointReport13?.map((v,j)=>edgeFit20(u,j)?{...v,overflow:!!report[j].locked}:v);
 if(!edits.size)return {...scene,pointReport13:points,edgeReport20:report};
 // Plate and word backgrounds follow the same translation as their text.
 // Reuse the stock geometry for picking without changing the saved objects.
 const page=baseSize(u),[l,t,w,h]=containBox(page.w,page.h,W,H,u.s.fit==='cover'?'contain':u.s.fit);
 const toStock=q=>livePlace(q,-l/w,-t/h,W/w,H/h);
 const toPage=q=>livePlace(q,l/W,t/H,w/W,h/H);
 function correct(q,stock){
  if(q.type==='text'){
   const entry=stock?byId.get(q.uid):null;
   if(entry&&!entry.q.manual&&(!q.clip||edgeSide20(u,q,gutter(u),page.w/page.h)===entry.j))return toStock(edgeApply20(entry.q,entry.t));
   return !stock&&edits.has(q)?edgeApply20(q,edits.get(q)):q
  }
  if(q.type!=='rect'||q.locked||q.pinned||q.background)return q;
  const ids=q.bandFor?[q.bandFor]:q.bandRows;
  if(!ids?.length)return q;
  const changes=ids.map(id=>byId.get(id)?.t);
  const a=changes.find(Boolean);
  if(!a)return q;
  const src=stock?toPage(q):q;
  let v;
  if(changes.every(m=>m&&m.x===a.x&&m.y===a.y&&m.sx===a.sx&&m.sy===a.sy))v=edgeApply20(src,a);
  else{
   const pairs=new Map();
   for(const id of ids){
    const row=byId.get(id);
    if(row)pairs.set(id,[row.q,edgeApply20(row.q,row.t)])
   }
   v=sizePlate13(src,pairs,aspect)
  }
  return stock?toStock(v):v
 }
 const items=scene.items.map(q=>correct(q,false));
 // Manually placed lines may share an ID, or have no ID at all. The
 // projected layer list in the editor keeps the order of the saved list.
 const edgeTargets20=new Map();
 const moved=new Set([...edits.keys()].map(q=>q.edgeIndex20).filter(i=>Number.isInteger(i)&&i>=0));
 if(moved.size)for(const q of items){
  if(q.type!=='text'||!moved.has(q.edgeIndex20))continue;
  const b=liveBox(toStock(q),page.w/page.h),prior=edgeTargets20.get(q.edgeIndex20);
  edgeTargets20.set(q.edgeIndex20,prior?blockEnvelope([prior,b]):b)
 }
 return {...scene,items,stock:scene.stock?.map(q=>correct(q,true)),edgeTargets20,
  edgeReport20:report,pointReport13:points}
}

// Canvas fallback for manually added text on scans and pasted stories.
// The raster painter rotates around the centre of the text frame.
function edgeFree20(u,o,buf,index){
 if(o.kind!=='text'||o.hide||!hasEdgeFit20(u)||isPinnedUid(u,o.liveId||o.lockId))return o;
 const fold=gutter(u),home=o.source||o;
 const j=u.spread?(o.home15??(u.prev?o.liveSide:null)??+(home.x+home.w/2>=fold)):0;
 if(!edgeFit20(u,j))return o;
 const {w:W,h:H}=baseSize(u),r=(o.angle||0)*Math.PI/180;
 const c=Math.abs(Math.cos(r)),s=Math.abs(Math.sin(r));
 const w=o.w*c+o.h*s*H/W,h=o.h*c+o.w*s*W/H;
 const b={x:o.x+(o.w-w)/2,y:o.y+(o.h-h)/2,w,h};
 const area={x:j?fold:0,y:0,w:!u.spread?1:j?1-fold:fold,h:1};
 const t=edgeGeometry20(b,area,W,H,!!r);
 if(!t)return o;
 const v=edgeApply20(o,t);
 if(t.sy<1)v.size=o.size*t.sy;
 (buf.edgeTargets20??=new Map()).set(index,{x:v.x,y:v.y,w:v.w,h:v.h,angle:o.angle});
 const report=(buf.edgeReport20??=edgeReport20())[j];
 report.count++;
 if(t.sx<1)report.narrow++;
 if(t.sy<1)report.scaled++;
 return v
}

// The simple, pasted-story renderer passes its lines directly to canvas
// or the PDF font layer. Use the same point-space limits there as well.
function edgeStories20(u,layouts,W,H,report){
 for(const [j,l] of layouts.entries()){
  if(!l.plan||!edgeFit20(u,j))continue;
  const width=l.w*W,area={x:0,y:0,w:1,h:1};
  for(const f of l.plan.frames){
   const blocks=new Map();
   for(const r of f.rows){
    if(!blocks.has(r.q))blocks.set(r.q,[]);
    blocks.get(r.q).push(r)
   }
   for(const rows of blocks.values()){
    const b=blockEnvelope(rows.map(r=>({x:r.x/width,w:r.w/width,y:(r.y-r.size*.93)/H,h:1.26*r.size/H})));
    const t=edgeGeometry20(b,area,width,H);
    if(!t)continue;
    for(const r of rows){
     r.x=t.x*width+r.x*t.sx;r.y=t.y*H+r.y*t.sy;
     r.size*=t.sy;r.w*=t.sx;r.pointSized13=true
    }
    report[j].count+=rows.length;
    if(t.sx<1)report[j].narrow+=rows.length;
    if(t.sy<1)report[j].scaled+=rows.length
   }
  }
 }
}
