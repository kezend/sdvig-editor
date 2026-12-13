// Identify paragraphs geometrically, column by column. Store original indices,
// never the mutable coordinates of edited lines, in the project file.
function bodyBlocks(input){
 const lines=input.lines||[],roles=classifyLeaf(input);
 const rows=lines.map((q,i)=>({...q,i})).filter(q=>roles[q.i]==='body'&&q.w>.019&&q.h>0&&q.text.trim());
 rows.sort((a,b)=>a.y-b.y||a.x-b.x);
 const blocks=[];
 for(const q of rows){
  let active,score=Infinity;
  for(const b of blocks){
   const p=lines[b.rows.at(-1)],dy=(q.y-p.y)/p.h,dx=Math.abs(q.x-b.x);
   if(dy<.62||dy>1.72||q.h/p.h<.78||q.h/p.h>1.27||dx>Math.min(.079,Math.max(b.w,q.w)*.31))continue;
   const cur=dx*7+Math.abs(dy-1.21);
   if(cur<score){active=b;score=cur}
  }
  if(!active)blocks.push({x:q.x,y:q.y,w:q.w,h:q.h,rows:[q.i]});
  else{
   const end=Math.max(active.x+active.w,q.x+q.w);
   active.x=Math.min(active.x,q.x);active.w=end-active.x;
   active.h=q.y+q.h-active.y;active.rows.push(q.i)
  }
 }
 return blocks
}
function autoRhythm(s){
 if(!mainPath(s)||s.read==='on'||!s.power)return null;
 const t=stageAmount(s),sum=pathShare(s);
 const amount=Math.min(96,((s.mapType??100)/100)*((s.a&&s.b)?sum:1)*(46*phaseAt(t,.18,1.03)+32*phaseAt(t,1,1.98)));
 return amount>.01?{id:mainPath(s),blend:pathWeights(s).map(([id,w])=>[id,w/sum]),amount}:null
}
function paraPattern(input,comp){
 const list=comp.rows.map(i=>input.lines[i]).filter(Boolean);
 if(!list.length)return [];
 const start=Math.min(...list.map(q=>q.x)),width=Math.max(...list.map(q=>q.x+q.w))-start;
 const n=list.length,groups=[],seq=[];
 let sentence=0;
 for(let i=0;i<n;i++){
  const p=list[i-1]?.text?.trim()||'';
  if(i&&/[.!?…](?:[»”"’)\]]*)\s*(?:$|[А-ЯЁA-Z])/u.test(p))sentence++;
  groups[sentence]=(groups[sentence]||0)+1;seq.push(sentence)
 }
 const amt=clamp(comp.amount/100,0,1.35);
 return list.map((q,i)=>{
  const sn=seq[i],j=i-seq.indexOf(sn),k=groups[sn];
  let l=0,r=0;
  for(const [id,share] of comp.blend||[[comp.id,1]]){
   const [a,b]=window.lineRhythm(id,i,n,sn,j,k);l+=share*a;r+=share*b
  }
  const weight=amt*Math.min(1,.72/Math.max(.01,amt*(l+r)));
  const w=1-(l+r)*weight;
  return {...q,x:start+l*weight*width+(q.x-start)*w,w:q.w*w}
 })
}
window.composeBodyBlocks=function(input,s){
 const edits=s.comps.filter(c=>c.amount&&c.id);
 if(!edits.length)return input;
 const im=input.canvas,W=im.width,H=im.height,c=canvas(W,H),g=c.getContext('2d');
 g.drawImage(im,0,0);
 const lines=input.lines.slice(),src=g.getImageData(0,0,W,H);
 for(const comp of edits){
  if(!comp.rows.length||comp.rows.some(i=>!lines[i]))continue;
  const dst=paraPattern(input,comp);
  if(dst.length!==comp.rows.length)continue;
  const usable=comp.rows.map((k,i)=>{
   const q=input.lines[k],r=dst[i];
   const x=Math.max(0,Math.floor(q.x*W)),y=Math.max(0,Math.floor(q.y*H)),w=Math.min(W-x,Math.ceil((q.x+q.w)*W)-x),h=Math.min(H-y,Math.ceil((q.y+q.h)*H)-y);
   if(!(w>0&&h>0)||input.images?.some(p=>q.x+q.w>p.x&&q.x<p.x+p.w&&q.y+q.h>p.y&&q.y<p.y+p.h))return null;
   const bg=runPalette(src.data,W,x,y,x+w,y+h)?.bg||[255,255,255];
   g.fillStyle='rgb('+bg.join(',')+')';g.fillRect(x,y,w,h);
   return {x,y,w,h,r,q,k}
  });
  for(const a of usable)if(a){
   const {x,y,w,h,r,q,k}=a,zoom=r.w/q.w;
   g.drawImage(im,x,y,w,h,r.x*W+(x-q.x*W)*zoom,y,w*zoom,h);
   lines[k]=r
  }
 }
 return {...input,canvas:c,lines}
}
function sourceUnder(u,x,y){
 const side=+(u.spread&&x>=gutter(u));
 if(!keepSource(u.s)||usesFrames(u.s))return [x,y];
 const f=pageField(u.s,gutter(u),!!u.spread);
 const [top,h]=f.vertical(x);y=(y-top)/h;
 const [left,width]=f.part(side),[p,q]=f.horizontal(y,side);
 return [left+(x-left-p*width)/q,y]
}
function textLeaves(u,buf){
 const list=u.prev||[u],edited=sourceEdition(u,buf);
 return list.map((leaf,i)=>{
  const base=list.length===1?buf:leafBuffer(buf,u,i);
  const print=list.length===1?edited:leafBuffer(edited,u,i);
  const offset=i?gutter(u):0,scale=list.length===1?1:i?1-offset:gutter(u);
  return {leaf,i,input:base.input,print:typeof smartPrint==='function'?smartPrint(u,buf,print.input,i):print.input,offset,scale,blocks:detectTextBlocks(base.input)}
 })
}
