// The montage is made from the photograph, type and ink already on this leaf.
// All distances in the layout are print points. Only the paint pass creates
// clips. The source picture stays one editable, auditable object.
const photoSeams19=new WeakMap();
function photoSeam19(pic){
 if(pic.ratio<1.95||pic.ratio>4.5)return 0;
 const source=pic.source;
 if(photoSeams19.has(source))return photoSeams19.get(source);
 // Only a narrow, uninterrupted light gutter with a clear edge on BOTH
 // sides counts. Paragraph whitespace, grids and open sky are not joins.
 const w=768,h=64,c=canvas(w,h),g=c.getContext('2d',{willReadFrequently:true});
 let seam=0;
 try{
  g.fillStyle='#fff';g.fillRect(0,0,w,h);g.drawImage(source,0,0,w,h);
  const px=g.getImageData(0,0,w,h).data;
  function light(x,y){
   const i=(y*w+x)*4;
   return (px[i]+px[i+1]+px[i+2])/3
  }
  function white(x){
   for(let y=2;y<h-2;y++)if(light(x,y)<236)return false;
   return true
  }
  function boundary(x,direction){
   let count=0,total=0;
   for(let y=4;y<h-4;y++){
    const contrast=light(x,y)-Math.min(light(x+direction*2,y),light(x+direction*4,y));
    if(contrast>24)count++;
    total+=Math.max(0,contrast)
   }
   return count>h*.64&&total/h>46
  }
  for(let x=Math.floor(w*.429);x<w*.57;x++){
   if(!white(x))continue;
   const a=x;
   while(x<w*.6&&white(x))x++;
   if(x-a<3||x-a>w*.034||Math.abs((a+x)/2-w/2)>w*.04)continue;
   if(boundary(a,-1)&&boundary(x-1,1)){seam=(a+x)/2/w;break}
  }
 }catch{/* An opaque or unreadable image remains a single frame. */}
 c.width=c.height=1;
 photoSeams19.set(source,seam);
 return seam
}

// Tall specimen strips often contain successive versions of a letter.
// Find full-width white gaps, leaving thin rules with the nearest row.
const specimenGaps19=new WeakMap();
function photoSpecimen19(source){
 if(specimenGaps19.has(source))return specimenGaps19.get(source);
 const w=80,h=400,c=canvas(w,h),g=c.getContext('2d',{willReadFrequently:true});
 const gaps=[];
 try{
  g.fillStyle='#fff';g.fillRect(0,0,w,h);g.drawImage(source,0,0,w,h);
  const data=g.getImageData(0,0,w,h).data;
  let start=0;
  for(let y=0;y<h;y++){
   let blank=true;
   for(let i=y*w*4;i<(y+1)*w*4;i+=4){
    if(Math.min(data[i],data[i+1],data[i+2])<223){blank=false;break}
   }
   if(blank)continue;
   const span=y-start,mid=(start+y)/2/h;
   if(span>=6&&start>0&&mid>.125&&mid<.875){
    const last=gaps.at(-1);
    if(!last||mid-last.mid>.12)gaps.push({mid,span});
    else if(span>last.span)gaps[gaps.length-1]={mid,span}
   }
   start=y+1
  }
 }catch{/* Leave the original intact if pixels cannot be read. */}
 c.width=c.height=1;
 const ends=gaps.map(gap=>gap.mid).concat(1);
 specimenGaps19.set(source,ends);
 return ends
}

