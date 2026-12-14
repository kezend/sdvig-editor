// Geometry is evaluated separately inside each physical leaf. The two
// monotone passes keep the entire rectangle inside its own trim and ensure
// a photo, a caption and a running folio are carried by the same field.
const MAP_ID=39,MAP_PRESET=40;
const mapDefaults={carriage:0,mapType:100,mapWarp:100,mapDensity:100,mapGrid:100,mapRoute:100,mapScale:100,mapX:55,mapY:46,mapInk:'#223fc8',mapDot:'#ff4825'};
const mapKeys=Object.keys(mapDefaults);
function mapShare(s){
 const mix=s.mix/100;
 return (s.a===MAP_ID?1-mix:0)+(s.b===MAP_ID?mix:0)
}
function hasSourceEdits(u){
 const changedPart=c=>c.s.lead>0&&c.s.lead<100||c.alt||c.smart||c.proType||c.s.protectPhotos||c.s.glue===true||c.s.applyBody||c.s.applyHead||plateKeys.some(k=>!!c.s[k])||c.comps?.length||c.textEdits?.length||c.titles&&Object.keys(c.titles).length;
 return !!(u.timeline||u.pins?.length||u.prev?.some(c=>c.timeline||c.pins?.length)||changedPart(u)||u.prev?.some(changedPart)||u.s.swaps?.length||spreadParts(u)?.some(c=>c.s.swaps?.length))
}
function sourceEdition(u,buf){
 u=stackUnit(u);
 if(typeof treePrepare==='function')u=treePrepare(u);
 if(buf.printReady||typeof retouchInput!=='function')return buf;
 const parts=u.prev||[u];
 const settings=(c,j)=>{
  const s=c.s,base=u.s,layout=sideVisible(u,c)&&c!==u?s:base;
  const head=s.applyHead?s:base,body=s.applyBody?s:base;
  const env={page:baseSize(c),side:j,oppositePhotos:u.prev&&reflowId(layout)===67?leafBuffer(buf,u,1-j).input.images?.length||0:0,previousPhotos:j&&u.prev&&reflowId(layout)===64?leafBuffer(buf,u,0).input.images?.length||0:0,spread:!!u.prev,wide:!!(u.spread&&!u.prev),folio:typeof pubNumber==='function'?pubNumber(c):c.part.i+1};
  const layoutBase=layoutSettings({...layout,shapeMode:s.variant!=null?s.shapeMode:layout.shapeMode,variant:s.variant??layout.variant??0});
  const deep=usesFrames(layoutBase),pattern=deep?null:autoRhythm(layout);
  const style={widows:u.lockBook?.widows??(typeof publication!=='undefined'?publication.widows:1),glue:layout.glue,titles:c.titles,comps:c.comps,textEdits:c.textEdits,pattern,env,
   ...Object.fromEntries(plateKeys.map(k=>[k,s[k]||base[k]])),applyHead:head.applyHead,applyBody:body.applyBody,
   headFamily:head.headFamily,headWeight:head.headWeight,headCase:head.headCase,
   bodyFamily:body.bodyFamily,bodyWeight:body.bodyWeight};
  if(deep)style.layout={...layoutBase,...style,env:undefined};
  return style
 };
 const styles=parts.map(settings);
 if(!hasSourceEdits(u)&&styles.every(s=>!s.layout&&!s.pattern))return buf;
 const k=JSON.stringify(styles);
 if(buf.edited?.key===k)return buf.edited;
 let input=buf.input;
 const leaves=[];
 const edit=(input,s)=>{
  const manual=s.comps||[];
  const auto=s.pattern?bodyBlocks(input).filter(b=>b.rows.length>=3&&!manual.some(c=>b.rows.some(k=>c.rows.includes(k)))).map(b=>({...s.pattern,rows:b.rows})):[];
  const blocks=detectTextBlocks(input);
  const flow=s.layout&&(blocks.length&&input.lines.some(q=>q.text?.trim())||(bookRoll(s.layout)||reflowId(s.layout)>=60)&&input.images?.length);
  const before=flow?{...input,lines:input.lines.map((q,i)=>s.titles?.[i]?{...q,text:s.titles[i]}:q)}:
   retouchInput(recolourMarks(input,s.inkArt),{...s,comps:auto});
  let printed=flow?composePresetPage(before,input,blocks,s.layout,s.env):identifyRows(before,blocks);
  if(!printed.flow){
   const edits=manual.filter(c=>c.id&&c.amount).map(c=>({rows:c.rows,...fitComposition(printed,c,s.env.page,s)}));
   for(const edit of s.textEdits||[]){
    const k=edits.findIndex(o=>o.rows[0]===edit.rows[0]);
    if(k>=0)edits[k]={...edits[k],...edit};else edits.push(edit)
   }
   if(edits.length)printed=placeEditedBlocks(printed,input,edits,s.env.page,s);
   if(s.glue===true)printed=glueSourceRows(printed,blocks,s.env.page,s)
  }
  leaves.push(printed);
  return printed
 };
 if(parts.length===1)input=edit(input,styles[0]);
 else{
  const {width:w,height:h}=input.canvas,result=canvas(w,h),g=result.getContext('2d'),lines=[],images=[],bands=[];
  const split=Math.round(w*gutter(u));
  for(let j=0;j<2;j++){
   const base=leafBuffer(buf,u,j).input,mod=edit(base,styles[j]),l=j?split:0,dx=j?w-split:split;
   g.drawImage(mod.canvas,l,0,dx,h);
   lines.push(...mapRegions(mod.lines||[],0,0,1,1,j?gutter(u):0,0,j?1-gutter(u):gutter(u),1));
   images.push(...mapRegions(mod.images||[],0,0,1,1,j?gutter(u):0,0,j?1-gutter(u):gutter(u),1));
   bands.push(...mapRegions(mod.bands||[],0,0,1,1,j?gutter(u):0,0,j?1-gutter(u):gutter(u),1))
  }
  input={...input,canvas:result,lines,images,bands,flow:styles.some(s=>!!s.layout)}
 }
 return buf.edited={key:k,leaves,styles,printReady:true,input,under:buf.under,cache:new Map()}
}
function keepSource(s){
 const hasLayout=(s.a>0&&(s.a!==7||s.flow==='preset')&&s.mix<100)||(s.b>0&&(s.b!==7||s.flow==='preset')&&s.mix>0)||GROUPS[0][2].some(([k])=>k!=='hand'&&s.on[k]&&s.v[k]);
 return !!s.power&&!!(s.variant||pathShare(s)||(s.keep||s.noDup)&&hasLayout)
}
function mapOptions(s,level,src){
 return {level,x:(s.mapX??55)/100,y:(s.mapY??46)/100,number:s.folio||1,spread:s.isSpread??src.width>src.height*1.11,
  seed:s.seed,color:s.mapInk||mapDefaults.mapInk,accent:s.mapDot||mapDefaults.mapDot,
  density:(s.mapDensity??100)/100,grid:(s.mapGrid??100)/100,route:(s.mapRoute??100)/100,scale:(s.mapScale??100)/100}
}
function mapPlate(g,src,s,level){
 g.save();g.fillStyle='#fff';g.fillRect(0,0,src.width,src.height);
 window.cartography(g,src.width,src.height,mapOptions(s,level,src));g.restore()
}
const plateMasks=new WeakMap();
function inkPlate(input){
 if(plateMasks.has(input))return plateMasks.get(input);
 const src=input.canvas,w=src.width,h=src.height,c=canvas(w,h),g=c.getContext('2d',{willReadFrequently:true});
 g.drawImage(src,0,0);
 const pix=g.getImageData(0,0,w,h),d=pix.data;
 // Only blank paper may show the map. A light, even completely white, part
 // of an image is protected by the image box independently of ink colour.
 for(let j=0;j<d.length;j+=4)if(d[j]===255&&d[j+1]===255&&d[j+2]===255)d[j+3]=0;
 g.putImageData(pix,0,0);
 function preserve(list,pad){
  if(!list?.length)return;
  g.save();g.beginPath();
  for(const r of list){
   if(!(r.w>0&&r.h>0))continue;
   if(r.paper){g.rect(Math.floor(r.x*w),Math.floor(r.y*h),Math.ceil((r.x+r.w)*w)-Math.floor(r.x*w),Math.ceil((r.y+r.h)*h)-Math.floor(r.y*h));continue}
   const dy=Math.min(3,pad*r.h*h),dx=Math.max(dy,Math.min(w*.0026,2));
   g.rect(Math.floor(r.x*w-dx),Math.floor(r.y*h-dy),Math.ceil(r.w*w+2*dx+1),Math.ceil(r.h*h+2*dy+1))
  }
  g.clip();g.drawImage(src,0,0);g.restore()
 }
 preserve(input.bands,0);preserve(input.flow?input.lines.filter(q=>!q.px||q.role==='folio'):input.lines,.06);preserve(input.images,0);
 plateMasks.set(input,c);return c
}
function pageField(s,split,spread){
 const strength=clamp(stageAmount(s),0,2),map=mapShare(s);
 const safe=s.read==='on'?.32:1,amount=map?s.mapWarp??100:60;
 const t=Math.min(1.85,strength*amount/100)*safe;
 const angle=(s.a*19+s.b*7)%31,ax=(s.mapX??55)/100,ay=(s.mapY??46)/100;
 const phase=map?0:angle/4;
 const part=side=>spread?side?[split,1-split]:[0,split]:[0,1];
 // Positive margins define an exact, non-folding map with analytic inverse.
 function horizontal(y,side){
  const x=spread?(side?.75:.25):.5;
  const bias=clamp(.5+(ax-x)*.85,.04,.96);
  const wave=Math.sin((y-ay)*5.45+phase+side*.37),slow=Math.sin(y*3.8+phase-.5);
  const m=t*(.036+.104*bias+.049*wave+.018*slow),n=t*(.042+.10*(1-bias)-.034*wave);
  const l=Math.max(.003*t,m),r=Math.max(.003*t,n);
  return [l,1-l-r]
 }
 function vertical(x){
  const wave=Math.sin((x-ax)*(spread?11.8:6.35)+phase*.7);
  const ripple=Math.sin((x-ax)*(spread?21:12)+ay*3.1);
  const lift=t*(.062+.045*wave+.011*ripple),foot=t*(.041-.029*wave+.008*ripple);
  return [lift,1-lift-foot]
 }
 function point(x,y,side=spread&&x>=split?1:0){
  const [l,w]=part(side),[a,b]=horizontal(y,side),u=l+w*a+(x-l)*b,[c,d]=vertical(u);
  return [u,c+d*y]
 }
 return branchField(s,split,spread,{point,horizontal,vertical,t,part})
}
function warpPage(input,s,u,art){
 const src=input.canvas,W=src.width,H=src.height,spread=!!u.spread,split=gutter(u);
 const field=pageField(s,split,spread),plate=inkPlate(input);
 if(usesFrames(s)&&input.lines.length){
  const c=canvas(W,H),g=c.getContext('2d');g.drawImage(art,0,0);g.drawImage(plate,0,0);return c
 }
 return window.warpSheet(plate,art,field,spread)
}
function warpRegions(input,s,u){
 if(usesFrames(s)&&input.lines.length)return [...input.lines.map(q=>({...q,type:'text',fontSize:q.px||q.h*.92})),...input.images.map(q=>({...q,type:'image'}))];
 const field=pageField(s,gutter(u),u.spread);
 return [...(input.images||[]).map(q=>({...q,type:'image'})),...(input.lines||[]).map(q=>({...q,type:'text'}))].map(q=>{
  const side=Number(!!u.spread&&q.x+q.w/2>=gutter(u));
  const points=[];
  for(let i=0;i<=12;i++){
   for(const j of [0,1]){
    points.push(field.point(q.x+q.w*i/12,q.y+q.h*j,side),field.point(q.x+q.w*j,q.y+q.h*i/12,side))
   }
  }
  const xs=points.map(a=>a[0]),ys=points.map(a=>a[1]),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  const p=field.point(q.x,q.y,side),r=field.point(q.x+q.w,q.y,side);
  return {...q,x,y,w,h,uw:w,uh:Math.min(h,q.h),fontSize:q.h*.88,angle:Math.atan2((r[1]-p[1])*input.canvas.height,(r[0]-p[0])*input.canvas.width)*180/Math.PI}
 })
}
function material(buf,u,edge,out,original=false,clear=false){
 if(original)return renderMaterial(buf,u,edge,out,original,clear);
 const scene=liveScene(u,buf,clear);
 buf.photoReport19=scene?.photoReport19;
 buf.edgeReport20=scene?.edgeReport20;
 buf.edgeTargets20=scene?.edgeTargets20;
 if(scene){
  buf.readReport=scene.readReport||[];
  if(out&&typeof sheet!=='undefined'&&out===sheet){
   buf.pointReport13=scene.pointReport13||nativePoints13(u,scene);
   if((pageLead17(u,0)||pageLead17(u,1))&&scene.items.some(q=>q.spaced17)){
    const keys=new Set(scene.items.filter(q=>q.spaced17&&isBody14(q)).map(q=>proKey(q)));
    for(const v of issueOverlap11(scene))if(v.code==='textOverlap'&&v.extra.split('|').some(k=>keys.has(k))){
     const side=pointLeaf13(u,v.q,scene.fold||gutter(u),scene.w/scene.h);
     if(buf.pointReport13[side])buf.pointReport13[side].crowded=true
    }
   }
  }
  const screen=!!(out&&typeof sheet!=='undefined'&&out===sheet&&typeof SVGTextContentElement!=='undefined');
  if(screen)mountLive(scene);
  return renderLiveScene(scene,edge,out,screen)
 }
 if(out&&typeof sheet!=='undefined'&&out===sheet&&typeof SVGTextContentElement!=='undefined')mountLive(null);
 const b=sourceEdition(u,buf);
 if(b!==buf){
  b.freeze=buf.freeze;b.skipStories=buf.skipStories;b.vector=buf.vector;
  if(!buf.freeze)delete b.frozen
 }
 b.pointReport13=null;b.edgeReport20=null;b.edgeTargets20=null;
 const im=renderMaterial(b,u,edge,out,false,clear);
 if(b!==buf){buf.readReport=b.readReport;buf.pointReport13=b.pointReport13;buf.edgeReport20=b.edgeReport20;buf.edgeTargets20=b.edgeTargets20}
 if(typeof pubPaintFallback==='function')pubPaintFallback(u,im,buf);
 return im
}
