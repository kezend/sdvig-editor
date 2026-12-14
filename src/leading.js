// A leading edit is a distance between printed baselines. Storing it outside
// the source text keeps it out of column fitting, exposure and line breaking.
function hasLeading17(u){
 return !!(u.typeLeads17||u.pageLeads17||u.prev?.some(l=>l.typeLeads17||l.pageLeads17))
}
function pageLead17(u,j){
 const node=u.prev?.[j]||u;
 return node.pageLeads17?.[node===u?j:0]
}
function setPageLead17(u,j,value){
 const node=u.prev?.[j]||u,values=node.pageLeads17?.slice()||[null,null];
 values[node===u?j:0]=value;
 if(values.some(Boolean))node.pageLeads17=values;else delete node.pageLeads17
}
function applyPageLead17(u,side,pct){
 const v=Number.isFinite(pct)?{pct:clamp(pct,50,360),order:nextPointOrder13(u)}:null;
 for(const j of side==null&&u.spread?[0,1]:[side??0])setPageLead17(u,j,v)
}
function typeLead17(u,uid){
 const key=pinKey(uid);
 return powerOwner(u,key).typeLeads17?.[key]||u.typeLeads17?.[key]
}
function setTypeLead17(u,uid,pct){
 const key=pinKey(uid);
 if(!key)return;
 if(Number.isFinite(pct)){
  const node=powerOwner(u,key),order=nextPointOrder13(u);
  (node.typeLeads17??={})[key]={pct:clamp(pct,50,360),order}
 }else for(const node of [u,...u.prev||[]]){
  if(!node.typeLeads17)continue;
  delete node.typeLeads17[key];
  if(!Object.keys(node.typeLeads17).length)delete node.typeLeads17
 }
}
function readLeading17(u,x){
 const clean=v=>Number.isFinite(v?.pct)?{pct:clamp(v.pct,50,360),
  order:Number.isSafeInteger(v.order)&&v.order>0&&v.order<1e12?v.order:1}:null;
 for(const [key,v] of Object.entries(x.typeLeads17||{}).slice(0,10000)){
  if(key.length<=340&&/^(?:.+@text\.\d+\.|(?:group|manual)@\d+(?:-\d+)+)$/.test(key)&&clean(v))(u.typeLeads17??={})[key]=clean(v)
 }
 if(Array.isArray(x.pageLeads17))for(const j of u.spread?[0,1]:[0]){
  const value=clean(x.pageLeads17[j]);
  if(value)setPageLead17(u,j,value)
 }
}
function leadPercent17(u,q,j){
 const local=typeLead17(u,q.join17||q.uid),page=isBody14(q)&&pageLead17(u,j);
 if(q.join17||q.manualLead17){
  if(page&&(!local||page.order>local.order))return page.pct;
  return local?.pct??(q.manualLead17?q.printLeading:null)
 }
 const t=proRule11(u,q),style=t?.style;
 // A manually linked paragraph and the page control follow the same
 // last-applied convention as point size. Styling a word never sets leading.
 let rule=local&&(!page||local.order>=page.order)?local:page;
 if(t?.direct14&&style.leading&&(!rule||(t.leadOrder17??t.direct14)>rule.order))return style.leading;
 if(rule)return rule.pct;
 const leaf=powerOwner(u,q.uid);
 const edit=leaf.textEdits?.find(e=>e.rows[0]===q.blockId);
 if(edit?.leading)return edit.leading;
 if(style?.leading&&!style.grid&&!style.caption&&q.role!=='accent')return style.leading;
 return q.titleLine17!=null?q.printLeading:null
}
function leadingGroups17(list){
 const groups=new Map();
 for(const q of list){
  if(q.type!=='text'||q.detached&&!q.join17||q.generated||q.pinned||q.locked||q.timelineAnchor||q.bookFurniture||!q.px)continue;
  const id=q.join17||q.manualLead17||pinKey(q.uid);
  if(!id||!q.manualLead17&&!q.join17&&(q.manual||!id.includes('@text.')))continue;
  const key=q.join17||[id,q.side??'',q.frameNo??''].join('/');
  let rows=groups.get(key);
  if(!rows)groups.set(key,rows=new Map());
  const n=q.join17?q.order17:q.rowNo??rows.size;
  if(!rows.has(n))rows.set(n,[]);
  rows.get(n).push(q)
 }
 return [...groups.values()].map(g=>[...g].sort((a,b)=>a[0]-b[0]).map(([,runs])=>runs))
}
// Use the normal to a shared baseline for rotated columns. Preserve the
// along-line offset of each row, including the steps of a reading layout.
function baselineGap17(a,b,aspect){
 const theta=a.angle&&a.angle===b.angle?a.angle*Math.PI/180:0;
 const nx=-Math.sin(theta),ny=Math.cos(theta);
 return {nx,ny,gap:nx*(b.x-a.x)*aspect+ny*(b.baseline-a.baseline)}
}
function applyLeading17(u,list,fold,aspect){
 const replace=new Map();
 for(const rows of leadingGroups17(list)){
  const first=rows[0][0];
  if(!pointEligible13(u,first))continue;
  const j=pointLeaf13(u,first,fold,aspect);
  const pct=leadPercent17(u,first,j);
  if(first.join17&&rows.some(r=>!isBody14(r[0]))&&!typeLead17(u,first.join17))continue;
  if(!pct)continue;
  let last=null;
  for(const runs of rows){
   const q=runs.find(r=>!r.proPiece)||runs[0];
   let dx=0,dy=0;
   if(last&&(q.join17||!Number.isFinite(q.rowNo)||q.rowNo===last.rowNo+1)){
    const {gap,nx,ny}=baselineGap17(last,q,aspect);
    const count=q.titleLine17!=null&&last.titleLine17!=null?q.titleLine17-last.titleLine17:1;
    const delta=last.px*pct*count/100-gap;
    if(Math.abs(delta)>1e-12){dx=nx*delta/aspect;dy=ny*delta}
   }
   for(const r of runs){
    const after={...r,x:r.x+dx,y:r.y+dy,baseline:r.baseline+dy,printLeading:pct,spaced17:true};
    if(dx&&r.frameX!=null)after.frameX+=dx;
    if(dx&&r.colX!=null)after.colX+=dx;
    replace.set(r,after)
   }
   last=replace.get(q)
  }
 }
 return replace.size?list.map(q=>replace.get(q)||q):list
}
function displayedLeading17(scene,uid,fallback){
 if(!scene||!uid)return fallback;
 const groups=leadingGroups17(scene.items.filter(q=>q.join17?q.join17===uid:q.uid&&pinKey(q.uid)===pinKey(uid)));
 const rows=groups.find(g=>g.length>1&&g.some(r=>r[0].uid===uid))||groups.find(g=>g.length>1);
 if(!rows)return groups[0]?.[0][0].printLeading??fallback;
 const i=Math.max(0,Math.min(rows.length-2,rows.findIndex(r=>r[0].uid===uid)));
 const a=rows[i][0],b=rows[i+1][0],pct=baselineGap17(a,b,scene.w/scene.h).gap*100/a.px;
 return a.spaced17?a.printLeading:Number.isFinite(pct)&&pct>0?pct:a.printLeading??fallback
}
function storyLeading17(u,stories,layouts,height,report){
 for(const [j,l] of layouts.entries()){
  const pct=pageLead17(u,j)?.pct;
  if(!pct)continue;
  let prev;
  for(const f of l.plan?.frames||[]){
   if(f.rows[0]?.column==null)prev=null;
   for(const r of f.rows){
    const p=stories[j].paragraphs[r.q];
    if(!p||p.heading||p.note){prev=null;continue}
    if(prev&&r.q===prev.q&&r.column===prev.column){
     const y=prev.y+prev.size*pct/100;
     if(r.column!=null)f.y+=y-r.y;
     r.y=y
    }
    prev=r
   }
   const last=f.rows.at(-1),first=f.rows[0];
   if(!last)continue;
   f.used=last.y+last.size*.24-f.y;
   if(last.y+last.size*.24<=height)continue;
   // A single pasted paragraph can be longer than a full sheet, even
   // with the largest frame. Keep every word in its original column.
   if(stories[j].custom&&first.q===last.q&&f.rows.length>1&&l.level===1){
    const start=first.y-(.84+Math.max(0,pct/100-1)*.45)*first.size;
    const replacement=flowLayout([{text:f.rows.map(r=>r.text).join(' ')}],
     {...l.s,lead:pct,bodyPt:first.size,explicitPoint13:true,fitWidth17:true},
     {boxes:[[0,start/height,1,1-start/height]]},f.w,height);
    if(replacement){
     const fitted=replacement.frames[0];
     f.rows=fitted.rows.map(r=>({...r,x:f.x,q:first.q,pointSized13:true}));
     f.used=fitted.used+start-f.y;
     if(replacement.condensed)report[j].condensed=true;
     continue
    }
   }
   report[j].overflow=true
  }
 }
}
