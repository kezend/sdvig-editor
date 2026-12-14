const REFS=[
 ['Оригинал',{}],
 ['Афиша',{play:84}],
 ['Бессонница',{sleep:78}],
 ['Атлас',{press:84}],
 ['Маршрут',{path:79},'#8567a5'],
 ['Кадры',{chain:87}],
 ['Орбита',{radial:83}],
 ['От руки',{hand:85}],
 ['На полях',{margin:87}],
 ['Образец',{specimen:80}],
 ['Контур',{outline:87}],
 ['Обтекание',{wrap:86}]
];
const fresh=(v={},seed=347)=>({...typeDefaults,power:100,seed,v:{...v},on:Object.fromEntries(Object.keys(v).map(k=>[k,true])),a:0,b:1,mix:0,method:'move',mask:null,paper:'white',show:32,back:-1,ink:'',tone:'#efe8d9',fit:'contain',size:null,flow:"preset",keep:false,noDup:false,glue:null,inkHead:'',inkBody:'',inkArt:'',headSpace:0,applyHead:false,applyBody:false,style:-1,edition:-1,series:false,read:'auto',syncSize:true,bodyPt:13,lead:124,placement:'auto'});
const clone=o=>o===undefined?o:JSON.parse(JSON.stringify(o));
const mm=n=>Math.round(n*25.4/72*100)/100;
const pts=n=>n*72/25.4;
const eff=s=>!!s.stack?.length||!!s.parts12||s.power>0&&(s.variant||readingOn(s)||Object.keys(s.on).some(k=>s.on[k]&&s.v[k])||s.a&&s.mix<100||s.b&&s.mix>0);
const changed=u=>!!(hasPersonalDesign(u)||hasLineTools(u)||u.work11?.art||u.work11?.mount?.length||u.prev?.some(c=>c.work11?.mount?.length)||u.alt||u.proType||u.smart||(u.prev||u.halves)?.some(c=>c.smart||c.alt||c.proType)||u.part.special||u.right?.special||u.timeline||u.pins?.length||u.prev?.some(c=>c.special)||u.prev?.some(c=>!!c.s.variant)||hasSourceEdits(u)||eff(u.s)||u.s.size||u.s.ink||u.s.paper!=='white'||u.objects?.length||u.part.cut||spreadParts(u)?.some(c=>sideVisible(u,c)&&changed(c)));
const countOn=s=>Object.keys(s.on).filter(k=>s.on[k]&&PARAMS[k]).length;
const nextFrame=()=>new Promise(r=>requestAnimationFrame(()=>r()));
const PAGE_CACHE=new Map();
let docs=[],units=[],saved=[],index=0,demo=true;
let focusSide=null;
const current=()=>units[index],sideTarget=()=>focusSide==null?null:spreadParts(current())?.[focusSide],st=()=> (sideTarget()||current()).s;
const partKey=a=>a.special||[a.d,a.i,a.cut||''].join(':');
const originKey=u=>partKey(u.part)+(u.right?'+'+partKey(u.right):'');
function baseSize(u){
 let {w,h}=u.part;
 if(u.right)w+=u.right.w*h/u.right.h;
 return {w,h}
}
function dimensions(u){return u.s.size?{w:pts(u.s.size[0]),h:pts(u.s.size[1])}:baseSize(u)}
function containBox(w,h,ww,hh,fit){
 const sc=fit==='cover'?Math.max(ww/w,hh/h):Math.min(ww/w,hh/h);
 if(fit==='stretch')return [0,0,ww,hh];
 return [(ww-w*sc)*.5,(hh-h*sc)*.5,w*sc,h*sc]
}
function mapRegions(items,sx,sy,sw,sh,dx,dy,dw,dh){
 return items.flatMap(a=>{
  const x=Math.max(sx,a.x),y=Math.max(sy,a.y),r=Math.min(sx+sw,a.x+a.w),b=Math.min(sy+sh,a.y+a.h);
  if(r-x<1e-8||b-y<1e-8)return [];
  let bitmap=a.bitmap;
  if(bitmap&&(x-a.x>1e-6||y-a.y>1e-6||a.x+a.w-r>1e-6||a.y+a.h-b>1e-6)){
   const scaleX=bitmap.width/a.w,scaleY=bitmap.height/a.h;
   let left=(x-a.x)*scaleX,top=(y-a.y)*scaleY,width=(r-x)*scaleX,height=(b-y)*scaleY;
   if(a.native){
    // Round the two endpoints, not the extent. Both facing leaves must
    // cut the same source pixel edge, including an odd-width photograph.
    // PDF.js positions pass through float32 matrices. Keep a nominal
    // half pixel on the same side when the render DPI changes.
    const snap=(v,n)=>Math.min(n,Math.round(v+Math.min(.025,n*1e-6)));
    const right=snap(left+width,bitmap.width),bottom=snap(top+height,bitmap.height);
    left=Math.min(bitmap.width-1,snap(left,bitmap.width));top=Math.min(bitmap.height-1,snap(top,bitmap.height));
    width=Math.max(1,right-left);height=Math.max(1,bottom-top)
   }
   const part=canvas(Math.max(1,Math.round(width)),Math.max(1,Math.round(height)));
   const context=part.getContext('2d');
   if(a.native)context.imageSmoothingEnabled=false;
   context.drawImage(bitmap,left,top,width,height,0,0,part.width,part.height);
   if(a.native&&bitmap.originalPixels){
    const src=bitmap.originalPixels,rgba=new Uint8ClampedArray(width*height*4);
    for(let row=0;row<height;row++){
     const off=((row+top)*bitmap.width+left)*4;
     rgba.set(src.subarray(off,off+width*4),row*width*4)
    }
    Object.defineProperty(part,'originalPixels',{value:rgba})
   }
   bitmap=part
  }
  return [{...a,...(bitmap?{bitmap}:{}),x:dx+(x-sx)*dw/sw,y:dy+(y-sy)*dh/sh,w:(r-x)*dw/sw,h:(b-y)*dh/sh}]
 })
}
async function raw(u,edge,options={}){
 const sources=options.sourceDocs||docs;
 const {w,h}=baseSize(u),scale=edge/Math.max(w,h),W=Math.round(w*scale),H=Math.round(h*scale);
 if(!u.right&&u.part.special){
  const c=canvas(W,H),g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,W,H);return {canvas:c,lines:[],images:[]}
 }
 if(!u.right&&!u.part.cut)return sources[u.part.d].pdf.render(u.part.i,clamp(Math.round(edge),2,6600),options);
 const result={canvas:canvas(W,H),lines:[],images:[]},g=result.canvas.getContext('2d');
 g.fillStyle='white';g.fillRect(0,0,W,H);
 const split=u.right?Math.round(W*u.part.w/w):W;
 for(const [a,x,dw] of [[u.part,0,split],[u.right,split,W-split]]){
  if(!a||a.special)continue;
  const pdf=sources[a.d].pdf;
  const base=await pdf.render(a.i,Math.max(2,Math.min(6600,Math.round(Math.max(dw*(a.cut?2:1),H)))),options);
  if(!a.cut&&!u.right)return base;
  let sx=a.cut==='R'?.5:0,sw=a.cut?.5:1;
  const c=base.canvas;
  g.drawImage(c,sx*c.width,0,c.width*sw,c.height,x,0,dw,H);
  if(base.artwork){
   result.artwork??=canvas(W,H);
   result.artwork.getContext('2d').drawImage(base.artwork,sx*c.width,0,c.width*sw,c.height,x,0,dw,H)
  }
  const left=a===u.right?gutter(u):0,width=u.right?(left?1-left:gutter(u)):1;
  for(let k of ['lines','images'])result[k].push(...mapRegions(base[k],sx,0,sw,1,left,0,width,1));
  c.width=c.height=1
 }
 return result;
}
function cachedRaw(u,edge){
 const key=originKey(u)+'@'+edge;
 if(PAGE_CACHE.has(key)){const old=PAGE_CACHE.get(key);PAGE_CACHE.delete(key);PAGE_CACHE.set(key,old)}else{
  if(PAGE_CACHE.size>=7)PAGE_CACHE.delete(PAGE_CACHE.keys().next().value);
  const job=raw(u,edge);
  PAGE_CACHE.set(key,job);job.catch(()=>{if(PAGE_CACHE.get(key)===job)PAGE_CACHE.delete(key)})
 }
 return PAGE_CACHE.get(key)
}
function backing(u,i){
 const n=u.s.back<0?(i+1<units.length?i+1:i-1):u.s.back;
 return units[n]||u
}
async function prepare(u,i,edge,high=false,options={}){
 const get=high||options.lossless?(a,e)=>raw(a,e,options):cachedRaw;
 const input=await get(u,edge);
 const under=(u.s.paper==='vellum'||spreadParts(u)?.some(c=>c.s.paper==='vellum'))?await get(backing(u,i),Math.min(2000,edge)):null;
 return {input,under,cache:new Map()}
}
function tint(c,ink){
 const g=c.getContext('2d');g.save();g.globalCompositeOperation='screen';g.fillStyle=ink;g.fillRect(0,0,c.width,c.height);g.restore()
}
function renderMaterial(buf,u,edge,out,original=false,clear=false){
 const s=u.s,{w,h}=dimensions(u),W=Math.max(1,Math.round(w*edge/Math.max(w,h))),H=Math.max(1,Math.round(h*edge/Math.max(w,h)));
 const d=out||canvas(W,H);
 if(d.width!==W)d.width=W;if(d.height!==H)d.height=H;
 const g=d.getContext('2d');g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-over';g.globalAlpha=1;
 const src=buf.input.canvas;
 let sheet=src;
 if(!original){
  if(buf.freeze&&buf.frozen)sheet=buf.frozen;else{
  const state={...s,folio:typeof pubNumber==='function'?pubNumber(u):s.folio||u.part.i+1,isSpread:u.spread,split:gutter(u)};
  sheet=composePage(buf,state);
  if(keepSource(s))sheet=warpPage(buf.input,state,u,sheet);
  if(s.mask){
   const {x,y,w,h,mode}=s.mask,c=canvas(src.width,src.height),ctx=c.getContext('2d');
   ctx.drawImage(sheet,0,0);ctx.beginPath();if(mode==='inside')ctx.rect(0,0,c.width,c.height);
   ctx.rect(x*c.width,y*c.height,w*c.width,h*c.height);ctx.clip('evenodd');ctx.drawImage(src,0,0);sheet=c
  }
  sheet=overlayLeaves(sheet,buf,u,clear);
  if(buf.freeze)buf.frozen=sheet;
  }
  if(u.objects?.length)sheet=window.drawObjects(sheet,projectEdits(buf,u).map((o,i)=>{
   o=personalObject(o,pageStyle(u,itemSide(u,o)).power);
   if(typeof edgeFree20==='function')o=edgeFree20(u,o,buf,i);
   const ink=o.kind==='text'?(o.size>.024?s.inkHead:s.inkBody):o.kind==='rect'?s.inkArt:'';
   return ink?{...o,color:ink}:o
  }),assets);
 }
 const pos=containBox(sheet.width,sheet.height,W,H,keepSource(s)&&s.fit==='cover'?'contain':s.fit);
 g.fillStyle='white';g.fillRect(0,0,W,H);
 if(original){g.drawImage(src,...pos);return d}
 if(s.paper==='cream'||s.paper==='color'){g.fillStyle=s.paper==='cream'?'#f3ecda':s.tone;g.fillRect(0,0,W,H)}
 if(s.paper==='vellum'&&buf.under&&!clear){
  const lower=buf.under.canvas;
  g.fillStyle='#f5f5eb';g.fillRect(0,0,W,H);g.globalAlpha=s.show/100;
  g.drawImage(lower,...containBox(lower.width,lower.height,W,H,'cover'));g.globalAlpha=1
 }
 if(s.ink&&!s.inkArt&&!s.inkBody&&!s.inkHead){
  const c=canvas(sheet.width,sheet.height);c.getContext('2d').drawImage(sheet,0,0);tint(c,s.ink);sheet=c
 }
 // Image-only pages and story mode use the canvas rather than live runs.
 const local=pageColor(u)||u.spread&&pageColor(u,1);
 const seam=Math.round(pos[0]+pos[2]*gutter(u));
 for(const j of local&&u.spread?[0,1]:[0]){
  const color=pageColor(u,j);
  g.save();
  if(local&&u.spread){
   g.beginPath();g.rect(j?seam:0,0,j?W-seam:seam,H);g.clip()
  }
  if(color){g.fillStyle=color;g.fillRect(0,0,W,H)}
  const dark=color?graphicLight(color)<.18:s.paper==='color'&&Number.parseInt(s.tone.slice(1,3),16)*.3+Number.parseInt(s.tone.slice(3,5),16)*.59+Number.parseInt(s.tone.slice(5,7),16)*.11<102;
  if(dark)g.filter='invert(1)';
  g.globalCompositeOperation=dark?'screen':'multiply';g.drawImage(sheet,...pos);
  g.restore()
 }
 if((local||s.paper!=='white')&&buf.input.images?.length&&
    !s.ink&&(keepSource(s)||!eff(s)))restoreStockPhotos(buf.input,u,g,sheet,pos);
 placeStories(buf,u,g,W,H);
 if(s.paper==='vellum'&&clear){
  const v=g.getImageData(0,0,W,H),a=v.data;
  for(let i=0;i<a.length;i+=4){let x=Math.min(a[i],a[i+1],a[i+2]),alpha=255-x;
   if(alpha){for(let j=i;j<i+3;j++)a[j]=(a[j]-x)*255/alpha}a[i+3]=alpha}
  g.putImageData(v,0,0)
 }
 return d
}
function jpegThumb(c,width=450,height=335){
 let z=Math.min(width/c.width,height/c.height,1),d=canvas(c.width*z,c.height*z);
 const g=d.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(c,0,0,d.width,d.height);return d.toDataURL('image/jpeg',.91)
}


