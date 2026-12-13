// An explicit draw owns its line measure and entry points. Previously saved
// variations have no typeRoll16 and continue to render with the old metrics.
// Only the next draw samples an exact point size. Changing that size on its
// own must never rewrap or reposition a single paragraph.
function textRoll16(u,j,s){
 const leaf=u.prev?.[j],state=leaf?.s.variant!=null&&!sideVisible(u,leaf)?leaf.s:s;
 const draw=state.typeRoll16;
 if(!state.variant||state.variant!==draw?.key||!s.power)return null;
 const fixed=draw.points[j];
 if(!layeredRead(s.read)&&s.read!=='on'&&!fixed)return null;
 let slot=(state.variant-1)%12;
 if(nativeFaultRoll(state)&&faultSheetKey(state.variant)){
  // The artwork visits four families in a shuffled order. Alternate single
  // and multiple measures even when two neighbouring cards have a wide title.
  const seed=Math.floor((state.variant-faultSheetBase-1)/12);
  slot=(faultOrder(seed).indexOf(slot)*5+seed)%12
 }
 const blocks=state.shapeMode?.endsWith('Blocks')||state.shapeMode==='blocks';
 const i=(slot+(secondFaultDeck(state)?5:0)+(blocks?3:0))%12;
 // Narrow marginal voices, staggered pairs, broad low columns and triples.
 // The first and second pages form a pair even with unequal copy lengths.
 // Columns, measure, entry (x,y), lateral movement, vertical offset.
 const grid=[
  [1,.36,.00,.04,.18,.00], [2,.82,.99,.89,.07,.14],
  [1,.72,.87,.96,.10,.00], [3,.90,.10,.11,.04,.08],
  [1,.46,.94,.56,.21,.00], [2,.68,.03,.12,.16,.06],
  [1,.79,.45,.09,.06,.00], [3,.84,.93,.67,.08,.15],
  [1,.29,.11,.99,.24,.00], [2,.87,.66,.46,.06,.19],
  [1,.61,.01,.36,.16,.00], [2,.73,.33,.96,.13,.09]
 ];
 const [columns,width,x,y,span,stagger]=grid[i];
 const explicit=s.read==='on'?s.placement:null;
 const entryX=explicit==='outside'?j:explicit==='center'?.5:j?1-x:x;
 const entryY=explicit==='below'?.96:explicit==='center'?.5:j?1-y:y;
 return {i,fixed,blocks,columns,width,x:entryX,y:entryY,span,stagger,
  reverse:!!((i>>1^j)&1),strength:clamp(s.power/100,.12,1),plain:!layeredRead(s.read)&&s.read!=='on'}
}

