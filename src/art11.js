// A generated path has no PDF object number. Address it by preset, side,
// primitive class and drawing order. The artist's own images never enter it.
function readArt11(o,raw){
 if(!raw?.art||typeof raw.art!=='object')return;
 for(const [key,s] of Object.entries(raw.art).slice(0,3000)){
  if(!s||!/^[0-9]{1,4}-[0-9]{1,4}-[012]-(line|rect|ellipse)-[0-9]{1,6}$/.test(key))continue;
  const v={};
  if(/^#[a-f0-9]{6}$/i.test(s.color))v.color=s.color;
  for(const [k,min,max] of [['power',0,200],['powerBase',0,200],['opacity',.01,1],['stroke',.00001,.2],['dx',-1,1],['dy',-1,1]])
   if(Number.isFinite(s[k]))v[k]=clamp(s[k],min,max);
  if(Object.keys(v).length)(o.art??={})[key]=v
 }
}
function artList11(u,scene){
 const ids=new Map(),list=[];
 if(!scene)return list;
 for(const [i,q] of scene.items.entries()){
  if(q.background||q.manual||q.uid||!['line','ellipse','rect'].includes(q.type)||q.generated==='texture'||q.type==='rect'&&q.w*q.h>.38)continue;
  if(q.type==='line'&&(!q.points||q.points.length<2))continue;
  const side=u.spread?((q.clip?.[0]??q.x??q.points?.[0]?.[0]??0)>=.49?1:0):2;
  const s=u.prev?.[side]?.local?u.prev[side].s:u.s;
  const root=(s.a||0)+'-'+(s.b||0)+'-'+side+'-'+q.type,slot=ids.get(root)||0;
  ids.set(root,slot+1);list.push({i,q,key:q.artKey16?.slice(6)||root+'-'+slot})
 }
 return list
}
function applyArt11(u,scene){
 const patches=u.work11?.art;if(!scene||!patches)return scene;
 const items=scene.items.slice();
 for(const {q,i,key} of artList11(u,scene)){
  const p=patches[key];if(!p)continue;
  const t={...q};
  if(p.color)t.color=p.color;
  if(p.opacity!=null)t.opacity=p.opacity;
  if(p.stroke!=null&&q.type==='line')t.stroke=p.stroke;
  if(p.dx||p.dy){
   const x=p.dx||0,y=p.dy||0;
   if(t.points)t.points=t.points.map(([a,b])=>[a+x,b+y]);
   if(t.x!=null){t.x+=x;t.y+=y}
  }
  personalShape(t,p.power,p.powerBase??pageStyle(u,+key.split('-')[2]).power);
  items[i]=t
 }
 return {...scene,items}
}
