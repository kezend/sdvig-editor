// Reorder the final printer's display list, never the source object list.
// Captions and their paper move together. A new composition can introduce
// new objects, so store moves against stable source IDs, not array indices.
function hasLayerMoves16(u){
 return !!(u.layerMoves16?.length||u.prev?.some(c=>c.layerMoves16?.length))
}
function readLayerMoves16(u,x){
 if(!Array.isArray(x.layerMoves16))return;
 const moves=[];
 for(const item of x.layerMoves16){
  if(![-2,-1,1,2].includes(item?.by)||!Array.isArray(item.ids))continue;
  const ids=item.ids.filter(k=>typeof k==='string'&&k&&k.length<=400);
  if(ids.length)moves.push({ids,by:item.by})
 }
 if(moves.length)u.layerMoves16=moves
}
function layerToken16(q){
 return q.layerId16||q.uid||q.bandFor||q.bandRows?.[0]||q.artKey16
}
function shiftedLayers16(list,{ids,by}){
 const match=new Set(ids),owns=id=>!!id&&(match.has(id)||match.has(pinKey(id)));
 const selected=q=>!q.background&&(owns(layerToken16(q))||q.bandRows?.some(owns));
 const part=[],rest=[];
 let low,high;
 for(const q of list){
  if(!selected(q))rest.push(q);
  else{part.push(q);low??=rest.length;high=rest.length}
 }
 if(!part.length)return list;
 const forward=by>0;
 let at=forward?rest.length:rest.findIndex(q=>!q.background);
 if(at<0)at=rest.length;
 if(Math.abs(by)===1){
  const next=forward?high:low-1;
  if(!rest[next]||rest[next].background)return list;
  const key=pinKey(layerToken16(rest[next]));
  at=next;
  // One neighbouring paragraph is one layer, including all its rows.
  if(key)while(rest[at+(forward?1:-1)]&&pinKey(layerToken16(rest[at+(forward?1:-1)]))===key)
   at+=forward?1:-1;
  if(forward)at++
 }
 if(low===high&&low===at)return list;
 return rest.slice(0,at).concat(part,rest.slice(at))
}
function orderedScene16(u,scene){
 if(!scene||!hasLayerMoves16(u))return scene;
 const moves=[...u.prev?.flatMap(c=>c.layerMoves16||[])||[],...u.layerMoves16||[]];
 // Geometry tools use the original draw order to name generated primitives.
 // Keep those names intact after lifting one of them above another.
 const names=new Map(artList11(u,scene).map(({i,key})=>[i,'shape@'+key]));
 let items=scene.items.map((q,i)=>names.has(i)?{...q,artKey16:names.get(i)}:q);
 let stock=scene.stock;
 for(const move of moves){
  items=shiftedLayers16(items,move);
  if(stock)stock=shiftedLayers16(stock,move)
 }
 return {...scene,items,stock}
}
