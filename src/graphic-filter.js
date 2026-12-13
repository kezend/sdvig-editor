// Preserve all native assets, the sheet itself and every text run. A background
// image can also be original PDF artwork, so only mark private press plates.
function classifyGenerated(q){
 if(!q||q.type==='text'||q.manual)return '';
 if(q.generated==='marks'||q.generated==='texture'||q.generated==='shapes')return q.generated;
 if(q.background||q.uid)return '';
 if(q.type==='line'||q.type==='ellipse'&&q.stroke)return 'marks';
 if(q.type==='rect'||q.type==='ellipse')return 'shapes';
 return ''
}

function graphicMask(s){
 if(s.graphics===false)return 7;
 return (s.hideMarks?1:0)|(s.hideShapes?2:0)|(s.hideTexture?4:0)
}

// Only these controls draw on the private ornament sheet. In particular
// the black-and-white treatment of a native photo remains independent.
function graphicEffects(s,mask){
 if(!mask)return s;
 const on={...s.on};
 if(mask&1)on.hand=false;
 for(const [name] of GROUPS[6][2])if(mask&(name==='bar'?2:1))on[name]=false;
 if(mask&4)for(const [name] of GROUPS[5][2])on[name]=false;
 if(mask&2)for(const g of [1,3,4])for(const [name] of GROUPS[g][2])on[name]=false;
 return {...s,on}
}

// A combined bitmap may include both outlines and grain. Repaint only
// the requested classes instead of dropping the entire bitmap. Keep the
// callback off scene objects so serialisation and project history stay small.
const graphicReplays=new WeakMap();
function rememberPlate(bitmap,mask,replay){
 graphicReplays.set(bitmap,{mask,replay})
}
function graphicLayer(q,mask){
 const meta=graphicReplays.get(q.bitmap);
 if(!meta||meta.mask===mask)return q;
 if(meta.lastMask!==mask){
  meta.last=meta.replay(mask);
  meta.lastMask=mask
 }
 const {bitmap,generated}=meta.last;
 return {...q,bitmap,generated}
}

function graphicLight(color){
 const hex=inkHex(color);
 if(!hex)return NaN;
 const channel=i=>{
  const value=parseInt(hex.slice(i,i+2),16)/255;
  return value<=.04045?value/12.92:Math.pow((value+.055)/1.055,2.4)
 };
 return .2126*channel(1)+.7152*channel(3)+.0722*channel(5)
}
function filterGenerated(items,s,ratio){
 const mask=graphicMask(s);
 if(!mask)return items;
 const hidden={marks:mask&1,shapes:mask&2,texture:mask&4};
 const out=[];
 let backing=false;
 for(const q of items){
  const kind=classifyGenerated(q);
  if(!kind){out.push(q);continue}
  if(kind==='shapes'||q.printBacking)backing=true;
  if(mask===7)continue;
  if(q.type==='image'&&graphicReplays.has(q.bitmap)){
   const part=graphicLayer(q,mask);
   if(!hidden[classifyGenerated(part)])out.push(part)
  }else if(!hidden[kind])out.push(q)
 }
 // Negative type and fine white outlines used to sit on solid dark shapes.
 // After removing that support, preserve the runs, their IDs and geometry.
 if(!(mask&2)||!backing)return out;
 const sheet=graphicLight(livePaper(s));
 const papers=out.filter(q=>q.background&&q.type==='rect');
 return out.map(q=>{
  if(q.type!=='text'&&q.type!=='line'&&q.type!=='ellipse')return q;
  let paper=sheet;
  if(papers.length){
   const [cx,cy]=q.points?.[0]||[q.x+q.w/2,q.y+q.h/2];
   const area=papers.findLast(p=>cx>=p.x&&cx<=p.x+p.w&&cy>=p.y&&cy<=p.y+p.h);
   if(area)paper=graphicLight(area.color)
  }
  const ink=graphicLight(q.color);
  const contrast=(Math.max(paper,ink)+.05)/(Math.min(paper,ink)+.05);
  const floor=q.type==='text'&&q.role!=='accent'?2.7:1.9;
  return contrast<floor?{...q,color:paper>.179?'#171719':'#ffffff'}:q
 })
}