// A short caption can sit at the entrance to the image and the main copy
// at its exit. Keep each paragraph intact and use its original reading order.
// A single, expandable measure is preferable to undersized scattered type.
function photoMontageText19(blocks,a,form,flip,end,amount,shape,frame,seam){
 const {w,h}=a,words=blocks.reduce((sum,d)=>sum+d.length,0);
 const ax=t=>flip?1-t:t,ay=t=>end?1-t:t;
 const tall=shape<.47;
 const design=[
  [.51,.96,.96,1,.04,0],
  [.335,.01,.58,1,.09,0],
  [.88,.14,.99,2,.01,.085],
  [.48,.04,.05,1,.21,0],
  [.76,.88,.015,2,.045,.15],
  [.91,.47,.68,3,0,.026]
 ][form];
 const [measure,x,y,columns,step,stagger]=design;

 function section(group,left,top,width,height,cols,slip,offset,reverse,shrink=false){
  const area={w:w*width,h:h*height};
  const grid={columns:cols,step:slip*amount,stagger:offset*amount,mirror:flip};
  const result=photoTypeset19(group,area,grid,shrink);
  if(!result)return;
  const dx=(w-area.w)*left,dy=(h-result.height)*top;
  const rows=result.rows.map(row=>({...row,x:row.x+dx,y:row.y+dy,
   reverse:amount>0&&(reverse||row.d.note&&form!==1&&form!==5)&&!row.d.head}));
  return {...result,rows}
 }
 if(!blocks.length)return {rows:[],scale:1,count:0};
 if(!tall&&blocks.length>1&&words<5000&&[0,2,3,4].includes(form)){
  let n=1;
  // A chapter number and its title travel together.
  if(blocks.length>2&&blocks[0].length<9&&blocks[1].head)n++;
  const entry=blocks.slice(0,n),rest=blocks.slice(n);
  const wide=entry.reduce((v,b)=>v+b.length,0)>420;
  const start=[.03,0,.95,.93,.1][form],finish=[.98,0,.04,.08,.91][form];
  const lead=section(entry,ax(start),.012,wide?.56:form===2?.62:seam?.48:.395,.263,1,.025,0,form===3);
  const width=seam?.93:words<700?.45:form===3?.62:form===2?.89:.735;
  const body=section(rest,ax(finish),.985,width,.36,seam?2:form===3?1:2,seam?.028:form===3?.16:.033,seam?.038:form===4?.18:.074,form===4);
  if(lead&&body){
   // Keep the second image clear of long text. Occupy the spare width
   // with the step between panels instead of stretching either photo.
   if(seam){
    const from=.018*h+lead.height*.87,to=.981*h-body.height;
    frame.h=Math.min(frame.h,to-from);
    frame.y=a.y+from+(to-from-frame.h)*(end?.18:.83)
   }
   const lower=Math.max(lead.height+.045*h,Math.min(h-body.height-.012*h,frame.y-a.y+frame.h*(seam?1.005:.945)));
   const upper=Math.max(.012*h,Math.min(lower-lead.height-.035*h,frame.y-a.y-lead.height*.57));
   for(const r of lead.rows)r.y+=upper-(h-lead.height)*.012;
   for(const r of body.rows)r.y+=lower-(h-body.height)*.985;
   return {rows:lead.rows.concat(body.rows),height:h,scale:1,count:Math.max(lead.count,body.count)}
  }
 }
 // A spread imported as one PDF can put both short pieces of copy on
 // this page. Keep them in separate frames at opposite corners.
 if(!tall&&words<1500&&[0,3,4].includes(form)){
  const split=blocks.findIndex((b,i)=>i>1&&b.length<5&&/^\d+$/.test(b.rows[0].text.trim())&&blocks[i+1]?.head);
  if(split>1){
   for(const width of [.62,.81,.94]){
    const first=section(blocks.slice(0,split),ax(.96),.018,width,.44,1,.048,0,false);
    const last=section(blocks.slice(split),ax(.04),.964,width-.13,.46,1,.09,0,true);
    if(first&&last)return {rows:first.rows.concat(last.rows),height:h,scale:1,count:1}
   }
  }
 }
 const rail=form===1||tall&&form!==5;
 for(const grow of [0,.48,1]){
  const width=rail?Math.min(.6,(tall?.36:measure)+grow*.25):measure+(.96-measure)*grow;
  const row=section(blocks,ax(rail?0:x),ay(y),width,rail?.945:form===5?.49:.575,columns,
   step*(1-grow*.84),stagger*(1-grow*.7),form===1||form===5,grow===1);
  if(row)return row
 }
}
function photoMontagePlan19(page,blocks,main,other,config,form,power){
 const {x,y,w,h,side}=page,end=config.end,flip=!!side!==end;
 const amount=clamp(power/100,0,1.45),tall=main.ratio<.48;
 const pair=tall&&other.length===1&&other[0].ratio<.5;
 const vertical=pair||form===1&&other.length<=5||other.length<3&&(form===0||form===3);
 const edge=vertical?(form===3)!==flip:(form===0||form===2||form===5)!==end;
 const depth=!other.length?0:pair?.326:vertical?other.length===1?.222:.172:other.length===1?.187:.148;
 const gap=depth?Math.min(w,h)*.014:0;
 const dw=vertical?depth*w+gap:0,dh=vertical?0:depth*h+gap;
 const a={x:x+(edge?0:dw),y:y+(edge?0:dh),w:w-dw,h:h-dh};
 const gallery=!depth?null:vertical?
  {x:x+(edge?1-depth:0)*w,y:y+h*(pair?.04:flip?.095:.012),w:depth*w,h:h*(pair?.917:.885)}:
  {x:x+w*(flip?.11:.005),y:y+(edge?1-depth:0)*h,w:w*.885,h:h*depth};
 const seam=amount>.05&&form!==2&&form!==5?photoSeam19(main):0;
 const shape=seam?main.ratio*Math.max(seam,1-seam)/2:main.ratio;

 // Image scale and the point of entry of the text vary independently.
 // Never scale a strip of printed specimens into a portrait crop.
 const [fw,fh,bx,by]=[
  [1,.862,.92,.6], [.885,.993,1,.18], [1,.83,.5,.32],
  [.996,.913,.86,.96], [.977,.881,.03,1], [1,.987,.42,.14]
 ][form];
 const xBias=flip?1-bx:bx,yBias=end?1-by:by;
 const limitW=a.w*fw,limitH=a.h*fh;
 const cuts=photoEdgesFor19(form,amount,seam,tall&&amount?photoSpecimen19(main.source):null);
 const aspect=shape*cuts.yFactor/cuts.xFactor;
 const expand=seam||tall||shape>1.8?1:1+[.09,.165,.025,.11,.06,.12][form]*amount;
 const scale=Math.min(limitW,limitH*aspect)*expand;
 const W=Math.min(limitW,scale);
 const cluster=other.length>1&&shape>.72&&shape<1.16;
 const H=Math.min(limitH,Math.max(scale/aspect,cluster?.868*a.h:0));
 const frame={x:a.x+(a.w-W)*(tall?+!flip:xBias),y:a.y+(a.h-H)*yBias,w:W,h:H};
 const plan=photoMontageText19(blocks,a,form,flip,end,amount,shape,frame,seam);
 if(!plan)return;
 return {box:a,frame,plan,form,vertical,flip,gallery,montage:true,seam,amount,cuts}
}

