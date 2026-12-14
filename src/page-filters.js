// A physical face owns its filters. A joined pair stores them on the two
// children so splitting, inserting and reordering never copies facing content.
const forms21={pause:'Пауза',bleed:'Фото в край',columns:'Перепад',glyph:'Буква',shift:'Сдвиг'};
function filter21(u,j){
 const leaf=u.prev?.[j]||u;
 return leaf.filters21?.[leaf===u?j:0]||{}
}
function setFilter21(u,j,raw){
 const leaf=u.prev?.[j]||u,slot=leaf===u?j:0,list=leaf.filters21?.slice()||[null,null];
 const clean={};
 if(raw){
  if(Object.hasOwn(forms21,raw.form)){
   clean.form=raw.form;
   const turn=Number.isInteger(raw.turn)&&raw.turn>0?raw.turn%(raw.form==='shift'?12:6):0;
   if(turn)clean.turn=turn;
   if(raw.form==='glyph'&&typeof raw.letter==='string'){
    const c=raw.letter.trim().match(/[\p{L}\p{N}]/u)?.[0];
    if(c)clean.letter=c
   }
   if(raw.form==='shift'&&Number.isFinite(raw.mm))clean.mm=clamp(Math.round(raw.mm),-3,3)
  }
  for(const field of ['axis','running','folio','violet'])if(raw[field]===true)clean[field]=true;
  if(clean.running&&typeof raw.label==='string'&&raw.label.trim())clean.label=raw.label.trim().slice(0,100)
 }
 list[slot]=Object.keys(clean).length?clean:null;
 if(list.some(Boolean))leaf.filters21=list;
 else delete leaf.filters21
}
function hasFilters21(u,field){
 return (u.spread?[0,1]:[0]).some(j=>field?!!filter21(u,j)[field]:Object.keys(filter21(u,j)).length)
}
function formSides21(u,side){
 return (u.spread&&side==null?[0,1]:[side??0]).filter(j=>filter21(u,j).form)
}
function runningTitle21(part,o){
 const cfg=filter21(part.face?.u||part.leaf,part.j);
 if(cfg.label)return cfg.label;
 for(let i=part.face?.i??-1;i>=0;i--){
  const section=units[i].work11?.section;
  if(section?.title)return section.title
 }
 return pubContents(o).findLast(e=>e.idx<=part.idx)?.title||o.name||
  pubLabel(part.leaf).replace(/\.pdf$/i,'')
}
// Compose through the existing book master. Its number format, physical
// index and first-page offset also apply when automatic numbering is off.
function furniture21(part,settings,o){
 if(settings.folio){
  part.folioLayout=readFolioLayout({slot:'outside',inset:10,vertical:8,size:13});
  part.number=part.idx>=o.start
 }
 if(settings.running){
  const m=part.use?part.master:pubMaster();
  part.master={...m,top:runningTitle21(part,o),rule:false,size:10.5,inset:10,font:'Onest'};
  part.use=true
 }
 return part
}
function filterPaper21(u,j){
 return pageColor(u,j)||livePaper(pageStyle(u,j))
}
function frameInk21(u,items){
 return items.flatMap(q=>{
  if(!q.navigation21)return q;
  const paper=filterPaper21(u,q.side),ink=graphicLight(paper)>.18?'#131315':'#ffffff';
  const pad=q.px*.35,dx=pad*dimensions(u).h/dimensions(u).w;
  return [{type:'rect',generated:true,bookFurniture:true,navPlate21:true,side:q.side,clip:q.clip,
   x:q.x-dx,y:q.y-pad*.5,w:q.w+2*dx,h:q.h+pad,color:paper},
   {...q,color:ink,customInk:true}]
 })
}

