 // Separate the white paper from the ink for coloured and translucent
 // stock. Recombining over white recovers the same pixels, including edges.
 function separatePaper12(bitmap){
  const w=bitmap.width,h=bitmap.height,g=bitmap.getContext('2d');
  const chunk=Math.max(1,Math.floor(524288/w));
  for(let y=0;y<h;y+=chunk){
   const strip=g.getImageData(0,y,w,Math.min(h-y,chunk)),d=strip.data;
   for(let i=0;i<d.length;i+=4){
    const white=Math.min(d[i],d[i+1],d[i+2]);
    if(!white)continue;
    if(white===255){d[i+3]=0;continue}
    const factor=255/(255-white);
    d[i]=(d[i]-white)*factor;d[i+1]=(d[i+1]-white)*factor;d[i+2]=(d[i+2]-white)*factor;
    d[i+3]/=factor
   }
   g.putImageData(strip,0,y)
  }
 }
// Build graphic ornaments on empty paper. Text is passed as metadata,
// while the native images are placed independently in liveStock.
// A private drawing context records the display type as editable runs.
const liveOrnaments=(()=>{
 const whole=[0,0,1,1];
 function common(a,b){
  const x=Math.max(a[0],b[0]),y=Math.max(a[1],b[1]);
  return [x,y,Math.max(0,Math.min(a[0]+a[2],b[0]+b[2])-x),Math.max(0,Math.min(a[1]+a[3],b[1]+b[3])-y)]
 }
 function box(m,x,y,w,h,W,H){
  const a=m.a*w,b=m.b*w,c=m.c*h,d=m.d*h;
  return [(m.a*x+m.c*y+m.e+Math.min(0,a)+Math.min(0,c))/W,
   (m.b*x+m.d*y+m.f+Math.min(0,b)+Math.min(0,d))/H,(Math.abs(a)+Math.abs(c))/W,(Math.abs(b)+Math.abs(d))/H]
 }
 function ink(v){
  let c=String(v).toLowerCase().trim();
  if(c==='white')return ['#ffffff',1];
  if(/^#[\da-f]{3,4}$/.test(c))c='#'+[...c.slice(1)].map(i=>i+i).join('');
  if(/^#[\da-f]{6,8}$/.test(c))return [c.slice(0,7),c.length===9?parseInt(c.slice(7),16)/255:1];
  if(c.startsWith('rgb')){
   const nums=(c.match(/[\d.]+/g)||[]).map(Number);
   if(nums.length>=3)return ['#'+nums.slice(0,3).map(n=>Math.round(clamp(n,0,255)).toString(16).padStart(2,'0')).join(''),nums[3]??1]
  }
  return ['#161616',c==='transparent'?0:1]
 }
 function record(raw,s,id,runs,input){
  const W=raw.canvas.width,H=raw.canvas.height;
  const hooks={},stack=[];
  let clip=whole,rect=null,serial=0;
  const labels=new Set();
  function letter(stroked,txt,x,y,limit){
   const text=String(txt),key='orn-'+id+'-'+serial++;
   if(!text.trim()||!clip[2]||!clip[3]||raw.globalAlpha<.03)return;
   const m=raw.getTransform(),a=Math.hypot(m.a,m.b),b=Math.hypot(m.c,m.d);
   const size=+(raw.font.match(/([\d.]+)px/i)?.[1]||10),px=size*b/H;
   // The original diagonal composition includes tiny columns of print
   // as well as display type. Leave those lines individually editable.
   if(!(px>0&&px<4&&a>0))return;
   if(id===12?px<.002: px<.022||text.length>75||text.length>28&&px<.042)return;
   const [color,alpha]=ink(stroked?raw.strokeStyle:raw.fillStyle);
   const opacity=raw.globalAlpha*alpha;
   if(opacity<.025)return;
   const metric=raw.measureText(text);
   let tw=metric.width;
   if(limit>0)tw=Math.min(tw,limit);
   if(!(tw>0&&Number.isFinite(tw)))return;
   const align=raw.textAlign;
   if(align==='center')x-=tw/2;
   else if(align==='right'||align==='end')x-=tw;
   const base=raw.textBaseline;
   if(base!=='alphabetic'){
    raw.textBaseline='alphabetic';
    const plain=raw.measureText(text);
    raw.textBaseline=base;
    const adjust=plain.actualBoundingBoxAscent-metric.actualBoundingBoxAscent;
    y+=Number.isFinite(adjust)?adjust:size*(base==='top'?.8:base==='bottom'?-.2:.3)
   }
   const [,,w,h]=common(clip,box(m,x,y-size*.82,tw,size*1.055,W,H));
   if(w<.001||h<.001||w*h<(id===12?.000004:.00008))return;
   const origin=(m.a*x+m.c*y+m.e)/W,baseline=(m.b*x+m.d*y+m.f)/H;
   const angle=Math.atan2(m.b,m.a)*180/Math.PI;
   const family=raw.font.split(/[\d.]+px\s*/i).pop().split(',')[0].trim().replace(/["']/g,'');
   const weight=+(raw.font.match(/\b[1-9]00\b/)?.[0]||(/bold/.test(raw.font)?700:400));
   const headline=px>=.042;
   const face=headline&&s.applyHead?faceFor(s.headFamily,s.headWeight||weight):!headline&&s.applyBody?faceFor(s.bodyFamily,s.bodyWeight||weight):typeFiles.find(f=>f.alias===family&&f.weight===weight)||typeFiles.find(f=>f.alias===family)||faceFor(s.headFamily||'Onest',weight);
   const tracking=headline&&s.headSpace?s.headSpace:100*(parseFloat(raw.letterSpacing)||0)/size;
   const twEm=copyMeasure(face.family,face.weight,tracking)(text);
   const sx=tw*a/Math.max(.0001,twEm*size*b);
   if(!Number.isFinite(sx)||!Number.isFinite(origin+baseline))return;
   const label={type:'text',text,liveName:key,font:face.family,weight:face.weight,tracking,
    px,sx,color,angle,opacity,justify:false,x:origin,y:baseline-.82*px,
    baseline,w:tw*a/W,h:px*1.055};
   if(stroked)label.stroke=raw.lineWidth*Math.sqrt(a*b)/H;
   if(clip!==whole)label.clip=clip;
   // Discard identical passes (some plates double-print the same title).
   const tag=[text,stroked,color,origin.toFixed(5),baseline.toFixed(5),angle.toFixed(3),clip.join('/')].join('|');
   if(labels.has(tag))return;
   labels.add(tag);runs.push(label)
  }
  // On type-only pages V7 tore a photocopy into narrow strips. Reuse
  // the old crop matrices, but print the letters inside each cut as type.
  if(id===12&&!input.images.some(q=>q.w>.036&&q.h>.045)){
   let tile=0;
   const source=input.lines.map(q=>liveRun(q,s,{w:W,h:H},q.role||'body'));
   hooks.drawImage=(img,...a)=>{
    if(!(s.plateMask&2))raw.drawImage(img,...a);
    const count=tile++;
    if(a.length!==8||raw.globalAlpha<.06)return;
    const [sx,sy,sw,sh,x,y,w,h]=a;
    if(Math.min(sw,sh,w,h)<=0)return;
    const m=raw.getTransform(),cx=sx/img.width,cy=sy/img.height,cw=sw/img.width,ch=sh/img.height;
    const bound=common(clip,box(m,x,y,w,h,W,H));
    if(bound[2]*bound[3]<.00004)return;
    const xscale=w/cw,yscale=h/ch,scaleX=xscale*Math.hypot(m.a,m.b)/W,scaleY=yscale*Math.hypot(m.c,m.d)/H;
    const angle=Math.atan2(m.b,m.a)*180/Math.PI;
    for(let i=0;i<source.length;i++){
     const q=source[i];
     if(!q.text||q.x+q.w<=cx||q.x>=cx+cw||q.y>=cy+ch||q.y+q.h<=cy)continue;
     const xx=x+(q.x-cx)*xscale,yy=y+(q.baseline-cy)*yscale;
     const area=common(bound,box(m,xx,yy-.81*q.px*yscale,q.w*xscale,q.px*yscale,W,H));
     if(area[2]*area[3]<.000012)continue;
     const px=q.px*scaleY,baseline=(m.b*xx+m.d*yy+m.f)/H;
     runs.push({...q,type:'text',role:'accent',liveName:'tear-'+count+'-'+i,clip:bound,
      x:(m.a*xx+m.c*yy+m.e)/W,y:baseline-.82*px,w:q.w*scaleX,h:px*1.05,
      baseline,angle,px,sx:q.sx*scaleX/scaleY,color:s.inkArt||'#202022',
      opacity:.48*raw.globalAlpha,side:undefined,blockId:undefined,rowNo:undefined})
    }
   }
  }
  hooks.fillText=(...args)=>letter(false,...args);
  hooks.strokeText=(...args)=>letter(true,...args);
  hooks.save=()=>{stack.push(clip);raw.save()};
  hooks.restore=()=>{clip=stack.pop()||whole;raw.restore()};
  hooks.beginPath=()=>{rect=null;raw.beginPath()};
  hooks.rect=(x,y,w,h)=>{rect=box(raw.getTransform(),x,y,w,h,W,H);raw.rect(x,y,w,h)};
  hooks.clip=(...args)=>{if(rect)clip=common(clip,rect);raw.clip(...args)};
  // The old outline specimen included a field of microtext rasterised
  // into a glyph mask. Retain the real outline and the geometric rules.
  // The pen preset already has the original photos in the live layer.
  if(id===10||id===7)hooks.drawImage=()=>{};
  // Keep gathering the run geometry even when the underlying printed
  // decoration is off. The glyphs themselves are never filled here.
  if(s.plateMask&1)hooks.stroke=hooks.strokeRect=()=>{};
  if(s.plateMask&2){
   hooks.fill=hooks.fillRect=()=>{};
   if(!hooks.drawImage)hooks.drawImage=()=>{}
  }
  return new Proxy(raw,{
   get(g,k){if(hooks[k])return hooks[k];const v=g[k];return typeof v==='function'?(hooks[k]=v.bind(g)):v},
   set(g,k,v){g[k]=v;return true}
  })
 }
 function plate(input,s,id,level){
  const {width:W,height:H}=input.canvas;
  const bitmap=canvas(W,H),g=bitmap.getContext('2d'),items=[];
  g.fillStyle='#ffffff';g.fillRect(0,0,W,H);
  if(!id||!level||id===12&&s.variant)return {bitmap,items};
  const brush=record(g,s,id,items,input);
  if(id>=MAP_ID||level===1||id===7||id===12){
   renderStageTo(brush,input,s,id,level,{input})
  }else{
   // No 'remaining' blocks. The complete story is set precisely once by
   // the live compositor, including when strength is less than 100%.
   const plan=stagePlan(input,s,id);
   executeStage(roleContext(brush,s),input,plan,s,level,{omitRests:true})
  }
  if(REFS[id]?.[2]&&!s.inkArt&&!s.inkBody&&!s.inkHead){
   const tone=stageInk('#000000',REFS[id][2],clamp(level));
   tint(bitmap,tone);
   for(const t of items)t.color=ink(roleColour(t.color,tone))[0]
  }
  return {bitmap,items}
 }
 function mix(input,s,level){
  const z=clamp(s.mix/100),{width:W,height:H}=input.canvas;
  if(!z||z===1||!s.a||!s.b||s.a===s.b){
   return plate(input,s,!z?s.a:z===1?s.b:s.a||s.b,level)
  }
  const cross=s.method==='move';
  const a=plate(input,s,s.a,cross?level*(1-z):level);
  const b=plate(input,s,s.b,cross?level*z:level);
  const g=a.bitmap.getContext('2d');
  function clipped(list,part){
   return list.map(t=>({...t,clip:common(t.clip||whole,part)})).filter(t=>t.clip[2]&&t.clip[3])
  }
  g.save();
  if(s.method==='seam'){
   const k=1-z;g.beginPath();g.rect(k*W,0,z*W,H);g.clip();
   a.items=clipped(a.items,[0,0,k,1]);b.items=clipped(b.items,[k,0,z,1])
  }else if(s.method==='cut'){
   const rand=random32(s.seed+74),n=9;
   const slices=Array.from({length:n},()=>clamp((z-rand()*.63)/.37));
   g.beginPath();slices.forEach((fraction,i)=>{g.rect(0,i*H/n,W*fraction,H/n)});g.clip();
   const pick=t=>slices[clamp(Math.floor((t.y+t.h*.5)*n),0,n-1)]>t.x+t.w*.5;
   a.items=a.items.filter(t=>!pick(t));b.items=b.items.filter(pick)
  }else if(cross){g.globalCompositeOperation='multiply'}
  else{g.globalAlpha=z;a.items.forEach(t=>t.opacity*=1-z);b.items.forEach(t=>t.opacity*=z)}
  g.drawImage(b.bitmap,0,0);g.restore();
  return {bitmap:a.bitmap,items:a.items.concat(b.items)}
 }
 function privatePlate(input,setup,level,mask){
  const plate=mix(input,{...setup,plateMask:mask},level);
  let bitmap=plate.bitmap;
  if(mask!==7&&countOn(setup)){
   const settings=graphicEffects({...setup,on:{...setup.on},mask:null,protect:true},mask);
   // Preserve the print effects without ever baking lettering into them.
   for(const [key] of GROUPS[0][2])if(key!=='hand')settings.on[key]=false;
   for(const [key] of GROUPS[2][2])settings.on[key]=false;
   if(countOn(settings))bitmap=paint({...input,canvas:bitmap},settings)
  }
  if(setup.multiPlate12||setup.paper&&setup.paper!=='white')separatePaper12(bitmap);
  return {bitmap,items:plate.items,generated:mask&2?(mask&1?'texture':'marks'):'shapes'}
 }
 function replay(w,h,lines,setup,level){
  return mask=>{
   const c=canvas(w,h),g=c.getContext('2d');
   g.fillStyle='#fff';g.fillRect(0,0,w,h);
   const {bitmap,generated}=privatePlate({canvas:c,images:[],lines},setup,level,mask);
   return {bitmap,generated}
  }
 }
 return function liveOrnaments(source,s,u,edge){
  if(!s.power)return [];
  const level=stageAmount(s)*(s.layoutLevel||1),id=reflowId(s);
  if(id===12&&s.variant||!level||!id&&!countOn(s))return [];
  const classic=!s.variant&&(s.a===12&&s.mix<100||s.b===12&&s.mix>0);
  const ratio=source.canvas.width/source.canvas.height;
  const max=clamp(Math.round(edge||Math.max(source.canvas.width,source.canvas.height)),120,4800);
  const photo=canvas(max*Math.min(1,ratio),max*Math.min(1,1/ratio)),W=photo.width,H=photo.height,ctx=photo.getContext('2d');
  // The compositor places each real image once as its own movable object.
  const images=[];
  ctx.fillStyle='white';ctx.fillRect(0,0,W,H);
  const input={canvas:photo,images,lines:source.lines||[]};
  const seed=((s.seed||347)^Math.imul(s.variant||0,0x9e3779b9))>>>0;
  const setup={...s,read:classic?s.read:'on',seed,folio:s.folio||((u?.part?.i||0)+1)};
  const mask=graphicMask(s);
  const plate=privatePlate(input,setup,level,mask);
  const {bitmap,generated}=plate;
  rememberPlate(bitmap,mask,replay(W,H,input.lines,setup,level));
  const items=plate.items;
  if(!classic&&items.length>56){
   const rank=items.slice().sort((a,b)=>b.px-a.px);
   const largest=new Set(rank.slice(0,56));
   return [{type:'image',generated,printBacking:true,bitmap,x:0,y:0,w:1,h:1,background:true,separateArt:true},...items.filter(q=>largest.has(q))]
  }
  return [{type:'image',generated,printBacking:true,bitmap,x:0,y:0,w:1,h:1,background:true,separateArt:true},...items]
 }
})();
