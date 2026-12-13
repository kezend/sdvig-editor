// Reference 0 is the starting layout. Its share sets the distance travelled
// along the other reference's path. No raw page is composited on top.
function stageAmount(s){
 const z=clamp(s.mix/100),a=s.a||0,b=s.b||0,p=clamp((s.power??100)/100,0,2);
 if(!a&&!b||!a&&!z||!b&&z===1)return p;
 return p*(a&&b?1:a?1-z:z)
}
function stageReadState(s){
 const id=s.a&&!s.b&&s.mix<100?s.a:s.b&&!s.a&&s.mix>0?s.b:0;
 return id?{...s,a:id,b:id,mix:0}:s
}
const phaseAt=(t,from,to)=>{const p=clamp((t-from)/(to-from));return p*p*(3-2*p)};
const stageLerp=(a,b,t)=>a+(b-a)*t;
function stageInk(a,b,t){
 if(t>=1||typeof b!=='string')return b;
 if(b==='white')b='#ffffff';if(b==='black')b='#000000';
 if(/^#[0-9a-f]{3}$/i.test(b))b='#'+[...b.slice(1)].map(i=>i+i).join('');
 if(!/^#[0-9a-f]{6}$/i.test(b))return b;
 return '#'+[1,3,5].map(i=>Math.round(stageLerp(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),t)).toString(16).padStart(2,'0')).join('')
}
function stageLayout(g,input,s,id){
 const {canvas:src,lines=[],images=[]}=input,seed=s.seed||347;
 if(id>=MAP_ID){pathPlate(g,input,s,1,id);return}
 if(id>=12){makePrint(g,src,lines,images,id-12,seed,s);return}
 const p=Object.fromEntries(Object.entries(REFS[id][1]).map(([k,v])=>[k,v/100]));
 p.protect=readingOn(s);
 const list=images.filter(i=>i.w>.013&&i.h>.013).sort((a,b)=>b.w*b.h-a.w*a.h);
 const fn=p.radial||p.press||p.margin||p.path?window.editorial:p.chain||p.play||p.sleep||p.hand?window.collage:window.specimen;
 g.save();try{fn(typeContext(g,s),src,lines,list,p,seed)}finally{g.restore()}
}
// Compile the template, including its clipping paths, once per source and
// set of fonts. Only the motion and the drawing are run for each slider tick.
function stagePlan(input,s,id){
 const src=input.canvas,W=src.width,H=src.height;
 const probe=canvas(2,2).getContext('2d'),tape=[],items=[],stack=[];
 const paints=new Set(['drawImage','fillText','strokeText','fillRect','strokeRect','clearRect','fill','stroke']);
 const query=new Set(['measureText','getTransform','getLineDash','isPointInPath','isPointInStroke','createPattern','createLinearGradient','createRadialGradient','createImageData','getImageData']);
 const measure=canvas(1,1).getContext('2d');
 let clip=0,path=null;
 const valid=q=>q&&q.w>0&&q.h>0&&isFinite(q.x+q.y+q.w+q.h);
 const norm=t=>String(t).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
 function mark(k,args){
  const m=probe.getTransform(),sx=Math.hypot(m.a,m.b),sy=Math.hypot(m.c,m.d);
  const op={k,args,m,sx,sy,clip,pos:items.length};
  let x=0,y=0,w=0,h=0;
  if(k.endsWith('Text')){
   const [str,tx,ty,limit]=args,z=probe.measureText(str);
   const size=+(probe.font.match(/([\d.]+)px/)?.[1]||10);
   const fit=limit>0?Math.min(1,limit/Math.max(.1,z.width)):1;
   x=tx-(z.actualBoundingBoxLeft||0)*fit;y=ty-(z.actualBoundingBoxAscent||size*.76);
   w=Math.max(.01,((z.actualBoundingBoxLeft||0)+(z.actualBoundingBoxRight||z.width))*fit);
   h=Math.max(.01,(z.actualBoundingBoxAscent||size*.76)+(z.actualBoundingBoxDescent||0));
   op.text=norm(str);op.ink=probe.fillStyle;op.type='text'
  }else if(k==='drawImage'){
   if(args.length===3){x=args[1];y=args[2];w=args[0].width;h=args[0].height}
   else [x,y,w,h]=args.slice(-4);
   op.type='image'
  }else if(k.endsWith('Rect')){[x,y,w,h]=args;op.type='rect';op.ink=probe.fillStyle}
  else {op.type='path';op.path=path}
  if(op.type!=='path'){
   op.x=x+w/2;op.y=y+h/2;op.w=Math.abs(w);op.h=Math.abs(h);
   op.X=m.a*op.x+m.c*op.y+m.e;op.Y=m.b*op.x+m.d*op.y+m.f;
   op.tw=sx*op.w;op.th=sy*op.h;op.area=op.tw*op.th/(W*H);
   op.bg=op.type==='rect'&&k==='fillRect'&&op.tw>=W*.998&&op.th>=H*.998&&Math.abs(op.X-W/2)<W*.05&&Math.abs(op.Y-H/2)<H*.05;
  }
  items.push(op);tape.push(op)
 }
 const hooks={};
 const recorder=new Proxy(probe,{
  get(g,k){
   if(k==='canvas')return src;
   const fn=g[k];if(typeof fn!=='function')return fn;
   if(hooks[k])return hooks[k];
   if(query.has(k))return hooks[k]=fn.bind(g);
   if(paints.has(k))return hooks[k]=(...args)=>mark(k,args);
   return hooks[k]=(...args)=>{
    if(k==='save')stack.push(clip);
    if(k==='restore')clip=stack.pop()||0;
    if(k==='clip')clip++;
    if(k==='beginPath')path={n:0};
    if(path&&['lineTo','moveTo','bezierCurveTo','quadraticCurveTo','rect','arc','ellipse'].includes(k)){
     const x=args[0],y=args[1];if(!path.n){path.x=x;path.y=y}
     path.n++;path.lastX=x;path.lastY=y
    }
    tape.push({k,args});if(!['beginPath','closePath','lineTo','moveTo','bezierCurveTo','quadraticCurveTo','rect','arc','ellipse','clip'].includes(k))return fn.apply(g,args)
   }
  },
  set(g,k,v){g[k]=v;tape.push({set:k,v});return true}
 });
 if(isFaultPage(input,s,id))window.stageFault(recorder,input,s,1);
 else stageLayout(recorder,input,s,id);
 const read=readingOn(s);
 const images=(input.images||[]).filter(q=>valid(q)&&q.w>.013&&q.h>.013).map(q=>({...q}));
 if(!images.length&&!input.lines?.length)images.push({x:0,y:0,w:1,h:1});
 const lines=(input.lines||[]).filter(q=>valid(q)&&q.text?.trim());
 const photoOps=items.filter(o=>o.type==='image'&&o.area>.003&&!o.clip&&!(id===10&&o.area>.9)).sort((a,b)=>b.area-a.area);
 const textOps=items.filter(o=>o.type==='text'&&o.text&&o.k==='fillText'&&!o.clip).sort((a,b)=>b.th-a.th);
 const setStart=(o,q)=>{o.start={x:(q.x+q.w*.5)*W,y:(q.y+q.h*.5)*H,w:q.w*W,h:q.h*H}};
 let free=photoOps.slice();
 for(const pic of images.sort((a,b)=>b.w*b.h-a.w*a.h)){
  if(!free.length)break;
  let best=-1,value=-Infinity;
  for(let j=0;j<free.length;j++){
   const o=free[j],a=o.args;
   const x=a.length===9?(a[1]+a[3]/2)/a[0].width:.5,y=a.length===9?(a[2]+a[4]/2)/a[0].height:.5;
   const score=Math.sqrt(o.area)-Math.abs(x-pic.x-pic.w/2)-Math.abs(y-pic.y-pic.h/2);
   if(score>value){value=score;best=j}
  }
  const o=free.splice(best,1)[0];setStart(o,pic);o.crop=pic;pic.used=true
 }
 const extra=[],words=new Map(),full=new Map();
 function add(map,key,q){if(!key)return;if(!map.has(key))map.set(key,[]);map.get(key).push(q)}
 // Reserve complete runs first. Subdivide only those original rows from
 // which a headline or initial is actually taken. Never repeat a source run.
 const rows=lines.map(l=>({l,key:norm(l.text),parts:[]}));
 if(!read){
  for(const row of rows)add(full,row.key,row);
  for(const o of textOps){
   const row=full.get(o.text)?.shift();if(!row)continue;
   row.used=true;setStart(o,row.l);o.start.h*=.8;
  }
  const candidates=new Set(textOps.filter(o=>!o.start&&o.th>H*.017&&o.text.length>=2).map(o=>o.text));
  for(const row of rows){
   if(row.used)continue;
   const l=row.l,parts=Array.from(l.text.matchAll(/\S+/gu));
   if(!parts.some(m=>candidates.has(norm(m[0]))))continue;
   measure.font=fontCSS(faceFor('Onest',l.bold?600:400),60);
   const space=measure.measureText(' ').width;
   let length=0;for(const m of parts){
    const w=measure.measureText(m[0]).width;
    row.parts.push({text:m[0],x:length,w});length+=w+space
   }
   length=Math.max(1,length-space);
   for(const q of row.parts){q.x=l.x+q.x*l.w/length;q.w*=l.w/length;q.y=l.y;q.h=l.h;q.bold=l.bold;add(words,norm(q.text),q)}
  }
  for(const o of textOps){
   if(o.start||o.th<H*.017)continue;
   const part=words.get(o.text)?.shift();if(!part)continue;
   part.used=true;setStart(o,part);o.start.h*=.8
  }
  for(const {l,used,parts} of rows){
   if(used)continue;
   if(parts.some(p=>p.used))extra.push(...parts.filter(p=>!p.used));else extra.push(l)
  }
 }
 const anchors=textOps.filter(o=>o.X>0&&o.X<W&&o.Y>0&&o.Y<H).slice(0,160);
 const rests=extra.map(l=>{
  const x=(l.x+l.w/2)*W,y=(l.y+l.h/2)*H;
  let at=null,best=Infinity;
  for(const a of anchors){
   const d=Math.abs(x-a.X)/W+Math.abs(y-a.Y)/H*.67+(a.start?.h ? .03 : 0);
   if(d<best){best=d;at=a}
  }
  return {l,x,y,tx:at?.X??W*.5,ty:at?.Y??H*.5,tilt:at?Math.atan2(at.m.b,at.m.a):0}
 });
 const rng=random32((s.seed||347)+id*509);
 for(const o of items){
  o.r=rng();o.dir=rng()-.5;
  o.delay=o.start?0:o.type==='path'?.24+o.r*.32:o.type==='image'?.13+o.r*.35:o.type==='rect'?.09+o.r*.28:o.th>H*.04?.04+o.r*.19:.22+o.r*.39;
 }
 return {tape,rests,images:images.filter(p=>!p.used),items}
}

function executeStage(g,input,plan,s,level,opts={}){
 const src=input.canvas,W=src.width,H=src.height;
 const t=clamp(level),u=clamp(level-1),travel=t*(1.2-.2*t),lerp=stageLerp;
 let drawn=false;
 function remaining(){
  if(drawn)return;drawn=true;
  if(t>.985||opts.omitRests)return;
  g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';
  const base=plan.items.find(o=>o.bg&&o.ink!=='white'&&o.ink!=='#ffffff')?.ink;
  const rgb=parseInt(stageInk('#ffffff',base||'#ffffff',t).slice(1),16);
  g.fillStyle=((rgb>>16&255)*.299+(rgb>>8&255)*.587+(rgb&255)*.114)<125?'#f9f8f6':'#161616';
  g.textAlign='left';g.textBaseline='alphabetic';
  for(const q of plan.images){
   const width=q.w*W,height=q.h*H,dx=(q.x+q.w*.5)*W,dy=(q.y+q.h*.5)*H;
   const k=1-phaseAt(t,.22,.985);
   g.save();g.translate(lerp(dx,W*.5,t),lerp(dy,H*.5,t));g.rotate(t*(dx>W*.5?-.22:.22));
   g.drawImage(src,q.x*W,q.y*H,width,height,-width*k/2,-height*k/2,width*k,height*k);g.restore()
  }
  for(const row of plan.rests){
   const {l,x,y,tx,ty,tilt}=row,contract=phaseAt(t,.17+.18*l.y,.8+.18*l.y);
   if(contract>.9995)continue;
   const k=1-contract,sw=l.w*W*(1-.28*t)*k,sh=l.h*H*(1+t*.13)*Math.sqrt(k);
   g.save();g.translate(lerp(x,tx,travel),lerp(y,ty,travel));g.rotate(tilt*phaseAt(t,.05,.89));
   g.font=fontCSS(faceFor(l.h>.033?s.headFamily:s.bodyFamily,l.bold?650:400),80);
   const width=Math.max(.1,g.measureText(l.text).width);
   g.scale(sw/width,sh/80);g.fillText(l.text,-width/2,25);g.restore()
  }
  g.restore()
 }
 for(const o of plan.tape){
  if(o.set){g[o.set]=o.v;continue}
  const {k,args}=o;
  if(!o.type){if(k==='clip')remaining();g[k](...args);continue}
  if(o.bg){
   if(opts.noStock)continue;
   g.save();g.fillStyle=stageInk('#ffffff',g.fillStyle,t);g.fillRect(...args);g.restore();continue
  }
  remaining();
  const {m,r,dir}=o,match=opts.paired?.get(o),share=opts.share??1;
  if(match&&opts.noStock)continue;
  const weight=match?1:share;
  const p=o.start?travel:phaseAt(t,o.delay,1);
  if(p<=0)continue;
  if(o.type==='path'){
   if(t<1&&o.path&&o.path.n===2&&k==='stroke'){
    const {x,y,lastX,lastY}=o.path,distance=Math.hypot(lastX-x,lastY-y);
    if(distance>0&&isFinite(distance)){
     g.save();g.setLineDash([distance*p*weight,distance+1]);g.lineWidth*=.4+.6*p;g.stroke(...args);g.restore();continue
    }
   }
   if(k==='stroke'){g.save();g.lineWidth*=p*(1+u*1.4)*weight;g.stroke(...args);g.restore()}
   else if(p*weight>.13)g[k](...args);
   continue
  }
  if(!(o.tw>.001&&o.th>.001))continue;
  const start=o.start,ix=match?lerp(match.X,o.X,share):o.X,iy=match?lerp(match.Y,o.Y,share):o.Y;
  let x=ix,y=iy,ax=m.a,ay=m.b,bx=m.c,by=m.d;
  if(start){
   x=lerp(start.x,ix,p);y=lerp(start.y,iy,p);
   // Interpolate the two axes in polar coordinates so a 90° turn never collapses.
   const theta=Math.atan2(m.b,m.a),shear=Math.atan2(-m.c,m.d);
   const a=theta*p,b=(shear+2*Math.PI*Math.round((theta-shear)/(2*Math.PI)))*p;
   const sx=lerp(start.w/o.w,o.sx,p),sy=lerp(start.h/o.h,o.sy,p);
   ax=Math.cos(a)*sx;ay=Math.sin(a)*sx;bx=-Math.sin(b)*sy;by=Math.cos(b)*sy
  }else{
   const scaleX=p,scaleY=o.type==='rect'||o.type==='image'?Math.sqrt(p):p*(1.5-.5*p);
   ax*=scaleX;ay*=scaleX;bx*=scaleY;by*=scaleY;
   x+=dir*W*.109*(1-p);y+=(.5-r)*H*.092*(1-p)
  }
  if(share<1){
   const blend=match?1-share:0;
   const kx=match?lerp(1,match.tw/o.tw,p*blend):start&&!opts.noStock?lerp(1,share,p):share;
   const ky=match?lerp(1,match.th/o.th,p*blend):Math.sqrt(kx);
   ax*=kx;ay*=kx;bx*=ky;by*=ky
  }
  if(u){
   const large=o.th/H>.04||o.type==='image';
   const angle=u*dir*(large?.36:.14),c=Math.cos(angle),sn=Math.sin(angle),zx=1+u*(large?.47:.19),zy=1+u*(large?.24:.11);
   x+=u*((ix-W*.5)*.07+dir*W*(large?.128:.045));y+=u*((iy-H*.5)*.06+(r-.5)*H*(large?.11:.019));
   [ax,ay,bx,by]=[(ax*c-ay*sn)*zx,(ay*c+ax*sn)*zx,(bx*c-by*sn)*zy,(by*c+bx*sn)*zy]
  }
  g.save();
  g.setTransform(ax,ay,bx,by,x-ax*o.x-bx*o.y,y-ay*o.x-by*o.y);
  if(o.type==='text'&&start&&t<1)g.fillStyle=stageInk('#171717',g.fillStyle,phaseAt(t,0,.84));
  if(o.crop&&t<1){
   const img=args[0],q=o.crop,sw=img.width,sh=img.height;
   const crop=args.length===9?args.slice(1,5):[0,0,sw,sh],dest=args.length===3?[args[1],args[2],sw,sh]:args.slice(-4);
   const f=[q.x*sw,q.y*sh,q.w*sw,q.h*sh].map((v,i)=>lerp(v,crop[i],p));
   g.drawImage(img,...f,...dest)
  }else g[k](...args);
  g.restore()
 }
 remaining()
}
function stageKey(s,id){
 return JSON.stringify([id,s.seed,s.spot,s.density,s.headline,s.axis,s.applyHead,s.applyBody,...plateKeys.map(k=>s[k]),id>=MAP_ID?[s.folio,s.isSpread,...mapKeys.map(k=>s[k])]:0,readingOn(s),...typeKeys.map(k=>s[k])])
}
function cachedPlan(input,s,id,buf){
 if(!buf)return stagePlan(input,s,id);
 const key=stageKey(s,id),plans=buf.stagePlans??=new Map();
 if(plans.has(key))return plans.get(key);
 if(plans.size>=2)plans.delete(plans.keys().next().value);
 const p=stagePlan(input,s,id);plans.set(key,p);return p
}
function isFaultPage(input,s,id){
 return id===12&&!readingOn(s)&&input.lines?.length>0&&input.lines.length<=18&&!input.images?.some(q=>q.w>.05&&q.h>.05)
}
function renderStageTo(g,input,s,id,level,buf){
 const {canvas:src}=input;
 if(!id||level<=0){g.drawImage(src,0,0);return}
 g.save();
 try{
  g.fillStyle='#fff';g.fillRect(0,0,src.width,src.height);
  g=roleContext(g,s);
  if(id>=MAP_ID){pathPlate(typeContext(g,s,true),input,s,level,id);return}
  if(isFaultPage(input,s,id)){window.stageFault(g,input,s,level);return}
  if(id===7){
   g.drawImage(src,0,0);
   window.collage(typeContext(g,s),src,input.lines||[],input.images||[],{hand:level*.85},s.seed);return
  }
  if(level===1){stageLayout(g,input,s,id);return}
  executeStage(g,input,cachedPlan(input,s,id,buf),s,level)
 }finally{g.restore()}
}
function reference(buf,id,seed,s={},level=1){
 if(!id||!REFS[id]||!level)return buf.input.canvas;
 const state={...s,seed},key=stageKey(state,id),cache=buf.cache??=new Map();
 if(level===1&&cache.has(key))return cache.get(key);
 const im=buf.input.canvas,c=canvas(im.width,im.height);
 renderStageTo(c.getContext('2d'),buf.input,state,id,level,buf);
 if(REFS[id][2]&&!s.inkArt&&!s.inkBody&&!s.inkHead)tint(c,stageInk('#000000',REFS[id][2],clamp(level)));
 if(level===1){
  if(cache.size>=3)cache.delete(cache.keys().next().value);
  cache.set(key,c)
 }
 return c
}

// For two designed references, pair corresponding items in reading order.
// Shared text and photos travel once, while new and retiring items unfold
// from their own anchors. The explicit cut, seam and overlay tools are separate.
function movePlans(g,input,s,level,buf){
 const a=cachedPlan(input,s,s.a,buf),b=cachedPlan(input,s,s.b,buf),z=s.mix/100;
 const keys=o=>o.start?'s'+[o.start.x,o.start.y].map(Math.round):o.text?'t'+o.text:null;
 const dest=new Map(),paired=new Map();
 for(const o of b.items){const key=keys(o);if(!key)continue;if(!dest.has(key))dest.set(key,[]);dest.get(key).push(o)}
 for(const o of a.items){const match=dest.get(keys(o))?.shift();if(match){paired.set(o,match);paired.set(match,o)}}
 const first=z<=.5?a:b,other=z<=.5?b:a,k=Math.min(z,1-z);
 g.save();g.fillStyle='#fff';g.fillRect(0,0,input.canvas.width,input.canvas.height);
 executeStage(g,input,first,s,level,{paired,share:1-k});
 executeStage(g,input,other,s,level,{paired,share:k,noStock:true,omitRests:true});
 g.restore()
}
function mixBase(buf,s){
 const level=stageAmount(s),z=s.mix/100,raw=buf.input.canvas;
 if(!level||!s.a&&!s.b)return raw;
 if(!z||z===1||s.a===s.b||!s.a||!s.b){
  const id=z===1?s.b:!z?s.a:s.a||s.b;
  return reference(buf,id,s.seed,s,level)
 }
 const W=raw.width,H=raw.height,d=canvas(W,H),g=d.getContext('2d');
 if(pathShare(s)&&s.method==='move'){
  const a=reference(buf,s.a,s.seed,s,level*(1-z)),b=reference(buf,s.b,s.seed,s,level*z);
  // Two prints share the same paper, with a single moving source layer.
  g.drawImage(a,0,0);g.globalCompositeOperation='multiply';
  g.drawImage(b,0,0);return d
 }
 if(s.method==='move'&&s.a!==7&&s.b!==7){movePlans(g,buf.input,s,level,buf);return d}
 if(s.method==='move'){
  g.drawImage(reference(buf,s.a===7?s.b:s.a,s.seed,s,level*(s.a===7?z:1-z)),0,0);
  window.collage(typeContext(g,s),raw,buf.input.lines||[],buf.input.images||[],{hand:.85*level*(s.a===7?1-z:z)},s.seed);return d
 }
 const a=reference(buf,s.a,s.seed,s,level),b=reference(buf,s.b,s.seed,s,level);
 g.drawImage(a,0,0);
 if(s.method==='seam'){
  const split=Math.round(W*(1-z));if(split<W)g.drawImage(b,split,0,W-split,H,split,0,W-split,H)
 }else if(s.method==='cut'){
  const r=random32(s.seed+74),rows=13,cols=5;
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const x=W*i/cols,y=H*j/rows,w=W/cols,h=H/rows;
   const k=clamp((z-r()*.67)/.33);if(k)g.drawImage(b,x,y,w*k,h,x,y,w*k+.4,h+.4)
  }
 }else{g.globalAlpha=z;g.drawImage(b,0,0);g.globalAlpha=1}
 return d
}
function layoutSettings(s){
 // A native draw moves the preset's own forms. Keep its references, ink,
 // effects and effective exposure intact. The classic pipeline reads a zero
 // variant; the separate key is transient and never enters a saved project.
 if(nativeFaultRoll(s))return {...s,faultKey:s.variant,variant:0};
 // Project a clean layout for this draw only. The actual recipe still
 // belongs to the page and is available to Undo and Restore.
 if(bookRoll(s))return {...s,bookPalette:s.bookPalette||[0,1].map(side=>s.palette12?.head||inks12(s,{side,spread:true,folio:side+2}).head),a:0,b:0,mix:0,on:{},v:{},keep:true,flow:'preset',mixLayers:null,channels12:false};
 let next=s;
 for(const [key] of GROUPS[0][2]){
  if(key==='hand'||!s.on[key]||!s.v[key])continue;
  const id=REFS.findIndex(([,r])=>r[key]);
  if(id<=0)continue;
  if(next===s)next={...s,on:{...s.on}};
  next.on[key]=false;
  const weight=clamp(s.v[key]/REFS[id][1][key],0,2);
  const oldId=next.mix===100||!next.a&&next.mix?next.b:next.a;
  if(!oldId||oldId===id){
   next.a=id;next.b=id;next.mix=0;next.layoutLevel=weight
  }else{
   next.a=oldId;next.b=id;next.mix=clamp(weight/(1+weight))*100;next.method='move';
   next.layoutLevel=Math.max(next.layoutLevel||0,weight)
  }
 }
 return next
}
function composePage(buf,s){
 if(!s.power)return buf.input.canvas;
 const setup=layoutSettings(s);
 let layer=mixBase(buf,setup===s?s:{...setup,power:Math.min(200,s.power*setup.layoutLevel)});
 // If the only layout operation is text flow, remove the old PDF ink
 // from its original boxes before putting down the travelling paragraphs.
 if(layer===buf.input.canvas&&readingOn(s)&&!keepSource(s)&&buf.input.lines?.length){
  if(!buf.blankText){
   const {width:w,height:h}=layer,c=canvas(w,h),g=c.getContext('2d');
   g.drawImage(layer,0,0);g.fillStyle='#fff';
   for(const q of buf.input.lines)if(q.text?.trim())g.fillRect(q.x*w-.5,q.y*h-.5,q.w*w+1,q.h*h+1);
   buf.blankText=c
  }
  layer=buf.blankText
 }
 return countOn(setup)?paint({...buf.input,canvas:layer},{...setup,mask:null,protect:readingOn(s)}):layer
}

