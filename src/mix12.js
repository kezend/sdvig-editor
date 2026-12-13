// A recipe stores only its contribution, never a rendered page. Missing
// parts means "all", an empty list intentionally contributes nothing.
const partNames12={grid:'Сетка',head:'Заголовки',body:'Наборный текст',photo:'Фото',palette:'Палитра',accent:'Акцентный текст',marks:'Линии',shapes:'Фигуры',texture:'Фактура'};
const partKeys12=Object.keys(partNames12);
const partHelp12={grid:'Положение колонок и размеры полей',head:'Масштаб и выравнивание заголовков',body:'Интерлиньяж, отступы и ритм строк',photo:'Размер и положение фотографий',palette:'Краски, цвет текста и фона. Исходные фотографии сохраняют свои цвета',accent:'Добавочные буквы и типографические композиции',marks:'Штрихи, контуры и направляющие',shapes:'Подложки, плашки, графические формы',texture:'Печатные эффекты, в том числе зерно и растр'};
function cleanParts12(src,dest){
 if(Array.isArray(src.parts12))dest.parts12=partKeys12.filter(k=>src.parts12.includes(k));
 if(src.fx12&&typeof src.fx12==='object'){
  const patch={};
  for(const [key,,,neg] of Object.values(PARAMS)){
   const v=src.fx12[key];
   if(v===false||Number.isFinite(v))patch[key]=v===false?false:clamp(v,neg?-100:0,100)
  }
  if(Object.keys(patch).length)dest.fx12=patch
 }
 return dest
}
const takes12=(row,part)=>!row.parts12||row.parts12.includes(part);
const hasMix12=s=>!!(s?.stack?.length||Array.isArray(s?.parts12)||s?.fx12);
function controls12(s,i){return i?s.stack[i-1]:s}
function component12(s,i,key,value){
 const q=controls12(s,i),selected=new Set(q.parts12||partKeys12);
 if(key==='all')selected.clear();
 if(key==='all'&&value||key==='only') {
  if(key==='only'){selected.clear();selected.add(value)}
  else for(const k of partKeys12)selected.add(k)
 }else if(key!=='all'){
  if(value)selected.add(key);else selected.delete(key)
 }
 if(selected.size===partKeys12.length)delete q.parts12;
 else q.parts12=partKeys12.filter(k=>selected.has(k))
}
function fxPart12(key){
 if(GROUPS[5][2].some(([k])=>k===key))return 'texture';
 if(key==='hand'||GROUPS[6][2].some(([k])=>k===key&&k!=='bar'))return 'marks';
 if(GROUPS[0][2].some(([k])=>k===key))return 'grid';
 return 'shapes'
}
function channelState12(cfg,r){
 const s={...cfg,on:{...cfg.on},v:{...cfg.v}};
 for(const [key,val] of Object.entries(r.fx12||{})){
  if(!PARAMS[key])continue;
  s.on[key]=val!==false;
  if(val!==false)s.v[key]=val
 }
 for(const k in s.on)if(!takes12(r,fxPart12(k)))s.on[k]=false;
 if(!takes12(r,'marks'))s.hideMarks=true;
 if(!takes12(r,'shapes'))s.hideShapes=true;
 if(!takes12(r,'texture'))s.hideTexture=true;
 if(!takes12(r,'accent'))s.hideAccents=true;
 if(r.graphics===false)s.graphics=false;
 return s
}
function editableMix12(s){
 if(s.basePower12==null){
  s.basePower12=s.power;
  s.power=100
 }
}
function mixShare12(parts,key){
 const rows=parts.filter(r=>takes12(r,key));
 const total=rows.reduce((v,r)=>v+r.share,0);
 return rows.map(r=>({...r,share:r.share/(total||1)}))
}
function lead12(parts){
 return parts.reduce((a,b)=>!a||b.share>a.share?b:a,null)
}
function avg12(items,calc,fallback){
 return items.length?items.reduce((a,t)=>a+calc(t)*t.share,0):fallback
}
function colorMix12(parts,color,initial){
 if(!parts.length)return initial;
 const rgb=[0,0,0];
 for(const r of parts){
  const c=inkHex(color(r))||initial;
  for(let i=0;i<3;i++)rgb[i]+=parseInt(c.slice(1+i*2,3+i*2),16)*r.share
 }
 return '#'+rgb.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('')
}
function safeInk12(color,paper){
 const a=graphicLight(color),b=graphicLight(paper);
 if(!Number.isFinite(a+b)||(Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=3.6)return color;
 const target=b>.179?'#161619':'#fcfcfa';
 for(let k=1;k<=10;k++){
  const ink=stageInk(color,target,k/10),l=graphicLight(ink);
  if((Math.max(l,b)+.05)/(Math.min(l,b)+.05)>=3.6)return ink
 }
 return target
}
function inks12(s,env){
 const id=reflowId(s,env.side),opt=window.presetFrames(id,env.side,env.spread,env.folio,s.seed);
 const p=id>=60?folioPalette(id):opt;
 const color=s.mapDot||p.accent||PRINTS[id-12]?.[3]||REFS[id]?.[2]||p.ink;
 const dark=id===12&&s.read!=='on';
 const ink=(id>=39?s.mapInk:'')||(dark?'#b82821':p.ink);
 return {ink,head:dark?'#e20d0b':id===61?color:ink,paper:p.paper,accent:color}
}
function palette12(parts,s,env){
 const donors=mixShare12(parts,'palette').map(r=>({...r,c:inks12(r.s,env)}));
 const mix=(key,base)=>colorMix12(donors,r=>stageInk(base,r.c[key],clamp(stageAmount(r.s))),base);
 const paper=s.paper!=='white'?livePaper(s):mix('paper','#ffffff');
 return {paper,ink:s.inkBody||safeInk12(mix('ink','#1b1b1d'),paper),head:s.inkHead||safeInk12(mix('head','#18181a'),paper),accent:s.inkArt||mix('accent','#1b1b1d')}
}
// Each property normalises independently. A preset contributing only colour
// cannot consume the weight of a column, a line break or an image.
function componentFrames12(s,env,parts){
 const options=parts.map(r=>({...r,opt:frameOptions(r.s,env)}));
 const grid=mixShare12(options,'grid'),body=mixShare12(options,'body'),head=mixShare12(options,'head'),photos=mixShare12(options,'photo');
 const base=grid.length===0?frameOptions({...s,mixLayers:null,channels12:false,a:0,b:0,mix:0,variant:0,power:0},env):
   grid.length===1?grid[0].opt:mixFrameOptions({...s,mixLayers:grid},env);
 const type=lead12(body)?.opt,title=lead12(head)?.opt;
 const result={...base,ink:s.palette12.ink,paper:s.palette12.paper,headInk:s.palette12.head,
  headScale:avg12(head,r=>r.opt.headScale,1.35*(s.headScale||100)/100),
  headAlign:title?.headAlign||'left',weight:type?.weight||400,align:type?.align||'left',
  gap:avg12(body,r=>r.opt.gap,.42),indent:avg12(body,r=>r.opt.indent,0),
  leading:avg12(body,r=>r.opt.leading,s.lead||124),ratio:avg12(body,r=>r.opt.ratio,0),
  level:avg12(grid.length?grid:body,r=>r.opt.level,0),
  mixRhythms:body.map(({opt,share})=>({share,id:opt.id,amount:100*opt.ratio,form:opt.form,formAmount:opt.formAmount,formSeed:opt.formSeed,mirrorForm:opt.mirrorForm})),
  photo12:photos.map(({opt,share,s:source})=>({id:opt.id,share,align:opt.align,level:clamp(opt.level),scale:(source.mapScale??100)/100,width:Math.max(...opt.frames.map(f=>f[2]))}))};
 // Dedicated folio solvers own their entire page, so use the common frame
 // chain for a partial recipe instead of discarding all the other donors.
 result.shared12=true;
 return result
}
function mixedPhoto12(opt,order,side){
 const a=opt.photo12;
 if(!a)return {size:1,align:opt.align==='center'?.5:(order+side+opt.id)%2};
 return {size:avg12(a,r=>stageLerp(1,clamp((.54+r.width*.77)*r.scale,.38,1.58),r.level),1),
  align:avg12(a,r=>stageLerp(.5,r.align==='center'?.5:(order+side+r.id)%2,r.level),.5)}
}
function stateForMix12(s,layers){
 const ordered=[...layers].sort((a,b)=>a.key-b.key);
 const flow=ordered.filter(r=>['grid','head','body','photo'].some(k=>takes12(r,k)));
 const anchor=flow.find(r=>takes12(r,'grid'))||flow[0]||ordered[0];
 const base={...anchor.s,keep:true,mixLayers:ordered,channels12:true};
 base.palette12=palette12(layers,s,{side:0,spread:false,folio:1});
 if(!flow.some(r=>takes12(r,'grid'))){
  Object.assign(base,{a:0,b:0,mix:0,variant:0,power:0,on:{},v:{}})
  }else base.power=avg12(mixShare12(flow,'grid'),r=>r.s.power,anchor.s.power);
 // Only the global switches may remove a class from the aggregate.
 for(const k of graphicsKeys)base[k]=s[k];
 return base
}
function mixedReferences12(s,env){
 const pair=[s.a,s.b].map((id,i)=>({key:i,share:(i?s.mix:100-s.mix)/100,s:{...s,a:id,b:0,mix:0,customRefs12:false}}));
 return componentFrames12({...s,palette12:palette12(pair,s,env)},env,pair)
}

function paintComponent12(q,p,env,hasPalette){
 if(!hasPalette||q.manual||q.type==='image')return q;
 const c=p.palette12;
 if(q.type==='text'){
  const ink=q.role==='accent'?c.accent:q.role==='head'?c.head:c.ink;
  if(q.role!=='accent'&&p.localInk12)return q;
  return {...q,color:ink}
 }
 if(q.background||q.type==='line'||q.type==='ellipse'||q.type==='rect'){
  const l=graphicLight(q.color);
  return {...q,color:q.background?c.paper:l>.87?c.paper:c.accent}
 }
 return q
}
function localRole12(q,s,page){
 const key=q.type==='image'?'photo':q.role==='head'?'head':q.role==='body'?'body':'';
 if(!key||q.manual)return q;
 const layers=mixShare12(s.mixLayers,key);if(!layers.length)return q;
 const env={side:q.side||0,spread:false,folio:1,page};
 const amount=avg12(layers,r=>clamp(stageAmount(r.s),0,1.4),0);
 const opts=layers.map(r=>({...r,opt:frameOptions(r.s,env)}));
 const factor=avg12(opts,r=>key==='photo'?.6+.38*r.opt.frames[0][2]:key==='head'?.65+.096*r.opt.headScale:.56+.003*r.opt.leading,1);
 const ratio=clamp(1+(factor-1)*amount,.46,1);
 const x=q.x+q.w*(1-ratio)*avg12(opts,r=>r.opt.align==='center'?.5:r.opt.align==='right'?1:(r.opt.id%3)*.5,.5);
 if(key==='photo')return {...q,x,y:q.y+q.h*(1-ratio)*.5,w:q.w*ratio,h:q.h*ratio};
 const weight=key==='head'?(s.applyHead?s.headWeight:Math.round(avg12(opts,r=>r.opt.headScale*145+235,600)/100)*100):s.applyBody?s.bodyWeight:lead12(opts).opt.weight;
 const font=q.font,px=q.px*ratio,w=q.w*ratio;
 const sx=w*page.w/page.h/Math.max(.000001,copyMeasure(font,weight||q.weight,q.tracking||0)(q.text)*px);
 return {...q,x,w,h:q.h*ratio,weight:weight||q.weight,px,sx,y:q.y+(q.baseline-q.y)*(1-ratio)}
}
function composeComponents12(u,buf,b,page){
 const s=u.s,layers=s.mixLayers,ratio=page.w/page.h;
 const grid=mixShare12(layers,'grid'),pal=mixShare12(layers,'palette');
 const override=layers.some(r=>r.parts12)||!!s.inkHead||!!s.inkBody||!!s.inkArt;
 const inPlace=!grid.length,ink=override&&pal.length;
 const sourceOnly=liveStock(u,buf,b,true);
 const isSource=q=>q.type==='text'&&q.role!=='accent'||q.type==='image'&&!!q.uid;
 const source=new Map(),bands=[],backs=[],art=[];
 for(const q of sourceOnly){
  if(isSource(q)){
   let next=inPlace?localRole12(q,s,page):q;
   if(inPlace&&ink&&!q.manual)next=paintComponent12(next,s,null,true);
   source.set(q.uid,next)
  }else if(q.background)backs.push(q);
  else if(q.type==='rect'&&!(graphicMask(s)&2))bands.push({...q,color:s.palette12.paper})
 }
 // Keep an original page unaltered when only an ornament was requested.
 // Draw one coherent paper instead of a white rectangle for every recipe.
 if(pal.length&&s.paper==='white'&&s.palette12.paper!=='#ffffff'){
  backs.unshift({type:'rect',color:s.palette12.paper,background:true,x:0,y:0,w:1,h:1})
 }
 const totals={};
 for(const k of ['marks','accent','texture','shapes']){
  totals[k]=layers.reduce((v,r)=>v+(takes12(r,k)&&(k==='accent'||r.graphics!==false)?r.share:0),0)
 }
 const seen=new Set();
 for(const layer of layers.slice().reverse()){
  const {key,share}=layer;
  const draw=['marks','shapes','texture'].some(k=>takes12(layer,k))&&graphicMask(layer.s)!==7;
  const letter=takes12(layer,'accent')&&!layer.s.noDup&&!layer.s.hideAccents;
  if(!draw&&!letter)continue;
  const state={...layer.s,multiPlate12:true};
  if(override){
   state.inkHead=s.palette12.head;state.inkBody=s.palette12.ink;state.inkArt=s.palette12.accent;
   state.mapInk=s.palette12.ink;state.mapDot=s.palette12.accent
  }
  // Restyle the mixed flow for each contributor, not a flattened PDF.
  const model={...u,s:state};
  let use=b;
  if(reflowId(state)>=60||reflowId(state)===12&&state.variant){
   use=sourceEdition(model,{input:buf.input,under:buf.under,sides:buf.sides})
  }else if(b.styles){
   const styles=b.styles.map(t=>({...t,layout:{...state,...t,layout:undefined,env:undefined}}));
   const leaves=b.leaves.map((leaf,j)=>!leaf.flow||!styles[j].env?leaf:{...leaf,options:frameOptions(styles[j].layout,styles[j].env)});
   use={...b,styles,leaves}
  }
  const items=layerFilter(liveStock(model,buf,use),state,ratio);
  const bandBoxes=new Set((use.leaves||[]).flatMap(l=>(l.bands||[]).map(q=>[q.y-.0015,q.h+.003].map(a=>a.toFixed(6)).join(':'))));
  const plateWeight=Math.max(0,...['marks','shapes','texture'].filter(k=>takes12(layer,k)&&totals[k]).map(k=>share/totals[k]));
  for(const item of items){
   if(isSource(item))continue;
   if(item.background&&!classifyGenerated(item))continue;
   if(item.type==='rect'&&item.background)continue;
   if(item.type==='rect'&&!item.generated&&bandBoxes.has([item.y,item.h].map(a=>a.toFixed(6)).join(':')))continue;
   const part=item.type==='text'?'accent':classifyGenerated(item);
   if(!part||!takes12(layer,part)||(part==='accent'?!letter:!draw))continue;
   if(item.type==='text'&&(!letter||s.noDup))continue;
   const weight=item.type==='image'&&item.printBacking?plateWeight:clamp(share/(totals[part]||1));
   if(!weight)continue;
   const f=Math.sqrt(weight),scale=.57+.43*f;
   const q={...paintComponent12(item,s,null,override),mixKey:key};
   if(q.uid){
    q.uid+=key?'~p'+state.edition:'';
    if(seen.has(q.uid))continue;
    seen.add(q.uid)
   }
   if(q.type==='text'&&!q.angle&&q.px>.028&&!q.clip?.some((n,i)=>[0,0,1,1][i]!==n)){
    q.x+=q.w*(1-scale)*.5;q.y+=q.h*(1-scale)*.5;
    q.baseline=q.y+(item.baseline-item.y)*scale;q.w*=scale;q.h*=scale;q.px*=scale
   }
   if(q.stroke)q.stroke*=scale;
   q.opacity=(q.opacity??1)*(q.type==='image'?weight:f);
   art.push(q)
  }
 }
 const values=[...source.values()];
 return [...backs,...art,...bands,...values.filter(q=>q.type==='image'),...values.filter(q=>q.type==='text')]
}
