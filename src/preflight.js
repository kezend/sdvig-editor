// Check only the objects actually reaching the requested trim. Scene positions
// are fractions of the *spread*, including when a single leaf is exported.
const pressInspect=(()=>{
 const eps=.00001, mm=25.4/72;
 const format=n=>String(+Number(n).toFixed(2)).replace('.',',');
 const label=text=>{
  const chars=Array.from(text.replace(/\s+/gu,' ').trim());
  return '«'+chars.slice(0,32).join('')+(chars.length>32?'…':'')+'»'
 };
 let fonts;
 function missing(q){
  if(typeof faceFor!=='function'||typeof onestVectorLayer!=='function')return;
  const face=faceFor(q.font,q.weight||400);
  if(!face?.id)return;
  // Use the exporter's own cmap. Its lookup never draws or embeds a font.
  fonts??=onestVectorLayer({context:{}});
  const text=q.text.replace(/[\s\p{Cc}\p{Cf}\uFE00-\uFE0F]/gu,'');
  if(!text||fonts.accepts(text,face.id))return;
  const absent=[];
  for(const c of new Set(text)){
   if(!fonts.accepts(c,face.id))absent.push(c);
   if(absent.length>=6)break
  }
  if(absent.length)return {family:face.family,signs:absent.join(' ')}
 }
 function bounds(q,W,H,size){
  // Rotation centres match vector.js. Text rotates around its baseline,
  // photographs about their centre. Only type uses approximate em bounds.
  const angle=(q.angle||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  const w=q.w*W,h=q.h*H;
  const x=size?q.x*W+c*w/2+s*.30*size:(q.x+q.w/2)*W;
  const y=size?(q.baseline??q.y+.82*size/H)*H+s*w/2-c*.30*size:(q.y+q.h/2)*H;
  const a=Math.abs(w)/2,b=size ? .52*size : Math.abs(h)/2;
  const dx=Math.abs(c)*a+Math.abs(s)*b,dy=Math.abs(s)*a+Math.abs(c)*b;
  return {l:x-dx,r:x+dx,t:y-dy,b:y+dy,x,y,a,h:b,c,s}
 }
 function intersects(p,r){
  if(p.l>=r.r-eps||p.r<=r.l+eps||p.t>=r.b-eps||p.b<=r.t+eps)return false;
  // Check the other two separating axes for diagonally placed elements.
  const dx=(r.l+r.r)/2-p.x,dy=(r.t+r.b)/2-p.y,w=(r.r-r.l)/2,h=(r.b-r.t)/2;
  return Math.abs(dx*p.c+dy*p.s)<p.a+w*Math.abs(p.c)+h*Math.abs(p.s)-eps&&
         Math.abs(dy*p.c-dx*p.s)<p.h+w*Math.abs(p.s)+h*Math.abs(p.c)-eps
 }
 function inspect(scene,box,cfg={}){
  if(!scene?.items||!box)return [];
  const W=scene.w,H=scene.h,L=box.offset||0,R=L+box.width,B=box.height;
  const safe=box.safe||{},minPt=cfg.minPt??7,minPpi=cfg.minPpi??300;
  const hits=new Map();
  function hit(code,q,score,description,severity='warn'){
   const prev=hits.get(code),count=(prev?.count||0)+1;
   if(prev&&prev.score>=score){prev.count=count;return}
   hits.set(code,{code,description,severity,count,score,uid:q.uid,
    example:q.type==='text'?label(q.text):''})
  }
  // Read the logical order, not an x/y sort across independent columns.
  const nextRow=new Map(),previous=new Map();
  for(const q of scene.items){
   if(q?.type!=='text'||q.role==='accent'||q.generated||q.opacity===0||!q.text?.trim())continue;
   if(q.blockId==null||q.rowNo==null)continue;
   const block=q.uid?.includes('@text.')?q.uid.slice(0,q.uid.lastIndexOf('.')):String(q.side)+'/'+q.blockId;
   const prev=previous.get(block);
   if(prev&&prev.rowNo<q.rowNo)nextRow.set(prev,q);
   previous.set(block,q)
  }
  for(const q of scene.items){
   if(!q||q.opacity===0||q.background||q.generated)continue;
   const type=q.type==='text';
   if(type?(q.role==='accent'||!q.text?.trim()):q.type!=='image')continue;
   const [x,y,w,h]=q.clip||[0,0,1,1];
   const cut={l:Math.max(L,x*W),r:Math.min(R,(x+w)*W),t:Math.max(0,y*H),b:Math.min(B,(y+h)*H)};
   if(cut.r-cut.l<=eps||cut.b-cut.t<=eps)continue;
   const size=type?(q.px||q.fontSize||q.h/1.055)*H:0;
   const p=bounds(q,W,H,size);
   const visible=intersects(p,cut);
   if(!visible){
    // A hidden half of a split object is not a defect on its neighbour.
    // Still flag a line dragged completely off the outside of the sheet.
    if(type&&((p.r<=0&&L<=eps)||(p.l>=W&&R>=W-eps)||
       ((p.b<=0||p.t>=H)&&p.r>L&&p.l<R)))
     hit('trim',q,Infinity,'Текст за обрезом','error');
    continue
   }
   if(!type){
    const bw=q.bitmap?.naturalWidth||q.bitmap?.width,bh=q.bitmap?.naturalHeight||q.bitmap?.height;
    if(!bw||!bh){hit('image',q,0,'Нет данных изображения','error');continue}
    // At a fold, clipping halves the visible pixels AND the physical width.
    // Divide by the full unrotated placement, never by the clipped envelope.
    const ppi=Math.min(bw*72/(q.w*W),bh*72/(q.h*H));
    if(ppi+eps<minPpi)hit('ppi',q,-ppi,'Разрешение '+format(ppi)+' ppi при минимуме '+format(minPpi)+' ppi');
    continue
   }
   const gaps=[p.l-L,R-p.r,p.t,B-p.b],overflow=-Math.min(...gaps);
   // Allow for small optical overhangs and rounding in the source metrics.
   if(overflow>.25)hit('trim',q,overflow,'Текст за обрезом · примерно '+format(overflow*mm)+' мм','error');
   else if(Math.max(cut.l-p.l,p.r-cut.r,cut.t-p.t,p.b-cut.b)>.25){
    hit('clip',q,0,'Рамка может обрезать текст');
   }else{
    const limits=[safe.left||0,safe.right||0,safe.top||0,safe.bottom||0];
    const delta=limits.map((n,i)=>n>0?n-gaps[i]:0),most=Math.max(...delta);
    if(most>eps){
     const i=delta.indexOf(most);
     const edges=['слева','справа','сверху','снизу'];
     hit('safe',q,most,'Отступ '+edges[i]+' '+format(Math.max(0,gaps[i])*mm)+' мм вместо '+format(limits[i]*mm)+' мм')
    }
   }
   if(size+eps<minPt)hit('small',q,-size,'Кегль '+format(size)+' пт при минимуме '+format(minPt)+' пт');
   const next=nextRow.get(q);
   if(next&&typeof glueLead==='function'){
    const last=q.text.trim().split(/\s+/u).at(-1);
    if(glueLead(last)||/^[—–―](?:\s|$)/u.test(next.text.trim())){
     hit('hanging',q,0,'Короткое слово или тире на разрыве строки. Включи «Без висячих» и проверь ширину колонки')
    }
   }
   if(q.variableContrast)hit('contrast',q,0,'Под текстом есть светлые и тёмные участки. Проверь цвет букв или верни подложку');
   if(q.readForm&&q.sx>0&&q.sx<.84)hit('squeeze',q,-q.sx,'Строка сжата до '+format(100*q.sx)+'%. Расширь колонку или снизь кегль');
   if(next&&(q.readForm&&next.readForm||q.pointSized13||next.pointSized13)&&q.frameNo===next.frameNo&&next.y>=q.y&&
    next.y+.1/H<q.y+q.h&&q.x+q.w>next.x&&q.x<next.x+next.w)
    hit('overprint',q,q.y+q.h-next.y,'Наложение строк. Увеличь интерлиньяж','error');
   const fallback=missing(q);
   if(fallback)hit('glyph',q,0,'В '+fallback.family+' нет знаков «'+fallback.signs+'». Проверь замену в PDF')
  }
  return [...hits.values()].sort((a,b)=>Number(b.severity==='error')-Number(a.severity==='error'))
   .map(({code,description,severity,count,uid,example})=>({
    code,severity,...(uid?{uid}:{}),message:description+(count>1?' · '+(example?'строк ':'изображений ')+count:'')+(example?' · '+example:'')
   }))
 }
 return inspect
})();