// Manual edits keep their local offset relative to the typeset word or photo.
// Store anchors at edit time only, so scrubbing and exporting are reversible.
function stageAnchor(s){
 const a=layoutSettings(s),z=a.mix/100;
 const id=(z>=.5?a.b:a.a)||((z>0&&z<1)?a.a||a.b:0);
 const level=eff(s)?stageAmount(a)*(a.layoutLevel||1):0;
 return {id,level,signature:[a.a,a.b,a.mix,a.seed,a.method,s.power,s.variant,s.headWord].join('/')}
}
function projectEdits(buf,u,available){
 const head=stageAnchor(u.s);
 let targets=available,stock;
 const norm=str=>String(str||'').toLowerCase().trim().replace(/\s+/g,' ');
 const centre=(a,key,sz)=>a[key]+a[sz]*.5;
 return u.objects.map(o=>{
  if(o.liveId){
   stock??=composeBeforeMoves15(u,buf)?.stock||[];
   const page=baseSize(u),src=stock.find(q=>q.uid===o.liveId);
   return {...liveFollowObject(o,src,page.w/page.h),anchor:head}
  }
  const start=o.anchor;
  if(!o.follow||!start||!Number.isFinite(start.level)||start.signature===head.signature)return o;
  const t=head.level-start.level;
  const image=o.kind==='image',a=o.source;
  if(a&&o.origin){
   targets??=keepSource(u.s)?warpRegions(buf.input,u.s,u):traceObjects(buf.input,{...u.s,size:null,fit:'contain'});
   let q=null,score=Infinity;
   for(const r of targets){
    if(r.type!==o.origin.kind||r.stroke)continue;
    let d=Math.abs(r.x-a.x)+Math.abs(r.y-a.y);
    if(r.type==='text'){
     if(norm(r.text)!==norm(o.origin.text))continue
    }else if(o.origin.crop&&r.crop){
     const diff=['x','y','w','h'].reduce((v,k)=>v+Math.abs(o.origin.crop[k]-r.crop[k]),0);
     if(diff>1.5)continue;d+=diff*1.7
    }
    d+=.15*Math.abs(Math.log(r.h/a.h));
    if(d<score){score=d;q=r}
   }
   if(q&&q.w>0&&q.h>0){
    const sx=clamp(q.w/a.w,.18,5),sy=clamp(q.h/a.h,.18,5);
    return {...o,source:{x:q.x,y:q.y,w:q.w,h:q.h},x:q.x+(o.x-a.x)*sx,y:q.y+(o.y-a.y)*sy,
     w:clamp(o.w*sx,.001,5),h:clamp(o.h*sy,.001,5),size:o.size*sy,
     baseAngle:q.angle||0,uw:q.uw,uh:q.uh,
     angle:o.angle+(o.rewrite?(q.angle||0)-(o.baseAngle||0):0),anchor:head}
   }
   // A row may have been split into separate glyphs. Never knock out
   // unrelated content when its source is no longer identifiable.
   if(!o.rewrite&&!o.asset)return {...o,erase:'none',anchor:head}
  }
  if(!t)return o;
  const id=head.id||start.id||0,r=centre(o,'x','w'),v=centre(o,'y','h');
  const turns=id===6||id===30?48:id===12?0:(id*13%25)-12;
  const d=image?.12:.24,k=(1+d*head.level)/(1+d*start.level),rad=turns*t*Math.PI/180;
  const x=.5+Math.cos(rad)*(r-.5)-Math.sin(rad)*(v-.5)+Math.sin(id*4.1)*t*.072;
  const y=.5+Math.cos(rad)*(v-.5)+Math.sin(rad)*(r-.5)+Math.cos(id*3.3)*t*.078;
  const w=o.w*k,h=o.h*k;
  return {...o,anchor:head,x:clamp(x-w/2,-.47*w,1-.53*w),y:clamp(y-h/2,-.47*h,1-.53*h),w,h,size:o.size*k,angle:o.angle+turns*t,
   ...(a&&o.origin?{erase:'none'}:{})}
 })
}