// An invisible six-column grid. Move each group once, together with its
// backings. Preserve measure, leading, relative indents and custom offsets.
// Reject moves that would introduce new text or picture collisions.
function axisScene21(u,scene){
 const fold=u.spread?scene.spine13||scene.fold||gutter(u):1;
 const deltas=new Map(),deltasById=new Map(),groups=new Map();
 const aspect=scene.w/scene.h;
 for(const q of scene.items){
  if(!['text','image'].includes(q.type)||q.background||q.bookFurniture||q.role==='accent'||
   q.role==='folio'||q.opacity===0||q.type==='image'&&!q.uid)continue;
  const j=edgeSide20(u,q,fold,aspect);
  // Composition filters already solve their layouts on the grid.
  const cfg=filter21(u,j);
  if(!cfg.axis||scene.photoReport19?.pages[j]?.form21)continue;
  const id=q.type==='text'?q.join17||pinKey(q.uid):q.uid;
  const key=id?[j,id,q.frameNo].join('/'):q;
  if(!groups.has(key))groups.set(key,{j,rows:[]});
  const group=groups.get(key);
  group.rows.push(q);
  if(q.pinned||q.manual||q.detached||q.locked||q.timelineAnchor||q.photoHero19||
    q.uid&&isPinnedUid(u,q.uid))group.fixed=true
 }
 const list=[...groups.values()];
 for(const g of list)g.box=blockEnvelope(g.rows.map(q=>liveCropBox(q,aspect)));
 const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*
  Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
 for(const group of list){
  const {j,box:b,rows}=group;
  if(group.fixed||b.w<=0||b.h<=0)continue;
  const l=j?fold:0,w=j?1-fold:fold;
  const pad=.056*w,span=(w-2*pad)/6;
  const columns=Array.from({length:6},(_,i)=>l+pad+span*i);
  if(b.x<l-.0001||b.x+b.w>l+w+.0001)continue;
  const positions=columns.filter(x=>x+b.w<l+w-.018*w)
   .sort((a,c)=>Math.abs(a-b.x)-Math.abs(c-b.x));
  const x=positions.find(x=>Math.abs(x-b.x)<.115*w&&list.every(g=>g===group||g.j!==j||
   overlap({...b,x},g.box)<=overlap(b,g.box)+1e-8));
  if(x==null||Math.abs(x-b.x)<1e-8)continue;
  const d=[x-b.x,0];group.box={...b,x};
  for(const q of rows){
   deltas.set(q,d);
   if(q.uid)deltasById.set(q.uid,{q,d})
  }
 }
 if(!deltas.size)return scene;
 const source=baseSize(u),[,,fw]=containBox(source.w,source.h,scene.w,scene.h,u.s.fit==='cover'?'contain':u.s.fit);
 function project(items,stock=false){
  const lookup=stock?new Map([...deltasById].map(([id,{q,d}])=>[id,{q,d:[d[0]*scene.w/fw,0]}])):deltasById;
  return items.flatMap(q=>{
   const d=stock?lookup.get(q.uid)?.d:deltas.get(q);
   if(d){
    const row=translated15(q,d);
    if(q.type==='image'&&q.clip&&q.clip[2]<.95*(u.spread?.5:1))row.clip=[q.clip[0]+d[0],...q.clip.slice(1)];
    return row
   }
   return q.type==='rect'?movedBand15(q,lookup,aspect):q
  })
 }
 return {...scene,items:project(scene.items),stock:scene.stock&&project(scene.stock,true)}
}
function finishFilters21(u,scene){
 if(!scene||!hasFilters21(u))return scene;
 const fold=u.spread?scene.spine13||scene.fold||gutter(u):1;
 const violet=(u.spread?[0,1]:[0]).filter(j=>filter21(u,j).violet);
 const accent='#5838ef';
 const trim=q=>q.navigation21||q.navPlate21;
 const head=scene.items.filter(trim);
 let items=scene.items.filter(q=>!trim(q));
 if(violet.length){
  const tint=(q,seam)=>{
   if(q.manual||q.pinned||q.locked||q.timelineAnchor||q.bookFurniture||q.background||q.customInk||
     q.role!=='accent'&&q.role!=='head'&&q.type!=='line'||q.role==='head'&&q.uid&&isPinnedUid(u,q.uid))return q;
   const recolor=j=>({...q,color:safeInk12(accent,filterPaper21(u,j))});
   if(!u.spread)return recolor(0);
   if(q.role==='head'){
    const j=moveSide15(u,q,seam,scene.w/scene.h);
    return violet.includes(j)?recolor(j):q
   }
   if(q.clip&&q.clip[0]+q.clip[2]<=seam+1e-8)return violet.includes(0)?recolor(0):q;
   if(q.clip&&q.clip[0]>=seam-1e-8)return violet.includes(1)?recolor(1):q;
   return [0,1].flatMap(j=>liveSideClip(violet.includes(j)?recolor(j):q,j?seam:0,j?1:seam)||[])
  };
  items=items.flatMap(q=>tint(q,fold));
  for(const j of violet){
   const l=j?fold:0,w=j?1-fold:fold;
   items.unshift({type:'rect',side:j,x:l+(j?.987:0)*w,w:.013*w,y:.146,h:.178,color:accent,display21:true})
  }
  scene={...scene,stock:scene.stock?.flatMap(q=>tint(q,gutter(u)))}
 }
 return {...scene,items:items.concat(head)}
}
function shiftPosition21(cfg){
 return cycleShift21((cfg.mm||0)+(cfg.turn||0))
}
function cycleShift21(n){
 const i=((n+3)%12+12)%12;
 return i<=6?i-3:9-i
}
function rollFilter21(u,j,reset=false){
 const v=filter21(u,j);
 const count=v.form==='shift'?12:6;
 setFilter21(u,j,{...v,turn:reset?0:((v.turn||0)+1)%count})
}
