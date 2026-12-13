// A locked spread is excluded from operations, not copied to an image.
// Element pins preserve display runs and source IDs. Photos are resolved
// against each render's own decoded source, especially for print exports.
function isUnitLocked(u){
 return !!(u?.locked||u?.prev?.some(a=>a.locked)||u?.halves?.some(a=>a.locked))
}
function pinKey(uid){
 if(typeof uid!=='string')return '';
 const m=uid.match(/^(.+@text\.\d+)\.\d+$/);
 return m?m[1]+'.':uid
}
// A virtual side has local row numbers. The composed scene exposes the
// corresponding blockId / photo index on the wide source sheet.
function pinIdentity(u,q){
 const key=pinKey(q.uid);
 if(!key||u.prev||!u.part||u.part.cut)return key;
 const src=partKey(u.part);
 if(!key.startsWith(src+'L@')&&!key.startsWith(src+'R@'))return key;
 if(q.blockId!=null&&key.includes('@text.'))return src+'@text.'+q.blockId+'.';
 if(key.includes('@photo.'))return src+key.slice(src.length+1);
 return key
}
function pinForUid(u,uid){
 const key=pinKey(uid);
 return key&&u?.pins?.find(p=>p.key===key||p.items.some(q=>pinKey(q.uid)===key))
}
function isPinnedUid(u,uid){return !!pinForUid(u,uid)}
function isPinnedBlock(u,leaf,k){
 const id=leaf?.part&&partKey(leaf.part);
 return !!u?.pins?.some(p=>p.src===id&&p.rows?.includes(k))
}
function pinAsset(q,u){
 // Keep the input pixel source for both stock and manually edited objects.
 // A linked photograph can be cropped, repainted or replaced before pinning.
 const anchor=[u,...(u.prev||[])].map(a=>a.timeline?.anchor).find(a=>a?.source===q.uid);
 if(anchor?.asset&&anchor.source===q.uid&&typeof assets!=='undefined'&&assets[anchor.asset]===q.bitmap)return {native:true,asset:anchor.asset};
 const o=q.manual&&[...(u.objects||[]),...(u.prev||[]).flatMap(v=>v.objects||[])].find(a=>(a.liveId||a.lockId)===q.uid);
 const ratio=q.photoRatio||(q.bitmap?.width||1)/(q.bitmap?.height||1);
 if(!o&&!q.photoGray)return {native:true};
 const effect={ratio,gray:o?.gray??q.photoGray??0,contrast:o?.contrast??108,
  grain:o?.grain||0,panX:o?.panX||0,panY:o?.panY||0,crop:o?.crop||100};
 if(o){
  const d=baseSize(u);
  effect.ratio=q.w*(d.w/d.h)/q.h;
  if(o.asset)effect.asset=o.asset
 }
 return effect
}
function pinData(u,q){
 const v={};
 for(const k of ['uid','type','role','font','color','side','rowNo','blockId','text','x','y','w','h','px','sx','baseline','angle','tracking','weight','opacity','stroke','clip','frameX','frameW','gaps','justify','manual','photoGray','customInk','sourceIndex','from','rejoined','sourceRows','rows','rowId','originId','sourceSize','liveName'])if(q[k]!=null)v[k]=clone(q[k]);
 if(q.type==='image')v.photo=pinAsset(q,u);
 return v
}
function createPin(u,scene,uid,rows=[]){
 if(!uid||!scene)return null;
 const sample=scene.stock.find(q=>q.uid===uid);
 const key=pinIdentity(u,sample||{uid});
 const source=q=>pinIdentity(u,q)===key||pinKey(q.uid)===pinKey(uid);
 const items=scene.items.filter(source).map(q=>pinData(u,q));
 if(!items.length)return null;
 const stock=scene.stock.filter(source).map(q=>pinData(u,q));
 const src=key.includes('@text.')?key.split('@text.')[0]:null;
 const label=items[0].type==='image'?'Фотография':items.map(q=>q.text).join(' ').slice(0,80);
 return {key,src,rows:rows.slice(),label,items,stock}
}
function readLocks(u,x){
 if(x?.locked===true)u.locked=true;
 if(!Array.isArray(x?.pins))return;
 const result=[],seen=new Set();
 for(const p of x.pins){
  if(!p||typeof p.key!=='string'||!p.key||seen.has(p.key))continue;
  // The renderer only accepts serialised type and photo records. Neither
  // HTML content nor external image URLs are evaluated from the project.
  const safe=q=>q&&(pinIdentity(u,q)===p.key||q.manual&&p.stock?.some?.(t=>t&&t.uid===q.uid&&pinIdentity(u,t)===p.key))&&[q.x,q.y,q.w,q.h].every(Number.isFinite)&&q.w>0&&q.h>0&&
    (q.clip==null||Array.isArray(q.clip)&&q.clip.length===4&&q.clip.every(Number.isFinite))&&
    (q.type==='text'&&typeof q.text==='string'&&Number.isFinite(q.px)&&q.px>0&&Number.isFinite(q.baseline)||
     q.type==='image'&&q.photo&&(q.photo.native===true||Number.isFinite(q.photo.ratio)&&q.photo.ratio>0&&Number.isFinite(q.photo.crop)&&q.photo.crop>=100));
  if(!Array.isArray(p.items)||!p.items.length||!Array.isArray(p.stock)||!p.items.every(safe)||!p.stock.every(safe))continue;
  const rows=Array.isArray(p.rows)?p.rows.filter(k=>Number.isInteger(k)&&k>=0):[];
  seen.add(p.key);result.push({key:p.key,src:typeof p.src==='string'?p.src:null,rows,label:String(p.label||'Слой').slice(0,80),items:p.items,stock:p.stock})
 }
 if(result.length)u.pins=result
}
const pinnedPhotoCache=new WeakMap();
function lockScene(u,buf,scene){
 if(!u?.pins?.length)return scene;
 if(!scene&&typeof baseLiveScene==='function')scene=baseLiveScene({...u,s:{...u.s,keep:true}},buf);
 if(!scene)return scene;
 const sources=new Map(scene.stock.filter(q=>q.type==='image'&&q.uid).map(q=>[pinIdentity(u,q),q]));
 const decoded=new Map();
 function item(q){
  if(q.type!=='image')return {...q,locked:true};
  const source=sources.get(pinIdentity(u,q));
  const image=q.photo.asset?assets[q.photo.asset]:source?.sourceBitmap||source?.bitmap;
  if(!image)return null;
  const key=q.uid+JSON.stringify(q.photo);
  if(!decoded.has(key)){
   const old=pinnedPhotoCache.get(image);
   const output=q.photo.native?image:old?.key===key?old.bitmap:livePhoto(image,{...q.photo,w:q.photo.ratio,h:1},1);
   if(!q.photo.native)pinnedPhotoCache.set(image,{key,bitmap:output});
   decoded.set(key,output)
  }
  return {...q,locked:true,bitmap:decoded.get(key),sourceBitmap:image}
 }
 const byKey=new Map(u.pins.map(v=>[v.key,v]));
 const manual=new Map(scene.stock.filter(q=>q.uid).map(q=>[q.uid,pinIdentity(u,q)]));
 function substitute(list,which){
  const result=[],matched=new Set();
  // Keep z-order intact when locking a layer. Use the original line order
  // even if a later reflow produces a different number of lines.
  const placed=new Map();
  for(const [key,p] of byKey){
   const pinned=p[which].map(item).filter(Boolean);
   if(pinned.length)placed.set(key,pinned)
  }
  for(const q of list){
   const key=q.manual&&manual.has(q.uid)?manual.get(q.uid):pinIdentity(u,q);
   if(!placed.has(key)){result.push(q);continue}
   if(!matched.has(key)){result.push(...placed.get(key));matched.add(key)}
  }
  for(const [key,pinned] of placed)if(!matched.has(key))result.push(...pinned);
  return result
 }
 return {...scene,items:substitute(scene.items,'items'),stock:substitute(scene.stock,'stock')}
}
