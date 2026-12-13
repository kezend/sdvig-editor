// Work in the physical leaf's own coordinates. No dependence on the order of
// the PDF drawing commands or on the canvas resolution.
function classifyLeaf(input){
 const lines=input?.lines||[],W=input?.canvas?.width||.71,H=input?.canvas?.height||1;
 const caption=/^(?:рис\.?\s*\d|ил(?:л|люстрация)?\.?\s*\d|фиг\.?\s*\d|табл\.?\s*\d|fig(?:ure)?\.?\s*\d|plate\s+\d|(?:деталь|фрагменты?|источник|фото|примечание|source|note|credit|photo)\s*[:.])/iu;
 const entries=lines.map((q,i)=>{
  const text=String(q.text||'').trim(),vertical=text.length>=3&&q.h*H>1.65*q.w*W;
  const h=vertical?q.w*W/H:q.h;
  const folio=/^[-–—\s\[\]()]*\d{1,4}[-–—\s\[\]()]*$/.test(text)&&(q.y>.895||q.y+q.h<.055)&&h<.035;
  const note=folio||caption.test(text);
  return {i,text,h,y:q.y,vertical,note,valid:!!(text&&q.w>0&&q.h>0&&Number.isFinite(q.x+q.y+q.w+q.h))}
 });
 const main=entries.filter(t=>t.valid&&!t.note&&!t.vertical);
 const long=main.filter(t=>t.text.length>=12);
 const sizes=(long.length>=3?long:main).map(t=>t.h).sort((a,b)=>a-b);
 const base=sizes[Math.max(0,Math.floor(sizes.length*.4))]||.016;
 const lead=main.filter(t=>t.y<.37);
 const largest=lead.reduce((h,t)=>/^\d+[.\s]*$/.test(t.text)?h:Math.max(h,t.h),0)||sizes.at(-1)||base;
 const cover=lead.length<=6&&main.length<=12&&largest>.027;
 const roles=entries.map(({text,h,y,vertical,note,valid})=>{
  if(!valid||note)return 'note';
  const numbered=/^(?:\d{1,3}(?:\.\d{1,3})*\.?\s+\p{Lu}|(?:глава|часть|chapter)\s+\d)/iu.test(text);
  const head=h>=base*1.37||cover&&h>=.85*largest&&y<.37||
    (numbered&&h>=base*1.1&&y<.29&&text.length<82);
  // A short introductory paragraph alongside several tiny captions can be
  // well above the median on an illustrated leaf, but below its title.
  if(head&&!vertical&&(h>=largest*.64||h>.026)&&(h>.017||h>=base*1.55))return 'head';
  return h<base*.79||cover&&h<.012?'note':'body'
 });
 return roles
}
function sourceHeadingIndices(input){
 return classifyLeaf(input).flatMap((role,i)=>role==='head'?[i]:[])
}

// Infer stock and ink from this run only. A light run on a dark page and
// red marginal text on white paper may sit on the same spread.
function runPalette(data,stride,left,top,right,bottom){
 const W=right-left,H=bottom-top;
 const n=Math.max(1,Math.floor(Math.sqrt(W*H/2400)));
 const bins=new Map(),colors=[];
 let dominant=null;
 for(let y=top;y<bottom;y+=n)for(let x=left;x<right;x+=n){
  const k=4*(y*stride+x),r=data[k],g=data[k+1],b=data[k+2];
  const tile=(r>>4)*256+(g>>4)*16+(b>>4);
  const weight=(x<=left||y<=top||x>=right-n||y>=bottom-n)?4:1;
  let bin=bins.get(tile);
  if(!bin)bins.set(tile,bin=[0,0,0,0]);
  bin[0]+=r*weight;bin[1]+=g*weight;bin[2]+=b*weight;bin[3]+=weight;
  if(!dominant||bin[3]>dominant[3])dominant=bin;
  colors.push([r,g,b])
 }
 if(!dominant)return null;
 const bg=dominant.slice(0,3).map(x=>Math.round(x/dominant[3]));
 const dist=(r,g,b)=>Math.abs(r-bg[0])+Math.abs(g-bg[1])+Math.abs(b-bg[2]);
 const rank=new Uint32Array(766);
 for(const c of colors)rank[dist(...c)]++;
 let amount=0,limit=765;
 while(limit>0&&(amount+=rank[limit])<Math.max(1,colors.length*.014))limit--;
 const fg=[0,0,0];let count=0;
 for(const c of colors)if(dist(...c)>=limit){
  for(let k=0;k<3;k++)fg[k]+=c[k];
  count++
 }
 for(let k=0;k<3;k++)fg[k]=Math.round(fg[k]/Math.max(1,count));
 // At thumbnail scale the PDF renderer may have softened every ink pixel.
 if(limit<28)fg.fill(bg[0]*.25+bg[1]*.65+bg[2]*.1>128?24:244);
 return {fg,bg,limit}
}