function rollComposition16(blocks,s,W,H,j,requested,draw){
 const {i,fixed,strength}=draw,kind=s.read,twins=kind==='twins',outer=kind==='margin';
 const step=kind==='steps',arc=kind==='arc',band=kind==='ribbon';
 const count=blocks.reduce((n,b)=>n+b.words.join(' ').length,0);
 const dense=clamp((count-650)/4500);
 const outside=outer||kind==='on'&&s.placement==='outside';
 const cols=twins||kind==='on'&&s.placement==='two'?2:outside&&count<1500?1:draw.columns;
 const pt=fixed||requested;
 const columns=clamp(Math.min(cols,Math.floor(W/(pt*13)),count<80?1:count<475?2:3,
  draw.blocks?blocks.length:3),1,3);
 const minWidth=columns===1?.27:columns===2?.54:.76;
 const wanted=outside?Math.min(.58,draw.width):twins?.62+.27*draw.width:band?.68+.245*draw.width:draw.width;
 const base=clamp(Math.max((.52+(wanted-.52)*strength),minWidth,pt*columns*12.5/W),minWidth,.91);
 const lead=clamp((s.lead||124)/100,1.15,1.75);
 const maximum=H*(.825+.06*dense),room=.924;
 const flex=step||arc?draw.span*strength:0;
 const skew=(draw.stagger||.065)*strength;
 const phase=draw.reverse?-1:1;
 function fit(size,expand,tight){
  const leading=lead-(lead-1.15)*tight;
  const gap=size*(.44-.34*tight);
  const gapX=Math.min(.037*W,size*(2.05-.78*tight));
  const span=flex*(1-.77*expand)*W/columns;
  const width=Math.min(room*W-span*columns,(base+(room-base)*expand)*W);
  const col=(width-gapX*(columns-1))/columns;
  const rows=[];
  let total=0;
  for(const block of blocks){
   const em=block.ratio*(fixed&&!isBody14(block.rows[0])?requested:size);
   const lines=readingLines(block,col,em);
   for(const [k,text] of lines.entries()){
    if(!k&&rows.length)total+=block.head?gap*1.5:gap;
    const h=em*leading;
    rows.push({block,i:k,text,size:em,h,start:total,last:k===lines.length-1});
    total+=h
   }
  }
  const n=Math.min(columns,rows.length);
  const stagger=Math.min(H*skew,size*(twins?6:4.8),total*.21)*(1-.94*expand);
  const indent=Array.from({length:n},(_,k)=>n===1||band?0:stagger*
   (n===3&&i%3===0?(k===1?1:0):(draw.reverse?n-1-k:k)/(n-1)));
  // Split the source stream in order. Prefer a complete entry and keep a
  // heading with the first line that follows it whenever space permits.
  let first=0,h=0;
  for(let c=0;c<n;c++){
   let end=rows.length;
   const y=rows[first].start;
   if(c+1<n){
    const avail=(total-y+indent.slice(c).reduce((a,b)=>a+b,0))/(n-c)-indent[c];
    let best=Infinity;
    for(let k=first+1;k<=rows.length-(n-c-1);k++){
     const a=rows[k-1],b=rows[k];
     if(draw.blocks&&(a.block===b.block||blocks.length-blocks.indexOf(b.block)<n-c-1))continue;
     const penalty=(a.block===b.block?(a.i===0||b.last?2.2:.65):a.block.head?4:0)*size;
     const score=Math.abs(a.start+a.h-y-avail)+penalty*(1-.86*tight);
     if(score<best){best=score;end=k}
    }
   }
   const height=rows[end-1].start+rows[end-1].h-y;
   h=Math.max(h,height+indent[c]);
   for(let k=first;k<end;k++){
    const r=rows[k],t=(r.start-y+r.h/2)/height;
    let shift=0;
    if(step){
     const stops=3+i%4,at=Math.floor(t*stops);
     shift=i%3===0?at/(stops-1):i%3===1?1-Math.abs(2*at/(stops-1)-1):[0,.56,.18,1,.38,.83][at]
    }
    if(arc)shift=Math.pow(4*t*(1-t),[.65,1.2,2.5][i%3]);
    if(phase<0)shift=1-shift;
    r.col=c;r.x=c*(col+gapX+span)+span*shift;r.y=r.start-y+indent[c]
   }
   first=end
  }
  return {pt:size,width:width+span*columns,h,rows,col,lead:leading,draw}
 }
 let plan=fit(pt,0,0);
 if(plan.h<=maximum)return plan;
 // Make room for the longest bibliography before decreasing an automatic
 // point size. A deliberate "Один кегль" is never reduced by the solver.
 for(const [expand,tight] of [[.45,0],[.78,.22],[1,.52],[1,1]]){
  const test=fit(pt,expand,tight);
  if(test.h<plan.h)plan=test;
  if(plan.h<=maximum||tight&&plan.h<=H*.9)return plan
 }
 if(fixed){
  // With very dense, indivisible entries, one full measure can be shorter
  // than two almost full ones. Keep the explicit type and the entry intact.
  if(columns>1&&plan.h>H*.935){
   const single=rollComposition16(blocks,{...s,read:twins?'cut':kind,placement:'auto'},W,H,j,requested,{...draw,columns:1});
   if(single.h<plan.h)return single
  }
  return plan
 }
 let lo=0,hi=pt;
 for(let k=0;k<11;k++){
  const mid=(lo+hi)/2,p=fit(mid,.82,.42);
  if(p.h>maximum)hi=mid;else{lo=mid;plan=p}
 }
 return plan
}
