// Normalised chapter coordinates keep every curve meaningful after a change
// of range. Ordinary settings are resolved at commit time, so an individual
// spread can still be fine-tuned independently. No source bytes in history.
const timelinePair=(a,b=a)=>[[0,a],[1,b]];
function timelineCurve(input,limit=100,first=0,last=first){
 const values=new Map();
 if(Array.isArray(input))for(const p of input.slice(0,256)){
  if(!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1]))continue;
  values.set(clamp(p[0]),clamp(p[1],0,limit))
 }
 if(!values.size)return timelinePair(first,last);
 const out=[...values].sort((a,b)=>a[0]-b[0]);
 if(out[0][0]!==0)out.unshift([0,out[0][1]]);
 if(out.at(-1)[0]!==1)out.push([1,out.at(-1)[1]]);
 return out
}
function timelineValue(points,t,mode='line'){
 t=clamp(t);
 let i=1;
 while(i<points.length-1&&points[i][0]<t)i++;
 const [x,y]=points[i-1],[z,v]=points[i];
 if(t>=z)return v;
 const f=clamp((t-x)/Math.max(1e-12,z-x));
 return y+(v-y)*(mode==='step'?0:mode==='ease'?f*f*(3-2*f):f)
}
function readTimeline(raw){
 if(!raw||!Array.isArray(raw.layers))return null;
 const valid=(n,f,a,b)=>Number.isFinite(n)?clamp(n,a,b):f;
 const page=n=>Math.round(valid(n,1,1,1000000)),a=raw.anchor||{};
 const layers=[],seen=new Set();
 for(const q of raw.layers){
  if(!Number.isInteger(q?.edition)||!COLLECTION[q.edition]||seen.has(q.edition))continue;
  seen.add(q.edition);
  layers.push({edition:q.edition,weight:timelineCurve(q.weight,100,100),power:timelineCurve(q.power,200,100),graphics:q.graphics!==false})
 }
 if(!layers.length)return null;
 return {from:page(raw.from),to:page(raw.to),selected:!!raw.selected,t:valid(raw.t,0,0,1),
  inherit:!!raw.inherit,mode:['step','ease'].includes(raw.mode)?raw.mode:'line',layers,
  grain:raw.grain?timelineCurve(raw.grain):null,
  anchor:{
   kind:['photo','quote'].includes(a.kind)?a.kind:'none',text:typeof a.text==='string'?a.text.slice(0,480):'',
   width:valid(a.width,56,5,900),size:valid(a.size,20,4,200),wrap:a.wrap!==false,
   color:/^#[a-f0-9]{6}$/i.test(a.color)?a.color:'#151518',
   asset:typeof a.asset==='string'&&/^img[a-z0-9]{1,90}$/.test(a.asset)?a.asset:'',
   source:typeof a.source==='string'?a.source.slice(0,150):'',
   x:timelineCurve(a.x,100,96,4),y:timelineCurve(a.y,100,50)
  }}
}
function timelineExample(n){
 return readTimeline({from:1,to:n,mode:'line',
  layers:[{edition:1,weight:timelinePair(90,10),power:timelinePair(40,100)},
          {edition:40,weight:timelinePair(10,90),power:timelinePair(20,95)}],
  grain:[[0,0],[.33,0],[1,40]],anchor:{text:'Пространство возможностей'}})
}
function timelineSettingsAt(cfg,t){
 const value=curve=>timelineValue(curve,t,cfg.mode);
 const rows=cfg.layers.map(layer=>({edition:layer.edition,graphics:layer.graphics!==false,weight:value(layer.weight),power:+value(layer.power).toFixed(1)}));
 const weights=sharesOf(rows);
 for(const [i,row] of rows.entries())row.weight=weights[i];
 return {rows,x:value(cfg.anchor.x),y:value(cfg.anchor.y),grain:cfg.grain?value(cfg.grain):null}
}
function timelineSkip(u){
 if(typeof isUnitLocked==='function'&&isUnitLocked(u))return 'Заблокировано';
 if(u.special||u.prev?.some(c=>c.special))return 'Служебная полоса';
 if([u,...(spreadParts(u)||[])].some(v=>v.story?.some(t=>typeof t==='string')))return 'Ручной набор';
 return ''
}
function timelineUnit(u,cfg,t){
 if(timelineSkip(u))return u;
 const {rows}=timelineSettingsAt(cfg,t);
 const out={...u,timeline:{...cfg,t}};
 if(cfg.inherit){out.s={...u.s,keep:true};return out}
 const first=rows[0];
 const s=recipe(first.edition,u.s);
 s.keep=true;s.series=true;s.flow='preset';s.power=first.power;
 if(rows.length>1){
  s.baseWeight=first.weight;s.baseNoGraphics=!first.graphics;
  s.stack=rows.slice(1)
 }
 if(cfg.grain){s.v.grain=0;s.on.grain=false}
 out.s=s;
 for(const name of ['prev','halves'])if(u[name])out[name]=u[name].map(c=>{
  const local={...c.s};delete local.variant;delete local.shapeMode;
  return {...c,local:false,s:local}
 });
 return out
}
function timelineJobs(cfg,book=units){
 const jobs=[];
 for(let i=cfg.from-1;i<Math.min(book.length,cfg.to);i++){
  const u=book[i];if(!u)continue;
  if(cfg.selected&&!((u.prev||[u]).every(c=>c.picked)))continue;
  jobs.push({i,u,skip:timelineSkip(u)})
 }
 const count=Math.max(1,jobs.length-1);
 return jobs.map((j,k)=>({...j,t:k/count}))
}
// Grain is separate from both plates. One neutral texture is reused for each
// aspect class, including in the exported PDF.
const timelineNoise=(()=>{
 const noise=new Map();
 return aspect=>{
  const id=aspect>1.15?'wide':aspect<.85?'tall':'square';
  if(noise.has(id))return noise.get(id);
  const c=canvas(id==='tall'?840:1200,id==='wide'?840:1200);
  const g=c.getContext('2d'),a=g.createImageData(c.width,c.height),r=random32(3917);
  for(let i=0;i<a.data.length;i+=4){
   a.data[i]=a.data[i+1]=a.data[i+2]=r()*256;a.data[i+3]=255
  }
  g.putImageData(a,0,0);noise.set(id,c);return c
 }
})();
function timelineQuote(a,page,width){
 const font='Onest',weight=500,measure=copyMeasure(font,weight,0);
 const words=takeWords(a.text.trim(),true),maxW=width*page.w;
 let size=a.size,rows=[];
 for(let step=0;step<18;step++){
  let k=0;rows=[];
  while(k<words.length){
   const row=breakWords(words,k,maxW/size,measure);rows.push(row.text);k=row.next
  }
  const ratio=Math.min(.94*page.h/(Math.max(1,rows.length)*size*1.13),maxW/(Math.max(.001,...rows.map(measure))*size));
  if(ratio>=.9999)break;
  size*=ratio*.999
 }
 const lead=size/page.h*1.13;
 return {rows,lead,h:lead*rows.length,font,weight,size,measure}
}
// Protect real text and keep all source row IDs. Shift affected rows into the
// nearest open interval beside the anchor. An impossible fit is surfaced to
// the user rather than hiding the line or compressing it to a hairline.
function timelineWrap(items,anchor,scene,seam,wrap){
 const changed=new Map(),unresolved=new Set();
 const sep=pts(2.5)/scene.w,sy=pts(1.8)/scene.h,ar=scene.w/scene.h;
 const l=anchor.x-sep,r=anchor.x+anchor.w+sep,t=anchor.y-sy,b=anchor.y+anchor.h+sy;
 const known=items.filter(q=>(q.type==='text'||q.type==='image')&&!q.background&&q.role!=='accent'&&!q.generated&&q.opacity!==0);
 const boxes=known.map(q=>({q,...liveBox(q,ar)}));
 for(const rec of boxes){
  const {q,x,y,w,h}=rec;
  if(x>=r||x+w<=l||y>=b||y+h<=t)continue;
  if(!wrap||q.locked||q.manual||q.type!=='text'||q.angle||!w||!h||q.role==='folio'){
   unresolved.add(q);continue
  }
  const [clipX,,clipW]=q.clip||[0,0,1,1];
  let a=Math.max(clipX,.01),z=Math.min(clipX+clipW,.99);
  if(seam>0&&seam<1){
   if(x+w*.5<seam)z=Math.min(z,seam-.008);
   else a=Math.max(a,seam+.008)
  }
  for(const other of boxes){
   if(other===rec||other.y>=y+h*.85||other.y+other.h<=y+h*.15)continue;
   if(other.x+other.w<=x+.001)a=Math.max(a,other.x+other.w+sep);
   if(other.x>=x+w-.001)z=Math.min(z,other.x-sep)
  }
  const options=[[a,Math.min(z,l)],[Math.max(a,r),z]].map(([i,j])=>{
   const width=Math.min(w,j-i),start=clamp(x,i,j-width);
   return {width,start,cost:Math.abs(start-x)+3*(w-width)}
  }).filter(p=>p.width>w*.65).sort((u,v)=>u.cost-v.cost);
  if(!options.length){unresolved.add(q);continue}
  const {width,start}=options[0];
  changed.set(q,{...q,x:start,w:width,sx:(q.sx||1)*width/w});
  rec.x=start;rec.w=width
 }
 return {changed,unresolved}
}
function timelinePhotoProtected(u,id){
 if(!id)return false;
 return [u,...(spreadParts(u)||[])].some(item=>
  typeof isPinnedUid==='function'&&isPinnedUid(item,id)||item.objects?.some(o=>o.liveId===id))
}
function timelineScene(u,buf,scene,cfg=u?.timeline,side=null){
 if(!scene)return scene;
 // A pair made from two previously edited singles keeps both movements.
 // The chapter of the spread takes precedence if one is subsequently set.
 if(!cfg){
  for(const [j,leaf] of (u.prev||[]).entries())if(leaf.timeline)scene=timelineScene(u,buf,scene,leaf.timeline,j);
  return scene
 }
 const seam=u.spread?scene.fold||.5:0,origin=side===1?seam:0,span=side==null?1:side===0?seam:1-seam;
 const warnings=scene.timelineProblems||0;
 const {x,y,grain}=timelineSettingsAt(cfg,cfg.t);
 let items=scene.items.slice(),stock=scene.stock;
 if(grain>0&&u.s.graphics!==false&&!u.s.hideTexture){
  const layer={type:'image',x:origin,y:0,w:span,h:1,bitmap:timelineNoise(scene.w*span/scene.h),generated:'texture',background:true,opacity:grain*.0025};
  items.splice(items.findLastIndex(q=>q.background)+1,0,layer)
 }
 const a=cfg.anchor;
 if(a.kind==='none'||a.kind==='photo'&&timelinePhotoProtected(u,a.source))return {...scene,items};
 const im=a.kind==='photo'&&typeof assets!=='undefined'&&assets[a.asset];
 if(a.kind==='photo'&&!im||a.kind==='quote'&&!a.text.trim())return {...scene,items,timelineProblems:warnings+1};
 const width=pts(a.width)/scene.w;
 const w0=Math.min(.96*span,width),quote=im?null:timelineQuote(a,scene,w0);
 const h0=im?w0*scene.w/scene.h*(im.naturalHeight||im.height)/(im.naturalWidth||im.width):quote.h;
 const h=Math.min(h0,.96),w=w0*h/Math.max(h0,1e-10);
 const anchor={x:origin+.02*span+(.96*span-w)*x/100,y:.02+(.96-h)*y/100,w,h};
 const moved=im&&a.source?items.find(q=>q.uid===a.source&&q.type==='image'&&!q.locked&&!q.manual&&!q.timelineAnchor&&(side==null||q.side==null||q.side===side)):null;
 if(moved)items=items.filter(q=>q!==moved);
 const bounds=side==null?items:items.filter(q=>!q.timelineAnchor&&(q.side!=null?q.side===side:(q.x+q.w*.5<seam?0:1)===side));
 const {changed,unresolved}=timelineWrap(bounds,anchor,scene,seam,a.wrap);
 const group=[];
 if(im)group.push({type:'image',role:'anchor',timelineAnchor:true,...anchor,bitmap:im,...(moved?{uid:moved.uid,side:moved.side}:null)});
 else quote.rows.forEach((text,i)=>{
  if(!text)return;
  const line=layoutTextLine(text,{font:quote.font,size:quote.size,weight:quote.weight,color:a.color},scene,anchor.x,anchor.y+i*quote.lead,w,true,quote.measure);
  group.push({...line,type:'text',role:'anchor',timelineAnchor:true})
 });
 const updated=new Map();
 items=items.map(q=>{
  const p=changed.get(q);if(p?.uid)updated.set(p.uid,p);return p||q
 });
 if(moved)updated.set(moved.uid,group[0]);
 if(updated.size&&stock){
  const base=baseSize(u),[dx,dy,W,H]=containBox(base.w,base.h,scene.w,scene.h,u.s.fit==='cover'?'contain':u.s.fit);
  stock=stock.map(q=>{
   const p=updated.get(q.uid);
   if(!p)return q;
   const local=livePlace(p,-dx/W,-dy/H,scene.w/W,scene.h/H);
   return {...q,x:local.x,y:local.y,w:local.w,h:local.h,sx:local.sx,...(p.type==='image'?{bitmap:p.bitmap,clip:[0,0,1,1]}:{})}
  })
 }
 // In crowded layouts the original copy and locked items are kept above the
 // anchor. The collision count is visible in the preview.
 const front=q=>q.locked||q.manual||q.type==='text'&&q.role!=='accent';
 const insert=items.findIndex(front);
 items.splice(insert<0?items.length:insert,0,...group);
 return {...scene,items,stock,timelineProblems:warnings+unresolved.size,timelineBox:anchor}
}
