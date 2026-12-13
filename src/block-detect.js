// Join only soft line breaks inside a single block. A discretionary hyphen
// disappears, while a nonbreaking hyphen and common compounds keep theirs.
function joinBlockText(lines){
 let out='',previous='';
 for(const row of lines||[]){
  const text=String(row?.text??'').replace(/[\u200b\u2060\ufeff]/gu,'').replace(/\s+/gu,' ').trim();
  if(!text)continue;
  let sep=' ';
  const url=/(?:https?:\/\/|www\.)\S*$/iu.test(out.slice(-512));
  if(!out||/^[,.;:!?%…)\]}»”’]/u.test(text)||/[({[«“‘]$/u.test(previous))sep='';
  if(/\u00ad$/u.test(previous)||/[\p{L}\p{N}]\u2011$/u.test(previous)||(/\d[–-]$/u.test(previous)&&/^\d/u.test(text)))sep='';
  if(url&&/^[a-z0-9_./~?&=#%+-]/iu.test(text)&&!/^(?:https?:|URL:)/iu.test(text))sep='';
  const end=/([\p{L}\p{M}]+)[-‐]$/u.exec(previous);
  if(end&&/^\p{L}/u.test(text)){
   sep='';
   const l=end[1].toLowerCase(),r=text.match(/^[\p{L}\p{M}]+/u)[0].toLowerCase();
   const compound=/^(?:кое|вице|северо|юго|научно|социально|общественно|литературно|русско|англо|веб|онлайн|интернет|мини|бизнес|арт|non|well|self|full|real|high|low|cross|open|long|short|state|user)$/u.test(l)||
    l==='дизайн'&&/^(?:проект|систем|бюро|студи|код|процесс|практик|макет)/u.test(r)||
    l==='по'&&/(?:ому|ему|ски|цки|ьи|прежнему|разному|моему)$/u.test(r)||
    l==='из'&&/^(?:за|под)$/u.test(r)||
    /^(?:как|зачем|почему|когда|кто|что|кем|кого|чем|где|куда|какие|какой|какого|какое|какая|сколько|чего|откуда)$/u.test(l)&&/^(?:нибудь|либо|то)$/u.test(r)||
    /^(?:таки|based|wide|specific|free|of|time|term)$/u.test(r);
   if(!url&&!compound&&(/^\p{Ll}/u.test(text)||/^\p{Lu}{2,}$/u.test(end[1])&&/^\p{Lu}{2,}/u.test(text)))out=out.slice(0,-1)
  }
  out+=sep+text.replace(/\u00ad/gu,'');previous=text
 }
 return out.trim()
}

function detectTextBlocks(input){
 const lines=input?.lines||[],ratio=input?.canvas?.width/input?.canvas?.height;
 const aspect=Number.isFinite(ratio)&&ratio>0?ratio:.71;
 const {min,max,abs,floor}=Math;
 const caption=/^(?:(?:рис(?:унок)?|ил(?:л|люстрация)?|фиг|табл(?:ица)?|fig(?:ure)?|plate)\.?\s*№?\s*\d|(?:деталь|фрагменты?|источник|фото|примечание|source|note|credit|photo)\s*:)/iu;
 const marker=/^(?:[•▪◦‣●∙*-]\s+|[–—]\s+(?=\p{Lu})|[a-zа-яё]\)\s+|\[\d{1,3}\]\s+|\d{1,3}(?:\.\d{1,3})*[.)]\s+|\d{1,3}(?:\.\d{1,3})+\s+\p{Lu}|[ИI]\d+\.\d+[\p{L}]?\.\s+)/u;
 const number=/^[–—\s\[\]()-]*\d{1,4}(?:\.\d{1,3})*\.?[–—\s\[\]()-]*$/u;
 const quantile=(xs,t,def)=>xs.length?xs.sort((a,b)=>a-b)[floor((xs.length-1)*t+.5)]:def;
 const rows=lines.map((line,i)=>{
  const {x=0,y=0,w=0,h=0}=line||{},text=String(line?.text??'').trim();
  const vertical=h>1.65*w*aspect&&text.length>=3,numbered=number.test(text);
  return {x,y,w,h,i,r:x+w,b:y+h,text,vertical,numbered,caption:caption.test(text),item:marker.test(text),
   solo:!text||vertical||numbered||!(w>0&&h>0)}
 }).sort((a,b)=>a.y-b.y||a.x-b.x||a.i-b.i);
 if(!rows.length)return [];
 // Page references at the right of a contents list may have a slightly
 // different baseline and size. They are separate selectable objects.
 let pairs=0;
 for(let i=0;i<rows.length;i++){
  const p=rows[i];if(!p.numbered||p.x<.4||p.h>.035)continue;
  let label;
  for(let k=max(0,i-10);k<min(rows.length,i+11);k++){
   const q=rows[k];
   if(!q.solo&&q.r<=p.x&&abs(p.b-q.b)<.37*max(q.h,p.h)&&(!label||label.r<q.r))label=q
  }
  if(label){p.paired=label.paired=true;p.lineY=label.y;pairs++}
 }
 const toc=pairs>=3||rows.some(q=>/^(?:содержание|оглавление|(?:table of )?contents)$/iu.test(q.text)&&q.y<.3);
 const tracks=[];
 // Form candidate runs along baselines, not in PDF object order. Widths can
 // change dramatically at the end of a line. Require actual shared ink range
 // across rows and one stable alignment (left, centred or flush right).
 for(let i=0;i<rows.length;i++){
  const q=rows[i];
  q.solo ||= !!q.paired||toc&&(q.item||/\.{2,}\s*\d+$/u.test(q.text));
  let best=null,cost=Infinity;
  if(!q.solo&&!q.item){
   for(let a=i-1;a>=max(0,i-96);a--){
    const p=rows[a],dy=q.y-p.y;
    if(dy>q.h*2.25)break;
    if(p.solo||p.track.rows.at(-1)!==p)continue;
    const em=.5*(p.h+q.h),step=dy/em;
    if(q.caption&&!(/^Рисунок\s+/iu.test(q.text)&&p.track.rows[0].item&&step<1.47))continue;
    if(step<.64||step>1.89||abs(p.h-q.h)>.113*em||abs(q.h-p.track.rows[0].h)>.125*em)continue;
    const overlap=min(q.r,p.r)-max(q.x,p.x);
    if(overlap<.4*min(q.w,p.w))continue;
    const dx=abs(q.x-p.x)*aspect/em,centre=abs(q.x+q.r-p.x-p.r)*aspect/(2*em),right=abs(q.r-p.r)*aspect/em;
    if(dx>(p.item||p.x>q.x?2.75:1.88)&&centre>.6&&right>.43)continue;
    const score=min(dx,.48+centre,.62+right)+1.2*abs(step-1.2)+abs(q.h-p.h)/em;
    if(score<cost){best=p.track;cost=score}
   }
  }
  if(!best){best={rows:[]};tracks.push(best)}
  best.rows.push(q);q.track=best
 }
 // Infer the main type size from real paragraphs. A photo caption wrapping
 // to five lines must not turn the lead paragraph into a headline.
 const prose=tracks.filter(t=>!t.rows[0].caption&&t.rows.length>=3&&t.rows[0].h<.029).flatMap(t=>t.rows);
 const sample=prose.length>=3?prose:rows.filter(q=>!q.solo&&!q.caption&&q.text.length>=8&&q.h<.029);
 const base=quantile(sample.map(q=>q.h),prose.length>=3?.62:.77,.016);
 const blocks=[];
 for(const {rows:run} of tracks){
  const first=run[0],em=first.h||base,body=em/base;
  const edge=run.length===1&&(first.y+first.h<.062||first.y>.93);
  const note=first.caption||first.vertical||!first.text||first.numbered&&(edge||em<.028)||body<.79||edge&&em<.019;
  const subhead=body>1.16&&run.length<=2&&first.text.length<72&&!/[.,;?!…]$/u.test(run.at(-1).text);
  const head=!note&&(subhead||(body>1.36||em>=.027&&first.y<.33)&&run.length<=4||em>.037);
  const role=note?'note':head?'head':'body';
  const left=quantile(run.map(q=>q.x),.28,first.x),width=max(...run.map(q=>q.r))-left;
  const steps=run.slice(1).map((q,j)=>(q.y-run[j].y)*2/(q.h+run[j].h));
  const leading=quantile(steps.slice(),.33,1.2);
  let block;
  for(let i=0;i<run.length;i++){
   const q=run[i],p=run[i-1];
   let split=!p;
   if(p){
    const gap=steps[i-1],indent=(q.x-left)*aspect/em;
    const stop=/[.!?…][»”’"')\]]*$/u.test(p.text),start=/^[«“(\p{Lu}]/u.test(q.text);
    const short=p.r-left<width*.68;
    const nextWord=q.w*(q.text.split(/\s/u,1)[0].length+1)/max(q.text.length,1);
    const inset=indent>.69&&abs(p.x-left)*aspect<em*.36&&!(i===1&&first.item);
    const reset=short&&stop&&start&&p.r-left+nextWord<width*.955;
    split=gap>leading*1.24||gap>1.65&&steps.length===1||!note&&!head&&(inset||reset)
   }
   if(split){
    block={x:q.x,y:q.y,r:q.r,b:q.b,role,rows:[],sortY:q.lineY??q.y};
    blocks.push(block)
   }
   block.x=min(block.x,q.x);block.r=max(block.r,q.r);block.b=max(block.b,q.b);
   block.rows.push(q.i)
  }
 }
 // Cut across a continuous vertical gutter first. A title or a passage
 // spanning both columns breaks the gutter, so isolate its horizontal band
 // and repeat. Keep aligned TOC page numbers next to their own entries.
 const byLine=(a,b)=>a.sortY-b.sortY||a.x-b.x||a.rows[0]-b.rows[0];
 function order(list,depth=0){
  if(list.length<2)return list;
  if(toc||depth>=24)return list.sort(byLine);
  const xs=list.slice().sort((a,b)=>a.x-b.x||a.y-b.y);
  const columns=[];let edge=-Infinity;
  for(const b of xs){
   if(b.x>=edge-.09*base/aspect)columns.push({items:[],top:Infinity,bottom:-Infinity});
   const col=columns.at(-1);col.items.push(b);col.top=min(col.top,b.y);col.bottom=max(col.bottom,b.b);edge=max(edge,b.r)
  }
  if(columns.some((col,i)=>i&&col.items.some(q=>q.role!=='note')&&columns[i-1].items.some(q=>q.role!=='note')&&
    min(col.bottom,columns[i-1].bottom)-max(col.top,columns[i-1].top)>.25*base))
   return columns.flatMap(c=>order(c.items,depth+1));
  const ys=list.sort(byLine);
  let bottom=ys[0].b,split=0,gap=-.1*base;
  for(let i=1;i<ys.length;i++){
   const distance=ys[i].y-bottom;
   if(distance>gap){gap=distance;split=i}
   bottom=max(bottom,ys[i].b)
  }
  return split?[...order(ys.slice(0,split),depth+1),...order(ys.slice(split),depth+1)]:ys
 }
 const foot=[],main=[],running=[];
 for(const b of blocks){
  if(b.role==='note'&&b.b<.067)running.push(b);
  else if(b.y>.89&&b.role==='note'&&number.test(lines[b.rows[0]]?.text||''))foot.push(b);
  else main.push(b)
 }
 // A chapter number in one column and its title in another precede
 // both columns when neither has any body copy alongside the opening.
 const top=main.filter(b=>b.role==='head'&&b.y<.16);
 const end=top.reduce((v,q)=>max(v,q.b),0);
 const lead=end&&!main.some(q=>q.role!=='head'&&q.y<end)?top:[];
 return [...running.sort(byLine),...lead.sort(byLine),...order(main.filter(q=>!lead.includes(q))),...foot.sort(byLine)].map(({x,y,r,b,rows,role})=>({x,y,w:r-x,h:b-y,rows,role}))
}