function retouchInput(input,s={}){
 const finish=page=>s?.comps&&typeof window.composeBodyBlocks==='function'?window.composeBodyBlocks(page,s):page;
 const src=input?.canvas,lines=input?.lines;
 if(!src||!lines?.length||!s)return finish(input);
 const clean=c=>/^#[a-f0-9]{6}$/i.test(c)?c:null;
 const inkHead=clean(s.inkHead),inkBody=clean(s.inkBody);
 const space=Math.max(-15,Math.min(120,Number(s.headSpace)||0));
 if(!inkHead&&!inkBody&&!space&&!s.applyHead&&!s.applyBody&&!s.titles)return finish(input);
 const W=src.width,H=src.height,roles=classifyLeaf(input);
 const selected=[];
 for(let i=0;i<lines.length;i++){
  const q=lines[i],override=Object.hasOwn(s.titles||{},i)?s.titles[i]:'';
  const title=typeof override==='string'?override.trim().replace(/\s+/gu,' '):'';
  const head=roles[i]==='head'||!!title;
  if(!head&&roles[i]!=='body')continue;
  const ink=head?inkHead:inkBody,gap=head?space:0;
  const redraw=title||gap||(head?s.applyHead===true:s.applyBody===true);
  if(!redraw&&!ink)continue;
  if(!q.text?.trim()||!(q.w>0&&q.h>0&&isFinite(q.x+q.y+q.w+q.h)))continue;
  const family=head?s.headFamily:s.bodyFamily;
  const face=redraw&&typeof faceFor==='function'&&typeof fontCSS==='function'?
   faceFor(family||'Onest',head?s.headWeight||600:s.bodyWeight||400):null;
  if(!face&&!ink)continue;
  const text=title||q.text;
  const vertical=q.h*H>q.w*W*1.65&&q.text.length>=3;
  selected.push({i,q,face,text,vertical,head,renamed:title&&title!==q.text,gap,ink})
 }
 if(!selected.length)return finish(input);
 const out=canvas(W,H),g=out.getContext('2d',{willReadFrequently:true}),fixed=lines.slice();
 g.drawImage(src,0,0);
 const rgb=c=>'rgb('+c.join(',')+')';
 // Read one contiguous patch, not a GPU round-trip for each individual line.
 let left=W,top=H,right=0,bottom=0;
 for(const a of selected){
  const q=a.q;
  const x=Math.max(0,Math.floor(q.x*W)),y=Math.max(0,Math.floor(q.y*H));
  const r=Math.min(W,Math.ceil((q.x+q.w)*W)),b=Math.min(H,Math.ceil((q.y+q.h)*H));
  a.box=[x,y,r,b];left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,r);bottom=Math.max(bottom,b)
 }
 if(right<=left||bottom<=top)return finish(input);
 const patch=g.getImageData(left,top,right-left,bottom-top),data=patch.data,stride=patch.width;
 const groups=new Map();
 for(const a of selected){
  const {q,face,text,vertical,head,box:[x,y,r,b]}=a;
  if(r<=x||b<=y)continue;
  const palette=runPalette(data,stride,x-left,y-top,r-left,b-top);
  if(!palette)continue;
  const {fg,bg,limit}=palette;
  if(!face){
   // A colour-only operation changes ink coverage, not the PDF's type
   // outlines, hinting, kerning, or spacing. Never repaint a photo box.
   const target=[1,3,5].map(i=>parseInt(a.ink.slice(i,i+2),16));
   const dr=fg[0]-bg[0],dg=fg[1]-bg[1],db=fg[2]-bg[2],norm=dr*dr+dg*dg+db*db;
   const band=g.createImageData(r-x,b-y),pix=band.data;
   for(let yy=y;yy<b;yy++){
    const srcIndex=4*((yy-top)*stride+x-left);
    pix.set(data.subarray(srcIndex,srcIndex+4*(r-x)),4*(yy-y)*(r-x))
   }
   const overlaps=(input.images||[]).filter(p=>q.x+q.w>p.x&&q.x<p.x+p.w&&q.y+q.h>p.y&&q.y<p.y+p.h);
   if(norm>16)for(let yy=y;yy<b;yy++)for(let xx=x;xx<r;xx++){
    if(overlaps.length&&overlaps.some(p=>xx>=p.x*W&&xx<(p.x+p.w)*W&&yy>=p.y*H&&yy<(p.y+p.h)*H))continue;
    const k=4*((yy-y)*(r-x)+xx-x);
    const v=(pix[k]-bg[0])*dr+(pix[k+1]-bg[1])*dg+(pix[k+2]-bg[2])*db;
    const coverage=Math.min(1,v/norm);
    if(coverage<.005)continue;
    for(let c=0;c<3;c++)pix[k+c]=bg[c]+(target[c]-bg[c])*coverage
   }
   g.putImageData(band,x,y);
   fixed[a.i]={...q,color:a.ink};
   continue
  }
  a.palette=palette;
  const onImage=(input.images||[]).some(p=>q.x+q.w>p.x&&q.x<p.x+p.w&&q.y+q.h>p.y&&q.y<p.y+p.h);
  if(onImage&&limit>20){
   // Constrain the repair to ink-coloured pixels. Keep the rest of the
   // photograph and sample the immediate surroundings along the short axis.
   const band=g.createImageData(r-x,b-y),dest=band.data;
   const px=(xx,yy)=>4*((yy-top)*stride+xx-left);
   for(let yy=y;yy<b;yy++)for(let xx=x;xx<r;xx++){
    const at=px(xx,yy),v=4*((yy-y)*(r-x)+xx-x);
    const d=Math.abs(data[at]-fg[0])+Math.abs(data[at+1]-fg[1])+Math.abs(data[at+2]-fg[2]);
    if(d<limit*.8){
     const lo=vertical?px(x,yy):px(xx,y),hi=vertical?px(r-1,yy):px(xx,b-1);
     const t=vertical?(xx-x)/(r-x):(yy-y)/(b-y);
     for(let c=0;c<3;c++)dest[v+c]=(1-t)*data[lo+c]+t*data[hi+c]
    }else for(let c=0;c<3;c++)dest[v+c]=data[at+c];
    dest[v+3]=data[at+3]
   }
   g.putImageData(band,x,y)
  }else{
   g.fillStyle=rgb(bg);g.fillRect(x,y,r-x,b-y)
  }
  const span=vertical?q.h*H:q.w*W,cross=vertical?q.w*W:q.h*H;
  g.font=fontCSS(face,100);
  const m=g.measureText(text);
  const asc=m.actualBoundingBoxAscent||73,desc=Math.max(0,m.actualBoundingBoxDescent||0);
  const fitHeight=Math.min(cross/107,cross/(asc+desc+2));
  let offset=Math.max(0,m.actualBoundingBoxLeft||0);
  let width=Math.max(.01,m.width,(m.actualBoundingBoxLeft||0)+(m.actualBoundingBoxRight||0));
  if(a.gap&&text.length>1){
   // Compute the advances explicitly: Safari, PDF export and the thumbnail
   // renderer may not provide the canvas letterSpacing property.
   const letters=typeof Intl.Segmenter==='function'?
    Array.from(new Intl.Segmenter('ru',{granularity:'grapheme'}).segment(text),s=>s.segment):Array.from(text);
   let x=0,right=0;
   a.glyphs=letters.map(ch=>{
    const metrics=g.measureText(ch),at=x;
    offset=Math.max(offset,(metrics.actualBoundingBoxLeft||0)-at);
    right=Math.max(right,at+Math.max(metrics.actualBoundingBoxRight||0,metrics.width));
    x+=Math.max(metrics.width*.12,metrics.width+a.gap);
    return {ch,at}
   });
   width=Math.max(.01,offset+right)
  }
  const widthFit=span/(width*fitHeight);
  const key=face.id+'/'+Math.round(cross*1000/H)+'/'+head;
  Object.assign(a,{key,asc,desc,span,cross,width,fitHeight,widthFit,offset});
  if(!groups.has(key))groups.set(key,[]);
  if(!a.renamed&&!a.gap)groups.get(key).push(widthFit)
 }
 for(const [key,values] of groups){
  values.sort((a,b)=>a-b);
  groups.set(key,Math.min(1.08,values[Math.floor(values.length*.5)]||1))
 }
 g.textBaseline='alphabetic';g.textAlign='left';
 for(const a of selected){
  if(!a.palette)continue;
  const {i,q,face,text,head,vertical,span,cross,asc,desc,offset,fitHeight,width,widthFit,key}=a;
  let room=span;
  if((a.renamed||a.gap>0)&&!vertical){
   // Let a longer replacement use adjacent whitespace only if it is free.
   let edge=.975;
   for(const p of [...lines,...(input.images||[])]){
    if(p!==q&&p.x>q.x&&p.y+p.h>q.y&&p.y<q.y+q.h)edge=Math.min(edge,p.x-.006)
   }
   room=Math.max(span,(edge-q.x)*W)
  }
  const stretch=Math.min(room/(width*fitHeight),groups.get(key)||1);
  const size=fitHeight*100;
  const baseline=Math.min(cross-desc*fitHeight,Math.max(asc*fitHeight,cross*.786));
  const avail=stretch*width*fitHeight;
  g.save();
  g.translate(q.x*W,(q.y+(vertical?q.h:0))*H);
  if(vertical)g.rotate(-Math.PI/2);
  g.beginPath();g.rect(0,0,room,cross);g.clip();
  g.translate(0,baseline);g.scale(stretch*fitHeight,fitHeight);
  g.font=fontCSS(face,100);g.fillStyle=a.ink||rgb(a.palette.fg);
  if(a.glyphs){for(const {ch,at} of a.glyphs)g.fillText(ch,offset+at,0)}
  else g.fillText(text,offset,0);
  g.restore();
  fixed[i]={...q,text,font:face.family,bold:face.weight>=600,fontSize:size/H,color:a.ink||'#'+a.palette.fg.map(n=>n.toString(16).padStart(2,'0')).join(''),...(vertical?{h:avail/H}:{w:avail/W})}
 }
 return finish({...input,canvas:out,lines:fixed})
}