// Slices are disjoint source rectangles. In the middle the eye gets a large
// uninterrupted view. At the edges the original letterpress shows through.
// Each recipe defines an axis, then [end, lateral offset, behind ink].
const photoEdges19=[
 [false,[[.096,.076,1],[.153,.018,1],[.188,.044],[.21,.028],[.79,0],[.826,.018],[.938,.044],[1,.013,1]]],
 [true, [[.078,.12,1],[.156,.064],[.201,.017],[.23,.038,1],[.86,0],[.88,.022],[.951,.079],[1,.115,1]]],
 [false,[[.062,.085,1],[.126,.024],[.84,0],[.881,.058],[.904,.084,1],[.978,.018],[1,.045]]],
 [false,[[.059,.208,1],[.19,.176],[.245,.194],[.39,.125],[.735,.081],[.84,.045],[.878,.053],[.974,0],[1,.022,1]]],
 [true, [[.11,.009],[.318,.05],[.351,.079,1],[.379,.067],[.67,.135],[.702,.095],[.76,.054,1],[.948,.029],[1,0]]],
 [true, [[.034,.073,1],[.185,.018],[.219,0],[.68,.041],[.738,.035,1],[.783,.106],[.962,.063],[1,.011,1]]]
];
function photoEdgesFor19(form,amount,seam,rows=null){
 // Keep the bottom caption of each half together when splitting a diptych.
 let [vertical,steps]=seam?[
  [false,[[.048,.062,1],[.093,.025],[.81,0],[.865,.039],[1,.018]]],
  [true,[[.036,.022,1],[.164,0],[.895,.019],[.951,.04],[1,.014]]],
  null,
  [false,[[.039,.098,1],[.091,.074],[.746,.038],[.834,.024],[.872,0],[1,.011]]],
  [true,[[.158,.02],[.182,.032,1],[.86,.047],[.887,.019],[1,0]]]
 ][form]:photoEdges19[form];
 if(rows){
  vertical=false;
  const shifts=[[0,.08,.037],[.09,0,.076],[0,.05,.1],[.15,.082,0],[.04,.105,0],[0,.11,0]][form];
  steps=rows.map((end,i)=>[end,rows.length===1?0:shifts[i%shifts.length]])
 }
 const a=clamp(amount,0,1.42);
 const scale=Math.max(...steps.map(step=>step[1]))*a;
 const drift=seam?[.065,.032,0,.098,.033,0][form]*a:0;
 const xFactor=1-(vertical?0:scale)-drift;
 const yFactor=1-(vertical?(seam?2:1)*scale:0)-(seam?.014:0);
 return {vertical,steps,scale,xFactor,yFactor,a}
}
function photoMontageHero19(pic,layout,scene,config){
 const {frame:f,flip,amount,seam}=layout;
 const q=photoPlacement19(pic,f,scene,true,config.pan,true);
 if(!amount)return q;
 const {a,vertical,steps,scale,xFactor,yFactor}=layout.cuts;
 const cuts=[],{w:W,h:H}=scene;
 // An actual diptych has two complete views. Make a staggered pair on
 // the same page; never duplicate, flip or rotate either half of the source.
 const sourceW=seam?Math.min(f.w*xFactor/Math.max(seam,1-seam),f.h*yFactor*pic.ratio/2):
  Math.max(f.w*xFactor,f.h*yFactor*pic.ratio);
 const sourceH=sourceW/pic.ratio;
 // Store offsets relative to the source so page transforms, proofs and print
 // bleed preserve exactly the same masks and image resolution.
 const originX=f.x,originY=f.y;
 const panels=seam?[[0,seam],[seam,1-seam]]:[[0,1]];
 for(const [j,[from,span]] of panels.entries()){
  const bw=seam?span*sourceW:f.w*xFactor;
  const bh=seam?sourceH:f.h*yFactor;
  const freeX=f.w*(1-(vertical?0:scale))-bw;
  const freeY=f.h*(1-(vertical?scale:0))-bh;
  const x=seam?freeX*(flip!==!!j?1:0):0;
  const y=seam?freeY*j:0;
  const slideX=seam?-from*sourceW:(bw-sourceW)*config.pan/100;
  const slideY=seam?0:(bh-sourceH)*config.pan/100;
  let start=0;
  for(const [end,offset,back] of steps){
   const behind=back&&a>.27;
   // A narrow seam in the emulsion reveals this page’s outline and inverse
   // type. No lettering or bitmap from the facing page is sampled.
   const dx=x+(vertical?0:flip?f.w*(scale-offset*a):f.w*offset*a);
   const dy=y+(!vertical?0:config.end?f.h*(scale-offset*a):f.h*offset*a);
   const cx=dx+(vertical?start*bw:0),cy=dy+(vertical?0:start*bh);
   const cw=vertical?(end-start)*bw:bw,ch=vertical?bh:(end-start)*bh;
   cuts.push([cx/sourceW,cy/sourceH,cw/sourceW,ch/sourceH,
    (dx+slideX)/sourceW,(dy+slideY)/sourceH,!!behind]);
   start=end
  }
 }
 return {...q,x:originX/W,y:originY/H,w:sourceW/W,h:sourceH/H,photoCuts19:cuts}
}

