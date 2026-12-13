// Linked frames are solved in physical points. They never depend on the
// preview bitmap's resolution. Side ownership and block IDs survive reflow.
const smartPairs=[
 ['textPhoto','Текст и фото',false],['textArt','Текст и графика',true],
 ['textHead','Текст и заголовки',false],['headPhoto','Заголовки и фото',false],
 ['headArt','Заголовки и графика',true],['photoArt','Фото и графика',true],
 ['photoPhoto','Два фото',false],['headHead','Два заголовка',false]
];
function readSmart(input){
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const safe=(v,d,a,b)=>Number.isFinite(v)?clamp(v,a,b):d;
 const cfg={mode:['repair','columns','frames'].includes(input.mode)?input.mode:'repair',
  min:safe(input.min,10,5,36),lead:safe(input.lead,126,108,190),
  margin:safe(input.margin,9,0,60),gap:safe(input.gap,3,0,20),gutter:safe(input.gutter,5,0,30),
  columns:Math.round(safe(input.columns,0,0,5)),contrast:safe(input.contrast,4.5,1,15),
  balance:input.balance!==false,shield:input.shield!==false,
  allow:Object.fromEntries(smartPairs.map(([k,_,d])=>[k,typeof input.allow?.[k]==='boolean'?input.allow[k]:d]))};
 const ok=f=>Array.isArray(f)&&f.length===4&&f.every(Number.isFinite);
 cfg.frames=Array.isArray(input.frames)?input.frames.filter(ok).slice(0,10).map(([x,y,w,h])=>{
  x=clamp(x,0,96);y=clamp(y,0,96);return [x,y,clamp(w,4,100-x),clamp(h,4,100-y)]
 }):[];
 if(!cfg.frames.length)cfg.frames=[[0,0,47,100],[53,0,47,100]];
 return cfg
}
function smartEnabled(u){return !!(u.smart||(u.prev||u.halves)?.some(c=>c.smart))}
function smartScene(u,buf,scene){
 if(!scene||u.special||!smartEnabled(u))return scene;
 const W=scene.w,H=scene.h,aspect=W/H;
 const report={issues:[],overflow:0,fixed:0,reflow:0,guarded:0,shifted:0,blocks:0,frames:[],min:Infinity,low:0};
 let items=scene.items.slice();
 const fold=u.spread?scene.fold||.5:0;
 const changes=new Map();
 const changed=new Map();
 const box=q=>{
  const b=liveCropBox(q,aspect);
  if(q.type==='image'&&q.angle){
   const t=q.angle*Math.PI/180,c=Math.abs(Math.cos(t)),s=Math.abs(Math.sin(t));
   const w=b.w*W,h=b.h*H,dx=(w*c+h*s-w)/2,dy=(h*c+w*s-h)/2;
   return {l:b.x*W-dx,t:b.y*H-dy,r:(b.x+b.w)*W+dx,b:(b.y+b.h)*H+dy}
  }
  return {l:b.x*W,t:b.y*H,r:(b.x+b.w)*W,b:(b.y+b.h)*H}
 };
 const overlap=(a,b,pad=0)=>a.l<b.r+pad-.001&&a.r>b.l-pad+.001&&a.t<b.b+pad-.001&&a.b>b.t-pad+.001;
 const inside=(r,f,eps=.01)=>r.l>=f.l-eps&&r.r<=f.r+eps&&r.t>=f.t-eps&&r.b<=f.b+eps;
 const uidOf=q=>q.uid?.replace(/\.\d+$/u,'.')||'';
 // In a one-sheet spread the preset may have moved a whole paragraph
 // across the spine. Use its visible position, keeping its rows together.
 const placement=new Map();
 const partial=fold&&!u.smart&&!!(u.prev||u.halves)?.[0]?.smart!==!!(u.prev||u.halves)?.[1]?.smart;
 const spansSpine=new Set();
 if(fold)for(const q of items){
  if(!q.uid||!['text','image'].includes(q.type)||q.role==='accent')continue;
  const k=q.type==='text'?uidOf(q):q.uid,r=box(q);
  const a=placement.get(k)||{l:r.l,r:r.r};
  a.l=Math.min(a.l,r.l);a.r=Math.max(a.r,r.r);placement.set(k,a);
  if(partial&&a.l<fold*W-.01&&a.r>fold*W+.01)spansSpine.add(k)
 }
 const sideOf=q=>{
  if(!fold)return 0;
  if(u.prev&&q.side!=null)return q.side;
  const r=placement.get(q.type==='text'?uidOf(q):q.uid);
  return r?+(r.l+r.r>=2*fold*W):+(q.x+q.w*.5>=fold)
 };
 const role=q=>q.timelineAnchor||q.bookFurniture?'fixed':q.type==='text'?
   q.role==='accent'||q.uid?.includes('#')?'art':q.role==='head'?'head':q.role==='folio'?'fixed':'text':
   q.type==='image'&&(q.uid||q.manual)&&!q.background?'photo':'art';
 const median=a=>a.sort((x,y)=>x-y)[a.length>>1];
 const use=(q,repl)=>{
  changes.set(q,repl);
  if(q.uid)changed.set(q.uid,repl)
 };
 const sideOptions=[];

 const blocked=new Set(spansSpine);
 for(const q of scene.items)if(q.uid?.includes('@text.')&&(q.locked||q.manual||q.gaps&&Object.keys(q.gaps).length))blocked.add(uidOf(q));
 const editable=q=>q.uid?.includes('@text.')&&!blocked.has(uidOf(q))&&!q.locked&&!q.manual&&q.text?.trim()&&['text','head'].includes(role(q));
 for(const side of fold?[0,1]:[0]){
  const cfg=readSmart(u.smart||(u.prev||u.halves)?.[side]?.smart);
  const leaf=u.prev?.[side]||u;
  if(!cfg||leaf.special)continue;
  sideOptions[side]=cfg;
  const lo=side?fold*W:0,hi=!fold||side?W:fold*W,w=hi-lo;
  const pad=Math.min(pts(cfg.margin),w*.36,H*.36);
  const gutter=Math.min(pts(cfg.gutter),w*.08);
  const area={l:lo+pad,r:hi-pad,t:pad,b:H-pad},cut={l:lo,r:hi,t:0,b:H};
  const gap=pts(cfg.gap);
  const issue=(code,msg,n=1)=>{
   let e=report.issues.find(v=>v.side===side&&v.code===code);
   if(e)e.count+=n;
   else report.issues.push({side,code,count:n,message:msg})
  };
  const groups=new Map(),obstacles=[],photos=[];
  const conflicts=(a,b)=>{
   if(a==='fixed'||b==='fixed')return true;
   if(a===b)return !cfg.allow[a+(b==='text'?'Text':b==='head'?'Head':'Photo')];
   const order={text:0,head:1,photo:2,art:3};
   if(order[b]<order[a])[a,b]=[b,a];
   return !cfg.allow[a+b[0].toUpperCase()+b.slice(1)]
  };
  for(const q of items){
   if(q.opacity===0||q.generated==='texture'||q.type==='image'&&q.background)continue;
   const kind=role(q);
   if(q.type==='line'){
    if(cfg.allow.textArt&&cfg.allow.headArt&&cfg.allow.photoArt)continue;
    const line=q.points||[],stride=Math.max(1,Math.ceil(line.length/20)),stroke=(q.stroke||.001)*H*.5;
    for(let k=0;k<line.length-1;k+=stride){
     const a=line.slice(k,k+stride+1);
     const x=a.map(v=>v[0]*W),y=a.map(v=>v[1]*H);
     const r={l:Math.min(...x)-stroke,r:Math.max(...x)+stroke,t:Math.min(...y)-stroke,b:Math.max(...y)+stroke};
     if(overlap(r,area))obstacles.push({...r,kind:'art'})
    }
    continue
   }
   if(!Number.isFinite(q.x+q.y+q.w+q.h))continue;
   const r=box(q),here=sideOf(q)===side;
   if(here&&editable(q)){
    const key=uidOf(q);
    if(!groups.has(key))groups.set(key,{kind,key,rows:[],rects:[]});
    const v=groups.get(key);v.rows.push(q);v.rects.push(r);continue
   }
   if(!here&&editable(q)&&sideOptions[sideOf(q)]&&changes.has(q))continue;
   if(!overlap(r,cut)||r.r<=r.l||r.b<=r.t)continue;
   if(kind==='art'){
    // Paper and full-bleed plates affect contrast, not available space.
    if((r.r-r.l)*(r.b-r.t)>.68*w*H||q.type==='rect'&&inkHex(q.color)===inkHex(livePaper(u.s)))continue;
    if(cfg.allow.textArt&&cfg.allow.headArt&&cfg.allow.photoArt)continue
   }
   if(kind==='photo'&&here&&!q.manual&&!q.locked&&!q.timelineAnchor&&!spansSpine.has(q.uid)){photos.push({q,r});continue}
   if(here&&kind==='text'&&q.type==='text'&&q.px*H+.02<cfg.min)issue('fixed','Мелкий текст закреплён или изменён вручную');
   obstacles.push({...r,kind:here?kind:'fixed'})
  }
  const hits=(kind,r,arr,dist=0)=>arr.some(a=>conflicts(kind,a.kind)&&overlap(r,a,dist));
  for(const {q,r} of photos){
   let obstacle=r;
   if(hits('photo',r,obstacles)){
    const width=r.r-r.l,height=r.b-r.t;
    const candidates=[];
    const xs=[r.l,area.l,area.r-width],ys=[r.t,area.t,area.b-height];
    for(const block of obstacles.filter(a=>conflicts('photo',a.kind)).slice(0,30)){
     xs.push(block.r+gap,block.l-gap-width);ys.push(block.b+gap,block.t-gap-height)
    }
    for(const x of xs)for(const y of ys)if(x>=area.l&&x+width<=area.r+.01&&y>=area.t&&y+height<=area.b+.01)
      candidates.push({l:x,r:x+width,t:y,b:y+height,d:Math.abs(x-r.l)+Math.abs(y-r.t)});
    const best=candidates.sort((a,b)=>a.d-b.d).find(a=>!hits('photo',a,obstacles));
    if(best){
     const moved={...q,x:q.x+(best.l-r.l)/W,y:q.y+(best.t-r.t)/H,clip:[lo/W,0,w/W,1]};
     use(q,[moved]);obstacle=best;report.shifted++;report.fixed++
    }else issue('photo','Не хватило места для раздельного размещения фото')
   }
   obstacles.push({...obstacle,kind:'photo'})
  }
  const blocks=Array.from(groups.values());
  report.blocks+=blocks.length;
  const pool=[];
  for(const b of blocks){
   b.rows.sort((a,b)=>(a.rowNo||0)-(b.rowNo||0));
   b.first=b.rows[0];b.head=b.kind==='head';b.note=b.first.role==='note';
   b.text=joinBlockText(b.rows);
   b.tokens=takeWords(b.text,leaf.s.glue??u.s.glue);
   b.rects=b.rows.map(box);
   b.rect={l:Math.min(...b.rects.map(q=>q.l)),r:Math.max(...b.rects.map(q=>q.r)),t:Math.min(...b.rects.map(q=>q.t)),b:Math.max(...b.rects.map(q=>q.b))};
   b.scale=median(b.rows.map(q=>q.px*H));
   b.tracking=b.first.tracking||0;
   b.measure=copyMeasure(b.first.font,b.first.weight,b.tracking);
   b.bad=b.rows.some((q,i)=>{
    const r=b.rects[i],orig=liveBox(q,aspect);
    const full={l:orig.x*W,t:orig.y*H,r:(orig.x+orig.w)*W,b:(orig.y+orig.h)*H};
    const strip={...r,t:r.t+(r.b-r.t)*.1,b:r.b-(r.b-r.t)*.1};
    return !inside(full,cut,.25)||q.px*H+.01<cfg.min||r.r<=r.l||r.b<=r.t||Math.abs((r.r-r.l)-(full.r-full.l))>.35||
      !b.head&&(!inside(r,area,.5)||Math.abs(q.angle||0)>12||q.sx<.77)||
      hits(b.kind,strip,obstacles)
   });
   b.rects.forEach(r=>{
    const rec={...r,t:r.t+(r.b-r.t)*.105,b:r.b-(r.b-r.t)*.105};
    for(const a of pool)if(conflicts(b.kind,a.kind)&&overlap(rec,a)){
      // Preserve intentional display positions when the body can move.
      if(a.block===b||b.head===a.block.head)b.bad=a.block.bad=true;
      else (b.head?a.block:b).bad=true
    }
    pool.push({...rec,kind:b.kind,block:b})
   })
  }
  function framesFor(n){
   const span=area.r-area.l,depth=area.b-area.t;
   if(cfg.mode==='frames')return cfg.frames.map(([x,y,w,h])=>({l:area.l+span*x/100,t:area.t+depth*y/100,r:area.l+span*(x+w)/100,b:area.t+depth*(y+h)/100}));
   const width=(span-gutter*(n-1))/n;
   return Array.from({length:n},(_,i)=>({l:area.l+(width+gutter)*i,r:area.l+(width+gutter)*i+width,t:area.t,b:area.b}))
  }
  const preferred=clamp(median(blocks.filter(b=>!b.head&&!b.note).map(b=>b.scale))||leaf.s.bodyPt||12,cfg.min,Math.max(cfg.min,17));
  const auto=clamp(Math.round((area.r-area.l)/(preferred*22)),1,4);
  const frames=framesFor(cfg.columns||auto);
  if(!blocks.length||cfg.mode==='repair'&&!blocks.some(b=>b.bad)){
   report.frames.push(...frames.map(q=>({...q,side})));
   continue
  }
  function openBand(f,top,ht,kind,stops){
   const spans=[];
   for(const a of stops){
    if(!conflicts(kind,a.kind))continue;
    const extra=a.kind==='text'?1.2:gap;
    if(a.b+extra<=top||a.t-extra>=top+ht||f.l>=a.r+extra||f.r<=a.l-extra)continue;
    spans.push([a.l-extra,a.r+extra])
   }
   const bands=[];let pos=f.l;
   for(const [l,r] of spans.sort((a,b)=>a[0]-b[0])){
    if(l>pos)bands.push([pos,l]);pos=Math.max(pos,r)
   }
   if(f.r>pos)bands.push([pos,f.r]);
   return bands
  }
  function tryFlow(chosen,frames,stress=0,fill=1){
   const stops=obstacles.slice();
   for(const b of blocks)if(!chosen.has(b))for(const r of b.rects)stops.push({...r,kind:b.kind});
   let fi=0,top=frames[0].t;
   const sets=[];
   for(const b of blocks){
    if(!chosen.has(b))continue;
    const lines=[],first=b.first,head=b.head;
    const fallback=head?Math.min(44,preferred*2.1):preferred;
    const target=clamp(b.scale,cfg.min,Math.max(cfg.min,head?Math.max(fallback,Math.min(72,H*.068)):preferred*1.25));
    const pt=Math.max(cfg.min,target*(1-stress)+cfg.min*stress*(head?1.32:1));
    const ht=pt*1.06,step=pt*(head?1.105:cfg.lead/100);
    const st={...first,size:pt};
    const widows=head?1:clamp(u.lockBook?.widows||((typeof publication!=='undefined'&&publication.widows)||1),1,4);
    let n=0,segment=0,lastFrame=-1;
    if(top>frames[fi].t)top+=pt*(head?.7:.48);
    while(n<b.tokens.length){
     let f=frames[fi];
     if(!f)return null;
     const bottom=f.t+(f.b-f.t)*fill;
     if(top+ht>bottom+.01){
      if(++fi>=frames.length)return null;
      if(cfg.mode==='frames')for(const row of lines.slice(lastFrame<0?0:lines.length-segment))stops.push({...box(row),kind:b.kind});
      top=frames[fi].t;continue
     }
     const slots=openBand(f,top,ht,b.kind,stops).sort(([a,b],[c,d])=>(d-c)-(b-a));
     const slot=slots.find(([l,r])=>r-l>Math.min((f.r-f.l)*.62,pt*5.8)&&b.measure(b.tokens[n])*pt<=(r-l)*1.21);
     if(!slot){top+=step*.5;continue}
     let [l,r]=slot;
     let line=breakWords(b.tokens,n,(r-l)/pt,b.measure);
     if(fi!==lastFrame){
      if(lastFrame>=0&&segment<widows)return null;
      segment=0;lastFrame=fi
     }
     if(widows>1&&!segment&&!line.last&&fi+1<frames.length&&top+ht+(widows-1)*step>bottom+.01){
      lastFrame=-1;fi++;top=frames[fi].t;continue
     }
     const row=layoutTextLine(line.text,st,scene,l/W,top/H,(r-l)/W,line.last,b.measure);
     const i=lines.length;
     lines.push({...first,...row,type:'text',angle:0,opacity:1,stroke:0,gaps:undefined,
       frameNo:fi,colX:l/W,colW:(r-l)/W,printLeading:100*step/pt,
       clip:[lo/W,0,w/W,1],uid:b.key+i,rowNo:i,smartRun:true});
     n=line.next;segment++;top+=step
    }
    if(!lines.length||lines.length>segment&&segment<widows)return null;
    if(cfg.mode==='frames')for(const row of lines)stops.push({...box(row),kind:b.kind});
    sets.push({b,lines})
   }
   return {sets,fi,top,frames}
  }
  // Prefer a local repair. Preserve the rest of the composition if the
  // affected paragraphs alone can be set inside the free parts of the leaf.
  const damaged=new Set(blocks.filter(b=>b.bad));
  const bodies=new Set(blocks.filter(b=>!b.head||b.bad));
  const all=new Set(blocks);
  const candidates=[];
  if(cfg.mode==='repair'&&damaged.size<bodies.size)candidates.push(damaged);
  if(bodies.size)candidates.push(bodies);
  if(all.size>bodies.size)candidates.push(all);
  let solution;
  for(const chosen of candidates){
   const tries=cfg.columns||cfg.mode==='frames'?[frames]:
    [frames,...[1,2,3].filter(n=>n!==auto).map(framesFor)];
   for(const stress of [0,.38,.73,1]){
    for(const chain of tries){
     const trial=tryFlow(chosen,chain,stress);
     if(!trial)continue;
     solution=trial;
     if(cfg.balance&&chain.length>1&&cfg.mode!=='frames'&&chosen===bodies){
      let low=.22,high=1;
      for(let t=0;t<6;t++){
       const m=(low+high)*.5,balanced=tryFlow(chosen,chain,stress,m);
       if(balanced){solution=balanced;high=m}else low=m
      }
     }
     break
    }
    if(solution)break
   }
   if(solution)break
  }
  report.frames.push(...(solution?.frames||frames).map(q=>({...q,side})));
  if(!solution){
   report.overflow++;
   issue('overflow','Текст не поместился. Сохранена прежняя разбивка полосы. Расширь рамки или уменьши поля.');
   continue
  }
  for(const {b,lines} of solution.sets){
   b.rows.forEach((q,i)=>use(q,i?[]:lines));
   report.reflow++;if(b.bad)report.fixed++
  }
 }


 items=items.flatMap(q=>changes.get(q)||[q]);
 // A low-resolution proof of the artwork alone measures local contrast.
 // It is discarded after sampling. Source words remain editable glyphs.
 const screen=items.filter(q=>q.type!=='text'||q.role==='accent');
 const proof=sideOptions.some(c=>c?.contrast>1)?renderLiveScene({...scene,items:screen},670):canvas(1,1);
 const sw=proof.width,sh=proof.height;
 const pixels=proof.getContext('2d').getImageData(0,0,sw,sh).data;
 proof.width=proof.height=1;
 const lum=n=>n<=.04045?n/12.92:Math.pow((n+.055)/1.055,2.4);
 const sample=(x,y)=>{
  const j=4*(clamp(Math.floor(y*sh),0,sh-1)*sw+clamp(Math.floor(x*sw),0,sw-1));
  const a=pixels[j+3]/255,c=i=>lum((1-a)+a*pixels[j+i]/255);
  return .2126*c(0)+.7152*c(1)+.0722*c(2)
 };
 const adjusted=new Map(),plates=[];
 const movable=new Set();
 for(const q of items){
  if(!editable(q))continue;
  const side=sideOf(q),cfg=sideOptions[side];
  if(!cfg)continue;
  movable.add(q);
  report.min=Math.min(report.min,q.px*H);
  if(q.px*H<cfg.min-.01)report.low++;
  if(cfg.contrast<=1)continue;
  const ink=graphicLight(q.color);
  if(!Number.isFinite(ink))continue;
  const shade=[];
  const box=liveCropBox(q,aspect);
  const n=clamp(Math.ceil(box.w*sw/5),3,50);
  for(let i=0;i<n;i++)for(const j of [.28,.61,.87])shade.push(sample(box.x+box.w*(i+.5)/n,box.y+box.h*j));
  const ratio=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  const minScore=(v,alpha=1)=>Math.min(...shade.map(bg=>ratio(v*alpha+(1-alpha)*bg,bg)));
  if(minScore(ink,q.opacity??1)>=cfg.contrast-.001)continue;
  const black=minScore(0),white=minScore(1);
  let color=black>=white?'#000000':'#ffffff';
  if(Math.max(black,white)<cfg.contrast&&cfg.shield){
   const paper=livePaper(u.s),paperLum=graphicLight(paper);
   const under=ratio(ink,paperLum)>=cfg.contrast?paper:
     ratio(ink,1)>=cfg.contrast?'#ffffff':ratio(ink,0)>=cfg.contrast?'#000000':'#ffffff';
   const l=graphicLight(under);
   color=ratio(ink,l)>=cfg.contrast?q.color:l<.18?'#ffffff':'#000000';
   const x=Math.max(0,box.x-1.3/W),y=Math.max(0,box.y-.45/H);
   plates.push({type:'rect',generated:'smart',x,y,w:Math.min(1-x,box.w+2.6/W),h:Math.min(1-y,box.h+.9/H),color:under,clip:q.clip});
   report.guarded++
  }else if(Math.max(black,white)<cfg.contrast){
   const issue=report.issues.find(r=>r.side===side&&r.code==='contrast');
   if(issue)issue.count++;
   else report.issues.push({side,code:'contrast',count:1,message:'Слабый контраст. Разреши подложки под строками.'})
  }
  adjusted.set(q,{...q,color,opacity:1});report.fixed++
 }
 if(!Number.isFinite(report.min))report.min=0;
 const keepOnTop=q=>sideOptions[sideOf(q)]&&(q.locked||q.manual||q.timelineAnchor||q.bookFurniture);
 const before=items.filter(q=>!movable.has(q)&&!keepOnTop(q));
 const copy=items.filter(q=>movable.has(q)).map(q=>adjusted.get(q)||q);
 const top=items.filter(q=>!movable.has(q)&&keepOnTop(q));
 const rendered=before.concat(plates,copy,top);
 let stock=scene.stock;
 if(stock&&u.part){
  const base=baseSize(u),[dx,dy,w,h]=containBox(base.w,base.h,W,H,u.s.fit==='cover'?'contain':u.s.fit);
  const undo=q=>livePlace(q,-dx/w,-dy/h,W/w,H/h);
  const byUID=new Map(copy.map(q=>[q.uid,q]));
  stock=stock.flatMap(q=>{
   if(changed.has(q.uid))return changed.get(q.uid).map(t=>undo(adjusted.get(t)||t));
   if(byUID.has(q.uid))return [undo(byUID.get(q.uid))];
   return [q]
  })
 }
 return {...scene,stock,items:rendered,smartReport:report}
}
// Mirror final lines and block identities in the paragraph editor. Source
// text is still recovered from the PDF, including edits made before linking.
function smartPrint(u,buf,input,side){
 if(!smartEnabled(u)&&!(typeof evolutionEnabled==='function'&&evolutionEnabled(u)))return input;
 const scene=liveScene(u,buf);
 if(!(scene?.smartReport||scene?.evolutionApplied)||!scene.stock)return input;
 const page=baseSize(u),split=u.prev?gutter(u):0;
 const x=side?split:0,w=u.prev?(side?1-split:split):1;
 const lines=scene.stock.filter(q=>q.type==='text'&&q.uid?.includes('@text.')&&q.blockId!=null&&(!u.prev||q.side===side)).map(q=>livePlace(q,-x/w,0,1/w,1));
 if(!lines.length)return input;
 const proof=renderLiveScene(scene,Math.max(640,input.canvas.width,input.canvas.height));
 const [l,t,sw,sh]=containBox(page.w,page.h,scene.w,scene.h,u.s.fit==='cover'?'contain':u.s.fit);
 const c=canvas(input.canvas.width,input.canvas.height);
 c.getContext('2d').drawImage(proof,(l+x*sw)*proof.width/scene.w,t*proof.height/scene.h,sw*w*proof.width/scene.w,sh*proof.height/scene.h,0,0,c.width,c.height);
 proof.width=proof.height=1;
 return {...input,canvas:c,lines}
}
