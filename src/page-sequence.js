// Keep text in its established column order. Images occupy the spaces
// between blocks, so equal-looking crops or identical captions stay distinct.
function flowSequence(input,blocks){
 const lines=input.lines||[],images=(input.images||[]).map(({x,y,w,h},image)=>({role:'image',image,x,y,w,h}));
 const aspect=(input.canvas?.width/input.canvas?.height)||.71;
 const caption=/^(?:(?:рис(?:унок)?|илл?(?:юстрация)?|табл(?:ица)?|фиг|fig(?:ure)?|plate|image|table)\.?\s*(?:№\s*)?\d|(?:источник|фото|снимок|деталь|фрагмент|автор|source|photo|credit)\s*[:.])/iu;
 const number=/^(?:(?:стр?|page|p)\.?\s*)?[-–—[(•·]?\s*(?:\d{1,4}(?:\s*[\/–—-]\s*\d{1,4})?|[ivxlcdm]{1,7})\s*[-–—\])•·.]?$/iu;
 const right=b=>b.x+b.w,bottom=b=>b.y+b.h;
 const rows=blocks.map((b,i)=>{
  const s=(b.rows||[]).slice(0,2).map(k=>lines[k]?.text||'').join(' ').trim();
  const cap=caption.test(s);
  if(!cap&&b.rows?.length===1){
   const marginal=b.w<.033&&(b.x<.053||right(b)>.947)&&b.h>b.w*2.2;
   const atEdge=bottom(b)<=.062||b.y>=.938;
   const pageNo=number.test(s)&&b.h<.054&&(bottom(b)<.107||b.y>.893||b.x<.054||right(b)>.946);
   const running=atEdge&&b.h<=.023&&s.length<95&&
    (b.role!=='head'||b.h<.014)&&!images.some(p=>Math.min(right(b),right(p))>Math.max(b.x,p.x)&&
      (Math.abs(b.y-bottom(p))<.042||Math.abs(p.y-bottom(b))<.042));
   if(pageNo||running||marginal)b.role='folio'
  }
  return {b,i,cap}
 });
 if(!images.length)return blocks.slice();
 const slots=Array.from({length:blocks.length+1},()=>[]),used=new Set(),links=[];
 // Match short notes to the nearest edge of a picture. Strong horizontal
 // overlap makes an aligned caption win over a closer one in another column.
 for(const {b,i,cap} of rows){
  if(b.role==='folio'||(!cap&&b.role!=='note'))continue;
  for(const p of images){
   const overlap=Math.min(right(b),right(p))-Math.max(b.x,p.x),min=Math.max(.0001,Math.min(b.w,p.w));
   const gap=Math.max(b.y-bottom(p),p.y-bottom(b));
   const below=b.y>=bottom(p)-.013;
   const align=Math.min(Math.abs(b.x-p.x),Math.abs(right(b)-right(p)),Math.abs(b.x+b.w/2-p.x-p.w/2));
   if(overlap>.25*min&&gap>=-.013&&gap<(cap?.14:.058)){
    const cost=Math.abs(gap)+.029*(1-overlap/min)+align*.37+(below?0:.012);
    links.push({p,i,before:below,cost:cost-(cap?.083:0)})
   }else if(overlap<=0&&-overlap*aspect<(cap?.075:.029)&&gap<-.5*Math.min(p.h,b.h)&&b.w<p.w*.86){
    links.push({p,i,before:p.x<=b.x,cost:-overlap*aspect+Math.abs(b.y-p.y)*.13+.038-(cap?.083:0)})
   }
  }
 }
 const paired=new Set();
 for(const {p,i,before} of links.sort((a,b)=>a.cost-b.cost)){
  if(used.has(p)||paired.has(i))continue;
  used.add(p);paired.add(i);
  slots[before?i:i+1].push({p,rank:before?1:-1})
 }
 for(const p of images){
  if(used.has(p))continue;
  let slot=0,best=Infinity;
  for(const {b,i} of rows){
   if(b.role==='folio')continue;
   const overlap=Math.min(right(b),right(p))-Math.max(b.x,p.x);
   const gap=Math.max(b.y-bottom(p),p.y-bottom(b));
   const sameColumn=overlap>0||gap>=0;
   const before=sameColumn?p.y+p.h/2<b.y+b.h/2:p.x<b.x;
   const score=Math.max(0,gap)+Math.max(0,-overlap)*aspect+
    .063*(1-Math.max(0,overlap)/Math.max(.0001,Math.min(p.w,b.w)))+
    .025*Math.abs(p.x-b.x)+.018*Math.abs(p.y-b.y)+(paired.has(i)?.014:0);
   if(score<best){best=score;slot=before?i:i+1}
  }
  slots[slot].push({p,rank:0})
 }
 const result=[];
 for(let i=0;i<slots.length;i++){
  slots[i].sort((a,b)=>a.rank-b.rank||a.p.y-b.p.y||a.p.x-b.p.x||a.p.image-b.p.image);
  for(const {p} of slots[i])result.push(p);
  if(i<blocks.length)result.push(blocks[i])
 }
 return result
}
window.flowSequence=flowSequence;