// One logical photo is expanded only at the paint boundary. SVG, canvas,
// vector PDF, bleed and InDesign all use the same source and clip list.
function photoPaint19(items){
 if(!items.some(q=>q?.photoCuts19))return items;
 const early=[],out=[];
 for(const q of items){
  if(!q?.photoCuts19){out.push(q);continue}
  const [l,t,w,h]=q.clip||[0,0,1,1];
  for(const [x,y,width,height,dx,dy,under] of q.photoCuts19){
   const a=q.x+x*q.w,b=q.y+y*q.h;
   const left=Math.max(l,a),top=Math.max(t,b);
   const right=Math.min(l+w,a+width*q.w),bottom=Math.min(t+h,b+height*q.h);
   if(right-left<1e-8||bottom-top<1e-8)continue;
   (under?early:out).push({...q,photoCuts19:null,opacity:under?.82:q.opacity,x:q.x+dx*q.w,y:q.y+dy*q.h,
    clip:[left,top,right-left,bottom-top]})
  }
 }
 if(early.length)out.splice(out.findLastIndex(q=>q?.background)+1,0,...early);
 return out
}

// Let the original vertical strip and a few outline rows touch the photo.
// Raise the ink and its own backing together. A shared headline or a stroke
// crossing the binding keeps its original stacking on the opposite page.
function photoFrontInk19(scene,foreground,fold){
 const set=new Set();
 if(![...foreground.values()].some(v=>v.rail))return set;
 const rects=new Map();
 const key=coords=>coords.map(x=>Math.round(x*1e6)).join('/');
 for(const q of scene.items){
  if(q.type==='rect'&&!q.background&&!q.manual&&!q.paperBand&&!q.bandFor&&!q.locked&&!q.pinned&&!q.angle)
   rects.set(key([q.x,q.y,q.w,q.h]),q)
 }
 for(const q of scene.items){
  if(q.role!=='accent'||!q.clip||!q.liveName||q.manual||q.pinned||q.locked)continue;
  const [x,y,w,h]=q.clip;
  if(x<fold&&x+w>fold+1e-8)continue;
  const j=+(x>=fold),front=foreground.get(j);
  if(!front?.rail)continue;
  const n=front.form;
  const rail=q.liveName.match(/^orn-12-end-rail-(\d+)-/);
  const contour=q.liveName.match(/^tear-end-(?:echo|reflection)-(\d+)$/);
  if(rail){
   if(![[0,1],[1,2],[0],[2],[0,2],[1]][n].includes(+rail[1]))continue
  }else if(contour){
   const start=j?(n%2?19:0):[6,11,4,13,16,8][n];
   if(+contour[1]<start||+contour[1]>=start+(j?5:7))continue
  }else continue;
  const backing=rects.get(key(q.clip));
  if(!backing||backing.x<fold&&backing.x+backing.w>fold+1e-8)continue;
  set.add(backing);set.add(q)
 }
 return set
}
