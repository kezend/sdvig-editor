// Reversible ink substitutions. Only vector ink and isolated graphic plates
// are eligible. Leave photos (including red ones), source bytes and edits alone.
const redRule={from:'#ff0000',to:'#000000',fuzz:38};
const swapHex=x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x);
const validSwap=q=>q&&swapHex(q.from)&&swapHex(q.to)&&Number.isFinite(q.fuzz);
const copySwap=q=>({from:q.from.toLowerCase(),to:q.to.toLowerCase(),fuzz:clamp(q.fuzz,0,100)});
const redSwap=q=>q.from===redRule.from&&q.to===redRule.to&&q.fuzz===redRule.fuzz;
function inkHex(color){
 if(typeof color!=='string')return '';
 const s=color.toLowerCase().trim();
 if(s==='black')return '#000000';
 if(s==='white')return '#ffffff';
 if(/^#[0-9a-f]{3}$/.test(s))return '#'+Array.from(s.slice(1),c=>c+c).join('');
 if(/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(s))return s.slice(0,7);
 if(s.startsWith('rgb')){
  const vals=s.match(/[\d.]+/g);
  if(vals?.length>=3)return '#'+vals.slice(0,3).map(v=>Math.round(clamp(+v,0,255)).toString(16).padStart(2,'0')).join('')
 }
 return ''
}
function swapFunction(rules){
 const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
 function hue(r,g,b,c){
  const m=Math.max(r,g,b);
  return ((m===r?(g-b)/c:m===g?2+(b-r)/c:4+(r-g)/c)*60+360)%360
 }
 const sub=rules.map(({from,to,fuzz})=>{
  const [x,y,z]=rgb(from),d=Math.max(x,y,z)-Math.min(x,y,z),h=hue(x,y,z,d);
  const replace=(r,g,b)=>{
   const error=Math.max(Math.abs(r-x),Math.abs(g-y),Math.abs(b-z));
   if(!error)return true;
   if(!fuzz)return false;
   const c=Math.max(r,g,b)-Math.min(r,g,b);
   if(d<25)return error<=1.45*fuzz&&c<25;
   if(c<Math.max(9,32-fuzz*.5))return false;
   const angle=Math.abs(hue(r,g,b,c)-h);
   return Math.min(360-angle,angle)<=fuzz*.48&&error<=6.5*fuzz
  };
  return {replace,rgb:rgb(to),to}
 });
 return (r,g,b)=>{
  let result;
  for(const a of sub)if(a.replace(r,g,b)){result=a;[r,g,b]=a.rgb}
  return result
 }
}
function swapPaint(value,fn){
 const hex=inkHex(value);
 if(!hex||!fn)return value;
 const m=fn(parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16));
 if(!m)return value;
 if(value.startsWith('rgba'))return 'rgba('+m.rgb.join(',')+','+(value.match(/[\d.]+/g)?.[3]||1)+')';
 return m.to+(value.startsWith('#')&&value.length===9?value.slice(7):'')
}
const swappedPlates=new WeakMap();
function swapPlate(bitmap,fn,key){
 const cache=swappedPlates.get(bitmap);
 if(cache?.key===key)return cache.copy;
 const copy=canvas(bitmap.width,bitmap.height),g=copy.getContext('2d');
 g.drawImage(bitmap,0,0);
 const image=g.getImageData(0,0,copy.width,copy.height),d=image.data;
 let prev=-1,replace;
 for(let i=0;i<d.length;i+=4){
  if(!d[i+3])continue;
  const k=(d[i]<<16)|(d[i+1]<<8)|d[i+2];
  if(prev!==k){prev=k;replace=fn(d[i],d[i+1],d[i+2])}
  if(replace){d[i]=replace.rgb[0];d[i+1]=replace.rgb[1];d[i+2]=replace.rgb[2]}
 }
 g.putImageData(image,0,0);swappedPlates.set(bitmap,{key,copy});return copy
}
function inkScene(items,u,seam,ratio){
 const parts=spreadParts(u),rules=i=>parts?.[i]?.s.swaps??u.s.swaps??[];
 const a=rules(0),b=rules(1);
 if(!a.length&&!b.length)return items;
 const key=[JSON.stringify(a),JSON.stringify(b)],same=!seam||key[0]===key[1];
 const f=[a.length?swapFunction(a):null,!same&&b.length?swapFunction(b):null];
 function apply(q,i){
  if(!f[i])return q;
  if(q.type==='image'){
   if(q.separateArt)return {...q,bitmap:swapPlate(q.bitmap,f[i],key[i])};
   return q
  }
  const color=swapPaint(q.color,f[i]);
  return color===q.color?q:{...q,color}
 }
 if(same)return items.map(q=>apply(q,0));
 return items.flatMap(q=>{
  if(q.type==='image'&&!q.separateArt)return q;
  const box=q.type==='text'?liveBox(q,ratio):q;
  if(box.x+box.w<=seam)return apply(q,0);
  if(box.x>=seam)return apply(q,1);
  const l=apply(q,0),r=apply(q,1);
  if(l.color===r.color&&l.bitmap===r.bitmap)return l;
  return [liveSideClip(l,0,seam),liveSideClip(r,seam,1)].filter(Boolean)
 })
}
