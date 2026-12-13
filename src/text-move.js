// Translate finished type in physical millimetres. The line breaker and the
// artwork generator must never see these offsets as column edits.
function hasMoves15(u){return !!(u.textMoves15||u.prev?.some(c=>c.textMoves15))}
function moveSurface15(u){
 const page=baseSize(u),size=dimensions(u);
 const [,,w,h]=containBox(page.w,page.h,size.w,size.h,u.s.fit==='cover'?'contain':u.s.fit);
 return {w,h,mmX:w*25.4/72,mmY:h*25.4/72}
}
function readMoves15(u,x){
 for(const [key,v] of Object.entries(x.textMoves15||{}).slice(0,10000)){
  if(key.length>340||!(/^(?:left|right|both)(?:Copy|Read)?$/.test(key)||/^.+@text\.\d+\.$/.test(key)))continue;
  if(!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite))continue;
  putMove15(u,key,v)
 }
}
function putMove15(owner,key,[x,y]){
 if(!key||![x,y].every(Number.isFinite))return;
 if(Math.max(Math.abs(x),Math.abs(y))<1e-7){
  if(!owner.textMoves15)return;
  delete owner.textMoves15[key];
  if(!Object.keys(owner.textMoves15).length)delete owner.textMoves15
 }else (owner.textMoves15??={})[key]=[clamp(x,-10000,10000),clamp(y,-10000,10000)]
}
function moveSlot15(u,o){
 if(o.para11)return {owner:powerOwner(u,o.liveId),key:pinKey(o.liveId)};
 const j=+(o.scope15==='right'),leaf=o.scope15!=='both'&&u.prev?.[j];
 return {owner:leaf||u,key:(leaf?'left':o.scope15)+(o.copy15==='read'?'Read':o.copy15?'Copy':'')}
}
function moveValue15(u,o){
 const {owner,key}=moveSlot15(u,o);
 return owner.textMoves15?.[key]||[0,0]
}
function moveSide15(u,q,fold,aspect){
 if(!u.spread)return 0;
 if(q.home15!=null)return q.home15;
 if(q.clip){
  if(q.clip[0]>=fold-.000001)return 1;
  if(q.clip[0]+q.clip[2]<=fold+.000001)return 0
 }
 const box=liveBox(q,aspect);
 return +(box.x+box.w*.5>=fold)
}
function moveCopy15(q){
 const role=q.sourceRole||q.role;
 return role==='body'||role==='note'||role==='text'||role==='manual'
}
function movable15(u,q){
 return q.type==='text'&&q.text?.trim()&&!q.locked&&!q.pinned&&!q.bookFurniture&&!q.timelineAnchor&&
  q.role!=='folio'&&q.sourceRole!=='folio'&&!q.sourceFolio&&!q.generated&&!(q.uid&&isPinnedUid(u,q.uid))
}
function groupMatches15(o,j,q){
 return (o.scope15==='both'||(o.scope15==='right'?1:0)===j)&&(o.copy15==='read'?!!q.readForm:!o.copy15||moveCopy15(q))
}
function groupDelta15(u,j,q){
 const leaf=u.prev?.[j]||u,side=leaf===u&&j?'right':'left';
 const a=u.textMoves15||{},b=leaf.textMoves15||{},copy=moveCopy15(q);
 const values=[a.both,b[side],copy&&a.bothCopy,copy&&b[side+'Copy'],q.readForm&&a.bothRead,q.readForm&&b[side+'Read']];
 return [0,1].map(i=>values.reduce((n,d)=>n+(d?.[i]||0),0))
}
function translated15(q,d){
 const [x,y]=d;
 if(!x&&!y)return q;
 const v={...q,x:q.x+x,y:q.y+y};
 if(q.type==='text'){
  v.baseline+=y;
  if(q.frameX!=null)v.frameX+=x;
  if(q.colX!=null)v.colX+=x;
  v.shifted15=true
 }
 return v
}
// A shared backing stays intact for a group move. If one paragraph leaves a
// shared ribbon, give it just its own portion and keep the others in place.
function movedBand15(q,byId,aspect){
 function move(v,row){
  const result=translated15(v,row.d);
  return row.open&&result.clip?{...result,clip:[0,0,1,1]}:result
 }
 if(q.bandFor)return move(q,byId.get(q.bandFor)||{d:[0,0]});
 if(!q.bandRows?.length||!(q.paperBand||q.readPaper))return q;
 const parts=q.bandRows.map(k=>byId.get(k)).filter(Boolean);
 if(!parts.length)return q;
 const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
 if(parts.every(r=>same(r.d,parts[0].d)))return move(q,parts[0]);
 const boxes=parts.map(({q:r,d})=>({box:liveBox(r,aspect),d,id:r.uid})).sort((a,b)=>a.box.y-b.box.y);
 const bands=[];
 for(const {box,d,id} of boxes){
  const last=bands.at(-1);
  if(last&&same(last.d,d)){
   last.end=Math.max(last.end,box.y+box.h);last.ids.push(id)
  }else bands.push({start:box.y,end:box.y+box.h,ids:[id],d})
 }
 let y=q.y;
 return bands.flatMap((b,i)=>{
  const end=i===bands.length-1?q.y+q.h:clamp((b.end+bands[i+1].start)/2,y,q.y+q.h);
  const piece={...q,y,h:end-y,bandRows:b.ids};y=end;
  return piece.h>0?[move(piece,byId.get(b.ids[0]))]:[]
 })
}
function movedScene15(u,scene){
 if(!scene||!hasMoves15(u))return scene;
 const source=moveSurface15(u);
 function place(list,W,H,fold){
  if(!list)return list;
  const aspect=W/H,byId=new Map(),sides=new Map();
  const unique=new Set(),duplicates=new Set();
  for(const q of list)if(q.type==='text'&&q.uid){
   if(unique.has(q.uid))duplicates.add(q.uid);
   unique.add(q.uid)
  }
  const rows=list.map(q=>{
   if(q.type!=='text')return q;
   const key=pinKey(q.uid);
   let d=[0,0],r=q,open=false;
   if(!q.manual&&!q.detached&&movable15(u,q)){
    const j=moveSide15(u,q,fold,aspect);
    const block=key.includes('@text.')?key:null;
    if(block&&!sides.has(block))sides.set(block,j);
    const side=sides.get(block)??j;
    const page=groupDelta15(u,side,q);
    const para=block&&powerOwner(u,q.uid).textMoves15?.[block];
    d=[pts(page[0]+(para?.[0]||0))/W,pts(page[1]+(para?.[1]||0))/H];
    if(d[0]||d[1]){
     r=translated15(q,d);r.home15=side;
     // A paragraph is a free object. Do not cut it at its old column
     // boundary when it is dragged across the spine.
     if(para&&q.clip&&!duplicates.has(q.uid)){open=true;r.clip=[0,0,1,1]}
    }
   }
   if(q.uid)byId.set(q.uid,{q,d,open});
   return r
  });
  return rows.flatMap(q=>q.type==='rect'?movedBand15(q,byId,aspect):q)
 }
 return {...scene,items:place(scene.items,scene.w,scene.h,scene.spine13||scene.fold||gutter(u)),
  stock:place(scene.stock,source.w,source.h,gutter(u))}
}
