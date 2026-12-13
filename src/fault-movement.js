// The last fifth of Разлом is a sequence of movable printing forms.
// All positions refer to real glyphs and decoded assets in faultFinal.
// A and B contribute only their own share of the effective exposure.
function faultShare(s){
 const mix=(s.mix??0)/100;
 return (s.a===12?1-mix:0)+(s.b===12?mix:0)
}
function faultScore(s){
 const p=faultShare(s)*s.power;
 if(p<=72||p>=100)return null;
 const i=p<80?0:1+Math.floor((p-80)/4);
 const v=i?(p-76-i*4)/4:(p-72)/8;
 // Keep some speed near each stop. A pure ease-out would make the last
 // two percentage points look practically stationary again.
 const f=.62*v+.38*v*v*(3-2*v);
 const at=(end,a,b,c,d,e)=>{
  const choices=[end,a,b,c,d,e,end];
  return stageLerp(choices[i],choices[i+1],f)
 };
 const box=(end,a,b,c,d,e)=>{
  const choices=[end,a,b,c,d,e,end];
  return choices[i].map((n,k)=>stageLerp(n,choices[i+1][k],f))
 };
 return {at,box,p}
}

// Text which is protected by the reading option gets its own shifting
// columns. The vertical intervals stay disjoint even between stops.
function faultReadingFrames(s,src,env){
 const motion=faultScore(s);
 if(!motion||s.variant||s.read!=='on'||s.placement&&s.placement!=='auto'||src.frames.length!==3)return;
 const mirror=env.spread&&env.side===1;
 const tiers=[
  [[.07,.06,.83,.238],[.44,.045,.49,.232],[.052,.063,.49,.242],[.06,.043,.86,.335],[.29,.042,.661,.27]],
  [[.34,.33,.59,.36],[.23,.313,.52,.294],[.061,.37,.38,.25],[.057,.414,.59,.24],[.054,.341,.59,.21]],
  [[.18,.731,.75,.20],[.04,.642,.49,.286],[.06,.649,.525,.28],[.055,.702,.72,.224],[.22,.596,.717,.33]]
 ];
 src.frames=src.frames.map((frame,i)=>motion.box(frame,...tiers[i].map(([x,y,w,h])=>[mirror?1-x-w:x,y,w,h])));
 src.headScale*=motion.at(1,1.2,.87,1.09,1.28,.96)
}

