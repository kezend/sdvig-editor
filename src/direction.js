// Timing is sampled in spread order. The result is ordinary editor settings,
// never a screenshot or a reference to another leaf's text or photos.
const directionModes=[
 ['soft','Плавный переход'],['line','Равномерно'],['hold','Пауза в начале'],
 ['rise','Ускорение'],['fall','Замедление'],['peak','Кульминация'],['repeat','Повторение']
];
function directionTime(t,mode='soft',cycles=2){
 t=clamp(t);
 const ease=v=>v*v*(3-2*v);
 if(t===0||t===1)return t;
 if(mode==='line')return t;
 if(mode==='hold')return ease(clamp((t-.4)/.6));
 if(mode==='rise')return t*t;
 if(mode==='fall')return 1-(1-t)*(1-t);
 if(mode==='repeat')return .5-.5*Math.cos((2*clamp(Math.round(cycles),2,9)-1)*Math.PI*t);
 if(mode==='peak')return ease(clamp((t-.12)/.6));
 return ease(t)
}
function directionPower(t,mode,peak=145){
 if(mode!=='peak'||t===0||t===1)return 1;
 // A multi-spread crescendo that still lands on the requested ending.
 return 1+(peak/100-1)*Math.pow(Math.sin(Math.PI*Math.pow(t,1.69)),2)
}
function directionStyle(src,choice='here',power=100){
 if(choice==='here')return src.s;
 if(choice==='plain')return {...fresh(),power:0,keep:true};
 if(COLLECTION[+choice])return {...recipe(+choice,src.s),power:clamp(power,0,200)};
 return src.s
}
function directionRows(s){
 const active=presetRows(s).filter(q=>!q.muted&&q.weight>0);
 const total=active.reduce((a,v)=>a+v.weight,0);
 const plain={...s};clearStack(plain);
 if(!total)return [{edition:-1,power:0,weight:1,graphics:false}];
 return active.map(q=>({
  edition:COLLECTION[q.edition]?q.edition:-1,
  weight:q.weight/total,
  power:q.edition<0&&!eff(plain)?0:q.power,
  graphics:q.graphics!==false&&s.graphics!==false
 }))
}
function directionMix(a,b,amount,gain=1){
 const layers=new Map();
 const add=(s,w)=>{
  if(w<=1e-8)return;
  for(const layer of directionRows(s)){
   const id=layer.edition;
   const row=layers.get(id)||{edition:id,weight:0,power:0,graphics:0};
   const part=layer.weight*w;
   row.weight+=part;
   row.power+=part*layer.power;
   if(layer.graphics)row.graphics+=part;
   layers.set(id,row)
  }
 };
 add(a,1-amount);add(b,amount);
 // A custom recipe has to be the primary layer. Extra layers use preset IDs.
 const rows=[...layers.values()].sort((l,r)=>(l.edition<0?-1:r.edition<0?1:0));
 const shares=sharesOf(rows);
 return rows.map((q,i)=>({edition:q.edition,weight:shares[i],graphics:q.graphics>=q.weight/2,power:+clamp(gain*q.power/q.weight,0,200).toFixed(1)})).filter(q=>q.weight)
}
function directionPaper(a,b,amount,s){
 if(a.paper!=='vellum'&&b.paper!=='vellum'&&s.paper!=='vellum'){
  const x=livePaper(a),y=livePaper(b);
  const mix=(n)=>Math.round(parseInt(x.slice(n,n+2),16)*(1-amount)+parseInt(y.slice(n,n+2),16)*amount);
  s.paper='color';s.tone='#'+[1,3,5].map(n=>mix(n).toString(16).padStart(2,'0')).join('')
 }
}
function directionDraft(u,a,b,t,options={}){
 const {mode='soft',cycles=2,peak=145,paper=false}=options;
 const v=directionTime(t,mode,cycles);
 const gain=directionPower(t,mode,peak);
 const [root,...rest]=directionMix(a,b,v,gain);
 const s=recipe(root.edition<0?0:root.edition,u.s);
 // Keep per-leaf type overrides and legibility choices even if an edition
 // supplies a different default point size or line spacing.
 for(const key of readKeys)if(u.s[key]!=null)s[key]=u.s[key];
 const custom=side=>side.edition<0;
 const near=custom(a)!==custom(b)&&root.edition<0?(custom(a)?a:b):v<.5?a:b;
 if(root.edition<0){
  const base=near.edition<0?near:fresh();
  Object.assign(s,{edition:-1,a:base.a,b:base.b,mix:base.mix,seed:base.seed,method:base.method,v:{...base.v},on:{...base.on}})
 }
 // Preserve the two layout controls when the endpoint presets coincide.
 if(a.edition===b.edition&&root.edition===a.edition){
  for(const key of new Set([...Object.keys(a.v),...Object.keys(b.v)])){
   const x=a.on[key]?a.v[key]||0:0,y=b.on[key]?b.v[key]||0:0;
   s.v[key]=+(x*(1-v)+y*v).toFixed(2);s.on[key]=!!s.v[key]
  }
  for(const key of mapKeys)if(Number.isFinite(a[key])&&Number.isFinite(b[key]))s[key]=+(a[key]*(1-v)+b[key]*v).toFixed(2);
  if(a.a===b.a&&a.b===b.b){s.a=a.a;s.b=a.b;s.mix=Math.round(a.mix*(1-v)+b.mix*v)}
 }
 if(near.variant){s.variant=near.variant;s.shapeMode=near.shapeMode}
 s.keep=true;s.series=true;s.flow='preset';s.power=root.power;
 if(rest.length){
  s.baseWeight=root.weight;s.baseNoGraphics=!root.graphics;
  s.stack=rest
 }else if(!root.graphics&&root.power)s.graphics=false;
 if(paper)directionPaper(a,b,v,s);
 const draft={...u,s};
 for(const name of ['prev','halves'])if(u[name])draft[name]=u[name].map(c=>{
  const base={...c.s};delete base.variant;delete base.shapeMode;
  return {...c,s:base,local:false}
 });
 // Chapter motion and grain belong to the target. Its independent movement
 // must survive without making the old preset mix reappear on reopening it.
 if(u.timeline)draft.timeline={...u.timeline,inherit:true};
 return draft
}
function directionPlan(options,book=units){
 const {from,to,left='here',right='here',powerA=100,powerB=100}=options;
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to>=book.length||from>=to)return [];
 const a=directionStyle(book[from],left,powerA),b=directionStyle(book[to],right,powerB);
 const records=[];
 for(let i=from;i<=to;i++){
  const u=book[i],t=(i-from)/(to-from);
  const skip=timelineSkip(u)||(options.picked&&!(u.prev||[u]).every(v=>v.picked)?'Вне выделения':'')||(i===from&&left==='here'||i===to&&right==='here'?'Образец':'');
  const draft=skip?u:directionDraft(u,a,b,t,options);
  records.push({i,t,u,skip,draft})
 }
 return records
}
// The visual fingerprint is computed from the proof, including margins,
// pictures and generated ink. It is never used for rendering the actual book.
// A border estimate keeps tinted and inverted paper from masquerading as ink.
function directionMeasure(surface){
 const cols=16,rows=12,stride=12,W=cols*stride,H=rows*stride;
 const c=canvas(W,H),g=c.getContext('2d',{willReadFrequently:true});
 g.fillStyle='#fff';g.fillRect(0,0,W,H);g.imageSmoothingQuality='high';
 g.drawImage(surface,0,0,W,H);
 const rgb=g.getImageData(0,0,W,H).data;
 c.width=c.height=1;
 const buckets=new Map();
 let bg=[0,255,255,255],max=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  if(y>=6&&y<H-6&&x>=6&&x<W-6)continue;
  const k=(y*W+x)*4,r=rgb[k],a=rgb[k+1],b=rgb[k+2];
  const key=(r>>4)*256+(a>>4)*16+(b>>4);
  const bin=buckets.get(key)||[0,0,0,0];
  bin[0]++;bin[1]+=r;bin[2]+=a;bin[3]+=b;
  buckets.set(key,bin);
  if(bin[0]>max){max=bin[0];bg=bin}
 }
 const paper=bg.slice(1).map(n=>n/bg[0]);
 const tiles=new Float32Array(cols*rows);
 const colors=new Float32Array(24);
 let score=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const k=(y*W+x)*4,delta=Math.max(Math.abs(rgb[k]-paper[0]),Math.abs(rgb[k+1]-paper[1]),Math.abs(rgb[k+2]-paper[2]));
  const d=clamp((delta-13)/75);
  if(!d)continue;
  score+=d;tiles[Math.floor(y/stride)*cols+Math.floor(x/stride)]+=d/(stride*stride);
  for(let j=0;j<3;j++)colors[j*8+(rgb[k+j]>>5)]+=d
 }
 if(score)for(let j=0;j<colors.length;j++)colors[j]/=3*score;
 const density=Math.round(100*score/(W*H)),space=Math.round(100*tiles.filter(t=>t<.031).length/tiles.length);
 return {density,space,tiles,colors,paper,ratio:surface.width/surface.height}
}
function directionSimilarity(a,b){
 if(!a||!b||a.error||b.error)return null;
 const overlap=(x,y)=>{
  let shared=0,total=0;
  for(let j=0;j<x.length;j++){shared+=Math.min(x[j],y[j]);total+=x[j]+y[j]}
  return total?2*shared/total:1
 };
 const bg=a.paper.reduce((d,x,i)=>d+Math.abs(x-b.paper[i]),0)/765;
 const ratio=Math.min(a.ratio,b.ratio)/Math.max(a.ratio,b.ratio);
 return Math.round(100*(.75*overlap(a.tiles,b.tiles)+.125*overlap(a.colors,b.colors)+.125*(1-bg))*(.72+.28*ratio))
}

