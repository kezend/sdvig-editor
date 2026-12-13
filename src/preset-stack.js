// The first recipe is the spread's ordinary editable state. Additional
// recipes hold only their own controls. Derived states never enter save/undo.
const graphicsKeys=['graphics','hideShapes','hideMarks','hideTexture','hideAccents'];
const stackKeys=['baseWeight','baseMuted','baseNoGraphics','stack','parts12','fx12','basePower12'];
function clearStack(s){for(const k of stackKeys)delete s[k]}
function readStack(dest,src){
 for(const k of graphicsKeys)if(typeof src[k]==='boolean')dest[k]=src[k];
 cleanParts12(src,dest);
 if(src.customRefs12===true)dest.customRefs12=true;
 if(!Array.isArray(src.stack))return;
 const valid=src.stack.filter(r=>r&&Number.isInteger(r.edition)&&!!COLLECTION[r.edition]&&Number.isFinite(r.power)&&Number.isFinite(r.weight));
 if(!valid.length)return;
 dest.stack=valid.slice(0,COLLECTION.length).map(r=>cleanParts12(r,{edition:r.edition,power:clamp(r.power,0,200),weight:clamp(r.weight,0,100),muted:!!r.muted,graphics:r.graphics!==false}));
 dest.baseWeight=Number.isFinite(src.baseWeight)?clamp(src.baseWeight,0,100):100;
 if(Number.isFinite(src.basePower12))dest.basePower12=clamp(src.basePower12,0,200);
 else {dest.basePower12=dest.power;dest.power=100}
 dest.baseMuted=!!src.baseMuted;dest.baseNoGraphics=!!src.baseNoGraphics
}
function presetRows(s){
 return [{edition:s.edition,power:s.basePower12??s.power,parts12:s.parts12,fx12:s.fx12,weight:s.baseWeight??100,muted:!!s.baseMuted,graphics:!s.baseNoGraphics},...(s.stack||[])]
}
function rowName(s,r,i){
 if(i||r.edition>=0)return COLLECTION[r.edition]?.[0]||'Пресет';
 return !reflowId(s)&&!countOn(s)?'Оригинал':seriesLabel(s)
}
// Normalise integer percentages with largest remainders, preserving exact
// endpoints. Moving any one slider divides the other shares proportionally.
function sharesOf(rows,total=100){
 if(!rows.length)return [];
 const n=rows.reduce((a,r)=>a+r.weight,0);
 const ideal=rows.map(r=>total*(n?r.weight/n:1/rows.length));
 const out=ideal.map(Math.floor);
 const order=out.map((v,i)=>i).sort((a,b)=>(ideal[b]-out[b])-(ideal[a]-out[a]));
 let remaining=total-out.reduce((a,b)=>a+b,0);
 for(let i=0;i<remaining;i++)out[order[i]]++;
 return out
}
function setPresetShare(s,index,value,ratio){
 const rows=presetRows(s),original=ratio||rows;
 const k=clamp(Math.round(value),0,100);
 const rest=sharesOf(original.filter((r,i)=>i!==index),100-k);
 let p=0;
 rows.forEach((r,i)=>{
  const v=i===index?k:rest[p++];
  if(i)s.stack[i-1].weight=v;else s.baseWeight=v
 })
}
function addPresetLayer(s,edition){
 if(!catalogEditions.includes(edition)||(s.stack?.length||0)>=COLLECTION.length)return;
 editableMix12(s);
 s.stack??=[];
 s.stack.push({edition,power:100,weight:0,graphics:true,muted:false});
 setPresetShare(s,s.stack.length,Math.round(100/(s.stack.length+1)))
}
function removePresetLayer(s,i){
 if(!s.stack?.length)return;
 const rows=presetRows(s);rows.splice(i,1);
 if(i===0){
  const first=rows[0];
  const next=recipe(first.edition,s);
  editableMix12(s);
  const master=s.power;
  delete s.parts12;delete s.fx12;delete s.customRefs12;
  Object.assign(s,next,{power:master,basePower12:first.power,baseMuted:first.muted,baseNoGraphics:first.graphics===false});
  cleanParts12(first,s);
  s.stack.shift()
 }else s.stack.splice(i-1,1);
 if(!s.stack.length){
  const rest=rows[0],preserve=cleanParts12(rest,{});
  s.power=rest.muted?0:clamp(rest.power*(s.basePower12==null?1:s.power/100),0,200);
  if(rest.graphics===false)s.graphics=false;
  clearStack(s);Object.assign(s,preserve);return
 }
 const weights=sharesOf(rows);
 s.baseWeight=weights[0];s.stack.forEach((r,k)=>r.weight=weights[k+1])
}
function activePresetLayers(s){
 const rows=presetRows(s),base={...s};
 clearStack(base);
 const enabled=rows.map((r,key)=>({...r,key})).filter(r=>!r.muted&&r.weight>0&&(!r.parts12||r.parts12.length));
 const total=enabled.reduce((n,r)=>n+r.weight,0)||1;
 const layers=[];
 for(const r of enabled){
  let cfg=r.key?recipe(r.edition,base):{...base};
  cfg.power=clamp(r.power*(s.basePower12==null?1:s.power/100),0,200);
  for(const k of graphicsKeys)if(s[k]!=null)cfg[k]=s[k];
  cfg=channelState12(cfg,r);
  if(r.key&&s.variant){cfg.variant=s.variant;cfg.shapeMode=s.shapeMode}
  if(!cfg.power||!eff(cfg))continue;
  cfg.keep=true;cfg.flow='preset';
  layers.push({s:layoutSettings(cfg),key:r.key,parts12:r.parts12,graphics:r.graphics,share:r.weight/total})
 }
 const sum=layers.reduce((n,t)=>n+t.share,0);
 const independent=enabled.some(r=>r.parts12);
 for(const p of layers){
  // Zero strength contributes the unmodified sheet. Only one live source
  // participates, so move the remaining layouts towards their original.
  if(!independent&&sum<.999999)p.s={...p.s,power:p.s.power*sum};
  p.share/=sum
 }
 return layers.sort((a,b)=>b.share-a.share||a.key-b.key)
}
function stackUnit(u){
 if(!u?.s||bookRoll(u.s)||!hasMix12(u.s))return u;
 const parts=activePresetLayers(u.s);
 let s=parts[0]?.s;
 if(!s){s={...u.s,power:0,keep:true,variant:0,flow:'preset'};clearStack(s)}
 if(parts.length>1||parts.some(p=>p.parts12))s=stateForMix12(u.s,parts);
 if(!s.channels12&&parts.length===1&&parts[0].key)s={...s,mixSolo:s.edition};
 // Both halves retain their source text, manual edits, and font choices.
 // The mixture belongs to this spread and is never written to its leaves.
 const inherit=c=>{
  if(c.local)return c;
  const style={...c.s};clearStack(style);if(!bookRoll(style)){delete style.variant;delete style.shapeMode}
  return {...c,s:style}
 };
 return {...u,s,prev:u.prev?.map(inherit),halves:u.halves?.map(inherit)}
}
function layerFilter(stock,s,ratio){
 const filtered=filterGenerated(stock,s,ratio);
 return s.hideAccents?filtered.filter(q=>q.role!=='accent'):filtered
}
function composedStock(u,buf,b,page){
 if(u.s.channels12)return composeComponents12(u,buf,b,page);
 const stock=layerFilter(liveStock(u,buf,b),u.s,page.w/page.h);
 return u.s.mixSolo!=null?stock.map(q=>q.uid&&q.role==='accent'?{...q,uid:q.uid+'~p'+u.s.mixSolo}:q):stock
}