function faultMoves(score,ratio,ink,red,paper,s){
 const {at,box}=score||{at:v=>v,box:v=>v};
 const baseCut=s.faultKey?faultCut(s,score,ratio):null;
 const cut=baseCut&&faultSheetKey(s.faultKey)&&faultShare(s)*s.power>96?composeFaultSheet(s,ratio,baseCut):baseCut;
 // The original form, then the five intermediate positions. The original
 // form is used again at 100. No object is cross-faded between layouts.
 const negative=at(0,0,0,0,1,0);
 const gaps=at(0,0,1,0,0,0),burst=at(0,0,0,0,0,1);
 const air=at(0,0,0,1,0,0);
 const left=[.08,0,.26,1],right=[.676,0,.22,1];
 let lFrame=box(left,
  [.379,.095,.122,.786],[.145,.15,.255,.828],[.132,.03,.136,.94],
  [.191,0,.292,1],[.04,-.05,.33,1.12]);
 let rFrame=box(right,
  [.751,.285,.133,.667],[.61,.02,.21,.743],[.746,.092,.146,.89],
  [.492,0,.173,1],[.606,-.036,.266,1.076]);
 const stripe=[0,.545,.456,.173];
 let band=box(stripe,
  [0,.526,.363,.168],[.036,s.noDup?.47:.722,.372,.231],[.018,.46,.254,.19],
  [.014,.545,.43,.214],[.047,.342,.416,.262]);
 if(cut){
  lFrame=cut.frame(lFrame,0);rFrame=cut.frame(rFrame,1);
  band=cut.band(band);
  if(s.noDup)band[1]=clamp(band[1],.30,.52)
 }
 const invert=negative>.865;
 const shift=(row,side)=>{
  const q=Math.max(0,Math.floor(row/2));
  const tooth=[0,.041,-.087,.02,.113,-.014,.063,-.107,.04,-.005,.148,-.046,.097];
  const bias=cut?cut.sign*cut.step*tooth[(q+side*4+cut.i)%tooth.length]*6:0;
  return (side?-1:1)*(.18-row*.015)*gaps+tooth[(q+side*4)%tooth.length]*burst+bias
 };
 const track=(q,src,dst,dx=0,dy=0)=>{
  const X=dst[2]/src[2],Y=dst[3]/src[3];
  const x=dst[0]-src[0]*X+dx,y=dst[1]-src[1]*Y+dy;
  const v=livePlace(q,x,y,X,Y);
  if(q.type==='text'){
   if(Math.abs(q.angle)===90){
    v.w=q.w*Y;v.px=q.px*X;v.h=q.h*X;v.y=v.baseline-.82*v.px;
    v.sx=q.sx*Y/X
   }else v.sx=q.sx*X/Y
  }
  return v
 };
 function title(q,second){
  const z=(s.headScale||100)/100;
  const base=[q.x+q.w/2,q.baseline-q.px*.36,q.w/z,q.px/z,0];
  const t=second?box(base,
   [.614,.84,.828,.24,0],[.702,.75,.689,.257,0],[.938,.50,.926/ratio,.185,90],
   [.41,.805,.902,.292,0],[.48,.589,1.204,.337,0]):
   box(base,[.35,.172,.726,.34,0],[.147,.234,.312,.527,0],[.063,.51,.974/ratio,.207,-90],
    [.253,.194,.572,.445,0],[.414,.21,.937,.431,0]);
  const [cx,cy,len,em,angle]=cut?cut.display(t,second):t,w=len*z,px=em*z,a=angle*Math.PI/180;
  const x=cx-w*.5*Math.cos(a)-.36*px*Math.sin(a)/ratio;
  const baseline=cy-w*.5*Math.sin(a)*ratio+.36*px*Math.cos(a);
  const v={...q,x,baseline,w,h:px*1.06,px,y:baseline-px*.82,angle:angle+q.angle,
    sx:q.sx*w/q.w*q.px/px};
  if(!second&&invert)v.color=paper;
  if(second){
   v.clip=box(q.clip,[.195,.664,.805,.336],[.37,.545,.63,.4],[.808,.008,.192,.986],[0,.646,.91,.354],[.144,.402,.814,.378]);
   if(cut)v.clip=cut.clip(v.clip,angle)
  }
  return v
 }
 function picture(q,j,i,count){
  const base=[q.x,q.y,q.w,q.h,q.angle||0];
  const positions=j?[
   [.56,.372,.206,.241,0],[.57,.251,.154,.216,0],[.622,.426,.125,.212,0],
   [.541,.629,.222,.302,0],[.641,.22,.24,.336,0]]:
   i===0?[
    [.04,.327,.403,.196,0],[.005,.455,.279,.227,0],[.16,.314,.155,.297,0],
    [.023,.345,.454,.175,0],[.003,.515,.434,.247,0]]:
   [[.241,.407,.146,.143,0],[.29,.328,.147,.143,0],[.277,.283,.095,.137,0],
    [.233,.403,.154,.175,0],[.197,.612,.127,.186,-13]];
  const [x,y,w,h,angle]=box(base,...positions);
  const amount=cut?stageLerp(at(0,1,1,1,1,1),.85,cut.amount):at(0,1,1,1,1,1);
  if(i>=(j?1:2)){
   // Contact strip of secondary images. Fit complete frames, stepping
   // both edges with the cut. Each source image has a distinct cell.
   const skip=j?1:2,n=i-skip,cols=Math.min(5,count-skip),rows=Math.ceil((count-skip)/cols);
   const zone=j?box([.522,.012,.14,.081],
    [.517,.015,.128,.082],[.349,.078,.128,.079],[.549,.402,.102,.09],
    [.804,.607,.155,.116],[.532,.712,.189,.148]):
    box([.032,.802,.111,.077],[.014,.35,.167,.122],[.308,.242,.128,.078],
     [.168,.677,.129,.101],[.03,.069,.154,.143],[.157,.301,.125,.106]);
   const cw=zone[2]/cols,ch=zone[3]/rows;
   const aspect=q.bitmap.width/q.bitmap.height/ratio;
   const width=.96*Math.min(cw,ch*aspect),height=width/aspect;
   q.x=stageLerp(q.x,zone[0]+n%cols*cw+(cw-width)/2,amount);
   q.y=stageLerp(q.y,zone[1]+Math.floor(n/cols)*ch+(ch-height)/2,amount);
   q.w=stageLerp(q.w,width,amount);
   q.h=stageLerp(q.h,height,amount);
   q.angle*=1-amount
  }else Object.assign(q,{x,y,w,h,angle});
  if(cut)cut.photo(q,j,i,j?rFrame:lFrame,count);
  if(j)q.opacity=stageLerp(q.opacity,.88,amount);
  if(cut?.sheet)q.opacity=stageLerp(q.opacity??1,i?.9:1,cut.settle)
 }
 const lCopy=[.253,.287,.074,.437],rCopy=[.722,.194,.13,.605];
 let lSet=box(lCopy,
  [.371,.318,.11,.549],[.322,.222,.129,.463],[.171,.086,.089,.809],
  [.353,.061,.127,.565],[.262,.093,.123,.677]);
 let rSet=box(rCopy,
  [.773,.355,.168,.332],[.73,.063,.209,.52],[.758,.13,.102,.748],
  [.528,.112,.117,.768],[.668,.263,.17,.643]);
 if(cut){lSet=cut.column(lSet,0);rSet=cut.column(rSet,1)}
 function column(q,j,n){
  const dx=shift(Math.floor(n*.34)%25,j)*.31;
  const v=track(q,j?rCopy:lCopy,j?rSet:lSet,dx);
  // The final proof has a split into short lines in the right-hand
  // column. Bring its entire measure inside the physical trim.
  if(q.role!=='accent'){
   v.clip=q.clip;
   const low=q.clip?.[0]??0,high=low+(q.clip?.[2]??1);
   v.w=Math.min(v.w,high-low);
   v.x=clamp(v.x,low,high-v.w);
   if(!j&&invert)v.color=paper
  }
  return v
 }
 function ground(){
  if(cut?.negative){
   const [x,y,w,h]=cut.negative;
   const mono=graphicLight(swapPaint(red,s.swaps?.length&&swapFunction(s.swaps)))<.07;
   return [{type:'rect',color:ink,x,y,w,h,opacity:cut.settle*(mono?.28:1)}]
  }
  if(!negative)return [];
  const w=.5*negative;
  return [{type:'rect',color:ink,x:0,y:0,w,h:1}]
 }
 function forms(press,marks){
  const prose=[.499,.032,.505,.357];
  let body=box(prose,
    [.677,.039,.304,.293],[.455,.054,.526,.511],[.609,.05,.231,.253],
    [.51,.034,.522,.531],[.484,.056,.451,.526]);
  if(cut)body=cut.prose(body);
  const bottom=[[.02,.821,.39,.064],[.54,.737,.45,.07]];
  const notes=[
   box(bottom[0],[.02,.925,.297,.047],[.042,.604,.199,.06],[.294,.722,.166,.058],[.072,.919,.37,.052],[.077,.866,.364,.096]),
   box(bottom[1],[.55,.63,.36,.048],[.666,.935,.292,.057],[.535,.793,.184,.069],[.667,.852,.304,.054],[.48,.938,.51,.039])];
  if(cut?.sheet)for(let j=0;j<2;j++)notes[j]=notes[j].map((x,k)=>stageLerp(x,cut.notes[j][k],cut.settle));
  const openings=[];
  // Cut only the secondary overprint. Actual paragraphs and photos are
  // placed separately. Keep a clean edge where two red sizes would merge.
  function knockOut(q,rubric=false){
   if(!cut||!cut.settle)return q;
   let l=q.x,r=l+q.w;
   const blocks=rubric?[...openings,...[body,band].map(([x,y,w,h])=>({x,y,w,h}))]:openings;
   for(const b of blocks){
    const y=q.y+q.h/2;
    if(y<b.y||y>b.y+b.h||r<=b.x||l>=b.x+b.w)continue;
    if(b.x-l>r-b.x-b.w)r=b.x-.006;
    else l=b.x+b.w+.006
   }
   if(l===q.x&&r===q.x+q.w)return q;
   if(r-l<q.w*.15)return {...q,opacity:(q.opacity??1)*(1-cut.settle)};
   const x=stageLerp(q.x,l,cut.settle),w=stageLerp(q.w,r-l,cut.settle);
   return {...q,x,w,sx:q.sx*w/q.w}
  }
  for(let i=0;i<press.length;i++){
   const q=press[i],name=q.liveName||'';
   if(i<marks.display){
    press[i]=track(q,stripe,band);
    continue
   }
   if(i<marks.towers){
    if(name.endsWith('-title')||name.endsWith('-sub')){
     press[i]=title(q,name.endsWith('-sub'));
     if(cut){
      const b=liveCropBox(press[i],ratio);
      openings.push({...b,y:b.y+.052*b.h,h:b.h*.91})
     }
    }
    else if(name.includes('-prose-')){
     const n=Number(name.split('-').at(-1));
     const step=Math.floor(n/3);
     press[i]=knockOut(track(q,prose,body,-step*.054*gaps+shift(n*2,1)*burst,.012*step*gaps))
    }else{
     const j=+name.includes('-rubric-1-');
     press[i]=knockOut(track(q,bottom[j],notes[j]),true);
     if(!j&&invert)press[i].color=paper
    }
    continue
   }
   if(i>=marks.columns){
    const side=q.type==='rect'?0:1;
    press[i]=column(q,side,Math.floor(((q.y??0)-.194)*145));
    continue
   }
   const point=q.points?.[0],x=q.x??point?.[0],y=q.y??point?.[1];
   const j=x>.5?1:0;
   const row=Math.max(0,Math.round(y*25));
   const dx=shift(row,j)+(cut?.shift?.(row,j)||0);
   const v=track(q,j?right:left,j?rFrame:lFrame,dx);
   if(invert&&!j&&q.color===paper&&q.type==='rect')v.color='#777777';
   press[i]=v
  }
  if(cut?.foreground&&cut.settle>.68){
   const i=press.findIndex(q=>q.liveName==='orn-12-end-title');
   if(i>=0)press.push(...press.splice(i,1))
  }
 }
 // In single-copy mode, the original headings and paragraphs themselves
 // occupy the display, knockout and reading areas. No extra glyph layer.
 function once(base,j,group,i,count){
  let frame;
  if(group==='head'){
   frame=j?box(base,[.531,.128,.448,.174],[.516,.058,.469,.246],[.66,.056,.326,.216],[.528,.161,.458,.301],[.629,.058,.363,.245]):
    box(base,[.009,.018,.472,.286],[.014,.048,.391,.314],[.012,.023,.297,.191],[.012,.036,.476,.277],[.037,.01,.463,.292])
  }else{
   const start=[base[0],base[1]-i*base[3],base[2],count*base[3]];
   let zone=j?box(start,
    [.568,.343,.396,.557],[.588,.358,.36,.584],[.683,.322,.288,.576],
    [.574,.49,.386,.441],[.58,.334,.372,.603]):
    group==='black'?box(start,
      [.012,.539,.34,.14],[.05,.484,.345,.202],[.027,.474,.233,.158],
      [.028,.559,.392,.19],[.065,.354,.376,.226]):
     box(start,
      [.029,.746,.397,.179],[.101,.735,.317,.2],[.06,.678,.251,.259],
      [.026,.796,.399,.143],[.044,.65,.369,.249]);
   if(cut&&!j){
    const bottom=band[1]+band[3]+.024;
    zone=group==='black'?[band[0]+.009,band[1]+.009,band[2]-.018,band[3]-.018]:
     [.022,bottom,.451,.933-bottom]
   }
   const [x,y,w,h]=zone,step=h/count;
   const drift=group==='black'?0:(j?-1:1)*(.082*gaps*(i/(count||1))+.057*burst*Math.sin(Math.floor(i/2)*1.91));
   const margin=j?.5:0;
   const limit=cut?1:at(0,1,1,1,1,1);
   const left=stageLerp(base[0],margin+.003,limit),right=stageLerp(base[0]+base[2],margin+.498,limit);
   const pos=Math.max(left,x+drift);
   frame=[pos,y+i*step,Math.min(w,right-pos),step]
  }
  return frame
 }
 function pen(rows){
  const to=box([0,0,1,1],[.055,.26,.873,.56],[.077,.107,.849,.85],
   [-.072,-.094,1.169,1.22],[.014,.173,.976,.727],[-.055,.163,1.083,.812]);
  return rows.map((q,i)=>{
   const dy=burst*(i%2?.027:-.023);
   let v=track(q,[0,0,1,1],to,0,dy);
   if(cut){
    // Keep the proofreader's contour attached to the moving edges.
    // Stroke groups are annotated in faultPen, never inferred by index.
    const j=q.penSide;
    if(j!=null){
     const aligned=track(q,j?right:left,j?rFrame:lFrame);
     v.points=v.points.map(([x,y],n)=>[stageLerp(x,aligned.points[n][0],cut.settle),stageLerp(y,aligned.points[n][1],cut.settle)])
    }
    if(j==null&&cut?.sheet)v.points=v.points.map(([x,y])=>{
     const [a,b]=cut.freeMark([x,y]);return [stageLerp(x,a,cut.settle),stageLerp(y,b,cut.settle)]
    });
    if(cut.markShift)v.points=v.points.map(([x,y])=>[x,y+cut.markShift])
   }
   if(invert&&v.points[0][0]<.48&&v.color===ink)v.color=paper;
   if(air&&i<16)v.stroke*=1+.64*air;
   return v
  })
 }
 return {forms,picture,ground,pen,once,column,band,invert,guard:cut?.82:at(0,.84,.88,.76,.85,.87)}
}
