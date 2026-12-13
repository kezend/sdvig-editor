// A roll is a compact set of compositional instructions. Never save a canvas,
// a copy of the PDF or a nested snapshot of the book in the iteration tree.
const treeKnobs=['Сетка колонок','Ширина набора','Иерархия','Масштаб фото','Воздух','Положение блоков','Графика'];
const treeBatchSize=12;
const treeId=v=>Number.isSafeInteger(v)&&v>0&&v<=2147483647?v:0;
const treeCodes=a=>treeKnobs.map((_,j)=>!j&&Number.isInteger(a?.[j])&&faultSheetKey(a[j])?a[j]:treeId(a?.[j]));
const treeMask=m=>treeKnobs.map((_,j)=>m?m[j]!==false:j!==6);
function readAlt(a){
 if(!a||!Array.isArray(a.keys))return null;
 const keys=treeCodes(a.keys);
 if(!keys.some(Boolean))return null;
 const result={keys,prior:treeCodes(a.prior)};
 if(a.book===true)result.book=true;
 if(result.book&&a.fault===true)result.fault=true;
 for(const k of ['sameArt','samePhoto']){
  const old=a[k];
  if(Array.isArray(old))result[k]=old.length?[...treeCodes(old),...treeCodes(old.slice(7))]:[]
 }
 return result
}
function readTree(t){
 if(!Array.isArray(t?.batches))return null;
 const batches=[];
 for(const item of t.batches.slice(0,512)){
  if(!Array.isArray(item?.rolls)||item.rolls.length!==treeBatchSize)break;
  const rolls=item.rolls.map(readAlt);
  if(rolls.some(v=>!v))break;
  const parent=treeId(item.parent);
  if(parent>batches.length*treeBatchSize)break;
  batches.push({parent,rolls})
 }
 if(!batches.length)return null;
 const id=n=>treeId(n)<=batches.length*treeBatchSize?treeId(n):0;
 return {batches,active:id(t.active),last:clamp(treeId(t.last),1,batches.length),options:treeMask(t.options),
  stars:Array.from(new Set((Array.isArray(t.stars)?t.stars:[]).map(id).filter(Boolean)))}
}
function treeNode(tree,id){
 return id>0?tree.batches[Math.floor((id-1)/treeBatchSize)]?.rolls[(id-1)%treeBatchSize]||null:null
}
function treeAncestors(tree,batch){
 const out=[];
 for(let j=batch;j>0;){
  const parent=tree.batches[j-1]?.parent;
  if(!parent)break;
  out.unshift(parent);j=Math.ceil(parent/treeBatchSize)
 }
 return out
}
function treeGrow(tree,parent,mask,random=Math.random,fault=false){
 if(tree.batches.length>=512)throw Error('В этом дереве 512 серий. Сохрани проект и начни новое дерево.');
 const from=treeNode(tree,parent),flags=treeMask(mask);
 if(!flags.some(Boolean))throw Error('Отметь хотя бы один параметр.');
 // Per-axis permutations give every marked property twelve distinct samples
 // even when the other six are being kept unchanged.
 const decks=treeKnobs.map(()=>{
  const order=Array.from({length:treeBatchSize},(_,j)=>j);
  for(let j=order.length-1;j>0;j--){
   const k=Math.floor(random()*(j+1));
   [order[j],order[k]]=[order[k],order[j]]
  }
  return order
 });
 const rolls=Array.from({length:treeBatchSize},(_,i)=>{
  const keys=flags.map((enabled,k)=>enabled?(1+Math.floor(random()*150000000))*12+1+decks[k][i]:from?.keys[k]||0);
  const prior=flags.map((enabled,k)=>enabled?from?.keys[k]||0:from?.prior[k]||0);
  const out={keys,prior};
  // Only an explicit graphics request can start a decorative series.
  // Existing branches retain their original rendering and saved keys.
  if((fault||!keys[6]&&(!from||from.book))&&keys.some((v,j)=>v&&j!==3&&j!==6)){
   out.book=true;
   if(fault){
    out.fault=true;
    if(flags[0])keys[0]+=faultSheetBase
   }
   if(!flags[3])out.samePhoto=from?.samePhoto??(from?[...from.keys,...from.prior]:[]);
   return out
  }
  for(const [k,j] of [['sameArt',6],['samePhoto',3]])if(!flags[j]){
   out[k]=from?.[k]??(from?[...from.keys,...from.prior]:[])
  }
  return out
 });
 tree.batches.push({parent,rolls});tree.options=flags;
 tree.last=tree.batches.length;
 return 1+treeBatchSize*(tree.last-1)
}
const treePattern=n=>n?(n-1)%12:0;
const treeGrid=keys=>keys[0]||keys[1]||keys[5]||keys[4]||keys[2];
const treePhase=n=>n?((Math.imul(n,2654435761)>>>0)/4294967296):.5;
const treeDepth=s=>clamp((s.power||0)/100,0,1.45);
function treePrepare(u){
 if(!u||u.s.treeFlow)return u;
 const alt=u.alt;
 if(!alt&&!u.prev?.some(p=>p.alt))return u;
 const update=(s,recipe)=>{
  if(!recipe||!s.power)return s;
  const [grid,shape,title,photo,air,order,art]=recipe.keys;
  if(!grid&&!shape&&!title&&!air&&!order)return s;
  const treeFlow={...recipe,base:s.variant||0,mode:s.shapeMode};
  const next={...s,keep:true,flow:'preset',treeFlow};
  if(recipe.book){
   // Resolve the mode once for both inherited leaves. A saved branch
   // without the fault flag still uses its original plain book grid.
   const mode=recipe.fault?rollShape(recipe===alt?u.s:s,'book'):'book';
   return {...next,variant:treeGrid(recipe.keys),shapeMode:mode,mixLayers:null,channels12:false}
  }
  // The classic 100% tear is normally a separate composition; an explicit
  // branch must instead flow the actual copy through its new pockets.
  const useForm=reflowId(s)===12||!usesFrames(s)||s.mixLayers?.some(r=>reflowId(r.s)===12);
  if(useForm){
   const code=grid||shape||order||air||title;
   next.variant=code;next.shapeMode='form';
   if(s.mixLayers)next.mixLayers=s.mixLayers.map(m=>({...m,s:{...m.s,variant:code,shapeMode:'form'}}))
  }
  return next
 };
 const leaf=c=>c.alt||alt?{...c,s:update(c.s,alt||c.alt),local:c.local||!!(!alt&&c.alt)}:c;
 const a={...u,s:update(u.s,alt)};
 if(u.prev)a.prev=u.prev.map(leaf);
 if(u.halves)a.halves=u.halves.map(c=>c.local?leaf(c):c);
 return a
}
// Item order is a physical route through disjoint regions. Text and captions
// enter the first region and continue normally, including the widow controls.
function treeFrames(src,s,env){
 const a=s.treeFlow;if(!a)return src;
 const [grid,shape,title,photo,air,order]=a.keys;
 const phase=index=>treePhase(a.keys[index])*.66+treePhase(a.prior[index])*.34;
 const number=index=>(treePattern(a.keys[index])+phase(index))/12;
 const depth=treeDepth(s),force=(.22+.72*depth)*(s.read==='on'?.65:1);
 const opt={...src};let frames=src.frames;
 // Preserve the designated picture opening of the tear and the negative
 // space of the other presets. A small pocket remains intact.
 if(grid){
  const mode=treePattern(grid),ledge=phase(0),ancestor=treePattern(a.prior[0]);
  frames=src.frames.flatMap(([x,y,w,h],i)=>{
   const v=(mode+(env.side||0)*3+(i%2)*2)%12;
   const tall=h>.39,wide=w*(env.wide?2:1)>.58;
   const g=.038+.016*ledge,m=.32+.25*ledge,flip=(mode+ancestor+i)%2;
   const out=(l,t,b,d)=>[x+w*l,y+h*t,w*b,h*d];
   const steps=(n,drop)=>Array.from({length:n},(_,j)=>{
    const f=(1-g*(n-1))/n;
    const k=(flip?n-j-1:j)/(n-1);
    return out(j*(f+g),drop*k,f,1-drop)
   });
   if(wide&&tall&&v===5&&w*(env.wide?2:1)>.78)return steps(3,.21*force);
   if(wide&&tall&&(v===0||v===3||v===6||v===9)){
    const drop=(.04+v*.022)*force;
    return [out(0,flip?drop:0,m-g/2,1-drop),out(m+g/2,flip?0:drop,1-m-g/2,1-drop)]
   }
   if(tall&&(v===1||v===4||v===7||v===10)){
    const dx=(.07+.019*v)*force;
    return [out(flip?dx:0,0,1-dx,m-g/2),out(flip?0:dx,m+g/2,1-dx,1-m-g/2)]
   }
   if(wide&&tall&&v===8){
    const gap=g*.65;
    return [out(.05,0,.9,m-gap),out(0,m+gap,(1-g)/2,1-m-gap),out((1+g)/2,m+gap,(1-g)/2,1-m-gap)]
   }
   const dx=(.03+.012*v)*force,dy=(.015+.061*ledge)*force;
   return [out(flip?dx:0,(i+v)%2?dy:0,1-dx,1-dy)]
  })
 }
 if(shape){
  delete opt.mixRhythms;
  opt.form=treePattern(shape);opt.formAmount=Math.min(.94,force*(.76+.27*phase(1)));
  opt.formSeed=.1+.8*phase(1);opt.mirrorForm=(Math.floor(shape/12)+env.side)%2===1;
  opt.align=['center','left','center','left','left','justify','left','left','right','right','left','center'][opt.form]
 }
 if(title){
  opt.headScale=clamp(src.headScale*(1+force*(number(2)*1.06-.43)),1,5.8);
  opt.headAlign=['left','right','center','left'][treePattern(title)%4]
 }
 if(air){
  const inset=(.018+.22*number(4))*force;
  opt.gap=clamp(src.gap*(.66+1.31*number(4)),.1,1.6);
  if(!s.lead||s.lead===124)opt.leading=clamp(src.leading+(number(4)-.5)*19*force,111,154);
  frames=frames.map(([x,y,w,h],j)=>[x+w*inset*((air+j)%3)/2,y+h*inset*.52,w*(1-inset),h*(1-inset*.68)])
 }
 if(order){
  const r=treePattern(order),groups=env.wide?[frames.filter(f=>f[0]<.5),frames.filter(f=>f[0]>=.5)]:[frames];
  frames=groups.flatMap(set=>{
   const l=set.slice(),dir=r%4;
   if(dir===1)l.reverse();
   if(dir===2)l.sort((a,b)=>a[0]-b[0]||b[1]-a[1]);
   if(dir===3)l.sort((a,b)=>b[0]-a[0]||a[1]-b[1]);
   const offset=l.length?Math.floor(r/4)%l.length:0;
   return l.slice(offset).concat(l.slice(0,offset)).map(([x,y,w,h],i)=>{
    // A single-column text can still travel in the requested direction.
    const shift=force*(.024+.10*number(5));
    return [x+w*shift*((i+r)%2),y+h*shift*((i+dir)%3)/2,w*(1-shift),h*(1-shift)]
   })
  });
  if(!shape)opt.align=['left','right','center','justify'][r%4]
 }
 opt.frames=frames;
 return opt
}
// A descendant may change the grid while retaining its parent's ornament
// geometry or photo scale. Resolve held layers against the current PDF and
// current text, not a bitmap. Reference recipes are flat, never recursive.
const treeRetained=new WeakMap();
function treeReference(u,buf,codes,clear,book=false,fault=false){
 const alt=codes.length?{keys:codes.slice(0,7),prior:codes.slice(7),book,fault}:null;
 const target={...u,alt,tree:undefined};
 const cache=treeRetained.get(buf.input)||new Map();
 const key=JSON.stringify([target,clear,typeof publication!=='undefined'?[publication.widows,publication.evolution,pubNumber(u)]:null]);
 if(cache.has(key))return cache.get(key);
 const source={input:buf.input,under:buf.under,cache:new Map()};
 let result=baseLiveScene(typeof evolutionDrive==='function'?evolutionDrive(target):target,source,clear);
 if(typeof evolutionScene==='function')result=evolutionScene(target,source,result,clear);
 if(alt)result=treeScene(target,source,result,clear);
 if(cache.size>=2)cache.delete(cache.keys().next().value);
 cache.set(key,result);treeRetained.set(buf.input,cache);
 return result
}
function treeScene(u,buf,scene,clear=false){
 if(!scene||u.alt?.book&&!u.alt.samePhoto||!u.alt&&!u.prev?.some(v=>v.alt))return scene;
 if(u.alt&&!(u.s.power||u.s.stack?.some(l=>l.power)))return scene;
 const changed=new Map();
 const graphic=q=>!q.bookFurniture&&!q.manual&&!q.separateArt&&!q.timelineAnchor&&
   (q.role==='accent'||q.generated||q.type==='line'||q.type==='ellipse');
 const frozenArt=u.alt?.sameArt&&buf?.input&&treeReference(u,buf,u.alt.sameArt,clear);
 const frozenPhotos=u.alt?.samePhoto&&buf?.input&&treeReference(u,buf,u.alt.samePhoto,clear,u.alt.book,u.alt.fault);
 const photos=frozenPhotos&&new Map(frozenPhotos.items.filter(q=>q.type==='image'&&q.uid).map(q=>[q.uid,q]));
 // Keep the source frames of the current alternate. Restore only the held
 // ornaments and the corresponding editable overlays in their original z-order.
 if(frozenArt){
  const merge=(now,old)=>{
   const front=old.filter(graphic);
   if(!front.length)return now.filter(q=>!graphic(q));
   const copy=now.filter(q=>!graphic(q));
   let pos=copy.findIndex(q=>!q.background);
   if(pos<0)pos=copy.length;
   return [...copy.slice(0,pos),...front,...copy.slice(pos)]
  };
  scene={...scene,items:merge(scene.items,frozenArt.items),stock:merge(scene.stock,frozenArt.stock)}
 }
 const move=q=>{
  const leaf=q.side!=null&&u.prev?.[q.side],a=u.alt||leaf?.alt;
  if(!a||q.locked||q.manual||q.pinned||q.bookFurniture||q.timelineAnchor||q.uid&&isPinnedUid(u,q.uid))return q;
  const depth=treeDepth(u.alt?u.s:leaf.s);
  if(!depth)return q;
  const floor=(.3+.68*depth),keys=a.keys;
  if(q.type==='image'&&q.uid&&!q.background&&photos?.has(q.uid)){
   const old=photos.get(q.uid),[x,y,w,h]=q.clip||[0,0,1,1];
   const out={...q,w:old.w,h:old.h,
    x:clamp(q.x+(q.w-old.w)/2,x,Math.max(x,x+w-old.w)),
    y:clamp(q.y+(q.h-old.h)/2,y,Math.max(y,y+h-old.h))};
   changed.set(q.uid,out);return out
  }
  if(a.book)return q;
  if(q.type==='image'&&q.uid&&!q.background&&keys[3]){
   const code=keys[3],size=(treePattern(code)+treePhase(code))/12;
   const old=(treePattern(a.prior[3])+treePhase(a.prior[3]))/12;
   const ratio=a.prior[3]?.74*size+.26*old:size;
   const scale=clamp(1-(.66-.66*ratio)*floor,.30,1);
   const w=q.w*scale,h=q.h*scale;
   const out={...q,w,h,x:q.x+(q.w-w)*((code%3)/2),y:q.y+(q.h-h)*.72};
   changed.set(q.uid,out);return out
  }
  if(keys[6]&&!frozenArt&&graphic(q)&&q.generated!=='texture'){
   const code=keys[6],n=treePattern(code),dx=.051+.016*n,dy=.07+.028*(n%6);
   const fx=1-dx*floor,fy=1-dy*floor,progress=treePhase(code)*.65+treePhase(a.prior[6])*.35;
   const [x,y,w,h]=q.clip||[0,0,1,1];
   const box=livePlace(q,(1-fx)*(x+w*(n%3)/2),(1-fy)*(y+h*progress),fx,fy);
   if(q.type==='text')box.sx=(q.sx||1)*fx/fy;
   if(q.uid)changed.set(q.uid,box);return box
  }
  return q
 };
 const items=scene.items.map(move);
 if(!changed.size||!scene.stock)return {...scene,items};
 const page=baseSize(u),[x,y,w,h]=containBox(page.w,page.h,scene.w,scene.h,u.s.fit==='cover'?'contain':u.s.fit);
 const stock=scene.stock.map(q=>{
  const now=changed.get(q.uid);if(!now)return q;
  return livePlace(now,-x/w,-y/h,scene.w/w,scene.h/h)
 });
 return {...scene,items,stock}
}