// Side crops retain PDF text and image rectangles in leaf coordinates.
function spreadParts(u){return u.prev || (u.spread&&u.halves) || null}
function gutter(u){return u.right?u.part.w/baseSize(u).w:.5}
function leafBuffer(buf,u,j){
 const src=buf.input,split=gutter(u),x=j?split:0,w=j?1-split:split;
 const full=src.canvas,px=Math.round(full.width*split),left=j?px:0,wide=j?full.width-px:px;
 const key=j+'-'+px;
 buf.sides??={};
 if(buf.sides[key])return buf.sides[key];
 function cut(orig){
  if(!orig)return null;
  const c=orig.canvas,ww=Math.max(1,Math.round(c.width*(x+w))-Math.round(c.width*x)),d=canvas(ww,c.height);
  d.getContext('2d').drawImage(c,Math.round(c.width*x),0,ww,c.height,0,0,ww,c.height);
  const map=items=>mapRegions(items||[],x,0,w,1,0,0,1,1);
  let artwork;
  if(orig.artwork){
   artwork=canvas(ww,c.height);artwork.getContext('2d').drawImage(orig.artwork,Math.round(orig.artwork.width*x),0,Math.round(orig.artwork.width*w),orig.artwork.height,0,0,ww,c.height)
  }
  return {canvas:d,artwork,lines:map(orig.lines),images:map(orig.images),flow:orig.flow}
 }
 return buf.sides[key]={input:cut(src),under:cut(buf.under),cache:new Map(),printReady:buf.printReady}
}
function sideVisible(u,child){
 return !!child&&(child.local||(!u.s.series&&!eff(u.s)&&(eff(child.s)||child.s.size||child.s.paper!=='white'||child.s.ink||child.objects?.length)))
}
function overlayLeaves(sheet,buf,u,clear){
 const sides=spreadParts(u);
 if(!sides?.some(c=>sideVisible(u,c)))return sheet;
 const W=sheet.width,H=sheet.height,d=canvas(W,H),g=d.getContext('2d'),fold=Math.round(W*gutter(u));
 g.drawImage(sheet,0,0);
 sides.forEach((child,j)=>{
  if(!sideVisible(u,child))return;
  const w=j?W-fold:fold,x=j?fold:0,side=leafBuffer(buf,u,j);
  const im=material({...side,skipStories:true},child,Math.max(w,H),null,false,clear);
  g.clearRect(x,0,w,H);
  g.drawImage(im,x,0,w,H);
 });
 return d
}
