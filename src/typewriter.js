// A carriage always advances by a whole number of character cells. Images
// cut real intervals out of the measure. The loose ink is vector geometry,
// never a second copy of a text run or a raster of the PDF page.
function typewriterLeaf(o){
 const {s,leaf,side,fw,left,recto,txt,pictures,phase:t,over,ink,accent,safe,axisX,axisY,
        shift,beat,edge,density,route,photo,blend,mixid,N,K,V,input,images,lines,frames,fontFor,decor}=o;
 const a=leaf.w/leaf.h,H=leaf.h, n=pictures.length;
 const rand=random32((N||K||V||0)^0x679537);
 const mode=(Math.round(s.carriage||0)+(N&&s.shapeMode!=='move'?N%3:0))%3;
 const hand=(recto?1:-1)*(N&&rand()<.5?-1:1);
 const field=N?(rand()-.5)*.16:0;
 const focus=!!n&&(mode===0?(!recto||!o.opposite):mode===2);
 const body=txt.reduce((n,b)=>n+(b.head?1.33:1)*b.text.length+12,0);
 const heavy=clamp((body-1150)/1850);
 const free=clamp((1150-body)/900);
 const reach=clamp(t+.3*over,0,1.3);
 const punch=safe?0:clamp(route*reach,0,1.8);
 const tabs=clamp(beat*(.08+.92*reach)*(safe?.18:1),0,1.65);
 const normal=families.includes('Sdvig Ribbon')?'Sdvig Ribbon':'Anonymous Pro';
 const face=safe||t<.09?'Anonymous Pro':normal;
 const parts=txt.map((b,j)=>{
  const title=b.head;
  const em=(title?(s.headScale||100)/100*(1.1+(mode===2?.95:.2)*reach+free*.32):b.note?.91:1);
  const style=fontFor(b,{font:face,weight:title?700:400,track:mode===2&&title?-2:0});
  const locked=b.edit.weight||s.applyBody||b.edit.font||s.bodyFamily!=='Onest'||title;
  const lead=b.edit.leading||s.lead!==124&&s.lead||(safe?121:113-5*t);
  const step=(b.edit.leading||s.lead&&s.lead!==124)?lead/100:Math.max(1.06,lead/100-.04*density);
  return {b,j,em,step,style,locked};
 });
 // Arrange contact strips at a common height. Select a row count by
 // occupied area instead of centering differently shaped photos in cells.
 function pack(w,h,cx,cy){
  if(!n)return [];
  const aspect=pictures.map(b=>Math.max(.001,b.w/fw/b.h));
  const gap=Math.min(.009,.07/Math.sqrt(n))*(mode===0?.44:1);
  let best;
  for(let count=1;count<=Math.min(n,Math.max(4,Math.ceil(Math.sqrt(n)*1.7)));count++){
   const sum=aspect.reduce((a,b)=>a+b,0);
   let consumed=0,idx=0;
   const rows=[];
   for(let row=0;row<count;row++){
    const slice=[];let r=0;
    do{slice.push(idx);r+=aspect[idx];consumed+=aspect[idx++]}
    while(idx<n-count+row+1&&(row===count-1||consumed+aspect[idx]*.47<(row+1)*sum/count));
    rows.push({slice,r})
   }
   const natural=rows.reduce((total,q)=>total+(w-(q.slice.length-1)*gap)/q.r,0);
   const k=clamp((h-(count-1)*gap)/natural);
   const actualH=k*natural+gap*(count-1),actualW=k*w;
   const score=actualW*actualH*(1-.01*count);
   if(!best||score>best.score)best={score,rows,actualW,actualH,k};
  }
  const {actualW,actualH,k,rows}=best;
  const x=clamp(cx-actualW/2,.026,.974-actualW);
  let y=clamp(cy-actualH/2,.055,.929-actualH);
  const result=[];
  for(const r of rows){
   let u=x;
   const high=(w-(r.slice.length-1)*gap)*k/r.r;
   for(const id of r.slice){
    const wide=high*aspect[id];
    result.push({x:u,y,w:wide,h:high,b:pictures[id]});
    u+=wide+gap*k
   }
   y+=high+gap
  }
  return result
 }
 const amp=clamp(.91+.09*shift,0,1.15);
 function layout(pressure){
  const mid=.5+axisX*.25+field*.52;
  const W=clamp(.756-(.285-.175*heavy)*t+.09*pressure-.11*edge+field*.42+(mode===1?.14:mode===2?.222:0)*t+(safe?.065:0),.36,.89);
  const x=clamp(mid-W/2,.045,.955-W);
  const margin=clamp(.089+.066*t+.055*free-.06*heavy-.038*pressure+.026*edge-.023*over-(mode===2?.048*t:0),.05,.22);
  const top=margin+.08*axisY+.13*field,stop=1-margin+.08*axisY+.13*field;
  const z=(.3+.7*photo)*(1-.16*pressure);
  const hero=focus&&mode===0;
  let pw=Math.min(.84,(hero?.237+.185*t+free*.065:mode===1?.28+.19*t:mode===2?.23+.37*t:.228+.055*t)*z);
  let ph=Math.min(.58,(hero?.202+.213*t+.052*free-.115*heavy:mode===2?.12+.222*t:mode===1?.315+.15*t:.32-.1*heavy)*z);
  const offset=N?(rand01(N,2)-.5)*.164:0;
  function rand01(id,p){return random32(id*52343+351*p)()}
  const px=clamp(mid+hand*(mode===1?.224:mode===2?-.132:hero?.205*(1-t):.27)*amp+axisX*.52+offset+over*.108*hand,.12,.88);
  const py=clamp(.496+axisY*.43+(hero?-.17*(1-t):mode===2?-.08:.068*hand)+offset,.2,.79);
  if(!body){pw=clamp(.5*z+.14*t,.1,.87);ph=.73}
  const pics=pack(pw,ph,body?px:mid,body?py:.49);
  const gap=.011+clamp(safe?.008:0);
  const wmax=clamp(W+(mode===2?.084:.055),.32,.91);
  function fit(size,write){
   const copy=[];
   let y=top,num=0;
   for(const {b,j,em,step,style,locked} of parts){
    const e=b.edit,px=e.size?Math.min(e.size/H,em*size*2.65):size*em;
    const line=step*px,cell=style.measure('0')*px/a;
    let cursor=0,i=0,sentence=0,within=0;
    if(num)y+=size*(b.head?.76:txt[j-1]?.head?.35:.57)*(1-.43*t);
    while(cursor<b.tokens.length){
     if(y+px*1.055>stop+.000001)return null;
     const first=!i,stopNo=(num+Math.floor(j*1.8)+(K%17))%19;
     // A short pause after punctuation, then a carriage return in tiers.
     const slide=mode===2?[0,1,3,6,9,12,11,8,6,4,2,0,0,0,3,5,7,5,3][stopNo]:
      mode===1?[0,0,6,6,4,4,0,0,0,2,3,3,0,3,3,3,1,1,0][stopNo]:
      [0,1,1,0,0,3,3,0,5,0,0,0,1,1,2,3,2,1,0][stopNo];
     const hop=clamp(tabs*shift*(mode===2?1.36:1),0,2);
     const space=Math.min(W*.46,Math.round((slide+(!within&&!first?2:0))*hop)*cell);
     const ltr=(j+Math.floor(num/9)+side+(K%3))%2===0;
     let L=x+(ltr?space:0),R=x+W-(ltr?0:space);
     if(b.head&&mode===2){L=x+(W-wmax)/2;R=L+wmax}
     if(e.width||b.comp?.id){
      const width=Math.min(W,e.width/fw||W);
      const [l,r]=copyShape(b.comp||{},i,Math.max(2,b.tokens.length/7),sentence,within,8);
      L=x+l*width;R=x+width*(1-r)
     }else if(blend){
      const [l,r]=window.lineRhythm(mixid,i,18,sentence,within,8);
      L=stageLerp(L,x+l*W,blend);R=stageLerp(R,x+W*(1-r),blend)
     }
     if(!i)L+=Math.min(.48,e.indent||0)*(R-L);
     // Subtract the union of photographs intersecting this baseline.
     let clear=y,cut=false;
     for(const p of pics){
      if(y>=p.y+p.h+gap*.61||y+px*1.06<=p.y-gap*.61||p.x>=R+gap||p.x+p.w<=L-gap)continue;
      cut=true;clear=Math.max(clear,p.y+p.h+gap*.61);
      if(p.x-L>R-p.x-p.w)R=p.x-gap;else L=p.x+p.w+gap
     }
     if(cut&&R-L<Math.max(W*(hero?.31:.22),cell*Math.max(9,Math.min(24,style.measure(b.tokens[cursor])/.54)))){
      y=clear;continue
     }
     const width=Math.max(.001,R-L);
     const row=breakWords(b.tokens,cursor,width*a/px,style.measure);
     if(write&&row.text){
      const align=e.align||(cut?(L>x+W*.38?'left':'right'):first&&b.head?'left':mode===2?(ltr?'left':'right'):row.last?'right':(stopNo===8||stopNo===15)?'center':ltr?'left':'right');
      const hard=!locked&&punch>.4&&((num*7+j*3)%13<3*punch||(!within&&mode===2));
      const inkLevel=locked?1:1-Math.min(.65,punch*(hero?.29:.035)+(stopNo%6===2?.18*punch:0)+((num+3*j)%7)*punch*.016);
      const q=layoutTextLine(row.text,{...style,size:px*H,align,weight:hard?700:style.weight},leaf,L+(e.dx||0)/fw,y+(e.dy||0),width,row.last,style.measure);
      Object.assign(q,{blockId:b.rows[0],rowNo:i,role:b.role,frameNo:frames.length,colX:x,colW:W,printLeading:step*100,opacity:inkLevel});
      copy.push(q)
     }
     cursor=row.next;i++;num++;y+=line;
     if(/[.!?…][»”"]?$/u.test(row.text)){sentence++;within=0}else within++
    }
   }
   return {copy,y}
  }
  let low=0,high=(body<180?.046:.022+.007*free)*(1-.145*density);
  if(safe)high=Math.min(high,Math.max(.009,s.bodyPt/H));
  if(fit(high,false))low=high;
  else for(let j=0;j<13;j++){
   const z=(low+high)/2;if(fit(z,false))low=z;else high=z
  }
  const result=low?fit(low,true):null;
  return result&&{...result,pics,x,W,top,stop,low,hero}
 }
 let chosen=layout(0);
 for(let iter=1;iter<=3&&body&&(!chosen||chosen.low*H<Math.min(H*.013,9.4));iter++){
  const next=layout(iter);
  if(next&&(!chosen||next.low>chosen.low))chosen=next
 }
 if(!chosen)return false;
 const {pics,copy,x,W,top,stop,hero}=chosen;
 const end=Math.max(...copy.map(q=>q.y+q.h),...pics.map(p=>p.y+p.h));
 const start=Math.min(...copy.map(q=>q.y),...pics.map(p=>p.y));
 const dy=clamp(((top-start)+(stop-end))/2,-.14,.14);
 frames.push([left+fw*x,top,fw*W,stop-top]);
 for(const p of pics){
  images.push({...input.images[p.b.image],from:p.b.image,x:left+fw*p.x,y:p.y+dy,w:fw*p.w,h:p.h,opacity:1});
 }
 const grain=random32((N||0)^0x6c027^side);
 // Ink drag is drawn only along selected parts of the actual type measure.
 // No duplicate strings enter the scene, the PDF text stream or the editor.
 function smear(start,y,len,px,amount){
  if(len<.009||!punch||s.noDup||s.hideAccents)return;
  for(let j=0;j<3;j++){
   const points=[],k=clamp(Math.floor(len*a/px*3),4,80);
   const base=y-(.085+.174*j)*px;
   let d=0;
   for(let i=0;i<=k;i++){
    d=.22*d+(grain()-.5)*.38;
    points.push([start+i*len/k,base+px*d])
   }
   decor({type:'line',points,stroke:px*(.07+.13*grain()),color:accent,opacity:Math.min(.41,amount*(.55+grain()*.5)*punch),generated:'texture'})
  }
 }
 for(const [i,q] of copy.entries()){
  q.y+=dy;q.baseline+=dy;
  if(i%7===3||i%9===0||grain()<.16){
   const len=q.w*(.24+grain()*.4),start=q.x+(q.w-len)*grain();
   smear(start,q.baseline,len,q.px,.19)
  }
  lines.push({...q,x:left+q.x*fw,w:q.w*fw,frameX:left+q.frameX*fw,frameW:q.frameW*fw,colX:left+q.colX*fw,colW:q.colW*fw})
 }
 return true
}
