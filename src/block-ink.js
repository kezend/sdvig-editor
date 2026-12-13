// Paint the typesetter's plans in two passes. The source always refers to the
// immutable, already retouched leaf, even when two edited paragraphs overlap.
function drawBlockEdits(input,plans=[]){
 const {canvas:src,lines=[],images=[]}=input,W=src.width,H=src.height;
 const out=canvas(W,H),g=out.getContext('2d',{willReadFrequently:true});
 g.drawImage(src,0,0);
 const erase=new Set(),paint=[];
 for(const plan of plans){
  for(const i of plan.erase||[])if(lines[i])erase.add(i);
  for(const q of plan.paint||[])if(q?.text&&q.px>0)paint.push(q)
 }
 if(!erase.size&&!paint.length)return out;
 const box=q=>({
  x:Math.max(0,Math.floor(q.x*W)),y:Math.max(0,Math.floor(q.y*H)),
  r:Math.min(W,Math.ceil((q.x+q.w)*W)),b:Math.min(H,Math.ceil((q.y+q.h)*H))
 });
 const overlaps=(a,b)=>a.x<b.r&&b.x<a.r&&a.y<b.b&&b.y<a.b;
 const boxes=lines.map(box),photos=images.map(box),regions=[];
 let left=W,top=H,right=0,bottom=0;
 for(const i of erase){
  const q=boxes[i];
  if(!(q.r>q.x&&q.b>q.y))continue;
  regions.push({...q,i});left=Math.min(left,q.x);right=Math.max(right,q.r);
  top=Math.min(top,q.y);bottom=Math.max(bottom,q.b)
 }
 if(regions.length){
  // One readback for the whole edit. Include one outer sample on each side
  // so the tails of a glyph don't become the source for a repair.
  left=Math.max(0,left-1);top=Math.max(0,top-1);
  right=Math.min(W,right+1);bottom=Math.min(H,bottom+1);
  const original=g.getImageData(left,top,right-left,bottom-top);
  const data=original.data,stride=original.width;
  const at=(x,y)=>4*((y-top)*stride+x-left);
  for(const q of regions){
   const {x,y,r,b,i}=q,sw=r-x,sh=b-y;
   const palette=runPalette(data,stride,x-left,y-top,r-left,b-top);
   if(!palette)continue;
   const {bg,fg}=palette,photosHere=photos.filter(p=>overlaps(q,p));
   // On flat paper choose an actual near-background RGB triplet. This avoids
   // a faint rectangular stain from anti-aliased samples in the dominant bin.
   let stock=bg,score=0;
   const freq=new Map();
   for(let pass=0;pass<2;pass++)for(let u=x;u<r;u+=Math.max(1,Math.floor(sw/100))){
    const k=at(u,pass?b-1:y);
    if(Math.abs(data[k]-bg[0])+Math.abs(data[k+1]-bg[1])+Math.abs(data[k+2]-bg[2])>13)continue;
    const col=(data[k]<<16)|(data[k+1]<<8)|data[k+2],n=(freq.get(col)||0)+1;
    freq.set(col,n);
    if(n>score){score=n;stock=[data[k],data[k+1],data[k+2]]}
   }
   if(!photosHere.length){
    g.fillStyle='rgb('+stock.join(',')+')';g.fillRect(x,y,sw,sh);
    continue
   }
   // There is no separate ink layer in a rasterised photograph. Rebuild only
   // pixels consistent with a mixture of local texture and the old ink.
   const c=lines[i].color;
   const ink=/^#[0-9a-f]{6}$/i.test(c)?[1,3,5].map(k=>parseInt(c.slice(k,k+2),16)):fg;
   const band=g.createImageData(sw,sh),dest=band.data,vertical=sh>sw*1.65;
   for(let py=y;py<b;py++)for(let px=x;px<r;px++){
    const srcAt=at(px,py),v=4*((py-y)*sw+px-x);
    dest[v+3]=data[srcAt+3];
    if(!photosHere.some(p=>px>=p.x&&px<p.r&&py>=p.y&&py<p.b)){
     dest[v]=stock[0];dest[v+1]=stock[1];dest[v+2]=stock[2];continue
    }
    const lo=vertical?at(Math.max(0,x-1),py):at(px,Math.max(0,y-1));
    const hi=vertical?at(Math.min(W-1,r),py):at(px,Math.min(H-1,b));
    const t=vertical?(px-x+1)/(sw+1):(py-y+1)/(sh+1);
    const a=data[lo]*(1-t)+data[hi]*t,d=data[lo+1]*(1-t)+data[hi+1]*t,e=data[lo+2]*(1-t)+data[hi+2]*t;
    const vr=ink[0]-a,vg=ink[1]-d,vb=ink[2]-e;
    const dr=data[srcAt]-a,dg=data[srcAt+1]-d,db=data[srcAt+2]-e;
    const norm=vr*vr+vg*vg+vb*vb,alpha=(vr*dr+vg*dg+vb*db)/(norm||1);
    const residual=Math.abs(dr-alpha*vr)+Math.abs(dg-alpha*vg)+Math.abs(db-alpha*vb);
    if(norm>400&&alpha>.05&&alpha<1.22&&residual<12+alpha*40){
     dest[v]=a;dest[v+1]=d;dest[v+2]=e
    }else{
     dest[v]=data[srcAt];dest[v+1]=data[srcAt+1];dest[v+2]=data[srcAt+2]
    }
   }
   g.putImageData(band,x,y)
  }
  // Two neighbouring baselines can share edge pixels after rounding.
  // Preserve the source where an untouched run crosses the erase box.
  for(let i=0;i<boxes.length;i++)if(!erase.has(i)){
   const p=boxes[i];
   for(const q of regions)if(overlaps(p,q)){
    const x=Math.max(p.x,q.x),y=Math.max(p.y,q.y);
    g.putImageData(original,left,top,x-left,y-top,Math.min(p.r,q.r)-x,Math.min(p.b,q.b)-y)
   }
  }
 }
 g.textBaseline='alphabetic';g.textAlign='left';
 for(const q of paint){
  const size=q.px*H/100;
  g.save();
  g.translate(q.x*W,q.baseline*H);g.scale(size*(q.sx??1),size);
  g.font=fontCSS(faceFor(q.font,q.weight),100);
  g.letterSpacing=(q.tracking??0)+'px';
  g.fillStyle=q.color||'#161616';
  if(q.justify){
   const words=q.text.split(' '),ws=words.map(t=>g.measureText(t).width);
   const gap=(q.w*W/(size*(q.sx||1))-ws.reduce((a,b)=>a+b,0))/(words.length-1);
   let x=0;words.forEach((word,j)=>{g.fillText(word,x,0);x+=ws[j]+gap})
  }else g.fillText(q.text,0,0);
  g.restore()
 }
 return out
}
