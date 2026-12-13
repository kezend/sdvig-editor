// Each preset owns a set of independent intervals. Drafts and projects
// store just the eight intervals, never page snapshots or rasterised text.
const evolutionSteps=[
 ['Поля и интервалы',0,10,'Края полосы сдвигаются, расстояние между строками меняется.'],
 ['Абзацы',10,25,'Абзацы перемещаются целиком. Каждому блоку задано своё направление.'],
 ['Колонки',25,40,'Текст перетекает из исходных колонок в рамки пресета.'],
 ['Заголовки',40,55,'Меняются кегль, пропорции, наклон и переносы заголовков.'],
 ['Фотографии',55,70,'Фото занимают новые позиции. Соседние строки обтекают движущееся изображение.'],
 ['Графика',70,85,'Линии, пятна, текстуры и акцентные надписи постепенно заполняют лист.'],
 ['Разрывы',85,95,'Строки и графика расходятся вдоль воображаемых разрезов.'],
 ['Финальная форма',95,100,'Подвижные группы сходятся в финальную композицию выбранного пресета.']
];
function evolutionProfile(raw={},mode='normal'){
 const num=(n,d)=>Number.isFinite(n)?clamp(Math.round(n),0,100):d;
 const map=x=>Math.round(100*Math.pow(x/100,mode==='early'?1.8:mode==='late'?.64:1));
 const lanes=evolutionSteps.map((a,i)=>{
  const row=raw?.lanes?.[i]||[];
  const l=Math.min(99,num(row[0],map(a[1])));
  return [l,Math.max(l+1,num(row[1],map(a[2]))),num(row[2],100),['ease','in','out','jump'].includes(row[3])?row[3]:'linear']
 });
 return {enabled:raw?.enabled!==false,lanes}
}
function readEvolution(raw){
 const out={};
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
 for(const [key,v] of Object.entries(raw)){
  if(!/^(0|[1-9]\d{0,2})$/.test(key)||!COLLECTION[key]||!Array.isArray(v?.lanes))continue;
  out[key]=evolutionProfile(v)
 }
 return out
}
function evolutionValues(profile,power){
 const amount=Number.isFinite(power)?power:100;
 const stages=profile.lanes.map(([from,to,depth,ease])=>{
  const x=clamp((amount-from)/(to-from));
  const p=ease==='in'?x*x:ease==='out'?x*(2-x):ease==='jump'?+(x>=1):ease==='ease'?x*x*(3-2*x):x;
  return p*depth/100
 });
 // With the default intervals, the original motion score is sampled at
 // precisely the physical slider position, including the 80–100% finale.
 const resolved=stages.reduce((sum,x,i)=>sum+x*(evolutionSteps[i][2]-evolutionSteps[i][1]),0);
 return {stages,power:clamp(resolved+Math.max(0,amount-100),0,200)}
}
function evolutionRules(u){
 if(u.special||u.prev?.some(c=>c.special))return;
 if(typeof isUnitLocked==='function'&&isUnitLocked(u))return u.lockBook?.evolution;
 return typeof publication!=='undefined'?publication.evolution:undefined
}
function evolutionLayers(s,book){
 if(!book||bookRoll(s))return;
 const rows=presetRows(s);
 if(!rows.some(r=>!r.muted&&r.weight>0&&book[r.edition]?.enabled))return;
 const active=rows.map((r,key)=>({...r,key})).filter(r=>!r.muted&&r.weight>0);
 const sum=active.reduce((n,r)=>n+r.weight,0);
 const combined=evolutionSteps.map(()=>0),parts=new Map();
 for(const r of active){
  const profile=book[r.edition];
  const item=profile?.enabled?evolutionValues(profile,r.power):{power:r.power,stages:evolutionSteps.map(()=>1)};
  parts.set(r.key,item);
  for(let i=0;i<combined.length;i++)combined[i]+=item.stages[i]*(r.weight/sum)
 }
 return {parts,combined}
}
function evolutionEnabled(u){
 const book=evolutionRules(u);
 if(!book||!Object.keys(book).length)return false;
 return [u,...(spreadParts(u)||[]).filter(c=>sideVisible(u,c))].some(c=>!!evolutionLayers(c.s,book))
}
function evolutionDrive(u){
 const book=evolutionRules(u);
 if(!book||!Object.keys(book).length)return u;
 function resolve(s){
  const timing=evolutionLayers(s,book);
  if(!timing)return s;
  let next=s;
  const power=timing.parts.get(0)?.power;
  if(power!=null&&Math.abs(power-(s.basePower12??s.power))>.000001)next=s.basePower12!=null?{...s,basePower12:power}:{...s,power};
  if(s.stack?.some((r,i)=>Math.abs(timing.parts.get(i+1)?.power-r.power)>.000001)){
   next={...next,stack:s.stack.map((r,i)=>({...r,power:timing.parts.get(i+1)?.power??r.power}))}
  }
  return next
 }
 const s=resolve(u.s);
 let next=s!==u.s?{...u,s}:u;
 if(u.prev?.some(c=>sideVisible(u,c)))next={...next,prev:u.prev.map(c=>sideVisible(u,c)?{...c,s:resolve(c.s)}:c)};
 return next
}
// The reference state is the edited source at 0%, generated from the live
// objects. It is reused while scrubbing and released with its raw PDF buffer.
const evolutionStarts=new WeakMap();
function evolutionOrigin(u,buf,clear){
 const neutral=page=>{
  const style={...page.s,power:0,keep:true,series:true,variant:0};
  clearStack(style);
  return {...page,s:style,halves:undefined,local:false,prev:page.prev?.map(neutral)}
 };
 const model=neutral(u),key=JSON.stringify([clear,model]);
 let entry=evolutionStarts.get(buf.input);
 if(entry?.key!==key){
  const source=baseLiveScene(model,{input:buf.input,under:buf.under,sides:buf.sides,cache:new Map()},clear);
  entry={key,source};evolutionStarts.set(buf.input,entry)
 }
 return entry.source
}
function evolutionScene(u,buf,scene,clear=false){
 if(!scene||!buf?.input||u.alt?.book&&!u.alt.fault)return scene;
 const book=evolutionRules(u);
 if(!book||!Object.keys(book).length)return scene;
 const main=evolutionLayers(u.s,book);
 const halves=u.prev?.map(c=>sideVisible(u,c)?evolutionLayers(c.s,book):main);
 const all=halves||[main];
 const active=all.some(a=>a&&a.combined.some(v=>v<.999999));
 if(!active)return scene;
 // At zero the raw scene must remain identical, down to stacking order.
 if(all.every(a=>!a||a.combined.every(v=>v<=0)))return scene;
 const source=evolutionOrigin(u,buf,clear);
 if(!source)return scene;
 const ratio=scene.w/scene.h,seam=u.spread?scene.fold||.5:0;
 const local=q=>halves?.[q.side??+(q.x+q.w*.5>=seam)]||(!halves?main:null);
 const isHalf=q=>u.halves?.some((c,j)=>sideVisible(u,c)&&q.clip&&q.clip[0]>=j*.5&&q.clip[0]+q.clip[2]<=(j+1)*.5+.0001);
 const isCopy=q=>q.type==='text'&&q.role!=='accent'&&q.uid&&q.blockId!=null;
 const id=q=>q.uid.replace(/\.\d+$/u,'.');
 const originals=new Map(),groups=new Map(),photos=new Map(),untouched=new Set();
 for(const q of source.items){
  if(q.type==='image'&&q.uid)photos.set(q.uid,q);
  if(!isCopy(q)||q.manual)continue;
  const k=id(q);
  if(!originals.has(k))originals.set(k,[]);originals.get(k).push(q)
 }
 for(const q of scene.items){
  if(q.manual&&q.uid)untouched.add(id(q));
  if(!isCopy(q))continue;
  const k=id(q);
  if(!groups.has(k))groups.set(k,[]);groups.get(k).push(q)
 }
 const lerp=stageLerp;
 const sideBox=q=>{
  if(!seam||q.x<seam&&q.x+q.w>seam)return [0,1];
  return q.x>=seam?[seam,1]:[0,seam]
 };
 // Move complete blocks first. Do not split a paragraph into independently
 // scattered glyphs. Headline and photo timing can lag behind the main copy.
 function originalPose(q,stages,order,row){
  const [margin,offset]=stages;
  if(!margin&&!offset)return q;
  const [l,r]=sideBox(q),w=r-l;
  const scale=1-.058*margin;
  const dx=offset*Math.sin(order*3.81+1.2)*.024*w;
  const x=l+.5*w*(1-scale)+(q.x-l)*scale+dx;
  const y=.5+(q.y-.5)*scale+margin*row*.00065;
  const v=livePlace(q,x-q.x*scale,y-q.y*scale,scale,scale);
  return {...v,clip:q.clip}
 }
 function toward(a,b,t){
  if(t<=0)return a;
  if(t>=1)return b;
  const q={...(t<.5?a:b)};
  for(const k of ['x','y','w','h','angle','opacity','px','baseline','frameX','frameW']){
   if(a[k]==null&&b[k]==null)continue;
   const v=k==='opacity'?1:k==='frameX'?'x':k==='frameW'?'w':0;
   q[k]=lerp(a[k]??(typeof v==='string'?a[v]:v),b[k]??(typeof v==='string'?b[v]:v),t)
  }
  if(a.color&&b.color&&/^#[a-f0-9]{6}$/i.test(a.color))q.color=stageInk(a.color,b.color,t);
  return q
 }
 function reflow(k,before,after,t){
  if(t<=.00001)return before;
  if(t>=.99999)return after;
  // The line lengths are interpolated, not the bitmaps. Run a word
  // breaker for the current width and place every token exactly once.
  const row=(a,p)=>a[Math.min(a.length-1,Math.floor(p*a.length))];
  const same=before.length===after.length&&before.every((q,j)=>q.text===after[j].text);
  if(same)return before.map((q,i)=>scale(toward(q,after[i],t)));
  const base=t<.5?before:after;
  if(before.some(q=>q.gaps||q.angle)||after.some(q=>q.gaps||q.angle||q.rejoined)){
   return base.map((q,i)=>{
    const p=(i+.5)/base.length;
    return scale({...toward(row(before,p),row(after,p),t),uid:q.uid,text:q.text,rowNo:q.rowNo})
   })
  }
  const text=joinBlockText(after);
  const tokens=takeWords(text,u.s.glue);
  if(!tokens.length)return after;
  const f=before.reduce((n,q)=>Math.max(n,q.w),.0001),g=after.reduce((n,q)=>Math.max(n,q.w),.0001);
  const out=[];
  let cursor=0;
  while(cursor<tokens.length){
   const p=Math.min(.99999,(cursor+.2)/tokens.length),a=row(before,p),b=row(after,p),v=toward(a,b,t);
   const width=Math.max(.0001,lerp(a.frameW||f,b.frameW||g,t));
   const measure=copyMeasure(v.font,v.weight,v.tracking||0);
   const line=breakWords(tokens,cursor,width*ratio/v.px,measure);
   out.push({text:line.text,width});
   cursor=line.next
  }
  const at=(rows,p)=>{
   const r=p*(rows.length-1),i=Math.floor(r),q=rows[i],last=rows[i+1];
   if(!last||last.frameNo!==q.frameNo||Math.abs(last.y-q.y)>q.px*3)return row(rows,p);
   return toward(q,last,r-i)
  };
  return out.map(({text,width},i)=>{
   const p=out.length===1?0:i/(out.length-1);
   const a=at(before,p),b=at(after,p),v=toward(a,b,t);
   const x=lerp(a.frameX??a.x,b.frameX??b.x,t),px=v.px;
   const start=clamp(x,0,Math.max(0,1-width));
   const line=layoutTextLine(text,{...v,size:px*scene.h},scene,start,v.y,width,i===out.length-1);
   return {...v,...line,uid:k+i,rowNo:i,rejoined:true,angle:0}
  })
 }
 function scale(v){
  return {...v,sx:v.w*ratio/Math.max(.000001,v.px*copyMeasure(v.font,v.weight,v.tracking||0)(v.text))}
 }
 // Private marks are grown along their real paths. Zero exposure removes
 // only ornamental ink. Never remove a user's native image or source row.
 function reveal(q,k){
  if(k<=.000001)return null;
  if(k>=.999999)return q;
  if(q.type==='line'&&q.points?.length>1){
   const n=(q.points.length-1)*k,j=Math.floor(n),points=q.points.slice(0,j+1),b=q.points[j+1];
   points.push(b.map((v,i)=>lerp(q.points[j][i],v,n-j)));
   return {...q,points,stroke:q.stroke*(.45+.55*k)}
  }
  if(q.type==='image')return {...q,opacity:(q.opacity??1)*k};
  const [x,y]=[q.x+q.w*.5,q.y+q.h*.5],v=livePlace(q,x*(1-k),y*(1-k),k,k);
  return {...v,clip:q.clip,opacity:(q.opacity??1)*Math.min(1,k*3)}
 }
 const emitted=new Set(),motion=[],items=[];
 let n=0;
 for(const q of scene.items){
  const lane=local(q);
  if(!lane||isHalf(q)||q.manual||q.locked||q.bookFurniture){items.push(q);continue}
  const steps=lane.combined;
  const [space,offset,grid,title,photo,graphics,fracture,final]=steps;
  const spread=fracture*(1-final);
  if(isCopy(q)&&!untouched.has(id(q))){
   const key=id(q);
   if(emitted.has(key))continue;
   emitted.add(key);
   const a=originals.get(key),b=groups.get(key);
   const t=b[0].role==='head'||a?.[0].role==='head'?title:grid;
   const before=a?.map((v,i)=>originalPose(v,steps,n,i));
   const runs=before?reflow(key,before,b,t):b;
   for(const [i,v] of runs.entries()){
    if(!spread){items.push(v);continue}
    const sign=((Math.floor(i/3)+n)%2?1:-1);
    const shift=spread*sign*(v.role==='head'?.047:.019);
    const [l,r]=sideBox(v),x=clamp(v.x+shift,l,Math.max(l,r-v.w));
    items.push({...v,x,frameX:v.frameX==null?undefined:v.frameX+x-v.x})
   }
   n++;continue
  }
  if(q.type==='image'&&q.uid&&photos.has(q.uid)){
   const v=toward(originalPose(photos.get(q.uid),steps,0,0),q,photo);
   if(photo>0&&photo<1)motion.push(v);
   items.push(v);continue
  }
  const kind=classifyGenerated(q);
  if(kind||q.role==='accent'){
   const art=lane.parts.get(q.mixKey??0);
   const gain=art?art.stages[5]:graphics;
   const v=reveal(q,gain);
   if(v)items.push(v);
   continue
  }
  items.push(q)
 }
 if(motion.length&&typeof timelineWrap==='function'){
  for(const pic of motion.slice(0,16)){
   const {changed}=timelineWrap(items,pic,scene,seam,true);
   if(changed.size)for(let i=0;i<items.length;i++)if(changed.has(items[i]))items[i]=changed.get(items[i])
  }
 }
 // Remap hit targets into the base page coordinate space. Keep the
 // underlying target of direct edits so moving a manual layer is reversible.
 // Keep the PDF's independent background artwork behind the original
 // heading while it is still at its source position (often white on black).
 // The extraction layer contains neither source text nor native photos.
 if(!items.some(q=>q.separateArt&&!q.generated)){
  const at=items.findIndex(q=>!q.background);
  const backing=source.items.filter(q=>q.separateArt&&!q.generated).flatMap(q=>{
   const title=local(q)?.combined[3]??1;
   return title<1?[{...q,opacity:(q.opacity??1)*(1-title*title)}]:[]
  });
  if(backing.length)items.splice(at===-1?items.length:at,0,...backing)
 }
 const page=baseSize(u),[x,y,W,H]=containBox(page.w,page.h,scene.w,scene.h,u.s.fit==='cover'?'contain':u.s.fit);
 const stock=items.filter(q=>q.uid&&!q.manual).map(q=>livePlace(q,-x/W,-y/H,scene.w/W,scene.h/H));
 for(const q of scene.stock)if(q.uid&&untouched.has(id(q)))stock.push(q);
 return {...scene,items,stock,evolutionApplied:true}
}
